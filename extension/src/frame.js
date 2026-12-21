// @ts-check
// Which frame the Cifra Club scripts run in (spotify-song-lists D6). frame-mark.js marks <html> at document start:
// "panel" in the side panel's frame (framed directly by this extension), "other" in any other frame.

/** Must match frame-mark.js and panel-cookies.js. */
export const FRAME_ATTR = 'data-cbu-frame';

/**
 * "top": a page in a tab, as always. "panel": the side panel's frame. "other": any other frame, where the extension
 * does nothing (an unmarked frame counts as one).
 * @param {Window} win @returns {'top' | 'panel' | 'other'}
 */
export function frameRole(win) {
  let top = false;
  try { top = win.top === win; } catch { /* a cross-origin parent: framed */ }
  if (top) return 'top';
  return win.document.documentElement.getAttribute(FRAME_ATTR) === 'panel' ? 'panel' : 'other';
}
