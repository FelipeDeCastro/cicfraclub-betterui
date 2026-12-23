import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeT } from './i18n.js';
import { createSpotifyLists, ICON_CLASS } from '../extension/src/spotify-lists.js';
import { OPEN, LOOKUP, PLAYING } from '../extension/src/spotify-messages.js';

const fixture = (/** @type {string} */ name) => readFileSync(join(import.meta.dirname, 'fixtures', 'spotify', `${name}.html`), 'utf8');
/** @param {...string} names */
const load = (...names) => { document.body.innerHTML = names.map(fixture).join('\n'); };
const icons = () => /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll(`.${ICON_CLASS}`)]);
const flush = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); };

/** A stand-in IntersectionObserver the tests drive: show(el) / hide(el). */
function fakeIntersection() {
  /** @type {Set<{ cb: Function, els: Set<Element> }>} */
  const observers = new Set();
  class FakeIO {
    /** @param {Function} cb */
    constructor(cb) { this.entry = { cb, els: new Set() }; observers.add(this.entry); }
    /** @param {Element} el */ observe(el) { this.entry.els.add(el); }
    /** @param {Element} el */ unobserve(el) { this.entry.els.delete(el); }
    disconnect() { this.entry.els.clear(); observers.delete(this.entry); }
  }
  /** @param {Element} el @param {boolean} isIntersecting */
  const fire = (el, isIntersecting) => { for (const o of observers) if (o.els.has(el)) o.cb([{ target: el, isIntersecting }]); };
  return { FakeIO, show: (/** @type {Element} */ el) => fire(el, true), hide: (/** @type {Element} */ el) => fire(el, false), watched: () => [...observers].reduce((n, o) => n + o.els.size, 0) };
}

/** Every controller a test made, stopped after it so it doesn't act on the next test's page. */
/** @type {ReturnType<typeof createSpotifyLists>[]} */
const made = [];

/** @param {{ answer?: (msg: any) => any, locale?: 'pt_BR' | 'en' }} [options] */
function setup({ answer = () => undefined, locale = 'pt_BR' } = {}) {
  /** @type {any[]} */
  const sent = [];
  const send = vi.fn(async (/** @type {any} */ msg) => { sent.push(msg); return answer(msg); });
  const io = fakeIntersection();
  const lists = createSpotifyLists({ doc: document, send, t: makeT(locale), IntersectionObserverImpl: /** @type {any} */ (io.FakeIO) });
  made.push(lists);
  return { lists, send, sent, io };
}

beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = ''; });
afterEach(() => { made.splice(0).forEach((l) => l.stop()); vi.useRealTimers(); });

