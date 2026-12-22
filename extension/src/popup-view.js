// @ts-check
// The toolbar popup: what is remembered, in the site's own words; pause; forget (spec "Popup").
// While news is unseen, a card at the top says what's new (release-notes, spec "Card in the popup").
// Chords on Spotify: turned on and off with Chrome's optional access (spotify-song-lists D1, D9).
import { FEATURE_LINE, NEWS, displayVersion } from './release-notes.js';
import { credit } from './author.js';
import { createPixSupport } from './pix-widget.js';

/** @typedef {(key: string, subs?: string | string[]) => string} Translate */
/**
 * @typedef {{
 *   hasAccess: () => Promise<boolean>,
 *   request: () => Promise<boolean>,
 *   remove: () => Promise<boolean>,
 *   onAccessChange: (listener: (on: boolean) => void) => void,
 *   getMark: () => Promise<boolean>,
 *   setMark: (on: boolean) => Promise<void>,
 * }} SpotifyAccess
 * request must open Chrome's prompt synchronously: it is called first thing in the click handler.
 */

const SPLIT_MESSAGE = { none: 'popupSplitNone', normal: 'popupSplitNormal', fullscreen: 'popupSplitFullscreen' };

/**
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {(Node | string | null | false)[]} [children]
 */
function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) if (c) el.append(c);
  return el;
}

/**
 * @param {{
 *   root: HTMLElement, prefs: import('./prefs.js').PrefsStore, t: Translate, iconUrl?: string,
 *   shapes?: import('./shapes-store.js').ShapesStore,
 *   news?: { store: import('./news-store.js').NewsStore, openPage: () => void },
 *   splitStatus?: () => Promise<string | undefined>,
 *   spotify?: SpotifyAccess,
 * }} options
 * splitStatus: asks the active tab whether the site holds the split back (respect-split-ad-gate, design D6).
 */
