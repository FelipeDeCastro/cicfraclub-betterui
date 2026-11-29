// @ts-check
// Background service worker (release-notes, design D2). Listeners register synchronously at startup.
import { startBackground } from './src/background-core.js';

startBackground(chrome);
