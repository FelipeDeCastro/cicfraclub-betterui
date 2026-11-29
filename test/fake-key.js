// Emulates the sidebar's "Tom", "Capotraste" and "Afinação" observed on 2026-11-29 (remember-song-key, design Context):
// - #key holds "Diminuir tom" / "Aumentar tom" around the key shown; each press transposes every chord (A -> A#)
//   and writes ?keyShape=<half steps from the version's original key> (absent at the original).
// - #capo and #tuning open their menus into #chord-tools-root: radios name="capo" (none, 1..12) and name="tuning"
//   (default, 1/2, 1, 3/2, 2). A pick applies at once, writes capo= / tuning= (absent at the page's default; a
//   version can open with its own capo, where "Sem capotraste" writes capo=0, though its radio's value is "none")
//   and closes the menu.
// - Capo and tuning keep the chords' shapes and move the sounding key: the sidebar "Tom" shows the sounding key and
//   the header [data-anchor="--chord-tone"] reads "C (com forma de Bb)".
// - The capo row exists on guitar only, the tuning row on guitar and viola.
// - The header's key ([data-anchor="--chord-tone"]) opens a key menu into #chord-tools-root: "Restaurar", "-1/2 tom",
//   "+1/2 tom", "Ocultar" and a button per key from the original on, the current one data-selected. The original
//   carries data-original only while another key is shown; at the original key it is just data-selected (seen live).
//   A pick applies at once and the menu stays open. A click outside any menu closes the open one.
// - After a pick that no pointer followed (a script's click), the menu leaves a "Restaurar" chip
//   ([data-restore-only], anchored to the row) until a click elsewhere; a user's pointer leaves and nothing stays
//   (seen live on 2026-11-29).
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
 *   chords: { state: { instrument: string }, reset(o?: { chords?: string[], instrument?: string }): void, setMark(mark: string): void },
 *   baseChords: string[],
 *   songKey?: string, defaultCapo?: string, collapsed?: boolean, isUserEvent?: (event: Event) => boolean,
 * }} options
 * collapsed: the sidebar is collapsed ("Ocultar menu"): #key is one button, no "Tom" buttons.
 */
