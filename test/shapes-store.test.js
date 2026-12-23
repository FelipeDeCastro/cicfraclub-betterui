import { describe, it, expect, vi } from 'vitest';
import { createFakeStorageArea } from './fake-storage.js';
import { createShapesStore, songKeyOf, SHAPES_PREFIX } from '../extension/src/shapes-store.js';

const DAY = 24 * 60 * 60 * 1000;
const clock = (start = Date.UTC(2026, 10, 28)) => { let t = start; return { now: () => t, advance: (/** @type {number} */ ms) => { t += ms; } }; };

describe('songKeyOf', () => {
  it('keys a song by artist and song, shared by its versions and list parameters', () => {
    expect(songKeyOf('/ben-harper/shes-only-happy-in-the-sun/')).toBe('/ben-harper/shes-only-happy-in-the-sun/');
    expect(songKeyOf('/ben-harper/shes-only-happy-in-the-sun/simplificada.html')).toBe('/ben-harper/shes-only-happy-in-the-sun/');
    expect(songKeyOf('/ben-harper/shes-only-happy-in-the-sun')).toBe('/ben-harper/shes-only-happy-in-the-sun/');
  });

  it('is null for pages that are not songs', () => {
    expect(songKeyOf('/ben-harper/')).toBeNull();
    expect(songKeyOf('/@4792625/repertorio/28412038/')).toBeNull();
    expect(songKeyOf('/')).toBeNull();
  });
});

