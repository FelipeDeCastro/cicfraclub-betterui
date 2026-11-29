// Emulates the sidebar's "Tom", "Capotraste" and "Afinação" observed on 2026-11-29 (remember-song-key, design Context):
// - #key holds "Diminuir tom" / "Aumentar tom" around the key shown; each press transposes every chord (A -> A#)
//   and writes ?keyShape=<half steps from the version's original key> (absent at the original).
// - #capo and #tuning open their menus into #chord-tools-root: radios name="capo" (none, 1..12) and name="tuning"
//   (default, 1/2, 1, 3/2, 2). A pick applies at once, writes capo= / tuning= (absent at the page's default; a
//   version can open with its own capo, where "Sem capotraste" writes capo=none) and closes the menu.
// - Capo and tuning keep the chords' shapes and move the sounding key: the sidebar "Tom" shows the sounding key and
//   the header [data-anchor="--chord-tone"] reads "C (com forma de Bb)".
// - The capo row exists on guitar only, the tuning row on guitar and viola.
// - ?key=C (lists) sets the key shown. Nothing is saved: a song change brings the version's defaults back.

const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TUNINGS = [['default', 'Padrão', 0], ['1/2', '1/2 tom abaixo', 1], ['1', '1 tom abaixo', 2], ['3/2', '1 tom e 1/2 abaixo', 3], ['2', '2 tons abaixo', 4]];
const CAPOS = ['none', ...Array.from({ length: 12 }, (_, i) => String(i + 1))];

