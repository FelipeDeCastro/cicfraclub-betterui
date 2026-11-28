// @ts-check
// Applies the remembered split through the site's own menu, hidden while it works (design D1, D3, D5, D6).
import { checkedSplit, isMenuOpen, isSplitApplied, splitButton, splitRadio, stepper } from './site.js';

export const APPLYING_ATTR = 'data-cbu-applying';

/** @typedef {{ pollMs: number, menuTimeoutMs: number, stepTimeoutMs: number }} ApplyTiming */
/** @typedef {'applied' | 'not-ready' | 'failed'} ApplyResult */

/** @type {ApplyTiming} */
export const APPLY_TIMING = { pollMs: 25, menuTimeoutMs: 1000, stepTimeoutMs: 500 };
const MAX_PRESSES = 10;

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
 * only on the user's own gesture), sets height and width, and closes the menu.
 * @param {Document} doc
 * @param {import('./prefs.js').Prefs} prefs with a split other than "none"
 * @param {ApplyTiming} [timing]
 * @returns {Promise<ApplyResult>}
 */
export async function applySplit(doc, prefs, timing = APPLY_TIMING) {
  const { pollMs, menuTimeoutMs, stepTimeoutMs } = timing;
  const root = doc.documentElement;
  const scroller = doc.scrollingElement ?? root;
  const scrollTop = scroller.scrollTop;
  const scrollLeft = scroller.scrollLeft;
  const focused = /** @type {HTMLElement | null} */ (doc.activeElement);

  const openMenu = async () => {
    if (isMenuOpen(doc)) return true;
    const button = splitButton(doc);
    if (!button) return false;
    button.click();
    return until(() => isMenuOpen(doc), menuTimeoutMs, pollMs);
  };

  root.setAttribute(APPLYING_ATTR, '');
  try {
    if (!(await openMenu())) return 'not-ready';
    if (checkedSplit(doc) !== 'normal') {
      const radio = splitRadio(doc, 'normal');
      if (!radio) return 'failed';
      radio.click(); // checks it and fires input + change, like the user's click
      if (!(await until(() => isSplitApplied(doc), menuTimeoutMs, pollMs))) return 'failed';
      // The site closes the menu ~350 ms after a pick, even if reopened meanwhile: wait for it.
      await until(() => !isMenuOpen(doc), menuTimeoutMs, pollMs);
    }
    if (prefs.height != null || prefs.width != null) {
      if (!(await openMenu())) return 'failed';
      for (const key of /** @type {const} */ (['height', 'width'])) {
        const target = prefs[key];
        if (target != null) await stepTo(doc, key, target, stepTimeoutMs, pollMs);
      }
    }
    return 'applied';
  } finally {
    if (isMenuOpen(doc)) {
      splitButton(doc)?.click();
      await until(() => !isMenuOpen(doc), menuTimeoutMs, pollMs);
    }
    scroller.scrollTop = scrollTop;
    scroller.scrollLeft = scrollLeft;
    if (focused && focused !== doc.activeElement && typeof focused.focus === 'function') focused.focus({ preventScroll: true });
    root.removeAttribute(APPLYING_ATTR);
  }
}

/**
 * Presses a stepper towards the target, one press at a time, reading the value after each press.
 * Stops at the target, at the stepper's limit, or before passing the target.
 * @param {Document} doc @param {import('./site.js').StepperKey} key @param {number} target
 * @param {number} timeoutMs @param {number} pollMs
 */
async function stepTo(doc, key, target, timeoutMs, pollMs) {
  const start = stepper(doc, key)?.value;
  if (start == null || start === target) return;
  const up = target > start;
  for (let i = 0; i < MAX_PRESSES; i++) {
    const s = stepper(doc, key);
    if (!s || s.value == null || s.value === target || (up ? s.value > target : s.value < target)) return;
    const button = up ? s.increase : s.decrease;
    if (button.disabled) return;
    const before = s.value;
    button.click();
    if (!(await until(() => stepper(doc, key)?.value !== before, timeoutMs, pollMs))) return;
    const after = stepper(doc, key)?.value;
    if (after != null && (up ? after > target : after < target)) {
      // Passed the target (it isn't on the site's steps): step back to the nearest value below it.
      (up ? stepper(doc, key)?.decrease : stepper(doc, key)?.increase)?.click();
      await until(() => stepper(doc, key)?.value !== after, timeoutMs, pollMs);
      return;
    }
  }
}
