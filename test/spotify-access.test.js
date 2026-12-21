// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  startSpotifyAccess, SPOTIFY_ORIGINS, SPOTIFY_SCRIPT, PANEL_PATH, PORT_NAME,
} from '../extension/src/spotify-access.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

/**
 * A chrome stand-in for the Spotify access sync: permissions, scripting, tabs, sidePanel and ports.
 * Every call is async, so overlapping events really overlap.
 * @param {{ granted?: string[], registered?: boolean, tabs?: { id: number, url: string }[], sidePanel?: boolean }} [options]
 */
function fakeChrome({ granted = [], registered = false, tabs = [], sidePanel = true } = {}) {
  /** @type {Record<string, any[]>} */
  const listeners = { installed: [], startup: [], added: [], removed: [], connect: [] };
  const origins = new Set(granted);
  /** @type {Map<string, any>} */
  const scripts = new Map(registered ? [[SPOTIFY_SCRIPT.id, { ...SPOTIFY_SCRIPT }]] : []);
  const later = async () => { await tick(); };
  const event = (/** @type {string} */ name) => ({ addListener: (/** @type {any} */ l) => listeners[name].push(l) });
  const chrome = {
    runtime: { onInstalled: event('installed'), onStartup: event('startup'), onConnect: event('connect') },
    permissions: {
      contains: vi.fn(async (/** @type {{ origins: string[] }} */ { origins: wanted }) => { await later(); return wanted.every((o) => origins.has(o)); }),
      onAdded: event('added'),
      onRemoved: event('removed'),
    },
    scripting: {
      getRegisteredContentScripts: vi.fn(async (/** @type {{ ids: string[] }} */ { ids }) => { await later(); return ids.filter((id) => scripts.has(id)).map((id) => scripts.get(id)); }),
      registerContentScripts: vi.fn(async (/** @type {any[]} */ list) => {
        await later();
        for (const s of list) if (scripts.has(s.id)) throw new Error(`Duplicate script ID '${s.id}'`);
        for (const s of list) scripts.set(s.id, s);
      }),
      unregisterContentScripts: vi.fn(async (/** @type {{ ids: string[] }} */ { ids }) => { await later(); for (const id of ids) scripts.delete(id); }),
      executeScript: vi.fn(async () => { await later(); return []; }),
      insertCSS: vi.fn(async () => { await later(); }),
    },
    tabs: {
      query: vi.fn(async (/** @type {{ url: string }} */ { url }) => {
        await later();
        // Without access, Chrome can't match tabs by address.
        if (!origins.has(url)) return [];
        return tabs.filter((t) => t.url.startsWith(url.replace(/\*$/, '')));
      }),
    },
    sidePanel: sidePanel ? { setOptions: vi.fn(async () => { await later(); }) } : undefined,
  };
  /** @param {string} name @param {...any} args */
  const fire = async (name, ...args) => { await Promise.all(listeners[name].map((l) => l(...args))); await settle(); };
  const settle = async () => { for (let i = 0; i < 40; i++) await tick(); };
  const grant = () => SPOTIFY_ORIGINS.forEach((o) => origins.add(o));
  const revoke = () => SPOTIFY_ORIGINS.forEach((o) => origins.delete(o));
  /** A Spotify tab connecting, as the Spotify script does. */
  const connect = (name = PORT_NAME) => {
    /** @type {any[]} */
    const received = [];
    /** @type {any[]} */
    const onDisconnect = [];
    const port = {
      name,
      received,
      disconnected: false,
      postMessage: (/** @type {any} */ m) => received.push(m),
      disconnect: () => { port.disconnected = true; },
      onDisconnect: { addListener: (/** @type {any} */ l) => onDisconnect.push(l) },
      /** The tab going away. */
      close: () => onDisconnect.forEach((l) => l(port)),
    };
    listeners.connect.forEach((l) => l(port));
    return port;
  };
  return { chrome, scripts, fire, settle, grant, revoke, connect };
}

const start = (/** @type {ReturnType<typeof fakeChrome>} */ fake) => startSpotifyAccess(/** @type {any} */ (fake.chrome));

