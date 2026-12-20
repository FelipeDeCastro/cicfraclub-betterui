// @ts-check
// The background's work (release-notes, design D2): news after an update, the badge, opening "Novidades".
import { NEWS, NEWS_KEY, OPEN_WHATS_NEW, hasNews } from './release-notes.js';

const BADGE_COLOR = '#ff6600';

/** @typedef {typeof globalThis.chrome} Chrome */

/** @param {Chrome} chrome */
export function startBackground(chrome) {
  const local = chrome.storage.local;
  /** @returns {Promise<import('./news-store.js').StoredNews | undefined>} */
  const readNews = async () => /** @type {any} */ (await local.get(NEWS_KEY))[NEWS_KEY];
  const showBadge = async () => {
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
    await chrome.action.setBadgeText({ text: chrome.i18n.getMessage('newsBadge') });
  };

  chrome.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
    const { version } = chrome.runtime.getManifest();
    if (reason !== 'update' || !hasNews(previousVersion, version)) return;
    await local.set({ [NEWS_KEY]: { version, seen: false, cardShown: false } });
    await showBadge();
  });

  // The badge isn't kept across browser restarts.
  chrome.runtime.onStartup.addListener(async () => {
    const news = await readNews();
    if (news && !news.seen && !news.badgeCleared) await showBadge();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const news = /** @type {any} */ (changes[NEWS_KEY]?.newValue);
    if (news?.seen || news?.badgeCleared) chrome.action.setBadgeText({ text: '' });
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== OPEN_WHATS_NEW) return;
    (async () => {
      const news = await readNews();
      if (news) await local.set({ [NEWS_KEY]: { ...news, seen: true } });
      // At a feature's section for "Experimentar agora"; only the release's own features.
      const section = NEWS.features.find((f) => f === message.section);
      await chrome.tabs.create({ url: chrome.runtime.getURL(section ? `whats-new.html#${section}` : 'whats-new.html') });
    })();
  });
}
