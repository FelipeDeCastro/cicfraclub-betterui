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

/** What to click to open a diagram's bubble (its shape, not empty space around it). @param {Document} doc @param {string} chord */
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
    chord: li.querySelector('[data-chord-label]')?.textContent?.trim() ?? null,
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
