import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeT } from './i18n.js';
import { mountPanel } from '../extension/src/panel-view.js';

const PAIS = { title: 'Pais e Filhos', artists: ['Legião Urbana'] };
const SUN = { title: 'Here Comes The Sun - Remastered 2009', artists: ['The Beatles'] };
const doc = (/** @type {string} */ title, /** @type {string} */ artist, /** @type {string} */ url) => ({ title, artist, url, score: 2 });
const PAIS_URL = 'https://www.cifraclub.com.br/legiao-urbana/pais-filhos/';
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

/** @param {{ song?: any, answers?: Record<string, any>, stepAnswer?: any, follow?: boolean, now?: any, locale?: 'pt_BR' | 'en' }} [options] */
function setup({ song = null, answers = {}, stepAnswer = { ok: false, reason: 'end' }, follow = false, now = null, locale = 'pt_BR' } = {}) {
  /** @type {((song: any) => void)[]} */
  const songListeners = [];
  /** @type {(dir: 1 | -1) => void} */
  let textKey = () => {};
  const state = { song, follow };
  const deps = {
    getSong: async () => state.song,
    onSong: (/** @type {(song: any) => void} */ l) => songListeners.push(l),
    setSong: vi.fn(async (/** @type {any} */ s) => { state.song = s; songListeners.forEach((l) => l(s)); }),
    lookup: vi.fn(async (/** @type {any} */ track) => answers[track.title] ?? { kind: 'none', matches: [], others: [] }),
    step: vi.fn(async () => stepAnswer),
    now: vi.fn(async () => now),
    getFollow: async () => state.follow,
    setFollow: vi.fn(async (/** @type {boolean} */ on) => { state.follow = on; }),
    openTab: vi.fn(),
    onTextKey: (/** @type {(dir: 1 | -1) => void} */ l) => { textKey = l; },
    /** @type {(listener: (link: any) => void) => void} */
    onFrame: (listener) => { frameListeners.push(listener); },
  };
  /** @type {((link: any) => void)[]} */
  const frameListeners = [];
  /** A content script in the frame connecting, as chrome.runtime.connect would. */
  const connect = () => {
    /** @type {((m: any) => void)[]} */
    const handlers = [];
    /** @type {(() => void)[]} */
    const gone = [];
    const link = { post: vi.fn(), onMessage: (/** @type {any} */ h) => handlers.push(h), onDisconnect: (/** @type {any} */ h) => gone.push(h) };
    frameListeners.forEach((l) => l(link));
    return { link, send: (/** @type {any} */ m) => handlers.forEach((h) => h(m)), disconnect: () => gone.forEach((h) => h()) };
  };
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  mountPanel({ root, t: makeT(locale), ...deps });
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (root.querySelector(sel));
  const frame = () => /** @type {HTMLIFrameElement} */ (root.querySelector('iframe'));
  const text = () => root.textContent?.replace(/\s+/g, ' ') ?? '';
  return { root, textKey: (/** @type {1 | -1} */ dir) => textKey(dir), deps, state, $, frame, text, connect, header: () => /** @type {HTMLElement} */ (root.querySelector('header')), open: (/** @type {any} */ s) => deps.setSong(s) };
}

beforeEach(() => document.body.replaceChildren());

