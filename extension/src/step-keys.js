// @ts-check
// "," for the previous song and "." for the next (spotify-song-lists D11): single keys, free on Spotify and Cifra Club
// (checked live on 2026-12-20). A key with a modifier is the site's (Spotify's Shift + "." is its playback speed),
// and so is one typed in a field, a repeat, or one the site already handled.
// "+" (or "=", the same key without Shift) and "-" for the text size in the side panel (panel-reading-comfort D4), also free
// on both sites (checked on 2026-12-23). With Cmd or Ctrl they stay Chrome's zoom.

/** @param {EventTarget | null} target */
function typing(target) {
  const el = /** @type {HTMLElement | null} */ (target instanceof Element ? target : null);
  if (!el) return false;
  return el.matches('input, textarea, select') || el.isContentEditable || !!el.closest('[contenteditable=""], [contenteditable="true"]');
}

/** Whether the key is the site's, or the user is typing. Shift is up to the caller. @param {KeyboardEvent} e */
const notOurs = (e) => e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.isComposing || e.defaultPrevented || typing(e.target);

/** The step a key press asks for, or null. @param {KeyboardEvent} e @returns {1 | -1 | null} */
export function stepKey(e) {
  if (e.shiftKey || notOurs(e)) return null;
  if (e.key === '.') return 1;
  if (e.key === ',') return -1;
  return null;
}

/** Bigger (1) or smaller (-1) text, or null. "+" is Shift + "=" on most keyboards. @param {KeyboardEvent} e @returns {1 | -1 | null} */
export function textKey(e) {
  if (notOurs(e)) return null;
  if (e.key === '+' || (e.key === '=' && !e.shiftKey)) return 1;
  if (e.key === '-' && !e.shiftKey) return -1;
  return null;
}

/**
 * Calls onKey with the direction a key asks for; when it returns true (it acted), the key is taken.
 * @param {(e: KeyboardEvent) => 1 | -1 | null} read
 * @returns {(target: EventTarget, onKey: (dir: 1 | -1) => boolean | void) => () => void} the last one stops
 */
const listener = (read) => (target, onKey) => {
  /** @param {Event} e */
  const onPress = (e) => {
    const dir = read(/** @type {KeyboardEvent} */ (e));
    if (dir !== null && onKey(dir)) e.preventDefault();
  };
  target.addEventListener('keydown', onPress);
  return () => target.removeEventListener('keydown', onPress);
};

/** "," and ".". */
export const listenStepKeys = listener(stepKey);
/** "-" and "+". */
export const listenTextKeys = listener(textKey);