export function installFakeKey(doc, { isHydrated, chords, baseChords, songKey = 'A', defaultCapo = 'none', collapsed = false, isUserEvent = () => true }) {
  let base = [...baseChords];
  const win = /** @type {Window} */ (doc.defaultView);
  const rows = /** @type {HTMLElement} */ (doc.querySelector('[data-fake="key-tools"]'));
  const header = /** @type {HTMLElement} */ (doc.querySelector('[data-fake="song-header"]'));
  const root = /** @type {HTMLElement} */ (doc.getElementById('chord-tools-root'));
  const state = { songKey, defaultCapo, shape: 0, capo: defaultCapo, tuning: 'default', menu: /** @type {null | 'capo' | 'tuning' | 'key'} */ (null), chip: /** @type {null | 'capo' | 'tuning'} */ (null) };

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
    if (state.capo !== state.defaultCapo) p.set('capo', state.capo === 'none' ? '0' : state.capo); // live: "Sem capotraste" is capo=0
    if (state.tuning !== 'default') p.set('tuning', state.tuning);
    const search = p.toString();
    win.history.replaceState(null, '', win.location.pathname + (search ? `?${search}` : ''));
  }

  function render() {
    chords.setMark(state.capo === 'none' ? '' : '*');
    const tone = shapeKey() === soundingKey() ? FLATS[shapeKey()] : `${FLATS[soundingKey()]} (com forma de ${FLATS[shapeKey()]})`;
    // Nested like the live markup: each label and value sits in its own wrapper.
    rows.innerHTML = (collapsed
      ? '<li><button id="key" data-anchor="--key"><div><p>Tom</p></div></button></li>'
      : `<li><div id="key" data-anchor="--key"><div><p>Tom</p></div><div><button aria-label="Diminuir tom"></button><p>${FLATS[soundingKey()]}</p><button aria-label="Aumentar tom"></button></div></div></li>`)
      + (has('capo') ? `<li><button id="capo" data-anchor="--capo"><div><p>Capotraste</p></div><span><p>${capoLabel()}</p></span></button></li>` : '')
      + (has('tuning') ? `<li><button id="tuning" data-anchor="--tuning"><div><p>Afinação</p></div><span><p>${tuningLabel()}</p></span></button></li>` : '');
    header.innerHTML = `<span>Tom :</span><button type="button" data-anchor="--chord-tone">${tone}</button>`
      + (state.tuning !== 'default' ? `<span>Afinação :</span><button type="button" data-anchor="--chord-tuning">${tuningLabel()}</button>` : '')
      + (state.capo !== 'none' ? `<span>Capotraste :</span><button type="button" data-anchor="--chord-capo">${capoLabel()}</button>` : '');
    root.querySelector('[data-menu="key-tools"]')?.remove();
    if (!state.menu && state.chip) {
      root.insertAdjacentHTML('beforeend', `<div data-menu="key-tools" data-visible="true" data-restore-only="true" style="position-anchor: --${state.chip}"><button><span>Restaurar</span></button></div>`);
      return;
    }
    if (!state.menu) return;
    if (state.menu === 'key') {
      const keys = Array.from({ length: 12 }, (_, i) => mod(pitch(state.songKey) + i));
      root.insertAdjacentHTML('beforeend', `<div data-menu="key-tools" data-visible="true"><div>`
        + ['Restaurar', '-1/2 tom', '+1/2 tom', 'Ocultar'].map((label) => `<button data-variant="neutral-clear"><span>${label}</span></button>`).join('')
        + keys.map((k, i) => `<button data-radius="small"${i === 0 && k !== shapeKey() ? ' data-original="true"' : ''}${k === shapeKey() ? ' data-selected="true"' : ''}><p>${FLATS[k]}</p></button>`).join('')
        + '</div></div>');
      return;
    }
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
    if (row) { state.menu = state.menu === row ? null : row; state.chip = null; render(); return; }
    if (t.closest('[data-anchor="--chord-tone"]')) { state.menu = 'key'; render(); return; }
    const inKeyMenu = state.menu === 'key' && t.closest('[data-menu="key-tools"] button');
    if (inKeyMenu) {
      const label = inKeyMenu.textContent?.trim() ?? '';
      if (label === 'Ocultar') state.menu = null;
      else if (label === 'Restaurar') setShape(0);
      else if (label === '+1/2 tom' || label === '-1/2 tom') setShape(state.shape + (label.startsWith('+') ? 1 : -1));
      else setShape(pitch(label) - pitch(state.songKey));
      writeUrl(); render(); return;
    }
    if (t instanceof HTMLInputElement && t.closest('[data-menu="key-tools"]') && (t.name === 'capo' || t.name === 'tuning')) {
      state[t.name] = t.value;
      state.menu = null;
      state.chip = isUserEvent(event) ? null : t.name; // no pointer followed the pick: the "Restaurar" chip stays
      writeUrl(); render();
      return;
    }
    if ((state.menu || state.chip) && !t.closest('#chord-tools-root')) { state.menu = null; state.chip = null; render(); } // a click outside closes it
  });

  /** Reads the page's URL on load, like the site (keyShape, capo, tuning, and a list's key). */
  function load() {
    const p = params();
    const listKey = p.get('key');
    setShape(listKey ? pitch(listKey) - pitch(state.songKey) : Number(p.get('keyShape') ?? 0));
    const capo = p.get('capo');
    state.capo = capo === null ? state.defaultCapo : capo === '0' ? 'none' : capo;
    state.tuning = p.get('tuning') ?? 'default';
    state.menu = null;
    render();
  }
  load();
  // Next.js's router, as the live site exposes it: replace() updates the URL and the page re-renders from it.
  /** @type {any} */ (win).next = { router: { replace: (/** @type {string} */ url) => { win.history.replaceState(null, '', url); const menu = state.menu; load(); state.menu = menu; render(); } } };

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