describe('chord icons in Spotify lists (spotify-song-lists D7, task 4.2)', () => {
  it('adds one icon to every song row, named with the song, in the title cell', async () => {
    load('playlist', 'queue', 'library');
    const { lists } = setup();
    lists.start();
    await flush(200);
    expect(icons()).toHaveLength(4);
    expect(icons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Ver a cifra de Stop The Wedding!', 'Ver a cifra de BbY WOW', 'Ver a cifra de Song Now', 'Ver a cifra de Song Next',
    ]);
    expect(icons()[0].closest('[aria-colindex]')?.getAttribute('aria-colindex')).toBe('2');
    expect(icons().every((b) => b.tagName === 'BUTTON' && b.type === 'button')).toBe(true);
    lists.start(); // idempotent
    await flush(200);
    expect(icons()).toHaveLength(4);
  });

  it('opens the song without Spotify playing it or changing page', async () => {
    load('playlist');
    const { lists, sent } = setup();
    lists.start();
    await flush(200);
    const row = /** @type {HTMLElement} */ (document.querySelector('[data-testid="tracklist-row"]'));
    const onRow = vi.fn();
    for (const type of ['click', 'mousedown', 'dblclick', 'pointerdown']) row.addEventListener(type, onRow);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    icons()[0].dispatchEvent(click);
    icons()[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    icons()[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(click.defaultPrevented).toBe(true);
    expect(onRow).not.toHaveBeenCalled();
    expect(sent).toEqual([{ type: OPEN, track: { title: 'Stop The Wedding!', artists: ['Ashe'] } }]);
  });

  it('keeps Enter and Space on the icon away from Spotify\'s list', async () => {
    load('playlist');
    const { lists } = setup();
    lists.start();
    await flush(200);
    const onGrid = vi.fn();
    document.querySelector('[role="grid"]')?.addEventListener('keydown', onGrid);
    for (const key of ['Enter', ' ']) icons()[0].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    expect(onGrid).not.toHaveBeenCalled();
  });

  it('opens the song a reused row shows now', async () => {
    load('playlist');
    const { lists, sent } = setup();
    lists.start();
    await flush(200);
    const row = /** @type {HTMLElement} */ (document.querySelector('[data-testid="tracklist-row"]'));
    /** @type {HTMLElement} */ (row.querySelector('a[href*="/track/"]')).textContent = 'Reused Song';
    /** @type {HTMLElement} */ (row.querySelector('a[href*="/artist/"]')).textContent = 'Reused Artist';
    icons()[0].click();
    expect(sent.at(-1)).toEqual({ type: OPEN, track: { title: 'Reused Song', artists: ['Reused Artist'] } });
    await flush(200);
    expect(icons()[0].getAttribute('aria-label')).toBe('Ver a cifra de Reused Song');
  });

  it('drops the icon of a row that no longer shows a song', async () => {
    load('playlist');
    const { lists } = setup();
    lists.start();
    await flush(200);
    document.querySelector('[data-testid="tracklist-row"]')?.querySelectorAll('a[href*="/artist/"]').forEach((a) => a.remove());
    await flush(200);
    expect(icons()).toHaveLength(1);
  });

  it('marks the song open in the panel, not by colour alone', async () => {
    load('playlist');
    const { lists } = setup();
    lists.start();
    await flush(200);
    icons()[1].click();
    expect(icons()[1].getAttribute('aria-current')).toBe('true');
    expect(icons()[0].hasAttribute('aria-current')).toBe(false);
  });

  it('removes every icon when stopped (turned off or paused)', async () => {
    load('playlist', 'queue');
    const { lists } = setup();
    lists.start();
    await flush(200);
    lists.stop();
    expect(icons()).toHaveLength(0);
    expect(document.querySelector('.cbu-cell')).toBeNull();
    document.querySelector('[data-testid="tracklist-row"]')?.append(document.createElement('span'));
    await flush(200);
    expect(icons()).toHaveLength(0);
  });

  it('reads in English', async () => {
    load('playlist');
    const { lists } = setup({ locale: 'en' });
    lists.start();
    await flush(200);
    expect(icons()[0].getAttribute('aria-label')).toBe('See the chords for Stop The Wedding!');
  });
});

describe('searching only what the user asks for (task 4.2, 4.3)', () => {
  it('searches nothing while the user scrolls with default settings', async () => {
    load('playlist', 'queue');
    const { lists, sent, io } = setup();
    lists.start();
    await flush(200);
    for (const row of document.querySelectorAll('[data-testid="tracklist-row"]')) io.show(row);
    await flush(2000);
    expect(sent.filter((m) => m.type === LOOKUP)).toEqual([]);
    expect(io.watched()).toBe(0);
  });

  it('with "show which songs have chords" on, searches songs that stay on screen, once each', async () => {
    load('playlist');
    const results = { 'Stop The Wedding!': 'match', 'BbY WOW': 'other' };
    const { lists, sent, io } = setup({ answer: (m) => (m.type === LOOKUP ? { kind: /** @type {any} */ (results)[m.track.title] } : undefined) });
    lists.start();
    lists.setMark(true);
    await flush(200);
    const [a, b] = document.querySelectorAll('[data-testid="tracklist-row"]');
    io.show(b);
    await flush(100);
    io.hide(b); // flew past
    io.show(a);
    await flush(1000);
    io.show(a);
    await flush(1000);
    expect(sent.filter((m) => m.type === LOOKUP)).toEqual([{ type: LOOKUP, track: { title: 'Stop The Wedding!', artists: ['Ashe'] } }]);
    expect(icons()[0].dataset.state).toBe('match');
    expect(icons()[1].dataset.state).toBe('unknown');
  });

  it('says what each result means in the icon\'s name and shape, not by colour alone', async () => {
    load('playlist');
    const results = { 'Stop The Wedding!': 'other', 'BbY WOW': 'none' };
    const { lists, io } = setup({ answer: (m) => (m.type === LOOKUP ? { kind: /** @type {any} */ (results)[m.track.title] } : undefined) });
    lists.start();
    lists.setMark(true);
    await flush(200);
    document.querySelectorAll('[data-testid="tracklist-row"]').forEach((r) => io.show(r));
    await flush(1000);
    expect(icons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Cifra só de outro artista: Stop The Wedding!', 'Sem cifra no Cifra Club: BbY WOW',
    ]);
    expect(icons().map((b) => b.querySelector('[data-glyph]')?.getAttribute('data-glyph'))).toEqual(['other', 'none']);
  });

  it('leaves an icon as it was when the search can\'t be reached', async () => {
    load('playlist');
    const { lists, io } = setup({ answer: (m) => (m.type === LOOKUP ? { kind: 'unreachable' } : undefined) });
    lists.start();
    lists.setMark(true);
    await flush(200);
    io.show(/** @type {Element} */ (document.querySelector('[data-testid="tracklist-row"]')));
    await flush(1000);
    expect(icons()[0].dataset.state).toBe('unknown');
  });

  it('stops searching and forgets the marks when the switch goes off', async () => {
    load('playlist');
    const { lists, io, sent } = setup({ answer: (m) => (m.type === LOOKUP ? { kind: 'match' } : undefined) });
    lists.start();
    lists.setMark(true);
    await flush(200);
    const [a, b] = document.querySelectorAll('[data-testid="tracklist-row"]');
    io.show(a);
    await flush(1000);
    lists.setMark(false);
    io.show(b);
    await flush(1000);
    expect(sent.filter((m) => m.type === LOOKUP)).toHaveLength(1);
    expect(icons().map((i) => i.dataset.state)).toEqual(['unknown', 'unknown']);
  });
});