/** @param {string} name */
const pitch = (name) => { const i = SHARPS.indexOf(name); return i >= 0 ? i : FLATS.indexOf(name); };
const mod = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
/** A chord name moved by n half steps, the way the site spells it (sharps). @param {string} chord @param {number} n */
export const transpose = (chord, n) => {
  const m = /^([A-G][#b]?)(.*)$/.exec(chord);
  return m ? SHARPS[mod(pitch(m[1]) + n)] + m[2] : chord;
};

/**
 * @param {Document} doc
 * @param {{
 *   isHydrated: () => boolean,
 *   chords: { state: { instrument: string }, reset(o?: { chords?: string[], instrument?: string }): void },
 *   baseChords: string[],
 *   songKey?: string, defaultCapo?: string,
 * }} options
 */
export function installFakeKey(doc, { isHydrated, chords, baseChords, songKey = 'A', defaultCapo = 'none' }) {
  let base = [...baseChords];
  const win = /** @type {Window} */ (doc.defaultView);
  const rows = /** @type {HTMLElement} */ (doc.querySelector('[data-fake="key-tools"]'));
  const header = /** @type {HTMLElement} */ (doc.querySelector('[data-fake="song-header"]'));
  const root = /** @type {HTMLElement} */ (doc.getElementById('chord-tools-root'));
  const state = { songKey, defaultCapo, shape: 0, capo: defaultCapo, tuning: 'default', menu: /** @type {null | 'capo' | 'tuning'} */ (null) };

  const params = () => new URLSearchParams(win.location.search);
  const has = (/** @type {'capo' | 'tuning'} */ row) => row === 'capo' ? chords.state.instrument === 'guitar' : ['guitar', 'viola'].includes(chords.state.instrument);
  const down = () => /** @type {number} */ (TUNINGS.find(([v]) => v === state.tuning)?.[2] ?? 0);
  const shapeKey = () => mod(pitch(state.songKey) + state.shape);
  const soundingKey = () => mod(shapeKey() + (state.capo === 'none' ? 0 : Number(state.capo)) - down());
  const capoLabel = () => (state.capo === 'none' ? 'Sem capotraste' : `${state.capo}ª casa`);
  const tuningLabel = () => /** @type {string} */ (TUNINGS.find(([v]) => v === state.tuning)?.[1]);

  /** Mirrors the state into the URL, as the site does: a parameter is absent at the version's default. */
  function writeUrl() {
    const p = params();
    for (const k of ['keyShape', 'capo', 'tuning']) p.delete(k);
    if (state.shape && !p.has('key')) p.set('keyShape', String(state.shape)); // a list's ?key= already says it (assumed; check live)
    if (state.capo !== state.defaultCapo) p.set('capo', state.capo);
    if (state.tuning !== 'default') p.set('tuning', state.tuning);
    const search = p.toString();
    win.history.replaceState(null, '', win.location.pathname + (search ? `?${search}` : ''));
  }

  function render() {
    const tone = shapeKey() === soundingKey() ? FLATS[shapeKey()] : `${FLATS[soundingKey()]} (com forma de ${FLATS[shapeKey()]})`;
    rows.innerHTML = `<li><div id="key" data-anchor="--key"><p>Tom</p><button aria-label="Diminuir tom"></button><p>${FLATS[soundingKey()]}</p><button aria-label="Aumentar tom"></button></div></li>`
      + (has('capo') ? `<li><button id="capo" data-anchor="--capo"><p>Capotraste</p><p>${capoLabel()}</p></button></li>` : '')
      + (has('tuning') ? `<li><button id="tuning" data-anchor="--tuning"><p>Afinação</p><p>${tuningLabel()}</p></button></li>` : '');
    header.innerHTML = `<span>Tom :</span><button type="button" data-anchor="--chord-tone">${tone}</button>`
      + (state.tuning !== 'default' ? `<span>Afinação :</span><button type="button" data-anchor="--chord-tuning">${tuningLabel()}</button>` : '')
      + (state.capo !== 'none' ? `<span>Capotraste :</span><button type="button" data-anchor="--chord-capo">${capoLabel()}</button>` : '');
    root.querySelector('[data-menu="key-tools"]')?.remove();
    if (!state.menu) return;
    const options = state.menu === 'capo'
      ? CAPOS.map((v) => [v, v === 'none' ? 'Sem capotraste' : `${v}ª casa`])
      : TUNINGS.map(([v, label]) => [v, label]);
    const current = state.menu === 'capo' ? state.capo : state.tuning;
    root.insertAdjacentHTML('beforeend', `<div data-menu="key-tools" data-visible="true"><ul>${options.map(([v, label]) =>
      `<li><label><p>${label}</p><label><input type="radio" value="${v}" name="${state.menu}"${v === current ? ' checked' : ''}></label></label></li>`).join('')}</ul></div>`);
  }

  /** Sets the key and redraws the chords in it (the site re-renders them with their default shapes). */
  function setShape(/** @type {number} */ shape) {
    const n = mod(shape);
    state.shape = n > 6 ? n - 12 : n;
    chords.reset({ chords: base.map((c) => transpose(c, state.shape)) });
  }

  doc.addEventListener('click', (event) => {
    if (!isHydrated() || !rows.isConnected) return;
    const t = /** @type {Element} */ (event.target);
    const step = t.closest('#key button[aria-label]');
    if (step) {
      setShape(state.shape + (step.getAttribute('aria-label') === 'Aumentar tom' ? 1 : -1));
      writeUrl(); render(); return;
    }
    const row = /** @type {'capo' | 'tuning' | undefined} */ (t.closest('#capo, #tuning')?.id);
    if (row) { state.menu = state.menu === row ? null : row; render(); return; }
    if (t instanceof HTMLInputElement && t.closest('[data-menu="key-tools"]') && (t.name === 'capo' || t.name === 'tuning')) {
      state[t.name] = t.value;
      state.menu = null;
      writeUrl(); render();
    }
  });

  /** Reads the page's URL on load, like the site (keyShape, capo, tuning, and a list's key). */
  function load() {
    const p = params();
    const listKey = p.get('key');
    setShape(listKey ? pitch(listKey) - pitch(state.songKey) : Number(p.get('keyShape') ?? 0));
    state.capo = p.get('capo') ?? state.defaultCapo;
    state.tuning = p.get('tuning') ?? 'default';
    state.menu = null;
    render();
  }
  load();

  return {
    state,
    render,
    /** A song change: the new version's defaults, from its URL. */
    reset(/** @type {{ songKey?: string, defaultCapo?: string, baseChords?: string[] }} */ { songKey: k = state.songKey, defaultCapo: c = 'none', baseChords: b = base } = {}) {
      Object.assign(state, { songKey: k, defaultCapo: c });
      base = [...b];
      load();
    },
  };
}
