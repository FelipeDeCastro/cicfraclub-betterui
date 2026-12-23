// @ts-check
// Side panel page (spotify-song-lists D5): wires panel-view.js to Chrome.
import { mountPanel } from './src/panel-view.js';
import { startPanelZoom } from './src/panel-zoom.js';
import { createSpotifySettings } from './src/spotify-settings.js';
import { LOOKUP, STEP, NOW, SCREEN, KEY_TEXT, PANEL_SONG_KEY, PANEL_FRAME } from './src/spotify-messages.js';

document.documentElement.lang = chrome.i18n.getUILanguage();
document.title = chrome.i18n.getMessage('extName');
const settings = createSpotifySettings(chrome.storage.local);
const session = chrome.storage.session;
/** Names this panel's frame, so only the page in it connects here (another window has its own panel). */
const frameName = `cbu-panel-${crypto.randomUUID()}`;
const CIFRA_CLUB = /^https:\/\/www\.cifraclub\.com(\.br)?$/;

/** @param {number} tabId */
const playingIn = async (tabId) => {
  const track = await chrome.tabs.sendMessage(tabId, { type: NOW }).catch(() => null);
  return track ? { track, tabId } : null;
};

// Always at 100%, whatever zoom Chrome gives the panel (panel-reading-comfort D1).
const zoom = startPanelZoom({
  win: window,
  target: document.body,
  tabs: async () => (await Promise.all((await chrome.tabs.query({ url: 'https://open.spotify.com/*' })).map(async ({ id }) => {
    if (id === undefined) return null;
    const [info, tabZoom] = await Promise.all([chrome.tabs.sendMessage(id, { type: SCREEN }), chrome.tabs.getZoom(id)]).catch(() => []);
    return info ? { ...info, zoom: tabZoom } : null;
  }))).filter((t) => t !== null),
});

mountPanel({
  root: /** @type {HTMLElement} */ (document.getElementById('app')),
  t: (key, subs) => chrome.i18n.getMessage(key, subs),
  getSong: async () => /** @type {any} */ ((await session.get(PANEL_SONG_KEY))[PANEL_SONG_KEY]) ?? null,
  onSong: (listener) => session.onChanged.addListener((changes) => {
    if (PANEL_SONG_KEY in changes) listener(/** @type {any} */ (changes[PANEL_SONG_KEY].newValue) ?? null);
  }),
  setSong: (song) => session.set({ [PANEL_SONG_KEY]: { ...song, at: Date.now() } }),
  lookup: (track) => chrome.runtime.sendMessage({ type: LOOKUP, track, urgent: true }),
  step: (tabId, dir) => chrome.tabs.sendMessage(tabId, { type: STEP, dir }),
  // The tab the song came from, else any Spotify tab that answers.
  now: async (tabId) => {
    if (tabId !== undefined) {
      const found = await playingIn(tabId);
      if (found) return found;
    }
    for (const tab of await chrome.tabs.query({ url: 'https://open.spotify.com/*' })) {
      const found = tab.id === undefined ? null : await playingIn(tab.id);
      if (found) return found;
    }
    return null;
  },
  getFollow: async () => (await settings.get()).follow,
  setFollow: (on) => settings.set({ follow: on }),
  frameName,
  ready: zoom.ready,
  // Every open panel hears it: only the one beside that Spotify tab answers.
  onTextKey: (listener) => chrome.runtime.onMessage.addListener((message, sender) => {
    if (message?.type !== KEY_TEXT || (message.dir !== 1 && message.dir !== -1)) return;
    chrome.windows.getCurrent().then((win) => { if (win.id === sender.tab?.windowId) listener(message.dir); }).catch(() => {});
  }),
  openTab: (url) => { if (CIFRA_CLUB.test(new URL(url).origin)) chrome.tabs.create({ url }); },
  onFrame: (listener) => chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== `${PANEL_FRAME}:${frameName}` || !CIFRA_CLUB.test(port.sender?.origin ?? '')) return;
    listener({
      post: (message) => { try { port.postMessage(message); } catch { /* the page went away */ } },
      onMessage: (handler) => port.onMessage.addListener(handler),
      onDisconnect: (handler) => port.onDisconnect.addListener(() => handler()),
    });
  }),
});
