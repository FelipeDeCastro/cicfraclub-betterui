// Emulates the behavior of Cifra Club's song page observed on 2026-11-28 (see test/fixtures/song-page.html):
// - #full-screen toggles the "Dividir em colunas" menu, rendered into #chord-tools-root while open or closing.
// - Closing plays an exit animation (~185 ms, exitMs): the menu stays in the DOM with data-visible="false".
//   Here a click on #full-screen while closing reopens it (worst case; the extension must never do that).
// - Picking a radio applies the split (data-fullscreen="true" on .mainContainer) at once and starts closing
//   the menu ~160 ms later (closeDelayMs). The site acts on the radio's `click`; a real click fires no `change`.
// - Steppers "Altura da coluna" (80%, steps 50 / 80 / 100) and "Largura da coluna" (90%, steps 80 / 90 / 100)
//   clamp at their limits and are disabled while the split is "none".
// - A song change (client-side, same document) replaces the chords and resets the split, height and width. On the
//   live site the new song is first drawn with the old split for ~30 ms before the reset (staleMs).
// - Links and the list bar's previous/next buttons start a client-side navigation (links are prevented, like
//   Next.js does); the new song arrives later through goToSong.
// - "Restaurar padrões" resets everything.
// - The sidebar sits at the left edge in the split layout and is centered in the one-column layout (live: x 24 vs
//   634 px). jsdom has no layout, so the aside reports those positions, plus any `translate` set on it.
// - Right after a song change the site is still mounting the new page: a click on #full-screen within
//   lostClicksMs is lost (seen live: the extension's first click 13 ms after the new song came to nothing).
//   loseClicks loses that many clicks instead, whenever they come (for tests that must not depend on timing).
// Clicks before hydrate() are ignored, like React before hydration.
//
// The gate on "Dividir em colunas" (observed 2026-11-29, respect-split-ad-gate design Context): picking a split other
// than "Não dividir" is let through only for a subscriber the site knows about, or with the 24-hour pass cookie.
// Otherwise the site shows its ad prompt (signed in, test/fixtures/ad-gate.html) or a sign-in dialog (signed out; not
// captured live, stood in by a generic dialog) in #modal-root, and changes nothing else: the radio stays on the
// current split and the menu stays open. On the live site the prompt's code loads on first use (promptDelayMs).
// html[data-sponsor] is set early by the page's head script (the hint); the site knows the subscription only when its
// request answers (subscriberCheckMs), and then sets data-sponsor again.
import { readFileSync } from 'node:fs';
import { installFakeChords } from './fake-chords.js';
import { installFakeKey } from './fake-key.js';
import { join } from 'node:path';

const fixture = readFileSync(join(import.meta.dirname, 'fixtures', 'song-page.html'), 'utf8');
const adGate = readFileSync(join(import.meta.dirname, 'fixtures', 'ad-gate.html'), 'utf8');
const SIGN_IN = '<div class="portal"><div class="modalContainer" data-visible="true" data-centralized="true" aria-modal="true"><div class="modalContent">'
  + '<button title="Fechar"><span>Fechar</span></button><h2>Entre na sua conta</h2></div></div></div>';
/** The site's 24-hour pass after a watched ad (js-cookie-like helper, host-only, path /). */
export const PASS_COOKIE = 'cifraclub:fullscreen-rewarded-unlock';
const STEPS = { height: [50, 80, 100], width: [80, 90, 100] };
const INITIAL = { height: 80, width: 90 };
const LABELS = { height: 'Altura da coluna', width: 'Largura da coluna' };
const MODES = [['none', 'Não dividir'], ['normal', 'Dividir na tela normal'], ['fullscreen', 'Dividir em tela cheia']];

/** Marks an event as the user's own (stands in for event.isTrusted, which jsdom can't produce). */
export const USER = Symbol('user');
/** @param {Event} event */
export const isUserEvent = (event) => /** @type {any} */ (event)[USER] === true;

/**
 * @param {Document} doc
 * @param {{
 *   hydrated?: boolean, path?: string, closeDelayMs?: number, exitMs?: number, stepDelayMs?: number,
 *   loseCloseClicks?: number,
 *   subscriber?: boolean, subscriberCheckMs?: number, pass?: boolean, signedIn?: boolean, promptDelayMs?: number,
 *   chords?: string[], instrument?: 'guitar' | 'ukulele', songKey?: string, defaultCapo?: string, collapsed?: boolean,
 * }} [options]
 * subscriber: the account has a subscription (default: yes, so the gate never shows).
 * subscriberCheckMs: the site knows the subscription only after this delay (0: at once).
 * pass: the 24-hour pass cookie is set. signedIn: the user is signed in (default: yes).
 * loseCloseClicks: ignore this many clicks that would close the open split menu (live: transition after split).
 */
