import { describe, it, expect, vi, afterEach } from 'vitest';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs, normalize, DEFAULTS, STORAGE_KEY } from '../extension/src/prefs.js';

afterEach(() => vi.useRealTimers());

describe('normalize', () => {
  it('fills defaults when nothing is stored', () => {
    expect(normalize(undefined)).toEqual(DEFAULTS);
    expect(DEFAULTS).toEqual({ schema: 1, enabled: true, split: null, height: null, width: null, textBase: null });
  });

  it('keeps valid values', () => {
    expect(normalize({ schema: 1, enabled: false, split: 'fullscreen', height: 100, width: 80, textBase: 121 }))
      .toEqual({ schema: 1, enabled: false, split: 'fullscreen', height: 100, width: 80, textBase: 121 });
  });

  it('drops malformed values instead of failing', () => {
    expect(normalize({ enabled: 'yes', split: 'triple', height: -5, width: '80', extra: 1 })).toEqual(DEFAULTS);
    expect(normalize('garbage')).toEqual(DEFAULTS);
    expect(normalize({ height: 80.5, width: 1000 })).toEqual(DEFAULTS);
  });
});

describe('createPrefs', () => {
  it('loads what is stored', async () => {
    const area = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: 'normal', height: 100, width: 90 } });
    const prefs = await createPrefs(area);
    expect(prefs.current).toMatchObject({ split: 'normal', height: 100, width: 90 });
  });

  it('updates in memory at once and coalesces writes', async () => {
    vi.useFakeTimers();
    const area = createFakeStorageArea();
    const prefs = await createPrefs(area, { writeDelayMs: 300 });
    prefs.update({ height: 100 });
    prefs.update({ width: 80 });
    prefs.update({ width: 70 });
    expect(prefs.current).toMatchObject({ height: 100, width: 70 });
    expect(area.writes).toBe(0);
    await vi.advanceTimersByTimeAsync(300);
    expect(area.writes).toBe(1);
    expect(area.data[STORAGE_KEY]).toMatchObject({ height: 100, width: 70 });
  });

  it('ignores invalid updates', async () => {
    const prefs = await createPrefs(createFakeStorageArea());
    prefs.update({ split: /** @type {any} */ ('sideways'), height: /** @type {any} */ (-1) });
    expect(prefs.current).toEqual(DEFAULTS);
  });

  it('forgets the remembered settings but keeps the on/off switch', async () => {
    const area = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: false, split: 'normal', height: 100, width: 80 } });
    const prefs = await createPrefs(area);
    await prefs.forget();
    expect(prefs.current).toEqual({ ...DEFAULTS, enabled: false });
    expect(area.data[STORAGE_KEY]).toEqual({ ...DEFAULTS, enabled: false });
  });

  it('follows changes made in another context', async () => {
    const area = createFakeStorageArea();
    const prefs = await createPrefs(area);
    const seen = vi.fn();
    prefs.onChange(seen);
    await area.externalSet({ [STORAGE_KEY]: { schema: 1, enabled: false, split: 'normal', height: null, width: null } });
    expect(prefs.current).toMatchObject({ enabled: false, split: 'normal' });
    expect(seen).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
  });

  it('tells listeners about its own updates', async () => {
    const prefs = await createPrefs(createFakeStorageArea());
    const seen = vi.fn();
    prefs.onChange(seen);
    prefs.update({ split: 'normal' });
    expect(seen).toHaveBeenCalledWith(expect.objectContaining({ split: 'normal' }));
  });

  it('keeps working in memory when a write fails (for example after the extension was reloaded)', async () => {
    vi.useFakeTimers();
    const area = createFakeStorageArea();
    area.set = async () => { throw new Error('Extension context invalidated.'); };
    const onError = vi.fn();
    const prefs = await createPrefs(area, { writeDelayMs: 10, onError });
    prefs.update({ split: 'normal' });
    await vi.advanceTimersByTimeAsync(10);
    await expect(prefs.forget()).resolves.toBeUndefined();
    await expect(prefs.setEnabled(false)).resolves.toBeUndefined();
    expect(prefs.current).toMatchObject({ enabled: false, split: null });
    expect(onError).toHaveBeenCalledTimes(3);
  });

  it('writes pending changes on flush', async () => {
    const area = createFakeStorageArea();
    const prefs = await createPrefs(area, { writeDelayMs: 10_000 });
    prefs.update({ split: 'normal' });
    await prefs.flush();
    expect(area.data[STORAGE_KEY]).toMatchObject({ split: 'normal' });
  });
});
