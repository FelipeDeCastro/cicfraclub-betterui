import { describe, it, expect, beforeEach } from 'vitest';
import { createFakeSite } from './fake-site.js';
import * as site from '../extension/src/site.js';

const hover = (/** @type {Element | null | undefined} */ el) => el?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

describe('site model: chord diagrams and the "Variar" picker', () => {
  beforeEach(() => { createFakeSite(document); });

  it('lists the chords shown and their shapes', () => {
    expect(site.chordNames(document)).toEqual(['A', 'Bm', 'D']);
    expect(site.diagramMount(document, 'Bm')).toBe('X 2 4 4 3 2');
    expect(site.diagramMount(document, 'F#')).toBeNull();
  });

  it('knows the instrument shown', () => {
    expect(site.instrument(document)).toBe('guitar');
    createFakeSite(document, { instrument: 'ukulele' });
    expect(site.instrument(document)).toBe('ukulele');
  });

  it('finds "Variar" when a diagram is hovered, then the picker and its options', () => {
    expect(site.variarButton(document)).toBeNull();
    hover(site.chordDiagram(document, 'Bm')?.querySelector('[data-chord-label]'));
    expect(site.variarButton(document)?.textContent?.trim()).toBe('Variar');
    expect(site.isPickerOpen(document)).toBe(false);
    site.variarButton(document)?.click();
    expect(site.isPickerOpen(document)).toBe(true);
    const options = site.pickerOptions(document);
    expect(options.map((o) => o.mount)).toEqual(['X 2 4 4 3 2', 'X 2 4 2 3 2', '5 X 4 4 3 X', 'X 2 0 2 3 X']);
    expect(site.selectedOption(document)).toMatchObject({ mount: 'X 2 4 4 3 2', chord: 'Bm' });
    expect(site.applyButton(document)?.textContent?.trim()).toBe('Aplicar');
  });

  it('selects an option through its label, never its play button', () => {
    hover(site.chordDiagram(document, 'Bm')?.querySelector('[data-chord-label]'));
    site.variarButton(document)?.click();
    site.selectTarget(site.pickerOptions(document)[2])?.click();
    expect(site.selectedOption(document)?.mount).toBe('5 X 4 4 3 X');
  });

  it('recognises the picker\'s "Aplicar", including clicks inside it', () => {
    hover(site.chordDiagram(document, 'Bm')?.querySelector('[data-chord-label]'));
    site.variarButton(document)?.click();
    const apply = site.applyButton(document);
    expect(apply && site.isApplyButton(apply)).toBe(true);
    expect(site.isApplyButton(document.body)).toBe(false);
  });
});
