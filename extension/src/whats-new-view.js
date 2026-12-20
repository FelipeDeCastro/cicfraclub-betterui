// @ts-check
// The "Novidades" page (release-notes, design D5): a section per new feature, with a still and up to three steps.
import { NEWS, displayVersion } from './release-notes.js';
import { credit } from './author.js';
import { createPixSupport } from './pix-widget.js';

export const REVIEWS_URL = 'https://chromewebstore.google.com/detail/cifraclub-better-ui/odmhdbeejmcijacbhgpnjcgomdiclcmb/reviews';
export const SOURCE_URL = 'https://github.com/FelipeDeCastro/cicfraclub-betterui';

/** Message-key prefix of each feature's section. @type {Record<import('./release-notes.js').Feature, string>} */
const SECTION = { spotify: 'whatsNewSpotify' };
const MAX_STEPS = 3;

/**
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {(Node | string | null)[]} [children]
 */
function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) if (c) el.append(c);
  return el;
}

/**
 * @param {{
 *   root: HTMLElement,
 *   t: (key: string, subs?: string | string[]) => string,
 *   store: import('./news-store.js').NewsStore,
 *   iconUrl?: string,
 * }} options
 */
export function renderWhatsNew({ root, t, store, iconUrl }) {
  const external = (/** @type {string} */ href, /** @type {string} */ text, cls = '') =>
    h('a', { href, target: '_blank', rel: 'noopener noreferrer', ...(cls ? { class: cls } : {}) }, [text]);

  const header = h('header', { class: 'header' }, [
    iconUrl ? h('img', { class: 'header__icon', src: iconUrl, alt: '', width: '40', height: '40' }) : null,
    h('div', {}, [
      h('p', { class: 'header__name' }, [t('extName')]),
      h('h1', {}, [t('newsTitle', displayVersion(NEWS.version))]),
      credit(document, t),
    ]),
  ]);

  const sections = NEWS.features.map((feature) => {
    const key = SECTION[feature];
    const steps = Array.from({ length: MAX_STEPS }, (_, i) => t(`${key}Step${i + 1}`)).filter(Boolean);
    return h('section', { class: 'feature', id: feature, 'data-feature': feature, 'aria-labelledby': `feature-${feature}` }, [
      h('div', { class: 'feature__text' }, [
        h('h2', { id: `feature-${feature}` }, [t(`${key}Title`)]),
        h('p', {}, [t(`${key}Text`)]),
        h('ol', { class: 'steps' }, steps.map((s) => h('li', {}, [s]))),
      ]),
      h('figure', { class: 'feature__media' }, [
        h('img', { src: `whats-new/${feature}.webp`, alt: t(`${key}Alt`), loading: 'lazy' }),
      ]),
    ]);
  });

  const footer = h('footer', { class: 'footer' }, [
    h('p', { class: 'tip' }, [t('whatsNewTip')]),
    external(REVIEWS_URL, t('whatsNewRate'), 'rate'),
    createPixSupport(document, t),
    h('p', { class: 'small' }, [t('whatsNewUnofficial'), ' · ', external(SOURCE_URL, t('whatsNewSource'))]),
  ]);

  root.replaceChildren(header, ...sections, footer);
  // "Experimentar agora" opens the page at a feature (whats-new.html#spotify); the sections exist only now.
  const target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  target?.scrollIntoView?.();
  store.markSeen().catch(() => {}); // opening the page counts as seeing the news (design D3)
}
