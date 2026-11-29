// @ts-check
// Runs in the page's own JavaScript world (manifest "world": "MAIN"), where Cifra Club's Next.js router lives; the
// content script can't reach it from its isolated world. Its only job: when asked, set the key the way the site's
// own key menu does, by replacing the URL's `keyShape` through the router (no reload, scroll kept). Used when the
// sidebar is collapsed and "Tom" has no buttons to press (remember-song-key, design D3). Must match
// KEY_SHAPE_EVENT in src/site.js.
(() => {
  const EVENT = 'cbu:set-key-shape';
  document.addEventListener(EVENT, (event) => {
    const steps = /** @type {CustomEvent} */ (event).detail;
    if (typeof steps !== 'number' || !Number.isInteger(steps) || Math.abs(steps) > 11) return;
    const router = /** @type {any} */ (window).next?.router;
    if (typeof router?.replace !== 'function') return; // not the site we know: the content script times out quietly
    const params = new URLSearchParams(location.search);
    if (steps) params.set('keyShape', String(steps));
    else params.delete('keyShape');
    const query = params.toString();
    try {
      router.replace(location.pathname + (query ? `?${query}` : ''), { scroll: false });
    } catch {
      // never break the page
    }
  });
})();
