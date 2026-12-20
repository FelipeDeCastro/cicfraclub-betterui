// @ts-check
// Turns Spotify lists on and off with the optional access (spotify-song-lists D1, D2, D5). The granted
// permission is the only "on" switch: the Spotify script is registered, and the side panel offered, if and
// only if it is granted. Chrome drops registered scripts on every update, so this syncs on install, update,
// browser start and permission changes; overlapping events are run one after another, so it registers once.

/** Optional hosts (manifest `optional_host_permissions`): the web player and Cifra Club's search. */
// Only Spotify: Cifra Club's search allows any origin without cookies, so it is read under CORS with no host access.
export const SPOTIFY_ORIGINS = ['https://open.spotify.com/*'];
export const PANEL_PATH = 'panel.html';
/** The Spotify script connects with this port name and gets `{ type: 'state', on }` now and on every change. */
export const PORT_NAME = 'spotify';
export const SPOTIFY_SCRIPT = {
  id: 'spotify-lists',
  matches: ['https://open.spotify.com/*'],
  js: ['spotify.js'],
  css: ['spotify.css'],
  runAt: /** @type {const} */ ('document_idle'),
};

/** @typedef {typeof globalThis.chrome} Chrome */

/** @param {Chrome} chrome */
export function startSpotifyAccess(chrome) {
  /** @type {Set<chrome.runtime.Port>} */
  const ports = new Set();
  /** @type {boolean | undefined} */
  let lastOn;
  /** @type {Promise<unknown>} */
  let queue = Promise.resolve();

  /** Runs after everything already queued, never rejects. @param {() => Promise<void>} work */
  const enqueue = (work) => (queue = queue.then(work).catch((error) => console.debug('[Cifra Club Better UI] Spotify sync:', error)));

  const hasAccess = () => chrome.permissions.contains({ origins: SPOTIFY_ORIGINS });

  /** Reaches Spotify tabs opened before the script was registered. */
  const injectIntoOpenTabs = async () => {
    const tabs = await chrome.tabs.query({ url: SPOTIFY_SCRIPT.matches[0] });
    await Promise.all(tabs.map(async ({ id }) => {
      if (id === undefined) return;
      try {
        await chrome.scripting.insertCSS({ target: { tabId: id }, files: SPOTIFY_SCRIPT.css });
        await chrome.scripting.executeScript({ target: { tabId: id }, files: SPOTIFY_SCRIPT.js });
      } catch {
        // A tab that is loading, discarded or showing an error page gets the script when it loads.
      }
    }));
  };

  const sync = () => enqueue(async () => {
    const on = await hasAccess();
    const registered = (await chrome.scripting.getRegisteredContentScripts({ ids: [SPOTIFY_SCRIPT.id] })).length > 0;
    try {
      await chrome.sidePanel?.setOptions(on ? { path: PANEL_PATH, enabled: true } : { enabled: false });
    } catch {
      // Older Chrome: no panel; the lists still open songs in a tab.
    }
    if (on && !registered) {
      await chrome.scripting.registerContentScripts([SPOTIFY_SCRIPT]);
      await injectIntoOpenTabs();
    } else if (!on && registered) {
      await chrome.scripting.unregisterContentScripts({ ids: [SPOTIFY_SCRIPT.id] });
    }
    if (on !== lastOn) {
      lastOn = on;
      for (const port of ports) port.postMessage({ type: 'state', on });
    }
  });

  chrome.runtime.onInstalled.addListener(() => { sync(); });
  chrome.runtime.onStartup.addListener(() => { sync(); });
  chrome.permissions.onAdded.addListener(() => { sync(); });
  chrome.permissions.onRemoved.addListener(() => { sync(); });

  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== PORT_NAME) return;
    ports.add(port);
    port.onDisconnect.addListener(() => ports.delete(port));
    enqueue(async () => {
      if (ports.has(port)) port.postMessage({ type: 'state', on: await hasAccess() });
    });
  });

  return { sync };
}
