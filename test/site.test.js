import { describe, it, expect, beforeEach } from 'vitest';
import { createFakeSite } from './fake-site.js';
import * as site from '../extension/src/site.js';

describe('site model', () => {
  /** @type {ReturnType<typeof createFakeSite>} */
  let fake;
  beforeEach(() => { fake = createFakeSite(document); });

  it('recognises a song page', () => {
    expect(site.isSongPage(document)).toBe(true);
    document.querySelector('pre[data-chord-content]')?.remove();
    expect(site.isSongPage(document)).toBe(false);
  });

  it('finds the "Dividir em colunas" button', () => {
    expect(site.splitButton(document)?.id).toBe('full-screen');
  });

  it('knows whether the menu is open and finds each radio', () => {
    expect(site.isMenuOpen(document)).toBe(false);
    site.splitButton(document)?.click();
    expect(site.isMenuOpen(document)).toBe(true);
    expect(site.splitRadio(document, 'normal')?.value).toBe('normal');
    expect(site.checkedSplit(document)).toBe('none');
  });

  it('treats a menu that is fading out as closing, not open', () => {
    site.splitButton(document)?.click();
    site.splitButton(document)?.click(); // starts the exit animation
    expect(document.querySelector('#chord-tools-root [data-visible="false"]')).not.toBeNull();
    expect(site.isMenuOpen(document)).toBe(false);
    expect(site.isMenuGone(document)).toBe(false);
  });

  it('reads the steppers', () => {
    site.splitButton(document)?.click();
    expect(site.stepper(document, 'height')?.value).toBe(80);
    expect(site.stepper(document, 'width')?.value).toBe(90);
    expect(site.stepper(document, 'width')?.increase.getAttribute('aria-label')).toBe('Aumentar tom');
  });

  it('has no steppers while the menu is closed', () => {
    expect(site.stepper(document, 'height')).toBeNull();
  });

  it('knows when the split is applied', () => {
    expect(site.isSplitApplied(document)).toBe(false);
    fake.pickSplit('normal');
    return Promise.resolve().then(() => expect(site.isSplitApplied(document)).toBe(true));
  });

  it('tells which stepper an element belongs to', () => {
    site.splitButton(document)?.click();
    const button = site.stepper(document, 'width')?.decrease;
    expect(button && site.stepperOf(button)).toBe('width');
    expect(site.stepperOf(document.body)).toBeNull();
  });

  it('recognises "Restaurar padrões", including clicks on its label', () => {
    const label = document.querySelector('button.restore span');
    expect(label && site.isRestoreDefaults(label)).toBe(true);
    expect(site.isRestoreDefaults(document.body)).toBe(false);
  });

  it('reads split modes only from the split radios', () => {
    expect(site.SPLIT_MODES).toEqual(['none', 'normal', 'fullscreen']);
  });
});

describe('site model: access to "Dividir em colunas" (respect-split-ad-gate, design D1)', () => {
  const PASS = 'cifraclub:fullscreen-rewarded-unlock';
  const clearPass = () => { document.cookie = `${PASS}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`; };

  it('reads the pass cookie, then the subscriber flag, else locked', () => {
    clearPass();
    document.documentElement.removeAttribute('data-sponsor');
    expect(site.splitAccess(document)).toBe('locked');
    document.documentElement.setAttribute('data-sponsor', '');
    expect(site.splitAccess(document)).toBe('subscriber');
    document.cookie = `${PASS}=true;path=/`;
    expect(site.splitAccess(document)).toBe('pass');
    clearPass(); // the pass expires
    document.documentElement.removeAttribute('data-sponsor');
    expect(site.splitAccess(document)).toBe('locked');
  });

  it('spots the site\'s prompt in #modal-root', async () => {
    const fake = createFakeSite(document, { subscriber: false });
    expect(site.splitPrompt(document)).toBeNull();
    fake.pickSplit('normal');
    await new Promise((r) => setTimeout(r, 10));
    expect(site.splitPrompt(document)?.textContent).toContain('Assista um anúncio rápido');
    fake.closePrompt();
    expect(site.splitPrompt(document)).toBeNull();
  });
});
