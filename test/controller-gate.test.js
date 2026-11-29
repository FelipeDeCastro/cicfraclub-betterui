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
  /** @type {{ stop(): void, idle(): Promise<void>, splitStatus(): string } | undefined} */ let controller;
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

  /** @param {Record<string, unknown>} [stored] @param {{ settle?: boolean }} [options] */
  async function start(stored = {}, { settle = true } = {}) {
    const area = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: 'normal', height: null, width: null }, ...stored });
    const prefs = await createPrefs(area);
    notify = vi.fn();
    const t0 = Date.now();
    controller = startController({ doc: document, prefs, shapes: createShapesStore(area), isUserEvent, timing: /** @type {any} */ (FAST), notify, sinceNavigation: () => Date.now() - t0 });
    if (settle) { await sleep(10); await controller.idle(); }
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
    fake = createFakeSite(document, { path: SONG, subscriberCheckMs: 20 });
    await start();
    await sleep(60);
    await controller?.idle();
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

  describe('a subscriber on a full page load (design D2)', () => {
    it('waits for the site\'s own check before picking, never prompts, never hides the song while waiting', async () => {
      fake = createFakeSite(document, { path: SONG, subscriberCheckMs: 100 }); // data-sponsor is only the hint until then
      await start({}, { settle: false });
      await sleep(60);
      expect(site.isSplitApplied(document)).toBe(false);
      expect(ownClicks).not.toContain('full-screen');
      expect(everHidden).toBe(false);
      await sleep(120);
      await controller?.idle();
      expect(site.isSplitApplied(document)).toBe(true);
      expect(fake.state.promptsShown).toBe(0);
    });

    it('applies after subscriberCheckMs when no confirmation comes (the check answered before the extension started)', async () => {
      fake = createFakeSite(document, { path: SONG }); // known at once: no later data-sponsor change
      await start({}, { settle: false });
      await sleep(150);
      expect(site.isSplitApplied(document)).toBe(false);
      await sleep(250);
      await controller?.idle();
      expect(site.isSplitApplied(document)).toBe(true);
      expect(fake.state.promptsShown).toBe(0);
    });

    it('keeps the no-jump path on in-site song changes once confirmed', async () => {
      fake = createFakeSite(document, { path: SONG, subscriberCheckMs: 30 });
      await start({}, { settle: false });
      await sleep(80);
      await controller?.idle();
      expect(site.isSplitApplied(document)).toBe(true);
      fake.goToSong('/djavan/samurai/');
      await Promise.resolve();
      expect(document.documentElement.hasAttribute('data-cbu-arriving')).toBe(true);
      await sleep(80);
      await controller?.idle();
      expect(site.isSplitApplied(document)).toBe(true);
    });
  });

  describe('when the site asks for an ad anyway (design D4)', () => {
    // The hint says subscriber, but the site never confirms it: after subscriberCheckMs the extension picks and the
    // site answers with its prompt.
    const gatedSite = () => createFakeSite(document, { path: SONG, subscriberCheckMs: 60_000, songKey: 'A' });

    it('stops after the prompt: one pick per page, the song shown, the menu closed, the prompt left alone', async () => {
      fake = gatedSite();
      await start({ [SHAPES_PREFIX + SONG]: { u: Date.now(), i: {}, k: { '': { guitar: { capo: '2' } } } } }, { settle: false });
      await sleep(450);
      await controller?.idle();
      expect(fake.state.promptsShown).toBe(1);
      expect(site.splitPrompt(document)).not.toBeNull(); // untouched
      expect(site.isMenuGone(document)).toBe(true);
      expect(document.documentElement.hasAttribute(PENDING_ATTR)).toBe(false);
      expect(new URLSearchParams(location.search).get('capo')).toBe('2'); // key settings still applied (D8)
      fake.closePrompt();
      fake.goToSong('/djavan/samurai/');
      await sleep(150);
      await controller?.idle();
      expect(fake.state.promptsShown).toBe(1); // no more picks on this document
      expect(site.isSplitApplied(document)).toBe(false);
    });

    it('applies again on the next song once the user watched the ad', async () => {
      fake = gatedSite();
      await start({}, { settle: false });
      await sleep(450);
      await controller?.idle();
      expect(fake.state.promptsShown).toBe(1);
      fake.watchAd();
      await sleep(60);
      fake.goToSong('/djavan/samurai/');
      await sleep(150);
      await controller?.idle();
      expect(site.isSplitApplied(document)).toBe(true);
      expect(fake.state.promptsShown).toBe(1);
    });
  });

  describe('the saved notice (design D5)', () => {
    it('remembers a pick the site holds back, without "Colunas salvas"', async () => {
      fake = createFakeSite(document, { path: SONG, subscriber: false });
      await start({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null } });
      fake.pickSplit('normal');
      await sleep(150);
      expect(site.splitPrompt(document)).not.toBeNull();
      expect(notify).not.toHaveBeenCalledWith('noticeSplitSaved');
      expect(notify).not.toHaveBeenCalled();
    });

    it('says "Colunas salvas" once the split shows, and keeps the other notices', async () => {
      fake = createFakeSite(document, { path: SONG, pass: true });
      await start({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null } });
      fake.pickSplit('normal');
      await sleep(150);
      expect(notify).toHaveBeenCalledWith('noticeSplitSaved');
      fake.pickSplit('none');
      await sleep(50);
      expect(notify).toHaveBeenCalledWith('noticeNoSplitSaved');
    });
  });

  describe('split status for the popup (design D6)', () => {
    it('is "held-back" while the site keeps the split from a free account', async () => {
      fake = createFakeSite(document, { path: SONG, subscriber: false });
      const c = await start();
      expect(c.splitStatus()).toBe('held-back');
    });

    it('is "held-back" after the site\'s prompt, "applied" with the pass, "idle" with nothing remembered', async () => {
      fake = createFakeSite(document, { path: SONG, subscriberCheckMs: 60_000 });
      const c = await start({}, { settle: false });
      await sleep(450);
      await c.idle();
      expect(c.splitStatus()).toBe('held-back');
      c.stop();
      fake = createFakeSite(document, { path: SONG, pass: true });
      const applied = await start();
      expect(applied.splitStatus()).toBe('applied');
      applied.stop();
      fake = createFakeSite(document, { path: SONG, subscriber: false });
      const idle = await start({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null } });
      expect(idle.splitStatus()).toBe('idle');
    });
  });
});
