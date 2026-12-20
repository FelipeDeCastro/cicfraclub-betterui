// @ts-check
// Spotify lists' own switches (spotify-song-lists D8): "show which songs have chords" (mark) and "follow".
// Kept in chrome.storage.local, per computer like the access itself; never synced.

export const SPOTIFY_SETTINGS_KEY = 'spotifyLists';
/** @typedef {{ mark: boolean, follow: boolean }} SpotifySettings */
/** @type {Readonly<SpotifySettings>} */
export const SPOTIFY_DEFAULTS = Object.freeze({ mark: false, follow: false });

/** @param {unknown} raw @returns {SpotifySettings} */
function normalize(raw) {
  const r = /** @type {Record<string, unknown>} */ (raw && typeof raw === 'object' ? raw : {});
  return { mark: r.mark === true, follow: r.follow === true };
}

/** @param {{ get: (key: string) => Promise<Record<string, any>>, set: (items: Record<string, any>) => Promise<void> }} area */
export function createSpotifySettings(area) {
  const get = async () => normalize((await area.get(SPOTIFY_SETTINGS_KEY))[SPOTIFY_SETTINGS_KEY]);
  return {
    get,
    /** @param {Partial<SpotifySettings>} patch */
    async set(patch) {
      await area.set({ [SPOTIFY_SETTINGS_KEY]: { ...(await get()), ...patch } });
    },
  };
}
