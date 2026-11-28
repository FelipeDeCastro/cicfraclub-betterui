// @ts-check
// Watches for song pages and re-applies the remembered split; learns the user's picks (design D4, D5, D15).
import { applySplit, APPLY_TIMING } from './apply.js';
import { startLearning } from './learn.js';
import { isSongPage, isSplitApplied } from './site.js';

/** On <html> while a song waits for its split: the song's chords are hidden, then fade in (content.css). */
export const PENDING_ATTR = 'data-cbu-pending';

/** @typedef {import('./apply.js').ApplyTiming & { retryDelayMs: number, maxAttempts: number }} Timing */

/** @type {Timing} */
export const TIMING = { ...APPLY_TIMING, retryDelayMs: 300, maxAttempts: 5 };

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
  const root = doc.documentElement;
  /** attempts per song, keyed by path */
  const attempts = new Map();
  let running = /** @type {Promise<void> | null} */ (null);
  let scheduled = false;
  let stopped = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let retry;

  const songKey = () => doc.defaultView?.location.pathname ?? '';
  const exhausted = () => (attempts.get(songKey()) ?? 0) >= timing.maxAttempts;
  const hide = () => root.setAttribute(PENDING_ATTR, '');
  const reveal = () => root.removeAttribute(PENDING_ATTR);

  const wanted = () => {
    const p = prefs.current;
    return p.enabled && p.split != null && p.split !== 'none' && isSongPage(doc) && !isSplitApplied(doc);
  };

  async function check() {
    scheduled = false;
    if (stopped || running) return;
    if (!wanted() || exhausted()) { reveal(); return; }
    const key = songKey();
    attempts.set(key, (attempts.get(key) ?? 0) + 1);
    hide();
    running = (async () => {
      let result;
      try {
        result = await applySplit(doc, prefs.current, timing, { onReady: reveal });
      } catch {
        result = 'failed'; // never break the page
      }
      if (result === 'applied') attempts.delete(key);
      else if (exhausted()) reveal(); // give up on this song: show it as the site renders it
      else if (!stopped) {
        clearTimeout(retry);
        retry = setTimeout(schedule, timing.retryDelayMs);
      }
    })();
    await running;
    running = null;
    if (wanted()) schedule();
    else if (!retry || exhausted()) reveal();
  }

  function schedule() {
    if (scheduled || stopped) return;
    scheduled = true;
    queueMicrotask(check);
  }

  // Mutation callbacks run before the browser paints: hide a new song now, so it is never drawn in one column.
  const observer = new MutationObserver(() => {
    if (!running && wanted() && !exhausted()) hide();
    schedule();
  });
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-fullscreen'] });
  const stopPrefs = prefs.onChange(schedule);
  if (wanted()) hide();
  schedule();

  return {
    stop() {
      stopped = true;
      clearTimeout(retry);
      observer.disconnect();
      stopPrefs();
      stopLearning();
      reveal();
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
