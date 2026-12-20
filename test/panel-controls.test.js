import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startPanelControls, panelLabels } from '../extension/src/panel-controls.js';

const FIXTURE = readFileSync(join(import.meta.dirname, 'fixtures', 'panel-controls.html'), 'utf8');
const holder = document.createElement('div');
holder.innerHTML = FIXTURE;
/** @param {string} layout */
const markup = (layout) => /** @type {HTMLTemplateElement} */ (holder.querySelector(`template[data-layout="${layout}"]`)).innerHTML;
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

const LABELS = panelLabels('pt-BR');
const STATE = { follow: false, versions: [], shown: '' };
/** @type {(() => void) | undefined} */
let stop;

/** @param {string} layout @param {any} [state] */
function setup(layout, state = STATE) {
  document.body.innerHTML = markup(layout);
  const send = vi.fn();
  const controls = startPanelControls({ doc: document, labels: LABELS, send });
  controls.update(state);
  stop = controls.stop;
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (document.querySelector(sel));
  return { send, controls, $ };
}
/** @param {Element} row */
const label = (row) => row.querySelector('p')?.textContent;

beforeEach(() => { document.body.replaceChildren(); });
afterEach(() => { stop?.(); stop = undefined; });

describe('panel labels follow the page language (spotify-song-lists D10)', () => {
  it('Portuguese on cifraclub.com.br, English otherwise', () => {
    expect(panelLabels('pt-BR').followShort).toBe('Seguir');
    expect(panelLabels('pt-BR').openTabShort).toBe('Nova aba');
    expect(panelLabels('pt-BR').follow).toBe('Seguir o que está tocando');
    expect(panelLabels('es').follow).toBe('Follow what\'s playing');
  });
});

