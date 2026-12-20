// @ts-check
// Runs in the page's own JavaScript world (manifest "world": "MAIN"), where Cifra Club's Next.js router lives; the
// content script can't reach it from its isolated world. Its only job: when asked, set the key the way the site's
// own key menu does, by replacing the URL's `keyShape` through the router (no reload, scroll kept). Used when the
// sidebar is collapsed and "Tom" has no buttons to press (remember-song-key, design D3), and for key, capo and tuning
// together in the side panel's narrow layout (spotify-song-lists D6). Must match KEY_SHAPE_EVENT and
// KEY_SETTINGS_EVENT in src/site.js. In frames it works only in the side panel's (marked by frame-mark.js).
(() => {
  if (window.top !== window && document.documentElement.getAttribute('data-cbu-frame') !== 'panel') return;
  /** @param {URLSearchParams} params */
  const go = (params) => {
    const router = /** @type {any} */ (window).next?.router;
    if (typeof router?.replace !== 'function') return; // not the site we know: the content script times out quietly
    const query = params.toString();
    try {
      router.replace(location.pathname + (query ? `?${query}` : ''), { scroll: false });
    } catch {
      // never break the page
    }
  };
  const isSteps = (/** @type {unknown} */ n) => typeof n === 'number' && Number.isInteger(n) && Math.abs(n) <= 11;
  document.addEventListener('cbu:set-key-settings', (event) => {
    const wanted = /** @type {CustomEvent} */ (event).detail;
    if (!wanted || typeof wanted !== 'object') return;
    const params = new URLSearchParams(location.search);
    let changed = false;
    if ('key' in wanted) {
      if (!isSteps(wanted.key)) return;
      if (wanted.key) params.set('keyShape', String(wanted.key)); else params.delete('keyShape');
      changed = true;
    }
    if ('capo' in wanted) {
      if (typeof wanted.capo !== 'string' || !/^(none|\d{1,2})$/.test(wanted.capo)) return;
      params.set('capo', wanted.capo === 'none' ? '0' : wanted.capo); // the URL says "Sem capotraste" as 0
      changed = true;
    }
    if ('tuning' in wanted) {
      if (typeof wanted.tuning !== 'string' || !/^[\w/.]{1,10}$/.test(wanted.tuning)) return;
      params.set('tuning', wanted.tuning);
      changed = true;
    }
    if (changed) go(params);
  });
  const EVENT = 'cbu:set-key-shape';
  document.addEventListener(EVENT, (event) => {
    const steps = /** @type {CustomEvent} */ (event).detail;
    if (!isSteps(steps)) return;
    const params = new URLSearchParams(location.search);
    if (steps) params.set('keyShape', String(steps));
    else params.delete('keyShape');
    go(params);
  });
})();
