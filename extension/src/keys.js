// @ts-check
// Key, capo and tuning: learned from the user's own clicks in the sidebar, re-applied through the same controls
// on every visit to that version of the song (remember-song-key, design D3, D4, D6).
import { APPLYING_ATTR } from './apply.js';
import { songKeyOf } from './shapes-store.js';
import {
  instrument, isKeyMenuOpen, keyButtons, keyControlOf, keyOption, keyRow, keyRowValue, keySettingsAt, offeredKeyControls,
  clickElsewhere, isNarrowSongPage, requestKeySettings, requestKeyShape, restoreChip, shapeKeyText, versionOf,
} from './site.js';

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
 *   onSaved?: (saved: KeySaved) => unknown,
 *   narrow?: boolean,
 * }} options
 * onBusy: true while the user's change is being learned (the controller then leaves the key settings alone).
 * narrow: also learn from the narrow layout's controls (the side panel only; spotify-song-lists D6).
 * @returns {() => void} stops learning
 */
export function startKeyLearning({ doc, prefs, store, isUserEvent = isTrusted, timing, onBusy = () => {}, onSaved = () => {}, narrow = false }) {
  const location = /** @type {Location} */ (doc.defaultView?.location);
  /** @type {Set<KeyControl>} controls being learned (a label click is followed by its radio's click) */
  const busy = new Set();

  /** @param {MouseEvent} event */
  const onClick = async (event) => {
    if (!(event.target instanceof Element) || !isUserEvent(event) || !prefs.current.enabled) return;
    const control = keyControlOf(event.target, { narrow });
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
      const shown = control === 'key' ? shapeKeyText(doc) : keyRowValue(doc, control) ?? narrowValue(control, value);
      await onSaved({ control, reset: value === null, value: shown ?? '' });
    } finally {
      busy.delete(control);
      onBusy(busy.size > 0);
    }
  };
  doc.addEventListener('click', onClick, true);
  return () => doc.removeEventListener('click', onClick, true);
}

/** The tuning rows' text, as the site shows them (remember-song-key, design Context). */
const NARROW_TUNINGS = /** @type {Record<string, string>} */ ({
  default: 'Padrão', '1/2': '1/2 tom abaixo', 1: '1 tom abaixo', '3/2': '1 tom e 1/2 abaixo', 2: '2 tons abaixo',
});

/**
 * What the notice says for a capo or tuning learned in the narrow layout, whose rows sit in a closed sheet.
 * @param {KeyControl} control @param {string | number | null} value
 */
function narrowValue(control, value) {
  if (control === 'capo') return value === 'none' ? 'Sem capotraste' : `${value}ª casa`;
  return NARROW_TUNINGS[String(value)] ?? String(value);
}

/** @typedef {{ control: KeyControl, value: number | string }} KeyStep */
/** Applied in this order: tuning and key each read one URL parameter, and shapes follow (design D5). */
const ORDER = /** @type {const} */ (['tuning', 'key', 'capo']);
const MAX_KEY_PRESSES = 6;

/**
 * What still differs from the remembered settings for this page: only the remembered ones (a setting left at the
 * page's default is never forced), only those the instrument's sidebar offers, never a list's key, never skipped ones.
 * @param {Document} doc @param {import('./shapes-store.js').KeySettingsFor | undefined} wanted @param {Set<KeyControl>} skipped
 * @returns {KeyStep[]}
 */
