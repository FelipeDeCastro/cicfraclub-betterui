import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFakeStorageArea } from './fake-storage.js';
import { makeT } from './i18n.js';
import { STORAGE_KEY } from '../extension/src/prefs.js';
import { SPOTIFY_SETTINGS_KEY } from '../extension/src/spotify-settings.js';
import { PORT_NAME } from '../extension/src/spotify-access.js';
import { STEP, NOW } from '../extension/src/spotify-messages.js';
import { start } from '../extension/src/spotify-main.js';

const fixture = (/** @type {string} */ name) => readFileSync(join(import.meta.dirname, 'fixtures', 'spotify', `${name}.html`), 'utf8');
const icons = () => document.querySelectorAll('.cbu-chords');
const settle = async () => { for (let i = 0; i < 5; i++) await vi.advanceTimersByTimeAsync(200); };

/** The Chrome APIs the Spotify script uses. */
function fakeChrome({ enabled = true, mark = false } = {}) {
  const sync = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled, split: null, height: null, width: null } });
  const local = createFakeStorageArea({ [SPOTIFY_SETTINGS_KEY]: { mark, follow: false } });
  /** @type {any[]} */
  const ports = [];
  /** @type {Function[]} */
  const onMessage = [];
  const chrome = {
    storage: { sync, local },
    i18n: { getMessage: makeT('pt_BR') },
    runtime: {
      id: 'abc',
      sendMessage: vi.fn(async () => undefined),
      onMessage: { addListener: (/** @type {Function} */ l) => onMessage.push(l) },
      connect: vi.fn((/** @type {{ name: string }} */ { name }) => {
        /** @type {Function[]} */
        const messageListeners = [];
        /** @type {Function[]} */
        const disconnectListeners = [];
        const port = {
          name,
          onMessage: { addListener: (/** @type {Function} */ l) => messageListeners.push(l) },
          onDisconnect: { addListener: (/** @type {Function} */ l) => disconnectListeners.push(l) },
          disconnect: vi.fn(),
          /** The background posting. @param {any} m */ post: (m) => messageListeners.forEach((l) => l(m)),
          /** The background going away. */ drop: () => disconnectListeners.forEach((l) => l()),
        };
        ports.push(port);
        return port;
      }),
    },
  };
  /** A message from the panel. @param {any} message */
  const ask = (message) => new Promise((resolve) => {
    let answered = false;
    for (const l of onMessage) if (l(message, {}, (/** @type {any} */ r) => { answered = true; resolve(r); }) !== true && !answered) resolve(undefined);
  });
  return { chrome, sync, local, ports, ask };
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = fixture('playlist') + fixture('now-playing');
});

describe('the Spotify script (spotify-song-lists D1, D8)', () => {
  it('shows icons only while the background says the feature is on', async () => {
    const fake = fakeChrome();
    await start(/** @type {any} */ (fake.chrome), document);
    expect(fake.chrome.runtime.connect).toHaveBeenCalledWith({ name: PORT_NAME });
    await settle();
    expect(icons()).toHaveLength(0);
    fake.ports[0].post({ type: 'state', on: true });
    await settle();
    expect(icons()).toHaveLength(3); // two list rows and the now-playing bar
    fake.ports[0].post({ type: 'state', on: false });
    await settle();
    expect(icons()).toHaveLength(0);
  });

  it('hides the icons while the extension is paused, and shows them again', async () => {
    const fake = fakeChrome();
    await start(/** @type {any} */ (fake.chrome), document);
    fake.ports[0].post({ type: 'state', on: true });
    await settle();
    await fake.sync.externalSet({ [STORAGE_KEY]: { schema: 1, enabled: false, split: null, height: null, width: null } });
    await settle();
    expect(icons()).toHaveLength(0);
    await fake.sync.externalSet({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null } });
    await settle();
    expect(icons()).toHaveLength(3); // two list rows and the now-playing bar
  });

  it('starts paused when the extension is paused', async () => {
    const fake = fakeChrome({ enabled: false });
    await start(/** @type {any} */ (fake.chrome), document);
    fake.ports[0].post({ type: 'state', on: true });
    await settle();
    expect(icons()).toHaveLength(0);
  });

  it('connects again when the background restarts, and keeps the icons meanwhile', async () => {
    const fake = fakeChrome();
    await start(/** @type {any} */ (fake.chrome), document);
    fake.ports[0].post({ type: 'state', on: true });
    await settle();
    fake.ports[0].drop();
    await settle();
    expect(fake.chrome.runtime.connect).toHaveBeenCalledTimes(2);
    expect(icons()).toHaveLength(3); // two list rows and the now-playing bar
  });

  it('stops for good when the extension is gone (updated or removed under the page)', async () => {
    const fake = fakeChrome();
    await start(/** @type {any} */ (fake.chrome), document);
    fake.ports[0].post({ type: 'state', on: true });
    await settle();
    /** @type {any} */ (fake.chrome.runtime).id = undefined;
    fake.ports[0].drop();
    await settle();
    expect(icons()).toHaveLength(0);
    expect(fake.chrome.runtime.connect).toHaveBeenCalledTimes(1);
  });

  it('answers the panel\'s previous/next and "what is playing"', async () => {
    const fake = fakeChrome();
    await start(/** @type {any} */ (fake.chrome), document);
    fake.ports[0].post({ type: 'state', on: true });
    await settle();
    expect(await fake.ask({ type: NOW })).toEqual({ title: 'Song Playing', artists: ['Artist Playing'] });
    expect(await fake.ask({ type: STEP, dir: 1 })).toEqual({ ok: false, reason: 'gone' });
    expect(await fake.ask({ type: 'something-else' })).toBeUndefined();
  });

  it('follows the "show which songs have chords" switch', async () => {
    const fake = fakeChrome();
    class IO { observe() {} unobserve() {} disconnect() {} }
    /** @type {any} */ (globalThis).IntersectionObserver = IO;
    const observe = vi.spyOn(IO.prototype, 'observe');
    await start(/** @type {any} */ (fake.chrome), document);
    fake.ports[0].post({ type: 'state', on: true });
    await settle();
    expect(observe).not.toHaveBeenCalled();
    await fake.local.externalSet({ [SPOTIFY_SETTINGS_KEY]: { mark: true, follow: false } });
    await settle();
    expect(observe).toHaveBeenCalled();
    delete (/** @type {any} */ (globalThis)).IntersectionObserver;
  });
});
