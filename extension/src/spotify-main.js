// @ts-check
// The Spotify script's entry (spotify-song-lists D1, D2, D8). Icons show while the feature is on (the background
// says so over the `spotify` port, now and on every change) and the extension isn't paused; "show which songs have
// chords" comes from storage.local. Answers the panel's previous/next and "what is playing".
import { createPrefs } from './prefs.js';
import { createSpotifySettings } from './spotify-settings.js';
import { createSpotifyLists, ICON_CLASS } from './spotify-lists.js';
import { screenInfo } from './panel-zoom.js';
import { PORT_NAME } from './spotify-access.js';
import { STEP, NOW, SCREEN } from './spotify-messages.js';

const RECONNECT_MS = 250;
const TOKEN = '__cbuSpotifyToken';

/** @param {typeof globalThis.chrome} chromeApi @param {Document} doc */
export async function start(chromeApi = chrome, doc = document) {
  // A copy injected earlier (before an update, or twice) gives way to this one.
  const token = {};
  const win = /** @type {any} */ (doc.defaultView ?? globalThis);
  win[TOKEN] = token;
  doc.querySelectorAll(`.${ICON_CLASS}`).forEach((el) => el.remove());
  const contextAlive = () => { try { return !!chromeApi.runtime?.id; } catch { return false; } };
  const alive = () => contextAlive() && win[TOKEN] === token;

  /** @param {any} message */
  const send = (message) => {
    try {
      return chromeApi.runtime.sendMessage(message);
    } catch (error) {
      return Promise.reject(error); // "Extension context invalidated"
    }
  };
  const lists = createSpotifyLists({ doc, send, t: (key, subs) => chromeApi.i18n.getMessage(key, subs), alive });

  const prefs = await createPrefs(chromeApi.storage.sync);
  const settings = createSpotifySettings(chromeApi.storage.local);
  let on = false;
  const update = () => {
    if (on && prefs.current.enabled && alive()) lists.start();
    else lists.stop();
  };
  prefs.onChange(update);
  settings.onChange((s) => lists.setMark(s.mark));
  lists.setMark((await settings.get()).mark);

  const connect = () => {
    if (!alive()) { lists.stop(); return; }
    const port = chromeApi.runtime.connect({ name: PORT_NAME });
    port.onMessage.addListener((/** @type {any} */ message) => {
      if (message?.type !== 'state') return;
      on = message.on === true;
      update();
    });
    // The background's service worker stops when idle: connect again and keep the icons meanwhile.
    port.onDisconnect.addListener(() => setTimeout(connect, RECONNECT_MS));
  };
  connect();

  chromeApi.runtime.onMessage.addListener((/** @type {any} */ message, _sender, sendResponse) => {
    if (!alive()) return;
    if (message?.type === NOW) sendResponse(lists.now());
    if (message?.type === SCREEN) sendResponse(screenInfo(win));
    if (message?.type === STEP && (message.dir === 1 || message.dir === -1)) {
      lists.step(message.dir).then(sendResponse, () => sendResponse({ ok: false, reason: 'gone' }));
      return true;
    }
  });
}