describe('Spotify access sync (spotify-song-lists D1, D2, D5)', () => {
  it('ships the files it registers and opens', () => {
    for (const file of [...SPOTIFY_SCRIPT.js, ...SPOTIFY_SCRIPT.css, PANEL_PATH]) {
      expect(existsSync(join(import.meta.dirname, '..', 'extension', file)), file).toBe(true);
    }
    expect(SPOTIFY_SCRIPT.matches).toEqual(['https://open.spotify.com/*']);
  });

  it('does nothing on Spotify while access is not granted, and keeps the panel out of Chrome\'s menu', async () => {
    const fake = fakeChrome({ tabs: [{ id: 1, url: 'https://open.spotify.com/' }] });
    start(fake);
    await fake.fire('installed', { reason: 'install' });
    expect(fake.scripts.size).toBe(0);
    expect(fake.chrome.scripting.executeScript).not.toHaveBeenCalled();
    expect(fake.chrome.sidePanel?.setOptions).toHaveBeenLastCalledWith({ enabled: false });
  });

  it('after an update with access granted, registers the script again, offers the panel and reaches open Spotify tabs', async () => {
    const fake = fakeChrome({
      granted: SPOTIFY_ORIGINS,
      tabs: [{ id: 1, url: 'https://open.spotify.com/playlist/x' }, { id: 2, url: 'https://www.cifraclub.com.br/' }, { id: 3, url: 'https://open.spotify.com/' }],
    });
    start(fake);
    await fake.fire('installed', { reason: 'update', previousVersion: '2.2.2' });
    expect([...fake.scripts.values()]).toEqual([SPOTIFY_SCRIPT]);
    expect(fake.chrome.sidePanel?.setOptions).toHaveBeenLastCalledWith({ path: PANEL_PATH, enabled: true });
    const injected = fake.chrome.scripting.executeScript.mock.calls.map((/** @type {any[]} */ [o]) => o);
    expect(injected).toEqual([1, 3].map((tabId) => ({ target: { tabId }, files: SPOTIFY_SCRIPT.js })));
    const styled = fake.chrome.scripting.insertCSS.mock.calls.map((/** @type {any[]} */ [o]) => o);
    expect(styled).toEqual([1, 3].map((tabId) => ({ target: { tabId }, files: SPOTIFY_SCRIPT.css })));
  });

  it('on a browser start with the script still registered, leaves it and the tabs alone', async () => {
    const fake = fakeChrome({ granted: SPOTIFY_ORIGINS, registered: true, tabs: [{ id: 1, url: 'https://open.spotify.com/' }] });
    start(fake);
    await fake.fire('startup');
    expect(fake.chrome.scripting.registerContentScripts).not.toHaveBeenCalled();
    expect(fake.chrome.scripting.executeScript).not.toHaveBeenCalled();
    expect(fake.chrome.sidePanel?.setOptions).toHaveBeenLastCalledWith({ path: PANEL_PATH, enabled: true });
  });

  it('turns on as soon as access is granted, also when the popup has closed', async () => {
    const fake = fakeChrome({ tabs: [{ id: 7, url: 'https://open.spotify.com/' }] });
    start(fake);
    fake.grant();
    await fake.fire('added', { origins: SPOTIFY_ORIGINS });
    expect(fake.scripts.has(SPOTIFY_SCRIPT.id)).toBe(true);
    expect(fake.chrome.scripting.executeScript).toHaveBeenCalledWith({ target: { tabId: 7 }, files: SPOTIFY_SCRIPT.js });
  });

  it('turns off when access is removed, from the popup or Chrome\'s settings, and tells open Spotify tabs', async () => {
    const fake = fakeChrome({ granted: SPOTIFY_ORIGINS, registered: true });
    start(fake);
    const tab = fake.connect();
    await fake.settle();
    expect(tab.received).toEqual([{ type: 'state', on: true }]);
    fake.revoke();
    await fake.fire('removed', { origins: ['https://open.spotify.com/*'] });
    expect(fake.scripts.size).toBe(0);
    expect(fake.chrome.sidePanel?.setOptions).toHaveBeenLastCalledWith({ enabled: false });
    expect(tab.received).toEqual([{ type: 'state', on: true }, { type: 'state', on: false }]);
  });

  it('tells a tab that connects while off, and forgets tabs that close', async () => {
    const fake = fakeChrome();
    start(fake);
    const tab = fake.connect();
    await fake.settle();
    expect(tab.received).toEqual([{ type: 'state', on: false }]);
    tab.close();
    fake.grant();
    await fake.fire('added', { origins: SPOTIFY_ORIGINS });
    expect(tab.received).toEqual([{ type: 'state', on: false }]);
  });

  it('ignores ports that are not the Spotify script\'s', async () => {
    const fake = fakeChrome();
    start(fake);
    const other = fake.connect('something-else');
    await fake.settle();
    expect(other.received).toEqual([]);
  });

  it('registers once when install, start and a grant overlap', async () => {
    const fake = fakeChrome({ granted: SPOTIFY_ORIGINS, tabs: [{ id: 1, url: 'https://open.spotify.com/' }] });
    start(fake);
    await Promise.all([
      fake.fire('installed', { reason: 'update' }),
      fake.fire('startup'),
      fake.fire('added', { origins: SPOTIFY_ORIGINS }),
    ]);
    expect(fake.chrome.scripting.registerContentScripts).toHaveBeenCalledTimes(1);
    expect(fake.chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  });

  it('keeps going when a tab can\'t be reached, and never throws', async () => {
    const fake = fakeChrome({ granted: SPOTIFY_ORIGINS, tabs: [{ id: 1, url: 'https://open.spotify.com/' }, { id: 2, url: 'https://open.spotify.com/' }] });
    fake.chrome.scripting.executeScript.mockRejectedValueOnce(new Error('Frame with ID 0 was removed.'));
    start(fake);
    await fake.fire('installed', { reason: 'update' });
    expect(fake.chrome.scripting.executeScript).toHaveBeenCalledTimes(2);

    const broken = fakeChrome({ granted: SPOTIFY_ORIGINS });
    broken.chrome.scripting.registerContentScripts.mockRejectedValue(new Error('boom'));
    start(broken);
    await expect(broken.fire('installed', { reason: 'update' })).resolves.toBeUndefined();
    broken.chrome.scripting.registerContentScripts.mockImplementation(async (/** @type {any[]} */ list) => { for (const s of list) broken.scripts.set(s.id, s); });
    await broken.fire('startup');
    expect(broken.scripts.has(SPOTIFY_SCRIPT.id)).toBe(true);
  });

  it('works without the side panel API (older Chrome)', async () => {
    const fake = fakeChrome({ granted: SPOTIFY_ORIGINS, sidePanel: false });
    start(fake);
    await fake.fire('installed', { reason: 'update' });
    expect(fake.scripts.has(SPOTIFY_SCRIPT.id)).toBe(true);
  });
});

describe('Spotify access origins', () => {
  it('names only Spotify, so Chrome\'s prompt lists open.spotify.com alone', () => {
    expect(SPOTIFY_ORIGINS).toEqual(['https://open.spotify.com/*']);
  });
});
