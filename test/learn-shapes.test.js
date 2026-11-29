import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs } from '../extension/src/prefs.js';
import { createShapesStore } from '../extension/src/shapes-store.js';
import { startShapeLearning } from '../extension/src/shapes.js';
import * as site from '../extension/src/site.js';

const SONG = '/seu-jorge/ze-do-caroco/';
const settle = () => new Promise((r) => setTimeout(r, 10));

describe('learning chord shapes from the picker', () => {
  /** @type {ReturnType<typeof createFakeSite>} */ let fake;
  /** @type {import('../extension/src/prefs.js').PrefsStore} */ let prefs;
  /** @type {import('../extension/src/shapes-store.js').ShapesStore} */ let store;
  /** @type {import('vitest').Mock} */ let onSaved;
  /** @type {() => void} */ let stop;

  beforeEach(async () => {
    fake = createFakeSite(document, { path: SONG });
    const area = createFakeStorageArea();
    prefs = await createPrefs(area);
    store = createShapesStore(area);
    onSaved = vi.fn();
    stop = startShapeLearning({ doc: document, prefs, store, isUserEvent, onSaved });
  });
  afterEach(() => stop());

  it('remembers the shape the user applies, for this song and instrument', async () => {
    fake.chords.userPick('Bm', 'X 2 4 2 3 2');
    await settle();
    expect(await store.get(SONG)).toEqual({ guitar: { Bm: 'X 2 4 2 3 2' } });
    expect(onSaved).toHaveBeenCalledWith({ kind: 'shape', chord: 'Bm', mount: 'X 2 4 2 3 2', reset: false });
  });

  it('remembers the chord by its name when a capo marks the labels "Bm*" (seen live)', async () => {
    fake.pickKeyOption('capo', '2');
    await settle();
    expect(document.querySelector('[data-chords-list] li[data-chord-name="Bm"] [data-chord-label]')?.textContent).toBe('Bm*');
    fake.chords.userPick('Bm', 'X 2 4 2 3 2');
    await settle();
    expect(await store.get(SONG)).toEqual({ guitar: { Bm: 'X 2 4 2 3 2' } });
    expect(onSaved).toHaveBeenCalledWith({ kind: 'shape', chord: 'Bm', mount: 'X 2 4 2 3 2', reset: false });
  });

  it('forgets it when the user applies the default shape again', async () => {
    fake.chords.userPick('Bm', 'X 2 4 2 3 2');
    await settle();
    fake.chords.userPick('Bm', 'X 2 4 4 3 2');
    await settle();
    expect(await store.get(SONG)).toBeNull();
    expect(onSaved).toHaveBeenLastCalledWith({ kind: 'shape', chord: 'Bm', mount: 'X 2 4 4 3 2', reset: true });
  });

  it('forgets it after "Restaurar" then "Aplicar"', async () => {
    fake.chords.userPick('Bm', 'X 2 4 2 3 2');
    await settle();
    fake.chords.userRestore('Bm');
    await settle();
    expect(await store.get(SONG)).toBeNull();
  });

  it('learns nothing from the extension\'s own clicks or while paused', async () => {
    site.diagramTarget(document, 'Bm')?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    site.variarButton(document)?.click();
    site.selectTarget(site.pickerOptions(document)[1])?.click();
    site.applyButton(document)?.click();
    await settle();
    await prefs.setEnabled(false);
    fake.chords.userPick('A', '5 7 7 6 5 5');
    await settle();
    expect(await store.get(SONG)).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('keeps instruments apart', async () => {
    createFakeSite(document, { path: SONG, instrument: 'ukulele' }).chords.userPick('Bm', 'X 4 3 2');
    await settle();
    expect(await store.get(SONG)).toEqual({ ukulele: { Bm: 'X 4 3 2' } });
  });
});
