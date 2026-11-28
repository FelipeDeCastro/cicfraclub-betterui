// @ts-check
// Learns the user's own picks in the site's "Dividir em colunas" menu (design D2).
import { asSplitRadio, isRestoreDefaults, stepper, stepperOf } from './site.js';

/** @param {Event} event */
const isTrusted = (event) => event.isTrusted;

/** Resolves after the site has re-rendered. */
export const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/**
 * @param {{
 *   doc: Document,
 *   prefs: import('./prefs.js').PrefsStore,
 *   isUserEvent?: (event: Event) => boolean,
 *   afterRender?: () => Promise<unknown>,
 * }} options
 * @returns {() => void} stops learning
 */
export function startLearning({ doc, prefs, isUserEvent = isTrusted, afterRender = nextFrame }) {
  const learning = (/** @type {Event} */ event) => prefs.current.enabled && isUserEvent(event);

  /**
   * A pick in the split menu. The site acts on the option's `click` (a real click fires no `change`), so the
   * pick is learned there, in the capture phase, before the site re-renders; `change` covers anything else.
   * @param {Event} event
   */
  const onPick = (event) => {
    const radio = asSplitRadio(event.target);
    if (!radio || !learning(event)) return false;
    prefs.update({ split: /** @type {import('./site.js').SplitMode} */ (radio.value) });
    return true;
  };

  /** @param {Event} event */
  const onChange = (event) => { onPick(event); };

  /** @param {Event} event */
  const onClick = async (event) => {
    if (!(event.target instanceof Element) || !learning(event)) return;
    if (onPick(event)) return;
    if (isRestoreDefaults(event.target)) { await prefs.forget(); return; }
    const key = stepperOf(event.target);
    if (!key) return;
    await afterRender();
    const value = stepper(doc, key)?.value;
    if (value != null) prefs.update({ [key]: value });
  };

  // Capture phase: we see the event even if the site stops it.
  doc.addEventListener('change', onChange, true);
  doc.addEventListener('click', onClick, true);
  return () => {
    doc.removeEventListener('change', onChange, true);
    doc.removeEventListener('click', onClick, true);
  };
}
