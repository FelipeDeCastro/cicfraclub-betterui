// @ts-check
// In the side panel's frame only (spotify-song-lists D6):
// - closes the "Mais praticidade no app do Cifra Club" sheet, which offers a phone app on a computer, with its own
//   "Continuar no site", whenever it shows. Other sheets and messages stay as the site shows them.
// - when the panel is narrowed out of the desktop layout, Cifra Club's page crashes into its error page (also in a
//   tab; seen live on 2026-12-20). If a song is left without its chords a moment later, the page is reloaded once.
// Nothing while the extension is paused.
import { appSheetButton, versionOf } from './site.js';

/** The site's desktop layout starts at this width (968 px is narrow, 969 desktop; seen live on 2026-12-20). */
export const DESKTOP_QUERY = '(min-width: 969px)';
/** How long the site gets to render the narrow layout before a missing song counts as its crash. */
const CRASH_CHECK_MS = 1200;

/**
 * @param {{
 *   doc: Document, prefs: { current: { enabled: boolean } },
 *   matchMedia?: (query: string) => MediaQueryList | undefined, reload?: () => void,
 * }} options
 * @returns {() => void} stops
 */
export function startPanelFrame({ doc, prefs, matchMedia, reload }) {
  const win = /** @type {Window} */ (doc.defaultView);
  const media = matchMedia ?? ((q) => win.matchMedia?.(q));
  const doReload = reload ?? (() => win.location.reload());

  let queued = false;
  const check = () => {
    queued = false;
    if (prefs.current.enabled) appSheetButton(doc)?.click();
  };
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(check);
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  check();

  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let crashTimer;
  const desktop = media(DESKTOP_QUERY);
  /** @param {{ matches: boolean }} event */
  const onLayout = ({ matches }) => {
    clearTimeout(crashTimer);
    if (matches || !prefs.current.enabled) return;
    crashTimer = setTimeout(() => {
      const songPath = versionOf(win.location.pathname) !== null;
      if (prefs.current.enabled && songPath && !doc.querySelector('pre[data-chord-content]')) doReload();
    }, CRASH_CHECK_MS);
  };
  desktop?.addEventListener('change', onLayout);

  return () => {
    observer.disconnect();
    clearTimeout(crashTimer);
    desktop?.removeEventListener('change', onLayout);
  };
}