export function pendingKeySteps(doc, wanted, skipped) {
  if (!wanted) return [];
  const now = keySettingsAt(/** @type {Location} */ (doc.defaultView?.location));
  const offered = offeredKeyControls(doc);
  /** @type {KeyStep[]} */
  const steps = [];
  for (const control of ORDER) {
    const value = wanted[control];
    if (value === undefined || skipped.has(control) || !offered.includes(control)) continue;
    if (control === 'key' && now.listKey) continue;
    if (now[control] !== value) steps.push({ control, value });
  }
  return steps;
}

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
 * Applies key settings through the sidebar, out of sight (`data-cbu-applying` hides #chord-tools-root): picks the
 * capo or tuning in its menu, presses "Tom" one half step at a time. A control or option the page lacks is skipped
 * (kept remembered) and its menu closed.
 * @param {Document} doc @param {KeyStep[]} steps @param {{ pollMs: number, menuTimeoutMs: number }} timing
 * @param {Set<KeyControl>} skipped filled in with what can't be applied on this page
 * @returns {Promise<'applied' | 'failed'>}
 */
export async function applyKeySteps(doc, steps, { pollMs, menuTimeoutMs }, skipped) {
  const location = /** @type {Location} */ (doc.defaultView?.location);
  const now = () => keySettingsAt(location);
  const root = doc.documentElement;
  const scroller = doc.scrollingElement ?? root;
  const { scrollTop, scrollLeft } = scroller;
  root.setAttribute(APPLYING_ATTR, '');
  try {
    if (isNarrowSongPage(doc)) {
      // The narrow layout keeps these controls in sheets: set them all through the site's router in one change.
      /** @type {{ key?: number, capo?: string, tuning?: string }} */
      const wanted = {};
      for (const { control, value } of steps) /** @type {any} */ (wanted)[control] = value;
      requestKeySettings(doc, wanted);
      const done = (/** @type {KeyStep} */ s) => now()[s.control] === s.value;
      await until(() => steps.every(done), menuTimeoutMs, pollMs);
      for (const s of steps) if (!done(s)) skipped.add(s.control);
      return 'applied';
    }
    for (const { control, value } of steps) {
      if (control === 'key' && !keyButtons(doc)) {
        // A collapsed sidebar has no "Tom" buttons and its key menu opens only on a real click: set the key the way
        // that menu does, through the site's router (page-bridge.js), without opening anything.
        requestKeyShape(doc, /** @type {number} */ (value));
        if (!(await until(() => now().key === value, menuTimeoutMs, pollMs))) skipped.add('key');
        continue;
      }
      if (control === 'key') {
        for (let presses = 0; now().key !== value && presses < MAX_KEY_PRESSES; presses++) {
          const buttons = keyButtons(doc);
          if (!buttons) { skipped.add('key'); break; }
          const before = now().key;
          (/** @type {number} */ (value) > before ? buttons.increase : buttons.decrease).click();
          if (!(await until(() => now().key !== before, menuTimeoutMs, pollMs))) return 'failed';
        }
        if (now().key !== value) skipped.add('key');
        continue;
      }
      const row = keyRow(doc, control);
      if (!row) { skipped.add(control); continue; }
      if (!isKeyMenuOpen(doc, control)) row.click();
      if (!(await until(() => isKeyMenuOpen(doc, control), menuTimeoutMs, pollMs))) return 'failed';
      const option = keyOption(doc, control, String(value));
      if (!option) {
        skipped.add(control); // the menu no longer offers it: keep it remembered, close the menu
        keyRow(doc, control)?.click();
        await until(() => !isKeyMenuOpen(doc, control), menuTimeoutMs, pollMs);
        continue;
      }
      option.click();
      if (!(await until(() => now()[control] === value, menuTimeoutMs, pollMs))) return 'failed';
      await until(() => !isKeyMenuOpen(doc, control), menuTimeoutMs, pollMs);
      // No pointer followed the pick, so the site keeps a "Restaurar" chip by the row: close it like a click elsewhere.
      if (restoreChip(doc)) {
        clickElsewhere(doc);
        await until(() => !restoreChip(doc), menuTimeoutMs, pollMs);
      }
    }
    return 'applied';
  } finally {
    scroller.scrollTop = scrollTop;
    scroller.scrollLeft = scrollLeft;
    root.removeAttribute(APPLYING_ATTR);
  }
}
