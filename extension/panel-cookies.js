// @ts-check
// Runs in the page's own world at document start, in Cifra Club frames inside an extension page
// (spotify-song-lists D6). In the side panel the frame drops cookies the page writes without SameSite, so the site
// forgets that it has shown a message and shows it on every page. Only in the side panel's frame (marked by
// frame-mark.js, whenever that runs), such a cookie gets "SameSite=None; Secure" so it sticks as in a tab. Cookies
// that name their SameSite, cookies set by the server, pages in tabs and other sites' frames are not touched.
(() => {
  try {
    if (window.top === window) return;
    if (!location.ancestorOrigins?.[0]?.startsWith('chrome-extension://')) return;
    const own = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
    const get = own?.get;
    const set = own?.set;
    if (!get || !set) return;
    const inPanel = () => document.documentElement?.getAttribute('data-cbu-frame') === 'panel';
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      enumerable: true,
      get() { return get.call(this); },
      set(value) {
        const fixed = inPanel() && typeof value === 'string' && !/;\s*samesite\s*=/i.test(value) ? `${value}; SameSite=None; Secure` : value;
        set.call(this, fixed);
      },
    });
  } catch {
    // never break the page
  }
})();
