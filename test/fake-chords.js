// Emulates the chord diagrams and the "Variar" picker observed on 2026-11-28 (design.md of remember-chord-shapes):
// - [data-chords-list] > ul[data-instrument] > li[data-chord-name] holds [data-mount] (the shape) and
//   strong[data-chord-label]. Hovering a diagram (mouseover) shows a "Variar" bubble in #chord-modal-root; a
//   script click alone does not (checked live).
// - "Variar" opens the picker: options are li (data-selected on the chosen one) with [data-mount], a label and a
//   "Tocar acorde" play button over their middle (clicking it plays, it does not select). Clicking the label or
//   shape selects. "Restaurar" selects the first option (the song's default). "Aplicar" sets the diagram to the
//   selection and closes the picker a moment after the click (live: code reacting to the click in between ran
//   first). "Variar" while the picker is open re-selects the current shape. Nothing is saved: a song change
//   brings the default shapes back.

/** Shapes offered per instrument and chord; the first one is the default. */
export const SHAPES = {
  guitar: {
    A: ['X 0 2 2 2 0', '5 7 7 6 5 5', 'X 0 7 6 5 5'],
    Bm: ['X 2 4 4 3 2', 'X 2 4 2 3 2', '5 X 4 4 3 X', 'X 2 0 2 3 X'],
    D: ['X X 0 2 3 2', 'X 5 7 7 7 5', '10 X 7 7 7 X'],
    // The song a fourth up (key A + 5 half steps), for key changes: D, Em, G.
    Em: ['0 2 2 0 0 0', 'X 7 9 9 8 7', '0 2 2 0 3 0'],
    G: ['3 2 0 0 0 3', '3 5 5 4 3 3'],
  },
  ukulele: {
    A: ['2 1 0 0', '2 4 5 4'],
    Bm: ['4 2 2 2', 'X 4 3 2'],
    D: ['2 2 2 0', '2 2 2 5'],
  },
};

/**
 * @param {Document} doc
 * @param {{ isHydrated: () => boolean, userEvent: (el: Element | null, type: string) => void, chords?: string[], instrument?: 'guitar' | 'ukulele' }} options
 */
