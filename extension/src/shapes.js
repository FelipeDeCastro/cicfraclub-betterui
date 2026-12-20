// @ts-check
// Chord shapes: learned from the user's own "Aplicar" in the site's "Variar" picker, re-applied through the
// same picker on every visit to the song (remember-chord-shapes, design D2, D4).
import { APPLYING_ATTR } from './apply.js';
import { songKeyOf } from './shapes-store.js';
import {
  applyButton, chordLabel, closeSheet, diagramMount, diagramTarget, instrument, isApplyButton, isNarrowSongPage, isPickerOpen,
  pickerOptions, selectTarget, selectedOption, shapeSheet, variarButton,
} from './site.js';

/** @param {Event} event */
const isTrusted = (event) => event.isTrusted;

/**
 * @param {{
 *   doc: Document,
 *   prefs: import('./prefs.js').PrefsStore,
 *   store: import('./shapes-store.js').ShapesStore,
 *   isUserEvent?: (event: Event) => boolean,
 *   onSaved?: (saved: { kind: 'shape', chord: string, mount: string, reset: boolean }) => void,
 *   narrow?: boolean,
 * }} options
 * narrow: also learn from the narrow layout's shape sheet (the side panel only; spotify-song-lists D6).
 * @returns {() => void} stops learning
 */
export function startShapeLearning({ doc, prefs, store, isUserEvent = isTrusted, onSaved = () => {}, narrow = false }) {
  const stopNarrow = narrow ? startNarrowShapeLearning({ doc, prefs, store, isUserEvent, onSaved }) : () => {};
  /** @param {Event} event */
  const onClick = (event) => {
    if (!(event.target instanceof Element) || !isApplyButton(event.target)) return;
    if (!isUserEvent(event) || !prefs.current.enabled) return;
    // Read the picker now, in the capture phase: the site closes it right after this click.
    const song = songKeyOf(doc.defaultView?.location.pathname ?? '');
    const inst = instrument(doc);
    const options = pickerOptions(doc);
    const selected = selectedOption(doc);
    const chord = selected?.chord ?? options[0]?.chord;
    if (!song || !inst || !selected || !chord) return;
    // The first option is the shape the song opens with: applying it again means "back to default".
    const reset = selected.mount === options[0].mount;
    store.setShape(song, inst, chord, reset ? null : selected.mount);
    onSaved({ kind: 'shape', chord, mount: selected.mount, reset });
  };
  doc.addEventListener('click', onClick, true);
  return () => { doc.removeEventListener('click', onClick, true); stopNarrow(); };
}

/**
 * The narrow layout's sheet has no "Aplicar": each step changes the diagram at once. After the user's own step,
 * the shape is learned when the sheet closes (or moves to another chord): the first shape means "back to default".
 * @param {{
 *   doc: Document, prefs: import('./prefs.js').PrefsStore, store: import('./shapes-store.js').ShapesStore,
 *   isUserEvent: (event: Event) => boolean,
 *   onSaved: (saved: { kind: 'shape', chord: string, mount: string, reset: boolean }) => void,
 * }} options
 */
function startNarrowShapeLearning({ doc, prefs, store, isUserEvent, onSaved }) {
  /** @type {{ chord: string, index: number } | null} the sheet the user stepped in, as last seen */
  let stepped = null;
  const save = () => {
    const seen = stepped;
    stepped = null;
    observer.disconnect();
    const song = songKeyOf(doc.defaultView?.location.pathname ?? '');
    const inst = instrument(doc);
    const mount = seen && diagramMount(doc, seen.chord);
    if (!seen || !song || !inst || !mount || !prefs.current.enabled) return;
    const reset = seen.index === 1;
    store.setShape(song, inst, seen.chord, reset ? null : mount);
    onSaved({ kind: 'shape', chord: seen.chord, mount, reset });
  };
  const observer = new MutationObserver(() => {
    const sheet = shapeSheet(doc);
    if (sheet && stepped && sheet.chord === stepped.chord) stepped = { chord: sheet.chord, index: sheet.index };
    else save();
  });
  /** @param {Event} event */
  const onClick = (event) => {
    const sheet = shapeSheet(doc);
    if (!sheet || !(event.target instanceof Element) || !isUserEvent(event) || !prefs.current.enabled) return;
    if (![sheet.next, sheet.prev, sheet.restore].some((b) => b.contains(/** @type {Node} */ (event.target)))) return;
    if (stepped && stepped.chord !== sheet.chord) save();
    stepped = { chord: sheet.chord, index: sheet.index };
    observer.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true });
  };
  doc.addEventListener('click', onClick, true);
  return () => { doc.removeEventListener('click', onClick, true); observer.disconnect(); };
}

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Moves the pointer over an element, as far as the page can tell (pointerover + mouseover bubble). @param {Element | null} el */
function hover(el) {
  if (!el) return;
  const { left, top, width, height } = el.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, composed: true, clientX: left + width / 2, clientY: top + height / 2 };
  const PointerEventCtor = el.ownerDocument.defaultView?.PointerEvent;
  if (PointerEventCtor) el.dispatchEvent(new PointerEventCtor('pointerover', { ...init, pointerType: 'mouse', isPrimary: true }));
  el.dispatchEvent(new MouseEvent('mouseover', init));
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
 * The remembered shapes for this page's instrument that its diagrams don't show yet.
 * @param {Document} doc @param {import('./shapes-store.js').SongShapes | null} shapes @param {Set<string>} skipped
 * @returns {[string, string][]} chord, mount
 */
