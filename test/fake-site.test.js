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

  it('steps and clamps the column height and width to the live values', async () => {
    const fake = createFakeSite(document);
    fake.pickSplit('normal'); await new Promise((r) => setTimeout(r, 40));
    fake.step('height', 'up');
    expect(fake.state.height).toBe(100);
    fake.step('height', 'up'); // clamps at 100
    expect(fake.state.height).toBe(100);
    fake.step('height', 'down');
    expect(fake.state.height).toBe(80);
    fake.step('height', 'down');
    expect(fake.state.height).toBe(50);
    fake.step('height', 'down'); // clamps at 50
    expect(fake.state.height).toBe(50);
    fake.step('width', 'down');
    fake.step('width', 'down'); // clamps at 80
    expect(fake.state.width).toBe(80);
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

describe('fake key, capo and tuning (remember-song-key, design Context)', () => {
  const q = () => new URLSearchParams(location.search);
  const tone = () => document.querySelector('[data-anchor="--chord-tone"]')?.textContent;
  const sidebarKey = () => [...document.querySelectorAll('#key p')].at(-1)?.textContent;
  const chordNames = () => [...document.querySelectorAll('[data-chords-list] li[data-chord-name]')].map((li) => li.getAttribute('data-chord-name'));

  it('transposes on the sidebar "Tom" buttons and writes keyShape to the URL', () => {
    createFakeSite(document, { path: '/bob-marley/three-little-birds/', songKey: 'A' });
    expect(tone()).toBe('A');
    /** @type {HTMLButtonElement} */ (document.querySelector('#key button[aria-label="Aumentar tom"]')).click();
    expect(q().get('keyShape')).toBe('1');
    expect(tone()).toBe('Bb');
    expect(sidebarKey()).toBe('Bb');
    expect(chordNames()).toEqual(['A#', 'Cm', 'D#']);
    /** @type {HTMLButtonElement} */ (document.querySelector('#key button[aria-label="Diminuir tom"]')).click();
    expect(q().has('keyShape')).toBe(false);
    expect(chordNames()).toEqual(['A', 'Bm', 'D']);
  });

  it('opens the capo menu into #chord-tools-root; a pick applies it, writes capo= and closes the menu', () => {
    createFakeSite(document, { path: '/bob-marley/three-little-birds/', songKey: 'A' });
    /** @type {HTMLButtonElement} */ (document.querySelector('#capo')).click();
    const radios = [...document.querySelectorAll('#chord-tools-root input[name="capo"]')].map((r) => /** @type {HTMLInputElement} */ (r).value);
    expect(radios).toEqual(['none', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);
    /** @type {HTMLInputElement} */ (document.querySelector('#chord-tools-root input[name="capo"][value="2"]')).click();
    expect(q().get('capo')).toBe('2');
    expect(document.querySelector('#chord-tools-root input[name="capo"]')).toBeNull();
    expect([...document.querySelectorAll('#capo p')].at(-1)?.textContent).toBe('2ª casa');
    expect(tone()).toBe('B (com forma de A)');
    expect(sidebarKey()).toBe('B');
    expect(chordNames()).toEqual(['A', 'Bm', 'D']); // shapes kept
  });

  it('applies a tuning without rewriting the chords, and drops a parameter back at the default', () => {
    createFakeSite(document, { path: '/bob-marley/three-little-birds/', songKey: 'A' });
    /** @type {HTMLButtonElement} */ (document.querySelector('#tuning')).click();
    expect([...document.querySelectorAll('#chord-tools-root input[name="tuning"]')].map((r) => /** @type {HTMLInputElement} */ (r).value))
      .toEqual(['default', '1/2', '1', '3/2', '2']);
    /** @type {HTMLInputElement} */ (document.querySelector('#chord-tools-root input[name="tuning"][value="1/2"]')).click();
    expect(q().get('tuning')).toBe('1/2');
    expect(tone()).toBe('Ab (com forma de A)');
    expect(chordNames()).toEqual(['A', 'Bm', 'D']);
    /** @type {HTMLButtonElement} */ (document.querySelector('#tuning')).click();
    /** @type {HTMLInputElement} */ (document.querySelector('#chord-tools-root input[name="tuning"][value="default"]')).click();
    expect(q().has('tuning')).toBe(false);
  });

  it('opens a version with its own capo; "Sem capotraste" there writes capo=0 (seen live)', () => {
    createFakeSite(document, { path: '/tim-maia/azul-da-cor-do-mar/simplificada.html', songKey: 'G', defaultCapo: '2' });
    expect(tone()).toBe('A (com forma de G)');
    /** @type {HTMLButtonElement} */ (document.querySelector('#capo')).click();
    /** @type {HTMLInputElement} */ (document.querySelector('#chord-tools-root input[name="capo"][value="none"]')).click();
    expect(q().get('capo')).toBe('0');
    expect(tone()).toBe('G');
  });

  it('offers capo on guitar only, and tuning on guitar and viola', () => {
    createFakeSite(document, { instrument: 'ukulele' });
    expect(document.querySelector('#key')).not.toBeNull();
    expect(document.querySelector('#capo')).toBeNull();
    expect(document.querySelector('#tuning')).toBeNull();
  });

  it('forgets key, capo and tuning on a song change', () => {
    const fake = createFakeSite(document, { path: '/bob-marley/three-little-birds/', songKey: 'A' });
    /** @type {HTMLButtonElement} */ (document.querySelector('#key button[aria-label="Aumentar tom"]')).click();
    fake.goToSong('/djavan/samurai/');
    expect(location.search).toBe('');
    expect(tone()).toBe('A');
  });

  it('honours ?key= from a list: the key shown is the list\'s', () => {
    createFakeSite(document, { path: '/bob-marley/three-little-birds/?key=C', songKey: 'A' });
    expect(tone()).toBe('C');
  });
});

describe('fake key menu (live 2026-11-29: opened from the header key, closed by a click outside)', () => {
  const q = () => new URLSearchParams(location.search);
  const menuButton = (/** @type {string} */ text) => /** @type {HTMLButtonElement | undefined} */ (
    [...document.querySelectorAll('#chord-tools-root button')].find((b) => b.textContent?.trim() === text));

  it('opens from the header key and offers every key; the original is marked only once another key is shown', () => {
    createFakeSite(document, { songKey: 'A' });
    /** @type {HTMLButtonElement} */ (document.querySelector('[data-anchor="--chord-tone"]')).click();
    expect(document.querySelector('#chord-tools-root button[data-original]')).toBeNull(); // at the original key (seen live)
    expect(document.querySelector('#chord-tools-root button[data-selected]')?.textContent).toBe('A');
    menuButton('C')?.click();
    expect(document.querySelector('#chord-tools-root button[data-original]')?.textContent).toBe('A');
    expect(document.querySelector('#chord-tools-root button[data-selected]')?.textContent).toBe('C');
    expect(menuButton('+1/2 tom')).toBeDefined();
    expect(menuButton('Restaurar')).toBeDefined();
  });

  it('picks a key, steps half tones and restores, staying open; a click outside closes it', () => {
    createFakeSite(document, { songKey: 'A' });
    /** @type {HTMLButtonElement} */ (document.querySelector('[data-anchor="--chord-tone"]')).click();
    menuButton('C')?.click();
    expect(q().get('keyShape')).toBe('3');
    menuButton('+1/2 tom')?.click();
    expect(q().get('keyShape')).toBe('4');
    menuButton('Restaurar')?.click();
    expect(q().has('keyShape')).toBe(false);
    expect(menuButton('+1/2 tom')).toBeDefined(); // still open
    document.querySelector('pre[data-chord-content]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(menuButton('+1/2 tom')).toBeUndefined();
  });
});

// The gate on "Dividir em colunas" observed on 2026-11-29 (respect-split-ad-gate, design Context).
describe('fake "Dividir em colunas" ad gate', () => {
  const PASS = 'cifraclub:fullscreen-rewarded-unlock';
  const prompt = () => document.querySelector('#modal-root [aria-modal="true"]');
  const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

  it('answers a free account\'s pick with the ad prompt and changes nothing else', async () => {
    const fake = createFakeSite(document, { subscriber: false });
    expect(document.documentElement.hasAttribute('data-sponsor')).toBe(false);
    fake.pickSplit('normal');
    await wait(40);
    expect(prompt()?.textContent).toContain('Assista um anúncio rápido e ative agora, de graça.');
    expect(prompt()?.textContent).toContain('Ativar de graça — ver 1 anúncio');
    expect(fake.state.promptsShown).toBe(1);
    expect(site.isSplitApplied(document)).toBe(false);
    expect(site.checkedSplit(document)).toBe('none');
    expect(site.isMenuOpen(document)).toBe(true); // the menu stays open behind the prompt
  });

  it('never gates "Não dividir"', async () => {
    const fake = createFakeSite(document, { subscriber: false });
    fake.pickSplit('none');
    await wait(40);
    expect(prompt()).toBeNull();
    expect(fake.state.promptsShown).toBe(0);
  });

  it('answers a signed-out pick with a sign-in dialog', async () => {
    const fake = createFakeSite(document, { subscriber: false, signedIn: false });
    fake.pickSplit('normal');
    await wait(0);
    expect(prompt()).not.toBeNull();
    expect(prompt()?.textContent).not.toContain('anúncio');
    expect(fake.state.promptsShown).toBe(1);
    expect(site.isSplitApplied(document)).toBe(false);
  });

  it('lets the split through with the 24-hour pass, which the page can read', async () => {
    const fake = createFakeSite(document, { subscriber: false, pass: true });
    expect(document.cookie).toContain(`${PASS}=true`);
    fake.pickSplit('normal');
    await wait(0);
    expect(prompt()).toBeNull();
    expect(site.isSplitApplied(document)).toBe(true);
  });

  it('forgets the pass of a previous page unless asked for one', () => {
    createFakeSite(document, { subscriber: false, pass: true });
    createFakeSite(document, { subscriber: false });
    expect(document.cookie).not.toContain(PASS);
  });

  it('lets a subscriber through by default, with data-sponsor on <html>', async () => {
    const fake = createFakeSite(document);
    expect(document.documentElement.hasAttribute('data-sponsor')).toBe(true);
    fake.pickSplit('normal');
    await wait(0);
    expect(prompt()).toBeNull();
    expect(site.isSplitApplied(document)).toBe(true);
  });

  it('prompts a subscriber whose pick comes before the subscription check, and re-sets data-sponsor when it ends', async () => {
    const fake = createFakeSite(document, { subscriberCheckMs: 30 });
    expect(document.documentElement.hasAttribute('data-sponsor')).toBe(true); // the head script's early hint
    /** @type {string[]} */
    const seen = [];
    const observer = new MutationObserver((records) => records.forEach((r) => seen.push(/** @type {string} */ (r.attributeName))));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sponsor'] });
    fake.pickSplit('normal');
    await wait(0);
    expect(fake.state.promptsShown).toBe(1);
    expect(site.isSplitApplied(document)).toBe(false);
    await wait(40);
    observer.disconnect();
    expect(seen).toEqual(['data-sponsor']);
    fake.closePrompt();
    expect(prompt()).toBeNull();
    fake.pickSplit('normal');
    await wait(0);
    expect(site.isSplitApplied(document)).toBe(true);
    expect(fake.state.promptsShown).toBe(1);
  });

  it('can show the prompt a moment after the pick, like the live site loading it', async () => {
    const fake = createFakeSite(document, { subscriber: false, promptDelayMs: 20 });
    fake.pickSplit('normal');
    await wait(0);
    expect(prompt()).toBeNull();
    await wait(30);
    expect(prompt()).not.toBeNull();
    expect(fake.state.promptsShown).toBe(1);
  });

  it('sets the pass and splits once the user watches the ad', async () => {
    const fake = createFakeSite(document, { subscriber: false });
    fake.pickSplit('normal');
    await wait(0);
    fake.watchAd();
    expect(prompt()).toBeNull();
    expect(document.cookie).toContain(`${PASS}=true`);
    expect(site.isSplitApplied(document)).toBe(true);
  });

  it('keeps the prompt across an in-site song change only until it is closed', async () => {
    const fake = createFakeSite(document, { subscriber: false });
    fake.pickSplit('normal');
    await wait(0);
    fake.goToSong('/djavan/samurai/');
    expect(prompt()).not.toBeNull();
    fake.closePrompt();
    expect(prompt()).toBeNull();
  });
});
