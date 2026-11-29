// @ts-check
// The news state in chrome.storage.local, shared by the popup, the page card and the "Novidades" page
// (release-notes, design D3). The background writes it first, after an update.
import { NEWS_KEY } from './release-notes.js';

/** @typedef {import('./release-notes.js').NewsState & { badgeCleared?: boolean }} StoredNews */
/** @typedef {ReturnType<typeof createNewsStore>} NewsStore */

/** @param {{ get(key: string): Promise<Record<string, unknown>>, set(items: Record<string, unknown>): Promise<void> }} area */
export function createNewsStore(area) {
  /** @returns {Promise<StoredNews | undefined>} */
  const get = async () => /** @type {any} */ (await area.get(NEWS_KEY))[NEWS_KEY];
  /** @param {Partial<StoredNews>} patch */
  const update = async (patch) => {
    const news = await get();
    if (news) await area.set({ [NEWS_KEY]: { ...news, ...patch } });
  };
  return {
    get,
    /** News to show: there is some, and it hasn't been seen. */
    unseen: async () => {
      const news = await get();
      return news && !news.seen ? news : undefined;
    },
    markSeen: () => update({ seen: true }),
    markCardShown: () => update({ cardShown: true }),
    /** The popup was opened: the badge goes, the news stays unseen. */
    clearBadge: () => update({ badgeCleared: true }),
  };
}
