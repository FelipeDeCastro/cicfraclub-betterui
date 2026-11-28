import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { createShapesStore, SHAPES_PREFIX } from '../extension/src/shapes-store.js';
import { startController } from '../extension/src/controller.js';
import * as site from '../extension/src/site.js';

const FAST = { pollMs: 2, menuTimeoutMs: 60, stepTimeoutMs: 60, retryDelayMs: 20, maxAttempts: 5, settleMs: 40, leaveTimeoutMs: 80, noticeBurstMs: 40 };
const SONG = '/seu-jorge/ze-do-caroco/';
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** @param {() => boolean} pred */
async function eventually(pred, ms = 1000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (pred()) return true; await sleep(5); }
  return pred();
}
const mountOf = (/** @type {string} */ chord) => site.diagramMount(document, chord);

describe('applying remembered chord shapes', () => {
  /** @type {ReturnType<typeof createFakeSite>} */ let fake;
  /** @type {{ stop(): void, idle(): Promise<void> } | undefined} */ let controller;
  /** @type {boolean[]} */ let ownClicks;
  /** @type {import('vitest').Mock} */ let notify;
  /** @type {ReturnType<typeof createFakeStorageArea>} */ let area;
  const record = (/** @type {Event} */ e) => { if (!isUserEvent(e)) ownClicks.push(document.documentElement.hasAttribute('data-cbu-applying')); };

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
  const item = (/** @type {Record<string, Record<string, string>>} */ i) => ({ u: Date.now(), i });

  it('applies the remembered shapes when the song loads, out of sight', async () => {
    fake = createFakeSite(document, { path: SONG });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ guitar: { Bm: 'X 2 4 2 3 2', D: 'X 5 7 7 7 5' } }) });
    await c.idle();
    expect(mountOf('Bm')).toBe('X 2 4 2 3 2');
    expect(mountOf('D')).toBe('X 5 7 7 7 5');
    expect(mountOf('A')).toBe('X 0 2 2 2 0');
    expect(site.isPickerOpen(document)).toBe(false);
    expect(document.getElementById('chord-modal-root')?.children).toHaveLength(0);
    expect(ownClicks.length).toBeGreaterThan(0);
    expect(ownClicks.every(Boolean)).toBe(true);
    expect(fake.chords.state.plays).toBe(0);
  });

  it('applies them again when the user comes back to the song inside the site, before showing it', async () => {
    fake = createFakeSite(document, { path: '/djavan/samurai/' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ guitar: { Bm: 'X 2 4 2 3 2' } }) });
    await c.idle();
    expect(mountOf('Bm')).toBe('X 2 4 4 3 2'); // other song: untouched
    /** @type {(string | null)[]} */
    const seenWhileVisible = [];
    const mo = new MutationObserver(() => { if (!document.documentElement.hasAttribute('data-cbu-arriving')) seenWhileVisible.push(mountOf('Bm')); });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true });
    fake.goToSong(SONG);
    await Promise.resolve();
    expect(document.documentElement.hasAttribute('data-cbu-arriving')).toBe(true);
    await sleep(20);
    await c.idle();
    mo.disconnect();
    expect(mountOf('Bm')).toBe('X 2 4 2 3 2');
    expect(document.documentElement.hasAttribute('data-cbu-arriving')).toBe(false);
    expect(seenWhileVisible.filter((m) => m === 'X 2 4 4 3 2')).toEqual([]); // never shown with the default shape
  });

  it('uses the same shapes for another version of the song', async () => {
    fake = createFakeSite(document, { path: SONG + 'simplificada.html' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ guitar: { Bm: 'X 2 4 2 3 2' } }) });
    await c.idle();
    expect(mountOf('Bm')).toBe('X 2 4 2 3 2');
  });

  it('leaves another instrument as the site shows it', async () => {
    fake = createFakeSite(document, { path: SONG, instrument: 'ukulele' });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ guitar: { Bm: 'X 2 4 2 3 2' } }) });
    await c.idle();
    expect(mountOf('Bm')).toBe('4 2 2 2');
    expect(ownClicks).toHaveLength(0);
  });

  it('skips chords that are not on the page and shapes no longer offered, and keeps them', async () => {
    fake = createFakeSite(document, { path: SONG, chords: ['A', 'D'] });
    fake.chords.dropShape('D', '10 X 7 7 7 X');
    const { controller: c, store } = await start({ [SHAPES_PREFIX + SONG]: item({ guitar: { Bm: 'X 2 4 2 3 2', D: '10 X 7 7 7 X', A: '5 7 7 6 5 5' } }) });
    await c.idle();
    expect(mountOf('A')).toBe('5 7 7 6 5 5');
    expect(mountOf('D')).toBe('X X 0 2 3 2');
    expect(site.isPickerOpen(document)).toBe(false);
    expect(ownClicks.length).toBeLessThan(20); // no loop on the missing shape
    expect(await store.get(SONG)).toEqual({ guitar: { Bm: 'X 2 4 2 3 2', D: '10 X 7 7 7 X', A: '5 7 7 6 5 5' } });
  });

  it('applies the split first, then the shapes', async () => {
    fake = createFakeSite(document, { path: SONG });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ guitar: { Bm: 'X 2 4 2 3 2' } }) }, { split: 'normal' });
    await c.idle();
    expect(fake.state.mode).toBe('normal');
    expect(mountOf('Bm')).toBe('X 2 4 2 3 2');
  });

  it('keeps a shape the user just picked, and confirms it', async () => {
    fake = createFakeSite(document, { path: SONG });
    const { controller: c, store } = await start({ [SHAPES_PREFIX + SONG]: item({ guitar: { Bm: 'X 2 4 2 3 2' } }) });
    await c.idle();
    fake.chords.userPick('Bm', '5 X 4 4 3 X');
    await sleep(30);
    await c.idle();
    expect(mountOf('Bm')).toBe('5 X 4 4 3 X');
    expect(await store.get(SONG)).toEqual({ guitar: { Bm: '5 X 4 4 3 X' } });
    expect(notify).toHaveBeenCalledWith('noticeShapeSaved', 'Bm');
    fake.chords.userPick('Bm', 'X 2 4 4 3 2');
    await sleep(30);
    await c.idle();
    expect(mountOf('Bm')).toBe('X 2 4 4 3 2');
    expect(notify).toHaveBeenLastCalledWith('noticeShapeReset', 'Bm');
  });

  it('never gets in the way of the user applying a shape themselves', async () => {
    fake = createFakeSite(document, { path: SONG });
    const { controller: c, store } = await start({});
    await c.idle();
    ownClicks.length = 0;
    fake.chords.userPick('Bm', 'X 2 4 2 3 2');
    await sleep(40);
    await c.idle();
    expect(mountOf('Bm')).toBe('X 2 4 2 3 2'); // the site applied it, nothing was undone
    expect(ownClicks).toHaveLength(0);
    expect(await store.get(SONG)).toEqual({ guitar: { Bm: 'X 2 4 2 3 2' } });
  });

  it('applies nothing while paused', async () => {
    fake = createFakeSite(document, { path: SONG });
    const { controller: c } = await start({ [SHAPES_PREFIX + SONG]: item({ guitar: { Bm: 'X 2 4 2 3 2' } }) }, { enabled: false });
    await c.idle();
    expect(mountOf('Bm')).toBe('X 2 4 4 3 2');
  });

  it('remembers a shape across songs: picked, away, back', async () => {
    fake = createFakeSite(document, { path: SONG });
    const { controller: c } = await start({});
    await c.idle();
    fake.chords.userPick('Bm', 'X 2 4 2 3 2');
    await sleep(30);
    fake.goToSong('/djavan/samurai/');
    await sleep(FAST.settleMs + 20); await c.idle();
    expect(mountOf('Bm')).toBe('X 2 4 4 3 2');
    fake.goToSong(SONG);
    expect(await eventually(() => mountOf('Bm') === 'X 2 4 2 3 2')).toBe(true);
  });
});
