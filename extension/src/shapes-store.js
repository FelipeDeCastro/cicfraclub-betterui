// @ts-check
// A song's settings, one chrome.storage.sync item per song, capped; least recently used forgotten first:
// chord shapes in `i` (remember-chord-shapes, design D1, D3) and key, capo and tuning per version in `k`
// (remember-song-key, design D2), and its text size in `t` (panel-reading-comfort, design D2). The `shapes:` prefix predates `k` and stays, so synced data needs no migration.

export const SHAPES_PREFIX = 'shapes:';
/** Songs kept at most (sync allows 512 items in all). */
export const MAX_SONGS = 400;
/** Bytes for shapes at most (sync allows ~100 KB in all), counted as key plus JSON. */
export const MAX_BYTES = 90_000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** @typedef {Record<string, Record<string, string>>} SongShapes instrument → chord → mount */
/** @typedef {{ key?: number, capo?: string, tuning?: string }} KeySettingsFor one instrument; absent: the page's default */
/** @typedef {Record<string, Record<string, KeySettingsFor>>} SongKeys version ("" for the main page) → instrument → settings */
/** @typedef {'key' | 'capo' | 'tuning'} KeyField */
/** @typedef {{ u: number, i: SongShapes, k?: SongKeys, t?: number }} Item */
/** @typedef {{ shapes: SongShapes, keys: SongKeys, text: number | null }} SongSettings */
/**
 * @typedef {{
 *   get(key?: string | null): Promise<Record<string, unknown>>,
 *   set(items: Record<string, unknown>): Promise<void>,
 *   remove(keys: string | string[]): Promise<void>,
 * }} Area
 */

/**
 * A song is "/artist/song/": its versions ("simplificada.html") and list parameters share it.
 * @param {string} pathname @returns {string | null}
 */
export function songKeyOf(pathname) {
  const [artist, song] = pathname.split('/').filter(Boolean);
  if (!artist || !song || artist.startsWith('@') || song.includes('.')) return null;
  return `/${artist}/${song}/`;
}

const isObject = (/** @type {unknown} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isShortString = (/** @type {unknown} */ v) => typeof v === 'string' && v.length > 0 && v.length < 80;

/** @param {unknown} raw @returns {SongKeys} */
function parseKeys(raw) {
  /** @type {SongKeys} */
  const keys = {};
  if (!isObject(raw)) return keys;
  for (const [version, byInstrument] of Object.entries(/** @type {object} */ (raw))) {
    if (!isObject(byInstrument)) continue;
    for (const [inst, settings] of Object.entries(byInstrument)) {
      if (!isObject(settings)) continue;
      const { key, capo, tuning } = /** @type {Record<string, unknown>} */ (settings);
      /** @type {KeySettingsFor} */
      const valid = {};
      if (typeof key === 'number' && Number.isInteger(key) && key !== 0 && Math.abs(key) <= 6) valid.key = key;
      if (isShortString(capo)) valid.capo = /** @type {string} */ (capo);
      if (isShortString(tuning)) valid.tuning = /** @type {string} */ (tuning);
      if (Object.keys(valid).length) (keys[version] ??= {})[inst] = valid;
    }
  }
  return keys;
}

/** @param {unknown} raw @returns {Item | null} */
function parseItem(raw) {
  if (!isObject(raw)) return null;
  const { u, i, k, t } = /** @type {Record<string, unknown>} */ (raw);
  if (typeof u !== 'number') return null;
  /** @type {SongShapes} */
  const shapes = {};
  for (const [inst, chords] of Object.entries(isObject(i) ? /** @type {object} */ (i) : {})) {
    if (!isObject(chords)) continue;
    const valid = Object.entries(chords).filter(([, m]) => isShortString(m));
    if (valid.length) shapes[inst] = Object.fromEntries(valid);
  }
  const keys = parseKeys(k);
  const text = typeof t === 'number' && Number.isInteger(t) && t >= 50 && t <= 200 ? t : null;
  return itemOf(u, shapes, keys, text);
}

/** An item with what is remembered, or null when that is nothing. @param {number} u @param {SongShapes} shapes @param {SongKeys} keys @param {number | null} text @returns {Item | null} */
function itemOf(u, shapes, keys, text) {
  const hasKeys = Object.keys(keys).length > 0;
  if (!Object.keys(shapes).length && !hasKeys && text === null) return null;
  return { u, i: shapes, ...(hasKeys ? { k: keys } : {}), ...(text !== null ? { t: text } : {}) };
}

const sizeOf = (/** @type {string} */ key, /** @type {unknown} */ value) => key.length + JSON.stringify(value).length;
/** Out of room (items or bytes); not a write-rate limit, which forgetting songs would not fix. */
const isQuotaError = (/** @type {unknown} */ e) => {
  const message = String(/** @type {Error} */ (e)?.message ?? e);
  return /quota/i.test(message) && !/WRITE_OPERATIONS/i.test(message);
};

/**
 * @param {Area} area
 * @param {{ now?: () => number, maxSongs?: number, maxBytes?: number, onError?: (error: unknown) => void }} [options]
 */
