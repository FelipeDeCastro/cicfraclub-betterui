// @ts-check
// The remembered settings, kept in chrome.storage.sync (design D7).
import { isSplitMode } from './site.js';

/** @typedef {import('./site.js').SplitMode} SplitMode */
/**
 * @typedef {{ schema: 1, enabled: boolean, split: SplitMode | null, height: number | null, width: number | null, textBase: number | null }} Prefs
 * `null` means never set: nothing is applied. textBase: the text size of songs without one of their own (text.js).
 */
/** @typedef {Partial<Omit<Prefs, 'schema'>>} PrefsPatch */
/**
 * The part of chrome.storage.StorageArea used here.
 * @typedef {{
 *   get(key: string): Promise<Record<string, unknown>>,
 *   set(items: Record<string, unknown>): Promise<void>,
 *   onChanged: { addListener(l: (changes: Record<string, { newValue?: unknown }>) => void): void }
 * }} StorageArea
 */

export const STORAGE_KEY = 'prefs';

/** @type {Readonly<Prefs>} */
export const DEFAULTS = Object.freeze({ schema: 1, enabled: true, split: null, height: null, width: null, textBase: null });

/** A column percentage the site could show. @param {unknown} v @returns {v is number} */
const isPercent = (v) => Number.isInteger(v) && /** @type {number} */ (v) > 0 && /** @type {number} */ (v) <= 200;

/** @param {unknown} raw @returns {Prefs} */
export function normalize(raw) {
  const r = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {};
  return {
    schema: 1,
    enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULTS.enabled,
    split: isSplitMode(r.split) ? r.split : null,
    height: isPercent(r.height) ? r.height : null,
    width: isPercent(r.width) ? r.width : null,
    textBase: isPercent(r.textBase) ? r.textBase : null,
  };
}

/** Keeps only the valid fields of a patch. @param {PrefsPatch} patch @returns {PrefsPatch} */
function validPatch(patch) {
  /** @type {PrefsPatch} */
  const out = {};
  if (typeof patch.enabled === 'boolean') out.enabled = patch.enabled;
  if ('split' in patch && (patch.split === null || isSplitMode(patch.split))) out.split = patch.split;
  for (const key of /** @type {const} */ (['height', 'width', 'textBase'])) {
    if (key in patch && (patch[key] === null || isPercent(patch[key]))) out[key] = patch[key];
  }
  return out;
}

/**
 * @param {StorageArea} area
 * @param {{ writeDelayMs?: number, onError?: (error: unknown) => void }} [options]
 *   writes are coalesced (storage.sync allows ~120 writes a minute); a failed write (quota, or the extension
 *   reloaded under an open tab: "Extension context invalidated") is reported to onError, never thrown.
 */
export async function createPrefs(area, { writeDelayMs = 300, onError = () => {} } = {}) {
  let current = normalize((await area.get(STORAGE_KEY))[STORAGE_KEY]);
  /** @type {Set<(prefs: Prefs) => void>} */
  const listeners = new Set();
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;

  const notify = () => { for (const l of listeners) l(current); };
  const write = async () => {
    clearTimeout(timer);
    timer = undefined;
    try {
      await area.set({ [STORAGE_KEY]: current });
    } catch (error) {
      onError(error);
    }
  };

  area.onChanged.addListener((changes) => {
    if (!(STORAGE_KEY in changes) || timer) return; // a pending local write wins
    const next = normalize(changes[STORAGE_KEY].newValue);
    if (JSON.stringify(next) === JSON.stringify(current)) return;
    current = next;
    notify();
  });

  return {
    get current() { return current; },
    /** Applies at once in memory; writes after a quiet period. @param {PrefsPatch} patch */
    update(patch) {
      const valid = validPatch(patch);
      if (!Object.keys(valid).length) return;
      current = { ...current, ...valid };
      notify();
      clearTimeout(timer);
      timer = setTimeout(write, writeDelayMs);
    },
    /** Forgets split, height and width; keeps the on/off switch and the songs' usual text size. Writes at once. */
    async forget() {
      current = { ...DEFAULTS, enabled: current.enabled, textBase: current.textBase };
      notify();
      await write();
    },
    /** @param {boolean} enabled */
    async setEnabled(enabled) {
      current = { ...current, enabled };
      notify();
      await write();
    },
    async flush() { if (timer) await write(); },
    /** @param {(prefs: Prefs) => void} listener */
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

/** @typedef {Awaited<ReturnType<typeof createPrefs>>} PrefsStore */
