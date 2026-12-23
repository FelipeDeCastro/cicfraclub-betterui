// The Cifra Club entry: which frames it works in (spotify-song-lists D6).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createFakeStorageArea } from './fake-storage.js';
import { FRAME_ATTR } from '../extension/src/frame.js';

const resizeText = vi.fn(() => true);
const startController = vi.fn(() => ({ splitStatus: () => 'idle', stop() {}, resizeText }));
const startNewsCard = vi.fn();
const startPanelFrame = vi.fn(() => () => {});
const controls = { update: vi.fn(), stop: vi.fn() };
const startPanelControls = vi.fn(() => controls);
vi.mock('../extension/src/controller.js', () => ({ startController }));
vi.mock('../extension/src/news-card.js', () => ({ startNewsCard }));
vi.mock('../extension/src/panel-frame.js', () => ({ startPanelFrame }));
vi.mock('../extension/src/panel-controls.js', async (orig) => ({ ...(/** @type {any} */ (await orig())), startPanelControls }));
const { start } = await import('../extension/src/main.js');

const fakeChrome = () => /** @type {any} */ ({
  storage: { sync: createFakeStorageArea(), local: createFakeStorageArea() },
  i18n: { getMessage: (/** @type {string} */ k) => k },
  runtime: {
    id: 'abc', onMessage: { addListener: vi.fn() }, sendMessage: vi.fn(async () => {}),
    connect: vi.fn((/** @type {any} */ info) => ({ ...info, postMessage: vi.fn(), onMessage: { addListener: vi.fn() }, onDisconnect: { addListener: vi.fn() } })),
  },
});
/** @param {boolean} top @param {string} [name] */
const fakeWindow = (top, name = '') => { const w = /** @type {any} */ ({ document, name, navigator }); w.top = top ? w : {}; return w; };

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

  it('in the frame its panel named: the panel\'s controls, connected to that panel (D10)', async () => {
    const chrome = fakeChrome();
    document.documentElement.setAttribute(FRAME_ATTR, 'panel');
    await start(chrome, fakeWindow(false, 'cbu-panel-123'));
    expect(chrome.runtime.connect).toHaveBeenCalledWith({ name: 'panel:frame:cbu-panel-123' });
    const port = chrome.runtime.connect.mock.results[0].value;
    const onMessage = port.onMessage.addListener.mock.calls[0][0];
    onMessage({ type: 'state', follow: true, versions: [], shown: '' });
    expect(controls.update).toHaveBeenCalledWith({ type: 'state', follow: true, versions: [], shown: '' });
    /** @type {any} */ (startPanelControls.mock.calls[0])[0].send({ type: 'step', dir: 1 });
    expect(port.postMessage).toHaveBeenCalledWith({ type: 'step', dir: 1 });
    onMessage({ type: 'text', dir: -1 }); // a key pressed on Spotify or on the panel's own page
    expect(resizeText).toHaveBeenLastCalledWith(-1);
    port.onDisconnect.addListener.mock.calls[0][0]();
    expect(controls.stop).toHaveBeenCalled();
  });

  it('"+" and "-" change the text size in a tab and in the panel, once each (panel-reading-comfort D4)', async () => {
    const listen = vi.spyOn(document, 'addEventListener');
    const keydowns = () => listen.mock.calls.filter(([type]) => type === 'keydown').length;
    await start(fakeChrome(), fakeWindow(true));
    expect(keydowns()).toBe(1);
    document.documentElement.setAttribute(FRAME_ATTR, 'panel');
    await start(fakeChrome(), fakeWindow(false));
    expect(keydowns()).toBe(2);
    document.documentElement.setAttribute(FRAME_ATTR, 'other');
    await start(fakeChrome(), fakeWindow(false));
    expect(keydowns()).toBe(2);
    listen.mockRestore();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '+', shiftKey: true }));
    expect(resizeText).toHaveBeenCalledWith(1);
  });

  it('in a panel frame nobody named: no controls', async () => {
    const chrome = fakeChrome();
    document.documentElement.setAttribute(FRAME_ATTR, 'panel');
    await start(chrome, fakeWindow(false));
    expect(chrome.runtime.connect).not.toHaveBeenCalled();
    expect(startPanelControls).not.toHaveBeenCalled();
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