describe('desktop layout: rows in Cifra Club\'s sidebar', () => {
  it('adds following, new tab as rows cloned from the sidebar\'s, before the key/capo group', () => {
    const { $ } = setup('desktop');
    const follow = $('#cbu-follow');
    const tab = $('#cbu-open-tab');
    expect(follow.tagName).toBe('BUTTON');
    expect(label(follow)).toBe('Seguir o que está tocando');
    expect(follow.querySelector(':scope > [data-icon]')?.getAttribute('data-icon')).toBe('spotify');
    expect(label(tab)).toBe('Abrir em nova aba');
    expect(tab.querySelector(':scope > [data-icon]')?.getAttribute('data-icon')).toBe('externalLink');
    const group = /** @type {HTMLElement} */ (follow.closest('ul'));
    expect(group.nextElementSibling?.contains($('#capo'))).toBe(true);
    expect($('#capo')).not.toBeNull(); // the site's rows stay
    expect(document.querySelectorAll('[data-anchor]').length).toBe(5); // no anchors copied onto ours
  });

  it('shows the following state with the site\'s checkbox icons', () => {
    const { controls, $ } = setup('desktop');
    const box = () => $('#cbu-follow').querySelector(':scope > span [data-icon]')?.getAttribute('data-icon');
    expect($('#cbu-follow').getAttribute('aria-pressed')).toBe('false');
    expect(box()).toBe('checkbox');
    controls.update({ ...STATE, follow: true });
    expect($('#cbu-follow').getAttribute('aria-pressed')).toBe('true');
    expect(box()).toBe('checkbox-fill');
  });

  it('sends what the user pressed', () => {
    const { send, $ } = setup('desktop', { ...STATE, follow: true });
    $('#cbu-follow').click();
    expect(send).toHaveBeenCalledWith({ type: 'follow', on: false });
    $('#cbu-open-tab').click();
    expect(send).toHaveBeenCalledWith({ type: 'openTab', url: location.href });
  });

  it('offers other versions as a row showing the artist shown, with Chrome\'s own picker', () => {
    const versions = [{ label: 'Oceano · Djavan', artist: 'Djavan', url: 'https://www.cifraclub.com.br/djavan/oceano/' }, { label: 'Oceano · Mônica Salmaso', artist: 'Mônica Salmaso', url: 'https://www.cifraclub.com.br/monica-salmaso/oceano/' }];
    const { send, $ } = setup('desktop', { ...STATE, versions, shown: versions[0].url });
    const row = $('#cbu-versions');
    expect(label(row)).toBe('Versões');
    expect(row.querySelector(':scope > span p')?.textContent).toBe('Djavan');
    const select = /** @type {HTMLSelectElement} */ (row.querySelector('select'));
    expect([...select.options].map((o) => o.textContent)).toEqual(['Oceano · Djavan', 'Oceano · Mônica Salmaso']);
    expect(select.value).toBe(versions[0].url);
    expect(select.getAttribute('aria-label')).toBe('Versões');
    select.value = versions[1].url;
    select.dispatchEvent(new Event('change'));
    expect(send).toHaveBeenCalledWith({ type: 'version', url: versions[1].url });
  });

  it('has no versions row with a single version', () => {
    const { $ } = setup('desktop');
    expect($('#cbu-versions')).toBeNull();
  });

  it('keeps a tooltip on each row when the sidebar is collapsed, like the site\'s', () => {
    const { $ } = setup('desktop-collapsed');
    expect($('#cbu-follow-tooltip')?.textContent).toBe('Seguir o que está tocando');
    expect($('#cbu-open-tab-tooltip')?.textContent).toBe('Abrir em nova aba');
  });

  it('draws previous and next like Cifra Club\'s list arrows, with its own icon', () => {
    const { send, $ } = setup('desktop');
    const arrows = $('[data-cbu-arrows]');
    expect(arrows.getAttribute('data-cbu-arrows')).toBe('desktop');
    expect(arrows.parentElement).toBe(document.body);
    const [prev, next] = /** @type {HTMLButtonElement[]} */ ([...arrows.querySelectorAll('button')]);
    expect(prev.getAttribute('aria-label')).toBe('Música anterior');
    expect(next.getAttribute('aria-label')).toBe('Próxima música');
    expect(prev.hasAttribute('data-prev')).toBe(true);
    for (const b of [prev, next]) expect(b.querySelector('[data-icon]')?.getAttribute('data-icon')).toBe('arrowNext-fill');
    prev.click();
    next.click();
    expect(send.mock.calls.slice(-2)).toEqual([[{ type: 'step', dir: -1 }], [{ type: 'step', dir: 1 }]]);
  });

  it('tells the panel once the controls are in place', () => {
    const { send } = setup('desktop');
    expect(send).toHaveBeenCalledWith({ type: 'placed' });
  });
});

