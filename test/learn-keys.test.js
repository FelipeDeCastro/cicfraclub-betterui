import { describe, it, expect, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { loadMessages } from './i18n.js';
import { createPrefs } from '../extension/src/prefs.js';
import { createShapesStore } from '../extension/src/shapes-store.js';
import { startKeyLearning, KEY_NOTICES } from '../extension/src/keys.js';
import * as site from '../extension/src/site.js';

const SONG = '/bob-marley/three-little-birds/';
const settle = () => new Promise((r) => setTimeout(r, 30));
const FAST = { pollMs: 2, menuTimeoutMs: 60 };

describe('learning key, capo and tuning from the sidebar (remember-song-key, design D4)', () => {
  /** @type {ReturnType<typeof createFakeSite>} */ let fake;
  /** @type {import('../extension/src/prefs.js').PrefsStore} */ let prefs;
  /** @type {import('../extension/src/shapes-store.js').ShapesStore} */ let store;
  /** @type {import('vitest').Mock} */ let onSaved;
  /** @type {import('vitest').Mock} */ let onBusy;
  /** @type {() => void} */ let stop;

  /** @param {string} [path] @param {Parameters<typeof createFakeSite>[1]} [options] */
  async function start(path = SONG, options = {}) {
    fake = createFakeSite(document, { path, songKey: 'A', ...options });
    const area = createFakeStorageArea();
    prefs = await createPrefs(area);
    store = createShapesStore(area);
    onSaved = vi.fn();
    onBusy = vi.fn();
    stop = startKeyLearning({ doc: document, prefs, store, isUserEvent, timing: FAST, onSaved, onBusy });
  }
  afterEach(() => stop());

  it('remembers a transposition for this version and instrument, and tells the controller while it learns', async () => {
    await start();
    fake.keyStep('up');
    expect(onBusy).toHaveBeenLastCalledWith(true);
    await settle();
    expect((await store.getSong(SONG))?.keys).toEqual({ '': { guitar: { key: 1 } } });
    expect(onSaved).toHaveBeenCalledWith({ control: 'key', reset: false, value: 'Bb' });
    expect(onBusy).toHaveBeenLastCalledWith(false);
  });

  it('remembers a key picked in the header\'s key menu, its half steps and its "Restaurar"', async () => {
    await start();
    /** @type {HTMLButtonElement} */ (document.querySelector('[data-anchor="--chord-tone"]')).click();
    const pick = (/** @type {string} */ text) => fake.keyMenuPick(text);
    pick('C'); await settle();
    expect((await store.getSong(SONG))?.keys).toEqual({ '': { guitar: { key: 3 } } });
    pick('+1/2 tom'); await settle();
    expect((await store.getSong(SONG))?.keys).toEqual({ '': { guitar: { key: 4 } } });
    pick('Restaurar'); await settle();
    expect(await store.getSong(SONG)).toBeNull();
    expect(onSaved).toHaveBeenLastCalledWith({ control: 'key', reset: true, value: 'A' });
  });

  it('remembers a capo and a tuning picked by their labels, each on its own', async () => {
    await start();
    fake.pickKeyOption('capo', '2');
    await settle();
    fake.pickKeyOption('tuning', '1/2');
    await settle();
    expect((await store.getSong(SONG))?.keys).toEqual({ '': { guitar: { capo: '2', tuning: '1/2' } } });
    expect(onSaved).toHaveBeenCalledTimes(2);
    expect(onSaved).toHaveBeenCalledWith({ control: 'capo', reset: false, value: '2ª casa' });
    expect(onSaved).toHaveBeenCalledWith({ control: 'tuning', reset: false, value: '1/2 tom abaixo' });
  });

  it('forgets a setting brought back to the page default, keeping the others', async () => {
    await start();
    fake.keyStep('up'); await settle();
    fake.pickKeyOption('capo', '2'); await settle();
    fake.pickKeyOption('capo', 'none'); await settle();
    expect((await store.getSong(SONG))?.keys).toEqual({ '': { guitar: { key: 1 } } });
    expect(onSaved).toHaveBeenLastCalledWith({ control: 'capo', reset: true, value: 'Sem capotraste' });
    fake.keyStep('down'); await settle();
    expect(await store.getSong(SONG)).toBeNull();
  });

  it('remembers "Sem capotraste" on a version that opens with its own capo', async () => {
    const path = '/tim-maia/azul-da-cor-do-mar/simplificada.html';
    await start(path, { songKey: 'G', defaultCapo: '2' });
    fake.pickKeyOption('capo', 'none');
    await settle();
    expect((await store.getSong('/tim-maia/azul-da-cor-do-mar/'))?.keys).toEqual({ 'simplificada.html': { guitar: { capo: 'none' } } });
  });

  it('learns nothing from the column menu steppers, the extension\'s own clicks, or while paused', async () => {
    await start();
    fake.pickSplit('normal'); await settle();
    fake.step('height', 'up'); await settle();
    site.keyButtons(document)?.increase.click(); // the extension's own (untrusted) click
    await settle();
    await prefs.update({ enabled: false });
    fake.keyStep('up'); await settle();
    expect(await store.getSong(SONG)).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('leaves key changes to a list, but learns capo and tuning there', async () => {
    await start(`${SONG}?songbookId=9&key=C`);
    fake.keyStep('up'); await settle();
    fake.pickKeyOption('capo', '3'); await settle();
    expect((await store.getSong(SONG))?.keys).toEqual({ '': { guitar: { capo: '3' } } });
  });

  it('has notices for every setting, in Portuguese and English', () => {
    for (const locale of /** @type {const} */ (['pt_BR', 'en'])) {
      const messages = loadMessages(locale);
      for (const key of Object.values(KEY_NOTICES).flatMap((n) => [n.saved, n.reset])) expect(messages[key]?.message, `${locale} ${key}`).toBeTruthy();
    }
  });
});
