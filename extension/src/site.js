// @ts-check
// Everything the extension knows about Cifra Club's song page lives here (design D8).
// Only stable hooks: ids, names, values, data attributes, aria labels and visible text; never hashed classes.
// When the site changes, update this file and test/fixtures/song-page.html together.

/** @typedef {'none' | 'normal' | 'fullscreen'} SplitMode */
/** @typedef {'height' | 'width'} StepperKey */

/** @type {readonly SplitMode[]} */
export const SPLIT_MODES = ['none', 'normal', 'fullscreen'];

const SPLIT_BUTTON = '#full-screen';
const SPLIT_RADIOS = 'input[type="radio"][name="fullscreen-columns-mode"]';
const CHORDS = 'pre[data-chord-content]';
const MAIN = '.mainContainer';
/** Visible labels of the steppers in the "Dividir em colunas" menu. */
const STEPPER_LABELS = { height: 'Altura da coluna', width: 'Largura da coluna' };
/** The site labels the column steppers with the key-change wording. */
const INCREASE = 'button[aria-label="Aumentar tom"]';
const DECREASE = 'button[aria-label="Diminuir tom"]';
const RESTORE_DEFAULTS = 'Restaurar padrões';

/** @param {unknown} value @returns {value is SplitMode} */
export const isSplitMode = (value) => SPLIT_MODES.includes(/** @type {SplitMode} */ (value));

/** A song page shows chords and has the "Dividir em colunas" button. @param {Document} doc */
export const isSongPage = (doc) => !!doc.querySelector(CHORDS) && !!splitButton(doc);

/** @param {Document} doc @returns {HTMLElement | null} */
export const splitButton = (doc) => doc.querySelector(SPLIT_BUTTON);

/** The sidebar holding the song tools and the "Dividir em colunas" button. @param {Document} doc */
export const sidebar = (doc) => /** @type {HTMLElement | null} */ (splitButton(doc)?.closest('aside') ?? null);

/** The menu's popover; it carries data-visible="false" while its exit animation plays. */
const MENU_POPOVER = '#chord-tools-root [data-visible]';

/** Open and usable: in the DOM and not fading out. @param {Document} doc */
export const isMenuOpen = (doc) =>
  !!doc.querySelector(SPLIT_RADIOS) && doc.querySelector(MENU_POPOVER)?.getAttribute('data-visible') !== 'false';

/** Fully closed: its exit animation has finished. @param {Document} doc */
export const isMenuGone = (doc) => !doc.querySelector(SPLIT_RADIOS);

/** @param {Document} doc @param {SplitMode} mode @returns {HTMLInputElement | null} */
export const splitRadio = (doc, mode) => doc.querySelector(`${SPLIT_RADIOS}[value="${mode}"]`);

/** The split checked in the open menu, or null when the menu is closed. @param {Document} doc @returns {SplitMode | null} */
export function checkedSplit(doc) {
  const value = /** @type {HTMLInputElement | null} */ (doc.querySelector(`${SPLIT_RADIOS}:checked`))?.value;
  return isSplitMode(value) ? value : null;
}

/** @param {EventTarget | null} target @returns {HTMLInputElement | null} */
export function asSplitRadio(target) {
  return target instanceof Element && target.matches(SPLIT_RADIOS) ? /** @type {HTMLInputElement} */ (target) : null;
}

/** @param {Document} doc */
export const isSplitApplied = (doc) => doc.querySelector(MAIN)?.getAttribute('data-fullscreen') === 'true';

/** @param {Element} el @param {StepperKey} key */
function isStepperRow(el, key) {
  return !!el.querySelector(INCREASE) && [...el.querySelectorAll('span, p')].some((t) => t.textContent?.trim() === STEPPER_LABELS[key]);
}

/** @param {Element} labelEl */
function rowAround(labelEl) {
  /** @type {Element | null} */
  let el = labelEl;
  while (el && !el.querySelector(INCREASE)) el = el.parentElement;
  return el;
}

/**
 * The stepper for column height or width in the open menu.
 * @param {Document} doc @param {StepperKey} key
 * @returns {{ value: number | null, increase: HTMLButtonElement, decrease: HTMLButtonElement } | null}
 */