describe('list navigation and now playing (task 4.4)', () => {
  it('steps to the next and previous song in the list the user opened from', async () => {
    load('playlist');
    const grid = /** @type {Element} */ (document.querySelector('[role="grid"]'));
    // Row 3 between the two captured ones, as Spotify renders it.
    const middle = document.createElement('div');
    middle.innerHTML = fixture('radio').match(/<div role="row" aria-rowindex="2">[\s\S]*?\n {4}<\/div>/)?.[0].replace('aria-rowindex="2"', 'aria-rowindex="3"') ?? '';
    grid.insertBefore(/** @type {Node} */ (middle.firstElementChild), grid.children[1]);
    const { lists } = setup();
    lists.start();
    await flush(200);
    icons()[0].click();
    expect(await lists.step(1)).toEqual({ ok: true, track: { title: 'Song One', artists: ['Artist One'] } });
    expect(icons()[1].getAttribute('aria-current')).toBe('true');
    expect(await lists.step(1)).toEqual({ ok: true, track: { title: 'BbY WOW', artists: ['KAROL G', 'Judeline', 'rusowsky'] } });
    expect(await lists.step(-1)).toEqual({ ok: true, track: { title: 'Song One', artists: ['Artist One'] } });
  });

  it('steps over the artists and playlists of a mixed search list, up to its first row (task 7.3)', async () => {
    load('search-all-signed-in');
    const { lists } = setup();
    lists.start();
    await flush(200);
    expect(icons()).toHaveLength(3);
    icons()[1].click(); // row 2
    expect(await lists.step(1)).toEqual({ ok: true, track: { title: 'Eu Te Devoro', artists: ['Djavan'] } }); // row 3 is an artist
    expect(await lists.step(-1)).toEqual({ ok: true, track: { title: 'Oceano - Ao Vivo', artists: ['Djavan'] } });
    expect(await lists.step(-1)).toEqual({ ok: true, track: { title: 'Oceano', artists: ['Djavan'] } }); // row 1: no header in this list
    expect(await lists.step(-1)).toEqual({ ok: false, reason: 'end' });
  });

  it('says when there is no song further in that direction', async () => {
    load('playlist');
    const { lists } = setup();
    lists.start();
    await flush(200);
    icons()[0].click();
    expect(await lists.step(-1)).toEqual({ ok: false, reason: 'end' });
  });

  it('scrolls Spotify\'s list to a song it hasn\'t rendered yet', async () => {
    load('playlist');
    const grid = /** @type {Element} */ (document.querySelector('[role="grid"]'));
    const { lists } = setup();
    lists.start();
    await flush(200);
    icons()[0].click(); // row 2; row 3 isn't rendered
    const scrolled = vi.fn(() => {
      const row = document.createElement('div');
      row.innerHTML = fixture('album').match(/<div role="row" aria-rowindex="2">[\s\S]*?\n {4}<\/div>/)?.[0].replace('aria-rowindex="2"', 'aria-rowindex="3"') ?? '';
      grid.insertBefore(/** @type {Node} */ (row.firstElementChild), grid.children[1]);
    });
    /** @type {any} */ (Element.prototype).scrollIntoView = scrolled;
    const result = lists.step(1);
    await flush(1000);
    expect(await result).toEqual({ ok: true, track: { title: 'A Doida', artists: ['Seu Jorge'] } });
    expect(scrolled).toHaveBeenCalled();
    delete (/** @type {any} */ (Element.prototype)).scrollIntoView;
  });

  it('says when the list is gone', async () => {
    load('playlist');
    const { lists } = setup();
    lists.start();
    await flush(200);
    icons()[0].click();
    load('album'); // the user went to another page
    await flush(200);
    expect(await lists.step(1)).toEqual({ ok: false, reason: 'gone' });
    const fresh = setup();
    expect(await fresh.lists.step(1)).toEqual({ ok: false, reason: 'gone' });
  });

  it('steps through the queue by order', async () => {
    load('queue');
    const { lists } = setup();
    lists.start();
    await flush(200);
    icons()[0].click();
    expect(await lists.step(1)).toEqual({ ok: true, track: { title: 'Song Next', artists: ['Artist Next', 'Guest Artist'] } });
    expect(await lists.step(1)).toEqual({ ok: false, reason: 'end' });
  });

  it('tells the background when the song playing changes, and answers what is playing', async () => {
    load('now-playing');
    const { lists, sent } = setup();
    lists.start();
    await flush(200);
    expect(sent).toEqual([{ type: PLAYING, track: { title: 'Song Playing', artists: ['Artist Playing'] } }]);
    expect(lists.now()).toEqual({ title: 'Song Playing', artists: ['Artist Playing'] });
    const title = /** @type {HTMLElement} */ (document.querySelector('[data-testid="context-item-link"] span'));
    title.textContent = 'Next Up';
    await flush(200);
    title.textContent = 'Next Up'; // no change
    await flush(200);
    expect(sent.map((m) => m.track.title)).toEqual(['Song Playing', 'Next Up']);
  });
});

