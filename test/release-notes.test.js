// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeT } from './i18n.js';
import { NEWS, hasNews, compareVersions } from '../extension/src/release-notes.js';
import { startBackground } from '../extension/src/background-core.js';

describe('release notes', () => {
  it('announces chords on Spotify in 2.3.0 (spotify-song-lists)', () => {
    expect(NEWS).toEqual({ version: '2.3.0', features: ['spotify'] });
  });

  it('compares versions numerically', () => {
    expect(compareVersions('2.10.0', '2.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.0.10', '2.3.0')).toBeLessThan(0);
    expect(compareVersions('2.1', '2.1.0')).toBe(0);
  });

  it('has news when updating from an older version into the release with news', () => {
    expect(hasNews('1.0.10', '2.3.0')).toBe(true);
    expect(hasNews('2.2.2', '2.3.0')).toBe(true);
    expect(hasNews('2.3.0', '2.3.0')).toBe(false); // reload
    expect(hasNews('2.3.0', '2.3.1')).toBe(false); // a later fix without news
    expect(hasNews(undefined, '2.3.0')).toBe(false);
  });
});

/** A chrome stand-in for the background: events, storage.local, action badge, tabs, i18n. */
function fakeChrome(version = '2.3.0', stored = {}, /** @type {'pt_BR' | 'en'} */ locale = 'pt_BR') {
  /** @type {Record<string, any[]>} */
  const listeners = { installed: [], startup: [], message: [], changed: [] };
  /** @type {Record<string, any>} */
  const local = structuredClone(stored);
  const chrome = {
    runtime: {
      getManifest: () => ({ version }),
      getURL: (/** @type {string} */ p) => `chrome-extension://id/${p}`,
      onInstalled: { addListener: (/** @type {any} */ l) => listeners.installed.push(l) },
      onStartup: { addListener: (/** @type {any} */ l) => listeners.startup.push(l) },
      onMessage: { addListener: (/** @type {any} */ l) => listeners.message.push(l) },
    },
    storage: {
      local: {
        data: local,
        get: async (/** @type {string} */ k) => (k in local ? { [k]: structuredClone(local[k]) } : {}),
        set: async (/** @type {Record<string, any>} */ items) => {
          const changes = Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { oldValue: local[k], newValue: v }]));
          Object.assign(local, structuredClone(items));
          for (const l of listeners.changed) l(changes, 'local');
        },
      },
      onChanged: { addListener: (/** @type {any} */ l) => listeners.changed.push(l) },
    },
    action: { setBadgeText: vi.fn(async () => {}), setBadgeBackgroundColor: vi.fn(async () => {}) },
    tabs: { create: vi.fn(async () => {}) },
    i18n: { getMessage: makeT(locale) },
  };
  const fire = async (/** @type {string} */ name, /** @type {any[]} */ ...args) => { for (const l of listeners[name]) await l(...args); };
  return { chrome, fire, local };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('background', () => {
  it('marks the news unseen and shows the badge after an update into 2.3.0, also from 2.2.2', async () => {
    const { chrome, fire, local } = fakeChrome();
    startBackground(/** @type {any} */ (chrome));
    await fire('installed', { reason: 'update', previousVersion: '1.0.10' });
    await settle();
    expect(local.news).toEqual({ version: '2.3.0', seen: false, cardShown: false });
    const fromLast = fakeChrome();
    startBackground(/** @type {any} */ (fromLast.chrome));
    await fromLast.fire('installed', { reason: 'update', previousVersion: '2.2.2' });
    await settle();
    expect(fromLast.local.news).toEqual({ version: '2.3.0', seen: false, cardShown: false });
    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: 'Novo' });
    expect(chrome.action.setBadgeBackgroundColor).toHaveBeenCalledWith({ color: '#ff6600' });
  });

  it.each([
    ['a fresh install', { reason: 'install' }],
    ['a reload of the same version', { reason: 'update', previousVersion: '2.3.0' }],
  ])('does nothing on %s', async (_, details) => {
    const { chrome, fire, local } = fakeChrome();
    startBackground(/** @type {any} */ (chrome));
    await fire('installed', details);
    await settle();
    expect(local.news).toBeUndefined();
    expect(chrome.action.setBadgeText).not.toHaveBeenCalled();
  });

  it('shows the badge again after a browser restart while the news is unseen, not after', async () => {
    const unseen = fakeChrome('2.3.0', { news: { version: '2.3.0', seen: false, cardShown: true } });
    startBackground(/** @type {any} */ (unseen.chrome));
    await unseen.fire('startup');
    expect(unseen.chrome.action.setBadgeText).toHaveBeenCalledWith({ text: 'Novo' });
    const seen = fakeChrome('2.3.0', { news: { version: '2.3.0', seen: true, cardShown: true } });
    startBackground(/** @type {any} */ (seen.chrome));
    await seen.fire('startup');
    expect(seen.chrome.action.setBadgeText).not.toHaveBeenCalledWith({ text: 'Novo' });
  });

  it('clears the badge once the news is seen', async () => {
    const { chrome, fire } = fakeChrome('2.3.0', { news: { version: '2.3.0', seen: false, cardShown: false } });
    startBackground(/** @type {any} */ (chrome));
    await chrome.storage.local.set({ news: { version: '2.3.0', seen: true, cardShown: true } });
    expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' });
    void fire;
  });

  it('keeps the badge gone once the popup was opened, also after a restart', async () => {
    const { chrome, fire } = fakeChrome('2.3.0', { news: { version: '2.3.0', seen: false, cardShown: false } });
    startBackground(/** @type {any} */ (chrome));
    await chrome.storage.local.set({ news: { version: '2.3.0', seen: false, cardShown: false, badgeCleared: true } });
    expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' });
    chrome.action.setBadgeText.mockClear();
    await fire('startup');
    expect(chrome.action.setBadgeText).not.toHaveBeenCalled();
  });

  it('opens the website\'s release history when asked, and counts the news as seen', async () => {
    const { chrome, fire, local } = fakeChrome('2.3.0', { news: { version: '2.3.0', seen: false, cardShown: true } });
    startBackground(/** @type {any} */ (chrome));
    await fire('message', { type: 'open-whats-new' }, {}, () => {});
    await settle();
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: 'https://cfbetterui.decastrofelipe.com/novidades' });
    expect(local.news.seen).toBe(true);
  });

  it('opens it at this release when asked for one of its features ("Experimentar agora"), and ignores unknown sections', async () => {
    const { chrome, fire } = fakeChrome('2.3.0', { news: { version: '2.3.0', seen: false, cardShown: true } });
    startBackground(/** @type {any} */ (chrome));
    await fire('message', { type: 'open-whats-new', section: 'spotify' }, {}, () => {});
    await settle();
    expect(chrome.tabs.create).toHaveBeenLastCalledWith({ url: 'https://cfbetterui.decastrofelipe.com/novidades#v2.3' });
    await fire('message', { type: 'open-whats-new', section: '"><script>' }, {}, () => {});
    await settle();
    expect(chrome.tabs.create).toHaveBeenLastCalledWith({ url: 'https://cfbetterui.decastrofelipe.com/novidades' });
  });

  it('opens the English page when the extension speaks English', async () => {
    const { chrome, fire } = fakeChrome('2.3.0', {}, 'en');
    startBackground(/** @type {any} */ (chrome));
    await fire('message', { type: 'open-whats-new', section: 'spotify' }, {}, () => {});
    await settle();
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: 'https://cfbetterui.decastrofelipe.com/en/whats-new#v2.3' });
  });

  it('ignores other messages', async () => {
    const { chrome, fire } = fakeChrome();
    startBackground(/** @type {any} */ (chrome));
    await fire('message', { type: 'something-else' }, {}, () => {});
    expect(chrome.tabs.create).not.toHaveBeenCalled();
  });
});

