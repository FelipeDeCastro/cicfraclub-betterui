// The Cifra Club entry: which frames it works in (spotify-song-lists D6).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createFakeStorageArea } from './fake-storage.js';
import { FRAME_ATTR } from '../extension/src/frame.js';

const startController = vi.fn(() => ({ splitStatus: () => 'idle', stop() {} }));
const startNewsCard = vi.fn();
const startPanelFrame = vi.fn(() => () => {});
vi.mock('../extension/src/controller.js', () => ({ startController }));
vi.mock('../extension/src/news-card.js', () => ({ startNewsCard }));
vi.mock('../extension/src/panel-frame.js', () => ({ startPanelFrame }));
const { start } = await import('../extension/src/main.js');

const fakeChrome = () => /** @type {any} */ ({
  storage: { sync: createFakeStorageArea(), local: createFakeStorageArea() },
  i18n: { getMessage: (/** @type {string} */ k) => k },
  runtime: { id: 'abc', onMessage: { addListener: vi.fn() }, sendMessage: vi.fn(async () => {}) },
});
/** @param {boolean} top */
const fakeWindow = (top) => { const w = /** @type {any} */ ({ document }); w.top = top ? w : {}; return w; };

beforeEach(() => vi.clearAllMocks());
afterEach(() => document.documentElement.removeAttribute(FRAME_ATTR));

describe('Cifra Club entry', () => {
  it('in a tab: as before, with the news card and nothing of the panel', async () => {
    await start(fakeChrome(), fakeWindow(true));
    expect(startController).toHaveBeenCalledWith(expect.objectContaining({ panel: false }));
    expect(startNewsCard).toHaveBeenCalled();
    expect(startPanelFrame).not.toHaveBeenCalled();
  });

  it('in the side panel: panel mode, the app sheet closed, and no news card', async () => {
    document.documentElement.setAttribute(FRAME_ATTR, 'panel');
    await start(fakeChrome(), fakeWindow(false));
    expect(startController).toHaveBeenCalledWith(expect.objectContaining({ panel: true }));
    expect(startPanelFrame).toHaveBeenCalled();
    expect(startNewsCard).not.toHaveBeenCalled();
  });

  it('in any other frame: nothing at all', async () => {
    const chrome = fakeChrome();
    document.documentElement.setAttribute(FRAME_ATTR, 'other');
    await start(chrome, fakeWindow(false));
    document.documentElement.removeAttribute(FRAME_ATTR);
    await start(chrome, fakeWindow(false));
    expect(startController).not.toHaveBeenCalled();
    expect(startNewsCard).not.toHaveBeenCalled();
    expect(chrome.runtime.onMessage.addListener).not.toHaveBeenCalled();
  });
});
