// The Cifra Club scripts inside the side panel (spotify-song-lists D6; tasks 5.3, 5.4).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFakeNarrow, SHAPES, userClick } from './fake-narrow.js';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { loadPageBridge } from './load-page-bridge.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { createShapesStore, SHAPES_PREFIX } from '../extension/src/shapes-store.js';
import { startController } from '../extension/src/controller.js';
import { pendingKeySteps } from '../extension/src/keys.js';
import { frameRole, FRAME_ATTR } from '../extension/src/frame.js';
import { startPanelFrame } from '../extension/src/panel-frame.js';
import * as site from '../extension/src/site.js';

const root = join(import.meta.dirname, '..', 'extension');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const FAST = { pollMs: 2, menuTimeoutMs: 60, stepTimeoutMs: 60, retryDelayMs: 20, maxAttempts: 5, settleMs: 40, leaveTimeoutMs: 80, noticeBurstMs: 40 };
const SONG = '/legiao-urbana/pais-filhos/';
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** @param {() => boolean} pred */
async function eventually(pred, ms = 1000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (pred()) return true; await sleep(5); }
  return pred();
}
const params = () => Object.fromEntries(new URLSearchParams(location.search));
/** @param {Record<string, Record<string, Record<string, unknown>>>} k @param {Record<string, Record<string, string>>} [i] */
const item = (k, i = {}) => ({ u: Date.now(), i, k });

loadPageBridge();

afterEach(() => document.documentElement.removeAttribute(FRAME_ATTR));

// ── Which frames the scripts work in ─────────────────────────────────────────────────────────────────────────

describe('frame marking at document start (frame-mark.js)', () => {
  const source = readFileSync(join(root, 'frame-mark.js'), 'utf8');
  /** @param {{ top: boolean, ancestors?: string[] }} where */
  function mark({ top, ancestors = [] }) {
    const html = document.createElement('html');
    const win = /** @type {{ top: unknown }} */ ({ top: null });
    win.top = top ? win : {};
    const chrome = { runtime: { getURL: (/** @type {string} */ p) => `chrome-extension://abcdef/${p}` } };
    new Function('window', 'location', 'document', 'chrome', source)(win, { ancestorOrigins: ancestors }, { documentElement: html }, chrome);
    return html.getAttribute(FRAME_ATTR);
  }

  it('marks the side panel\'s frame: framed directly by this extension', () => {
    expect(mark({ top: false, ancestors: ['chrome-extension://abcdef'] })).toBe('panel');
  });
  it('marks any other frame, also another extension\'s or one nested deeper', () => {
    expect(mark({ top: false, ancestors: ['https://blog.example'] })).toBe('other');
    expect(mark({ top: false, ancestors: ['chrome-extension://zzz'] })).toBe('other');
    expect(mark({ top: false, ancestors: ['https://www.cifraclub.com.br', 'chrome-extension://abcdef'] })).toBe('other');
    expect(mark({ top: false })).toBe('other');
  });
  it('leaves a top-level page unmarked', () => {
    expect(mark({ top: true })).toBeNull();
  });
});

describe('frameRole', () => {
  const win = (/** @type {boolean} */ top) => { const w = /** @type {any} */ ({ document }); w.top = top ? w : {}; return w; };
  it('is "top" for a page in a tab, "panel" for the marked panel frame, "other" for any other frame', () => {
    expect(frameRole(win(true))).toBe('top');
    document.documentElement.setAttribute(FRAME_ATTR, 'panel');
    expect(frameRole(win(false))).toBe('panel');
    document.documentElement.setAttribute(FRAME_ATTR, 'other');
    expect(frameRole(win(false))).toBe('other');
    document.documentElement.removeAttribute(FRAME_ATTR);
    expect(frameRole(win(false))).toBe('other'); // unmarked: never act
  });
});