export function pendingShapes(doc, shapes, skipped) {
  const inst = instrument(doc);
  const wanted = (inst && shapes?.[inst]) || {};
  return Object.entries(wanted).filter(([chord, mount]) => {
    if (skipped.has(chord)) return false;
    const shown = diagramMount(doc, chord);
    return shown !== null && shown !== mount; // a chord not on the page (another key) is left alone
  });
}

/**
 * Applies remembered shapes through the site's picker: diagram, "Variar", the option, "Aplicar" (design D4).
 * The menu-hiding attribute (`data-cbu-applying`) keeps the picker out of sight (content.css).
 * @param {Document} doc
 * @param {[string, string][]} shapes chord, mount
 * @param {{ pollMs: number, menuTimeoutMs: number }} timing
 * @param {Set<string>} skipped chords whose remembered shape the picker doesn't offer (filled in)
 * @returns {Promise<'applied' | 'not-ready' | 'failed'>}
 */
export async function applyShapes(doc, shapes, { pollMs, menuTimeoutMs }, skipped) {
  if (isNarrowSongPage(doc)) return applyNarrowShapes(doc, shapes, { pollMs, menuTimeoutMs }, skipped);
  const root = doc.documentElement;
  const scroller = doc.scrollingElement ?? root;
  const { scrollTop, scrollLeft } = scroller;
  root.setAttribute(APPLYING_ATTR, '');
  try {
    for (const [chord, mount] of shapes) {
      if (diagramMount(doc, chord) === mount) continue;
      // The "Variar" bubble opens on hover (a script click alone does not open it; checked live).
      hover(diagramTarget(doc, chord));
      if (!(await until(() => !!variarButton(doc), menuTimeoutMs, pollMs))) return 'not-ready';
      variarButton(doc)?.click();
      if (!(await until(() => isPickerOpen(doc), menuTimeoutMs, pollMs))) return 'failed';
      const option = pickerOptions(doc).find((o) => o.mount === mount);
      if (option) {
        selectTarget(option)?.click();
        await until(() => selectedOption(doc)?.mount === mount, menuTimeoutMs, pollMs);
      } else {
        skipped.add(chord); // keep it remembered; "Aplicar" on the current shape just closes the picker
      }
      applyButton(doc)?.click();
      await until(() => !isPickerOpen(doc) && (!option || diagramMount(doc, chord) === mount), menuTimeoutMs, pollMs);
    }
    return 'applied';
  } finally {
    scroller.scrollTop = scrollTop;
    scroller.scrollLeft = scrollLeft;
    root.removeAttribute(APPLYING_ATTR);
  }
}

/**
 * The narrow layout (side panel): tap the chord's name, go back to the first shape, step forward until the diagram
 * shows the remembered one, close the sheet (spotify-song-lists D6; checked live). Out of sight like the desktop
 * picker. A shape the sheet doesn't offer leaves the first one and stays remembered.
 * @param {Document} doc @param {[string, string][]} shapes chord, mount
 * @param {{ pollMs: number, menuTimeoutMs: number }} timing @param {Set<string>} skipped
 * @returns {Promise<'applied' | 'not-ready' | 'failed'>}
 */
async function applyNarrowShapes(doc, shapes, { pollMs, menuTimeoutMs }, skipped) {
  const root = doc.documentElement;
  const scroller = doc.scrollingElement ?? root;
  const { scrollTop, scrollLeft } = scroller;
  root.setAttribute(APPLYING_ATTR, '');
  try {
    for (const [chord, mount] of shapes) {
      if (diagramMount(doc, chord) === mount) continue;
      const label = chordLabel(doc, chord);
      if (!label) return 'not-ready';
      label.click();
      if (!(await until(() => shapeSheet(doc)?.chord === chord, menuTimeoutMs, pollMs))) return 'failed';
      const at = (/** @type {number} */ i) => shapeSheet(doc)?.index === i;
      if (!at(1)) {
        shapeSheet(doc)?.restore.click();
        if (!(await until(() => at(1), menuTimeoutMs, pollMs))) return 'failed';
      }
      for (let sheet = shapeSheet(doc); sheet && diagramMount(doc, chord) !== mount && sheet.index < sheet.count; sheet = shapeSheet(doc)) {
        const before = sheet.index;
        sheet.next.click();
        if (!(await until(() => !at(before), menuTimeoutMs, pollMs))) return 'failed';
      }
      if (diagramMount(doc, chord) !== mount) {
        skipped.add(chord); // keep it remembered; leave the song's own shape
        shapeSheet(doc)?.restore.click();
        await until(() => at(1), menuTimeoutMs, pollMs);
      }
      closeSheet(doc);
      if (!(await until(() => !shapeSheet(doc), menuTimeoutMs, pollMs))) return 'failed';
    }
    return 'applied';
  } finally {
    scroller.scrollTop = scrollTop;
    scroller.scrollLeft = scrollLeft;
    root.removeAttribute(APPLYING_ATTR);
  }
}
