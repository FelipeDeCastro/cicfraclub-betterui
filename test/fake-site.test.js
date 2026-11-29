// Pins the emulation to what was observed on the live site (design.md, Context).
import { describe, it, expect } from 'vitest';
import { createFakeSite } from './fake-site.js';
import * as site from '../extension/src/site.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('fake Cifra Club song page', () => {
  it('opens the menu and closes it with an exit animation', async () => {
    createFakeSite(document, { exitMs: 20 });
    site.splitButton(document)?.click();
    expect(site.isMenuOpen(document)).toBe(true);
    site.splitButton(document)?.click();
    expect(site.isMenuOpen(document)).toBe(false);
    expect(site.isMenuGone(document)).toBe(false); // still fading out
    await new Promise((r) => setTimeout(r, 30));
    expect(site.isMenuGone(document)).toBe(true);
  });

  it('applies a picked split at once and closes the menu a moment later', async () => {
    const fake = createFakeSite(document, { closeDelayMs: 30, exitMs: 20 });
    fake.pickSplit('normal');
    await tick();
    expect(site.isSplitApplied(document)).toBe(true);
    expect(site.isMenuOpen(document)).toBe(true);
    await new Promise((r) => setTimeout(r, 40));
    expect(site.isMenuOpen(document)).toBe(false);
    await new Promise((r) => setTimeout(r, 20));
    expect(site.isMenuGone(document)).toBe(true);
  });

  it('closes the menu after a pick even if it was reopened meanwhile', async () => {
    const fake = createFakeSite(document, { closeDelayMs: 30, exitMs: 10 });
    fake.pickSplit('normal');
    await tick();
    site.splitButton(document)?.click(); // closes
    site.splitButton(document)?.click(); // reopens
    await new Promise((r) => setTimeout(r, 50));
    expect(site.isMenuGone(document)).toBe(true);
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

describe('fake chord diagrams and "Variar" picker', () => {
  it('applies a picked shape to the diagram a moment later, saves nothing, and forgets it on a song change', async () => {
    const fake = createFakeSite(document);
    expect(document.querySelector('[data-chord-name="Bm"] [data-mount]')?.getAttribute('data-mount')).toBe('X 2 4 4 3 2');
    fake.chords.userPick('Bm', 'X 2 4 2 3 2');
    expect(document.querySelector('[data-chord-name="Bm"] [data-mount]')?.getAttribute('data-mount')).toBe('X 2 4 4 3 2');
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelector('[data-chord-name="Bm"] [data-mount]')?.getAttribute('data-mount')).toBe('X 2 4 2 3 2');
    expect(document.getElementById('chord-modal-root')?.children).toHaveLength(0);
    fake.goToSong('/djavan/samurai/');
    expect(document.querySelector('[data-chord-name="Bm"] [data-mount]')?.getAttribute('data-mount')).toBe('X 2 4 4 3 2');
  });

  it('plays rather than selects when the play button over an option is clicked', () => {
    const fake = createFakeSite(document);
    document.querySelector('[data-chord-name="Bm"] [data-chord-label]')?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    [...document.querySelectorAll("#chord-modal-root button")].map((b) => /** @type {HTMLButtonElement} */ (b)).find((b) => b.textContent?.trim() === 'Variar')?.click();
    /** @type {HTMLButtonElement | null} */ (document.querySelector('#chord-modal-root li[data-option="1"] [data-chord-play-button]'))?.click();
    expect(fake.chords.state.plays).toBe(1);
    expect(document.querySelector('#chord-modal-root li[data-option="0"]')?.hasAttribute('data-selected')).toBe(true);
  });
});
