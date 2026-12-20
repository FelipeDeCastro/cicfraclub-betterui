// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(import.meta.dirname, '..', 'extension', 'spotify.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** The declarations of the rule with exactly this selector. @param {string} selector */
const rule = (selector) => css.split('}').find((r) => r.split('{')[0].trim() === selector)?.split('{')[1] ?? '';

describe('the now-playing bar icon looks and behaves like Spotify\'s own controls (task 7.3, Felipe)', () => {
  it('is 70% white, turns white on hover without a background or scale, with Spotify\'s timing', () => {
    expect(rule('.cbu-chords.cbu-chords--bar')).toContain('color: #ffffffb3');
    expect(rule('.cbu-chords.cbu-chords--bar')).toContain('transition: color 0.15s cubic-bezier(0.3, 0, 0, 1)');
    expect(rule('.cbu-chords.cbu-chords--bar')).toContain('inset: auto'); // in line with the others, not the list icon's top: 50%
    expect(rule('.cbu-chords.cbu-chords--bar:hover, .cbu-chords.cbu-chords--bar:focus-visible')).toMatch(/color: #fff;[\s\S]*background: transparent/);
  });

  it('shows the song open in the panel like an active control: coloured, with a 4 px dot under it', () => {
    expect(rule('.cbu-chords.cbu-chords--bar[aria-current="true"]')).toMatch(/background: transparent[\s\S]*color: #ff8a33/);
    expect(rule('.cbu-chords.cbu-chords--bar[aria-current="true"]::after')).toMatch(/width: 4px;[\s\S]*height: 4px;[\s\S]*bottom: 0/);
  });
});
