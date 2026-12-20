import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFakeStorageArea } from './fake-storage.js';
import { createSearch, SEARCH_URL, cacheKey } from '../extension/src/search.js';

const sample = readFileSync(join(import.meta.dirname, 'fixtures', 'search', 'search-response.txt'), 'utf8');
const PAIS = { title: 'Pais e Filhos', artists: ['Legião Urbana'] };

/** A search answer holding one song. @param {string} title @param {string} artist @param {string} path "artist-slug/song-slug" */
const answer = (title, artist, path) => {
  const [d, u] = path.split('/');
  return `({"response":{"docs":[{"t":"2","m":${JSON.stringify(title)},"a":${JSON.stringify(artist)},"d":"${d}","u":"${u}"}]}})`;
};
const EMPTY = '({"response":{"docs":[]}})';
/** @param {string} text @param {number} [status] */
const response = (text, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => text });
/** @param {string} url */
const queryOf = (url) => decodeURIComponent(url.slice(SEARCH_URL.length));
const flush = () => new Promise((r) => setTimeout(r, 0));

/** A fetch that answers from a map of query → text (missing: an empty answer), recording each call. */
function fakeFetch(/** @type {Record<string, string>} */ answers = {}) {
  /** @type {{ url: string, init: RequestInit }[]} */
  const calls = [];
  const fetch = async (/** @type {string} */ url, /** @type {RequestInit} */ init) => {
    calls.push({ url, init });
    return response(answers[queryOf(url)] ?? EMPTY);
  };
  return { fetch, calls };
}

describe('createSearch: lookups', () => {
  it('finds the song and says so', async () => {
    const { fetch } = fakeFetch({ 'Pais e Filhos Legião Urbana': sample });
    const result = await createSearch({ fetch, storage: createFakeStorageArea() }).lookup(PAIS);
    expect(result.kind).toBe('match');
    expect(result.kind === 'match' && result.matches[0].url).toBe('https://www.cifraclub.com.br/legiao-urbana/pais-filhos/');
  });

  it('sends only the search text, without cookies', async () => {
    const { fetch, calls } = fakeFetch({ 'Pais e Filhos Legião Urbana': sample });
    await createSearch({ fetch, storage: createFakeStorageArea() }).lookup(PAIS);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(`${SEARCH_URL}${encodeURIComponent('Pais e Filhos Legião Urbana')}`);
    expect(calls[0].init.credentials).toBe('omit');
    expect(calls[0].init.mode).toBe('cors'); // read under CORS (the search allows any origin), so no host permission
  });

  it('tells "only by another artist" apart', async () => {
    const { fetch } = fakeFetch({ 'Com Você': answer('Com Você', 'Sandy & Junior', 'sandy-e-junior-musicas/com-voce') });
    const result = await createSearch({ fetch, storage: createFakeStorageArea() }).lookup({ title: 'Com Você - Ao Vivo', artists: ['Marisa Monte'] });
    expect(result.kind).toBe('other');
  });

  it('says "no chords" when every query comes back empty', async () => {
    const { fetch, calls } = fakeFetch();
    const result = await createSearch({ fetch, storage: createFakeStorageArea() }).lookup({ title: 'Zzqx', artists: ['Ninguém'] });
    expect(result.kind).toBe('none');
    expect(calls.map((c) => queryOf(c.url))).toEqual(['Zzqx Ninguém', 'Zzqx']);
  });
});

describe('createSearch: when the search fails', () => {
  it.each([
    ['the network fails', async () => { throw new TypeError('Failed to fetch'); }],
    ['the search answers with an error', async () => response('', 503)],
    ['the answer cannot be read', async () => response('<html>blocked</html>')],
  ])('says "not reachable" when %s, and does not keep it', async (_label, fail) => {
    const storage = createFakeStorageArea();
    let calls = 0;
    const search = createSearch({ fetch: async () => { calls++; return fail(); }, storage });
    expect(await search.lookup(PAIS)).toEqual({ kind: 'unreachable' });
    expect(storage.data).toEqual({});
    await search.lookup(PAIS);
    expect(calls).toBe(2);
  });

  it('gives up after the timeout', async () => {
    /** @type {AbortSignal | undefined} */
    let signal;
    const fetch = (/** @type {string} */ _url, /** @type {RequestInit} */ init) => new Promise((_resolve, reject) => {
      signal = /** @type {AbortSignal} */ (init.signal);
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    });
    const result = await createSearch({ fetch: /** @type {any} */ (fetch), storage: createFakeStorageArea(), timeoutMs: 20 }).lookup(PAIS);
    expect(result).toEqual({ kind: 'unreachable' });
    expect(signal?.aborted).toBe(true);
  });
});