describe('manifest', () => {
  const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'extension', 'manifest.json'), 'utf8'));
  it('runs the background as a module service worker', () => {
    expect(manifest.background).toEqual({ service_worker: 'background.js', type: 'module' });
  });
  it('asks for no permission that Chrome warns about beyond the two Cifra Club hosts (spotify-song-lists D1)', () => {
    // sidePanel and scripting show no warning; hosts come only from the content scripts' matches.
    expect(manifest.permissions).toEqual(['storage', 'sidePanel', 'scripting']);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.optional_permissions).toBeUndefined();
    const required = new Set(manifest.content_scripts.flatMap((/** @type {any} */ c) => c.matches));
    expect([...required]).toEqual(['https://www.cifraclub.com.br/*', 'https://www.cifraclub.com/*']);
  });

  it('asks for Spotify only when the user turns it on; Cifra Club\'s search needs no host access (it allows any origin)', () => {
    expect(manifest.optional_host_permissions).toEqual(['https://open.spotify.com/*']);
  });

  it('declares no side panel, so it is not offered before the feature is on (D5)', () => {
    expect(manifest.side_panel).toBeUndefined();
  });

  it('lets the Spotify script load its modules (D2)', () => {
    const [entry] = manifest.web_accessible_resources;
    expect(entry.resources).toEqual(['src/*.js']);
    expect(entry.matches).toEqual(['https://www.cifraclub.com.br/*', 'https://www.cifraclub.com/*', 'https://open.spotify.com/*']);
  });
});
