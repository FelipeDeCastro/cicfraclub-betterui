// Never cause the site's ad or sign-in prompt (respect-split-ad-gate, specs and design D1-D4, D8).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent, PASS_COOKIE } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { createShapesStore, SHAPES_PREFIX } from '../extension/src/shapes-store.js';
import { startController, PENDING_ATTR } from '../extension/src/controller.js';
import * as site from '../extension/src/site.js';

const FAST = { pollMs: 2, menuTimeoutMs: 60, stepTimeoutMs: 60, retryDelayMs: 20, maxAttempts: 5, settleMs: 40, leaveTimeoutMs: 80, noticeBurstMs: 40, subscriberCheckMs: 300, noticeConfirmMs: 80 };
const SONG = '/seu-jorge/ze-do-caroco/';
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const clearPass = () => { document.cookie = `${PASS_COOKIE}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`; };

describe('the column split and the site\'s gate', () => {
  /** @type {ReturnType<typeof createFakeSite>} */ let fake;
  /** @type {{ stop(): void, idle(): Promise<void> } | undefined} */ let controller;
  /** @type {string[]} */ let ownClicks;
  /** @type {boolean} */ let everHidden;
  /** @type {MutationObserver} */ let watch;
  /** @type {import('vitest').Mock} */ let notify;
  const record = (/** @type {Event} */ e) => { if (!isUserEvent(e)) ownClicks.push(/** @type {Element} */ (e.target).id || /** @type {Element} */ (e.target).tagName); };

  beforeEach(() => {
    ownClicks = []; everHidden = false;
    document.addEventListener('click', record, true);
    watch = new MutationObserver(() => { if (document.documentElement.hasAttribute(PENDING_ATTR)) everHidden = true; });
    watch.observe(document.documentElement, { attributes: true });
  });
  afterEach(async () => {
    controller?.stop();
    await controller?.idle();
    controller = undefined;
    watch.disconnect();
    document.removeEventListener('click', record, true);
    clearPass();
  });

  /** @param {Record<string, unknown>} [stored] */
  async function start(stored = {}) {
    const area = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: 'normal', height: null, width: null }, ...stored });
    const prefs = await createPrefs(area);
    notify = vi.fn();
    controller = startController({ doc: document, prefs, shapes: createShapesStore(area), isUserEvent, timing: /** @type {any} */ (FAST), notify });
    await sleep(10);
    await controller.idle();
    return controller;
  }

  it.each([['a free account', { subscriber: false }], ['a signed-out visitor', { subscriber: false, signedIn: false }]])(
    'leaves the song alone for %s: no menu, no prompt, never hidden', async (_, options) => {
      fake = createFakeSite(document, { path: SONG, ...options });
      await start();
      expect(ownClicks).not.toContain('full-screen');
      expect(fake.state.promptsShown).toBe(0);
      expect(site.isSplitApplied(document)).toBe(false);
      expect(everHidden).toBe(false);
    });

  it('applies the split with the 24-hour pass, on load and on an in-site song change', async () => {
    fake = createFakeSite(document, { path: SONG, subscriber: false, pass: true });
    const c = await start();
    expect(site.isSplitApplied(document)).toBe(true);
    fake.goToSong('/djavan/samurai/');
    await sleep(80);
    await c.idle();
    expect(site.isSplitApplied(document)).toBe(true);
    expect(fake.state.promptsShown).toBe(0);
  });

  it('leaves the next song alone once the pass has expired', async () => {
    fake = createFakeSite(document, { path: SONG, subscriber: false, pass: true });
    const c = await start();
    expect(site.isSplitApplied(document)).toBe(true);
    clearPass();
    ownClicks = [];
    fake.goToSong('/djavan/samurai/');
    await sleep(80);
    await c.idle();
    expect(site.isSplitApplied(document)).toBe(false);
    expect(ownClicks).not.toContain('full-screen');
    expect(fake.state.promptsShown).toBe(0);
  });

  it('applies the split for a subscriber', async () => {
    fake = createFakeSite(document, { path: SONG });
    await start();
    expect(site.isSplitApplied(document)).toBe(true);
    expect(fake.state.promptsShown).toBe(0);
  });

  it('still applies the remembered key and chord shapes when the split is locked (design D8)', async () => {
    fake = createFakeSite(document, { path: SONG, subscriber: false, songKey: 'A' });
    await start({ [SHAPES_PREFIX + SONG]: { u: Date.now(), i: { guitar: { Bm: 'X 2 4 2 3 2' } }, k: { '': { guitar: { capo: '2' } } } } });
    expect(new URLSearchParams(location.search).get('capo')).toBe('2');
    expect(site.diagramMount(document, 'Bm')).toBe('X 2 4 2 3 2');
    expect(site.isSplitApplied(document)).toBe(false);
    expect(fake.state.promptsShown).toBe(0);
  });
});
