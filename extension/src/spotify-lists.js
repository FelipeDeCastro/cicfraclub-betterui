// @ts-check
// Chord icons in the Spotify web player's lists (spotify-song-lists D3, D7; tasks 4.2–4.4). Every song row gets one
// button in its title cell. A click opens that song in the side panel; nothing is searched unless the user clicks,
// or turns on "show which songs have chords", which searches only songs that stay on screen for a moment.
// The song is always read from the row at the moment it is needed: Spotify reuses rows while scrolling.
import { songRows, readTrack, iconCell, rowPlace, findRow, rowWithoutSong, listPresent, nowPlaying, barAnchor, trackId } from './spotify-page.js';
import { OPEN, LOOKUP, PLAYING, KEY_STEP, KEY_TEXT } from './spotify-messages.js';
import { listenStepKeys, listenTextKeys } from './step-keys.js';

export const ICON_CLASS = 'cbu-chords';
const BAR_CLASS = 'cbu-chords--bar';
const CELL_CLASS = 'cbu-cell';
const SCAN_MS = 150;
/** How long a row stays on screen before it is searched, with "show which songs have chords" on. */
const DWELL_MS = 400;
const STEP_WAIT_MS = 100;
const STEP_TRIES = 15;

/** @typedef {import('./match.js').Track} Track */
/** @typedef {'unknown' | 'match' | 'other' | 'none'} IconState */
/** @typedef {(key: string, subs?: string | string[]) => string} Translate */

const SVG = 'http://www.w3.org/2000/svg';
/** A chord diagram; "other" adds a question mark and "none" a slash, so the state never rests on colour alone. */
const GLYPH_PATHS = {
  grid: 'M3 2.5h10M3 2.5v11M6.33 2.5v11M9.67 2.5v11M13 2.5v11M3 6.2h10M3 9.9h10M3 13.5h10',
  other: 'M11.2 9.6a1.6 1.6 0 1 1 2.2 1.5c-.4.2-.6.5-.6.9v.4M12.8 14.2v.1',
  none: 'M2 14 14 2',
};

/** @param {Document} doc @param {IconState} state */
function glyph(doc, state) {
  const svg = doc.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('data-glyph', state);
  const grid = doc.createElementNS(SVG, 'path');
  grid.setAttribute('d', GLYPH_PATHS.grid);
  svg.append(grid);
  for (const [cx, cy] of [[6.33, 8], [9.67, 4.4]]) {
    const dot = doc.createElementNS(SVG, 'circle');
    dot.setAttribute('cx', String(cx));
    dot.setAttribute('cy', String(cy));
    dot.setAttribute('r', '1.6');
    dot.setAttribute('class', 'cbu-dot');
    svg.append(dot);
  }
  if (state === 'other' || state === 'none') {
    const mark = doc.createElementNS(SVG, 'path');
    mark.setAttribute('d', GLYPH_PATHS[state]);
    mark.setAttribute('class', 'cbu-mark');
    svg.append(mark);
  }
  return svg;
}

/**
 * @param {{
 *   doc: Document,
 *   send: (message: any) => Promise<any>,
 *   t: Translate,
 *   IntersectionObserverImpl?: typeof IntersectionObserver,
 *   alive?: () => boolean,
 * }} options
 * alive: false once this copy of the script is dead (the extension was updated or reloaded under the page, or a
 * newer copy took over): it then removes its icons and stops.
 */