describe('manifest: the Cifra Club scripts in frames', () => {
  const hosts = ['https://www.cifraclub.com.br/*', 'https://www.cifraclub.com/*'];
  const entry = (/** @type {string} */ file) => manifest.content_scripts.find((/** @type {any} */ c) => c.js.includes(file));
  it('runs every Cifra Club script in frames too, on both sites', () => {
    for (const file of ['frame-mark.js', 'panel-cookies.js', 'content.js', 'page-bridge.js']) {
      expect(entry(file), file).toMatchObject({ matches: hosts, all_frames: true });
    }
  });
  it('marks the frame and hooks cookies before the page\'s own scripts run', () => {
    expect(entry('frame-mark.js')).toMatchObject({ run_at: 'document_start' });
    expect(entry('frame-mark.js').world).toBeUndefined();
    expect(entry('panel-cookies.js')).toMatchObject({ run_at: 'document_start', world: 'MAIN' });
  });
});

// ── Cookies the page writes in the panel (5.4) ──────────────────────────────────────────────────────────────

describe('cookie hook (panel-cookies.js)', () => {
  const source = readFileSync(join(root, 'panel-cookies.js'), 'utf8');
  /** @param {{ top?: boolean, ancestors?: string[], frame?: string | null }} where */
  function load({ top = false, ancestors = ['chrome-extension://abcdef'], frame = 'panel' }) {
    const written = /** @type {string[]} */ ([]);
    const proto = {};
    Object.defineProperty(proto, 'cookie', { configurable: true, get() { return 'a=1'; }, set(v) { written.push(v); } });
    const html = document.createElement('html');
    if (frame) html.setAttribute(FRAME_ATTR, frame);
    const doc = Object.create(proto);
    doc.documentElement = html;
    const win = /** @type {{ top: unknown }} */ ({ top: null });
    win.top = top ? win : {};
    new Function('window', 'location', 'document', 'Document', source)(win, { ancestorOrigins: ancestors }, doc, { prototype: proto });
    return { doc, written, html };
  }

  it('in the panel, makes a cookie the page writes without SameSite stick: SameSite=None; Secure', () => {
    const { doc, written } = load({});
    doc.cookie = 'campaign-modal-opened=true; path=/; max-age=432000';
    expect(written).toEqual(['campaign-modal-opened=true; path=/; max-age=432000; SameSite=None; Secure']);
    expect(doc.cookie).toBe('a=1');
  });

  it('leaves cookies that say their SameSite alone', () => {
    const { doc, written } = load({});
    doc.cookie = 'x=1; samesite=lax';
    doc.cookie = 'y=2; Path=/; SameSite=Strict';
    expect(written).toEqual(['x=1; samesite=lax', 'y=2; Path=/; SameSite=Strict']);
  });

  it('touches nothing on a top-level page, in another site\'s frame, or before the frame is marked as the panel', () => {
    for (const where of [{ top: true }, { ancestors: ['https://blog.example'] }, { frame: 'other' }, { frame: null }]) {
      const { doc, written } = load(where);
      doc.cookie = 'z=3';
      expect(written, JSON.stringify(where)).toEqual(['z=3']);
    }
  });

  it('follows the mark set later at document start (the two scripts may run in either order)', () => {
    const { doc, written, html } = load({ frame: null });
    doc.cookie = 'early=1';
    html.setAttribute(FRAME_ATTR, 'panel');
    doc.cookie = 'late=1';
    expect(written).toEqual(['early=1', 'late=1; SameSite=None; Secure']);
  });
});

// ── The narrow layout ────────────────────────────────────────────────────────────────────────────────────────