describe('the chord icon in the now-playing bar (task 7.3, Felipe)', () => {
  const barIcon = () => /** @type {HTMLButtonElement | null} */ (document.querySelector(`[data-testid="now-playing-bar"] .${ICON_CLASS}`));

  it('sits just before the lyrics button and opens the song playing, which has no list to step through', async () => {
    load('now-playing');
    const { lists, sent } = setup();
    lists.start();
    await flush(200);
    const icon = barIcon();
    expect(icon?.nextElementSibling?.getAttribute('data-testid')).toBe('lyrics-button');
    expect(icon?.getAttribute('aria-label')).toBe('Ver a cifra de Song Playing');
    icon?.click();
    expect(sent).toContainEqual({ type: OPEN, track: { title: 'Song Playing', artists: ['Artist Playing'] } });
    expect(barIcon()?.getAttribute('aria-current')).toBe('true');
    expect(await lists.step(1)).toEqual({ ok: false, reason: 'gone' });
  });

  it('follows the song as it changes, goes before the queue button without a lyrics button, and goes away with the song', async () => {
    load('now-playing');
    const { lists } = setup();
    lists.start();
    await flush(200);
    /** @type {HTMLElement} */ (document.querySelector('[data-testid="context-item-link"] span')).textContent = 'Next Up';
    await flush(200);
    expect(barIcon()?.getAttribute('aria-label')).toBe('Ver a cifra de Next Up');
    expect(document.querySelectorAll(`.${ICON_CLASS}`)).toHaveLength(1);
    document.querySelector('[data-testid="lyrics-button"]')?.remove();
    await flush(200);
    expect(barIcon()?.nextElementSibling?.getAttribute('data-testid')).toBe('control-button-queue');
    document.querySelector('[data-testid="now-playing-widget-v2"]')?.remove();
    await flush(200);
    expect(barIcon()).toBeNull();
  });

  it('is marked when the song playing is the one open in the panel, also when opened from a list', async () => {
    load('playlist', 'now-playing');
    /** @type {HTMLElement} */ (document.querySelector('[data-testid="context-item-link"] span')).textContent = 'Stop The Wedding!';
    /** @type {HTMLElement} */ (document.querySelector('[data-testid="now-playing-widget-v2-byline"] a span')).textContent = 'Ashe';
    const { lists } = setup();
    lists.start();
    await flush(200);
    icons()[0].click();
    expect(barIcon()?.getAttribute('aria-current')).toBe('true');
    lists.stop();
    expect(barIcon()).toBeNull();
  });
});

describe('keys on Spotify (spotify-song-lists D11)', () => {
  it('asks the background to step the panel while the icons are on, and stops with them', () => {
    const { lists, sent } = setup();
    lists.start();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '.', cancelable: true }));
    expect(sent).toContainEqual({ type: 'spotify:key-step', dir: 1 });
    lists.stop();
    sent.length = 0;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ',', cancelable: true }));
    expect(sent).toEqual([]);
  });
});

describe('text size keys on Spotify (panel-reading-comfort D4)', () => {
  it('tells the panel while the icons are on, and stops with them', () => {
    const { lists, sent } = setup();
    lists.start();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '+', shiftKey: true, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '-', cancelable: true }));
    expect(sent.filter((m) => m.type === 'spotify:key-text')).toEqual([{ type: 'spotify:key-text', dir: 1 }, { type: 'spotify:key-text', dir: -1 }]);
    lists.stop();
    sent.length = 0;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '-', cancelable: true }));
    expect(sent).toEqual([]);
  });
});
