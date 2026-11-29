// @ts-check
// Entry point inside the page (loaded by content.js): wires Chrome storage to the controller.
import { createPrefs } from './prefs.js';
import { startController } from './controller.js';
import { createNotice } from './notice.js';

/** False once the extension was reloaded, updated or removed while this tab stayed open. */
const isAlive = () => {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
};

export async function start() {
  const prefs = await createPrefs(chrome.storage.sync, {
    onError: (error) => console.debug('[Cifra Club Better UI] could not save:', error),
  });
  const notice = createNotice({ doc: document, closeLabel: chrome.i18n.getMessage('noticeClose') });
  startController({ doc: document, prefs, isAlive, notify: (key) => notice.show(chrome.i18n.getMessage(key)) });
}