describe('site: the narrow layout\'s hooks', () => {
  beforeEach(() => createFakeNarrow(document));

  it('tells the narrow song page from the desktop one', () => {
    expect(site.isSongPage(document)).toBe(false);
    expect(site.isNarrowSongPage(document)).toBe(true);
    createFakeSite(document, { path: '/seu-jorge/ze-do-caroco/' });
    expect(site.isNarrowSongPage(document)).toBe(false);
  });

  it('offers key, capo and tuning (they are remembered per instrument, so only those its page has)', () => {
    expect(site.offeredKeyControls(document)).toEqual(['key', 'capo', 'tuning']);
    expect(pendingKeySteps(document, { key: 2, capo: '3', tuning: '1/2' }, new Set()))
      .toEqual([{ control: 'tuning', value: '1/2' }, { control: 'key', value: 2 }, { control: 'capo', value: '3' }]);
  });

  it('knows the narrow key menu and the capo and tuning sheets, and what a click in them changes', () => {
    const tpl = readFileSync(join(import.meta.dirname, 'fixtures', 'song-page-narrow.html'), 'utf8');
    const part = (/** @type {string} */ name) => /** @type {RegExpMatchArray} */ (tpl.match(new RegExp(`<template data-state="${name}">([\\s\\S]*?)</template>`)))[1];
    const nav = /** @type {HTMLElement} */ (document.querySelector('nav[data-chord-tools]'));
    nav.innerHTML = part('key-menu');
    expect(site.isKeyMenuOpen(document, 'key')).toBe(true);
    const half = /** @type {HTMLElement} */ ([...nav.querySelectorAll('button')].find((b) => b.textContent === '+1/2 tom'));
    const pick = /** @type {HTMLElement} */ ([...nav.querySelectorAll('button')].find((b) => b.textContent === 'Db'));
    expect(site.keyControlOf(half)).toBeNull(); // only in panel mode
    expect(site.keyControlOf(half, { narrow: true })).toBe('key');
    expect(site.keyControlOf(pick, { narrow: true })).toBe('key');

    const sheet = /** @type {HTMLElement} */ (document.getElementById('song-sheet-root'));
    sheet.outerHTML = part('capo-sheet');
    expect(site.isKeyMenuOpen(document, 'capo')).toBe(true);
    const apply = /** @type {HTMLElement} */ ([...document.querySelectorAll('#song-sheet-root button')].find((b) => b.textContent?.trim() === 'Aplicar'));
    const radio = /** @type {HTMLElement} */ (document.querySelector('#song-sheet-root input[value="2"]'));
    expect(site.keyControlOf(apply, { narrow: true })).toBe('capo');
    expect(site.keyControlOf(radio, { narrow: true })).toBeNull(); // nothing changes until "Aplicar"
    const tuningSheet = /** @type {HTMLElement} */ (document.getElementById('song-sheet-root'));
    tuningSheet.outerHTML = part('capo-sheet').replaceAll('name="capo"', 'name="tuning"');
    const apply2 = /** @type {HTMLElement} */ ([...document.querySelectorAll('#song-sheet-root button')].find((b) => b.textContent?.trim() === 'Aplicar'));
    expect(site.keyControlOf(apply2, { narrow: true })).toBe('tuning');
  });

  it('reads the shape sheet', async () => {
    const fake = createFakeNarrow(document);
    expect(site.shapeSheet(document)).toBeNull();
    await fake.userPicks('B', 1);
    expect(site.shapeSheet(document)).toMatchObject({ chord: 'B', index: 2, count: 3 });
    expect(site.shapeSheet(document)?.next.textContent?.trim()).toBe('Avançar para a próxima montagem');
  });

  it('reads the captured shape sheet, whose label carries the capo\'s "*"', () => {
    const tpl = readFileSync(join(import.meta.dirname, 'fixtures', 'song-page-narrow.html'), 'utf8');
    /** @type {HTMLElement} */ (document.getElementById('song-sheet-root')).outerHTML = /** @type {RegExpMatchArray} */ (tpl.match(/<template data-state="shape-sheet">([\s\S]*?)<\/template>/))[1];
    expect(site.shapeSheet(document)).toMatchObject({ chord: 'B', index: 2, count: 21 });
  });

  it('finds the app sheet\'s "Continuar no site", and nothing in other sheets', async () => {
    const fake = createFakeNarrow(document);
    expect(site.appSheetButton(document)).toBeNull();
    await fake.userPicks('B', 1);
    expect(site.appSheetButton(document)).toBeNull();
    fake.showAppSheet();
    expect(site.appSheetButton(document)?.textContent?.trim()).toBe('Continuar no site');
  });
});

