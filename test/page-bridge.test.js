// The page-world bridge (remember-song-key, design D3): sets the key through the site's own router, on request.
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KEY_SHAPE_EVENT } from '../extension/src/site.js';
import { loadPageBridge } from './load-page-bridge.js';

const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'extension', 'manifest.json'), 'utf8'));

describe('page bridge', () => {
  /** @type {import('vitest').Mock} */ let replace;
  beforeAll(() => {
    replace = vi.fn();
    /** @type {any} */ (window).next = { router: { replace } };
    loadPageBridge();
  });
  const ask = (/** @type {unknown} */ detail) => document.dispatchEvent(new CustomEvent(KEY_SHAPE_EVENT, { detail }));

  it('replaces the key in the URL through the router, keeping the other parameters and the scroll', () => {
    history.replaceState(null, '', '/bob-marley/three-little-birds/?songbookId=9&capo=2&keyShape=1');
    ask(-2);
    expect(replace).toHaveBeenLastCalledWith('/bob-marley/three-little-birds/?songbookId=9&capo=2&keyShape=-2', { scroll: false });
  });

  it('drops the parameter for the original key', () => {
    history.replaceState(null, '', '/a/b/?keyShape=3');
    ask(0);
    expect(replace).toHaveBeenLastCalledWith('/a/b/', { scroll: false });
  });

  it('ignores anything but a whole number of half steps, and a page without the router', () => {
    replace.mockClear();
    ask('3'); ask(2.5); ask(40); ask(null);
    expect(replace).not.toHaveBeenCalled();
    /** @type {any} */ (window).next = undefined;
    expect(() => ask(1)).not.toThrow();
    /** @type {any} */ (window).next = { router: { replace } };
  });

  it('runs in the page\'s own world, on both Cifra Club sites, next to the content script', () => {
    const entry = manifest.content_scripts.find((/** @type {any} */ c) => c.js.includes('page-bridge.js'));
    expect(entry).toMatchObject({ world: 'MAIN', matches: ['https://www.cifraclub.com.br/*', 'https://www.cifraclub.com/*'] });
    expect(entry.js).toEqual(['page-bridge.js']);
  });
});
