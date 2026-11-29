#!/usr/bin/env node
// @ts-check
// Uploads a release zip to the existing Chrome Web Store item and submits it for review (design D13):
//   CWS_ACCESS_TOKEN=... CWS_PUBLISHER_ID=... CWS_EXTENSION_ID=... node scripts/cws-publish.mjs <zip>
// Chrome Web Store API v2. The access token comes from the service account (google-github-actions/auth).
// Missing settings: prints a GitHub ::warning:: and exits 0 (spec "Store credentials not set up").
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://chromewebstore.googleapis.com';
const SETTINGS = /** @type {const} */ (['CWS_ACCESS_TOKEN', 'CWS_PUBLISHER_ID', 'CWS_EXTENSION_ID']);
const IN_PROGRESS = new Set(['IN_PROGRESS', 'UPLOAD_IN_PROGRESS']);

/**
 * @typedef {{
 *   zipPath: string, token: string, publisherId: string, extensionId: string,
 *   fetch?: typeof fetch, sleep?: (ms: number) => Promise<void>, now?: () => number,
 *   pollMs?: number, timeoutMs?: number, log?: (line: string) => void,
 * }} PublishOptions
 */

/** @param {Response} response @param {string} what */
async function readJson(response, what) {
  const text = await response.text();
  /** @type {any} */
  let body;
  try { body = text ? JSON.parse(text) : {}; } catch { body = { error: { message: text } }; }
  if (!response.ok) {
    const message = body?.error?.message ?? `HTTP ${response.status}`;
    throw new Error(`Chrome Web Store refused the ${what}: ${message}`);
  }
  return body;
}

/** @param {PublishOptions} options */
export async function publishToStore({
  zipPath, token, publisherId, extensionId,
  fetch: fetchImpl = globalThis.fetch,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  now = Date.now,
  pollMs = 5000, timeoutMs = 120_000, log = console.log,
}) {
  const item = `publishers/${encodeURIComponent(publisherId)}/items/${encodeURIComponent(extensionId)}`;
  const headers = { Authorization: `Bearer ${token}` };

  log(`Uploading ${zipPath} to the Chrome Web Store…`);
  const uploaded = await readJson(await fetchImpl(`${API}/upload/v2/${item}:upload`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/zip' }, body: readFileSync(zipPath),
  }), 'upload');

  let state = uploaded.uploadState;
  const started = now();
  while (IN_PROGRESS.has(state)) {
    if (now() - started >= timeoutMs) {
      throw new Error(`The upload was still processing after ${Math.round(timeoutMs / 1000)} s; check the developer dashboard.`);
    }
    await sleep(pollMs);
    const status = await readJson(await fetchImpl(`${API}/v2/${item}:fetchStatus`, { method: 'GET', headers }), 'status check');
    state = status.lastAsyncUploadState;
  }
  if (state !== 'SUCCEEDED') throw new Error(`Chrome Web Store upload ${state ?? 'returned no state'}.`);
  log(`Uploaded${uploaded.crxVersion ? ` version ${uploaded.crxVersion}` : ''}. Submitting for review…`);

  const published = await readJson(await fetchImpl(`${API}/v2/${item}:publish`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ publishType: 'DEFAULT_PUBLISH' }),
  }), 'submission');
  for (const w of published.warningInfo?.warnings ?? []) log(`::warning::Chrome Web Store: ${w.description ?? w.reason}`);
  log(`Submitted: ${published.state}. It is published once Google approves it.`);
  return { crxVersion: uploaded.crxVersion ?? null, state: published.state };
}

/** @param {Record<string, string | undefined>} env */
export const missingSettings = (env) => SETTINGS.filter((name) => !env[name]);

/**
 * @param {{ argv: string[], env: Record<string, string | undefined>, fetch?: typeof fetch, log?: (line: string) => void }} options
 * @returns {Promise<number>} exit code
 */
export async function runFromEnv({ argv, env, fetch: fetchImpl, log = console.log }) {
  const [zipPath] = argv;
  if (!zipPath) { log('::error::Usage: node scripts/cws-publish.mjs <zip>'); return 1; }
  const missing = missingSettings(env);
  if (missing.length) {
    log(`::warning::Chrome Web Store upload skipped: set ${missing.join(', ')} (see README, "Publishing").`);
    return 0;
  }
  try {
    await publishToStore({
      zipPath, token: /** @type {string} */ (env.CWS_ACCESS_TOKEN),
      publisherId: /** @type {string} */ (env.CWS_PUBLISHER_ID), extensionId: /** @type {string} */ (env.CWS_EXTENSION_ID),
      fetch: fetchImpl, log,
    });
    return 0;
  } catch (error) {
    log(`::error::${/** @type {Error} */ (error).message}`);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runFromEnv({ argv: process.argv.slice(2), env: process.env });
}