export function stepper(doc, key) {
  const radio = doc.querySelector(SPLIT_RADIOS);
  if (!radio) return null;
  const label = [...doc.querySelectorAll('span, p')].find((t) => t.textContent?.trim() === STEPPER_LABELS[key]);
  const row = label && rowAround(label);
  if (!row) return null;
  const increase = /** @type {HTMLButtonElement | null} */ (row.querySelector(INCREASE));
  const decrease = /** @type {HTMLButtonElement | null} */ (row.querySelector(DECREASE));
  if (!increase || !decrease) return null;
  const match = row.textContent?.match(/(\d+)\s*%/);
  return { value: match ? Number(match[1]) : null, increase, decrease };
}

/** Which stepper an element (a pressed button) belongs to. @param {Element} el @returns {StepperKey | null} */
export function stepperOf(el) {
  /** @type {Element | null} */
  let row = el.closest(`${INCREASE}, ${DECREASE}`);
  while (row && !row.matches(SPLIT_RADIOS) && !row.querySelector(SPLIT_RADIOS)) {
    if (isStepperRow(row, 'height')) return 'height';
    if (isStepperRow(row, 'width')) return 'width';
    row = row.parentElement;
  }
  return null;
}

/** The list bar's previous/next song buttons (song opened from a list); they are buttons, not links. */
const LIST_STEP = 'nav[data-list-mode] button[aria-labelledby="prevSong"], nav[data-list-mode] button[aria-labelledby="nextSong"]';

/**
 * Whether a click takes this tab to another page: a same-site link to another path, or the list bar's
 * previous/next song buttons. Clicks that open a new tab or window don't count.
 * @param {MouseEvent} event @param {Location} location
 */
export function leadsToAnotherPage(event, location) {
  if (!(event.target instanceof Element)) return false;
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (event.target.closest(LIST_STEP)) return true;
  const link = /** @type {HTMLAnchorElement | null} */ (event.target.closest('a[href]'));
  if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return false;
  const url = new URL(link.href, location.href);
  return url.origin === location.origin && url.pathname !== location.pathname;
}

/** @param {Element} el */
export function isRestoreDefaults(el) {
  const button = el.closest('button');
  return !!button && button.textContent?.trim() === RESTORE_DEFAULTS;
}

// ── Chord diagrams and the "Variar" picker (remember-chord-shapes, design Context) ──────────────────────────

const CHORD_LIST = '[data-chords-list] ul[data-instrument]';
const PICKER_ROOT = '#chord-modal-root';
const PICKER_OPEN = `${PICKER_ROOT} [data-variant-open="true"]`;

/** @param {Element | null | undefined} el */
const mountOf = (el) => el?.querySelector('[data-mount]')?.getAttribute('data-mount') ?? null;
/** @param {Element} root @param {string} text */
const buttonWithText = (root, text) =>
  /** @type {HTMLButtonElement | null} */ ([...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) ?? null);

/** The instrument the diagrams are drawn for ("guitar", "ukulele", ...). @param {Document} doc */
export const instrument = (doc) => doc.querySelector(CHORD_LIST)?.getAttribute('data-instrument') ?? null;

/** @param {Document} doc @returns {string[]} */
export const chordNames = (doc) =>
  [...doc.querySelectorAll(`${CHORD_LIST} > li[data-chord-name]`)].map((li) => /** @type {string} */ (li.getAttribute('data-chord-name')));

/** @param {Document} doc @param {string} chord @returns {HTMLElement | null} */
export const chordDiagram = (doc, chord) =>
  [...doc.querySelectorAll(`${CHORD_LIST} > li[data-chord-name]`)].find((li) => li.getAttribute('data-chord-name') === chord)
    ?? /** @type {any} */ (null);

/** The shape a diagram shows, e.g. "X 2 4 4 3 2". @param {Document} doc @param {string} chord */
export const diagramMount = (doc, chord) => mountOf(chordDiagram(doc, chord));

/** What to hover to open a diagram's "Variar" bubble (its shape). @param {Document} doc @param {string} chord */
export const diagramTarget = (doc, chord) =>
  /** @type {HTMLElement | null} */ (chordDiagram(doc, chord)?.querySelector('[data-mount]') ?? null);

/** The "Variar" button of an open diagram bubble. @param {Document} doc */
export const variarButton = (doc) => {
  const root = doc.querySelector(PICKER_ROOT);
  return root ? buttonWithText(root, 'Variar') : null;
};

/** @param {Document} doc */
export const isPickerOpen = (doc) => !!doc.querySelector(`${PICKER_OPEN} li [data-mount]`);

