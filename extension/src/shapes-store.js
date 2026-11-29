// @ts-check
// Remembered chord shapes, one chrome.storage.sync item per song, capped; least recently used forgotten first
// (remember-chord-shapes, design D1, D3).

export const SHAPES_PREFIX = 'shapes:';
/** Songs kept at most (sync allows 512 items in all). */
export const MAX_SONGS = 400;
/** Bytes for shapes at most (sync allows ~100 KB in all), counted as key plus JSON. */
export const MAX_BYTES = 90_000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** @typedef {Record<string, Record<string, string>>} SongShapes instrument → chord → mount */
/** @typedef {{ u: number, i: SongShapes }} Item */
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

/** @param {unknown} raw @returns {Item | null} */
function parseItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { u, i } = /** @type {Record<string, unknown>} */ (raw);
  if (typeof u !== 'number' || !i || typeof i !== 'object') return null;
  /** @type {SongShapes} */
  const shapes = {};
  for (const [inst, chords] of Object.entries(i)) {
    if (!chords || typeof chords !== 'object') continue;
    const valid = Object.entries(chords).filter(([, m]) => typeof m === 'string' && m.length > 0 && m.length < 80);
    if (valid.length) shapes[inst] = Object.fromEntries(valid);
  }
  return Object.keys(shapes).length ? { u, i: shapes } : null;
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

  return {
    /** @param {string} song @returns {Promise<SongShapes | null>} */
    async get(song) { return (await read(song))?.i ?? null; },

    /**
     * Remembers a shape, or forgets it with `null`; a song left with no shapes is removed.
     * @param {string} song @param {string} instrument @param {string} chord @param {string | null} mount
     */
    async setShape(song, instrument, chord, mount) {
      const key = SHAPES_PREFIX + song;
      const shapes = (await read(song))?.i ?? {};
      const forInstrument = { ...(shapes[instrument] ?? {}) };
      if (mount === null) delete forInstrument[chord];
      else forInstrument[chord] = mount;
      const next = { ...shapes, [instrument]: forInstrument };
      if (!Object.keys(forInstrument).length) delete next[instrument];
      if (!Object.keys(next).length) {
        try { await area.remove(key); } catch (error) { onError(error); }
        return;
      }
      await write(key, { u: now(), i: next });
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
