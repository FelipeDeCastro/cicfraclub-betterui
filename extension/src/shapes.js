// @ts-check
// Chord shapes: learned from the user's own "Aplicar" in the site's "Variar" picker, re-applied through the
// same picker on every visit to the song (remember-chord-shapes, design D2, D4).
import { APPLYING_ATTR } from './apply.js';
import { songKeyOf } from './shapes-store.js';
import {
  applyButton, diagramMount, diagramTarget, instrument, isApplyButton, isPickerOpen, pickerOptions,
  selectTarget, selectedOption, variarButton,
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
 * }} options
 * @returns {() => void} stops learning
 */
export function startShapeLearning({ doc, prefs, store, isUserEvent = isTrusted, onSaved = () => {} }) {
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
  return () => doc.removeEventListener('click', onClick, true);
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