export function createShapesStore(area, { now = Date.now, maxSongs = MAX_SONGS, maxBytes = MAX_BYTES, onError = () => {} } = {}) {
  /** All shape items, as stored. @returns {Promise<[string, Item][]>} */
  async function all() {
    const everything = await area.get(null);
    return Object.entries(everything)
      .filter(([k]) => k.startsWith(SHAPES_PREFIX))
      .map(([k, v]) => /** @type {[string, Item | null]} */ ([k, parseItem(v)]))
      .filter((/** @type {[string, Item | null]} */ e) => e[1] !== null)
      .map((e) => /** @type {[string, Item]} */ (e));
  }

  /** Forgets the songs used longest ago until `key` with `item` fits. @param {string} key @param {Item} item */
  async function makeRoom(key, item) {
    const others = (await all()).filter(([k]) => k !== key).sort((a, b) => a[1].u - b[1].u);
    let bytes = others.reduce((n, [k, v]) => n + sizeOf(k, v), 0) + sizeOf(key, item);
    const drop = [];
    while (others.length && (others.length + 1 > maxSongs || bytes > maxBytes)) {
      const [k, v] = /** @type {[string, Item]} */ (others.shift());
      drop.push(k);
      bytes -= sizeOf(k, v);
    }
    if (drop.length) await area.remove(drop);
  }

  /** @param {string} key @param {Item} item */
  async function write(key, item) {
    try {
      await makeRoom(key, item);
      try {
        await area.set({ [key]: item });
      } catch (error) {
        if (!isQuotaError(error)) throw error;
        // The storage itself is full (other data, or our estimate was off): forget the oldest song, retry once.
        const [oldest] = (await all()).filter(([k]) => k !== key).sort((a, b) => a[1].u - b[1].u);
        if (!oldest) throw error;
        await area.remove(oldest[0]);
        await area.set({ [key]: item });
      }
    } catch (error) {
      onError(error);
    }
  }

  /** @param {string} song */
  async function read(song) {
    try {
      const key = SHAPES_PREFIX + song;
      return parseItem((await area.get(key))[key]);
    } catch (error) {
      onError(error);
      return null;
    }
  }

  /** Writes a song's settings, or removes the song when none are left. @param {string} song @param {SongShapes} shapes @param {SongKeys} keys @param {number | null} text */
  async function save(song, shapes, keys, text) {
    const key = SHAPES_PREFIX + song;
    const item = itemOf(now(), shapes, keys, text);
    if (!item) {
      try { await area.remove(key); } catch (error) { onError(error); }
      return;
    }
    await write(key, item);
  }

  return {
    /** The song's chord shapes. @param {string} song @returns {Promise<SongShapes | null>} */
    async get(song) { return (await read(song))?.i ?? null; },

    /** Everything remembered for the song. @param {string} song @returns {Promise<SongSettings | null>} */
    async getSong(song) {
      const item = await read(song);
      return item ? { shapes: item.i, keys: item.k ?? {}, text: item.t ?? null } : null;
    },

    /**
     * Remembers a version's key, capo or tuning for an instrument, or forgets it with `null` (back to the page's
     * default); the others stay.
     * @param {string} song @param {string} version @param {string} instrument @param {KeyField} field
     * @param {number | string | null} value
     */
    async setKeySetting(song, version, instrument, field, value) {
      const item = await read(song);
      const keys = structuredClone(item?.k ?? {});
      const settings = { ...(keys[version]?.[instrument] ?? {}) };
      if (value === null || value === 0) delete settings[field];
      else /** @type {Record<string, unknown>} */ (settings)[field] = value;
      const byInstrument = { ...(keys[version] ?? {}), [instrument]: settings };
      if (!Object.keys(settings).length) delete byInstrument[instrument];
      keys[version] = byInstrument;
      if (!Object.keys(byInstrument).length) delete keys[version];
      await save(song, item?.i ?? {}, keys, item?.t ?? null);
    },

    /** Remembers the song's text size in percent, or forgets it with `null`. @param {string} song @param {number | null} text */
    async setText(song, text) {
      const item = await read(song);
      if (!item && text === null) return;
      await save(song, item?.i ?? {}, item?.k ?? {}, text);
    },

    /**
     * Remembers a shape, or forgets it with `null`; a song left with no settings is removed.
     * @param {string} song @param {string} instrument @param {string} chord @param {string | null} mount
     */
    async setShape(song, instrument, chord, mount) {
      const item = await read(song);
      const shapes = item?.i ?? {};
      const forInstrument = { ...(shapes[instrument] ?? {}) };
      if (mount === null) delete forInstrument[chord];
      else forInstrument[chord] = mount;
      const next = { ...shapes, [instrument]: forInstrument };
      if (!Object.keys(forInstrument).length) delete next[instrument];
      await save(song, next, item?.k ?? {}, item?.t ?? null);
    },

    /** Marks the song as used, at most once a day (sync limits writes). @param {string} song */
    async touch(song) {
      const item = await read(song);
      if (!item || now() - item.u < DAY_MS) return;
      await write(SHAPES_PREFIX + song, { ...item, u: now() });
    },

    async count() {
      try { return (await all()).length; } catch (error) { onError(error); return 0; }
    },

    async forgetAll() {
      try {
        const keys = (await all()).map(([k]) => k);
        if (keys.length) await area.remove(keys);
      } catch (error) {
        onError(error);
      }
    },
  };
}

/** @typedef {ReturnType<typeof createShapesStore>} ShapesStore */
