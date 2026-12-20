// @ts-check
// The side panel (spotify-song-lists D5, D7; tasks 5.1, 5.2): the song opened from Spotify, Cifra Club's own page for
// it in a frame, other results, "open in a new tab", previous/next in the Spotify list, and "follow what's playing".
// Chrome APIs come in through the options, so this is tested without them (panel.js wires them).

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

/**
 * @param {{
 *   root: HTMLElement, t: Translate,
 *   getSong: () => Promise<PanelSong | null>, onSong: (listener: (song: PanelSong | null) => void) => void,
 *   setSong: (song: PanelSong) => Promise<void>,
 *   lookup: (track: Track) => Promise<any>,
 *   step: (tabId: number, dir: 1 | -1) => Promise<{ ok: true, track: Track } | { ok: false, reason: 'end' | 'gone' }>,
 *   now: (tabId?: number) => Promise<PanelSong | null>,
 *   getFollow: () => Promise<boolean>, setFollow: (on: boolean) => Promise<void>,
 * }} options
 */
export function mountPanel({ root, t, getSong, onSong, setSong, lookup, step, now, getFollow, setFollow }) {
  /** @type {PanelSong | null} */
  let song = null;
  let run = 0;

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
  const frame = /** @type {HTMLIFrameElement} */ (h('iframe', { title: t('panelFrameTitle'), allow: 'fullscreen; autoplay; encrypted-media' }));
  frame.hidden = true;

  root.replaceChildren(
    h('header', {}, [
      h('div', { class: 'row' }, [prev, h('div', { class: 'song', 'aria-live': 'polite' }, [title, artists]), next]),
      h('div', { class: 'row tools' }, [h('label', {}, [follow, ` ${t('panelFollow')}`]), versions, openTab]),
      note,
    ]),
    h('main', {}, [h('div', { class: 'message-box' }, [message, retry]), frame]),
  );

  /** @param {string} [text] */
  const setNote = (text) => { note.textContent = text ?? ''; note.hidden = !text; };
  /** @param {string} text @param {{ canRetry?: boolean }} [options] */
  const showMessage = (text, { canRetry = false } = {}) => {
    message.textContent = text;
    message.parentElement && (/** @type {HTMLElement} */ (message.parentElement).hidden = false);
    retry.hidden = !canRetry;
    frame.hidden = true;
    openTab.hidden = true;
  };
  /** @param {string} url */
  const load = (url) => {
    if (frame.src !== url) frame.src = url;
    frame.hidden = false;
    /** @type {HTMLElement} */ (message.parentElement).hidden = true;
    openTab.href = url;
    openTab.hidden = false;
  };

  async function show() {
    const mine = ++run;
    versions.hidden = true;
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
    if (mine !== run) return; // another song was opened meanwhile
    if (answer?.kind === 'paused') return showMessage(t('panelPaused'));
    if (!answer || answer.kind === 'unreachable') return showMessage(t('panelUnreachable'), { canRetry: true });
    /** @type {ScoredDoc[]} */
    const all = [...(answer.matches ?? []), ...(answer.others ?? [])];
    if (!all.length) return showMessage(t('panelNone'));
    if (!answer.matches?.length) setNote(t('panelOtherArtist', [track.artists[0], all[0].artist]));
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
    else setNote(t(answer?.reason === 'end' ? 'panelEnd' : 'panelGone'));
  }

  versions.addEventListener('change', () => { setNote(); load(versions.value); });
  retry.addEventListener('click', () => show());
  follow.addEventListener('change', async () => {
    await setFollow(follow.checked);
    if (!follow.checked) return;
    const playing = await now(song?.tabId).catch(() => null);
    if (playing) await setSong(playing);
  });

  onSong((s) => { song = s; show(); });
  getFollow().then((on) => { follow.checked = on; });
  getSong().then((s) => {
    if (run > 0) return; // a song arrived first
    song = s;
    show();
  });
}
