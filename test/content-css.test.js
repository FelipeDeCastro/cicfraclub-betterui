// @vitest-environment node
// Pins the transition rules of content.css (design D15, D16): jsdom can't render them.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(import.meta.dirname, '..', 'extension', 'content.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** The declarations of the first rule whose selector list contains `selector`. @param {string} selector */
const rule = (selector) => {
  const match = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([, sel]) => sel.split(',').map((x) => x.trim()).includes(selector));
  return match?.[2].replace(/\s+/g, ' ').trim() ?? null;
};

describe('content.css', () => {
  it('hides the menu while the extension works it', () => {
    expect(rule('html[data-cbu-applying] #chord-tools-root')).toContain('visibility: hidden');
  });

  it('fades the whole song card out when leaving, and keeps a new one hidden until revealed', () => {
    expect(rule('html[data-cbu-leaving] [data-song-card]')).toMatch(/opacity: 0 !important; transition: opacity/);
    expect(rule('html[data-cbu-arriving] [data-song-card]')).toMatch(/opacity: 0 !important; transition: none/);
    expect(rule('[data-song-card]')).toMatch(/transition: opacity/);
  });

  it('falls back to the chords alone on pages without a song card', () => {
    expect(rule('html[data-cbu-leaving] body:not(:has([data-song-card])) pre[data-chord-content]')).toContain('opacity: 0');
    expect(rule('html[data-cbu-arriving] body:not(:has([data-song-card])) pre[data-chord-content]')).toContain('opacity: 0');
  });

  it('hides only the chords while pending on a fresh load, not twice inside a hidden card', () => {
    expect(rule('html[data-cbu-pending]:not([data-cbu-arriving]) pre[data-chord-content]')).toMatch(/opacity: 0 !important; transition: none/);
  });

  it('drops the fades under reduced motion', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
});
