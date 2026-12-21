// Emulates Cifra Club's narrow song page (below about 970 px: the side panel), as observed on 2026-12-20
// (test/fixtures/song-page-narrow.html and app-sheet-narrow.html):
// - no "Dividir em colunas" and no sidebar rows; key, capo and tuning live in the URL and follow the site's router
//   (window.next.router.replace), which page-bridge.js drives;
// - tapping a chord's label opens a sheet in #song-sheet-root: "N de M", previous/next (no wrap-around), "Restaurar"
//   (back to 1); each step changes the page's diagram at once; Escape closes it and the page keeps the shape;
// - the "Mais praticidade no app do Cifra Club" sheet, closed by "Continuar no site".
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { USER } from './fake-site.js';

const fixture = readFileSync(join(import.meta.dirname, 'fixtures', 'song-page-narrow.html'), 'utf8');
const appSheet = readFileSync(join(import.meta.dirname, 'fixtures', 'app-sheet-narrow.html'), 'utf8').replace(/<!--[\s\S]*?-->/, '').trim()
  .replace(/^<div id="song-sheet-root">/, '').replace(/<\/div>$/, ''); // its content

/** The shapes the sheet steps through, per chord; the first is the one the song opens with. */
export const SHAPES = {
  A9: ['X 0 2 2 0 0', '5 7 7 6 5 5', 'X 0 7 6 0 0'],
  B: ['X 2 4 4 4 2', '7 6 4 4 4 7', '7 9 9 8 7 7'],
};

/** A click the site sees as the user's. @param {Element} el */
export const userClick = (el) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  /** @type {any} */ (event)[USER] = true;
  el.dispatchEvent(event);
};

/** @param {Document} doc @param {{ path?: string }} [options] */
export function createFakeNarrow(doc, { path = '/legiao-urbana/pais-filhos/' } = {}) {
  const win = /** @type {Window & { next?: any }} */ (doc.defaultView);
  doc.body.innerHTML = fixture.replace(/<!--[\s\S]*?-->/g, '').replace(/<template[\s\S]*?<\/template>/g, '');
  const sheetRoot = doc.createElement('div');
  sheetRoot.id = 'song-sheet-root';
  doc.body.append(sheetRoot);
  win.history.replaceState(null, '', path);
  /** @type {string[]} */
  const routed = [];
  win.next = { router: { replace: (/** @type {string} */ url) => { routed.push(url); win.history.replaceState(null, '', url); } } };

  /** @type {Record<string, number>} */
  const index = { A9: 0, B: 0 };
  /** @type {string | null} */
  let open = null;
  const diagram = (/** @type {string} */ chord) => /** @type {HTMLElement} */ (doc.querySelector(`[data-chords-list] li[data-chord-name="${chord}"] [data-mount]`));
  const render = () => {
    if (!open) { sheetRoot.replaceChildren(); return; }
    const chord = open;
    const list = SHAPES[/** @type {keyof typeof SHAPES} */ (chord)];
    const i = index[chord];
    diagram(chord).setAttribute('data-mount', list[i]);
    sheetRoot.innerHTML = `<div data-type="white" data-orientation="bottom" data-open="true">
      <button aria-label="Arraste para baixo para fechar"></button>
      <div data-content-shadow="true">
        <div><p>${chord}</p><p>${i + 1} de ${list.length}</p></div>
        <button data-icon-button="true" data-step="-1"><span>Voltar na montagem anterior</span></button>
        <div data-mount="${list[i]}"><strong data-chord-label="true">${chord}</strong><button aria-label="Tocar acorde"></button></div>
        <button data-icon-button="true" data-step="1"><span>Avançar para a próxima montagem</span></button>
        <button data-restore><span>Restaurar</span></button>
        <button><span>Ouvir</span></button>
      </div>
    </div>`;
  };

  doc.addEventListener('click', (event) => {
    const target = /** @type {Element} */ (event.target);
    const label = target.closest('[data-chords-list] [data-chord-label]');
    if (label) { open = /** @type {string} */ (label.closest('li')?.getAttribute('data-chord-name')); render(); return; }
    if (!open || !sheetRoot.contains(target)) return;
    const list = SHAPES[/** @type {keyof typeof SHAPES} */ (open)];
    const step = target.closest('[data-step]')?.getAttribute('data-step');
    if (step) index[open] = Math.min(list.length - 1, Math.max(0, index[open] + Number(step)));
    else if (target.closest('[data-restore]')) index[open] = 0;
    else return;
    render();
  });
  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) { open = null; render(); }
  });
  // "Continuar no site" closes the app sheet.
  sheetRoot.addEventListener('click', (event) => {
    const button = /** @type {Element} */ (event.target).closest('button');
    if (button?.textContent?.trim() === 'Continuar no site') sheetRoot.replaceChildren();
  });

  return {
    routed,
    sheetRoot,
    /** The app sheet appears, as for a returning visitor. */
    showAppSheet: () => { sheetRoot.innerHTML = appSheet; },
    /** The user taps a chord's label, then steps. @param {string} chord @param {number} steps */
    async userPicks(chord, steps) {
      userClick(/** @type {Element} */ (doc.querySelector(`[data-chords-list] li[data-chord-name="${chord}"] [data-chord-label]`)));
      for (let i = 0; i < Math.abs(steps); i++) userClick(/** @type {Element} */ (sheetRoot.querySelector(`[data-step="${steps > 0 ? 1 : -1}"]`)));
      if (steps === 0) userClick(/** @type {Element} */ (sheetRoot.querySelector('[data-restore]')));
      await Promise.resolve();
    },
    /** The user closes the shape sheet. */
    close: () => doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    mount: (/** @type {string} */ chord) => diagram(chord).getAttribute('data-mount'),
  };
}
