// @ts-check
import { createNewsStore } from './src/news-store.js';
import { renderWhatsNew } from './src/whats-new-view.js';

/** @type {(key: string, subs?: string | string[]) => string} */
const t = (key, subs) => chrome.i18n.getMessage(key, subs);
document.documentElement.lang = chrome.i18n.getUILanguage();
renderWhatsNew({
  root: /** @type {HTMLElement} */ (document.getElementById('app')),
  t,
  store: createNewsStore(chrome.storage.local),
  iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
});
document.title = `${document.querySelector('h1')?.textContent ?? ''} · ${t('extName')}`;
