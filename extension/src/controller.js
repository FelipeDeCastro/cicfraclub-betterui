// @ts-check
// Watches for song pages and re-applies the remembered split; learns the user's picks (design D4, D5).
import { applySplit, APPLY_TIMING } from './apply.js';
import { startLearning } from './learn.js';
import { isSongPage, isSplitApplied } from './site.js';

/** @typedef {import('./apply.js').ApplyTiming & { retryDelayMs: number, maxAttempts: number }} Timing */

/** @type {Timing} */
export const TIMING = { ...APPLY_TIMING, retryDelayMs: 400, maxAttempts: 5 };

/**
 * @param {{
 *   doc: Document,
 *   prefs: import('./prefs.js').PrefsStore,
 *   isUserEvent?: (event: Event) => boolean,
 *   timing?: Timing,
 * }} options
 */
export function startController({ doc, prefs, isUserEvent, timing = TIMING }) {
  const stopLearning = startLearning({ doc, prefs, isUserEvent });
  /** attempts per song, keyed by path */
  const attempts = new Map();
  let running = /** @type {Promise<void> | null} */ (null);
  let scheduled = false;
  let stopped = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let retry;

  const songKey = () => doc.defaultView?.location.pathname ?? '';

  const wanted = () => {
    const p = prefs.current;
    return p.enabled && p.split != null && p.split !== 'none' && isSongPage(doc) && !isSplitApplied(doc);
  };

  async function check() {
    scheduled = false;
    if (stopped || running || !wanted()) return;
    const key = songKey();
    const tries = attempts.get(key) ?? 0;
    if (tries >= timing.maxAttempts) return;
    attempts.set(key, tries + 1);
    running = (async () => {
      let result;
      try {
        result = await applySplit(doc, prefs.current, timing);
      } catch {
        result = 'failed'; // never break the page
      }
      if (result === 'applied') attempts.delete(key);
      else if (!stopped) {
        clearTimeout(retry);
        retry = setTimeout(schedule, timing.retryDelayMs);
      }
    })();
    await running;
    running = null;
    if (wanted()) schedule();
  }

  function schedule() {
    if (scheduled || stopped) return;
    scheduled = true;
    queueMicrotask(check);
  }

  const observer = new MutationObserver(schedule);
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-fullscreen'] });
  const stopPrefs = prefs.onChange(schedule);
  schedule();

  return {
    stop() {
      stopped = true;
      clearTimeout(retry);
      observer.disconnect();
      stopPrefs();
      stopLearning();
    },
    /** Resolves when no apply is running or queued (for tests). */
    async idle() {
      await Promise.resolve();
      while (running || scheduled) {
        await (running ?? Promise.resolve());
        await new Promise((r) => setTimeout(r, 0));
      }
    },
  };
}