export function mountPopup({ root, prefs, t, iconUrl, shapes, news, splitStatus, spotify }) {
  let justForgot = false;
  let heldBack = false;
  const pixSupport = createPixSupport(document, t);
  const loadSplitStatus = async () => {
    try {
      heldBack = (await splitStatus?.()) === 'held-back';
    } catch {
      heldBack = false; // not a Cifra Club tab, or the page has no extension running
    }
    if (heldBack) render();
  };
  /** @type {number | null} songs with remembered settings (null while counting) */
  let shapeSongs = null;
  let shapesForgotten = false;
  const countShapes = async () => {
    if (!shapes) return;
    shapeSongs = await shapes.count();
    render();
  };

  /** @type {import('./news-store.js').StoredNews | undefined} unseen news, once loaded */
  let unseenNews;
  const loadNews = async () => {
    unseenNews = await news?.store.unseen();
    if (!unseenNews) return;
    render();
    await news?.store.clearBadge(); // opening the popup clears the badge (spec "Badge until the popup is opened")
  };

  /** @type {boolean | null} whether Spotify lists are on, i.e. access is granted (null while reading) */
  let spotifyOn = null;
  let spotifyMark = false;
  const loadSpotify = async () => {
    if (!spotify) return;
    spotify.onAccessChange((on) => { spotifyOn = on; render(); });
    [spotifyOn, spotifyMark] = await Promise.all([spotify.hasAccess(), spotify.getMark()]);
    render();
  };

  /** The news card (release-notes, design D3). */
  function newsCard() {
    if (!news || !unseenNews) return null;
    const seeAll = h('button', { class: 'button button--primary', type: 'button' }, [t('newsSeeAll')]);
    seeAll.addEventListener('click', async () => {
      unseenNews = undefined;
      render();
      await news.store.markSeen();
      news.openPage();
    });
    const gotIt = h('button', { class: 'button', type: 'button' }, [t('newsGotIt')]);
    gotIt.addEventListener('click', async () => {
      unseenNews = undefined;
      render();
      await news.store.markSeen();
    });
    return h('section', { class: 'card card--news', 'aria-labelledby': 'news-title' }, [
      h('h2', { class: 'card__news-title', id: 'news-title' }, [t('newsTitle', displayVersion(NEWS.version))]),
      h('ul', { class: 'news-list' }, NEWS.features.map((f) => h('li', {}, [t(FEATURE_LINE[f])]))),
      h('div', { class: 'card__actions card__actions--row' }, [seeAll, gotIt]),
    ]);
  }

  /** Always there, so the release history can be found after the card is gone (whats-new-on-website, design D2). */
  function whatsNewLink() {
    if (!news) return null;
    const link = h('button', { class: 'link', type: 'button', 'data-whats-new': '' }, [t('popupWhatsNew')]);
    link.addEventListener('click', () => news.openPage());
    return link;
  }

  /** What is remembered per song: key, capo, tuning and chord shapes (remember-song-key, design D7). */
  function shapesSection() {
    if (!shapes || shapeSongs === null) return null;
    /** @type {(Node | null)[]} */
    const children = [h('h2', { class: 'card__label' }, [t('popupShapesTitle')])];
    if (shapeSongs > 0) {
      children.push(h('p', { class: 'card__value card__value--small' }, [
        shapeSongs === 1 ? t('popupShapesOne') : t('popupShapesMany', String(shapeSongs)),
      ]));
      children.push(h('p', { class: 'card__text' }, [t('popupShapesWhat')]));
      children.push(h('p', { class: 'card__note' }, [t('popupShapesCap')]));
      const forget = h('button', { class: 'button', type: 'button' }, [t('popupShapesForget')]);
      forget.addEventListener('click', async () => {
        await shapes?.forgetAll();
        shapesForgotten = true;
        await countShapes();
      });
      children.push(h('div', { class: 'card__actions' }, [forget]));
    } else {
      children.push(h('p', { class: 'card__text' }, [shapesForgotten ? t('popupShapesForgotten') : t('popupShapesNone')]));
    }
    return h('section', { class: 'card' + (prefs.current.enabled ? '' : ' is-muted') }, children);
  }

  /** Chords on Spotify (spotify-song-lists D9): what it does and sends, then on and off. */
  function spotifySection() {
    if (!spotify || spotifyOn === null) return null;
    const access = spotify;
    /** @type {(Node | null)[]} */
    const children = [h('h2', { class: 'card__label', id: 'spotify-title' }, [t('popupSpotifyTitle')])];
    if (!spotifyOn) {
      const turnOn = h('button', { class: 'button button--primary', type: 'button' }, [t('popupSpotifyTurnOn')]);
      // Chrome only shows its prompt from the click itself: nothing may be awaited before request().
      // The popup may close when the prompt opens; the background and onAccessChange do the rest.
      turnOn.addEventListener('click', () => { access.request().catch(() => {}); });
      children.push(
        h('p', { class: 'card__text' }, [t('popupSpotifyWhat')]),
        h('p', { class: 'card__text' }, [t('popupSpotifySends')]),
        h('div', { class: 'card__actions' }, [turnOn]),
        h('p', { class: 'card__note' }, [t('popupSpotifyPrompt')]),
      );
    } else {
      const mark = h('button', {
        class: 'switch switch--row', type: 'button', role: 'switch',
        'aria-checked': String(spotifyMark), 'aria-label': t('popupSpotifyMark'),
      }, [h('span', { class: 'switch__track', 'aria-hidden': 'true' }, [h('span', { class: 'switch__thumb' })]),
        h('span', { class: 'switch__text' }, [t('popupSpotifyMark')])]);
      mark.addEventListener('click', async () => {
        spotifyMark = !spotifyMark;
        render();
        await access.setMark(spotifyMark);
      });
      const turnOff = h('button', { class: 'button', type: 'button' }, [t('popupSpotifyTurnOff')]);
      turnOff.addEventListener('click', () => { access.remove().catch(() => {}); });
      children.push(
        h('p', { class: 'card__text' }, [t('popupSpotifyHowTo')]),
        mark,
        h('p', { class: 'card__note' }, [t('popupSpotifyMarkNote')]),
        h('div', { class: 'card__actions' }, [turnOff]),
      );
    }
    return h('section', { class: 'card' + (prefs.current.enabled ? '' : ' is-muted'), 'aria-labelledby': 'spotify-title', 'data-spotify': '' }, children);
  }

  function render() {
    const p = prefs.current;
    const toggle = /** @type {HTMLButtonElement} */ (h('button', {
      class: 'switch', type: 'button', role: 'switch',
      'aria-checked': String(p.enabled), 'aria-label': t('popupSwitchLabel'),
    }, [h('span', { class: 'switch__track', 'aria-hidden': 'true' }, [h('span', { class: 'switch__thumb' })]),
      h('span', { class: 'switch__text' }, [t(p.enabled ? 'popupOn' : 'popupOff')])]));
    toggle.addEventListener('click', () => { justForgot = false; prefs.setEnabled(!prefs.current.enabled); });

    const header = h('header', { class: 'header' }, [
      iconUrl ? h('img', { class: 'header__icon', src: iconUrl, alt: '', width: '28', height: '28' }) : null,
      h('h1', { class: 'header__title' }, [t('extName')]),
      toggle,
    ]);

    /** @type {(Node | null)[]} */
    const body = [newsCard()];
    if (!p.enabled) body.push(h('p', { class: 'note note--paused' }, [t('popupPausedNote')]));

    if (p.split == null) {
      body.push(h('section', { class: 'card card--empty' + (p.enabled ? '' : ' is-muted') }, [
        h('p', { class: 'card__title' }, [justForgot ? t('popupForgotten') : t('popupEmpty')]),
        h('p', { class: 'card__text' }, [t('popupHowTo')]),
      ]));
    } else {
      const forget = h('button', { class: 'button', type: 'button' }, [t('popupForget')]);
      forget.addEventListener('click', async () => { justForgot = true; await prefs.forget(); });
      const split = p.split;
      const sizes = split === 'none' ? null : h('p', { class: 'card__sizes' }, [
        t('popupHeight', p.height != null ? `${p.height}%` : t('popupSiteDefault')),
        h('span', { class: 'dot', 'aria-hidden': 'true' }, [' · ']),
        t('popupWidth', p.width != null ? `${p.width}%` : t('popupSiteDefault')),
      ]);
      const note = split === 'fullscreen' ? t('popupFullscreenNote') : split === 'none' ? t('popupNoneNote') : null;
      body.push(h('section', { class: 'card' + (p.enabled ? '' : ' is-muted'), 'aria-labelledby': 'remembered' }, [
        h('h2', { class: 'card__label', id: 'remembered' }, [t('popupRemembered')]),
        h('p', { class: 'card__menu' }, [t('popupSplitLabel')]),
        h('p', { class: 'card__value' }, [t(SPLIT_MESSAGE[split])]),
        sizes,
        note ? h('p', { class: 'card__note' }, [note]) : null,
        heldBack ? h('p', { class: 'card__note' }, [t('popupSplitHeldBack')]) : null,
        h('div', { class: 'card__actions' }, [forget]),
      ]));
      body.push(h('p', { class: 'hint' }, [t('popupChangeHint')]));
    }

    body.push(shapesSection());
    body.push(spotifySection());
    body.push(whatsNewLink());
    body.push(pixSupport);
    body.push(credit(document, t));
    root.replaceChildren(header, ...body.filter((n) => n !== null));
  }

  prefs.onChange(render);
  render();
  countShapes();
  loadNews();
  loadSplitStatus();
  loadSpotify();
}
