import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent, USER } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { startController } from '../extension/src/controller.js';
import * as site from '../extension/src/site.js';

const FAST = { pollMs: 2, menuTimeoutMs: 60, stepTimeoutMs: 60, retryDelayMs: 20, maxAttempts: 5, settleMs: 40, leaveTimeoutMs: 80, noticeBurstMs: 40 };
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

  /** @type {import('vitest').Mock} */ let notify;
  /** @param {import('../extension/src/prefs.js').PrefsStore} prefs @param {() => boolean} [isAlive] @param {typeof FAST} [timing] */
  const start = (prefs, isAlive, timing = FAST) => { notify = vi.fn(); controller = startController({ doc: document, prefs, isUserEvent, timing, isAlive, notify }); return controller; };

  it('applies split, height and width when a song page loads', async () => {
    fake = createFakeSite(document);
    await start(await prefsWith({ split: 'normal', height: 100, width: 80 })).idle();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 100, width: 80, open: false });
    expect(site.isSplitApplied(document)).toBe(true);
  });

  it('lands on a valid step without looping when a remembered size is not on the live steps', async () => {
    fake = createFakeSite(document);
    await start(await prefsWith({ split: 'normal', height: 60, width: 70 })).idle();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 80, width: 80, open: false });
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
  });

  it('waits for the menu to close after the pick before setting height and width', async () => {
    // Live site: the split applies at once, the menu closes ~350 ms later, and each step takes a moment.
    fake = createFakeSite(document, { closeDelayMs: 30, stepDelayMs: 15 });
    await start(await prefsWith({ split: 'normal', height: 50, width: 80 })).idle();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 50, width: 80, open: false });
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
    await start(await prefsWith({ split: 'normal', height: 50, width: 80 })).idle();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 50, width: 80 });
    expect(ownClicks.filter(Boolean).length).toBeGreaterThan(0);
  });

  it('never clicks the menu button while the menu fades out, and hides the menu until it is gone', async () => {
    fake = createFakeSite(document, { closeDelayMs: 5, exitMs: 40, stepDelayMs: 10 }); // the menu closes mid-stepping
    const watch = watchRoot('data-cbu-applying', () => ({ menuGone: site.isMenuGone(document) }));
    // The real menu timeout: on a busy CI runner the closing click and the 40 ms fade can take longer than FAST's 60 ms.
    await start(await prefsWith({ split: 'normal', height: 50, width: 80 }), undefined, { ...FAST, menuTimeoutMs: 1000 }).idle();
    watch.stop();
    expect(fake.state).toMatchObject({ mode: 'normal', height: 50, width: 80, open: false, closing: false });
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

  it('keeps a new song hidden while the site still draws it with the old split, until the split is re-applied', async () => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal' }));
    await c.idle();
    const watch = watchRoot('data-cbu-pending', () => ({ applied: site.isSplitApplied(document) }));
    fake.goToSong('/djavan/samurai/', { staleMs: 15 });
    await Promise.resolve();
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(true); // hidden from its first frame
    await sleep(30);
    await c.idle();
    watch.stop();
    expect(watch.changes).toEqual([{ set: true, applied: true }, { set: false, applied: true }]); // one hide, one reveal
    expect(fake.state.mode).toBe('normal');
  });

  it('on a fresh page load hides only the chords, never the song card already on screen', async () => {
    fake = createFakeSite(document);
    const watch = watchRoot('data-cbu-arriving', () => ({}));
    const c = start(await prefsWith({ split: 'normal' }));
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(true);
    await c.idle();
    watch.stop();
    expect(watch.changes).toEqual([]);
  });

  it('keeps the sidebar where it was while the site briefly lays the next song out in one column', async () => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal' }));
    await c.idle();
    expect(fake.sidebarAt()).toEqual([24, 64]);
    /** @type {number[][]} where the sidebar would be drawn at each change while the next song arrives */
    const drawnAt = [];
    const mo = new MutationObserver(() => drawnAt.push(fake.sidebarAt()));
    mo.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['data-fullscreen', 'style', 'data-cbu-arriving'] });
    fake.clickListButton('next');
    fake.goToSong('/djavan/samurai/', { staleMs: 10 });
    await sleep(30);
    await c.idle();
    mo.disconnect();
    expect(drawnAt.length).toBeGreaterThan(0);
    expect(drawnAt.every(([x, y]) => x === 24 && y === 64)).toBe(true);
    expect(fake.state.mode).toBe('normal');
    expect(document.documentElement.style.getPropertyValue('--cbu-sidebar-x')).toBe('');
  });

  it('reveals a new song after a short wait when the site keeps the split by itself', async () => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal' }));
    await c.idle();
    fake.goToSong('/djavan/samurai/', { keepSplit: true });
    await Promise.resolve();
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(true);
    await sleep(FAST.settleMs + 20);
    await c.idle();
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
  });

  it('still reveals the song when the wait timer fires a little early by the clock', async () => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal' }));
    await c.idle();
    const realNow = Date.now;
    fake.goToSong('/djavan/samurai/', { keepSplit: true });
    await Promise.resolve(); // the wait's deadline is set now, by the real clock
    const lag = vi.spyOn(Date, 'now').mockImplementation(() => realNow() - 5); // then the timer runs ahead of Date.now
    try {
      await sleep(FAST.settleMs + 40);
      await c.idle();
      expect(document.documentElement.hasAttribute('data-cbu-arriving')).toBe(false);
    } finally {
      lag.mockRestore();
    }
  });

  it.each([
    ['a link to another song', (/** @type {ReturnType<typeof createFakeSite>} */ f) => f.clickLink()],
    ["the list bar's next button", (/** @type {ReturnType<typeof createFakeSite>} */ f) => f.clickListButton('next')],
    ["the list bar's previous button", (/** @type {ReturnType<typeof createFakeSite>} */ f) => f.clickListButton('prev')],
  ])('fades the current song out when the user follows %s, until the next song takes over', async (_, follow) => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal' }));
    await c.idle();
    follow(fake);
    expect(document.documentElement.hasAttribute('data-cbu-leaving')).toBe(true);
    fake.goToSong('/djavan/samurai/', { staleMs: 5 });
    await Promise.resolve();
    expect(document.documentElement.hasAttribute('data-cbu-arriving')).toBe(true); // the whole song card stays hidden
    expect(document.documentElement.hasAttribute('data-cbu-leaving')).toBe(false);
    await sleep(20);
    await c.idle();
    expect(document.documentElement.hasAttribute('data-cbu-arriving')).toBe(false);
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
  });

  it('shows the current song again if no navigation follows the click', async () => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal' }));
    await c.idle();
    fake.clickListButton('next');
    expect(document.documentElement.hasAttribute('data-cbu-leaving')).toBe(true);
    await sleep(FAST.leaveTimeoutMs + 20);
    expect(document.documentElement.hasAttribute('data-cbu-leaving')).toBe(false);
  });

  it.each([
    ['a click with a modifier key (new tab)', (/** @type {ReturnType<typeof createFakeSite>} */ f) => f.clickLink({ modifier: true })],
    ['a link that opens a new tab', (/** @type {ReturnType<typeof createFakeSite>} */ f) => f.clickLink({ newTab: true })],
    ["the list bar's Lista button", (/** @type {ReturnType<typeof createFakeSite>} */ f) => f.clickListMenu()],
  ])('keeps the current song for %s', async (_, click) => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({ split: 'normal' }));
    await c.idle();
    click(fake);
    expect(document.documentElement.hasAttribute('data-cbu-leaving')).toBe(false);
  });

  it('keeps the current song when nothing is remembered', async () => {
    fake = createFakeSite(document);
    const c = start(await prefsWith({}));
    await c.idle();
    fake.clickListButton('next');
    expect(document.documentElement.hasAttribute('data-cbu-leaving')).toBe(false);
  });

  it('stops quietly once the extension is reloaded or removed, leaving the page as the site renders it', async () => {
    fake = createFakeSite(document);
    let alive = true;
    const c = start(await prefsWith({ split: 'normal' }), () => alive);
    await c.idle();
    alive = false;
    ownClicks.length = 0;
    fake.clickListButton('next');
    fake.goToSong('/djavan/samurai/');
    await Promise.resolve();
    await sleep(30);
    await c.idle();
    expect(ownClicks).toHaveLength(0);
    for (const attr of ['data-cbu-pending', 'data-cbu-leaving', 'data-cbu-applying']) {
      expect(document.documentElement.hasAttribute(attr)).toBe(false);
    }
    expect(fake.state.mode).toBe('none');
  });

  it('turns the split off at once when the user picks "Não dividir" on the current song, and keeps it off', async () => {
    fake = createFakeSite(document);
    const prefs = await prefsWith({ split: 'normal' });
    const c = start(prefs);
    await c.idle();
    expect(fake.state.mode).toBe('normal');
    ownClicks.length = 0;
    fake.pickSplit('none');
    await sleep(60);
    await c.idle();
    expect(prefs.current.split).toBe('none');
    expect(fake.state.mode).toBe('none');
    expect(ownClicks).toHaveLength(0);
    fake.goToSong('/djavan/samurai/');
    await sleep(FAST.settleMs + 20);
    await c.idle();
    expect(fake.state.mode).toBe('none');
  });

  it('confirms the user\'s choices with the right notice, never its own', async () => {
    fake = createFakeSite(document);
    // Wide enough that a pause of a busy CI runner between two presses doesn't end the burst.
    const timing = { ...FAST, noticeBurstMs: 400 };
    const c = start(await prefsWith({ split: 'normal' }), undefined, timing);
    await c.idle();
    expect(notify).not.toHaveBeenCalled(); // its own apply
    fake.pickSplit('fullscreen');
    expect(notify).toHaveBeenLastCalledWith('noticeSplitSaved');
    await sleep(60);
    fake.pickSplit('none');
    expect(notify).toHaveBeenLastCalledWith('noticeNoSplitSaved');
    await sleep(60);
    fake.pickSplit('normal');
    await sleep(60);
    notify.mockClear();
    fake.step('height', 'down'); await sleep(5);
    fake.step('width', 'down'); await sleep(5);
    fake.step('width', 'down');
    await sleep(timing.noticeBurstMs + 100);
    expect(notify.mock.calls).toEqual([['noticeSizeSaved']]); // one notice for the burst
  });

  it('clicks again at once when its first click is lost while the site mounts the next song', async () => {
    fake = createFakeSite(document);
    const timing = { ...FAST, menuTimeoutMs: 1000, openRetryMs: 20, retryDelayMs: 300 };
    notify = vi.fn();
    controller = startController({ doc: document, prefs: await prefsWith({ split: 'normal' }), isUserEvent, timing, notify });
    await controller.idle();
    const started = Date.now();
    fake.goToSong('/djavan/samurai/', { staleMs: 5, loseClicks: 1 });
    // Wait for the site's reset to have happened and the split to be back. Not for a "none" in between: on a slow
    // runner the extension has already split the new song again by the time the test looks (CI, 2026-11-29).
    expect(await eventually(() => fake.state.resets === 1 && fake.state.mode === 'normal' && !document.documentElement.hasAttribute('data-cbu-arriving'), 2000)).toBe(true);
    expect(fake.state.lostClicks).toBeGreaterThan(0);
    expect(Date.now() - started).toBeLessThan(500); // not the full menu wait (1000 ms)
    expect(fake.state.clicksWhileClosing).toBe(0);
  });

  it('retries closing the menu when the first close click is lost after applying the split', async () => {
    fake = createFakeSite(document, { closeDelayMs: 5000, exitMs: 15 });
    const timing = { ...FAST, menuTimeoutMs: 400, openRetryMs: 25 };
    notify = vi.fn();
    controller = startController({ doc: document, prefs: await prefsWith({ split: 'normal', width: 100 }), isUserEvent, timing, notify });
    await controller.idle();
    const watch = watchRoot('data-cbu-applying', () => ({ menuGone: site.isMenuGone(document) }));
    fake.goToSong('/djavan/samurai/', { staleMs: 5, loseCloseClicks: 1 });
    expect(await eventually(() => fake.state.resets === 1 && fake.state.mode === 'normal' && fake.state.width === 100 && !document.documentElement.hasAttribute('data-cbu-applying'), 2000)).toBe(true);
    await controller.idle();
    watch.stop();
    expect(fake.state.lostCloseClicks).toBe(1);
    expect(fake.state).toMatchObject({ open: false, closing: false });
    expect(site.isMenuGone(document)).toBe(true);
    expect(fake.state.clicksWhileClosing).toBe(0);
    expect(watch.changes.at(-1)).toEqual({ set: false, menuGone: true });
  });

  it('closes the menu by clicking outside rather than toggling #full-screen', async () => {
    fake = createFakeSite(document, { closeDelayMs: 5000, exitMs: 15 });
    let splitButtonClicks = 0;
    const count = (/** @type {Event} */ e) => {
      if (!isUserEvent(e) && /** @type {Element} */ (e.target).closest('#full-screen')) splitButtonClicks += 1;
    };
    document.addEventListener('click', count, true);
    try {
      // The real menu timeout: on a busy CI runner the closing click alone can take longer than FAST's 60 ms.
      await start(await prefsWith({ split: 'normal', width: 100 }), undefined, { ...FAST, menuTimeoutMs: 1000 }).idle();
      expect(splitButtonClicks).toBe(1); // opened once; closed via clickElsewhere, never toggled #full-screen
      expect(site.isMenuGone(document)).toBe(true);
    } finally {
      document.removeEventListener('click', count, true);
    }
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

  it.each([[true, 500], [false, 0]])('keeps the scroll position only if the user scrolled (%s): else the site brings the columns into view', async (scrolled, expected) => {
    fake = createFakeSite(document);
    const scroller = /** @type {Element} */ (document.scrollingElement ?? document.documentElement);
    scroller.scrollTop = 500;
    const jump = () => { scroller.scrollTop = 0; };
    site.splitButton(document)?.addEventListener('click', jump);
    const c = start(await prefsWith({ split: 'normal' }));
    const wheel = new Event('wheel', { bubbles: true });
    Object.defineProperty(wheel, USER, { value: scrolled });
    document.body.dispatchEvent(wheel);
    await c.idle();
    expect(scroller.scrollTop).toBe(expected);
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