describe('page bridge: key, capo and tuning in one router change', () => {
  it('sets all three in one replace, keeping other parameters; "none" capo is 0, a 0 key drops it', () => {
    const fake = createFakeNarrow(document, { path: `${SONG}?songbookId=9&keyShape=1` });
    site.requestKeySettings(document, { key: 0, capo: 'none', tuning: '1/2' });
    expect(fake.routed).toEqual([`${SONG}?songbookId=9&capo=0&tuning=1%2F2`]);
    site.requestKeySettings(document, { key: -2, capo: '3' });
    expect(fake.routed.at(-1)).toBe(`${SONG}?songbookId=9&capo=3&tuning=1%2F2&keyShape=-2`);
  });

  it('ignores values it doesn\'t know', () => {
    const fake = createFakeNarrow(document);
    for (const detail of [{ key: 2.5 }, { key: 40 }, { capo: '13x' }, { tuning: '<b>' }, { capo: 3 }, null, 'x', {}]) {
      document.dispatchEvent(new CustomEvent(site.KEY_SETTINGS_EVENT, { detail }));
    }
    expect(fake.routed).toEqual([]);
  });
});

describe('controller in the side panel, narrow layout', () => {
  /** @type {{ stop(): void, idle(): Promise<void> } | undefined} */ let controller;
  /** @type {ReturnType<typeof createFakeStorageArea>} */ let area;
  /** @type {boolean[]} */ let ownClicks;
  const record = (/** @type {Event} */ e) => { if (!isUserEvent(e)) ownClicks.push(document.documentElement.hasAttribute('data-cbu-applying')); };
  beforeEach(() => { ownClicks = []; document.addEventListener('click', record, true); });
  afterEach(async () => {
    controller?.stop();
    await controller?.idle();
    controller = undefined;
    document.removeEventListener('click', record, true);
  });

  /** @param {Record<string, unknown>} stored @param {{ panel?: boolean, prefs?: Record<string, unknown> }} [options] */
  async function start(stored, { panel = true, prefs = {} } = {}) {
    area = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: 'normal', height: null, width: null, ...prefs }, ...stored });
    const p = await createPrefs(area);
    const store = createShapesStore(area);
    const notify = vi.fn();
    controller = startController({ doc: document, prefs: p, shapes: store, isUserEvent, timing: FAST, notify, panel, sinceNavigation: () => 1e6 });
    return { controller, store, notify };
  }

  it('applies the remembered key, capo and tuning through the router, in one change, and no split', async () => {
    const fake = createFakeNarrow(document);
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 2, capo: '3', tuning: '1/2' } } }) });
    await c.idle();
    expect(params()).toEqual({ keyShape: '2', capo: '3', tuning: '1/2' });
    expect(fake.routed).toHaveLength(1);
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
  });

  it('applies remembered shapes through the shape sheet, out of sight, and closes it', async () => {
    const fake = createFakeNarrow(document);
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({}, { guitar: { B: SHAPES.B[2], A9: SHAPES.A9[1] } }) });
    await c.idle();
    expect(fake.mount('B')).toBe(SHAPES.B[2]);
    expect(fake.mount('A9')).toBe(SHAPES.A9[1]);
    expect(site.shapeSheet(document)).toBeNull();
    expect(ownClicks.length).toBeGreaterThan(0);
    expect(ownClicks.every(Boolean)).toBe(true);
  });

  it('keeps a shape the sheet doesn\'t offer remembered, leaving the song\'s own', async () => {
    const fake = createFakeNarrow(document);
    const { controller: c, store } = await start({ [SHAPES_PREFIX + SONG]: item({}, { guitar: { B: '1 1 1 1 1 1' } }) });
    await c.idle();
    expect(fake.mount('B')).toBe(SHAPES.B[0]);
    expect(site.shapeSheet(document)).toBeNull();
    expect((await store.getSong(SONG))?.shapes).toEqual({ guitar: { B: '1 1 1 1 1 1' } });
  });

  it('learns the shape the user leaves when closing the sheet, and "first shape" as forgetting it', async () => {
    const fake = createFakeNarrow(document);
    const { controller: c, store, notify } = await start({});
    await c.idle();
    await fake.userPicks('B', 2);
    fake.close();
    expect(await eventually(() => notify.mock.calls.length > 0)).toBe(true);
    expect((await store.getSong(SONG))?.shapes).toEqual({ guitar: { B: SHAPES.B[2] } });
    expect(notify).toHaveBeenLastCalledWith('noticeShapeSaved', 'B');
    await fake.userPicks('B', 0); // "Restaurar"
    fake.close();
    expect(await eventually(() => notify.mock.calls.length > 1)).toBe(true);
    expect(await store.getSong(SONG)).toBeNull();
    expect(notify).toHaveBeenLastCalledWith('noticeShapeReset', 'B');
  });

  it('learns nothing from a sheet the user only looked at', async () => {
    const fake = createFakeNarrow(document);
    const { controller: c, notify } = await start({});
    await c.idle();
    userClick(/** @type {Element} */ (document.querySelector('[data-chords-list] li[data-chord-name="B"] [data-chord-label]')));
    fake.close();
    await sleep(30);
    expect(notify).not.toHaveBeenCalled();
  });

  it('learns the key the user picks in the narrow key menu', async () => {
    createFakeNarrow(document);
    const { controller: c, store } = await start({});
    await c.idle();
    const tpl = readFileSync(join(import.meta.dirname, 'fixtures', 'song-page-narrow.html'), 'utf8');
    const nav = /** @type {HTMLElement} */ (document.querySelector('nav[data-chord-tools]'));
    nav.innerHTML = /** @type {RegExpMatchArray} */ (tpl.match(/<template data-state="key-menu">([\s\S]*?)<\/template>/))[1];
    const pick = /** @type {HTMLElement} */ ([...nav.querySelectorAll('button')].find((b) => b.textContent === 'A'));
    pick.addEventListener('click', () => setTimeout(() => history.replaceState(null, '', `${SONG}?keyShape=2`), 5));
    userClick(pick);
    /** @type {unknown} */
    let keys;
    for (let i = 0; i < 100 && !keys; i++) { await sleep(5); keys = (await store.getSong(SONG))?.keys; }
    expect(keys).toEqual({ '': { guitar: { key: 2 } } });
  });

  it('leaves a narrow top-level page as before: nothing applied', async () => {
    const fake = createFakeNarrow(document);
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 2 } } }, { guitar: { B: SHAPES.B[1] } }) }, { panel: false });
    await c.idle();
    await sleep(20);
    expect(params()).toEqual({});
    expect(fake.mount('B')).toBe(SHAPES.B[0]);
  });

  it('applies the split as in a tab once the panel is wide enough for the desktop layout', async () => {
    const fake = createFakeSite(document, { path: '/seu-jorge/ze-do-caroco/' });
    const { controller: c } = await start({}, { panel: true });
    await c.idle();
    expect(site.isSplitApplied(document)).toBe(true);
    void fake;
  });
});

