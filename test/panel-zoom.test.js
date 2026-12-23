// The side panel at 100% (panel-reading-comfort, design D1).
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startPanelZoom, screenInfo } from '../extension/src/panel-zoom.js';

const MAC = { width: 1920, height: 1243 };
/** @param {number} dpr @param {{ width: number, height: number }} [screen] */
function fakeWindow(dpr, screen = MAC) {
  /** @type {(() => void)[]} */
  const listeners = [];
  const win = /** @type {any} */ ({ devicePixelRatio: dpr, screen, addEventListener: (/** @type {string} */ _t, /** @type {() => void} */ l) => listeners.push(l) });
  return { win, resize: async () => { listeners.forEach((l) => l()); for (let i = 0; i < 5; i++) await Promise.resolve(); } };
}
const zoomOf = (/** @type {HTMLElement} */ el) => Number(el.style.getPropertyValue('zoom') || 1);

describe('startPanelZoom', () => {
  it('cancels the zoom Chrome gives the panel (150% on a Retina screen, the tab at 100%)', async () => {
    const target = document.createElement('div');
    const { win } = fakeWindow(3);
    await startPanelZoom({ win, target, tabs: async () => [{ dpr: 2, zoom: 1, ...MAC }] }).ready;
    expect(zoomOf(target)).toBeCloseTo(2 / 3, 3);
  });
  it('is not fooled by the tab\'s own zoom', async () => {
    const target = document.createElement('div');
    const { win } = fakeWindow(2);
    await startPanelZoom({ win, target, tabs: async () => [{ dpr: 2.5, zoom: 1.25, ...MAC }] }).ready;
    expect(zoomOf(target)).toBe(1);
  });
  it('follows a zoom change, also when no tab answers any more', async () => {
    const target = document.createElement('div');
    const { win, resize } = fakeWindow(2);
    const tabs = vi.fn(async () => [{ dpr: 2, zoom: 1, ...MAC }]);
    await startPanelZoom({ win, target, tabs }).ready;
    tabs.mockRejectedValue(new Error('gone'));
    win.devicePixelRatio = 2.5;
    await resize();
    expect(zoomOf(target)).toBeCloseTo(0.8, 3);
  });
  it('ignores a tab on another screen, and changes nothing without one on this screen', async () => {
    const target = document.createElement('div');
    const { win } = fakeWindow(2);
    await startPanelZoom({ win, target, tabs: async () => [{ dpr: 1, zoom: 1, width: 2560, height: 1440 }] }).ready;
    expect(target.style.getPropertyValue('zoom')).toBe('');
  });
  it('doesn\'t hold the panel up when the tabs are slow', async () => {
    const { win } = fakeWindow(2);
    await startPanelZoom({ win, target: document.createElement('div'), tabs: () => new Promise(() => {}), timeoutMs: 5 }).ready;
  });
  it('reads a page\'s own scale and screen', () => {
    expect(screenInfo(fakeWindow(2).win)).toEqual({ dpr: 2, ...MAC });
  });
});

it('the panel\'s stylesheet sizes the body in percent: vh would not follow the zoom', () => {
  const css = readFileSync(join(import.meta.dirname, '..', 'extension', 'panel.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  expect(css).not.toMatch(/\d(vh|vw)\b/);
});
