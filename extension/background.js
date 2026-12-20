// @ts-check
// Background service worker (release-notes D2, spotify-song-lists D1-D3, D5). Listeners register synchronously at startup.
import { startBackground } from './src/background-core.js';
import { startSpotifyAccess } from './src/spotify-access.js';
import { startSpotifyMessages } from './src/spotify-background.js';
import { createSearch } from './src/search.js';

startBackground(chrome);
startSpotifyAccess(chrome);
// Search results live only until Chrome closes (spec "No listening history").
startSpotifyMessages(chrome, createSearch({ fetch: (url, init) => fetch(url, init), storage: chrome.storage.session }));
