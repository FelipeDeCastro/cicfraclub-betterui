// @ts-check
// The background's work (release-notes, design D2): news after an update, the badge, opening the website's release history.
import { NEWS, NEWS_KEY, OPEN_WHATS_NEW, displayVersion, hasNews } from './release-notes.js';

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
      // On the website, in the extension's own language. "Experimentar agora" names a feature and lands on its
      // release; the website gives each release the id v<version> (whats-new-on-website, design D1).
      const page = chrome.i18n.getMessage('whatsNewUrl');
      const known = NEWS.features.some((f) => f === message.section);
      await chrome.tabs.create({ url: known ? `${page}#v${displayVersion(NEWS.version)}` : page });
    })();
  });
}
