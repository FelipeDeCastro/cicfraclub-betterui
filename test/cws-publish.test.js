// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publishToStore, missingSettings, runFromEnv } from '../scripts/cws-publish.mjs';

const BASE = 'https://chromewebstore.googleapis.com';
const ITEM = 'publishers/pub-1/items/abcdefghijklmnopabcdefghijklmnop';

function zip() {
  const dir = mkdtempSync(join(tmpdir(), 'cws-'));
  const path = join(dir, 'cifraclub-betterui-v2.0.0.zip');
  writeFileSync(path, Buffer.from('PK fake zip'));
  return path;
}

/**
 * A fake Chrome Web Store: answers each request from a queue of responses per route, records requests.
 * @param {Record<string, Array<{ status?: number, body: unknown }>>} routes keyed by "METHOD path"
 */
function fakeStore(routes) {
  /** @type {{ method: string, url: string, headers: Record<string,string>, body: any }[]} */
  const calls = [];
  /** @type {typeof fetch} */
  const fetchImpl = async (input, init = {}) => {
    const url = String(input);
    const method = init.method ?? 'GET';
    calls.push({ method, url, headers: /** @type {Record<string,string>} */ (init.headers ?? {}), body: init.body });
    const key = `${method} ${url.replace(BASE, '')}`;
    const queue = routes[key];
    if (!queue?.length) return new Response(JSON.stringify({ error: { message: `unexpected ${key}` } }), { status: 404 });
    const next = queue.length > 1 ? queue.shift() : queue[0];
    return new Response(JSON.stringify(next?.body), { status: next?.status ?? 200 });
  };
  return { fetch: fetchImpl, calls };
}

const options = (/** @type {typeof fetch} */ f) => ({
  zipPath: zip(), token: 'tok', publisherId: 'pub-1', extensionId: 'abcdefghijklmnopabcdefghijklmnop',
  fetch: f, sleep: async () => {}, pollMs: 1, timeoutMs: 1000, log: () => {},
});

