// @ts-check
// The side panel's controls inside Cifra Club's page (spotify-song-lists D10), in the panel's frame only.
// Built from the site's own nodes, so they look and behave like its controls:
// - desktop layout: rows in the sidebar (following, new tab, versions), cloned from its "Capotraste" row, so they
//   follow it when collapsed; previous and next drawn like the site's own list arrows.
// - narrow layout: "Seguir" and "Nova aba" in the bottom bar where "Tom" and "Mídia" were (both stay in "Opções"),
//   the same rows in "Opções", and the arrows floating above the bar.
// The panel page decides everything; this only draws and reports what the user pressed. Whatever the site changes
// is put back on the next mutation; with none of its hooks, nothing is added (the panel shows its own bar then).
// "," and "." step the panel from here too (D11).

/** @typedef {{ label: string, artist: string, url: string }} Version */
/** @typedef {{ follow: boolean, versions: Version[], shown: string }} PanelState */
/** @typedef {{ type: 'step', dir: 1 | -1 } | { type: 'follow', on: boolean } | { type: 'openTab', url: string } | { type: 'version', url: string } | { type: 'placed' }} FrameMessage */
/** @typedef {ReturnType<typeof panelLabels>} Labels */
import { listenStepKeys } from './step-keys.js';

const LABELS = {
  pt: {
    follow: 'Seguir o que está tocando', followShort: 'Seguir', openTab: 'Abrir em nova aba', openTabShort: 'Nova aba',
    versions: 'Versões', prev: 'Música anterior', next: 'Próxima música',
  },
  en: {
    follow: 'Follow what\'s playing', followShort: 'Follow', openTab: 'Open in a new tab', openTabShort: 'New tab',
    versions: 'Versions', prev: 'Previous song', next: 'Next song',
  },
};

/** Labels in the page's language, so they read like the site's own. @param {string} lang */
export function panelLabels(lang) {
  return /^pt\b/i.test(lang) ? LABELS.pt : LABELS.en;
}

const MARK = 'data-cbu-control';
const HIDDEN = 'data-cbu-hidden';
const BAR = 'nav[data-chord-tools][data-floating] [data-menu-tools] ul';
/** The site's bar items that ours replace, by icon: "Tom" and "Mídia". */
const REPLACED = { moreLess: 'follow', playCards: 'open-tab' };
const ICONS = { follow: 'spotify', 'open-tab': 'externalLink', versions: 'musicalNoteList' };

/**
 * @param {{ doc: Document, labels: Labels, send: (message: FrameMessage) => void }} options
 */
