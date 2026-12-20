// @ts-check
// Messages between the Spotify script, the background and the side panel (spotify-song-lists D3, D5, D7).
// Content → background: OPEN { track } (an icon was clicked: open the panel), LOOKUP { track, urgent? } (answers a
// search.js LookupResult), PLAYING { track } (the now-playing song changed). Panel → Spotify tab: STEP { dir }
// (answers { ok, track } or { ok: false, reason: 'end' | 'gone' }), NOW (answers the playing track or null).

export const OPEN = 'spotify:open';
export const LOOKUP = 'spotify:lookup';
export const PLAYING = 'spotify:playing';
export const STEP = 'spotify:step';
export const NOW = 'spotify:now';
/** chrome.storage.session key holding the panel's song: { track, tabId, at }. */
export const PANEL_SONG_KEY = 'panelSong';