/** @param {Document} doc @returns {{ el: HTMLElement, mount: string, chord: string | null, selected: boolean }[]} */
export const pickerOptions = (doc) =>
  [...doc.querySelectorAll(`${PICKER_OPEN} li`)].filter((li) => li.querySelector('[data-mount]')).map((li) => ({
    el: /** @type {HTMLElement} */ (li),
    mount: /** @type {string} */ (mountOf(li)),
    // With a capo the site marks the label "C#*"; the chord itself (data-chord-name on the diagram) stays "C#".
    chord: li.querySelector('[data-chord-label]')?.textContent?.trim().replace(/\*+$/, '') || null,
    selected: li.getAttribute('data-selected') === 'true',
  }));

/** @param {Document} doc */
export const selectedOption = (doc) => pickerOptions(doc).find((o) => o.selected) ?? null;

/** What to click to select an option: its label (its middle is a "Tocar acorde" play button). @param {{ el: HTMLElement } | null | undefined} option */
export const selectTarget = (option) =>
  /** @type {HTMLElement | null} */ (option?.el.querySelector('[data-chord-label]') ?? option?.el.querySelector('[data-mount]') ?? null);

/** @param {Document} doc */
export const applyButton = (doc) => {
  const root = doc.querySelector(PICKER_OPEN);
  return root ? buttonWithText(root, 'Aplicar') : null;
};

/** @param {Element} el */
export function isApplyButton(el) {
  const button = el.closest(`${PICKER_ROOT} button`);
  return !!button && button.textContent?.trim() === 'Aplicar';
}

// ── Key, capo and tuning in the sidebar (remember-song-key, design Context) ────────────────────────────────────

/** @typedef {'key' | 'capo' | 'tuning'} KeyControl */
/** @typedef {{ key: number, capo: string | null, tuning: string | null, listKey: boolean }} KeySettings */

const KEY_ROW = '#key';
const KEY_MENU = (/** @type {'capo' | 'tuning'} */ row) => `#chord-tools-root input[type="radio"][name="${row}"]`;

/** The sidebar's "Tom" buttons (the column menu's steppers carry the same labels, but never sit in #key). @param {Document} doc */
export function keyButtons(doc) {
  const row = doc.querySelector(KEY_ROW);
  const increase = /** @type {HTMLButtonElement | null} */ (row?.querySelector(INCREASE) ?? null);
  const decrease = /** @type {HTMLButtonElement | null} */ (row?.querySelector(DECREASE) ?? null);
  return increase && decrease ? { increase, decrease } : null;
}

/** The "Capotraste" or "Afinação" row, which opens its menu. @param {Document} doc @param {'capo' | 'tuning'} row */
export const keyRow = (doc, row) => /** @type {HTMLElement | null} */ (doc.querySelector(`button#${row}`));

/**
 * Whether an element holds the header key's menu: it is the one with the "-1/2 tom" / "+1/2 tom" buttons. (Its
 * original key carries data-original only while another key is shown, so that can't identify it; seen live.)
 * @param {ParentNode | null | undefined} el
 */
const hasHalfSteps = (el) => !!el && [...el.querySelectorAll('button')].some((b) => /^[-+]1\/2 tom$/.test(b.textContent?.trim() ?? ''));

/**
 * Whether the "Capotraste", "Afinação" or key menu is open: the sidebar's and header's, or the narrow layout's (the
 * floating bar's key menu, the capo and tuning lists in #song-sheet-root).
 * @param {Document} doc @param {'capo' | 'tuning' | 'key'} row
 */
export const isKeyMenuOpen = (doc, row) =>
  row === 'key'
    ? hasHalfSteps(doc.getElementById('chord-tools-root')) || [...doc.querySelectorAll(NARROW_KEY_MENU)].some(hasHalfSteps)
    : !!doc.querySelector(KEY_MENU(row)) || !!doc.querySelector(SHEET_RADIOS(row));

/** @param {Document} doc @param {'capo' | 'tuning'} row @param {string} value @returns {HTMLInputElement | null} */
export const keyOption = (doc, row, value) =>
  /** @type {HTMLInputElement[]} */ ([...doc.querySelectorAll(KEY_MENU(row))]).find((input) => input.value === value) ?? null;

/**
 * The controls this page offers: the key (with the sidebar's buttons, or the header's key when the sidebar is
 * collapsed), capo on guitar only, tuning on guitar and viola.
 * @param {Document} doc @returns {KeyControl[]}
 */