describe('publishToStore', () => {
  it('uploads the zip, then submits it for review', async () => {
    const store = fakeStore({
      [`POST /upload/v2/${ITEM}:upload`]: [{ body: { uploadState: 'SUCCEEDED', crxVersion: '2.0.0' } }],
      [`POST /v2/${ITEM}:publish`]: [{ body: { state: 'PENDING_REVIEW' } }],
    });
    const result = await publishToStore(options(store.fetch));
    expect(result).toMatchObject({ crxVersion: '2.0.0', state: 'PENDING_REVIEW' });
    expect(store.calls.map((c) => c.method + ' ' + c.url.replace(BASE, ''))).toEqual([
      `POST /upload/v2/${ITEM}:upload`, `POST /v2/${ITEM}:publish`,
    ]);
    expect(store.calls[0].headers.Authorization).toBe('Bearer tok');
    expect(Buffer.from(store.calls[0].body).toString()).toBe('PK fake zip');
    expect(JSON.parse(store.calls[1].body)).toEqual({ publishType: 'DEFAULT_PUBLISH' });
  });

  it('waits while the upload is processed', async () => {
    const store = fakeStore({
      [`POST /upload/v2/${ITEM}:upload`]: [{ body: { uploadState: 'IN_PROGRESS' } }],
      [`GET /v2/${ITEM}:fetchStatus`]: [{ body: { lastAsyncUploadState: 'IN_PROGRESS' } }, { body: { lastAsyncUploadState: 'SUCCEEDED' } }],
      [`POST /v2/${ITEM}:publish`]: [{ body: { state: 'PENDING_REVIEW' } }],
    });
    const result = await publishToStore(options(store.fetch));
    expect(result.state).toBe('PENDING_REVIEW');
    expect(store.calls.filter((c) => c.url.endsWith(':fetchStatus'))).toHaveLength(2);
  });

  it('accepts the UPLOAD_IN_PROGRESS spelling too', async () => {
    const store = fakeStore({
      [`POST /upload/v2/${ITEM}:upload`]: [{ body: { uploadState: 'UPLOAD_IN_PROGRESS' } }],
      [`GET /v2/${ITEM}:fetchStatus`]: [{ body: { lastAsyncUploadState: 'SUCCEEDED' } }],
      [`POST /v2/${ITEM}:publish`]: [{ body: { state: 'PENDING_REVIEW' } }],
    });
    await expect(publishToStore(options(store.fetch))).resolves.toMatchObject({ state: 'PENDING_REVIEW' });
  });

  it('gives up waiting after the time limit', async () => {
    const store = fakeStore({
      [`POST /upload/v2/${ITEM}:upload`]: [{ body: { uploadState: 'IN_PROGRESS' } }],
      [`GET /v2/${ITEM}:fetchStatus`]: [{ body: { lastAsyncUploadState: 'IN_PROGRESS' } }],
    });
    let now = 0;
    const o = { ...options(store.fetch), timeoutMs: 50, pollMs: 10, sleep: async (/** @type {number} */ ms) => { now += ms; }, now: () => now };
    await expect(publishToStore(o)).rejects.toThrow(/still processing after 0 s|still processing/);
    expect(store.calls.some((c) => c.url.endsWith(':publish'))).toBe(false);
  });

  it("fails with the store's message when the upload is refused", async () => {
    const store = fakeStore({
      [`POST /upload/v2/${ITEM}:upload`]: [{ status: 400, body: { error: { code: 400, message: 'The version 2.0.0 was already uploaded.', status: 'INVALID_ARGUMENT' } } }],
    });
    await expect(publishToStore(options(store.fetch))).rejects.toThrow('The version 2.0.0 was already uploaded.');
  });

  it('fails when the upload is processed but failed', async () => {
    const store = fakeStore({ [`POST /upload/v2/${ITEM}:upload`]: [{ body: { uploadState: 'FAILED' } }] });
    await expect(publishToStore(options(store.fetch))).rejects.toThrow(/upload FAILED/);
  });

  it("fails with the store's message when the submission is refused", async () => {
    const store = fakeStore({
      [`POST /upload/v2/${ITEM}:upload`]: [{ body: { uploadState: 'SUCCEEDED', crxVersion: '2.0.0' } }],
      [`POST /v2/${ITEM}:publish`]: [{ status: 400, body: { error: { message: 'Publish manually once after changing visibility.' } } }],
    });
    await expect(publishToStore(options(store.fetch))).rejects.toThrow('Publish manually once after changing visibility.');
  });

  it('reports non-blocking warnings', async () => {
    /** @type {string[]} */ const lines = [];
    const store = fakeStore({
      [`POST /upload/v2/${ITEM}:upload`]: [{ body: { uploadState: 'SUCCEEDED', crxVersion: '2.0.0' } }],
      [`POST /v2/${ITEM}:publish`]: [{ body: { state: 'PENDING_REVIEW', warningInfo: { warnings: [{ reason: 'X', description: 'Permission justification missing' }] } } }],
    });
    await publishToStore({ ...options(store.fetch), log: (/** @type {string} */ l) => lines.push(l) });
    expect(lines.join('\n')).toContain('Permission justification missing');
  });
});

describe('runFromEnv', () => {
  it('names what is missing and skips without failing', async () => {
    expect(missingSettings({ CWS_ACCESS_TOKEN: 'x' })).toEqual(['CWS_PUBLISHER_ID', 'CWS_EXTENSION_ID']);
    /** @type {string[]} */ const lines = [];
    const code = await runFromEnv({ argv: [zip()], env: {}, log: (/** @type {string} */ l) => lines.push(l) });
    expect(code).toBe(0);
    expect(lines.join('\n')).toMatch(/::warning::.*CWS_ACCESS_TOKEN.*CWS_PUBLISHER_ID.*CWS_EXTENSION_ID/);
  });

  it('exits non-zero when the store refuses', async () => {
    const store = fakeStore({ [`POST /upload/v2/${ITEM}:upload`]: [{ status: 403, body: { error: { message: 'Forbidden' } } }] });
    /** @type {string[]} */ const lines = [];
    const code = await runFromEnv({
      argv: [zip()], env: { CWS_ACCESS_TOKEN: 't', CWS_PUBLISHER_ID: 'pub-1', CWS_EXTENSION_ID: 'abcdefghijklmnopabcdefghijklmnop' },
      fetch: store.fetch, log: (/** @type {string} */ l) => lines.push(l),
    });
    expect(code).toBe(1);
    expect(lines.join('\n')).toContain('::error::');
    expect(lines.join('\n')).toContain('Forbidden');
  });
});
