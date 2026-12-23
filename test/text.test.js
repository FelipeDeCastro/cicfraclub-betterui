// The text size, remembered per song (panel-reading-comfort, design D2).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeNarrow } from './fake-narrow.js';
import { installFakeText } from './fake-text.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { createShapesStore, SHAPES_PREFIX } from '../extension/src/shapes-store.js';
import { startController } from '../extension/src/controller.js';
import * as site from '../extension/src/site.js';

const FAST = { pollMs: 2, menuTimeoutMs: 60, stepTimeoutMs: 60, retryDelayMs: 20, maxAttempts: 5, settleMs: 40, leaveTimeoutMs: 80, noticeBurstMs: 40 };
const A = '/jack-johnson/one-step-ahead/';
const B = '/djavan/samurai/';
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** @type {ReturnType<typeof startController> | undefined} */ let controller;
/** @type {boolean[]} */ let hidden = [];
const record = (/** @type {Event} */ e) => { if (!isUserEvent(e)) hidden.push(document.documentElement.getAttribute('data-cbu-applying') === 'text'); };
afterEach(async () => {
  controller?.stop();
  await controller?.idle();
  controller = undefined;
  document.removeEventListener('click', record, true);
});

/** @param {{ narrow?: boolean, panel?: boolean, percent?: number, own?: number, base?: number, enabled?: boolean }} [options] */
async function start({ narrow = false, panel = narrow, percent = 100, own, base, enabled = true } = {}) {
  const fake = narrow ? null : createFakeSite(document, { path: A });
  if (narrow) createFakeNarrow(document, { path: A });
  const text = installFakeText(document, { narrow, percent });
  const area = createFakeStorageArea({
    [STORAGE_KEY]: { schema: 1, enabled, split: null, height: null, width: null, textBase: base ?? null },
    ...(own ? { [SHAPES_PREFIX + A]: { u: Date.now(), i: {}, t: own } } : {}),
  });
  const prefs = await createPrefs(area, { writeDelayMs: 0 });
  const store = createShapesStore(area);
  const notify = vi.fn();
  hidden = [];
  document.addEventListener('click', record, true);
  controller = startController({ doc: document, prefs, shapes: store, isUserEvent, timing: FAST, notify, panel, sinceNavigation: () => 1e6 });
  await controller.idle();
  const go = async (/** @type {string} */ path) => { fake?.goToSong(path); text.render(); await sleep(60); await controller?.idle(); };
  return { fake, text, area, prefs, store, notify, go };
}

describe('site: "Texto"', () => {
  it('reads the size off the chords, and places sizes on the slider as seen live', () => {
    createFakeSite(document);
    const pre = /** @type {HTMLElement} */ (document.querySelector('pre[data-chord-content]'));
    for (const [size, percent] of /** @type {const} */ ([['1.4rem', 100], ['1.89rem', 135], ['1.092rem', 78], ['0.7rem', 50]])) {
      pre.style.fontSize = size;
      expect(site.textPercent(document)).toBe(percent);
    }
    pre.style.fontSize = '20px';
    expect(site.textPercent(document)).toBeNull();
    expect([50, 100, 200].map(site.textPosition)).toEqual([0, 35, 100]);
  });
});