export const offeredKeyControls = (doc) =>
  // The narrow layout keeps its rows in a sheet that is closed: settings are remembered per instrument, so a page
  // gets only those its instrument offers.
  isNarrowSongPage(doc) ? ['key', 'capo', 'tuning'] : /** @type {KeyControl[]} */ ([(keyButtons(doc) || toneText(doc) !== null) && 'key', keyRow(doc, 'capo') && 'capo', keyRow(doc, 'tuning') && 'tuning'].filter(Boolean));

/**
 * The "Restaurar" chip a capo or tuning menu leaves when no pointer followed the pick (the extension's own click);
 * a user's pointer leaves and it closes (seen live on 2026-11-29). @param {Document} doc
 */
export const restoreChip = (doc) => doc.querySelector('#chord-tools-root [data-restore-only]');

/** A click elsewhere on the page, which closes the site's open menus and chips. @param {Document} doc */
export function clickElsewhere(doc) {
  const init = { bubbles: true, cancelable: true, composed: true, button: 0 };
  const PointerEventCtor = doc.defaultView?.PointerEvent;
  if (PointerEventCtor) doc.body.dispatchEvent(new PointerEventCtor('pointerdown', { ...init, pointerType: 'mouse', isPrimary: true }));
  for (const type of ['mousedown', 'mouseup', 'click']) doc.body.dispatchEvent(new MouseEvent(type, init));
}

/** Asks page-bridge.js (in the page's world) to set the key through the site's router, as its key menu does. */
export const KEY_SHAPE_EVENT = 'cbu:set-key-shape';
/** @param {Document} doc @param {number} steps half steps from the version's original key */
export const requestKeyShape = (doc, steps) => doc.dispatchEvent(new CustomEvent(KEY_SHAPE_EVENT, { detail: steps }));

/**
 * Asks page-bridge.js to set key, capo and tuning through the site's router in one change (the narrow layout, where
 * their controls sit in sheets; spotify-song-lists D6). Only the given ones change.
 */
export const KEY_SETTINGS_EVENT = 'cbu:set-key-settings';
/** @param {Document} doc @param {{ key?: number, capo?: string, tuning?: string }} settings */
export const requestKeySettings = (doc, settings) => doc.dispatchEvent(new CustomEvent(KEY_SETTINGS_EVENT, { detail: settings }));

/** Half steps normalised to -5..6. @param {number} n */
const halfSteps = (n) => { const m = ((Math.trunc(n) % 12) + 12) % 12; return m > 6 ? m - 12 : m; };

/**
 * The page's key, capo and tuning, as the site records them in its URL: a parameter is absent at the version's
 * default. `listKey`: a list ("repertório") sets the key itself (?key=E).
 * @param {Location | URL} location @returns {KeySettings}
 */
export function keySettingsAt(location) {
  const p = new URLSearchParams(location.search);
  const shift = Number(p.get('keyShape') ?? 0);
  // The URL says "Sem capotraste" as capo=0 while its radio's value is "none" (seen live): use the radio's value.
  const capo = p.get('capo') === '0' ? 'none' : p.get('capo');
  return { key: Number.isFinite(shift) ? halfSteps(shift) : 0, capo, tuning: p.get('tuning'), listKey: p.has('key') };
}

/** The version of a song a path shows: "" for the main page, "simplificada.html", ... (null: not a song). @param {string} pathname */
export function versionOf(pathname) {
  const [artist, song, ...rest] = pathname.split('/').filter(Boolean);
  if (!artist || !song || artist.startsWith('@') || song.includes('.')) return null;
  return rest.join('/');
}

/**
 * The setting a click changes: a "Tom" button or a button of the header key's menu, or a capo/tuning option (the
 * radio or its label). Opening a menu changes nothing. `narrow` (the side panel only): also a button of the
 * floating bar's key menu, or "Aplicar"/"Restaurar" in a capo or tuning list (a pick there changes nothing yet).
 * @param {Element} el @param {{ narrow?: boolean }} [options] @returns {KeyControl | null}
 */