export function createSpotifyLists({ doc, send, t, IntersectionObserverImpl = globalThis.IntersectionObserver, alive = () => true }) {
  let running = false;
  let mark = false;
  /** @type {MutationObserver | null} */
  let observer = null;
  /** @type {IntersectionObserver | null} */
  let visible = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let scanTimer;
  /** @type {WeakMap<HTMLButtonElement, Element>} the row each icon belongs to */
  const hostOf = new WeakMap();
  /** @type {WeakMap<HTMLButtonElement, string>} the song each icon was last painted for */
  const paintedFor = new WeakMap();
  /** @type {Map<string, IconState>} results of searches made for marking, by song */
  const results = new Map();
  /** @type {Set<string>} songs being searched for marking */
  const asked = new Set();
  /** @type {WeakMap<Element, ReturnType<typeof setTimeout>>} */
  const dwell = new WeakMap();
  /** @type {{ place: import('./spotify-page.js').RowPlace | null, id: string } | null} the song open in the panel */
  let current = null;
  let playingId = '';
  /** @type {HTMLButtonElement | null} the icon in the now-playing bar */
  let barButton = null;

  const icons = () => /** @type {HTMLButtonElement[]} */ ([...doc.querySelectorAll(`.${ICON_CLASS}`)]);

  /** @param {HTMLButtonElement} button @param {Track} track */
  function paint(button, track) {
    const id = trackId(track);
    const state = mark ? results.get(id) ?? 'unknown' : 'unknown';
    const key = state === 'other' ? 'spotifyIconOther' : state === 'none' ? 'spotifyIconNone' : 'spotifyIconOpen';
    button.setAttribute('aria-label', t(key, track.title));
    button.title = t(key, track.title);
    if (button.dataset.state !== state || !button.firstChild) {
      button.dataset.state = state;
      button.replaceChildren(glyph(doc, state));
    }
    if (current?.id === id) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
    paintedFor.set(button, id);
  }

  const repaint = () => {
    for (const button of icons()) {
      const host = hostOf.get(button);
      const track = host && readTrack(host);
      if (track) paint(button, track);
    }
    const playing = barButton && nowPlaying(doc);
    if (barButton && playing) paint(barButton, playing);
  };

  /** @param {Track | null} track @param {import('./spotify-page.js').RowPlace | null} place */
  function openTrack(track, place) {
    if (!track) return;
    current = { place, id: trackId(track) };
    send({ type: OPEN, track }).catch(() => {});
    repaint();
  }

  /** @param {Element} row */
  const open = (row) => openTrack(readTrack(row), rowPlace(row));

  /** @param {Element | null} row the row it belongs to; none for the now-playing bar's */
  function makeIcon(row) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = ICON_CLASS;
    if (row) hostOf.set(button, row);
    // Spotify plays a row on double click and selects it on click or mousedown: keep those to the icon.
    for (const type of ['mousedown', 'pointerdown', 'dblclick', 'contextmenu']) button.addEventListener(type, (e) => e.stopPropagation());
    button.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
    button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // The bar's song has no list: the panel's arrows then have nothing to step through.
      if (row) open(row);
      else openTrack(nowPlaying(doc), null);
    });
    return button;
  }

  /** The icon in the now-playing bar, just before the lyrics button, while a song is playing (or paused). */
  function decorateBar() {
    const playing = nowPlaying(doc);
    const anchor = playing && barAnchor(doc);
    if (!playing || !anchor) {
      barButton?.remove();
      barButton = null;
      return;
    }
    if (!barButton) {
      barButton = makeIcon(null);
      barButton.classList.add(BAR_CLASS);
    }
    if (barButton.nextElementSibling !== anchor) anchor.before(barButton);
    if (paintedFor.get(barButton) !== trackId(playing)) paint(barButton, playing);
  }

  /** @param {Element} row */
  function decorate(row) {
    const cell = iconCell(row);
    let button = /** @type {HTMLButtonElement | null} */ (cell?.querySelector(`:scope > .${ICON_CLASS}`) ?? null);
    const track = readTrack(row);
    if (!track || !cell) {
      button?.remove();
      cell?.classList.remove(CELL_CLASS);
      return;
    }
    if (!button) {
      button = makeIcon(row);
      cell.classList.add(CELL_CLASS);
      cell.append(button);
      visible?.observe(row);
    }
    if (paintedFor.get(button) !== trackId(track) || button.dataset.state !== (mark ? results.get(trackId(track)) ?? 'unknown' : 'unknown')) paint(button, track);
  }

  function scan() {
    scanTimer = undefined;
    if (!running) return;
    if (!alive()) { stop(); return; }
    observer?.disconnect(); // our own changes don't schedule another scan
    for (const row of songRows(doc)) decorate(row);
    decorateBar();
    observer?.observe(doc.body, { childList: true, subtree: true, characterData: true });
    const playing = nowPlaying(doc);
    if (playing && trackId(playing) !== playingId) {
      playingId = trackId(playing);
      send({ type: PLAYING, track: playing }).catch(() => {});
    }
  }
  const schedule = () => { if (running && scanTimer === undefined) scanTimer = setTimeout(scan, SCAN_MS); };

  /** With marking on: search a row's song once it has stayed on screen. @param {Element} row */
  async function lookUp(row) {
    const track = readTrack(row);
    if (!track || !row.isConnected || !mark) return;
    const id = trackId(track);
    if (results.has(id) || asked.has(id)) return;
    asked.add(id);
    try {
      const answer = await send({ type: LOOKUP, track });
      const kind = answer?.kind;
      if (mark && (kind === 'match' || kind === 'other' || kind === 'none')) results.set(id, kind);
    } catch {
      // not reachable: the icon stays as it was
    } finally {
      asked.delete(id);
    }
    if (mark) repaint();
  }

  function watchVisible() {
    if (!IntersectionObserverImpl || visible) return;
    visible = new IntersectionObserverImpl((entries) => {
      for (const { target, isIntersecting } of entries) {
        clearTimeout(dwell.get(target));
        if (isIntersecting) dwell.set(target, setTimeout(() => lookUp(target), DWELL_MS)); // rows flying past aren't searched
      }
    });
    for (const button of icons()) {
      const host = hostOf.get(button);
      if (host) visible.observe(host);
    }
  }
  function unwatchVisible() {
    visible?.disconnect();
    visible = null;
  }

  const wait = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /** "," and "." (D11): the background opens the panel and steps this tab. @type {(() => void) | null} */
  let stopKeys = null;

  function stop() {
    stopKeys?.();
    stopKeys = null;
    running = false;
    clearTimeout(scanTimer);
    scanTimer = undefined;
    observer?.disconnect();
    observer = null;
    unwatchVisible();
    for (const button of icons()) button.remove();
    barButton = null;
    for (const cell of doc.querySelectorAll(`.${CELL_CLASS}`)) cell.classList.remove(CELL_CLASS);
  }

  return {
    start() {
      if (running) return;
      running = true;
      // Sent within the key press, so the panel can open (D11).
      const win = /** @type {Window} */ (doc.defaultView);
      const stopStep = listenStepKeys(win, (dir) => { send({ type: KEY_STEP, dir }).catch(() => {}); return true; });
      // Heard by the panel, when it is open.
      const stopText = listenTextKeys(win, (dir) => { send({ type: KEY_TEXT, dir }).catch(() => {}); return true; });
      stopKeys = () => { stopStep(); stopText(); };
      observer = new MutationObserver(schedule);
      if (mark) watchVisible();
      scan();
    },

    stop,

    /** "Show which songs have chords". @param {boolean} on */
    setMark(on) {
      if (mark === on) return;
      mark = on;
      if (!on) {
        unwatchVisible();
        results.clear();
      } else if (running) {
        watchVisible();
      }
      repaint();
    },

    /**
     * The song after (1) or before (-1) the one open in the panel, in the list it came from. Scrolls Spotify's list to
     * it, which also makes Spotify render the rows after it.
     * @param {1 | -1} dir
     * @returns {Promise<{ ok: true, track: Track } | { ok: false, reason: 'end' | 'gone' }>}
     */
    async step(dir) {
      const place = current?.place;
      if (!place || !listPresent(doc, place)) return { ok: false, reason: 'gone' };
      let index = place.index;
      for (;;) {
        index += dir;
        if (place.kind === 'grid' && (index < 1 || (place.count && index > place.count))) return { ok: false, reason: 'end' };
        if (index < 0) return { ok: false, reason: 'end' };
        const target = { ...place, index };
        if (rowWithoutSong(doc, target)) continue; // a header, or an artist or playlist in the search's list
        let row = findRow(doc, target);
        // Row 1 is a song only in lists that show one (the search's); elsewhere it is the header or nothing at all
        // (the artist page's "Populares" starts at 2; seen live on 2026-12-20).
        if (!row && place.kind === 'grid' && index === 1) return { ok: false, reason: 'end' };
        if (!row && place.kind === 'grid') {
          // Not rendered: scroll the nearest rendered row of that list towards it, then look again.
          for (let tries = 0; !row && tries < STEP_TRIES; tries++) {
            const near = findRow(doc, { ...place, index: index - dir }) ?? findRow(doc, place);
            near?.scrollIntoView?.({ block: 'center' });
            await wait(STEP_WAIT_MS);
            row = findRow(doc, target);
          }
          if (!row) return listPresent(doc, place) ? { ok: false, reason: 'end' } : { ok: false, reason: 'gone' };
        }
        if (!row) return { ok: false, reason: 'end' };
        const track = readTrack(row);
        if (!track) continue; // an episode or a row without an artist: skip it
        row.scrollIntoView?.({ block: 'center' });
        current = { place: rowPlace(row) ?? target, id: trackId(track) };
        repaint();
        return { ok: true, track };
      }
    },

    /** The song in the now-playing bar. */
    now: () => nowPlaying(doc),
  };
}
