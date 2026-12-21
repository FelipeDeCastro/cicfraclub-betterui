// @ts-check
// "," for the previous song and "." for the next (spotify-song-lists D11): single keys, free on Spotify and Cifra Club
// (checked live on 2026-12-20). A key with a modifier is the site's (Spotify's Shift + "." is its playback speed),
// and so is one typed in a field, a repeat, or one the site already handled.

/** @param {EventTarget | null} target */
function typing(target) {
  const el = /** @type {HTMLElement | null} */ (target instanceof Element ? target : null);
  if (!el) return false;
  return el.matches('input, textarea, select') || el.isContentEditable || !!el.closest('[contenteditable=""], [contenteditable="true"]');
}

/** The step a key press asks for, or null. @param {KeyboardEvent} e @returns {1 | -1 | null} */
export function stepKey(e) {
  if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.isComposing || e.defaultPrevented) return null;
  if (typing(e.target)) return null;
  if (e.key === '.') return 1;
  if (e.key === ',') return -1;
  return null;
}

/**
 * Calls onStep for "," and "."; when it returns true (it stepped), the key is taken.
 * @param {EventTarget} target @param {(dir: 1 | -1) => boolean | void} onStep @returns {() => void} stops
 */
export function listenStepKeys(target, onStep) {
  /** @param {Event} e */
  const onKey = (e) => {
    const dir = stepKey(/** @type {KeyboardEvent} */ (e));
    if (dir !== null && onStep(dir)) e.preventDefault();
  };
  target.addEventListener('keydown', onKey);
  return () => target.removeEventListener('keydown', onKey);
}