export function keyControlOf(el, { narrow = false } = {}) {
  if (narrow) {
    const menu = el.closest(NARROW_KEY_MENU);
    if (menu && el.closest('button') && hasHalfSteps(menu)) return 'key';
    const button = el.closest('#song-sheet-root button');
    const text = button?.textContent?.trim();
    if (button && (text === 'Aplicar' || text === 'Restaurar')) {
      const name = button.closest('#song-sheet-root')?.querySelector('input[type="radio"][name="capo"], input[type="radio"][name="tuning"]')?.getAttribute('name');
      if (name === 'capo' || name === 'tuning') return name;
    }
  }
  if (el.closest(`${KEY_ROW} ${INCREASE}, ${KEY_ROW} ${DECREASE}`)) return 'key';
  if (!el.closest('#chord-tools-root')) return null;
  // Any button of the header key's menu: a key, "+1/2 tom", "-1/2 tom", "Restaurar" (seen live on 2026-11-29).
  if (el.closest('button') && hasHalfSteps(el.closest('#chord-tools-root > *'))) return 'key';
  const input = el instanceof HTMLInputElement ? el : el.closest('li')?.querySelector('input[type="radio"]');
  const name = input?.getAttribute('name');
  return name === 'capo' || name === 'tuning' ? name : null;
}

/** The song header's key line: "A", or "C (com forma de Bb)". @param {Document} doc */
export const toneText = (doc) => doc.querySelector('[data-anchor="--chord-tone"]')?.textContent?.trim() ?? null;

/** What a "Capotraste" or "Afinação" row shows now ("2ª casa", "Padrão"). @param {Document} doc @param {'capo' | 'tuning'} row */
export const keyRowValue = (doc, row) => [...(keyRow(doc, row)?.querySelectorAll('p') ?? [])].at(-1)?.textContent?.trim() ?? null;

/** The key the chords are played in: "Bb" in "C (com forma de Bb)", else the whole key line. @param {Document} doc */
export function shapeKeyText(doc) {
  const tone = toneText(doc);
  return tone?.match(/com forma de ([^)\s]+)/)?.[1] ?? tone;
}

// ── Access to "Dividir em colunas" (respect-split-ad-gate, design Context and D1) ──────────────────────────────

/** @typedef {'pass' | 'subscriber' | 'locked'} SplitAccess */

/** Set for 24 hours (host-only) when the user watches the site's ad to the end. */
const PASS_COOKIE = 'cifraclub:fullscreen-rewarded-unlock';

/**
 * Whether the site will let a split through: the 24-hour pass from a watched ad, a subscriber (html[data-sponsor],
 * which the site sets and uses itself), or neither. Read on the page to decide whether to act; never stored.
 * @param {Document} doc @returns {SplitAccess}
 */
export function splitAccess(doc) {
  if (doc.cookie.split(/;\s*/).includes(`${PASS_COOKIE}=true`)) return 'pass';
  if (doc.documentElement.hasAttribute('data-sponsor')) return 'subscriber';
  return 'locked';
}

/** The site's ad or sign-in prompt, when it is showing. @param {Document} doc */
export const splitPrompt = (doc) => doc.querySelector('#modal-root [aria-modal="true"]');

// ── The narrow layout: below about 970 px, as in the side panel (spotify-song-lists Context, D6) ────────────────

const NARROW_KEY_MENU = 'nav[data-chord-tools] [data-menu-tools]';
const SHEET = '#song-sheet-root [data-open="true"]';
const SHEET_RADIOS = (/** @type {'capo' | 'tuning'} */ row) => `#song-sheet-root input[type="radio"][name="${row}"]`;

/**
 * A song page in the narrow layout: chords and the header's key line, but no "Dividir em colunas" or sidebar rows.
 * @param {Document} doc
 */
export const isNarrowSongPage = (doc) => !!doc.querySelector(CHORDS) && !splitButton(doc) && toneText(doc) !== null;

/** @param {Element} root @param {string} text */
const buttonNamed = (root, text) => /** @type {HTMLButtonElement | null} */ ([...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) ?? null);

/**
 * The sheet a tap on a chord's name opens: "N de M", previous and next (no wrap-around), "Restaurar" (back to 1).
 * Each step changes the page's diagram at once. With a capo its label reads "B*" for the chord "B".
 * @param {Document} doc
 */
export function shapeSheet(doc) {
  const sheet = doc.querySelector(SHEET);
  if (!sheet) return null;
  const counter = [...sheet.querySelectorAll('p')].map((p) => /^(\d+) de (\d+)$/.exec(p.textContent?.trim() ?? '')).find(Boolean);
  const chord = sheet.querySelector('[data-chord-label]')?.textContent?.trim().replace(/\*+$/, '');
  const next = buttonNamed(sheet, 'Avançar para a próxima montagem');
  const prev = buttonNamed(sheet, 'Voltar na montagem anterior');
  const restore = buttonNamed(sheet, 'Restaurar');
  if (!counter || !chord || !next || !prev || !restore) return null;
  return { el: sheet, chord, index: Number(counter[1]), count: Number(counter[2]), next, prev, restore };
}

