// @ts-check
// What's new, for users updating into this release (release-notes, design D1).
// Read by the badge, the popup card, the page card and the "Novidades" page.

/** @typedef {'columns' | 'shapes' | 'key'} Feature */

/**
 * The release with news and the features it announces, in order. 2.2 is the first 2.x release on the Chrome Web
 * Store (users update from 1.0.10), so it announces everything 2.x brings.
 */
export const NEWS = Object.freeze({ version: '2.2.0', features: /** @type {Feature[]} */ (['columns', 'shapes', 'key']) });

/** Compares dotted versions numerically ('2.10' > '2.9'; '2.1' equals '2.1.0'). @param {string} a @param {string} b */
export function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * True when an update crosses into the release with news.
 * @param {string | undefined} previousVersion @param {string} currentVersion
 */
export function hasNews(previousVersion, currentVersion) {
  if (!previousVersion) return false;
  return compareVersions(previousVersion, NEWS.version) < 0 && compareVersions(currentVersion, NEWS.version) >= 0;
}

/** @typedef {{ version: string, seen: boolean, cardShown: boolean }} NewsState stored in chrome.storage.local `news` */
export const NEWS_KEY = 'news';
export const OPEN_WHATS_NEW = 'open-whats-new';

/** The version as people say it: '2.1.0' → '2.1', '2.1.3' stays. @param {string} version */
export const displayVersion = (version) => version.replace(/\.0$/, '');

/** The message key of each feature's one-line description. @type {Record<Feature, string>} */
export const FEATURE_LINE = { columns: 'newsFeatureColumns', shapes: 'newsFeatureShapes', key: 'newsFeatureKey' };
