// @ts-check
import { createPrefs } from './src/prefs.js';
import { mountPopup } from './src/popup-view.js';
import { createShapesStore } from './src/shapes-store.js';
import { createNewsStore } from './src/news-store.js';
import { OPEN_WHATS_NEW } from './src/release-notes.js';
import { SPLIT_STATUS } from './src/split-status.js';

document.documentElement.lang = chrome.i18n.getUILanguage();
const prefs = await createPrefs(chrome.storage.sync);
mountPopup({
  root: /** @type {HTMLElement} */ (document.getElementById('app')),
  prefs,
  shapes: createShapesStore(chrome.storage.sync),
  news: {
    store: createNewsStore(chrome.storage.local),
    openPage: () => chrome.runtime.sendMessage({ type: OPEN_WHATS_NEW }),
  },
  t: (key, subs) => chrome.i18n.getMessage(key, subs),
  iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
  // The active tab's answer, if it is a Cifra Club song (no "tabs" permission needed for its id).
  splitStatus: async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab?.id === undefined ? undefined : chrome.tabs.sendMessage(tab.id, { type: SPLIT_STATUS });
  },
});