export function createFakeSite(doc, {
  hydrated = true, path = '/seu-jorge/ze-do-caroco/', closeDelayMs = 30, exitMs = 20, stepDelayMs = 0,
  loseCloseClicks = 0,
  subscriber = true, subscriberCheckMs = 0, pass = false, signedIn = true, promptDelayMs = 0,
  songKey = 'A', defaultCapo = 'none', collapsed = false, ...chordOptions
} = {}) {
  doc.body.innerHTML = fixture;
  doc.defaultView?.history.replaceState(null, '', path);
  const state = {
    mode: 'none', height: INITIAL.height, width: INITIAL.width, open: false, closing: false, hydrated,
    fullscreenRequests: 0, clicksWhileClosing: 0, mountingUntil: 0, lostClicks: 0, toLose: 0,
    toLoseClose: loseCloseClicks, lostCloseClicks: 0, resets: 0,
    subscriberKnown: subscriber && !subscriberCheckMs, promptsShown: 0,
  };
  doc.cookie = pass ? `${PASS_COOKIE}=true;path=/` : `${PASS_COOKIE}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
  if (subscriber) doc.documentElement.setAttribute('data-sponsor', '');
  else doc.documentElement.removeAttribute('data-sponsor');
  if (subscriber && subscriberCheckMs) {
    setTimeout(() => { state.subscriberKnown = true; doc.documentElement.setAttribute('data-sponsor', ''); }, subscriberCheckMs);
  }
  const modalRoot = /** @type {HTMLElement} */ (doc.getElementById('modal-root'));
  const hasPass = () => doc.cookie.split(/;\s*/).includes(`${PASS_COOKIE}=true`);
  const allowed = () => state.subscriberKnown || hasPass();
  const showPrompt = () => {
    const html = signedIn ? adGate : SIGN_IN;
    const show = () => { modalRoot.innerHTML = html; state.promptsShown += 1; };
    if (promptDelayMs) setTimeout(show, promptDelayMs); else show();
  };
  const closePrompt = () => { modalRoot.innerHTML = ''; };
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let exitTimer;
  const main = /** @type {HTMLElement} */ (doc.querySelector('.mainContainer'));
  const aside = /** @type {HTMLElement} */ (doc.querySelector('aside'));
  aside.getBoundingClientRect = () => {
    const left = state.mode === 'none' ? 634 : 24;
    const top = state.mode === 'none' ? 96 : 64;
    const [tx = 0, ty = 0] = sidebarTranslate();
    return /** @type {DOMRect} */ ({ left: left + tx, top: top + ty, width: 330, height: 900, right: left + tx + 330, bottom: top + ty + 900, x: left + tx, y: top + ty, toJSON() {} });
  };
  /** The translate the page's CSS would give the aside: content.css reads --cbu-sidebar-x/y while arriving. */
  const sidebarTranslate = () => {
    const root = doc.documentElement;
    if (!root.hasAttribute('data-cbu-arriving')) return [0, 0];
    return ['--cbu-sidebar-x', '--cbu-sidebar-y'].map((v) => parseFloat(root.style.getPropertyValue(v)) || 0);
  };
  const root = /** @type {HTMLElement} */ (doc.getElementById('chord-tools-root'));

  function render() {
    if (state.mode === 'none') main.removeAttribute('data-fullscreen');
    else main.setAttribute('data-fullscreen', 'true');
    root.querySelector('[data-menu="split"]')?.remove(); // #chord-tools-root also holds the capo and tuning menus
    if (!state.open && !state.closing) return;
    const off = state.mode === 'none' ? ' disabled' : '';
    root.insertAdjacentHTML('afterbegin', `<div class="TpvSU" data-menu="split" data-visible="${state.closing ? 'false' : 'true'}"><div class="zieZ0"><div class="GxDW2"><ul>${MODES.map(([value, label]) =>
      `<li><label class="ZOQ"><span>${label}</span><input type="radio" name="fullscreen-columns-mode" value="${value}"${state.mode === value ? ' checked' : ''}></label></li>`).join('')}</ul>
      ${['height', 'width'].map((k) => `<div class="_UZn" data-row="${k}"><span class="_5QAC">${LABELS[/** @type {'height'|'width'} */ (k)]}</span><div class="N0qCA">
        <button aria-label="Diminuir tom"${off}></button><p class="_5QAC">${state[/** @type {'height'|'width'} */ (k)]}%</p><button aria-label="Aumentar tom"${off}></button></div></div>`).join('')}
      </div></div></div>`);
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    state.closing = true;
    render();
    clearTimeout(exitTimer);
    exitTimer = setTimeout(() => { state.closing = false; render(); }, exitMs);
  }
  function open() {
    clearTimeout(exitTimer);
    state.open = true;
    state.closing = false;
    render();
  }

  doc.addEventListener('click', (event) => {
    if (!state.hydrated) return;
    const target = /** @type {HTMLElement} */ (event.target);
    if (target.closest('#full-screen')) {
      if (state.toLose > 0 || Date.now() < state.mountingUntil) { state.toLose -= 1; state.lostClicks += 1; return; }
      if (state.closing) state.clicksWhileClosing += 1;
      if (state.open) {
        if (state.toLoseClose > 0) { state.toLoseClose -= 1; state.lostCloseClicks += 1; return; }
        close();
      } else open();
      return;
    }
    const step = target.closest('button[aria-label]');
    const row = step?.closest('[data-row]');
    if (step && row && !(/** @type {HTMLButtonElement} */ (step)).disabled) {
      const key = /** @type {'height'|'width'} */ (row.getAttribute('data-row'));
      const steps = STEPS[key];
      const delta = step.getAttribute('aria-label') === 'Aumentar tom' ? 1 : -1;
      const next = steps[Math.min(steps.length - 1, Math.max(0, steps.indexOf(state[key]) + delta))];
      if (stepDelayMs) setTimeout(() => { state[key] = next; render(); }, stepDelayMs);
      else { state[key] = next; render(); }
      return;
    }
    const link = target.closest('a[href]');
    if (link && !link.getAttribute('target')) { event.preventDefault(); return; }
    if (target.closest('button.restore')) { Object.assign(state, { mode: 'none', height: INITIAL.height, width: INITIAL.width, open: false, closing: false }); render(); }
  });
  // A click outside the menu closes it on mousedown (like the site's popover, so a click that opens the menu
  // from elsewhere doesn't bubble up and close it on the same event).
  doc.addEventListener('mousedown', (event) => {
    if (!state.hydrated || !state.open) return;
    const target = /** @type {HTMLElement} */ (event.target);
    if (target.closest('#chord-tools-root, #full-screen')) return;
    if (state.toLoseClose > 0) { state.toLoseClose -= 1; state.lostCloseClicks += 1; return; }
    close();
  });
  // Like React on the live site: the split radios act on `click` (a real click on an option fires no `change`
  // event that the page could rely on), and the new split is rendered at once.
  doc.addEventListener('click', (event) => {
    const input = /** @type {HTMLInputElement} */ (event.target);
    if (!state.hydrated || !(input instanceof HTMLInputElement) || input.name !== 'fullscreen-columns-mode') return;
    if (input.value !== 'none' && input.value !== state.mode && !allowed()) {
      showPrompt(); // the gate: nothing else changes, the menu stays open
      render();
      return;
    }
    state.mode = input.value;
    if (input.value === 'fullscreen') state.fullscreenRequests += 1;
    render();
    setTimeout(close, closeDelayMs);
  });
  render();

  /** @param {Element | null} el @param {string} type */
  const userEvent = (el, type) => {
    if (!el) throw new Error(`no element for user ${type}`);
    const event = type === 'click' || type === 'mouseover' ? new MouseEvent(type, { bubbles: true, cancelable: true }) : new Event(type, { bubbles: true });
    Object.defineProperty(event, USER, { value: true });
    el.dispatchEvent(event);
  };
  const chords = installFakeChords(doc, { isHydrated: () => state.hydrated, userEvent, ...chordOptions });
  const key = installFakeKey(doc, { isHydrated: () => state.hydrated, chords, baseChords: [...chords.state.chords], songKey, defaultCapo, collapsed, isUserEvent });
  const radio = (/** @type {string} */ mode) => /** @type {HTMLInputElement | null} */ (root.querySelector(`input[value="${mode}"]`));
  const stepButton = (/** @type {'height'|'width'} */ key, /** @type {'up'|'down'} */ dir) =>
    root.querySelector(`[data-row="${key}"] button[aria-label="${dir === 'up' ? 'Aumentar tom' : 'Diminuir tom'}"]`);

  // The prompt's own buttons: "Fechar" closes it (so do the overlay and Esc on the live site).
  modalRoot.addEventListener('click', (event) => {
    if (/** @type {Element} */ (event.target).closest('button[title="Fechar"]')) closePrompt();
  });

  return {
    state,
    chords,
    key,
    /** The user presses the sidebar's "Tom" button. */
    keyStep(/** @type {'up'|'down'} */ dir) { userEvent(doc.querySelector(`#key button[aria-label="${dir === 'up' ? 'Aumentar tom' : 'Diminuir tom'}"]`), 'click'); },
    /** The user opens the header's key menu (if closed) and presses one of its buttons ("C", "+1/2 tom", "Restaurar"). */
    keyMenuPick(/** @type {string} */ text) {
      if (!doc.querySelector('#chord-tools-root button[data-original]')) userEvent(doc.querySelector('[data-anchor="--chord-tone"]'), 'click');
      const button = [...doc.querySelectorAll('#chord-tools-root [data-menu="key-tools"] button')].find((b) => b.textContent?.trim() === text);
      userEvent(button?.querySelector('span, p') ?? null, 'click');
    },
    /** The user opens "Capotraste" or "Afinação" and picks an option, by its label (as a real click lands). */
    pickKeyOption(/** @type {'capo'|'tuning'} */ row, /** @type {string} */ value) {
      if (!doc.querySelector(`#chord-tools-root input[name="${row}"]`)) userEvent(doc.getElementById(row), 'click');
      const input = doc.querySelector(`#chord-tools-root input[name="${row}"][value="${value}"]`);
      userEvent(input?.closest('li')?.querySelector('p') ?? null, 'click');
      userEvent(input, 'click');
      },
    /** The user closes the site's prompt. */
    closePrompt,
    /** The user watches the ad to the end: the site sets the 24-hour pass and applies the split. */
    watchAd() {
      doc.cookie = `${PASS_COOKIE}=true;path=/`;
      closePrompt();
      state.mode = 'normal';
      render();
      setTimeout(close, closeDelayMs);
    },
    /** Where the sidebar is drawn now (left, top), shift included. */
    sidebarAt() { const r = aside.getBoundingClientRect(); return [r.left, r.top]; },
    hydrate() { state.hydrated = true; },
    /** The user opens the menu (if closed) and picks a split. */
    pickSplit(/** @type {string} */ mode) {
      if (!state.open) userEvent(doc.getElementById('full-screen'), 'click');
      const r = radio(mode); if (!r) throw new Error('menu not open');
      userEvent(r, 'click'); // a real click on an option: `click` only (see above)
    },
    /** The user presses a stepper button (opening the menu if needed). */
    step(/** @type {'height'|'width'} */ key, /** @type {'up'|'down'} */ dir) {
      if (!state.open) userEvent(doc.getElementById('full-screen'), 'click');
      userEvent(stepButton(key, dir), 'click');
    },
    restoreDefaults() { userEvent(doc.querySelector('button.restore span'), 'click'); },
    /** Client-side move to another song: same document, new URL, new chords, split reset. */
    /**
     * The new song arrives. With staleMs, it is first drawn with the old split, then reset (live site: ~30 ms).
     * With keepSplit, the site keeps the split (in case Cifra Club ever remembers it itself).
     */
    goToSong(/** @type {string} */ songPath, /** @type {{ staleMs?: number, keepSplit?: boolean, lostClicksMs?: number, loseClicks?: number, loseCloseClicks?: number, chords?: string[], instrument?: 'guitar' | 'ukulele', songKey?: string, defaultCapo?: string }} */ { staleMs = 0, keepSplit = false, lostClicksMs = 0, loseClicks = 0, loseCloseClicks = 0, chords: nextChords = undefined, instrument = undefined, songKey: nextKey = undefined, defaultCapo: nextCapo = undefined } = {}) {
      doc.defaultView?.history.pushState(null, '', songPath);
      state.mountingUntil = Date.now() + lostClicksMs;
      state.toLose = loseClicks;
      state.toLoseClose = loseCloseClicks;
      chords.reset({ chords: nextChords, instrument });
      key.reset({ songKey: nextKey, defaultCapo: nextCapo, baseChords: nextChords });
      clearTimeout(exitTimer);
      Object.assign(state, { open: false, closing: false });
      const article = doc.querySelector('[data-chord-container]');
      if (article) article.innerHTML = `<pre data-chord-content="true">${songPath}</pre>`;
      const reset = () => { state.resets += 1; Object.assign(state, { mode: 'none', height: INITIAL.height, width: INITIAL.width }); render(); };
      if (keepSplit) render();
      else if (staleMs) { render(); setTimeout(reset, staleMs); }
      else reset();
    },
    /** The user clicks a link to another song (the site navigates later, through goToSong). */
    clickLink(/** @type {{ modifier?: boolean, newTab?: boolean }} */ { modifier = false, newTab = false } = {}) {
      const el = doc.querySelector(newTab ? 'a.artist-link' : 'a.song-link');
      if (!el) throw new Error('no link');
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: modifier, ctrlKey: modifier });
      Object.defineProperty(event, USER, { value: true });
      el.dispatchEvent(event);
    },
    /** The user presses the list bar's next (or previous) song button. */
    clickListButton(/** @type {'next' | 'prev'} */ which) { userEvent(doc.querySelector(`nav[data-list-mode] button[aria-labelledby="${which}Song"] span`), 'click'); },
    /** The user presses the list bar's "Lista" button, which opens the list without leaving the song. */
    clickListMenu() { userEvent(doc.querySelector('nav[data-list-mode] button[data-variant]'), 'click'); },
    /** The site's markup changed: the split button is gone. */
    removeSplitButton() { doc.getElementById('full-screen')?.remove(); },
  };
}
