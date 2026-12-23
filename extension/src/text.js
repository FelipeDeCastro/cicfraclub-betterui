// @ts-check
// The size of the chords ("Texto"), remembered per song (panel-reading-comfort, design D2). The site keeps one size for
// every song, so a size picked on one song would follow to the next: the size the songs had before the first pick is
// kept too (`textBase` in the prefs), and songs without a size of their own go back to it.
import { APPLYING_ATTR } from './apply.js';
import { songKeyOf } from './shapes-store.js';
import {
  clickElsewhere, closeSheet, isNarrowSongPage, isRestoreDefaults, isTextControl, optionsButton, restoreChip, textBackButton, textButton, textPercent,
  textPosition, textRow, textSlider,
} from './site.js';

/** The site's own default. */
const DEFAULT_TEXT = 100;
/** The site rounds sizes: this close is the same one. */
const SAME = 1;
const MAX_TRIES = 4;

/** @param {Event} event */
const isTrusted = (event) => event.isTrusted;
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
 * The size to bring this song to, or null when it already shows it, or nothing is remembered.
 * @param {Document} doc @param {number | null} own the song's own size @param {number | null} base what other songs show
 */
export function pendingText(doc, own, base) {
  const wanted = own ?? base;
  const now = textPercent(doc);
  return wanted === null || now === null || Math.abs(now - wanted) <= SAME ? null : wanted;
}

/**
 * Remembers the size picked for a song; the usual size is forgotten rather than stored.
 * @param {{ prefs: import('./prefs.js').PrefsStore, store: import('./shapes-store.js').ShapesStore, song: string, before: number, now: number }} pick
 * @returns {Promise<number | null>} what is remembered
 */
export async function saveText({ prefs, store, song, before, now }) {
  const base = prefs.current.textBase ?? before;
  if (prefs.current.textBase === null) prefs.update({ textBase: base });
  const text = Math.abs(now - base) <= SAME ? null : now;
  await store.setText(song, text);
  return text;
}

/**
 * Learns the size once the user has let go of the control (a drag, or a burst of presses, is one change).
 * @param {{
 *   doc: Document,
 *   prefs: import('./prefs.js').PrefsStore,
 *   store: import('./shapes-store.js').ShapesStore,
 *   isUserEvent?: (event: Event) => boolean,
 *   settleMs: number, narrow?: boolean,
 *   onBusy?: (busy: boolean) => void,
 *   onSaved?: (saved: { song: string, text: number | null, shown: number, announce: boolean }) => void,
 * }} options
 * onBusy: true from the first touch until the size is learned (the controller then leaves it alone).
 * narrow: also learn in the narrow layout (the side panel only).
 * @returns {() => void} stops learning
 */
export function startTextLearning({ doc, prefs, store, isUserEvent = isTrusted, settleMs, narrow = false, onBusy = () => {}, onSaved = () => {} }) {
  const location = /** @type {Location} */ (doc.defaultView?.location);
  /** @type {{ song: string, before: number, restoreAll: boolean } | null} the change being made */
  let change = null;
  let dragging = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;

  const finish = async () => {
    const done = change;
    if (!done) return;
    try {
      const now = textPercent(doc);
      if (now === null || songKeyOf(location.pathname) !== done.song) return;
      if (done.restoreAll) {
        // "Restaurar padrões" puts every song back at the site's default.
        if (prefs.current.textBase !== null) prefs.update({ textBase: DEFAULT_TEXT });
        await store.setText(done.song, null);
        onSaved({ song: done.song, text: null, shown: now, announce: false }); // the site answers this one itself
        return;
      }
      if (now === done.before) return;
      const text = await saveText({ prefs, store, song: done.song, before: done.before, now });
      onSaved({ song: done.song, text, shown: now, announce: true });
    } finally {
      if (change === done) {
        change = null;
        onBusy(false);
      }
    }
  };
  const settle = () => {
    clearTimeout(timer);
    if (change && !dragging) timer = setTimeout(finish, settleMs);
  };

  /** @param {Event} event */
  const onTouch = (event) => {
    if (!(event.target instanceof Element) || !isUserEvent(event) || !prefs.current.enabled) return;
    if (!narrow && isNarrowSongPage(doc)) return;
    const restoreAll = event.type === 'click' && isRestoreDefaults(event.target);
    if (!restoreAll && !isTextControl(event.target)) return;
    const song = songKeyOf(location.pathname);
    const before = textPercent(doc);
    if (!song || before === null) return;
    if (!change || change.song !== song) {
      change = { song, before, restoreAll };
      onBusy(true);
    }
    change.restoreAll = restoreAll;
    if (event.type === 'pointerdown') dragging = true;
    settle();
  };
  const onRelease = () => { dragging = false; settle(); };

  // Capture phase: the size before the site reacts, also if it stops the event.
  for (const type of ['pointerdown', 'click', 'keydown']) doc.addEventListener(type, onTouch, true);
  for (const type of ['pointerup', 'pointercancel']) doc.addEventListener(type, onRelease, true);
  return () => {
    clearTimeout(timer);
    for (const type of ['pointerdown', 'click', 'keydown']) doc.removeEventListener(type, onTouch, true);
    for (const type of ['pointerup', 'pointercancel']) doc.removeEventListener(type, onRelease, true);
  };
}

