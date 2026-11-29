// @ts-check
// Key, capo and tuning: learned from the user's own clicks in the sidebar, re-applied through the same controls
// on every visit to that version of the song (remember-song-key, design D3, D4, D6).
import { songKeyOf } from './shapes-store.js';
import { instrument, keyControlOf, keyRowValue, keySettingsAt, shapeKeyText, versionOf } from './site.js';

/** @typedef {import('./site.js').KeyControl} KeyControl */
/** @typedef {{ control: KeyControl, reset: boolean, value: string }} KeySaved */

/** Notice message keys per control: saved, and back to the page's default. */
export const KEY_NOTICES = /** @type {const} */ ({
  key: { saved: 'noticeKeySaved', reset: 'noticeKeyReset' },
  capo: { saved: 'noticeCapoSaved', reset: 'noticeCapoReset' },
  tuning: { saved: 'noticeTuningSaved', reset: 'noticeTuningReset' },
});

/** @param {Event} event */
const isTrusted = (event) => event.isTrusted;
/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Learns from a trusted click on a "Tom" button or a capo/tuning option: once the site has written the new state
 * into its URL, that control's value is stored for this version and instrument (absent: forgotten). `change`
 * doesn't count: the browser marks it trusted even after the extension's own clicks.
 * @param {{
 *   doc: Document,
 *   prefs: import('./prefs.js').PrefsStore,
 *   store: import('./shapes-store.js').ShapesStore,
 *   isUserEvent?: (event: Event) => boolean,
 *   timing: { pollMs: number, menuTimeoutMs: number },
 *   onBusy?: (busy: boolean) => void,
 *   onSaved?: (saved: KeySaved) => void,
 * }} options
 * onBusy: true while the user's change is being learned (the controller then leaves the key settings alone).
 * @returns {() => void} stops learning
 */
export function startKeyLearning({ doc, prefs, store, isUserEvent = isTrusted, timing, onBusy = () => {}, onSaved = () => {} }) {
  const location = /** @type {Location} */ (doc.defaultView?.location);
  /** @type {Set<KeyControl>} controls being learned (a label click is followed by its radio's click) */
  const busy = new Set();

  /** @param {MouseEvent} event */
  const onClick = async (event) => {
    if (!(event.target instanceof Element) || !isUserEvent(event) || !prefs.current.enabled) return;
    const control = keyControlOf(event.target);
    if (!control || busy.has(control)) return;
    if (control === 'key' && keySettingsAt(location).listKey) return; // the list owns its key (design D6)
    const song = songKeyOf(location.pathname);
    const version = versionOf(location.pathname);
    const inst = instrument(doc);
    if (!song || version === null || !inst) return;
    busy.add(control);
    onBusy(true);
    try {
      const before = location.search;
      const end = Date.now() + timing.menuTimeoutMs;
      while (location.search === before && Date.now() < end) await sleep(timing.pollMs);
      if (location.search === before) return; // nothing changed (the same option again, or the site said no)
      const now = keySettingsAt(location);
      const value = control === 'key' ? (now.key || null) : now[control];
      await store.setKeySetting(song, version, inst, control, value);
      const shown = control === 'key' ? shapeKeyText(doc) : keyRowValue(doc, control);
      onSaved({ control, reset: value === null, value: shown ?? '' });
    } finally {
      busy.delete(control);
      onBusy(busy.size > 0);
    }
  };
  doc.addEventListener('click', onClick, true);
  return () => doc.removeEventListener('click', onClick, true);
}
