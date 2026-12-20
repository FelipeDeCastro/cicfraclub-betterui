// @ts-check
// The background's part in Spotify lists (spotify-song-lists D3, D5): opens the side panel on an icon click, keeps
// the panel's song in storage.session, answers lookups (searching nothing while the extension is paused) and, with
// "follow" on, moves the panel to the song Spotify plays.
import { normalize as normalizePrefs, STORAGE_KEY as PREFS_KEY } from './prefs.js';
import { createSpotifySettings } from './spotify-settings.js';
import { OPEN, LOOKUP, PLAYING, PANEL_SONG_KEY, KEY_STEP, STEP } from './spotify-messages.js';

const MAX_TITLE = 300;
const MAX_ARTIST = 200;
const MAX_ARTISTS = 10;

/** A song as the Spotify script reads it, or null. @param {unknown} value @returns {import('./match.js').Track | null} */
export function validTrack(value) {
  const v = /** @type {any} */ (value);
  const ok = (/** @type {unknown} */ s, /** @type {number} */ max) => typeof s === 'string' && s.trim() !== '' && s.length <= max;
  if (!v || !ok(v.title, MAX_TITLE) || !Array.isArray(v.artists) || !v.artists.length || v.artists.length > MAX_ARTISTS) return null;
  if (!v.artists.every((/** @type {unknown} */ a) => ok(a, MAX_ARTIST))) return null;
  return { title: v.title, artists: [...v.artists] };
}

/**
 * @param {typeof globalThis.chrome} chrome
 * @param {{ lookup: (track: import('./match.js').Track, options: { urgent: boolean }) => Promise<unknown> }} search
 */
export function startSpotifyMessages(chrome, search) {
  const settings = createSpotifySettings(chrome.storage.local);
  /** @param {import('./match.js').Track} track @param {number} tabId @param {boolean} [followed] */
  const show = (track, tabId, followed = false) => chrome.storage.session.set({ [PANEL_SONG_KEY]: { track, tabId, at: Date.now(), followed } });
  const paused = async () => !normalizePrefs((await chrome.storage.sync.get(PREFS_KEY))[PREFS_KEY]).enabled;

  chrome.runtime.onMessage.addListener((/** @type {any} */ message, sender, sendResponse) => {
    const type = message?.type;
    if (type === KEY_STEP) {
      const tab = sender.tab;
      if (tab?.id === undefined || (message.dir !== 1 && message.dir !== -1)) return;
      const tabId = tab.id;
      // As for a click: the panel opens during the key press, before anything is awaited (D11).
      chrome.sidePanel?.open({ windowId: tab.windowId }).catch(() => {});
      Promise.resolve(chrome.tabs.sendMessage(tabId, { type: STEP, dir: message.dir }))
        .then((answer) => {
          const track = answer?.ok ? validTrack(answer.track) : null;
          if (track) return show(track, tabId);
        })
        .catch(() => {});
      return;
    }
    if (type !== OPEN && type !== LOOKUP && type !== PLAYING) return;
    const track = validTrack(message.track);
    if (!track) return;

    if (type === OPEN) {
      const tab = sender.tab;
      if (tab?.id === undefined) return;
      // Chrome opens the panel only during the click: nothing may be awaited before this call.
      chrome.sidePanel?.open({ windowId: tab.windowId }).catch(() => {});
      show(track, tab.id).catch(() => {});
      return;
    }

    if (type === PLAYING) {
      const tabId = sender.tab?.id;
      if (tabId === undefined) return;
      settings.get().then((s) => { if (s.follow) return show(track, tabId, true); }).catch(() => {});
      return;
    }

    (async () => {
      if (await paused()) return { kind: 'paused' };
      return search.lookup(track, { urgent: message.urgent === true });
    })().then(sendResponse, () => sendResponse({ kind: 'unreachable' }));
    return true;
  });
}
