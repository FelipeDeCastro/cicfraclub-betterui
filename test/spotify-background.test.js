// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { createFakeStorageArea } from './fake-storage.js';
import { STORAGE_KEY } from '../extension/src/prefs.js';
import { SPOTIFY_SETTINGS_KEY } from '../extension/src/spotify-settings.js';
import { OPEN, LOOKUP, PLAYING, PANEL_SONG_KEY, KEY_STEP, STEP } from '../extension/src/spotify-messages.js';
import { startSpotifyMessages } from '../extension/src/spotify-background.js';

const TRACK = { title: 'Pais e Filhos', artists: ['Legião Urbana'] };
const tab = { id: 7, windowId: 3 };
const flush = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); };

function setup({ enabled = true, follow = false, stepAnswer = /** @type {any} */ ({ ok: true, track: TRACK }) } = {}) {
  /** @type {string[]} */
  const order = [];
  const session = createFakeStorageArea();
  const sync = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled, split: null, height: null, width: null } });
  const local = createFakeStorageArea({ [SPOTIFY_SETTINGS_KEY]: { mark: false, follow } });
  /** @type {Function[]} */
  const listeners = [];
  const chrome = {
    runtime: { onMessage: { addListener: (/** @type {Function} */ l) => listeners.push(l) } },
    sidePanel: { open: vi.fn(() => { order.push('open'); return Promise.resolve(); }) },
    storage: { session, sync, local },
    tabs: { sendMessage: vi.fn(async () => { order.push('step'); return stepAnswer; }) },
  };
  const lookup = vi.fn(async () => ({ kind: 'match', matches: [], others: [] }));
  startSpotifyMessages(/** @type {any} */ (chrome), { lookup });
  /** @param {any} message @param {any} [sender] */
  const send = (message, sender = { tab }) => new Promise((resolve) => {
    let async = false;
    for (const l of listeners) {
      const r = l(message, sender, resolve);
      if (r === true) async = true;
    }
    if (!async) resolve(undefined);
  });
  return { chrome, session, sync, order, lookup, send };
}

describe('background: Spotify messages (spotify-song-lists D3, D5)', () => {
  it('opens the panel within the click, before anything is awaited, then shows the song there', async () => {
    const s = setup();
    const storeSet = s.session.set.bind(s.session);
    s.session.set = async (items) => { s.order.push('store'); return storeSet(items); };
    await s.send({ type: OPEN, track: TRACK });
    await flush();
    expect(s.chrome.sidePanel.open).toHaveBeenCalledWith({ windowId: 3 });
    expect(s.order).toEqual(['open', 'store']);
    expect(s.session.data[PANEL_SONG_KEY]).toMatchObject({ track: TRACK, tabId: 7 });
  });

  it('looks songs up for the Spotify script and the panel, the panel\'s first', async () => {
    const s = setup();
    expect(await s.send({ type: LOOKUP, track: TRACK })).toMatchObject({ kind: 'match' });
    expect(s.lookup).toHaveBeenLastCalledWith(TRACK, { urgent: false });
    await s.send({ type: LOOKUP, track: TRACK, urgent: true }, { url: 'chrome-extension://id/panel.html' });
    expect(s.lookup).toHaveBeenLastCalledWith(TRACK, { urgent: true });
  });

  it('searches nothing while the extension is paused', async () => {
    const s = setup({ enabled: false });
    expect(await s.send({ type: LOOKUP, track: TRACK, urgent: true })).toEqual({ kind: 'paused' });
    expect(s.lookup).not.toHaveBeenCalled();
  });

  it('follows what is playing only when following is on', async () => {
    const off = setup();
    await off.send({ type: PLAYING, track: TRACK });
    await flush();
    expect(off.session.data[PANEL_SONG_KEY]).toBeUndefined();
    const on = setup({ follow: true });
    await on.send({ type: PLAYING, track: TRACK });
    await flush();
    expect(on.session.data[PANEL_SONG_KEY]).toMatchObject({ track: TRACK, tabId: 7, followed: true });
  });

  it.each([
    ['no title', { title: '', artists: ['A'] }],
    ['no artist', { title: 'T', artists: [] }],
    ['not text', { title: 1, artists: ['A'] }],
    ['too long', { title: 'x'.repeat(400), artists: ['A'] }],
  ])('ignores a song with %s', async (_label, track) => {
    const s = setup();
    expect(await s.send({ type: LOOKUP, track })).toBeUndefined();
    await s.send({ type: OPEN, track });
    expect(s.lookup).not.toHaveBeenCalled();
    expect(s.chrome.sidePanel.open).not.toHaveBeenCalled();
  });

  it('ignores other messages, and opens nothing for a message that isn\'t from a tab', async () => {
    const s = setup();
    expect(await s.send({ type: 'open-whats-new' })).toBeUndefined();
    await s.send({ type: OPEN, track: TRACK }, {});
    expect(s.chrome.sidePanel.open).not.toHaveBeenCalled();
  });
});

describe('background: keys on Spotify (spotify-song-lists D11)', () => {
  it('opens the panel within the key press, then steps that tab and shows its answer', async () => {
    const s = setup();
    await s.send({ type: KEY_STEP, dir: 1 });
    await flush();
    expect(s.order.slice(0, 2)).toEqual(['open', 'step']);
    expect(s.chrome.sidePanel.open).toHaveBeenCalledWith({ windowId: 3 });
    expect(s.chrome.tabs.sendMessage).toHaveBeenCalledWith(7, { type: STEP, dir: 1 });
    expect(s.session.data[PANEL_SONG_KEY]).toMatchObject({ track: TRACK, tabId: 7 });
  });

  it('leaves the panel\'s song when the list is gone', async () => {
    const s = setup({ stepAnswer: { ok: false, reason: 'gone' } });
    await s.send({ type: KEY_STEP, dir: -1 });
    await flush();
    expect(s.chrome.sidePanel.open).toHaveBeenCalled();
    expect(s.session.data[PANEL_SONG_KEY]).toBeUndefined();
  });

  it('ignores anything but a step from a tab', async () => {
    const s = setup();
    await s.send({ type: KEY_STEP, dir: 2 });
    await s.send({ type: KEY_STEP, dir: 1 }, {});
    await flush();
    expect(s.chrome.sidePanel.open).not.toHaveBeenCalled();
  });
});