/** What to tap to open a chord's shape sheet: its name on the diagram. @param {Document} doc @param {string} chord */
export const chordLabel = (doc, chord) => /** @type {HTMLElement | null} */ (chordDiagram(doc, chord)?.querySelector('[data-chord-label]') ?? null);

/** Closes the open sheet, as Escape does (checked live). @param {Document} doc */
export const closeSheet = (doc) => doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));

/**
 * "Continuar no site" in the "Mais praticidade no app do Cifra Club" sheet, which offers the phone app (captured in
 * test/fixtures/app-sheet-narrow.html). @param {Document} doc
 */
export function appSheetButton(doc) {
  const sheet = doc.querySelector(SHEET);
  return sheet ? buttonNamed(sheet, 'Continuar no site') : null;
}

// ── "Texto": the size of the chords (panel-reading-comfort, design Context) ─────────────────────────────────────

const TEXT_ROW = 'button#fontSize';
const TEXT_BIGGER = 'button[aria-label="Aumentar tamanho do texto"]';
/** The chords' font size at 100%: the site writes the size into the chords' own style, 1.4rem at 100%. */
const TEXT_REM = 1.4;

const TEXT_SMALLER = 'button[aria-label="Diminuir tamanho do texto"]';

/** The open "Texto" control's button for bigger (1) or smaller (-1). @param {Document} doc @param {1 | -1} dir */
export const textButton = (doc, dir) => /** @type {HTMLElement | null} */ (doc.querySelector(dir === 1 ? TEXT_BIGGER : TEXT_SMALLER));

/** The size "Texto" shows, in percent (50 to 200), read off the chords; null when the page doesn't say. @param {Document} doc */
export function textPercent(doc) {
  const size = /** @type {HTMLElement | null} */ (doc.querySelector(CHORDS))?.style.fontSize ?? '';
  const rem = /^([\d.]+)rem$/.exec(size);
  return rem ? Math.round((Number(rem[1]) / TEXT_REM) * 100) : null;
}

/** The open "Texto" control's slider and its track. @param {Document} doc */
export function textSlider(doc) {
  const slider = /** @type {HTMLElement | null} */ (doc.querySelector(TEXT_BIGGER)?.parentElement?.querySelector('[role="slider"]') ?? null);
  const track = slider?.parentElement;
  return slider && track ? { track, position: Number(slider.getAttribute('aria-valuenow')) } : null;
}

/** Where a size sits on the slider (0 to 100): 50% at 0, 100% at 35, 200% at 100 (seen live). @param {number} percent */
export const textPosition = (percent) => (percent >= 100 ? 35 + (percent - 100) * 0.65 : (percent - 50) * 0.7);

/** The sidebar's "Texto" row, or the one in the open "Opções" sheet. @param {Document} doc */
export const textRow = (doc) => /** @type {HTMLElement | null} */ (doc.querySelector(TEXT_ROW));

/** "Opções" in the narrow layout's bar, which opens the sheet with "Texto". @param {Document} doc */
export const optionsButton = (doc) => {
  const bar = /** @type {HTMLElement | null} */ (doc.querySelector('nav[data-chord-tools] [data-menu-tools]'));
  return /** @type {HTMLButtonElement | null} */ (bar?.querySelector('[data-onboarding-anchor="cifragem-options"]') ?? (bar && buttonNamed(bar, 'Opções')));
};

/** Closes "Texto" in the narrow layout, where it takes the bar's place. @param {Document} doc */
export const textBackButton = (doc) => /** @type {HTMLButtonElement | null} */ (textSlider(doc) && doc.querySelector('nav[data-chord-tools] button[aria-label="Opções"]'));

/** Whether an element belongs to the "Texto" control: its slider, buttons or "Restaurar". @param {Element} el */
export function isTextControl(el) {
  if (el.closest('button[aria-label="Redefinir tamanho da fonte"], button[aria-label="Diminuir tamanho do texto"]') || el.closest(TEXT_BIGGER)) return true;
  if (el.closest('#chord-tools-root > *')?.getAttribute('style')?.includes('--fontSize')) return true;
  const track = el.ownerDocument && textSlider(el.ownerDocument)?.track;
  return !!track?.contains(el);
}