describe('shapes store', () => {
  const SONG = '/ben-harper/shes-only-happy-in-the-sun/';

  it('remembers a shape per song, instrument and chord, in one synced item per song', async () => {
    const area = createFakeStorageArea();
    const c = clock();
    const store = createShapesStore(area, { now: c.now });
    await store.setShape(SONG, 'guitar', 'Bm', 'X 2 4 2 3 2');
    await store.setShape(SONG, 'ukulele', 'Bm', 'X 4 3 2');
    expect(await store.get(SONG)).toEqual({ guitar: { Bm: 'X 2 4 2 3 2' }, ukulele: { Bm: 'X 4 3 2' } });
    expect(Object.keys(area.data)).toEqual([SHAPES_PREFIX + SONG]);
    expect(area.data[SHAPES_PREFIX + SONG].u).toBe(c.now());
  });

  it('forgets a chord, and the song once it has no shapes left', async () => {
    const area = createFakeStorageArea();
    const store = createShapesStore(area);
    await store.setShape(SONG, 'guitar', 'Bm', 'X 2 4 2 3 2');
    await store.setShape(SONG, 'guitar', 'A', '5 7 7 6 5 5');
    await store.setShape(SONG, 'guitar', 'Bm', null);
    expect(await store.get(SONG)).toEqual({ guitar: { A: '5 7 7 6 5 5' } });
    await store.setShape(SONG, 'guitar', 'A', null);
    expect(await store.get(SONG)).toBeNull();
    expect(area.data).toEqual({});
  });

  it('counts songs and forgets them all, leaving other settings', async () => {
    const area = createFakeStorageArea({ prefs: { schema: 1, enabled: true, split: 'normal', height: null, width: null } });
    const store = createShapesStore(area);
    await store.setShape('/a/one/', 'guitar', 'A', '5 7 7 6 5 5');
    await store.setShape('/a/two/', 'guitar', 'A', '5 7 7 6 5 5');
    expect(await store.count()).toBe(2);
    await store.forgetAll();
    expect(await store.count()).toBe(0);
    expect(Object.keys(area.data)).toEqual(['prefs']);
  });

  it('keeps at most maxSongs songs, forgetting the one used longest ago', async () => {
    const area = createFakeStorageArea();
    const c = clock();
    const store = createShapesStore(area, { now: c.now, maxSongs: 3 });
    for (const s of ['/a/one/', '/a/two/', '/a/three/']) { await store.setShape(s, 'guitar', 'A', '5 7 7 6 5 5'); c.advance(DAY * 2); }
    await store.touch('/a/one/'); // used again: no longer the oldest
    c.advance(1000);
    await store.setShape('/a/four/', 'guitar', 'A', '5 7 7 6 5 5');
    expect(Object.keys(area.data).sort()).toEqual(['/a/four/', '/a/one/', '/a/three/'].map((s) => SHAPES_PREFIX + s).sort());
  });

  it('keeps under maxBytes, forgetting the songs used longest ago', async () => {
    const area = createFakeStorageArea();
    const c = clock();
    const store = createShapesStore(area, { now: c.now, maxBytes: 260 });
    for (const s of ['/a/one/', '/a/two/', '/a/three/']) { await store.setShape(s, 'guitar', 'A', '5 7 7 6 5 5'); c.advance(1000); }
    await store.setShape('/a/four/', 'guitar', 'Bm', 'X 2 4 2 3 2');
    const kept = Object.keys(area.data);
    expect(kept).toContain(SHAPES_PREFIX + '/a/four/');
    expect(kept).not.toContain(SHAPES_PREFIX + '/a/one/');
    const bytes = Object.entries(area.data).reduce((n, [k, v]) => n + k.length + JSON.stringify(v).length, 0);
    expect(bytes).toBeLessThanOrEqual(260);
  });

  it('makes room and retries once when the storage itself refuses for quota', async () => {
    const area = createFakeStorageArea({}, { maxItems: 2 });
    const c = clock();
    const store = createShapesStore(area, { now: c.now, maxSongs: 400 });
    await store.setShape('/a/one/', 'guitar', 'A', '5 7 7 6 5 5'); c.advance(1000);
    await store.setShape('/a/two/', 'guitar', 'A', '5 7 7 6 5 5'); c.advance(1000);
    await store.setShape('/a/three/', 'guitar', 'A', '5 7 7 6 5 5');
    expect(Object.keys(area.data).sort()).toEqual([SHAPES_PREFIX + '/a/three/', SHAPES_PREFIX + '/a/two/'].sort());
  });

  it('never forgets songs because of a write-rate limit', async () => {
    const area = createFakeStorageArea();
    const onError = vi.fn();
    const store = createShapesStore(area, { onError });
    await store.setShape('/a/one/', 'guitar', 'A', '5 7 7 6 5 5');
    area.set = async () => { throw new Error('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded'); };
    await store.setShape('/a/two/', 'guitar', 'A', '5 7 7 6 5 5');
    expect(Object.keys(area.data)).toEqual([SHAPES_PREFIX + '/a/one/']);
    expect(onError).toHaveBeenCalled();
  });

  it('refreshes "last used" at most once a day', async () => {
    const area = createFakeStorageArea();
    const c = clock();
    const store = createShapesStore(area, { now: c.now });
    await store.setShape(SONG, 'guitar', 'Bm', 'X 2 4 2 3 2');
    const writes = area.writes;
    c.advance(DAY / 2);
    await store.touch(SONG);
    expect(area.writes).toBe(writes);
    c.advance(DAY);
    await store.touch(SONG);
    expect(area.writes).toBe(writes + 1);
    expect(area.data[SHAPES_PREFIX + SONG].u).toBe(c.now());
  });

  it('never throws when storage fails, and reports it', async () => {
    const area = createFakeStorageArea();
    area.set = async () => { throw new Error('Extension context invalidated.'); };
    const onError = vi.fn();
    const store = createShapesStore(area, { onError });
    await expect(store.setShape(SONG, 'guitar', 'Bm', 'X 2 4 2 3 2')).resolves.toBeUndefined();
    expect(onError).toHaveBeenCalled();
  });

  it('ignores malformed items', async () => {
    const area = createFakeStorageArea({ [SHAPES_PREFIX + SONG]: { u: 'yesterday', i: { guitar: { Bm: 42 } } } });
    const store = createShapesStore(area);
    expect(await store.get(SONG)).toBeNull();
  });
});

