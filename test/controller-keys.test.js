import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { createShapesStore, SHAPES_PREFIX } from '../extension/src/shapes-store.js';
import { startController } from '../extension/src/controller.js';
import * as site from '../extension/src/site.js';
import { loadPageBridge } from './load-page-bridge.js';

loadPageBridge(); // the page-world bridge, listening on this document

const FAST = { pollMs: 2, menuTimeoutMs: 60, stepTimeoutMs: 60, retryDelayMs: 20, maxAttempts: 5, settleMs: 40, leaveTimeoutMs: 80, noticeBurstMs: 40 };
const SONG = '/bob-marley/three-little-birds/';
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const params = () => Object.fromEntries(new URLSearchParams(location.search));
const chordNames = () => site.chordNames(document);

describe('applying remembered key, capo and tuning (remember-song-key)', () => {
  /** @type {ReturnType<typeof createFakeSite>} */ let fake;
  /** @type {{ stop(): void, idle(): Promise<void> } | undefined} */ let controller;
  /** @type {{ hidden: boolean, target: string }[]} */ let ownClicks;
  /** @type {import('vitest').Mock} */ let notify;
  /** @type {ReturnType<typeof createFakeStorageArea>} */ let area;
  const record = (/** @type {Event} */ e) => {
    if (isUserEvent(e)) return;
    const t = /** @type {Element} */ (e.target);
    ownClicks.push({ hidden: document.documentElement.hasAttribute('data-cbu-applying'), target: t.id || t.getAttribute('aria-label') || t.getAttribute('name') || t.tagName });
  };

  beforeEach(() => { ownClicks = []; document.addEventListener('click', record, true); });
  afterEach(async () => {
    controller?.stop();
    await controller?.idle();
    controller = undefined;
    document.removeEventListener('click', record, true);
  });

  /** @param {Record<string, unknown>} stored @param {Record<string, unknown>} [prefs] */
  async function start(stored, prefs = {}) {
    area = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null, ...prefs }, ...stored });
    const p = await createPrefs(area);
    const store = createShapesStore(area);
    notify = vi.fn();
    controller = startController({ doc: document, prefs: p, shapes: store, isUserEvent, timing: FAST, notify });
    return { controller, prefs: p, store };
  }
  /** @param {Record<string, Record<string, Record<string, unknown>>>} k @param {Record<string, Record<string, string>>} [i] */
  const item = (k, i = {}) => ({ u: Date.now(), i, k });

  it('applies the tuning, then the key, then the capo when the song loads, out of sight, menus closed', async () => {
    fake = createFakeSite(document, { path: SONG, songKey: 'A' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 1, capo: '2', tuning: '1/2' } } }) });
    await c.idle();
    expect(params()).toEqual({ keyShape: '1', capo: '2', tuning: '1/2' });
    expect(site.toneText(document)).toBe('B (com forma de Bb)');
    expect(ownClicks.every((o) => o.hidden)).toBe(true);
    const order = ownClicks.map((o) => o.target).filter((t) => ['tuning', 'Aumentar tom', 'capo'].includes(t));
    expect(order.indexOf('tuning')).toBeLessThan(order.indexOf('Aumentar tom'));
    expect(order.indexOf('Aumentar tom')).toBeLessThan(order.lastIndexOf('capo'));
    expect(site.isKeyMenuOpen(document, 'capo') || site.isKeyMenuOpen(document, 'tuning')).toBe(false);
    expect(document.querySelector('#chord-tools-root [data-restore-only]')).toBeNull(); // no "Restaurar" chip left behind (seen live)
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
    expect(notify).not.toHaveBeenCalled();
  });

  it('applies them again when the user comes back to the song inside the site, before showing it', async () => {
    fake = createFakeSite(document, { path: '/djavan/samurai/' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: -2 } } }) });
    await c.idle();
    expect(params()).toEqual({});
    /** @type {string[]} */
    const seenWhileVisible = [];
    const mo = new MutationObserver(() => { if (!document.documentElement.hasAttribute('data-cbu-arriving')) seenWhileVisible.push(location.search); });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true });
    fake.goToSong(SONG, { songKey: 'A' });
    await sleep(20);
    await c.idle();
    mo.disconnect();
    expect(params()).toEqual({ keyShape: '-2' });
    expect(seenWhileVisible.filter((s) => s === '')).toEqual([]); // never shown in the original key
  });

  it('applies a remembered shape for a chord that only exists in the remembered key, after the key', async () => {
    fake = createFakeSite(document, { path: SONG, songKey: 'A' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 5 } } }, { guitar: { Em: 'X 7 9 9 8 7' } }) });
    await c.idle();
    expect(chordNames()).toEqual(['D', 'Em', 'G']);
    expect(site.diagramMount(document, 'Em')).toBe('X 7 9 9 8 7');
  });

  it('keeps versions apart: the main page\'s key leaves the Simplificada as the site opens it', async () => {
    fake = createFakeSite(document, { path: `${SONG}simplificada.html`, songKey: 'G' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 2 } } }) });
    await c.idle();
    expect(params()).toEqual({});
    expect(ownClicks).toEqual([]);
  });

  it('applies only what was remembered for the instrument shown', async () => {
    fake = createFakeSite(document, { path: SONG, instrument: 'ukulele' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 2, capo: '3' } } }) });
    await c.idle();
    expect(params()).toEqual({});
    expect(ownClicks).toEqual([]);
  });

  it('leaves a list\'s key alone but applies the capo there', async () => {
    fake = createFakeSite(document, { path: `${SONG}?songbookId=9&key=C`, songKey: 'A' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 2, capo: '3' } } }) });
    await c.idle();
    expect(params()).toEqual({ songbookId: '9', key: 'C', capo: '3' });
  });

  it('skips a tuning the menu no longer offers, keeps it remembered, applies the rest and shows the song', async () => {
    fake = createFakeSite(document, { path: SONG, songKey: 'A' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { tuning: '5/2', capo: '1' } } }) });
    await c.idle();
    await sleep(50);
    await c.idle();
    expect(params()).toEqual({ capo: '1' });
    expect(site.isKeyMenuOpen(document, 'tuning')).toBe(false);
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
    expect(area.data[SHAPES_PREFIX + SONG].k[''].guitar.tuning).toBe('5/2');
  });

  it('never undoes the user\'s own change while it is being learned, and remembers it', async () => {
    fake = createFakeSite(document, { path: SONG, songKey: 'A' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 1 } } }) });
    await c.idle();
    ownClicks = [];
    fake.keyStep('up');
    await sleep(40);
    await c.idle();
    expect(params()).toEqual({ keyShape: '2' });
    expect(ownClicks).toEqual([]);
    expect(area.data[SHAPES_PREFIX + SONG].k[''].guitar.key).toBe(2);
    expect(notify).toHaveBeenCalledWith('noticeKeySaved', 'B');
  });

  it('never undoes a key the user picks in the header\'s key menu (seen live on 2026-11-29)', async () => {
    fake = createFakeSite(document, { path: SONG, songKey: 'A' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 2 } } }) });
    await c.idle();
    ownClicks = [];
    fake.keyMenuPick('+1/2 tom');
    await sleep(40);
    await c.idle();
    expect(params()).toEqual({ keyShape: '3' });
    expect(ownClicks).toEqual([]);
    expect(area.data[SHAPES_PREFIX + SONG].k[''].guitar.key).toBe(3);
  });

  it('applies the key through the site\'s router when the sidebar is collapsed (no "Tom" buttons), without opening anything', async () => {
    fake = createFakeSite(document, { path: SONG, songKey: 'A', collapsed: true });
    expect(site.keyButtons(document)).toBeNull();
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 2, capo: '3' } } }) });
    await c.idle();
    expect(params()).toEqual({ keyShape: '2', capo: '3' });
    expect(site.toneText(document)).toBe('D (com forma de B)');
    expect(ownClicks.map((o) => o.target)).not.toContain('Aumentar tom');
    expect(site.isKeyMenuOpen(document, 'key')).toBe(false);
  });

  it('applies "Sem capotraste" remembered for a version that opens with its own capo (seen live)', async () => {
    fake = createFakeSite(document, { path: '/tim-maia/azul-da-cor-do-mar/simplificada.html', songKey: 'G', defaultCapo: '2' });
    const { controller: c } = await start({ [SHAPES_PREFIX + '/tim-maia/azul-da-cor-do-mar/']: item({ 'simplificada.html': { guitar: { capo: 'none' } } }) });
    await c.idle();
    expect(params()).toEqual({ capo: '0' });
    expect(site.toneText(document)).toBe('G');
  });

  it('learns the first change away from the original key in the key menu (no data-original yet; seen live)', async () => {
    fake = createFakeSite(document, { path: SONG, songKey: 'A' });
    const { controller: c } = await start({});
    await c.idle();
    fake.keyMenuPick('+1/2 tom');
    await sleep(40);
    await c.idle();
    expect(params()).toEqual({ keyShape: '1' });
    expect(area.data[SHAPES_PREFIX + SONG]?.k?.['']?.guitar?.key).toBe(1);
    expect(notify).toHaveBeenCalledWith('noticeKeySaved', 'Bb');
  });

  it('does nothing while paused', async () => {
    fake = createFakeSite(document, { path: SONG });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ '': { guitar: { key: 1 } } }) }, { enabled: false });
    await c.idle();
    expect(params()).toEqual({});
  });
});
