// @ts-check
// The side panel (spotify-song-lists D5, D7, D10; tasks 5.1, 5.2, 8.2): the song opened from Spotify, Cifra Club's own
// page for it in a frame, other results, "open in a new tab", previous/next in the Spotify list, and "follow what's
// playing". Those controls live inside Cifra Club's page (panel-controls.js, over a port); the header above the frame
// holds them only when there is no page to hold them, or the page didn't place them within FALLBACK_MS.
// Chrome APIs come in through the options, so this is tested without them (panel.js wires them).

import { listenStepKeys, listenTextKeys } from './step-keys.js';

/** @typedef {import('./match.js').Track} Track */
/** @typedef {import('./match.js').ScoredDoc} ScoredDoc */
/** @typedef {{ track: Track, tabId: number }} PanelSong */
/** @typedef {(key: string, subs?: string | string[]) => string} Translate */

/**
 * @param {string} tag @param {Record<string, string>} [attrs] @param {(Node | string | null)[]} [children]
 * @returns {HTMLElement}
 */
function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) if (c) el.append(c);
  return el;
}

const STEP_ICON = { '-1': 'M10 3 5 8l5 5', '1': 'm6 3 5 5-5 5' };
/** How long Cifra Club's page gets to place the controls before the panel shows its own bar. */
export const FALLBACK_MS = 3000;

/** @typedef {{ post: (message: any) => void, onMessage: (handler: (message: any) => void) => void, onDisconnect: (handler: () => void) => void }} FrameLink */

/**
 * @param {{
 *   root: HTMLElement, t: Translate,
 *   getSong: () => Promise<PanelSong | null>, onSong: (listener: (song: PanelSong | null) => void) => void,
 *   setSong: (song: PanelSong) => Promise<void>,
 *   lookup: (track: Track) => Promise<any>,
 *   step: (tabId: number, dir: 1 | -1) => Promise<{ ok: true, track: Track } | { ok: false, reason: 'end' | 'gone' }>,
 *   now: (tabId?: number) => Promise<PanelSong | null>,
 *   getFollow: () => Promise<boolean>, setFollow: (on: boolean) => Promise<void>,
 *   openTab?: (url: string) => void, onFrame?: (listener: (link: FrameLink) => void) => void, frameName?: string, ready?: Promise<unknown>,
 *   onTextKey?: (listener: (dir: 1 | -1) => void) => void,
 * }} options
 * onTextKey: "-" and "+" pressed on Spotify in this window.
 * ready: the panel has its size (panel-zoom.js); no page is loaded before, so it doesn't change layout while loading.
 */
