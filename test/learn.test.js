import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { createPrefs } from '../extension/src/prefs.js';
import { startLearning } from '../extension/src/learn.js';
import * as site from '../extension/src/site.js';

const settle = () => new Promise((r) => setTimeout(r, 40));

describe('learning from the site menu', () => {
  /** @type {ReturnType<typeof createFakeSite>} */ let fake;
  /** @type {import('../extension/src/prefs.js').PrefsStore} */ let prefs;
  /** @type {() => void} */ let stop;
  /** @type {import('vitest').Mock} */ let onSaved;

  beforeEach(async () => {
    fake = createFakeSite(document);
    prefs = await createPrefs(createFakeStorageArea());
    onSaved = vi.fn();
    stop = startLearning({ doc: document, prefs, isUserEvent, afterRender: () => Promise.resolve(), onSaved });
  });
  afterEach(() => stop());

  it('remembers the split the user picks', async () => {
    fake.pickSplit('normal');
    expect(prefs.current.split).toBe('normal');
    fake.pickSplit('fullscreen');
    expect(prefs.current.split).toBe('fullscreen');
  });

  it('remembers "Não dividir"', () => {
    fake.pickSplit('normal');
    fake.pickSplit('none');
    expect(prefs.current.split).toBe('none');
  });

  it("never learns the extension's own clicks", () => {
    site.splitButton(document)?.click();
    const radio = site.splitRadio(document, 'normal');
    if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
    expect(prefs.current.split).toBeNull();
  });

  it('remembers column height and width after the site shows them', async () => {
    fake.pickSplit('normal'); await settle();
    fake.step('height', 'up');
    await settle();
    fake.step('width', 'down');
    await settle();
    expect(prefs.current).toMatchObject({ height: 100, width: 80 });
  });

  it('forgets everything on "Restaurar padrões"', async () => {
    fake.pickSplit('normal'); await settle();
    fake.step('height', 'up'); await settle();
    fake.restoreDefaults();
    await settle();
    expect(prefs.current).toMatchObject({ split: null, height: null, width: null });
  });

  it('learns nothing while paused', async () => {
    await prefs.setEnabled(false);
    fake.pickSplit('normal');
    expect(prefs.current.split).toBeNull();
  });

  it('reports each saved choice: split, "Não dividir" and column size', async () => {
    fake.pickSplit('normal');
    expect(onSaved).toHaveBeenLastCalledWith({ kind: 'split', split: 'normal' });
    await settle();
    fake.step('height', 'up');
    await settle();
    expect(onSaved).toHaveBeenLastCalledWith({ kind: 'size' });
    fake.pickSplit('none');
    expect(onSaved).toHaveBeenLastCalledWith({ kind: 'split', split: 'none' });
  });

  it('reports nothing for its own changes, while paused, or for "Restaurar padrões"', async () => {
    site.splitButton(document)?.click();
    site.splitRadio(document, 'normal')?.click();
    fake.restoreDefaults();
    await settle();
    await prefs.setEnabled(false);
    fake.pickSplit('normal');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('stops listening when stopped', () => {
    stop();
    fake.pickSplit('normal');
    expect(prefs.current.split).toBeNull();
  });
});
