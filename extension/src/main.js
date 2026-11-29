// @ts-check
// Entry point inside the page (loaded by content.js): wires Chrome storage to the controller.
import { createPrefs } from './prefs.js';
import { startController } from './controller.js';
import { createNotice } from './notice.js';
import { createShapesStore } from './shapes-store.js';
import { createNewsStore } from './news-store.js';
import { startNewsCard } from './news-card.js';
import { OPEN_WHATS_NEW } from './release-notes.js';
import { SPLIT_STATUS } from './split-status.js';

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
  const shapes = createShapesStore(chrome.storage.sync, {
    onError: (error) => console.debug('[Cifra Club Better UI] could not save a chord shape:', error),
  });
  const controller = startController({
    doc: document, prefs, shapes, isAlive,
    notify: (key, sub) => notice.show(chrome.i18n.getMessage(key, sub === undefined ? undefined : [sub])),
  });
  // The popup asks whether the site holds the split back on this tab (respect-split-ad-gate, design D6).
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== SPLIT_STATUS) return undefined;
    sendResponse(controller.splitStatus());
    return undefined;
  });
  // What's new after an update: once, on the first song page (release-notes).
  startNewsCard({
    doc: document,
    store: createNewsStore(chrome.storage.local),
    t: (key, subs) => chrome.i18n.getMessage(key, subs),
    openPage: () => {
      if (!isAlive()) return;
      chrome.runtime.sendMessage({ type: OPEN_WHATS_NEW }).catch((error) => console.debug('[Cifra Club Better UI] could not open Novidades:', error));
    },
  });
}
