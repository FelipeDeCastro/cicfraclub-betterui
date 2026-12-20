// @ts-check
// In the side panel's frame only (spotify-song-lists D6):
// - closes the "Mais praticidade no app do Cifra Club" sheet, which offers a phone app on a computer, with its own
//   "Continuar no site", whenever it shows. Other sheets and messages stay as the site shows them.
// - when the panel is narrowed across one of Cifra Club's layouts (past 969 px, and past a width between 640 and
//   700 px; seen live on 2026-12-20, also in a tab), the site's page crashes into its error page. So when a song's
//   chords give way and are still missing a moment later at the same address, the page is reloaded, whatever the
//   width: the breakpoints are the site's own. A page that never showed chords is never reloaded, so nothing loops.
// Nothing while the extension is paused.
import { appSheetButton, versionOf } from './site.js';

/** How long the site gets to bring the chords back (a re-render) before they count as lost to its crash. */
const CRASH_CHECK_MS = 1200;
const CHORDS = 'pre[data-chord-content]';

/**
 * @param {{
 *   doc: Document, prefs: { current: { enabled: boolean } }, reload?: () => void,
 * }} options
 * @returns {() => void} stops
 */
export function startPanelFrame({ doc, prefs, reload }) {
  const win = /** @type {Window} */ (doc.defaultView);
  const doReload = reload ?? (() => win.location.reload());

  /** The song address whose chords were last on screen; null until a song shows its chords. */
  /** @type {string | null} */
  let chordsAt = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let crashTimer;
  const lost = () => chordsAt !== null && chordsAt === win.location.pathname && !doc.querySelector(CHORDS);
  const watchChords = () => {
    if (doc.querySelector(CHORDS)) {
      chordsAt = versionOf(win.location.pathname) !== null ? win.location.pathname : null;
      clearTimeout(crashTimer);
      crashTimer = undefined;
    } else if (lost() && crashTimer === undefined) {
      crashTimer = setTimeout(() => {
        crashTimer = undefined;
        if (prefs.current.enabled && lost()) doReload();
      }, CRASH_CHECK_MS);
    }
  };

  let queued = false;
  const check = () => {
    queued = false;
    if (!prefs.current.enabled) return;
    appSheetButton(doc)?.click();
    watchChords();
  };
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(check);
  });
  observer.observe(doc.documentElement, { childList: true, subtree: true }); // the error page may replace <body>
  check();

  return () => {
    observer.disconnect();
    clearTimeout(crashTimer);
  };
}
