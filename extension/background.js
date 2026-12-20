// @ts-check
// Background service worker (release-notes D2, spotify-song-lists D1-D2). Listeners register synchronously at startup.
import { startBackground } from './src/background-core.js';
import { startSpotifyAccess } from './src/spotify-access.js';

startBackground(chrome);
startSpotifyAccess(chrome);