describe('createSearch: keeping results', () => {
  it('keeps a result in the given storage and answers from it next time, also after a restart', async () => {
    const storage = createFakeStorageArea();
    const { fetch, calls } = fakeFetch({ 'Pais e Filhos Legião Urbana': sample });
    const first = await createSearch({ fetch, storage }).lookup(PAIS);
    expect(storage.data[cacheKey(PAIS)]).toBeDefined();
    const again = await createSearch({ fetch, storage }).lookup(PAIS);
    expect(again).toEqual(first);
    expect(calls).toHaveLength(1);
  });

  it('keeps "no chords" too', async () => {
    const storage = createFakeStorageArea();
    const { fetch, calls } = fakeFetch();
    const search = createSearch({ fetch, storage });
    await search.lookup({ title: 'Zzqx', artists: ['Ninguém'] });
    await search.lookup({ title: 'Zzqx', artists: ['Ninguém'] });
    expect(calls).toHaveLength(2); // two queries, once
  });

  it('keys a song by its normalised title and artists', () => {
    expect(cacheKey({ title: 'Águas de Março', artists: ['Elis Regina', 'Tom Jobim'] }))
      .toBe(cacheKey({ title: 'aguas de marco', artists: ['ELIS REGINA', 'tom jobim'] }));
    expect(cacheKey(PAIS)).not.toBe(cacheKey({ title: 'Pais e Filhos', artists: ['Outro'] }));
  });

  it('searches a song once when it is asked for twice at the same time', async () => {
    const { fetch, calls } = fakeFetch({ 'Pais e Filhos Legião Urbana': sample });
    const search = createSearch({ fetch, storage: createFakeStorageArea() });
    const [a, b] = await Promise.all([search.lookup(PAIS), search.lookup(PAIS)]);
    expect(a).toEqual(b);
    expect(calls).toHaveLength(1);
  });

  it('still answers when the storage fails', async () => {
    const storage = { get: async () => { throw new Error('gone'); }, set: async () => { throw new Error('gone'); } };
    const { fetch } = fakeFetch({ 'Pais e Filhos Legião Urbana': sample });
    expect((await createSearch({ fetch, storage: /** @type {any} */ (storage) }).lookup(PAIS)).kind).toBe('match');
  });
});

describe('createSearch: load on Cifra Club', () => {
  it('runs at most two requests at a time, and the user\'s own request goes first', async () => {
    /** @type {{ query: string, resolve: (r: any) => void }[]} */
    const pending = [];
    const fetch = (/** @type {string} */ url) => new Promise((resolve) => pending.push({ query: queryOf(url), resolve }));
    const search = createSearch({ fetch: /** @type {any} */ (fetch), storage: createFakeStorageArea() });
    const track = (/** @type {string} */ name) => ({ title: name, artists: ['Artist'] });
    const found = (/** @type {string} */ name) => response(answer(name, 'Artist', `artist/${name.toLowerCase()}`));

    const background = ['Alpha', 'Bravo', 'Charlie'].map((n) => search.lookup(track(n)));
    await flush();
    const urgent = search.lookup(track('Delta'), { urgent: true });
    await flush();
    expect(pending.map((p) => p.query)).toEqual(['Alpha Artist', 'Bravo Artist']);

    pending[0].resolve(found('Alpha'));
    await flush();
    expect(pending.map((p) => p.query)).toEqual(['Alpha Artist', 'Bravo Artist', 'Delta Artist']);

    pending[1].resolve(found('Bravo'));
    pending[2].resolve(found('Delta'));
    await flush();
    expect(pending[3]?.query).toBe('Charlie Artist');
    pending[3].resolve(found('Charlie'));
    expect((await urgent).kind).toBe('match');
    expect((await Promise.all(background)).map((r) => r.kind)).toEqual(['match', 'match', 'match']);
  });

  it('moves a song waiting in the background to the front when the user asks for it', async () => {
    /** @type {{ query: string, resolve: (r: any) => void }[]} */
    const pending = [];
    const fetch = (/** @type {string} */ url) => new Promise((resolve) => pending.push({ query: queryOf(url), resolve }));
    const search = createSearch({ fetch: /** @type {any} */ (fetch), storage: createFakeStorageArea() });
    const track = (/** @type {string} */ name) => ({ title: name, artists: ['Artist'] });
    const found = (/** @type {string} */ name) => response(answer(name, 'Artist', `artist/${name.toLowerCase()}`));

    const background = ['Alpha', 'Bravo', 'Charlie', 'Echo'].map((n) => search.lookup(track(n)));
    await flush();
    const clicked = search.lookup(track('Echo'), { urgent: true });
    await flush();
    pending[0].resolve(found('Alpha'));
    await flush();
    expect(pending.map((p) => p.query)).toEqual(['Alpha Artist', 'Bravo Artist', 'Echo Artist']);

    for (const name of ['Bravo', 'Echo']) pending.find((p) => p.query === `${name} Artist`)?.resolve(found(name));
    await flush();
    pending.find((p) => p.query === 'Charlie Artist')?.resolve(found('Charlie'));
    expect((await clicked).kind).toBe('match');
    expect((await Promise.all(background)).map((r) => r.kind)).toEqual(['match', 'match', 'match', 'match']);
  });
});
