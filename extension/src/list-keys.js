// @ts-check
// On a Cifra Club song opened from one of its own lists (?songbookId=), "," and "." press the site's own previous and
// next (spotify-song-lists D11), in either layout. Not while the extension is paused; a disabled button is left alone.
import { listenStepKeys } from './step-keys.js';

/**
 * @param {{ doc: Document, prefs: { current: { enabled: boolean } } }} options
 * @returns {() => void} stops
 */
export function startListKeys({ doc, prefs }) {
  return listenStepKeys(/** @type {Window} */ (doc.defaultView), (dir) => {
    if (!prefs.current.enabled) return false;
    const button = /** @type {HTMLButtonElement | null} */ (doc.querySelector(`nav[data-list-mode] button[aria-labelledby="${dir === 1 ? 'nextSong' : 'prevSong'}"]`));
    if (!button || button.disabled) return false;
    button.click();
    return true;
  });
}
