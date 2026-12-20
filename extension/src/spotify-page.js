// @ts-check
// Everything the extension knows about the Spotify web player's markup (spotify-song-lists D7), like site.js for
// Cifra Club. Checked against test/fixtures/spotify/ (task 1.4). Class names are hashed: never use them. Links carry
// a locale prefix (/intl-pt/artist/…), so they are matched with href*=, never href^=.

/** @typedef {import('./match.js').Track} Track */
/**
 * Where a row sits, to find its neighbours again after Spotify re-renders or reuses rows.
 * grid: a list (playlist, radio, album, artist page, search) by its label and the row's aria-rowindex (1 is the
 * header, songs start at 2); queue: the queue panel, by the row's order in it.
 * @typedef {{ kind: 'grid' | 'queue', path: string, label: string, index: number, count: number }} RowPlace
 */

const TRACK_ROW = '[data-testid="tracklist-row"]';
const LIST_ROW = '[data-encore-id="listRow"]';
const TITLE_CELL = '[aria-colindex="2"]';
const TRACK_LINK = 'a[href*="/track/"]';
const ARTIST_LINK = 'a[href*="/artist/"]';
const NOW_PLAYING = '[data-testid="now-playing-widget-v2"]';
const NOW_TITLE = '[data-testid="context-item-link"]';
const NOW_BYLINE = '[data-testid="now-playing-widget-v2-byline"]';

/** @param {Element | null | undefined} el */
const text = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** @param {Element} root @returns {string[]} */
const artistsIn = (root) => [...new Set([...root.querySelectorAll(ARTIST_LINK)].map(text).filter(Boolean))];

/**
 * Queue items are listRows in a side panel (`aside`) outside any grid; the library sidebar's listRows (playlists,
 * albums) sit in a grid. @param {Element} row
 */
const isQueueRow = (row) => !!row.closest('aside') && !row.closest('[role="grid"]');

/** Song rows on the page, in document order: lists' tracklist rows and the queue's items. @param {ParentNode} doc */
export function songRows(doc) {
  return [...doc.querySelectorAll(`${TRACK_ROW}, ${LIST_ROW}`)].filter((row) => row.matches(TRACK_ROW) || isQueueRow(row));
}

/** The song a row shows now, or null when it lacks a title or an artist (a podcast episode). @param {Element} row */
export function readTrack(row) {
  let title = '';
  /** @type {string[]} */
  let artists = [];
  if (row.matches(TRACK_ROW)) {
    const cell = row.querySelector(TITLE_CELL);
    if (cell) {
      title = text(cell.querySelector(TRACK_LINK));
      artists = artistsIn(cell);
    }
  } else if (row.matches(LIST_ROW)) {
    title = text(row.querySelector('[data-encore-id="listRowTitle"]'));
    const subtitle = row.querySelector('[data-encore-id="listRowSubtitle"]');
    artists = subtitle ? artistsIn(subtitle) : [];
  }
  return title && artists.length ? { title, artists } : null;
}

/** Where the icon goes: the title cell, or the queue item's title block. Never over Spotify's controls. @param {Element} row */
export function iconCell(row) {
  if (row.matches(TRACK_ROW)) return row.querySelector(TITLE_CELL);
  return row.querySelector('[data-encore-id="listRowTitle"]')?.parentElement ?? null;
}

/** @param {Element} row @returns {RowPlace | null} */
export function rowPlace(row) {
  const path = row.ownerDocument.location?.pathname ?? '';
  if (row.matches(TRACK_ROW)) {
    const grid = row.closest('[role="grid"]');
    const index = Number(row.closest('[role="row"]')?.getAttribute('aria-rowindex'));
    if (!grid || !Number.isInteger(index)) return null;
    return { kind: 'grid', path, label: grid.getAttribute('aria-label') ?? '', index, count: Number(grid.getAttribute('aria-rowcount')) || 0 };
  }
  const panel = row.closest('aside');
  if (!panel) return null;
  return { kind: 'queue', path, label: panel.getAttribute('aria-label') ?? '', index: queueRows(panel).indexOf(row), count: 0 };
}

/** @param {Element} panel */
const queueRows = (panel) => [...panel.querySelectorAll(LIST_ROW)].filter(isQueueRow);

/**
 * The row at a place, if Spotify has it rendered now: same list (by its label; the queue wherever it is) and index.
 * @param {Document} doc @param {RowPlace} place @returns {Element | null}
 */
export function findRow(doc, place) {
  if (place.kind === 'queue') {
    const panel = songRows(doc).find(isQueueRow)?.closest('aside');
    return panel ? queueRows(panel)[place.index] ?? null : null;
  }
  for (const grid of doc.querySelectorAll('[role="grid"]')) {
    if ((grid.getAttribute('aria-label') ?? '') !== place.label) continue;
    const row = grid.querySelector(`[role="row"][aria-rowindex="${place.index}"] ${TRACK_ROW}`);
    if (row) return row;
  }
  return null;
}

/** Whether the list a place belongs to is still on the page. @param {Document} doc @param {RowPlace} place */
export function listPresent(doc, place) {
  if (place.kind === 'queue') return songRows(doc).some(isQueueRow);
  return [...doc.querySelectorAll('[role="grid"]')].some((g) => (g.getAttribute('aria-label') ?? '') === place.label && g.querySelector(TRACK_ROW));
}

/** The song in the now-playing bar; its title link goes to the album, so artists come from the byline. @param {Document} doc */
export function nowPlaying(doc) {
  const widget = doc.querySelector(NOW_PLAYING);
  if (!widget) return null;
  const title = text(widget.querySelector(NOW_TITLE));
  const byline = widget.querySelector(NOW_BYLINE);
  const artists = byline ? artistsIn(byline) : [];
  return title && artists.length ? { title, artists } : null;
}

/** @param {Track} track */
export const trackId = (track) => `${track.title}\u0000${track.artists.join('\u0000')}`;
