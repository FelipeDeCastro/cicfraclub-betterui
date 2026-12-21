// @ts-check
// Matches a Spotify song to a Cifra Club page (spotify-song-lists, design D4). Pure functions, no browser APIs.
// Ported from the prototype (openspec change reference/match.js). The thresholds come from the 22 songs checked
// live: any change must keep test/fixtures/search/matching-results.md passing.

/** @typedef {{ title: string, artists: string[] }} Track a song as a Spotify row shows it */
/** @typedef {{ title: string, artist: string, url: string }} SearchDoc a song in Cifra Club's search answer */
/** @typedef {SearchDoc & { score: number }} ScoredDoc */
/** @typedef {{ matches: ScoredDoc[], others: ScoredDoc[] }} Ranked matches: same song, same artist; others: same title, another artist */

const SITE = 'https://www.cifraclub.com.br';

/** Words that mark an addition to a title ("- Remastered 2009", "(Ao Vivo)", "(feat. …)"), not the title itself. */
const NOISE = /\b(remaster(ed|izado|izada)?|ao vivo|live|vers(ion|ão|ao)|edit|re?mix|mono|stereo|ac[uú]stic[oa]|acoustic|bonus|b[oô]nus|deluxe|single|feat|ft|featuring|with|part|participa[cç][aã]o|from|trilha|soundtrack|unplugged|demo|session|sess[aã]o)\b/i;

/** Thresholds from the 22-song run (design D4). */
const TITLE_MIN = 0.78;
const ARTIST_MIN = 0.7;
const OTHER_ARTIST_TITLE_MIN = 0.9;
const MAX_RESULTS = 5;

/** Artists that Spotify and Cifra Club name differently. Keys and values are normalised names. */
const ALIASES = /** @type {Record<string, string>} */ ({ 'antonio carlos jobim': 'tom jobim' });

/** Lower case, no accents, no apostrophes, "&" as "e", other punctuation as spaces. @param {string} s */
export const norm = (s) =>
  (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' e ').replace(/['’`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The title without additions: noisy parentheses, trailing " - Remastered" parts and "feat. …". @param {string} title */
export function cleanTitle(title) {
  let t = title.replace(/\s*[([]([^)\]]*)[)\]]/g, (m, inner) => (NOISE.test(inner) ? '' : m));
  const parts = t.split(/\s+[-–—]\s+/);
  while (parts.length > 1 && NOISE.test(parts[parts.length - 1])) parts.pop();
  t = parts.join(' - ').replace(/\s+(feat|ft)\.?\s.*$/i, '');
  return t.trim() || title;
}

/** The text without any parenthesised part. @param {string} s */
const bare = (s) => s.replace(/\s*[([][^)\]]*[)\]]/g, '').trim() || s;

/** Dice coefficient of letter pairs, ignoring spaces: 1 is the same text, 0 nothing in common. @param {string} a @param {string} b */
export function similarity(a, b) {
  a = norm(a).replace(/ /g, '');
  b = norm(b).replace(/ /g, '');
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  /** @type {Map<string, number>} */
  const pairs = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const p = a.slice(i, i + 2);
    pairs.set(p, (pairs.get(p) || 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const p = b.slice(i, i + 2);
    const n = pairs.get(p) || 0;
    if (n) { hits++; pairs.set(p, n - 1); }
  }
  return (2 * hits) / (a.length + b.length - 2);
}

/** An artist's name for comparing: normalised, known aliases resolved, a leading article dropped. @param {string} s */
export const artistName = (s) => {
  const n = norm(s);
  return ALIASES[n] || n.replace(/^(the|os|as|o|a) /, '');
};

/** @param {string} artistSlug @param {string} songSlug */
export const songUrl = (artistSlug, songSlug) => `${SITE}/${encodeURIComponent(artistSlug)}/${encodeURIComponent(songSlug)}/`;

/**
 * The songs in Cifra Club's search answer (JSON wrapped in parentheses). Throws when the answer can't be read.
 * @param {string} text @returns {SearchDoc[]}
 */
export function parseResponse(text) {
  const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  /** @type {{ t?: unknown, m?: string, a?: string, d?: string, u?: string }[]} */
  const docs = json?.response?.docs;
  if (!Array.isArray(docs)) throw new Error('Unexpected search answer');
  return docs
    .filter((d) => String(d.t) === '2' && d.d && d.u)
    .map((d) => ({ title: d.m ?? '', artist: d.a ?? '', url: songUrl(/** @type {string} */ (d.d), /** @type {string} */ (d.u)) }));
}

/**
 * Splits search results into the same song by the same artist, and the same title by others; best first.
 * @param {Track} track @param {SearchDoc[]} docs @returns {Ranked}
 */
export function rank(track, docs) {
  const wanted = cleanTitle(track.title);
  const seen = new Set();
  /** @type {ScoredDoc[]} */
  const matches = [];
  /** @type {ScoredDoc[]} */
  const others = [];
  for (const d of docs) {
    if (seen.has(d.url)) continue;
    seen.add(d.url);
    const t = Math.max(similarity(wanted, d.title), similarity(bare(wanted), bare(d.title)) - 0.02);
    const a = Math.max(0, ...track.artists.map((x) => similarity(artistName(x), artistName(d.artist))));
    const item = { ...d, score: t + a };
    if (t >= TITLE_MIN && a >= ARTIST_MIN) matches.push(item);
    else if (t >= OTHER_ARTIST_TITLE_MIN) others.push(item);
  }
  /** @param {ScoredDoc} x @param {ScoredDoc} y */
  const best = (x, y) => y.score - x.score;
  return { matches: matches.sort(best).slice(0, MAX_RESULTS), others: others.sort(best).slice(0, MAX_RESULTS) };
}

/** What to search, in order: the clean title with each of the first two artists, then the title alone. @param {Track} track */
export function queries(track) {
  const t = bare(cleanTitle(track.title));
  return [...new Set([...track.artists.slice(0, 2).map((a) => `${t} ${a}`), t])];
}

/**
 * Searches query by query until the song is found, ranking everything found so far. A search failure is passed on.
 * @param {Track} track @param {(query: string) => Promise<SearchDoc[]>} search @returns {Promise<Ranked>}
 */
export async function findSong(track, search) {
  /** @type {SearchDoc[]} */
  let docs = [];
  /** @type {Ranked} */
  let result = { matches: [], others: [] };
  for (const q of queries(track)) {
    docs = docs.concat(await search(q));
    result = rank(track, docs);
    if (result.matches.length) break;
  }
  return result;
}
