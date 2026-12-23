// @ts-check
// Applies the remembered split through the site's own menu, out of sight (design D1, D3, D5, D6).
import { checkedSplit, clickElsewhere, isMenuGone, isMenuOpen, isSplitApplied, splitButton, splitPrompt, splitRadio, stepper } from './site.js';

/** On <html> while the extension works the site's menu: the menu is hidden. */
export const APPLYING_ATTR = 'data-cbu-applying';

/**
 * @typedef {{ pollMs: number, menuTimeoutMs: number, stepTimeoutMs: number, openRetryMs?: number }} ApplyTiming
 * openRetryMs: how long a click on "Dividir em colunas" may go unanswered before it is clicked again.
 */
/** @typedef {'applied' | 'not-ready' | 'failed' | 'gated'} ApplyResult 'gated': the site answered with its ad or sign-in prompt */

/** @type {ApplyTiming} */
export const APPLY_TIMING = { pollMs: 16, menuTimeoutMs: 1000, stepTimeoutMs: 500, openRetryMs: 250 };
const MAX_PRESSES = 10;
const MAX_REOPENS = 2;

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @param {() => boolean} pred @param {number} timeoutMs @param {number} pollMs */
async function until(pred, timeoutMs, pollMs) {
  const end = Date.now() + timeoutMs;
  while (!pred()) {
    if (Date.now() >= end) return false;
    await sleep(pollMs);
  }
  return true;
}

/**
 * Opens the menu, picks "Dividir na tela normal" (a remembered full-screen split too: Chrome allows full screen
 * only on the user's own gesture), sets height and width while the menu is still open, calls `onReady`, and
 * closes the menu. The menu's button is never clicked while the menu fades out: that would reopen it.
 * @param {Document} doc
 * @param {import('./prefs.js').Prefs} prefs with a split other than "none"
 * @param {ApplyTiming} [timing]
 * @param {{ onReady?: () => void, keepScroll?: boolean }} [hooks] onReady: called as soon as the song shows the remembered
 *   split; keepScroll: put the page back where it was scrolled (default), or leave it where the site brings the columns
 * @returns {Promise<ApplyResult>}
 */
export async function applySplit(doc, prefs, timing = APPLY_TIMING, { onReady, keepScroll = true } = {}) {
  const { pollMs, menuTimeoutMs, stepTimeoutMs, openRetryMs = 250 } = timing;
  const root = doc.documentElement;
  const scroller = doc.scrollingElement ?? root;
  const scrollTop = scroller.scrollTop;
  const scrollLeft = scroller.scrollLeft;
  const focused = /** @type {HTMLElement | null} */ (doc.activeElement);

  const openMenu = async () => {
    if (isMenuOpen(doc)) return true;
    // Fading out: wait until it's gone; a click now would toggle it back open.
    if (!(await until(() => isMenuGone(doc), menuTimeoutMs, pollMs))) return false;
    // Right after a song change the site may still be mounting the page and lose the click: click again
    // soon rather than waiting the whole time, but only while no menu at all is on the page (never toggle one).
    const deadline = Date.now() + menuTimeoutMs;
    while (Date.now() < deadline) {
      const button = splitButton(doc);
      if (!button) return false;
      button.click();
      const wait = Math.min(openRetryMs, Math.max(0, deadline - Date.now()));
      if (await until(() => isMenuOpen(doc), wait, pollMs)) return true;
      if (!isMenuGone(doc)) return until(() => isMenuOpen(doc), Math.max(0, deadline - Date.now()), pollMs);
    }
    return false;
  };

  const closeMenu = async () => {
    const deadline = Date.now() + menuTimeoutMs;
    while (!isMenuGone(doc) && Date.now() < deadline) {
      if (isMenuOpen(doc)) {
        // Click outside rather than toggling #full-screen: clicking outside never reopens a closing menu,
        // and retrying recovers if a click is lost during the site's split transition.
        clickElsewhere(doc);
        const wait = Math.min(openRetryMs, Math.max(0, deadline - Date.now()));
        await until(() => !isMenuOpen(doc), wait, pollMs);
      } else {
        // Fading out: wait until it's gone, or stop waiting early if the site flips it back open.
        await until(() => isMenuGone(doc) || isMenuOpen(doc), Math.max(0, deadline - Date.now()), pollMs);
      }
    }
  };

  root.setAttribute(APPLYING_ATTR, '');
  try {
    if (!(await openMenu())) return 'not-ready';
    if (checkedSplit(doc) !== 'normal') {
      const radio = splitRadio(doc, 'normal');
      if (!radio) return 'failed';
      radio.click(); // checks it and fires input + change, like the user's click
      // The site may answer with its ad or sign-in prompt instead (respect-split-ad-gate, design D4): leave it alone.
      if (!(await until(() => isSplitApplied(doc) || !!splitPrompt(doc), menuTimeoutMs, pollMs))) return 'failed';
      if (!isSplitApplied(doc)) return 'gated';
    }
    // The site starts closing the menu ~160 ms after the pick; step now, reopening only if it closed.
    let reopens = 0;
    const reopen = async () => reopens++ < MAX_REOPENS && openMenu();
    for (const key of /** @type {const} */ (['height', 'width'])) {
      const target = prefs[key];
      if (target != null) await stepTo(doc, key, target, reopen, stepTimeoutMs, pollMs);
    }
    onReady?.();
    return 'applied';
  } finally {
    await closeMenu();
    if (keepScroll || !isSplitApplied(doc)) {
      scroller.scrollTop = scrollTop;
      scroller.scrollLeft = scrollLeft;
    }
    if (focused && focused !== doc.activeElement && typeof focused.focus === 'function') focused.focus({ preventScroll: true });
    root.removeAttribute(APPLYING_ATTR);
  }
}

/**
 * Presses a stepper towards the target, one press at a time, reading the value after each press.
 * Stops at the target, at the stepper's limit, or before passing the target.
 * @param {Document} doc @param {import('./site.js').StepperKey} key @param {number} target
 * @param {() => Promise<boolean>} reopen reopens the menu if the site closed it
 * @param {number} timeoutMs @param {number} pollMs
 */
async function stepTo(doc, key, target, reopen, timeoutMs, pollMs) {
  const current = async () => {
    if (isMenuOpen(doc)) return stepper(doc, key);
    return (await reopen()) ? stepper(doc, key) : null;
  };
  let s = await current();
  if (!s || s.value == null || s.value === target) return;
  const up = target > s.value;
  for (let i = 0; i < MAX_PRESSES; i++) {
    if (!s || s.value == null || s.value === target || (up ? s.value > target : s.value < target)) return;
    const button = up ? s.increase : s.decrease;
    if (button.disabled) return;
    /** @type {number} */
    const before = s.value;
    button.click();
    await until(() => stepper(doc, key)?.value !== before, timeoutMs, pollMs);
    s = await current();
    if (s?.value === before) return; // no change: the site's limit
    if (s?.value != null && (up ? s.value > target : s.value < target)) {
      // Passed the target (it isn't on the site's steps): step back to the nearest value below it.
      const passed = s.value;
      (up ? s.decrease : s.increase).click();
      await until(() => stepper(doc, key)?.value !== passed, timeoutMs, pollMs);
      return;
    }
  }
}