describe('song settings: key, capo and tuning next to shapes (remember-song-key, design D2)', () => {
  const SONG = '/tim-maia/azul-da-cor-do-mar/';

  it('remembers each setting per version and instrument, in the same item as the shapes', async () => {
    const area = createFakeStorageArea();
    const store = createShapesStore(area);
    await store.setShape(SONG, 'guitar', 'Bm', 'X 2 4 2 3 2');
    await store.setKeySetting(SONG, '', 'guitar', 'key', -2);
    await store.setKeySetting(SONG, '', 'guitar', 'capo', '2');
    await store.setKeySetting(SONG, 'simplificada.html', 'guitar', 'capo', 'none');
    await store.setKeySetting(SONG, '', 'viola', 'tuning', '1/2');
    expect(await store.getSong(SONG)).toEqual({
      shapes: { guitar: { Bm: 'X 2 4 2 3 2' } },
      keys: { '': { guitar: { key: -2, capo: '2' }, viola: { tuning: '1/2' } }, 'simplificada.html': { guitar: { capo: 'none' } } },
      text: null,
    });
    expect(await store.get(SONG)).toEqual({ guitar: { Bm: 'X 2 4 2 3 2' } }); // shapes as before
    expect(Object.keys(area.data)).toEqual([SHAPES_PREFIX + SONG]);
  });

  it('forgets one setting and keeps the others; the item goes once nothing is left', async () => {
    const area = createFakeStorageArea();
    const store = createShapesStore(area);
    await store.setKeySetting(SONG, '', 'guitar', 'key', 1);
    await store.setKeySetting(SONG, '', 'guitar', 'capo', '2');
    await store.setKeySetting(SONG, '', 'guitar', 'capo', null);
    expect((await store.getSong(SONG))?.keys).toEqual({ '': { guitar: { key: 1 } } });
    await store.setKeySetting(SONG, '', 'guitar', 'key', null);
    expect(await store.getSong(SONG)).toBeNull();
    expect(area.data).toEqual({});
  });

  it('keeps the key settings when the last shape is forgotten, and the shapes when the key settings go', async () => {
    const area = createFakeStorageArea();
    const store = createShapesStore(area);
    await store.setShape(SONG, 'guitar', 'Bm', 'X 2 4 2 3 2');
    await store.setKeySetting(SONG, '', 'guitar', 'capo', '2');
    await store.setShape(SONG, 'guitar', 'Bm', null);
    expect(await store.getSong(SONG)).toEqual({ shapes: {}, keys: { '': { guitar: { capo: '2' } } }, text: null });
    await store.setShape(SONG, 'guitar', 'Bm', 'X 2 4 2 3 2');
    await store.setKeySetting(SONG, '', 'guitar', 'capo', null);
    expect(await store.getSong(SONG)).toEqual({ shapes: { guitar: { Bm: 'X 2 4 2 3 2' } }, keys: {}, text: null });
  });

  it('counts songs with either part toward one cap, least recently used forgotten first', async () => {
    const area = createFakeStorageArea();
    const c = clock();
    const store = createShapesStore(area, { now: c.now, maxSongs: 2 });
    await store.setShape('/a/one/', 'guitar', 'Bm', 'X 2 4 2 3 2'); c.advance(1000);
    await store.setKeySetting('/a/two/', '', 'guitar', 'capo', '2'); c.advance(1000);
    expect(await store.count()).toBe(2);
    await store.setKeySetting('/a/three/', '', 'guitar', 'key', 3);
    expect(Object.keys(area.data).sort()).toEqual([SHAPES_PREFIX + '/a/three/', SHAPES_PREFIX + '/a/two/']);
    await store.forgetAll();
    expect(area.data).toEqual({});
  });

  it('ignores malformed key settings', async () => {
    const area = createFakeStorageArea({ [SHAPES_PREFIX + SONG]: { u: 1, i: {}, k: { '': { guitar: { key: 'x', capo: 2, tuning: '1/2', other: 1 } }, bad: 3 } } });
    const store = createShapesStore(area);
    expect(await store.getSong(SONG)).toEqual({ shapes: {}, keys: { '': { guitar: { tuning: '1/2' } } }, text: null });
  });

  it('writes items that version 2.1 still reads: shapes in `i`, key settings only in `k`', async () => {
    const area = createFakeStorageArea();
    const store = createShapesStore(area);
    await store.setKeySetting(SONG, '', 'guitar', 'capo', '2');
    expect(area.data[SHAPES_PREFIX + SONG]).toEqual({ u: expect.any(Number), i: {}, k: { '': { guitar: { capo: '2' } } } });
  });
});
