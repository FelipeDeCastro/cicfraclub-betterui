// Scrolling a song's chords into view (panel-reading-comfort, design D3). jsdom has no layout: rects are given.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent, USER } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { startController } from '../extension/src/controller.js';
import { alignChords, holdPlace } from '../extension/src/place.js';

const FAST = { pollMs: 2, menuTimeoutMs: 60, stepTimeoutMs: 60, retryDelayMs: 20, maxAttempts: 5, settleMs: 40, leaveTimeoutMs: 80, noticeBurstMs: 40 };
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const rect = (/** @type {number} */ top, /** @type {number} */ height) => () => /** @type {DOMRect} */ ({ top, height, bottom: top + height, left: 0, right: 500, width: 500, x: 0, y: top, toJSON() {} });
/** @param {string} sel @param {number} top @param {number} height */
const at = (sel, top, height) => { /** @type {Element} */ (document.querySelector(sel)).getBoundingClientRect = rect(top, height); };

/** @type {ReturnType<typeof startController> | undefined} */ let controller;
afterEach(() => { controller?.stop(); controller = undefined; vi.restoreAllMocks(); });

describe('alignChords: one column', () => {
  /** @param {number} preTop @param {number} preHeight */
  function layout(preTop, preHeight) {
    document.body.innerHTML = `<div data-chords-list style="position: sticky; top: 0px"></div><button data-anchor="--chord-tone">A</button>
      <pre data-chord-content></pre><nav data-chord-tools data-floating></nav>`;
    at('[data-chords-list]', 200, 150);
    at('[data-anchor]', preTop - 60, 20);
    at('pre', preTop, preHeight);
    at('nav', 700, 60);
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    alignChords(document);
    return /** @type {any} */ (scrollBy.mock.calls[0]?.[0])?.top;
  }
  it('starts long chords right under the pinned diagrams, from the key line', () => {
    expect(layout(500, 2000)).toBe(440 - (150 + 16));
  });
  it('centres chords that fit, between the diagrams and the floating bar', () => {
    // free space 166..684; the block (key line to last chord) is 260 high
    expect(layout(500, 200)).toBe(440 - 166 - (518 - 260) / 2);
  });
  it('stays put when they are all in view already', () => {
    expect(layout(300, 300)).toBeUndefined();
  });
});

it('keeps the line in the middle of the window there when the chords change size (D4)', () => {
  document.body.innerHTML = '<pre data-chord-content></pre>';
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
  const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  at('pre', -600, 2000); // the middle of the window is half way down
  const putBack = holdPlace(document);
  at('pre', -600, 2400);
  putBack();
  expect(scrollBy).toHaveBeenCalledWith({ top: 200, behavior: 'auto' });
  scrollBy.mockClear();
  at('pre', 500, 2000); // not reading them yet: stays put
  holdPlace(document)();
  expect(scrollBy).not.toHaveBeenCalled();
});

describe('when a song opens', () => {
  /** @param {{ panel: boolean, split?: string | null, before?: () => void }} options */
  async function open({ panel, split = null, before = () => {} }) {
    createFakeSite(document);
    const resizes = vi.fn();
    window.addEventListener('resize', resizes);
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    at('pre[data-chord-content]', 900, 2000);
    const prefs = await createPrefs(createFakeStorageArea({ [STORAGE_KEY]: { enabled: true, split } }));
    controller = startController({ doc: document, prefs, isUserEvent, timing: FAST, panel, sinceNavigation: () => 1e6 });
    before();
    await controller.idle();
    await sleep(200);
    window.removeEventListener('resize', resizes);
    return { resizes: resizes.mock.calls.length, scrolls: scrollBy.mock.calls.length };
  }
  const userWheel = () => {
    const event = new Event('wheel', { bubbles: true });
    /** @type {any} */ (event)[USER] = true;
    document.body.dispatchEvent(event);
  };

  it('in columns, asks the site to bring them into view, in a tab and in the panel', async () => {
    expect((await open({ panel: false, split: 'normal' })).resizes).toBeGreaterThan(0);
    controller?.stop();
    expect((await open({ panel: true, split: 'normal' })).resizes).toBeGreaterThan(0);
  });
  it('in one column, scrolls in the panel only', async () => {
    expect(await open({ panel: true })).toMatchObject({ resizes: 0, scrolls: 2 });
    controller?.stop();
    vi.restoreAllMocks();
    expect(await open({ panel: false })).toEqual({ resizes: 0, scrolls: 0 });
  });
  it('leaves the page where the user has already scrolled it', async () => {
    expect(await open({ panel: true, split: 'normal', before: userWheel })).toEqual({ resizes: 0, scrolls: 0 });
  });
});