describe.each([['desktop', false], ['narrow (side panel)', true]])('text size per song, %s layout', (_name, narrow) => {
  it.each([121, 135, 64, 200])('applies the remembered %i%%, out of sight, and closes the control', async (own) => {
    const { text, notify } = await start({ narrow, own, base: 100 });
    expect(Math.abs(text.percent() - own)).toBeLessThanOrEqual(1);
    expect(site.textSlider(document)).toBeNull();
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden.every(Boolean)).toBe(true);
    expect(document.documentElement.hasAttribute('data-cbu-applying')).toBe(false);
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
    expect(notify).not.toHaveBeenCalled();
  });

  it('brings a song without its own size back to the usual one', async () => {
    const { text } = await start({ narrow, percent: 150, base: 100 });
    expect(text.percent()).toBe(100);
  });

  it('touches nothing until the user has picked a size on some song', async () => {
    const { text } = await start({ narrow, percent: 121 });
    expect(text.percent()).toBe(121);
    expect(hidden).toEqual([]);
  });

  it('touches nothing while paused', async () => {
    const { text } = await start({ narrow, percent: 100, own: 150, base: 100, enabled: false });
    expect(text.percent()).toBe(100);
  });

  it('learns a pick for this song, once per burst, and leaves it alone', async () => {
    const { text, store, prefs, notify } = await start({ narrow });
    text.open();
    text.bigger();
    await sleep(10);
    text.bigger();
    await sleep(70);
    text.close();
    await controller?.idle();
    const now = text.percent();
    expect((await store.getSong(A))?.text).toBe(now);
    expect(now).toBeGreaterThan(121);
    expect(prefs.current.textBase).toBe(100);
    expect(notify.mock.calls).toEqual([['noticeTextSaved', `${now}%`]]);
  });

  it('learns a slow drag only when it ends', async () => {
    const { text, store, notify } = await start({ narrow });
    text.open();
    await text.drag([45, 60, 80], 60);
    expect(notify).not.toHaveBeenCalled();
    await sleep(70);
    expect((await store.getSong(A))?.text).toBe(text.percent());
    expect(notify).toHaveBeenCalledTimes(1);
  });
});

describe.each([['desktop', false], ['narrow (side panel)', true]])('text size keys, %s layout (D4)', (_name, narrow) => {
  it('presses the site\'s own button out of sight, and saves a burst once for this song', async () => {
    const { text, store, prefs, notify } = await start({ narrow, panel: true });
    expect(controller?.resizeText(1)).toBe(true);
    await sleep(15);
    controller?.resizeText(1);
    controller?.resizeText(1);
    await sleep(150);
    await controller?.idle();
    const now = text.percent();
    expect(now).toBeGreaterThan(150);
    expect((await store.getSong(A))?.text).toBe(now);
    expect(prefs.current.textBase).toBe(100);
    expect(notify.mock.calls).toEqual([['noticeTextSaved', `${now}%`]]);
    expect(site.textSlider(document)).toBeNull();
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden.every(Boolean)).toBe(true);
    expect(document.documentElement.hasAttribute('data-cbu-applying')).toBe(false);
  });

  it('brings a song back to the usual size', async () => {
    const { store, notify, text } = await start({ narrow, panel: true, own: 121, base: 100 });
    controller?.resizeText(-1);
    await sleep(120);
    expect(text.percent()).toBe(100);
    expect(await store.getSong(A)).toBeNull();
    expect(notify).toHaveBeenLastCalledWith('noticeTextReset', '100%');
  });

  it('stops at the largest size without saving or saying anything', async () => {
    const { notify } = await start({ narrow, panel: true, percent: 200 });
    controller?.resizeText(1);
    await sleep(150);
    expect(notify).not.toHaveBeenCalled();
  });

  it('leaves "Texto" open when the user has it open', async () => {
    const { text } = await start({ narrow, panel: true });
    text.open();
    controller?.resizeText(1);
    await sleep(120);
    expect(text.percent()).toBeGreaterThan(100);
    expect(site.textSlider(document)).not.toBeNull();
  });

  it('does nothing while paused', async () => {
    const { text } = await start({ narrow, panel: true, enabled: false });
    expect(controller?.resizeText(1)).toBe(false);
    expect(text.percent()).toBe(100);
  });
});

it('a size set with the keys stays with its song when the next one opens at once', async () => {
  const { text, go, store } = await start({ panel: true });
  controller?.resizeText(1);
  await sleep(20);
  const big = text.percent();
  expect(big).toBeGreaterThan(100);
  await go(B);
  expect(text.percent()).toBe(100);
  expect((await store.getSong(A))?.text).toBe(big);
  expect(await store.getSong(B)).toBeNull();
});

