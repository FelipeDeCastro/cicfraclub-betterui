import { describe, it, expect, beforeEach } from 'vitest';
import { createFakeStorageArea } from './fake-storage.js';
import { makeT } from './i18n.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { createShapesStore, SHAPES_PREFIX } from '../extension/src/shapes-store.js';
import { mountPopup } from '../extension/src/popup-view.js';

const t = makeT('pt_BR');
/** @param {Record<string, unknown>} stored @param {Record<string, unknown>} [extra] */
async function popupWith(stored, extra = {}) {
  const area = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null, ...stored }, ...extra });
  const prefs = await createPrefs(area);
  const shapes = createShapesStore(area);
  const root = document.createElement('main');
  document.body.replaceChildren(root);
  mountPopup({ root, prefs, shapes, t });
  await new Promise((r) => setTimeout(r, 0)); // the shapes count loads
  return { root, prefs, area, shapes, text: () => root.textContent?.replace(/\s+/g, ' ') ?? '' };
}
const forgetButton = (/** @type {HTMLElement} */ root) => [...root.querySelectorAll('button')].find((b) => b.textContent === 'Esquecer');
const toggle = (/** @type {HTMLElement} */ root) => /** @type {HTMLButtonElement} */ (root.querySelector('[role="switch"]'));

describe('popup', () => {
  beforeEach(() => document.body.replaceChildren());

  it('credits the author at the bottom, linking to LinkedIn', async () => {
    const { root } = await popupWith({ split: 'normal' });
    const credit = root.lastElementChild;
    expect(credit?.matches('[data-credit]')).toBe(true);
    expect(credit?.textContent).toBe('Feito por Felipe Castro');
    const link = /** @type {HTMLAnchorElement} */ (credit?.querySelector('a'));
    expect(link.href).toBe('https://www.linkedin.com/in/felipepvc/');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });

  it('explains what to do when nothing is remembered', async () => {
    const { root, text } = await popupWith({});
    expect(text()).toContain('Nada lembrado ainda.');
    expect(text()).toContain('toque em Dividir em colunas');
    expect(forgetButton(root)).toBeUndefined();
  });

  it("shows what is remembered in the site's words", async () => {
    const { root, text } = await popupWith({ split: 'normal', height: 100, width: 80 });
    expect(text()).toContain('Dividir em colunas');
    expect(text()).toContain('Dividir na tela normal');
    expect(text()).toContain('Altura 100%');
    expect(text()).toContain('Largura 80%');
    expect(forgetButton(root)).toBeDefined();
  });

  it('says when height or width follow the site default', async () => {
    const { text } = await popupWith({ split: 'normal' });
    expect(text()).toContain('Altura padrão do site');
    expect(text()).toContain('Largura padrão do site');
  });

  it('explains a remembered full-screen split', async () => {
    const { text } = await popupWith({ split: 'fullscreen' });
    expect(text()).toContain('Dividir em tela cheia');
    expect(text()).toContain('só entra em tela cheia com um clique seu');
  });

  it('shows a remembered "Não dividir" without height and width', async () => {
    const { text } = await popupWith({ split: 'none', height: 100 });
    expect(text()).toContain('Não dividir');
    expect(text()).toContain('As músicas abrem sem colunas.');
    expect(text()).not.toContain('Altura');
  });

  it('pauses and resumes from the switch', async () => {
    const { root, prefs, text } = await popupWith({ split: 'normal' });
    expect(toggle(root).getAttribute('aria-checked')).toBe('true');
    expect(toggle(root).getAttribute('aria-label')).toBe('Lembrar e aplicar a divisão em colunas');
    toggle(root).click();
    await Promise.resolve();
    expect(prefs.current.enabled).toBe(false);
    expect(toggle(root).getAttribute('aria-checked')).toBe('false');
    expect(text()).toContain('Pausada');
    toggle(root).click();
    await Promise.resolve();
    expect(prefs.current.enabled).toBe(true);
  });

  it('forgets on "Esquecer" and says so', async () => {
    const { root, prefs, area, text } = await popupWith({ split: 'normal', height: 100 });
    forgetButton(root)?.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(prefs.current).toMatchObject({ split: null, height: null });
    expect(area.data[STORAGE_KEY]).toMatchObject({ split: null });
    expect(text()).toContain('Esquecido.');
    expect(forgetButton(root)).toBeUndefined();
  });

  it('updates when the settings change in a tab', async () => {
    const { area, text } = await popupWith({});
    await area.externalSet({ [STORAGE_KEY]: { schema: 1, enabled: true, split: 'normal', height: null, width: 90 } });
    expect(text()).toContain('Dividir na tela normal');
    expect(text()).toContain('Largura 90%');
  });

  it('has the English translation for every Portuguese message', async () => {
    const { loadMessages } = await import('./i18n.js');
    expect(Object.keys(loadMessages('en')).sort()).toEqual(Object.keys(loadMessages('pt_BR')).sort());
  });
});

describe('popup: chord shapes', () => {
  const item = { u: Date.now(), i: { guitar: { Bm: 'X 2 4 2 3 2' } } };
  const forgetShapes = (/** @type {HTMLElement} */ root) => [...root.querySelectorAll('button')].find((b) => b.textContent === 'Esquecer formatos');

  it('says how many songs have remembered shapes, and the cap', async () => {
    const { text, root } = await popupWith({}, { [SHAPES_PREFIX + '/a/one/']: item, [SHAPES_PREFIX + '/a/two/']: item });
    expect(text()).toContain('Formatos de acordes');
    expect(text()).toContain('Lembrados em 2 músicas');
    expect(text()).toContain('até 400 músicas');
    expect(forgetShapes(root)).toBeDefined();
  });

  it('uses the singular for one song', async () => {
    const { text } = await popupWith({}, { [SHAPES_PREFIX + '/a/one/']: item });
    expect(text()).toContain('Lembrado em 1 música');
  });

  it('explains how to remember a shape when there are none', async () => {
    const { text, root } = await popupWith({});
    expect(text()).toContain('Nenhum lembrado');
    expect(text()).toContain('Variar');
    expect(forgetShapes(root)).toBeUndefined();
  });

  it('forgets all shapes, keeping the column split', async () => {
    const { text, root, area } = await popupWith({ split: 'normal' }, { [SHAPES_PREFIX + '/a/one/']: item });
    forgetShapes(root)?.click();
    await new Promise((r) => setTimeout(r, 10));
    expect(Object.keys(area.data)).toEqual([STORAGE_KEY]);
    expect(text()).toContain('Formatos esquecidos.');
    expect(text()).toContain('Dividir na tela normal');
  });
});