export function installFakeChords(doc, { isHydrated, userEvent, chords = ['A', 'Bm', 'D'], instrument = 'guitar' }) {
  const state = {
    instrument,
    chords: [...chords],
    /** @type {Record<string, string>} current shape per chord */
    current: {},
    /** @type {string | null} the chord whose "Variar" bubble is open */
    preview: null,
    variantOpen: false,
    selected: 0,
    applies: 0,
    plays: 0,
    /** Appended to every chord label: "*" while a capo is on (seen live: "C#*"; data-chord-name stays "C#"). */
    mark: '',
  };
  const shapes = structuredClone(SHAPES); // per page: dropShape never leaks into other tests
  const options = (/** @type {string} */ chord) => shapes[state.instrument][/** @type {'A'} */ (chord)] ?? [];
  const resetShapes = () => { state.current = Object.fromEntries(state.chords.map((c) => [c, options(c)[0]])); };
  resetShapes();

  // Held, not looked up again: a fake from an earlier test then only touches its own (detached) elements.
  const listEl = /** @type {HTMLElement} */ (doc.querySelector('[data-chords-list]'));
  const modalEl = /** @type {HTMLElement} */ (doc.getElementById('chord-modal-root'));
  const list = () => listEl;
  const modal = () => modalEl;

  function render() {
    list().innerHTML = `<ul data-instrument="${state.instrument}">${state.chords.map((c) =>
      `<li data-chord-name="${c}"${state.preview === c ? ' data-chord-modal-center="true"' : ''}><div><div data-mount="${state.current[c]}" data-chord-mode="${state.instrument}"><div><strong data-chord-label="true">${c}${state.mark}</strong></div></div></div></li>`).join('')}</ul>`;
    if (!state.preview) { modal().innerHTML = ''; return; }
    const c = state.preview;
    const picker = state.variantOpen ? `<ul>${options(c).map((m, i) =>
      `<li${i === state.selected ? ' data-selected="true"' : ''} data-option="${i}"><strong data-chord-label="true">${c}${state.mark}</strong><div data-mount="${m}"></div><button aria-label="Tocar acorde" data-chord-play-button="true" data-icon-button="true"></button></li>`).join('')}</ul>
      <button title="Voltar na montagem anterior" data-icon-button="true"></button><button title="Ir para a próxima montagem" data-icon-button="true"></button>
      <label><input type="checkbox" id="apply-to-all" checked disabled> Variar em toda a cifra</label>
      <button aria-labelledby="reset" data-icon-button="true"><span id="reset">Restaurar</span></button><button data-variant="neutral-filled">Aplicar</button>` : '';
    modal().innerHTML = `<div><div data-portal-id="preview" data-is-chords-modal="true" data-variant-open="${state.variantOpen}">
      <button type="button" data-variant="neutral-outline">Variar</button>${picker}</div></div>`;
  }

  doc.addEventListener('mouseover', (event) => {
    if (!isHydrated() || !listEl.isConnected || state.variantOpen) return;
    const diagram = /** @type {Element} */ (event.target).closest('[data-chords-list] li[data-chord-name]');
    if (diagram) { state.preview = diagram.getAttribute('data-chord-name'); render(); }
  });
  doc.addEventListener('click', (event) => {
    if (!isHydrated() || !listEl.isConnected) return;
    const t = /** @type {Element} */ (event.target);
    if (!t.closest('#chord-modal-root') || !state.preview) return;
    const button = t.closest('button');
    if (button?.textContent?.trim() === 'Variar') { state.variantOpen = true; state.selected = Math.max(0, options(state.preview).indexOf(state.current[state.preview])); render(); return; }
    if (button?.hasAttribute('data-chord-play-button')) { state.plays += 1; return; }
    if (button?.getAttribute('aria-labelledby') === 'reset') { state.selected = 0; render(); return; }
    if (button?.textContent?.trim() === 'Aplicar') {
      const chord = state.preview;
      setTimeout(() => { // reads the selection when it runs, like the site's state update
        if (state.preview !== chord) return;
        state.current[chord] = options(chord)[state.selected];
        state.applies += 1;
        state.preview = null; state.variantOpen = false;
        render();
      }, 0);
      return;
    }
    const option = t.closest('li[data-option]');
    if (option) { state.selected = Number(option.getAttribute('data-option')); render(); }
  });
  render();

  return {
    state,
    /** A capo is on ("*") or off (""): the site marks the chord labels, not the chord names. */
    setMark(/** @type {string} */ mark) { state.mark = mark; render(); },
    /** A song change: the site forgets shapes and closes the picker. */
    reset({ chords: next = state.chords, instrument: inst = state.instrument } = {}) {
      state.chords = [...next]; state.instrument = inst; state.preview = null; state.variantOpen = false;
      resetShapes(); render();
    },
    /** The user picks a shape for a chord and presses "Aplicar", all with their own clicks. */
    userPick(/** @type {string} */ chord, /** @type {string} */ mount) {
      userEvent(doc.querySelector(`[data-chords-list] li[data-chord-name="${chord}"] [data-chord-label]`), 'mouseover');
      userEvent([...modal().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Variar') ?? null, 'click');
      const i = options(chord).indexOf(mount);
      userEvent(modal().querySelector(`li[data-option="${i}"] [data-chord-label]`), 'click');
      userEvent([...modal().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Aplicar') ?? null, 'click');
    },
    /** The user opens the picker, presses "Restaurar", then "Aplicar". */
    userRestore(/** @type {string} */ chord) {
      userEvent(doc.querySelector(`[data-chords-list] li[data-chord-name="${chord}"] [data-chord-label]`), 'mouseover');
      userEvent([...modal().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Variar') ?? null, 'click');
      userEvent(modal().querySelector('button[aria-labelledby="reset"]'), 'click');
      userEvent([...modal().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Aplicar') ?? null, 'click');
    },
    /** The picker no longer offers a shape (the site changed its list). */
    dropShape(/** @type {string} */ chord, /** @type {string} */ mount) {
      const list = shapes[state.instrument][/** @type {'A'} */ (chord)];
      list.splice(list.indexOf(mount), 1);
    },
  };
}