describe('side panel (spotify-song-lists D5, task 5.1)', () => {
  it('says how to start before any song is opened', async () => {
    const p = setup();
    await flush();
    expect(p.text()).toContain('Toque no ícone de cifra ao lado de uma música no Spotify.');
    expect(p.frame().hidden).toBe(true);
  });

  it('shows the song, then Cifra Club\'s page for it, with a link to open it in a tab', async () => {
    const p = setup({ answers: { 'Pais e Filhos': { kind: 'match', matches: [doc('Pais e Filhos', 'Legião Urbana', PAIS_URL)], others: [] } } });
    await flush();
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    expect(p.$('[data-song-title]').textContent).toBe('Pais e Filhos');
    expect(p.$('[data-song-artists]').textContent).toBe('Legião Urbana');
    expect(p.deps.lookup).toHaveBeenCalledWith(PAIS);
    expect(p.frame().src).toBe(PAIS_URL);
    expect(p.frame().hidden).toBe(false);
    const tab = /** @type {HTMLAnchorElement} */ (p.$('a[data-open-tab]'));
    expect(tab.href).toBe(PAIS_URL);
    expect(tab.target).toBe('_blank');
    expect(tab.rel).toContain('noopener');
    expect(tab.textContent).toBe('Abrir em nova aba');
  });

  it('opens the song it was showing when the panel opens again', async () => {
    const p = setup({ song: { track: PAIS, tabId: 7 }, answers: { 'Pais e Filhos': { kind: 'match', matches: [doc('Pais e Filhos', 'Legião Urbana', PAIS_URL)], others: [] } } });
    await flush();
    expect(p.frame().src).toBe(PAIS_URL);
  });

  it('says it is looking while the search runs', async () => {
    const p = setup();
    p.deps.lookup.mockImplementation(() => new Promise(() => {}));
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    expect(p.text()).toContain('Procurando a cifra…');
  });

  it('says when Cifra Club has no chords, and shows no other song', async () => {
    const p = setup();
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    expect(p.text()).toContain('O Cifra Club não tem cifra desta música.');
    expect(p.frame().hidden).toBe(true);
    expect(p.$('a[data-open-tab]').hidden).toBe(true);
  });

  it('says the search couldn\'t be reached, unlike "no chords", and tries again', async () => {
    const p = setup({ answers: { 'Pais e Filhos': { kind: 'unreachable' } } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    expect(p.text()).toContain('Não foi possível falar com a busca do Cifra Club.');
    expect(p.text()).not.toContain('não tem cifra');
    p.deps.lookup.mockResolvedValueOnce({ kind: 'match', matches: [doc('Pais e Filhos', 'Legião Urbana', PAIS_URL)], others: [] });
    /** @type {HTMLButtonElement} */ ([...p.root.querySelectorAll('button')].find((b) => b.textContent === 'Tentar de novo'))?.click();
    await flush();
    expect(p.frame().src).toBe(PAIS_URL);
  });

  it('says the extension is paused', async () => {
    const p = setup({ answers: { 'Pais e Filhos': { kind: 'paused' } } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    expect(p.text()).toContain('A extensão está pausada.');
  });

  it('says when it shows the same title by another artist', async () => {
    const other = doc('Com Você', 'Sandy & Junior', 'https://www.cifraclub.com.br/sandy-e-junior-musicas/com-voce/');
    const p = setup({ answers: { 'Com Você': { kind: 'other', matches: [], others: [other] } } });
    await p.open({ track: { title: 'Com Você', artists: ['Marisa Monte'] }, tabId: 7 });
    await flush();
    expect(p.text()).toContain('Não há versão de Marisa Monte. Mostrando a de Sandy & Junior.');
    expect(p.frame().src).toBe(other.url);
  });

  it('shows the best of several results and lets the user pick another', async () => {
    const best = doc('Here Comes The Sun', 'The Beatles', 'https://www.cifraclub.com.br/the-beatles/here-comes-the-sun-483/');
    const live = doc('Here Comes The Sun (ao vivo)', 'The Beatles', 'https://www.cifraclub.com.br/the-beatles/here-comes-the-sun-live/');
    const cover = doc('Here Comes The Sun', 'Nina Simone', 'https://www.cifraclub.com.br/nina-simone/here-comes-the-sun/');
    const p = setup({ answers: { [SUN.title]: { kind: 'match', matches: [best, live], others: [cover] } } });
    await p.open({ track: SUN, tabId: 7 });
    await flush();
    expect(p.frame().src).toBe(best.url);
    const select = /** @type {HTMLSelectElement} */ (p.$('select'));
    expect(select.hidden).toBe(false);
    expect(select.getAttribute('aria-label')).toBe('Outros resultados');
    expect([...select.options].map((o) => o.textContent)).toEqual([
      'Here Comes The Sun · The Beatles', 'Here Comes The Sun (ao vivo) · The Beatles', 'Here Comes The Sun · Nina Simone',
    ]);
    select.value = cover.url;
    select.dispatchEvent(new Event('change'));
    expect(p.frame().src).toBe(cover.url);
    expect(/** @type {HTMLAnchorElement} */ (p.$('a[data-open-tab]')).href).toBe(cover.url);
  });

  it('keeps the song picked last when an older search answers late', async () => {
    /** @type {(v: any) => void} */
    let slow = () => {};
    const p = setup({ answers: { 'Pais e Filhos': { kind: 'match', matches: [doc('Pais e Filhos', 'Legião Urbana', PAIS_URL)], others: [] } } });
    p.deps.lookup.mockImplementationOnce(() => new Promise((r) => { slow = r; }));
    await p.open({ track: SUN, tabId: 7 });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    slow({ kind: 'match', matches: [doc('Here Comes The Sun', 'The Beatles', 'https://www.cifraclub.com.br/the-beatles/here-comes-the-sun-483/')], others: [] });
    await flush();
    expect(p.frame().src).toBe(PAIS_URL);
    expect(p.$('[data-song-title]').textContent).toBe('Pais e Filhos');
  });

  it('reads in English', async () => {
    const p = setup({ locale: 'en' });
    await flush();
    expect(p.text()).toContain('Tap the chord icon next to a song on Spotify.');
  });
});

describe('side panel: the list and what is playing (task 5.2)', () => {
  it('opens the next and previous song from the Spotify list', async () => {
    const p = setup({ stepAnswer: { ok: true, track: SUN } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    const next = /** @type {HTMLButtonElement} */ (p.$('button[data-step="1"]'));
    expect(next.getAttribute('aria-label')).toBe('Próxima música da lista');
    next.click();
    await flush();
    expect(p.deps.step).toHaveBeenCalledWith(7, 1);
    expect(p.state.song).toMatchObject({ track: SUN, tabId: 7 });
    /** @type {HTMLButtonElement} */ (p.$('button[data-step="-1"]')).click();
    await flush();
    expect(p.deps.step).toHaveBeenLastCalledWith(7, -1);
  });

  it('says when the list ends, and keeps the song', async () => {
    const p = setup({ stepAnswer: { ok: false, reason: 'end' } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    /** @type {HTMLButtonElement} */ (p.$('button[data-step="1"]')).click();
    await flush();
    expect(p.text()).toContain('Não há mais músicas nessa direção da lista.');
    expect(p.state.song.track).toEqual(PAIS);
  });

  it('says when the list is gone, also when Spotify\'s tab doesn\'t answer', async () => {
    const p = setup({ stepAnswer: { ok: false, reason: 'gone' } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    /** @type {HTMLButtonElement} */ (p.$('button[data-step="1"]')).click();
    await flush();
    expect(p.text()).toContain('Essa lista não está mais aberta no Spotify.');
    p.deps.step.mockRejectedValueOnce(new Error('Receiving end does not exist.'));
    /** @type {HTMLButtonElement} */ (p.$('button[data-step="-1"]')).click();
    await flush();
    expect(p.text()).toContain('Essa lista não está mais aberta no Spotify.');
  });

  it('can\'t walk a list before a song was opened from one', async () => {
    const p = setup();
    await flush();
    expect(/** @type {HTMLButtonElement} */ (p.$('button[data-step="1"]')).disabled).toBe(true);
  });

  it('follows what is playing when switched on, starting with the current song, and remembers it', async () => {
    const p = setup({ now: { track: SUN, tabId: 7 } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    const follow = /** @type {HTMLInputElement} */ (p.$('input[type="checkbox"]'));
    expect(follow.checked).toBe(false);
    expect(follow.closest('label')?.textContent).toContain('Seguir o que está tocando');
    follow.click();
    await flush();
    expect(p.deps.setFollow).toHaveBeenCalledWith(true);
    expect(p.state.song).toMatchObject({ track: SUN, tabId: 7 });
  });

  it('shows "follow" as remembered', async () => {
    const p = setup({ follow: true });
    await flush();
    expect(/** @type {HTMLInputElement} */ (p.$('input[type="checkbox"]')).checked).toBe(true);
  });
});

describe('side panel: controls inside Cifra Club\'s page (spotify-song-lists D10)', () => {
  const MATCH = { 'Pais e Filhos': { kind: 'match', matches: [doc('Pais e Filhos', 'Legião Urbana', PAIS_URL)], others: [] } };
  const OTHER = 'https://www.cifraclub.com.br/capital-inicial/pais-filhos/';
  const TWO = { 'Pais e Filhos': { kind: 'match', matches: [doc('Pais e Filhos', 'Legião Urbana', PAIS_URL)], others: [doc('Pais e Filhos', 'Capital Inicial', OTHER)] } };

  afterEach(() => { vi.useRealTimers(); });

  it('shows no bar of its own once the page has the controls', async () => {
    vi.useFakeTimers();
    const p = setup({ answers: MATCH });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    expect(p.header().hidden).toBe(true);
    const f = p.connect();
    f.send({ type: 'placed' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(p.header().hidden).toBe(true);
  });

  it('falls back to its own bar when the page doesn\'t place them within 3 s', async () => {
    vi.useFakeTimers();
    const p = setup({ answers: MATCH });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    await vi.advanceTimersByTimeAsync(2900);
    expect(p.header().hidden).toBe(true);
    await vi.advanceTimersByTimeAsync(200);
    expect(p.header().hidden).toBe(false);
  });

  it('keeps its bar when there is no Cifra Club page to hold the controls', async () => {
    const p = setup();
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    expect(p.frame().hidden).toBe(true);
    expect(p.header().hidden).toBe(false);
  });

  it('tells the page what to draw: following, versions and the one shown', async () => {
    const p = setup({ answers: TWO, follow: true });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    const f = p.connect();
    await flush();
    expect(f.link.post).toHaveBeenCalledWith({
      type: 'state', follow: true, shown: PAIS_URL,
      versions: [{ label: 'Pais e Filhos · Legião Urbana', artist: 'Legião Urbana', url: PAIS_URL }, { label: 'Pais e Filhos · Capital Inicial', artist: 'Capital Inicial', url: OTHER }],
    });
  });

  it('acts on what the user pressed in the page', async () => {
    const p = setup({ answers: TWO, stepAnswer: { ok: true, track: SUN } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    const f = p.connect();
    f.send({ type: 'openTab', url: `${PAIS_URL}?key=2` });
    expect(p.deps.openTab).toHaveBeenCalledWith(`${PAIS_URL}?key=2`);
    f.send({ type: 'version', url: OTHER });
    await flush();
    expect(p.frame().src).toBe(OTHER);
    // The other version's page connects in its turn.
    const g = p.connect();
    expect(g.link.post).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'state', shown: OTHER }));
    f.send({ type: 'step', dir: 1 }); // the page that went away
    expect(p.deps.step).not.toHaveBeenCalled();
    g.send({ type: 'follow', on: true });
    await flush();
    expect(p.deps.setFollow).toHaveBeenCalledWith(true);
    expect(g.link.post).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'state', follow: true }));
    g.send({ type: 'step', dir: 1 });
    await flush();
    expect(p.deps.step).toHaveBeenCalledWith(7, 1);
    expect(p.deps.setSong).toHaveBeenLastCalledWith({ track: SUN, tabId: 7 });
  });

  it('says in the page when the list ends, and that another artist\'s version is shown', async () => {
    const p = setup({ answers: { 'Pais e Filhos': { kind: 'other', matches: [], others: [doc('Pais e Filhos', 'Capital Inicial', OTHER)] } } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    const f = p.connect();
    await flush();
    expect(f.link.post).toHaveBeenCalledWith({ type: 'note', text: 'Não há versão de Legião Urbana. Mostrando a de Capital Inicial.' });
    f.send({ type: 'step', dir: 1 });
    await flush();
    expect(f.link.post).toHaveBeenLastCalledWith({ type: 'note', text: 'Não há mais músicas nessa direção da lista.' });
    // A page loaded again (another version, a reload) doesn't repeat the note.
    f.link.post.mockClear();
    const g = p.connect();
    await flush();
    expect(g.link.post).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'note' }));
  });

  it('forgets a page that went away', async () => {
    const p = setup({ answers: MATCH });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    const f = p.connect();
    f.disconnect();
    p.deps.setFollow.mockClear();
    /** @type {HTMLInputElement} */ (p.$('header input[type="checkbox"]')).click();
    await flush();
    expect(f.link.post).not.toHaveBeenCalledWith(expect.objectContaining({ follow: true }));
  });
});

describe('side panel: keys (spotify-song-lists D11)', () => {
  it('"." and "," walk the list from the panel page', async () => {
    const p = setup({ stepAnswer: { ok: true, track: SUN } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '.', cancelable: true }));
    await flush();
    expect(p.deps.step).toHaveBeenCalledWith(7, 1);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ',', cancelable: true }));
    await flush();
    expect(p.deps.step).toHaveBeenLastCalledWith(7, -1);
  });
});

describe('side panel: text size keys (panel-reading-comfort D4)', () => {
  it('passes them to the page, from the panel itself and from Spotify', async () => {
    const p = setup({ answers: { 'Pais e Filhos': { kind: 'match', matches: [doc('Pais e Filhos', 'Legião Urbana', PAIS_URL)], others: [] } } });
    await p.open({ track: PAIS, tabId: 7 });
    await flush();
    const before = new KeyboardEvent('keydown', { key: '-', cancelable: true });
    window.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(false); // no page yet
    const f = p.connect();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '-', cancelable: true }));
    expect(f.link.post).toHaveBeenLastCalledWith({ type: 'text', dir: -1 });
    p.textKey(1);
    expect(f.link.post).toHaveBeenLastCalledWith({ type: 'text', dir: 1 });
  });
});
