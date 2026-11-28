// @ts-check
// Entry point inside the page (loaded by content.js): wires Chrome storage to the controller.
import { createPrefs } from './prefs.js';
import { startController } from './controller.js';

export async function start() {
  const prefs = await createPrefs(chrome.storage.sync);
  startController({ doc: document, prefs });
}
