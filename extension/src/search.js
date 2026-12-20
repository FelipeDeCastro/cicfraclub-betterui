// @ts-check
// Cifra Club's search, as the background uses it (spotify-song-lists, design D3). All knowledge of the endpoint
// lives here and in match.js. Sends only the search text, without cookies; at most two requests at a time, the
// user's own requests first; results kept in the storage area given (chrome.storage.session: gone when Chrome
// closes), failures never kept.
import { findSong, norm, parseResponse } from './match.js';

/** Undocumented: answers JSON wrapped in parentheses (test/fixtures/search/search-response.txt). */
export const SEARCH_URL = 'https://solr.sscdn.co/cc/h2/?q=';
export const CACHE_PREFIX = 'search:';
export const TIMEOUT_MS = 8000;
export const MAX_ACTIVE = 2;

/** @typedef {import('./match.js').Track} Track */
/** @typedef {import('./match.js').ScoredDoc} ScoredDoc */
/** @typedef {{ kind: 'match' | 'other' | 'none', matches: ScoredDoc[], others: ScoredDoc[] }} Found */
/** @typedef {Found | { kind: 'unreachable' }} LookupResult */
/** @typedef {{ get: (key: string) => Promise<Record<string, any>>, set: (items: Record<string, any>) => Promise<void> }} Storage what it needs of a chrome.storage area */
/** @typedef {(url: string, init: RequestInit) => Promise<{ ok: boolean, status: number, text: () => Promise<string> }>} Fetch */

/** Where a song's result is kept: its normalised title and artists. @param {Track} track */
export const cacheKey = (track) => `${CACHE_PREFIX}${norm(track.title)}|${track.artists.map(norm).join(',')}`;

/**
 * @param {{ fetch: Fetch, storage: Storage, timeoutMs?: number, maxActive?: number }} options
 */
export function createSearch({ fetch, storage, timeoutMs = TIMEOUT_MS, maxActive = MAX_ACTIVE }) {
  /** @typedef {{ urgent: boolean }} Job */
  let active = 0;
  /** @type {{ job: Job, start: () => void }[]} */
  const waiting = [];
  /** @type {Map<string, { job: Job, result: Promise<LookupResult> }>} */
  const inflight = new Map();

  /** Waits for a free request slot; the user's own requests are let through first. @param {Job} job */
  const acquire = (job) => {
    if (active < maxActive) {
      active++;
      return Promise.resolve();
    }
    return new Promise((start) => waiting.push({ job, start: () => start(undefined) }));
  };
  const release = () => {
    const i = waiting.findIndex((w) => w.job.urgent);
    const [next] = waiting.splice(i >= 0 ? i : 0, 1);
    if (next) next.start();
    else active--;
  };

  /** One request to the search. Throws on any failure. @param {string} query @param {Job} job */
  const request = async (query, job) => {
    await acquire(job);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(SEARCH_URL + encodeURIComponent(query), { mode: 'cors', credentials: 'omit', signal: controller.signal });
      if (!res.ok) throw new Error(`Search answered ${res.status}`);
      return parseResponse(await res.text());
    } finally {
      clearTimeout(timer);
      release();
    }
  };

  /** @param {string} key @returns {Promise<Found | undefined>} */
  const readKept = async (key) => {
    try {
      return /** @type {any} */ (await storage.get(key))[key];
    } catch {
      return undefined;
    }
  };

  /** @param {Track} track @param {string} key @param {Job} job @returns {Promise<LookupResult>} */
  const run = async (track, key, job) => {
    const kept = await readKept(key);
    if (kept) return kept;
    /** @type {Found} */
    let found;
    try {
      const { matches, others } = await findSong(track, (q) => request(q, job));
      found = { kind: matches.length ? 'match' : others.length ? 'other' : 'none', matches, others };
    } catch {
      return { kind: 'unreachable' };
    }
    try {
      await storage.set({ [key]: found });
    } catch {
      // Not kept: the next lookup searches again.
    }
    return found;
  };

  return {
    /**
     * Looks a song up on Cifra Club. `urgent`: the user asked for this song (icon, arrows, following), so it goes
     * before songs looked up in advance, also if it was already waiting.
     * @param {Track} track @param {{ urgent?: boolean }} [options] @returns {Promise<LookupResult>}
     */
    lookup(track, { urgent = false } = {}) {
      const key = cacheKey(track);
      const running = inflight.get(key);
      if (running) {
        if (urgent) running.job.urgent = true;
        return running.result;
      }
      const job = { urgent };
      const result = run(track, key, job).finally(() => inflight.delete(key));
      inflight.set(key, { job, result });
      return result;
    },
  };
}

/** @typedef {ReturnType<typeof createSearch>} Search */
