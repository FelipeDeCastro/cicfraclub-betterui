// @ts-check
import { createPrefs } from './src/prefs.js';
import { mountPopup } from './src/popup-view.js';
import { createShapesStore } from './src/shapes-store.js';

document.documentElement.lang = chrome.i18n.getUILanguage();
const prefs = await createPrefs(chrome.storage.sync);
mountPopup({
  root: /** @type {HTMLElement} */ (document.getElementById('app')),
  prefs,
  shapes: createShapesStore(chrome.storage.sync),
  t: (key, subs) => chrome.i18n.getMessage(key, subs),
  iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
});
