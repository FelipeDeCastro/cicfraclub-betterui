// Pins the emulation to what was observed on the live site (design.md, Context).
import { describe, it, expect } from 'vitest';
import { createFakeSite } from './fake-site.js';
import * as site from '../extension/src/site.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('fake Cifra Club song page', () => {
  it('opens and closes the menu from the split button', () => {
    createFakeSite(document);
    site.splitButton(document)?.click();
    expect(site.isMenuOpen(document)).toBe(true);
    site.splitButton(document)?.click();
    expect(site.isMenuOpen(document)).toBe(false);
  });

  it('applies a picked split at once and closes the menu a moment later', async () => {
    const fake = createFakeSite(document, { closeDelayMs: 30 });
    fake.pickSplit('normal');
    await tick();
    expect(site.isSplitApplied(document)).toBe(true);
    expect(site.isMenuOpen(document)).toBe(true);
    await new Promise((r) => setTimeout(r, 40));
    expect(site.isMenuOpen(document)).toBe(false);
  });

  it('closes the menu after a pick even if it was reopened meanwhile', async () => {
    const fake = createFakeSite(document, { closeDelayMs: 30 });
    fake.pickSplit('normal');
    await tick();
    site.splitButton(document)?.click(); // closes
    site.splitButton(document)?.click(); // reopens
    await new Promise((r) => setTimeout(r, 40));
    expect(site.isMenuOpen(document)).toBe(false);
  });

  it('steps and clamps the column height and width', async () => {
    const fake = createFakeSite(document);
    fake.pickSplit('normal'); await new Promise((r) => setTimeout(r, 40));
    fake.step('height', 'up'); fake.step('height', 'up');
    fake.step('width', 'down');
    expect(fake.state).toMatchObject({ height: 100, width: 80 });
  });

  it('resets the split, height and width on a client-side song change', async () => {
    const fake = createFakeSite(document);
    fake.pickSplit('normal'); await new Promise((r) => setTimeout(r, 40));
    fake.step('height', 'up');
    fake.goToSong('/djavan/samurai/');
    expect(location.pathname).toBe('/djavan/samurai/');
    expect(site.isSplitApplied(document)).toBe(false);
    expect(fake.state).toMatchObject({ mode: 'none', height: 80, width: 90 });
  });

  it('ignores clicks until hydrated', () => {
    const fake = createFakeSite(document, { hydrated: false });
    site.splitButton(document)?.click();
    expect(site.isMenuOpen(document)).toBe(false);
    fake.hydrate();
    site.splitButton(document)?.click();
    expect(site.isMenuOpen(document)).toBe(true);
  });
});