describe('narrow layout: Cifra Club\'s bottom bar and its "Opções"', () => {
  it('puts "Seguir" and "Nova aba" where "Tom" and "Mídia" were, cloned from the bar', () => {
    const { $ } = setup('narrow');
    const items = [...document.querySelectorAll('[data-menu-tools] li')].filter((li) => !/** @type {HTMLElement} */ (li).hidden);
    expect(items.map((li) => li.textContent?.trim())).toEqual(['Seguir', 'Rolagem', 'Nova aba', 'Opções']);
    expect($('[data-cbu-bar="follow"] [data-icon]').getAttribute('data-icon')).toBe('spotify');
    expect($('[data-cbu-bar="open-tab"] [data-icon]').getAttribute('data-icon')).toBe('externalLink');
    const hidden = [...document.querySelectorAll('[data-menu-tools] li')].filter((li) => /** @type {HTMLElement} */ (li).hidden);
    expect(hidden.map((li) => li.textContent?.trim())).toEqual(['Tom', 'Mídia']);
  });

  it('marks following in the bar and sends what the user pressed', () => {
    const { send, controls, $ } = setup('narrow');
    const follow = /** @type {HTMLButtonElement} */ ($('[data-cbu-bar="follow"] button'));
    expect(follow.getAttribute('aria-pressed')).toBe('false');
    controls.update({ ...STATE, follow: true });
    expect(follow.getAttribute('aria-pressed')).toBe('true');
    follow.click();
    expect(send).toHaveBeenCalledWith({ type: 'follow', on: false });
    /** @type {HTMLButtonElement} */ ($('[data-cbu-bar="open-tab"] button')).click();
    expect(send).toHaveBeenCalledWith({ type: 'openTab', url: location.href });
  });

  it('floats previous and next above the bar, as in a Cifra Club list', () => {
    const { $ } = setup('narrow');
    const arrows = $('[data-cbu-arrows]');
    expect(arrows.getAttribute('data-cbu-arrows')).toBe('narrow');
    expect(arrows.parentElement).toBe($('nav[data-chord-tools]'));
    expect(arrows.querySelectorAll('button').length).toBe(2);
  });

  it('adds following, new tab and versions to "Opções" when it opens', async () => {
    const versions = [{ label: 'A · X', artist: 'X', url: 'https://www.cifraclub.com.br/x/a/' }, { label: 'A · Y', artist: 'Y', url: 'https://www.cifraclub.com.br/y/a/' }];
    const { $ } = setup('narrow', { ...STATE, versions, shown: versions[1].url });
    expect($('#cbu-follow')).toBeNull();
    $('#song-sheet-root').innerHTML = markup('narrow-options');
    await flush();
    expect(label($('#cbu-follow'))).toBe('Seguir o que está tocando');
    expect(label($('#cbu-open-tab'))).toBe('Abrir em nova aba');
    expect($('#cbu-versions').querySelector(':scope > span p')?.textContent).toBe('Y');
    expect($('#cbu-follow').closest('ul')?.nextElementSibling?.contains($('#capo'))).toBe(true);
  });
});

describe('keys in the panel\'s frame (spotify-song-lists D11)', () => {
  it('"," and "." step the panel', () => {
    const { send } = setup('desktop');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '.', bubbles: true, cancelable: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ',', bubbles: true, cancelable: true }));
    expect(send.mock.calls.slice(-2)).toEqual([[{ type: 'step', dir: 1 }], [{ type: 'step', dir: -1 }]]);
  });

  it('no longer once stopped', () => {
    const { send, controls } = setup('desktop');
    controls.stop();
    send.mockClear();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '.', bubbles: true, cancelable: true }));
    expect(send).not.toHaveBeenCalled();
  });
});

describe('the site re-renders (spotify-song-lists D10)', () => {
  it('puts the rows back when the sidebar is rendered again', async () => {
    const { $ } = setup('desktop');
    /** @type {HTMLElement} */ ($('aside')).outerHTML = /** @type {HTMLElement} */ (new DOMParser().parseFromString(markup('desktop'), 'text/html').querySelector('aside')).outerHTML;
    await flush();
    expect(document.querySelectorAll('#cbu-follow').length).toBe(1);
    expect(document.querySelectorAll('[data-cbu-arrows]').length).toBe(1);
  });

  it('switches from the sidebar to the bar when the layout changes', async () => {
    const { $ } = setup('desktop');
    document.body.innerHTML = markup('narrow');
    await flush();
    expect($('[data-cbu-bar="follow"]')).not.toBeNull();
    expect($('[data-cbu-arrows]').getAttribute('data-cbu-arrows')).toBe('narrow');
  });

  it('takes everything away and shows the site\'s items again when stopped', () => {
    const { controls } = setup('narrow');
    controls.stop();
    expect(document.querySelector('[data-cbu-bar], [data-cbu-arrows], [data-cbu-control]')).toBeNull();
    expect([...document.querySelectorAll('[data-menu-tools] li')].every((li) => !/** @type {HTMLElement} */ (li).hidden)).toBe(true);
  });

  it('changes nothing on a page without the site\'s controls', () => {
    document.body.innerHTML = '<article><pre data-chord-content="true">x</pre></article>';
    const send = vi.fn();
    stop = startPanelControls({ doc: document, labels: LABELS, send }).stop;
    expect(document.body.innerHTML).toBe('<article><pre data-chord-content="true">x</pre></article>');
    expect(send).not.toHaveBeenCalled();
  });
});
