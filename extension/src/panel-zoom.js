// @ts-check
// Keeps the side panel at 100% (panel-reading-comfort, design D1). Chrome gives the panel the zoom last set for any of the
// extension's pages, or the browser's default zoom, and offers no way to see or change it there. The panel's own zoom is its
// devicePixelRatio over the screen's scale; the opposite CSS zoom cancels it, the page in the frame included (it lays out
// at the panel's real width). The screen's scale comes from a tab on the same screen, whose zoom Chrome does tell.

/** @typedef {{ dpr: number, width: number, height: number }} ScreenInfo a page's devicePixelRatio and its screen's size */
/** @typedef {ScreenInfo & { zoom: number }} TabInfo */

/** @param {Window} win @returns {ScreenInfo} */
export const screenInfo = (win) => ({ dpr: win.devicePixelRatio, width: win.screen.width, height: win.screen.height });

/**
 * @param {{ win: Window, target: HTMLElement, tabs: () => Promise<TabInfo[]>, timeoutMs?: number }} options
 * tabs: open tabs that can tell. Without one on this screen the last known scale is used; without any, nothing changes.
 * @returns {{ ready: Promise<unknown> }} ready: settled once first fitted, or after timeoutMs, so the panel never waits long
 */
export function startPanelZoom({ win, target, tabs, timeoutMs = 400 }) {
  /** @type {Map<string, number>} */
  const scales = new Map();
  let run = 0;
  const fit = async () => {
    const mine = ++run;
    const found = await tabs().catch(() => /** @type {TabInfo[]} */ ([]));
    if (mine !== run) return;
    for (const t of found) if (t.dpr > 0 && t.zoom > 0) scales.set(`${t.width}x${t.height}`, t.dpr / t.zoom);
    const here = screenInfo(win);
    const scale = scales.get(`${here.width}x${here.height}`);
    if (!scale) return;
    const factor = scale / here.dpr;
    target.style.setProperty('zoom', Math.abs(factor - 1) < 0.01 ? '1' : factor.toFixed(4));
  };
  win.addEventListener('resize', fit); // also fired when the zoom changes or the window moves to another screen
  return { ready: Promise.race([fit(), new Promise((resolve) => setTimeout(resolve, timeoutMs))]) };
}
