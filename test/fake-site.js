// Emulates the behavior of Cifra Club's song page observed on 2026-11-28 (see test/fixtures/song-page.html):
// - #full-screen toggles the "Dividir em colunas" menu, rendered into #chord-tools-root while open or closing.
// - Closing plays an exit animation (~185 ms, exitMs): the menu stays in the DOM with data-visible="false".
//   Here a click on #full-screen while closing reopens it (worst case; the extension must never do that).
// - Picking a radio applies the split (data-fullscreen="true" on .mainContainer) at once and starts closing
//   the menu ~160 ms later (closeDelayMs).
// - Steppers "Altura da coluna" (80%) and "Largura da coluna" (90%) step by uneven amounts on the live site
//   (height went 100 -> 80 -> 50); here height steps by 20 and width by 10. Both clamp at their limits and are disabled while the split is "none".
// - A song change (client-side, same document) replaces the chords and resets the split, height and width.
// - "Restaurar padrões" resets everything.
// Clicks before hydrate() are ignored, like React before hydration.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const fixture = readFileSync(join(import.meta.dirname, 'fixtures', 'song-page.html'), 'utf8');
const LIMITS = { height: { min: 40, max: 100, step: 20, initial: 80 }, width: { min: 50, max: 100, step: 10, initial: 90 } };
const LABELS = { height: 'Altura da coluna', width: 'Largura da coluna' };
const MODES = [['none', 'Não dividir'], ['normal', 'Dividir na tela normal'], ['fullscreen', 'Dividir em tela cheia']];

/** Marks an event as the user's own (stands in for event.isTrusted, which jsdom can't produce). */
export const USER = Symbol('user');
/** @param {Event} event */
export const isUserEvent = (event) => /** @type {any} */ (event)[USER] === true;

/**
 * @param {Document} doc
 * @param {{ hydrated?: boolean, path?: string, closeDelayMs?: number, exitMs?: number, stepDelayMs?: number }} [options]
 */
export function createFakeSite(doc, { hydrated = true, path = '/seu-jorge/ze-do-caroco/', closeDelayMs = 30, exitMs = 20, stepDelayMs = 0 } = {}) {
  doc.body.innerHTML = fixture;
  doc.defaultView?.history.replaceState(null, '', path);
  const state = { mode: 'none', height: LIMITS.height.initial, width: LIMITS.width.initial, open: false, closing: false, hydrated, fullscreenRequests: 0, clicksWhileClosing: 0 };
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let exitTimer;
  const main = /** @type {HTMLElement} */ (doc.querySelector('.mainContainer'));
  const root = /** @type {HTMLElement} */ (doc.getElementById('chord-tools-root'));

  function render() {
    if (state.mode === 'none') main.removeAttribute('data-fullscreen');
    else main.setAttribute('data-fullscreen', 'true');
    if (!state.open && !state.closing) { root.innerHTML = ''; return; }
    const off = state.mode === 'none' ? ' disabled' : '';
    root.innerHTML = `<div class="TpvSU" data-visible="${state.closing ? 'false' : 'true'}"><div class="zieZ0"><div class="GxDW2"><ul>${MODES.map(([value, label]) =>
      `<li><label class="ZOQ"><span>${label}</span><input type="radio" name="fullscreen-columns-mode" value="${value}"${state.mode === value ? ' checked' : ''}></label></li>`).join('')}</ul>
      ${['height', 'width'].map((k) => `<div class="_UZn" data-row="${k}"><span class="_5QAC">${LABELS[/** @type {'height'|'width'} */ (k)]}</span><div class="N0qCA">
        <button aria-label="Diminuir tom"${off}></button><p class="_5QAC">${state[/** @type {'height'|'width'} */ (k)]}%</p><button aria-label="Aumentar tom"${off}></button></div></div>`).join('')}
      </div></div></div>`;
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
      if (state.closing) state.clicksWhileClosing += 1;
      if (state.open) close(); else open();
      return;
    }
    const step = target.closest('button[aria-label]');
    const row = step?.closest('[data-row]');
    if (step && row && !(/** @type {HTMLButtonElement} */ (step)).disabled) {
      const key = /** @type {'height'|'width'} */ (row.getAttribute('data-row'));
      const { min, max, step: size } = LIMITS[key];
      const sign = step.getAttribute('aria-label') === 'Aumentar tom' ? 1 : -1;
      const next = Math.min(max, Math.max(min, state[key] + sign * size));
      if (stepDelayMs) setTimeout(() => { state[key] = next; render(); }, stepDelayMs);
      else { state[key] = next; render(); }
      return;
    }
    if (target.closest('button.restore')) { Object.assign(state, { mode: 'none', height: LIMITS.height.initial, width: LIMITS.width.initial, open: false, closing: false }); render(); }
  });
  doc.addEventListener('change', (event) => {
    const input = /** @type {HTMLInputElement} */ (event.target);
    if (!state.hydrated || input.name !== 'fullscreen-columns-mode') return;
    state.mode = input.value;
    if (input.value === 'fullscreen') state.fullscreenRequests += 1;
    queueMicrotask(render);
    setTimeout(close, closeDelayMs);
  });
  render();

  /** @param {Element | null} el @param {string} type */
  const userEvent = (el, type) => {
    if (!el) throw new Error(`no element for user ${type}`);
    const event = type === 'click' ? new MouseEvent('click', { bubbles: true, cancelable: true }) : new Event(type, { bubbles: true });
    Object.defineProperty(event, USER, { value: true });
    el.dispatchEvent(event);
  };
  const radio = (/** @type {string} */ mode) => /** @type {HTMLInputElement | null} */ (root.querySelector(`input[value="${mode}"]`));
  const stepButton = (/** @type {'height'|'width'} */ key, /** @type {'up'|'down'} */ dir) =>
    root.querySelector(`[data-row="${key}"] button[aria-label="${dir === 'up' ? 'Aumentar tom' : 'Diminuir tom'}"]`);

  return {
    state,
    hydrate() { state.hydrated = true; },
    /** The user opens the menu (if closed) and picks a split. */
    pickSplit(/** @type {string} */ mode) {
      if (!state.open) userEvent(doc.getElementById('full-screen'), 'click');
      const r = radio(mode); if (!r) throw new Error('menu not open');
      r.checked = true; userEvent(r, 'change');
    },
    /** The user presses a stepper button (opening the menu if needed). */
    step(/** @type {'height'|'width'} */ key, /** @type {'up'|'down'} */ dir) {
      if (!state.open) userEvent(doc.getElementById('full-screen'), 'click');
      userEvent(stepButton(key, dir), 'click');
    },
    restoreDefaults() { userEvent(doc.querySelector('button.restore span'), 'click'); },
    /** Client-side move to another song: same document, new URL, new chords, split reset. */
    goToSong(/** @type {string} */ songPath) {
      doc.defaultView?.history.pushState(null, '', songPath);
      clearTimeout(exitTimer);
      Object.assign(state, { mode: 'none', height: LIMITS.height.initial, width: LIMITS.width.initial, open: false, closing: false });
      const article = doc.querySelector('[data-chord-container]');
      if (article) article.innerHTML = `<pre data-chord-content="true">${songPath}</pre>`;
      render();
    },
    /** The site's markup changed: the split button is gone. */
    removeSplitButton() { doc.getElementById('full-screen')?.remove(); },
  };
}