export function startPanelControls({ doc, labels, send }) {
  const win = /** @type {Window} */ (doc.defaultView);
  /** @type {PanelState} */
  let state = { follow: false, versions: [], shown: '' };
  let placed = false;

  /** @param {Element} el @param {string} icon */
  const setIcon = (el, icon) => el.querySelector('[data-icon]')?.setAttribute('data-icon', icon);
  /** @param {Element} el */
  const mark = (el) => { el.setAttribute(MARK, ''); return el; };

  const follow = () => send({ type: 'follow', on: !state.follow });
  const openTab = () => send({ type: 'openTab', url: win.location.href });

  /**
   * A row cloned from one of the site's (li > button#id > icon, div > p label, span value).
   * @param {Element} ref @param {'follow' | 'open-tab' | 'versions'} kind
   */
  function makeRow(ref, kind) {
    const li = /** @type {HTMLElement} */ (mark(/** @type {Element} */ (ref.cloneNode(true))));
    const old = /** @type {HTMLElement} */ (li.querySelector('button, a'));
    const button = doc.createElement('button');
    for (const attr of old.attributes) if (attr.name === 'class') button.setAttribute('class', attr.value);
    button.append(...old.childNodes);
    old.replaceWith(button);
    button.type = 'button';
    button.id = `cbu-${kind}`;
    button.setAttribute('data-cbu-row', kind);
    const label = labels[kind === 'open-tab' ? 'openTab' : kind];
    setIcon(button, ICONS[kind]);
    const text = button.querySelector(':scope > div > p');
    if (text) {
      text.textContent = label;
      text.parentElement?.replaceChildren(text);
    }
    const tooltip = button.querySelector('[id$="-tooltip"]');
    if (tooltip) {
      tooltip.id = `${button.id}-tooltip`;
      const span = tooltip.querySelector('span') ?? tooltip;
      span.textContent = label;
    }
    if (kind === 'follow') button.addEventListener('click', follow);
    if (kind === 'open-tab') button.addEventListener('click', openTab);
    if (kind === 'versions') {
      const select = doc.createElement('select');
      select.setAttribute('aria-label', label);
      select.setAttribute('data-cbu-versions', '');
      select.addEventListener('change', () => send({ type: 'version', url: select.value }));
      button.append(select);
    }
    paintRow(button);
    return li;
  }

  /** @param {HTMLElement} button */
  function paintRow(button) {
    const kind = button.getAttribute('data-cbu-row');
    const value = button.querySelector(':scope > span');
    const valueText = value?.querySelector('p');
    const valueIcon = value?.querySelector('[data-icon]');
    if (kind === 'follow') {
      button.setAttribute('aria-pressed', String(state.follow));
      valueText?.remove();
      valueIcon?.setAttribute('data-icon', state.follow ? 'checkbox-fill' : 'checkbox');
    } else if (kind === 'open-tab') {
      valueText?.remove();
      valueIcon?.remove();
    } else if (kind === 'versions') {
      const shown = state.versions.find((v) => v.url === state.shown) ?? state.versions[0];
      if (valueText) valueText.textContent = shown?.artist ?? '';
      const select = /** @type {HTMLSelectElement} */ (button.querySelector('select'));
      const urls = state.versions.map((v) => v.url).join('\n');
      if (select.dataset.urls !== urls) {
        select.replaceChildren(...state.versions.map((v) => new Option(v.label, v.url)));
        select.dataset.urls = urls;
      }
      if (shown) select.value = shown.url;
    }
  }

  /** The rows group, before the site's key/capo group, in the sidebar or the "Opções" sheet. @param {Element} scope */
  function placeRows(scope) {
    const capo = scope.querySelector('#capo')?.closest('li');
    const group = capo?.parentElement;
    if (!capo || !group) return false;
    const wanted = /** @type {('follow' | 'open-tab' | 'versions')[]} */ (['follow', 'open-tab', ...(state.versions.length > 1 ? ['versions'] : [])]);
    let ours = group.previousElementSibling;
    const tooltips = !!capo.querySelector('[id$="-tooltip"]');
    const current = ours?.hasAttribute(MARK) ? [...ours.querySelectorAll('[data-cbu-row]')].map((b) => b.getAttribute('data-cbu-row')) : null;
    const sameTooltips = !!ours?.querySelector('[id$="-tooltip"]') === tooltips;
    if (!ours || !current || current.join() !== wanted.join() || !sameTooltips) {
      if (ours?.hasAttribute(MARK)) ours.remove();
      const fresh = mark(/** @type {Element} */ (group.cloneNode(false)));
      fresh.append(...wanted.map((kind) => makeRow(capo, kind)));
      group.before(fresh);
      ours = fresh;
    }
    for (const b of ours.querySelectorAll('[data-cbu-row]')) paintRow(/** @type {HTMLElement} */ (b));
    return true;
  }

  /** "Seguir" and "Nova aba" in place of "Tom" and "Mídia". @param {Element} bar */
  function placeBar(bar) {
    let done = false;
    for (const [icon, kind] of Object.entries(REPLACED)) {
      const theirs = /** @type {HTMLElement | undefined} */ (bar.querySelector(`:scope > li:not([${MARK}]) [data-icon="${icon}"]`)?.closest('li') ?? undefined);
      if (!theirs) continue;
      theirs.hidden = true;
      theirs.setAttribute(HIDDEN, '');
      let ours = /** @type {HTMLElement | null} */ (theirs.nextElementSibling);
      if (ours?.getAttribute('data-cbu-bar') !== kind) {
        bar.querySelector(`[data-cbu-bar="${kind}"]`)?.remove();
        ours = /** @type {HTMLElement} */ (mark(/** @type {Element} */ (theirs.cloneNode(true))));
        ours.hidden = false;
        ours.removeAttribute(HIDDEN);
        ours.setAttribute('data-cbu-bar', kind);
        setIcon(ours, ICONS[/** @type {'follow' | 'open-tab'} */ (kind)]);
        const span = ours.querySelector('span');
        if (span) span.textContent = kind === 'follow' ? labels.followShort : labels.openTabShort;
        const old = /** @type {HTMLElement} */ (ours.querySelector('button'));
        const button = /** @type {HTMLButtonElement} */ (old.cloneNode(true)); // drops nothing but listeners
        old.replaceWith(button);
        button.type = 'button';
        button.addEventListener('click', kind === 'follow' ? follow : openTab);
        theirs.after(ours);
      }
      if (kind === 'follow') ours.querySelector('button')?.setAttribute('aria-pressed', String(state.follow));
      done = true;
    }
    return done;
  }

  /** Previous and next, like the site's list arrows. @param {'desktop' | 'narrow'} layout @param {Element} parent */
  function placeArrows(layout, parent) {
    let arrows = doc.querySelector('[data-cbu-arrows]');
    if (arrows && (arrows.getAttribute('data-cbu-arrows') !== layout || arrows.parentElement !== parent)) {
      arrows.remove();
      arrows = null;
    }
    if (arrows) return true;
    const icon = doc.querySelector(`[data-icon][data-size="24"]:not([${MARK}] *)`);
    if (!icon) return false;
    arrows = doc.createElement('div');
    arrows.setAttribute('data-cbu-arrows', layout);
    arrows.setAttribute(MARK, '');
    for (const dir of /** @type {const} */ ([-1, 1])) {
      const button = doc.createElement('button');
      button.type = 'button';
      if (dir === -1) button.setAttribute('data-prev', '');
      const label = dir === -1 ? labels.prev : labels.next;
      button.setAttribute('aria-label', label);
      button.title = label;
      const inner = doc.createElement('div');
      const glyph = /** @type {Element} */ (icon.cloneNode(true));
      glyph.setAttribute('data-icon', 'arrowNext-fill');
      inner.append(glyph);
      button.append(inner);
      button.addEventListener('click', () => send({ type: 'step', dir }));
      arrows.append(button);
    }
    parent.prepend(arrows);
    return true;
  }

  /** Over the song, as the site centres its own list arrows, not over the whole frame. */
  function centreArrows() {
    const arrows = /** @type {HTMLElement | null} */ (doc.querySelector('[data-cbu-arrows="desktop"]'));
    const song = doc.querySelector('[data-chord-container]');
    if (!arrows || !song) return;
    const box = song.getBoundingClientRect();
    if (box.width) arrows.style.setProperty('--cbu-arrows-x', `${Math.round(box.left + box.width / 2)}px`);
  }
  win.addEventListener('resize', centreArrows);
  const stopKeys = listenStepKeys(win, (dir) => { send({ type: 'step', dir }); return true; });

  let applying = false;
  function apply() {
    applying = true;
    try {
      const bar = doc.querySelector(BAR);
      const sidebarRows = doc.querySelector('aside #capo') ? placeRows(/** @type {Element} */ (doc.querySelector('aside'))) : false;
      const sheet = doc.querySelector('#song-sheet-root');
      if (sheet?.querySelector('#capo')) placeRows(sheet);
      const barDone = bar ? placeBar(bar) : false;
      const nav = bar?.closest('nav');
      let arrowsDone = false;
      if (nav && barDone) arrowsDone = placeArrows('narrow', nav);
      else if (sidebarRows) {
        arrowsDone = placeArrows('desktop', doc.body);
        centreArrows();
      }
      else doc.querySelector('[data-cbu-arrows]')?.remove();
      if (!placed && (sidebarRows || barDone) && arrowsDone) {
        placed = true;
        send({ type: 'placed' });
      }
    } finally {
      applying = false;
    }
  }

  let queued = false;
  const observer = new MutationObserver(() => {
    if (applying || queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      apply();
      observer.takeRecords(); // our own changes
    });
  });
  observer.observe(doc.documentElement, { childList: true, subtree: true });
  apply();
  observer.takeRecords();

  return {
    /** @param {PanelState} next */
    update(next) {
      state = next;
      apply();
      observer.takeRecords();
    },
    stop() {
      observer.disconnect();
      win.removeEventListener('resize', centreArrows);
      stopKeys();
      for (const el of doc.querySelectorAll(`[${MARK}]`)) el.remove();
      for (const el of doc.querySelectorAll(`[${HIDDEN}]`)) {
        /** @type {HTMLElement} */ (el).hidden = false;
        el.removeAttribute(HIDDEN);
      }
    },
  };
}