/**
 * Opens "Texto" out of sight, uses it and closes it.
 * @template T
 * @param {Document} doc @param {{ pollMs: number, menuTimeoutMs: number }} timing @param {() => Promise<T>} use
 * @returns {Promise<T | 'failed'>} failed: it didn't open
 */
async function withText(doc, { pollMs, menuTimeoutMs }, use) {
  const root = doc.documentElement;
  const scroller = doc.scrollingElement ?? root;
  const { scrollTop, scrollLeft } = scroller;
  root.setAttribute(APPLYING_ATTR, 'text');
  try {
    if (!textSlider(doc)) {
      if (!textRow(doc)) {
        optionsButton(doc)?.click(); // narrow: "Texto" is in the "Opções" sheet
        if (!(await until(() => !!textRow(doc), menuTimeoutMs, pollMs))) return 'failed';
      }
      textRow(doc)?.click();
      if (!(await until(() => !!textSlider(doc), menuTimeoutMs, pollMs))) return 'failed';
    }
    return await use();
  } finally {
    if (textSlider(doc)) {
      const back = textBackButton(doc);
      if (back) back.click();
      else clickElsewhere(doc);
      await until(() => !textSlider(doc), menuTimeoutMs, pollMs);
    } else if (isNarrowSongPage(doc)) closeSheet(doc); // "Opções" opened and "Texto" never came
    if (restoreChip(doc)) {
      clickElsewhere(doc);
      await until(() => !restoreChip(doc), menuTimeoutMs, pollMs);
    }
    scroller.scrollTop = scrollTop;
    scroller.scrollLeft = scrollLeft;
    root.removeAttribute(APPLYING_ATTR);
  }
}

/**
 * Sets the size with the site's own slider: a click on the track where the size sits (it takes any size in one click,
 * seen live).
 * @param {Document} doc @param {number} percent @param {{ pollMs: number, menuTimeoutMs: number }} timing
 * @returns {Promise<'applied' | 'failed' | 'unreachable'>} unreachable: the slider has no such size
 */
export function applyText(doc, percent, timing) {
  const reached = () => pendingText(doc, percent, null) === null;
  return withText(doc, timing, async () => {
    let at = textPosition(percent);
    for (let i = 0; i < MAX_TRIES && !reached(); i++) {
      const slider = textSlider(doc);
      const box = slider?.track.getBoundingClientRect();
      if (!slider || !box?.width) return 'failed';
      slider.track.dispatchEvent(new MouseEvent('click', {
        bubbles: true, cancelable: true, clientX: box.left + (box.width * at) / 100, clientY: box.top + box.height / 2,
      }));
      await until(reached, timing.pollMs * 6, timing.pollMs);
      at += textPosition(percent) - (textSlider(doc)?.position ?? at); // the site rounds near its own steps: correct for it
    }
    return reached() ? 'applied' : 'unreachable';
  });
}

/**
 * Presses the site's own bigger and smaller buttons, so the sizes are its own (panel-reading-comfort D4). With "Texto"
 * already open, it stays open and in sight.
 * @param {Document} doc @param {() => 1 | -1 | undefined} next the presses still to make @param {{ pollMs: number, menuTimeoutMs: number }} timing
 * @returns {Promise<'applied' | 'failed'>}
 */
export async function pressText(doc, next, timing) {
  const press = async () => {
    for (let dir = next(); dir; dir = next()) {
      const before = textPercent(doc);
      const button = textButton(doc, dir);
      if (!button) return /** @type {const} */ ('failed');
      button.click();
      await until(() => textPercent(doc) !== before, timing.pollMs * 6, timing.pollMs); // at either end nothing changes
    }
    return /** @type {const} */ ('applied');
  };
  return textSlider(doc) ? press() : withText(doc, timing, press);
}