describe('in a Cifra Club tab (D4)', () => {
  it.each([['wide', false], ['narrow', true]])('the keys work and the size is remembered, %s window', async (_name, narrow) => {
    const { text, store, notify } = await start({ narrow, panel: false });
    expect(controller?.resizeText(1)).toBe(true);
    await sleep(120);
    expect(text.percent()).toBe(121);
    expect((await store.getSong(A))?.text).toBe(121);
    expect(notify).toHaveBeenCalledWith('noticeTextSaved', '121%');
  });

  it('applies the remembered size in a narrow window too, and learns a pick there', async () => {
    const { text, store } = await start({ narrow: true, panel: false, own: 121, base: 100 });
    expect(text.percent()).toBe(121);
    text.open();
    text.reset();
    await sleep(70);
    expect(await store.getSong(A)).toBeNull();
  });

  it('leaves the key alone on a page without a song', async () => {
    await start({ panel: false });
    document.body.replaceChildren();
    expect(controller?.resizeText(1)).toBe(false);
  });
});

describe('text size across songs', () => {
  it('stays with its song: the next one keeps the usual size, and coming back brings it again', async () => {
    const { text, go, prefs } = await start({ percent: 121 }); // the user's usual size on the site
    text.open();
    text.bigger();
    await sleep(70);
    text.close();
    const big = text.percent();
    expect(prefs.current.textBase).toBe(121);
    await go(B);
    expect(text.percent()).toBe(121);
    await go(A);
    expect(text.percent()).toBe(big);
  });

  it('forgets the song\'s size when it is set back to the usual one', async () => {
    const { text, store, notify } = await start({ narrow: true, own: 135, base: 100 });
    text.open();
    text.reset();
    await sleep(70);
    expect(await store.getSong(A)).toBeNull();
    expect(notify).toHaveBeenLastCalledWith('noticeTextReset', '100%');
  });

  it('"Esquecer" in the popup keeps the usual size, so one song\'s size never spreads', async () => {
    const { prefs } = await start({ own: 135, base: 100 });
    await prefs.forget();
    expect(prefs.current).toMatchObject({ split: null, textBase: 100 });
  });

  it('leaves the page alone when "Texto" is gone from the site', async () => {
    createFakeSite(document, { path: A });
    const pre = /** @type {HTMLElement} */ (document.querySelector('pre[data-chord-content]'));
    const area = createFakeStorageArea({ [STORAGE_KEY]: { enabled: true }, [SHAPES_PREFIX + A]: { u: 1, i: {}, t: 150 } });
    controller = startController({ doc: document, prefs: await createPrefs(area), shapes: createShapesStore(area), isUserEvent, timing: { ...FAST, menuTimeoutMs: 10 }, sinceNavigation: () => 1e6 });
    await sleep(300);
    expect(pre.style.fontSize).toBe('1.4rem');
    expect(document.documentElement.hasAttribute('data-cbu-pending')).toBe(false);
  });
});

describe('store: text size', () => {
  it('sits next to the song\'s other settings, and ignores malformed ones', async () => {
    const area = createFakeStorageArea({ [`${SHAPES_PREFIX}/x/y/`]: { u: 1, i: {}, t: 'big' } });
    const store = createShapesStore(area);
    expect(await store.getSong('/x/y/')).toBeNull();
    await store.setText(A, 135);
    await store.setKeySetting(A, '', 'guitar', 'capo', '2');
    await store.setShape(A, 'guitar', 'Bm', 'X 2 4 2 3 2');
    expect((await store.getSong(A))?.text).toBe(135);
    await store.setText(A, null);
    expect(await store.getSong(A)).toEqual({ shapes: { guitar: { Bm: 'X 2 4 2 3 2' } }, keys: { '': { guitar: { capo: '2' } } }, text: null });
  });
});
