// Emulates Cifra Club's "Texto" (the size of the chords), observed on 2026-12-23 (panel-reading-comfort, design Context):
// - the size is written into the chords' own style, 1.4rem at 100%; one size for every song, kept over song changes;
// - desktop: button#fontSize in the sidebar opens a popover in #chord-tools-root; narrow: "Opções" in the floating bar opens a
//   sheet with button#fontSize, which closes it and puts the control in the bar's place, with an "Opções" button back;
// - the control: "Diminuir/Aumentar tamanho do texto" around a slider (0 at 50%, 35 at 100%, 100 at 200%). A click on its track
//   sets that size, rounded to a step (0, 20, 35, 49, 100) when within 2 of it; the arrow keys do nothing for a script;
// - "Redefinir tamanho da fonte" (narrow) goes back to 100%.
import { USER } from './fake-site.js';

const STEPS = [0, 20, 35, 49, 100];
/** @param {number} at */
const percentAt = (at) => Math.floor(at >= 35 ? 100 + ((at - 35) * 100) / 65 : 50 + (at * 50) / 35);
const TRACK = { left: 100, width: 200 };

/** @param {Document} doc @param {{ narrow?: boolean, percent?: number }} [options] */
export function installFakeText(doc, { narrow = false, percent = 100 } = {}) {
  const state = { at: percent >= 100 ? 35 + (percent - 100) * 0.65 : (percent - 50) * 0.7, open: false, clicks: 0 };
  const bar = /** @type {HTMLElement} */ (doc.querySelector('nav[data-chord-tools] [data-menu-tools]'));
  const barHtml = narrow ? bar.innerHTML : '';
  const root = /** @type {HTMLElement} */ (doc.getElementById('chord-tools-root'));
  const sheet = doc.getElementById('song-sheet-root');
  if (!narrow) doc.querySelector('aside ul')?.insertAdjacentHTML('beforeend', '<li><button id="fontSize"><div><p>Texto</p></div></button></li>');

  function render() {
    const pre = /** @type {HTMLElement | null} */ (doc.querySelector('pre[data-chord-content]'));
    if (pre) pre.style.fontSize = `${Number(((1.4 * percentAt(state.at)) / 100).toFixed(4))}rem`;
    root.querySelector('[data-menu="text"]')?.remove();
    const control = `<button aria-label="Diminuir tamanho do texto"></button><div data-track><button role="slider" aria-valuenow="${Math.round(state.at)}"></button></div><button aria-label="Aumentar tamanho do texto"></button>`;
    if (narrow) {
      bar.innerHTML = state.open ? `<div><button aria-label="Redefinir tamanho da fonte"></button><div>${control}</div><button aria-label="Opções"></button></div>` : barHtml;
    } else if (state.open) {
      root.insertAdjacentHTML('beforeend', `<div data-menu="text" data-visible="true" style="position-anchor: --fontSize"><div>${control}</div></div>`);
    }
    const track = doc.querySelector('[data-track]');
    if (track) track.getBoundingClientRect = () => /** @type {DOMRect} */ ({ ...TRACK, right: 300, top: 10, bottom: 14, height: 4, x: 100, y: 10, toJSON() {} });
  }
  const set = (/** @type {number} */ at) => {
    const near = STEPS.find((s) => Math.abs(s - at) <= 2);
    state.at = near ?? Math.min(100, Math.max(0, Math.round(at)));
    render();
  };
  doc.addEventListener('click', (event) => {
    const t = /** @type {Element} */ (event.target);
    if (!t.isConnected || !root.isConnected) return; // a page that is gone (an earlier test's)
    if (t.closest('#fontSize')) { if (sheet) sheet.replaceChildren(); state.open = !state.open; render(); return; }
    if (narrow && !state.open && t.closest('[data-onboarding-anchor="cifragem-options"]') && sheet) {
      sheet.innerHTML = '<div data-open="true"><ul><li><button id="fontSize"><div><p>Texto</p></div></button></li></ul></div>';
      return;
    }
    if (!state.open) return;
    if (t.closest('[data-track]')) { state.clicks += 1; set(((/** @type {MouseEvent} */ (event).clientX - TRACK.left) / TRACK.width) * 100); return; }
    const label = t.closest('button')?.getAttribute('aria-label');
    if (label === 'Aumentar tamanho do texto') set(state.at + 14);
    else if (label === 'Diminuir tamanho do texto') set(state.at - 15);
    else if (label === 'Redefinir tamanho da fonte') set(35);
    else if (label === 'Opções') { state.open = false; render(); }
  });
  doc.addEventListener('mousedown', (event) => {
    if (narrow || !root.isConnected || !state.open || /** @type {Element} */ (event.target).closest('#chord-tools-root')) return;
    state.open = false;
    render();
  });
  render();

  const user = (/** @type {Element | null} */ el, type = 'click') => {
    if (!el) throw new Error('no element');
    const event = new MouseEvent(type, { bubbles: true, cancelable: true });
    /** @type {any} */ (event)[USER] = true;
    el.dispatchEvent(event);
  };
  return {
    state,
    render,
    percent: () => percentAt(state.at),
    open: () => { state.open = true; render(); },
    close: () => { state.open = false; render(); },
    bigger: () => user(doc.querySelector('button[aria-label="Aumentar tamanho do texto"]')),
    reset: () => user(doc.querySelector('button[aria-label="Redefinir tamanho da fonte"]')),
    /** The user drags the slider: press, moves, release. @param {number[]} stops */
    async drag(stops, pauseMs = 0) {
      user(doc.querySelector('[role="slider"]'), 'pointerdown');
      for (const at of stops) { set(at); await new Promise((r) => setTimeout(r, pauseMs)); }
      user(doc.body, 'pointerup');
    },
  };
}
