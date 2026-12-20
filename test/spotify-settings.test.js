import { describe, it, expect } from 'vitest';
import { createFakeStorageArea } from './fake-storage.js';
import { createSpotifySettings, SPOTIFY_SETTINGS_KEY, SPOTIFY_DEFAULTS } from '../extension/src/spotify-settings.js';

describe('Spotify settings (spotify-song-lists D8)', () => {
  it('are off until chosen', async () => {
    expect(SPOTIFY_DEFAULTS).toEqual({ mark: false, follow: false });
    expect(await createSpotifySettings(createFakeStorageArea()).get()).toEqual(SPOTIFY_DEFAULTS);
  });

  it('keep a change and leave the other setting as it was', async () => {
    const area = createFakeStorageArea({ [SPOTIFY_SETTINGS_KEY]: { mark: false, follow: true } });
    const settings = createSpotifySettings(area);
    await settings.set({ mark: true });
    expect(area.data[SPOTIFY_SETTINGS_KEY]).toEqual({ mark: true, follow: true });
    expect(await settings.get()).toEqual({ mark: true, follow: true });
  });

  it('drop malformed values instead of failing', async () => {
    const area = createFakeStorageArea({ [SPOTIFY_SETTINGS_KEY]: { mark: 'yes', follow: 1, extra: true } });
    expect(await createSpotifySettings(area).get()).toEqual(SPOTIFY_DEFAULTS);
  });
});

describe('Spotify settings: changes from another page', () => {
  it('tell listeners the new settings', async () => {
    const area = createFakeStorageArea();
    const settings = createSpotifySettings(area);
    /** @type {any[]} */
    const seen = [];
    settings.onChange((s) => seen.push(s));
    await area.externalSet({ [SPOTIFY_SETTINGS_KEY]: { mark: true, follow: false } });
    await area.externalSet({ other: 1 });
    expect(seen).toEqual([{ mark: true, follow: false }]);
  });
});
