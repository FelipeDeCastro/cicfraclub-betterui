// @ts-check
// Chord shapes: learned from the user's own "Aplicar" in the site's "Variar" picker, re-applied through the
// same picker on every visit to the song (remember-chord-shapes, design D2, D4).
import { songKeyOf } from './shapes-store.js';
import { instrument, isApplyButton, pickerOptions, selectedOption } from './site.js';

/** @param {Event} event */
const isTrusted = (event) => event.isTrusted;

/**
 * @param {{
 *   doc: Document,
 *   prefs: import('./prefs.js').PrefsStore,
 *   store: import('./shapes-store.js').ShapesStore,
 *   isUserEvent?: (event: Event) => boolean,
 *   onSaved?: (saved: { kind: 'shape', chord: string, reset: boolean }) => void,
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
    onSaved({ kind: 'shape', chord, reset });
  };
  doc.addEventListener('click', onClick, true);
  return () => doc.removeEventListener('click', onClick, true);
}
