// @ts-check
// Watches for song pages and re-applies the remembered split; learns the user's picks (design D4, D5, D15, D16).
import { applySplit, APPLY_TIMING } from './apply.js';
import { startLearning } from './learn.js';
import { isSongPage, isSplitApplied, leadsToAnotherPage } from './site.js';

/** On <html> while a song waits for its split: the song's chords are hidden, then fade in (content.css). */
export const PENDING_ATTR = 'data-cbu-pending';
/** On <html> after the user heads to another page: the current song card fades out (content.css). */
export const LEAVING_ATTR = 'data-cbu-leaving';
/** On <html> from a new song's first frame until it is revealed: the whole song card stays hidden (content.css). */
export const ARRIVING_ATTR = 'data-cbu-arriving';

/**
 * @typedef {import('./apply.js').ApplyTiming & {
 *   retryDelayMs: number, maxAttempts: number,
 *   settleMs: number, leaveTimeoutMs: number,
 * }} Timing
 * settleMs: how long a new song waits for the site to reset the split before it is shown as is.
 * leaveTimeoutMs: how long the current song stays faded out if no navigation follows the click.
 */

/** @type {Timing} */
export const TIMING = { ...APPLY_TIMING, retryDelayMs: 300, maxAttempts: 5, settleMs: 250, leaveTimeoutMs: 1500 };

/** @param {Event} event */
const isTrusted = (event) => event.isTrusted;

/**
 * @param {{
 *   doc: Document,
 *   prefs: import('./prefs.js').PrefsStore,
 *   isUserEvent?: (event: Event) => boolean,
 *   timing?: Timing,
 *   isAlive?: () => boolean,
 * }} options
 * isAlive: false once the extension was reloaded, updated or removed under this tab; the controller then stops.
 */
export function startController({ doc, prefs, isUserEvent = isTrusted, timing = TIMING, isAlive = () => true }) {
  const stopLearning = startLearning({ doc, prefs, isUserEvent });
  const root = doc.documentElement;
  const location = /** @type {Location} */ (doc.defaultView?.location);
  /** attempts per song, keyed by path */
  const attempts = new Map();
  let running = /** @type {Promise<void> | null} */ (null);
  let scheduled = false;
  let stopped = false;
  let lastPath = location.pathname;
  let settleUntil = 0;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let retry;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let settleTimer;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let leaveTimer;

  const songKey = () => location.pathname;
  const exhausted = () => (attempts.get(songKey()) ?? 0) >= timing.maxAttempts;
  const hide = () => root.setAttribute(PENDING_ATTR, '');
  const reveal = () => {
    settleUntil = 0;
    root.removeAttribute(PENDING_ATTR);
    root.removeAttribute(ARRIVING_ATTR);
  };
  const stopLeaving = () => { clearTimeout(leaveTimer); root.removeAttribute(LEAVING_ATTR); };

  /** A split other than "none" is remembered and the extension is on. */
  const active = () => {
    const p = prefs.current;
    return p.enabled && p.split != null && p.split !== 'none';
  };
  const wanted = () => active() && isSongPage(doc) && !isSplitApplied(doc);

  async function check() {
    scheduled = false;
    if (stopped || running) return;
    if (!isAlive()) { stop(); return; }
    if (!wanted() || exhausted()) {
      // A new song may still show the old split for a moment before the site resets it: wait for that.
      if (Date.now() < settleUntil && !exhausted()) return;
      reveal();
      return;
    }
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
    schedule();
  }

  function schedule() {
    if (scheduled || stopped) return;
    scheduled = true;
    queueMicrotask(check);
  }

  /** The site moved to another page: hide the new song from its first frame if a split is to be applied. */
  function onNewPage() {
    if (active() && isSongPage(doc)) {
      root.setAttribute(ARRIVING_ATTR, '');
      hide();
      settleUntil = Date.now() + timing.settleMs;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(schedule, timing.settleMs);
    }
    stopLeaving(); // after hide(): both run before the next paint, so nothing shows in between
  }

  // Mutation callbacks run before the browser paints: hide a new song now, so it is never drawn in one column.
  const observer = new MutationObserver(() => {
    if (!isAlive()) { stop(); return; }
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      onNewPage();
    }
    if (!running && wanted() && !exhausted()) hide();
    schedule();
  });
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-fullscreen'] });

  // Heading to another song: fade the current one out while the site loads the next (design D16).
  /** @param {MouseEvent} event */
  const onClick = (event) => {
    if (!isAlive()) { stop(); return; }
    if (!isUserEvent(event) || !active() || !isSongPage(doc) || !leadsToAnotherPage(event, location)) return;
    root.setAttribute(LEAVING_ATTR, '');
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(stopLeaving, timing.leaveTimeoutMs);
  };
  doc.addEventListener('click', onClick, true);

  const stopPrefs = prefs.onChange(schedule);
  if (wanted()) hide();
  schedule();

  /** Stops everything and leaves the page as the site renders it. */
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(retry);
    clearTimeout(settleTimer);
    observer.disconnect();
    doc.removeEventListener('click', onClick, true);
    stopPrefs();
    stopLearning();
    stopLeaving();
    reveal();
  }

  return {
    stop,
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
