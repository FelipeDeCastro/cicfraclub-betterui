import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { startController } from '../extension/src/controller.js';
import * as site from '../extension/src/site.js';

const FAST = { pollMs: 2, menuTimeoutMs: 60, stepTimeoutMs: 60, retryDelayMs: 20, maxAttempts: 5 };
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** @param {() => boolean} pred */
async function eventually(pred, ms = 1000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (pred()) return true; await sleep(5); }
  return pred();
}

/** @param {Record<string, unknown>} stored */
const prefsWith = (stored) => createPrefs(createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null, ...stored } }));

/** Records, at each change of an attribute on <html>, whether it is set and a snapshot from `probe`. */
function watchRoot(/** @type {string} */ attr, /** @type {() => Record<string, unknown>} */ probe) {
  /** @type {Array<{ set: boolean } & Record<string, unknown>>} */
  const changes = [];
  const mo = new MutationObserver(() => {
    const set = document.documentElement.hasAttribute(attr);
    if (changes.at(-1)?.set !== set) changes.push({ set, ...probe() });
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: [attr] });
  return { changes, stop: () => mo.disconnect() };
}

describe('applying the remembered split', () => {
  /** @type {ReturnType<typeof createFakeSite>} */ let fake;
  /** @type {{ stop(): void, idle(): Promise<void> } | undefined} */ let controller;
  /** @type {boolean[]} hidden-state at each of the extension's own clicks */ let ownClicks;
  const recordOwnClicks = (/** @type {Event} */ e) => { if (!isUserEvent(e)) ownClicks.push(document.documentElement.hasAttribute('data-cbu-applying')); };

  beforeEach(() => {
    ownClicks = [];
    document.addEventListener('click', recordOwnClicks, true);
  });
  afterEach(async () => {
    controller?.stop();
    await controller?.idle();
    controller = undefined;
    document.removeEventListener('click', recordOwnClicks, true);
  });

  /** @param {import('../extension/src/prefs.js').PrefsStore} prefs */
  const start = (prefs) => { controller = startController({ doc: document, prefs, isUserEvent, timing: FAST }); return controller; };

  it('applies split, height and width when a song page loads', async () => {
    fake = createFakeSite(document);
    await start(await prefsWith({ split: 'normal', height: 100, width: 70 })).idle();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 100, width: 70, open: false });
    expect(site.isSplitApplied(document)).toBe(true);
  });

  it('waits for the menu to close after the pick before setting height and width', async () => {
    // Live site: the split applies at once, the menu closes ~350 ms later, and each step takes a moment.
    fake = createFakeSite(document, { closeDelayMs: 30, stepDelayMs: 15 });
    await start(await prefsWith({ split: 'normal', height: 40, width: 60 })).idle();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 40, width: 60, open: false });
  });

  it('applies again after an in-site move to another song', async () => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal', width: 80 }));
    await c.idle();
    fake.goToSong('/djavan/samurai/');
    expect(await eventually(() => fake.state.mode === 'normal' && fake.state.width === 80 && !fake.state.open)).toBe(true);
  });

  it('hides the new song before it can be drawn in one column', async () => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal' }));
    await c.idle();
    fake.goToSong('/djavan/samurai/');
    await Promise.resolve(); // mutation callbacks run here, before the browser paints
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(true);
    await c.idle();
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
    expect(site.isSplitApplied(document)).toBe(true);
  });

  it('reveals the song once split, height and width are set, while the menu is still closing', async () => {
    fake = createFakeSite(document, { closeDelayMs: 40, exitMs: 60 });
    const watch = watchRoot('data-cbu-pending', () => ({ applied: site.isSplitApplied(document), height: fake.state.height, menuGone: site.isMenuGone(document) }));
    const c = start(await prefsWith({ split: 'normal', height: 100 }));
    await c.idle();
    watch.stop();
    expect(watch.changes.at(-1)).toEqual({ set: false, applied: true, height: 100, menuGone: false });
  });

  it('sets height and width without closing and reopening the menu', async () => {
    fake = createFakeSite(document, { closeDelayMs: 40, exitMs: 30 });
    await start(await prefsWith({ split: 'normal', height: 40, width: 60 })).idle();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 40, width: 60 });
    expect(ownClicks.filter(Boolean).length).toBeGreaterThan(0);
  });

  it('never clicks the menu button while the menu fades out, and hides the menu until it is gone', async () => {
    fake = createFakeSite(document, { closeDelayMs: 5, exitMs: 40, stepDelayMs: 10 }); // the menu closes mid-stepping
    const watch = watchRoot('data-cbu-applying', () => ({ menuGone: site.isMenuGone(document) }));
    await start(await prefsWith({ split: 'normal', height: 40, width: 60 })).idle();
    watch.stop();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 40, width: 60, open: false, closing: false });
    expect(fake.state.clicksWhileClosing).toBe(0);
    expect(watch.changes.at(-1)).toEqual({ set: false, menuGone: true });
  });

  it('keeps the song hidden while the site gets ready, and shows it if the site never does', async () => {
    fake = createFakeSite(document, { hydrated: false });
    const c = start(await prefsWith({ split: 'normal' }));
    await sleep(FAST.retryDelayMs + FAST.menuTimeoutMs + 10); // first attempt failed, retry pending
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(true);
    await sleep((FAST.retryDelayMs + FAST.menuTimeoutMs) * (FAST.maxAttempts + 1));
    await c.idle();
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
  });

  it('never hides the song when nothing is to be applied', async () => {
    fake = createFakeSite(document);
    const watch = watchRoot('data-cbu-pending', () => ({}));
    const c = start(await prefsWith({ split: 'none' }));
    await c.idle();
    fake.goToSong('/djavan/samurai/');
    await c.idle();
    watch.stop();
    expect(watch.changes).toEqual([]);
  });

  it('applies a remembered full-screen split in the normal window and keeps remembering full screen', async () => {
    fake = createFakeSite(document);
    const prefs = await prefsWith({ split: 'fullscreen' });
    await start(prefs).idle();
    expect(fake.state).toMatchObject({ mode: 'normal', fullscreenRequests: 0 });
    expect(prefs.current.split).toBe('fullscreen');
  });

  it('keeps the menu hidden while it works and closed afterwards', async () => {
    fake = createFakeSite(document);
    await start(await prefsWith({ split: 'normal', height: 100 })).idle();
    expect(ownClicks.length).toBeGreaterThan(0);
    expect(ownClicks.every(Boolean)).toBe(true);
    expect(document.documentElement.hasAttribute('data-cbu-applying')).toBe(false);
    expect(site.isMenuOpen(document)).toBe(false);
  });

  it('keeps the scroll position', async () => {
    fake = createFakeSite(document);
    const scroller = /** @type {Element} */ (document.scrollingElement ?? document.documentElement);
    scroller.scrollTop = 500;
    const jump = () => { scroller.scrollTop = 0; };
    site.splitButton(document)?.addEventListener('click', jump);
    await start(await prefsWith({ split: 'normal' })).idle();
    expect(scroller.scrollTop).toBe(500);
  });

  it('changes nothing when nothing is remembered', async () => {
    fake = createFakeSite(document);
    await start(await prefsWith({})).idle();
    expect(ownClicks).toHaveLength(0);
    expect(fake.state.mode).toBe('none');
  });

  it('changes nothing when "Não dividir" is remembered', async () => {
    fake = createFakeSite(document);
    await start(await prefsWith({ split: 'none' })).idle();
    expect(ownClicks).toHaveLength(0);
  });

  it('changes nothing while paused, and applies once switched back on', async () => {
    fake = createFakeSite(document);
    const prefs = await prefsWith({ split: 'normal', enabled: false });
    const c = start(prefs);
    await c.idle();
    expect(fake.state.mode).toBe('none');
    await prefs.setEnabled(true);
    expect(await eventually(() => fake.state.mode === 'normal')).toBe(true);
  });

  it('respects the user turning the split off on the current song', async () => {
    fake = createFakeSite(document);
    const prefs = await prefsWith({ split: 'normal' });
    const c = start(prefs);
    await c.idle();
    prefs.update({ split: 'none' }); // what learning records
    fake.pickSplit('none');
    await sleep(100);
    await c.idle();
    expect(fake.state.mode).toBe('none');
  });

  it('waits for the site to be ready', async () => {
    fake = createFakeSite(document, { hydrated: false });
    start(await prefsWith({ split: 'normal' }));
    await sleep(50);
    fake.hydrate();
    expect(await eventually(() => fake.state.mode === 'normal' && !fake.state.open)).toBe(true);
  });

  it('leaves the page alone when the site controls are missing', async () => {
    fake = createFakeSite(document);
    fake.removeSplitButton();
    await start(await prefsWith({ split: 'normal' })).idle();
    expect(site.isSplitApplied(document)).toBe(false);
    expect(document.documentElement.hasAttribute('data-cbu-applying')).toBe(false);
  });

  it('gives up on a song after a few attempts and tries again on the next song', async () => {
    fake = createFakeSite(document, { hydrated: false });
    const c = start(await prefsWith({ split: 'normal' }));
    await sleep(FAST.retryDelayMs * (FAST.maxAttempts + 3) + FAST.menuTimeoutMs * FAST.maxAttempts);
    await c.idle();
    expect(ownClicks.length).toBeLessThanOrEqual(FAST.maxAttempts * 2);
    fake.hydrate();
    fake.goToSong('/djavan/samurai/');
    expect(await eventually(() => fake.state.mode === 'normal')).toBe(true);
  });
});
