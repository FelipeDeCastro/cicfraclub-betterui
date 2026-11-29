import { describe, it, expect } from 'vitest';
import { createFakeSite } from './fake-site.js';
import * as site from '../extension/src/site.js';

const at = (/** @type {string} */ url) => /** @type {Location} */ (/** @type {unknown} */ (new URL(url, 'https://www.cifraclub.com.br')));

describe('site model: key, capo and tuning (remember-song-key)', () => {
  it('finds the sidebar key buttons, never the column menu steppers with the same labels', () => {
    createFakeSite(document);
    site.splitButton(document)?.click(); // the column menu, with its own "Aumentar tom" buttons, is open
    const buttons = site.keyButtons(document);
    expect(buttons?.increase.closest('#key')).not.toBeNull();
    expect(buttons?.decrease.closest('#key')).not.toBeNull();
  });

  it('finds the capo and tuning rows and, once open, their options', () => {
    createFakeSite(document);
    expect(site.keyRow(document, 'capo')?.id).toBe('capo');
    expect(site.keyOption(document, 'capo', '2')).toBeNull();
    site.keyRow(document, 'capo')?.click();
    expect(site.keyOption(document, 'capo', '2')?.value).toBe('2');
    expect(site.isKeyMenuOpen(document, 'capo')).toBe(true);
    expect(site.isKeyMenuOpen(document, 'tuning')).toBe(false);
  });

  it('knows which rows the instrument offers', () => {
    createFakeSite(document);
    expect(site.offeredKeyControls(document)).toEqual(['key', 'capo', 'tuning']);
    createFakeSite(document, { instrument: 'ukulele' });
    expect(site.offeredKeyControls(document)).toEqual(['key']);
  });

  it('reads the key settings from the URL: absent means the page default', () => {
    expect(site.keySettingsAt(at('/a/b/'))).toEqual({ key: 0, capo: null, tuning: null, listKey: false });
    expect(site.keySettingsAt(at('/a/b/?keyShape=1&capo=2&tuning=1%2F2'))).toEqual({ key: 1, capo: '2', tuning: '1/2', listKey: false });
    expect(site.keySettingsAt(at('/a/b/?keyShape=11')).key).toBe(-1);
    expect(site.keySettingsAt(at('/a/b/?keyShape=-7')).key).toBe(5);
    expect(site.keySettingsAt(at('/a/b/?songbookId=9&key=E')).listKey).toBe(true);
    expect(site.keySettingsAt(at('/a/b/?capo=none')).capo).toBe('none');
    expect(site.keySettingsAt(at('/a/b/?capo=0')).capo).toBe('none'); // live: "Sem capotraste" writes capo=0, its radio is "none"
    expect(site.keySettingsAt(at('/a/b/?keyShape=0')).key).toBe(0);
  });

  it('names the version from the path: "" for the main page', () => {
    expect(site.versionOf('/tim-maia/azul-da-cor-do-mar/')).toBe('');
    expect(site.versionOf('/tim-maia/azul-da-cor-do-mar/simplificada.html')).toBe('simplificada.html');
    expect(site.versionOf('/tim-maia/')).toBeNull();
  });

  it('tells which control a click belongs to', () => {
    createFakeSite(document);
    const keys = /** @type {{ increase: HTMLButtonElement }} */ (site.keyButtons(document));
    expect(site.keyControlOf(keys.increase)).toBe('key');
    site.keyRow(document, 'tuning')?.click();
    const option = /** @type {HTMLInputElement} */ (site.keyOption(document, 'tuning', '1/2'));
    expect(site.keyControlOf(option)).toBe('tuning');
    expect(site.keyControlOf(/** @type {Element} */ (option.closest('li')?.querySelector('p')))).toBe('tuning'); // its label
    expect(site.keyControlOf(/** @type {Element} */ (site.keyRow(document, 'tuning')))).toBeNull(); // opening the menu isn't a change
    site.splitButton(document)?.click();
    const columnStep = document.querySelector('#chord-tools-root [data-menu="split"] button[aria-label="Aumentar tom"]');
    expect(site.keyControlOf(/** @type {Element} */ (columnStep))).toBeNull();
  });

  it('reads the key line of the song header', () => {
    createFakeSite(document, { songKey: 'A' });
    expect(site.toneText(document)).toBe('A');
    site.keyButtons(document)?.increase.click();
    expect(site.toneText(document)).toBe('Bb');
  });

  it('reads a row\'s value, not its label, in the live nesting', () => {
    createFakeSite(document);
    expect(site.keyRowValue(document, 'capo')).toBe('Sem capotraste');
    expect(site.keyRowValue(document, 'tuning')).toBe('Padrão');
  });

  it('treats every button of the header\'s key menu as a key change, and knows when it is open', () => {
    createFakeSite(document, { songKey: 'A' });
    expect(site.isKeyMenuOpen(document, 'key')).toBe(false);
    /** @type {HTMLButtonElement} */ (document.querySelector('[data-anchor="--chord-tone"]')).click();
    expect(document.querySelector('#chord-tools-root button[data-original]')).toBeNull(); // at the original key
    expect(site.isKeyMenuOpen(document, 'key')).toBe(true);
    const buttons = [...document.querySelectorAll('#chord-tools-root [data-menu="key-tools"] button')];
    expect(buttons.length).toBe(16);
    for (const b of buttons) expect(site.keyControlOf(/** @type {Element} */ (b.firstElementChild ?? b))).toBe('key');
    expect(site.keyControlOf(/** @type {Element} */ (document.querySelector('[data-anchor="--chord-tone"]')))).toBeNull(); // opening it changes nothing
  });
});