// ── Panel frames only: the app sheet (5.4) ───────────────────────────────────────────────────────────────────

describe('the app sheet in the panel', () => {
  /** @type {(() => void) | undefined} */ let stop;
  afterEach(() => { stop?.(); stop = undefined; });
  const prefsOn = (/** @type {boolean} */ enabled) => /** @type {any} */ ({ current: { enabled } });

  it('closes "Mais praticidade no app do Cifra Club" the way a user would, also when it comes back', async () => {
    const fake = createFakeNarrow(document);
    fake.showAppSheet();
    stop = startPanelFrame({ doc: document, prefs: prefsOn(true) });
    expect(await eventually(() => !site.appSheetButton(document))).toBe(true);
    fake.showAppSheet();
    expect(await eventually(() => !site.appSheetButton(document))).toBe(true);
  });

  it('leaves other sheets open, and everything alone while the extension is paused', async () => {
    const fake = createFakeNarrow(document);
    stop = startPanelFrame({ doc: document, prefs: prefsOn(true) });
    await fake.userPicks('B', 1);
    await sleep(30);
    expect(site.shapeSheet(document)).not.toBeNull();
    stop();
    fake.close();
    fake.showAppSheet();
    stop = startPanelFrame({ doc: document, prefs: prefsOn(false) });
    await sleep(30);
    expect(site.appSheetButton(document)).not.toBeNull();
  });
});

