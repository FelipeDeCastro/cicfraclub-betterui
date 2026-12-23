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
  it('hides the menu and the chord picker while the extension works them', () => {
    expect(rule('html[data-cbu-applying] #chord-tools-root')).toContain('visibility: hidden');
    expect(rule('html[data-cbu-applying] #chord-modal-root')).toContain('visibility: hidden');
    expect(rule('html[data-cbu-applying] #song-sheet-root')).toContain('visibility: hidden'); // the narrow layout's sheets (side panel)
    expect(rule('html[data-cbu-applying="text"] nav[data-chord-tools]')).toContain('visibility: hidden'); // "Texto" in the narrow layout
    expect(css).not.toMatch(/#modal-root/); // the site's ad and sign-in prompts are never hidden (respect-split-ad-gate)
  });

  it('keeps the labels the panel adds to the bottom bar on one line', () => {
    expect(rule('html[data-cbu-frame="panel"] [data-cbu-bar] span')).toContain('white-space: nowrap');
  });

  it('on a fresh load, hides the chord diagrams too until their shapes are in place', () => {
    expect(rule('html[data-cbu-pending]:not([data-cbu-arriving]) [data-chords-list]')).toMatch(/opacity: 0 !important; transition: none/);
  });

  // Only the song card fades: its background is the page's. The sidebar's panels have their own background, so
  // fading them blinks; the sidebar stays and is held in place instead (design D16).
  it('fades the song card out when leaving, and keeps a new one hidden until revealed', () => {
    expect(rule('html[data-cbu-leaving] [data-song-card]')).toMatch(/opacity: 0 !important; transition: opacity/);
    expect(rule('html[data-cbu-arriving] [data-song-card]')).toMatch(/opacity: 0 !important; transition: none/);
    expect(rule('[data-song-card]')).toMatch(/transition: opacity/);
    expect(css).not.toMatch(/#chordPage/);
  });

  it('holds the sidebar in place while a new song arrives', () => {
    expect(rule('html[data-cbu-arriving] aside:has(#full-screen)')).toMatch(/translate: var\(--cbu-sidebar-x, 0px\) var\(--cbu-sidebar-y, 0px\) !important; transition: none !important/);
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
