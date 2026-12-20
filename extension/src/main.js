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
import { frameRole } from './frame.js';
import { startPanelFrame } from './panel-frame.js';

/**
 * In a tab as always; in the side panel's frame in panel mode, without the news card (spotify-song-lists D6); in
 * any other frame (a site embedding Cifra Club) nothing at all.
 * @param {typeof globalThis.chrome} chrome @param {Window} win
 */
export async function start(chrome = globalThis.chrome, win = window) {
  const role = frameRole(win);
  if (role === 'other') return;
  const panel = role === 'panel';
  const document = win.document;
  /** False once the extension was reloaded, updated or removed while this tab stayed open. */
  const isAlive = () => {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  };
  const prefs = await createPrefs(chrome.storage.sync, {
    onError: (error) => console.debug('[Cifra Club Better UI] could not save:', error),
  });
  const notice = createNotice({ doc: document, closeLabel: chrome.i18n.getMessage('noticeClose') });
  const shapes = createShapesStore(chrome.storage.sync, {
    onError: (error) => console.debug('[Cifra Club Better UI] could not save a chord shape:', error),
  });
  const controller = startController({
    doc: document, prefs, shapes, isAlive, panel,
    notify: (key, sub) => notice.show(chrome.i18n.getMessage(key, sub === undefined ? undefined : [sub])),
  });
  // The popup asks whether the site holds the split back on this tab (respect-split-ad-gate, design D6).
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== SPLIT_STATUS) return undefined;
    sendResponse(controller.splitStatus());
    return undefined;
  });
  if (panel) {
    startPanelFrame({ doc: document, prefs });
    return;
  }
  // What's new after an update: once, on the first song page (release-notes).
  startNewsCard({
    doc: document,
    store: createNewsStore(chrome.storage.local),
    t: (key, subs) => chrome.i18n.getMessage(key, subs),
    openPage: (section) => {
      if (!isAlive()) return;
      chrome.runtime.sendMessage({ type: OPEN_WHATS_NEW, section }).catch((error) => console.debug('[Cifra Club Better UI] could not open Novidades:', error));
    },
  });
}