describe('the panel narrowed from the desktop layout (Cifra Club crashes there)', () => {
  /** @type {(() => void) | undefined} */ let stop;
  afterEach(() => { stop?.(); stop = undefined; vi.useRealTimers(); });
  function media() {
    /** @type {((e: { matches: boolean }) => void)[]} */
    const listeners = [];
    return {
      query: /** @type {string[]} */ ([]),
      matchMedia(/** @type {string} */ q) {
        this.query.push(q);
        return /** @type {any} */ ({ matches: true, addEventListener: (/** @type {string} */ _t, /** @type {any} */ l) => listeners.push(l), removeEventListener() {} });
      },
      change: (/** @type {boolean} */ matches) => listeners.forEach((l) => l({ matches })),
    };
  }
  const prefsOn = (/** @type {boolean} */ enabled) => /** @type {any} */ ({ current: { enabled } });

  it('reloads the song when narrowing leaves it without its chords (the site\'s error page)', async () => {
    vi.useFakeTimers();
    history.replaceState(null, '', SONG);
    document.body.innerHTML = '<main><h1>500</h1><p>Vish! Alguém pegou todas as nossas palhetas.</p></main>';
    const m = media();
    const reload = vi.fn();
    stop = startPanelFrame({ doc: document, prefs: prefsOn(true), matchMedia: (q) => m.matchMedia(q), reload });
    expect(m.query).toEqual(['(min-width: 969px)']);
    m.change(false);
    expect(reload).not.toHaveBeenCalled(); // the site gets a moment first
    await vi.advanceTimersByTimeAsync(1500);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('leaves the page alone when the song survives, when widening, off song pages and while paused', async () => {
    vi.useFakeTimers();
    const reload = vi.fn();
    createFakeNarrow(document);
    let m = media();
    stop = startPanelFrame({ doc: document, prefs: prefsOn(true), matchMedia: (q) => m.matchMedia(q), reload });
    m.change(false); m.change(true);
    await vi.advanceTimersByTimeAsync(1500);
    stop();
    document.body.innerHTML = '<p>Vish!</p>';
    history.replaceState(null, '', '/');
    m = media();
    stop = startPanelFrame({ doc: document, prefs: prefsOn(true), matchMedia: (q) => m.matchMedia(q), reload });
    m.change(false);
    await vi.advanceTimersByTimeAsync(1500);
    stop();
    history.replaceState(null, '', SONG);
    m = media();
    stop = startPanelFrame({ doc: document, prefs: prefsOn(false), matchMedia: (q) => m.matchMedia(q), reload });
    m.change(false);
    await vi.advanceTimersByTimeAsync(1500);
    expect(reload).not.toHaveBeenCalled();
  });
});
