// @ts-check
// Runs at document start in every Cifra Club frame (spotify-song-lists D6): marks <html> with data-cbu-frame
// "panel" when this extension's side panel frames the page directly, "other" in any other frame. A page in a tab is
// left unmarked. The other scripts go by this mark (src/frame.js FRAME_ATTR, panel-cookies.js).
(() => {
  try {
    if (window.top === window) return;
    const origin = chrome.runtime.getURL('').replace(/\/$/, ''); // chrome-extension://<id>
    const ancestors = location.ancestorOrigins;
    const panel = !!ancestors && ancestors.length === 1 && ancestors[0] === origin;
    document.documentElement.setAttribute('data-cbu-frame', panel ? 'panel' : 'other');
  } catch {
    // never break the page
  }
})();
