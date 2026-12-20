import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { songRows, readTrack, iconCell, rowPlace, nowPlaying, trackId, findRow } from '../extension/src/spotify-page.js';

const fixture = (/** @type {string} */ name) => readFileSync(join(import.meta.dirname, 'fixtures', 'spotify', `${name}.html`), 'utf8');
/** @param {...string} names */
const load = (...names) => { document.body.innerHTML = names.map(fixture).join('\n'); };
const titles = () => songRows(document).map((r) => readTrack(r)?.title);

describe('Spotify page model (spotify-song-lists D7, task 1.4 fixtures)', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it.each([
    ['playlist', [{ title: 'Stop The Wedding!', artists: ['Ashe'] }, { title: 'BbY WOW', artists: ['KAROL G', 'Judeline', 'rusowsky'] }]],
    ['album', [{ title: 'A Doida', artists: ['Seu Jorge'] }]],
    ['artist', [{ title: 'Amiga da Minha Mulher', artists: ['Seu Jorge'] }]],
    ['search', [{ title: 'Amiga da Minha Mulher', artists: ['Seu Jorge'] }]],
  ])('reads the songs of a %s', (name, expected) => {
    load(name);
    expect(songRows(document).map(readTrack)).toEqual(expected);
  });

  it('reads the "Songs" block of the search\'s main page, signed out: title and artists in column 1 (task 7.3)', () => {
    load('search-all');
    expect(songRows(document).map(readTrack)).toEqual([
      { title: 'Oceano', artists: ['Djavan'] },
      { title: 'Oceano - Ao Vivo', artists: ['Djavan'] },
      { title: 'Oceano - Ao Vivo', artists: ['Djavan'] },
      { title: 'Oceano', artists: ['Djavan'] },
    ]);
    const [first] = songRows(document);
    expect(iconCell(first)?.getAttribute('aria-colindex')).toBe('1');
    expect(rowPlace(first)).toMatchObject({ kind: 'grid', label: 'Songs search results', index: 1, count: 4 });
  });

  it('reads the songs of the search\'s mixed results list, signed in, leaving out artists and playlists (task 7.3)', () => {
    load('search-all-signed-in');
    expect(songRows(document).map(readTrack)).toEqual([
      { title: 'Oceano', artists: ['Djavan'] },
      { title: 'Oceano - Ao Vivo', artists: ['Djavan'] },
      { title: 'Eu Te Devoro', artists: ['Djavan'] },
    ]);
    const rows = songRows(document);
    const cell = iconCell(rows[0]);
    expect(cell?.getAttribute('data-testid')).toBe('title'); // beside the title link, never inside it
    expect(cell?.closest('a')).toBeNull();
    expect(rows.map((r) => rowPlace(r)?.index)).toEqual([1, 2, 4]);
    expect(rowPlace(rows[2])).toMatchObject({ kind: 'grid', label: 'Search results' });
    expect(findRow(document, /** @type {any} */ (rowPlace(rows[2])))).toBe(rows[2]);
  });

  it('reads the songs of a radio', () => {
    load('radio');
    expect(songRows(document).map(readTrack)).toEqual([{ title: 'Song One', artists: ['Artist One'] }]);
  });

  it('reads the songs in the queue panel', () => {
    load('queue');
    expect(songRows(document).map(readTrack)).toEqual([
      { title: 'Song Now', artists: ['Artist Now'] },
      { title: 'Song Next', artists: ['Artist Next', 'Guest Artist'] },
    ]);
  });

  it('never takes the library\'s playlists for songs, also next to a list', () => {
    load('library', 'playlist');
    expect(titles()).toEqual(['Stop The Wedding!', 'BbY WOW']);
    load('library');
    expect(songRows(document)).toEqual([]);
  });

  it('leaves out rows without both a title and an artist, such as podcast episodes', () => {
    load('playlist');
    const [row] = songRows(document);
    row.querySelectorAll('a[href*="/artist/"]').forEach((a) => a.remove());
    expect(readTrack(row)).toBeNull();
    const episode = document.createElement('div');
    episode.innerHTML = '<div role="row" aria-rowindex="9"><div data-testid="tracklist-row"><div aria-colindex="2"><a href="/intl-pt/episode/ID">Episódio 12</a><span>Um podcast</span></div></div></div>';
    document.querySelector('[role="grid"]')?.append(episode.firstElementChild ?? '');
    expect(readTrack(/** @type {Element} */ (document.querySelector('[aria-rowindex="9"] [data-testid="tracklist-row"]')))).toBeNull();
  });

  it('reads a reused row as it is now', () => {
    load('playlist');
    const [row] = songRows(document);
    /** @type {HTMLElement} */ (row.querySelector('a[href*="/track/"]')).textContent = 'Another Song';
    /** @type {HTMLElement} */ (row.querySelector('a[href*="/artist/"]')).textContent = 'Another Artist';
    expect(readTrack(row)).toEqual({ title: 'Another Song', artists: ['Another Artist'] });
  });

  it('puts the icon in the title cell, or next to the title in the queue', () => {
    load('playlist', 'queue');
    const [first, , queued] = songRows(document);
    expect(iconCell(first)?.getAttribute('aria-colindex')).toBe('2');
    expect(iconCell(queued)?.querySelector('[data-encore-id="listRowTitle"]')).not.toBeNull();
  });

  it('knows each row\'s place in its list, for previous and next', () => {
    load('playlist', 'queue');
    const [a, b, q1, q2] = songRows(document);
    expect(rowPlace(a)).toMatchObject({ kind: 'grid', label: 'Today’s Top Hits', index: 2, count: 51 });
    expect(rowPlace(b)).toMatchObject({ kind: 'grid', index: 4 });
    expect(rowPlace(q1)).toMatchObject({ kind: 'queue', index: 0 });
    expect(rowPlace(q2)).toMatchObject({ kind: 'queue', index: 1 });
  });

  it('finds a row again by its place, also after Spotify re-rendered the list', () => {
    load('playlist');
    const place = /** @type {import('../extension/src/spotify-page.js').RowPlace} */ (rowPlace(songRows(document)[1]));
    load('playlist'); // same page, new elements
    expect(readTrack(/** @type {Element} */ (findRow(document, place)))).toEqual({ title: 'BbY WOW', artists: ['KAROL G', 'Judeline', 'rusowsky'] });
    expect(findRow(document, { ...place, index: 3 })).toBeNull();
  });

  it('reads what is playing from the now-playing bar, with artists from the byline', () => {
    load('now-playing');
    expect(nowPlaying(document)).toEqual({ title: 'Song Playing', artists: ['Artist Playing'] });
    load('playlist');
    expect(nowPlaying(document)).toBeNull();
  });

  it('names a song by its title and artists', () => {
    expect(trackId({ title: 'A', artists: ['B', 'C'] })).toBe(trackId({ title: 'A', artists: ['B', 'C'] }));
    expect(trackId({ title: 'A', artists: ['B'] })).not.toBe(trackId({ title: 'A', artists: ['C'] }));
  });
});