export function mountPanel({ root, t, getSong, onSong, setSong, lookup, step, now, getFollow, setFollow, openTab: openInTab = () => {}, onFrame = () => {}, frameName = '', ready = Promise.resolve(), onTextKey = () => {} }) {
  /** @type {PanelSong | null} */
  let song = null;
  let run = 0;
  /** The page in the frame, while it is connected. @type {FrameLink | null} */
  let link = null;
  /** Whether that page placed the controls. */
  let placed = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let fallback;
  /** @type {{ label: string, artist: string, url: string }[]} */
  let choices = [];
  /** A note for the page, said once per song. @type {string | null} */
  let pendingNote = null;

  const stepButton = (/** @type {1 | -1} */ dir) => {
    const label = t(dir === 1 ? 'panelNext' : 'panelPrev');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', STEP_ICON[dir]);
    svg.append(path);
    const b = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'icon', 'data-step': String(dir), 'aria-label': label, title: label }));
    b.append(svg);
    b.disabled = true;
    b.addEventListener('click', () => walk(dir));
    return b;
  };
  const prev = stepButton(-1);
  const next = stepButton(1);
  const title = h('strong', { 'data-song-title': '' });
  const artists = h('span', { 'data-song-artists': '' });
  const follow = /** @type {HTMLInputElement} */ (h('input', { type: 'checkbox' }));
  const versions = /** @type {HTMLSelectElement} */ (h('select', { 'aria-label': t('panelVersions') }));
  versions.hidden = true;
  const openTab = /** @type {HTMLAnchorElement} */ (h('a', { 'data-open-tab': '', target: '_blank', rel: 'noopener noreferrer' }, [t('panelOpenTab')]));
  openTab.hidden = true;
  const note = h('p', { class: 'note', role: 'status' });
  note.hidden = true;
  const message = h('p', { class: 'message', role: 'status' });
  const retry = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'button' }, [t('panelRetry')]));
  retry.hidden = true;
  const frame = /** @type {HTMLIFrameElement} */ (h('iframe', { title: t('panelFrameTitle'), name: frameName, allow: 'fullscreen; autoplay; encrypted-media' }));
  frame.hidden = true;

  const header = h('header', {}, [
      h('div', { class: 'row' }, [prev, h('div', { class: 'song', 'aria-live': 'polite' }, [title, artists]), next]),
      h('div', { class: 'row tools' }, [h('label', {}, [follow, ` ${t('panelFollow')}`]), versions, openTab]),
      note,
  ]);
  header.hidden = true;
  root.replaceChildren(header, h('main', {}, [h('div', { class: 'message-box' }, [message, retry]), frame]));

  /** The header holds the controls only when the page can't: no page, or not placed in time. */
  const paintHeader = () => { header.hidden = !frame.hidden && (placed || fallback !== undefined); };
  const state = () => ({ type: 'state', follow: follow.checked, versions: choices, shown: frame.hidden ? '' : frame.src });
  const tellFrame = () => {
    if (!link) return;
    link.post(state());
    if (pendingNote) link.post({ type: 'note', text: pendingNote });
    pendingNote = null;
  };
  /** @param {string} text */
  const say = (text) => {
    setNote(text);
    pendingNote = text;
    tellFrame();
  };

  /** @param {string} [text] */
  const setNote = (text) => { note.textContent = text ?? ''; note.hidden = !text; };
  /** @param {string} text @param {{ canRetry?: boolean }} [options] */
  const showMessage = (text, { canRetry = false } = {}) => {
    message.textContent = text;
    message.parentElement && (/** @type {HTMLElement} */ (message.parentElement).hidden = false);
    retry.hidden = !canRetry;
    frame.hidden = true;
    openTab.hidden = true;
    clearTimeout(fallback);
    fallback = undefined;
    paintHeader();
  };
  /** @param {string} url */
  const load = (url) => {
    if (frame.src !== url) {
      frame.src = url;
      link = null; // the page that was there is going away
      placed = false;
      clearTimeout(fallback);
      fallback = setTimeout(() => { fallback = undefined; paintHeader(); }, FALLBACK_MS);
    }
    frame.hidden = false;
    /** @type {HTMLElement} */ (message.parentElement).hidden = true;
    openTab.href = url;
    openTab.hidden = false;
    paintHeader();
    tellFrame();
  };

  async function show() {
    const mine = ++run;
    versions.hidden = true;
    choices = [];
    pendingNote = null;
    setNote();
    prev.disabled = next.disabled = !song;
    if (!song) {
      title.textContent = '';
      artists.textContent = '';
      showMessage(t('panelEmpty'));
      return;
    }
    const { track } = song;
    title.textContent = track.title;
    artists.textContent = track.artists.join(', ');
    showMessage(t('panelLoading'));
    /** @type {any} */
    let answer;
    try {
      answer = await lookup(track);
    } catch {
      answer = { kind: 'unreachable' };
    }
    await ready;
    if (mine !== run) return; // another song was opened meanwhile
    if (answer?.kind === 'paused') return showMessage(t('panelPaused'));
    if (!answer || answer.kind === 'unreachable') return showMessage(t('panelUnreachable'), { canRetry: true });
    /** @type {ScoredDoc[]} */
    const all = [...(answer.matches ?? []), ...(answer.others ?? [])];
    if (!all.length) return showMessage(t('panelNone'));
    if (!answer.matches?.length) {
      setNote(t('panelOtherArtist', [track.artists[0], all[0].artist]));
      pendingNote = note.textContent;
    }
    choices = all.length > 1 ? all.map((d) => ({ label: `${d.title} · ${d.artist}`, artist: d.artist, url: d.url })) : [];
    if (all.length > 1) {
      versions.replaceChildren(...all.map((d) => new Option(`${d.title} · ${d.artist}`, d.url)));
      versions.hidden = false;
    }
    load(all[0].url);
  }

  /** @param {1 | -1} dir */
  async function walk(dir) {
    if (!song) return;
    const { tabId } = song;
    /** @type {any} */
    let answer;
    try {
      answer = await step(tabId, dir);
    } catch {
      answer = { ok: false, reason: 'gone' };
    }
    if (answer?.ok) await setSong({ track: answer.track, tabId });
    else say(t(answer?.reason === 'end' ? 'panelEnd' : 'panelGone'));
  }

  versions.addEventListener('change', () => { setNote(); load(versions.value); });
  // "," and "." (D11), with the focus on the panel's own page; the page in the frame sends its keys over the port.
  listenStepKeys(/** @type {Window} */ (root.ownerDocument.defaultView), (dir) => { if (!song || !root.isConnected) return false; walk(dir); return true; });
  // "-" and "+" (panel-reading-comfort D4), pressed here or on Spotify, are the page's to act on.
  /** @param {1 | -1} dir */
  const resizeText = (dir) => {
    if (!link || !root.isConnected) return false;
    link.post({ type: 'text', dir });
    return true;
  };
  listenTextKeys(/** @type {Window} */ (root.ownerDocument.defaultView), resizeText);
  onTextKey(resizeText);
  retry.addEventListener('click', () => show());
  /** @param {boolean} on */
  async function setFollowing(on) {
    follow.checked = on;
    await setFollow(on);
    tellFrame();
    if (!on) return;
    const playing = await now(song?.tabId).catch(() => null);
    if (playing) await setSong(playing);
  }
  follow.addEventListener('change', () => setFollowing(follow.checked));

  onFrame((l) => {
    link = l;
    l.onMessage((m) => {
      if (link !== l) return;
      if (m?.type === 'placed') {
        placed = true;
        clearTimeout(fallback);
        fallback = undefined;
        paintHeader();
      } else if (m?.type === 'step' && (m.dir === 1 || m.dir === -1)) walk(m.dir);
      else if (m?.type === 'follow') setFollowing(!!m.on);
      else if (m?.type === 'openTab' && typeof m.url === 'string') openInTab(m.url);
      else if (m?.type === 'version' && choices.some((c) => c.url === m.url)) {
        versions.value = m.url;
        setNote();
        load(m.url);
      }
    });
    l.onDisconnect(() => { if (link === l) link = null; });
    tellFrame();
  });

  onSong((s) => { song = s; show(); });
  getFollow().then((on) => { follow.checked = on; tellFrame(); });
  getSong().then((s) => {
    if (run > 0) return; // a song arrived first
    song = s;
    show();
  });
}
