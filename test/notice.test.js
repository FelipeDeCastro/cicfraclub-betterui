import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createNotice, NOTICE_MS } from '../extension/src/notice.js';

const host = () => document.getElementById('cbu-notice');
const card = () => host()?.shadowRoot?.querySelector('[data-card]');

describe('notice like the site\'s "Ajustes salvos"', () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.replaceChildren(); document.documentElement.setAttribute('data-theme', 'dark'); });
  afterEach(() => vi.useRealTimers());

  const notice = () => createNotice({ doc: document, closeLabel: 'Fechar' });

  it('shows the message as a polite status on the page', () => {
    notice().show('Divisão em colunas salva em todas as cifras.');
    expect(card()?.getAttribute('role')).toBe('status');
    expect(card()?.textContent).toContain('Divisão em colunas salva em todas as cifras.');
    expect(card()?.getAttribute('data-visible')).toBe('true');
  });

  it('closes on its close button', () => {
    notice().show('Salvo.');
    const close = /** @type {HTMLButtonElement} */ (card()?.querySelector('button'));
    expect(close.getAttribute('aria-label')).toBe('Fechar');
    close.click();
    expect(card()?.getAttribute('data-visible')).toBe('false');
    vi.advanceTimersByTime(400);
    expect(host()).toBeNull();
  });

  it(`closes by itself after ${NOTICE_MS} ms`, () => {
    notice().show('Salvo.');
    vi.advanceTimersByTime(NOTICE_MS - 1);
    expect(card()?.getAttribute('data-visible')).toBe('true');
    vi.advanceTimersByTime(1 + 400);
    expect(host()).toBeNull();
  });

  it('shows one notice at a time, the latest', () => {
    const n = notice();
    n.show('Primeiro.');
    vi.advanceTimersByTime(4000);
    n.show('Segundo.');
    expect(document.querySelectorAll('#cbu-notice')).toHaveLength(1);
    expect(card()?.textContent).toContain('Segundo.');
    vi.advanceTimersByTime(4000); // the second one restarts the countdown
    expect(card()?.getAttribute('data-visible')).toBe('true');
  });

  it('uses the site\'s reverse colors for its theme', () => {
    notice().show('Salvo.');
    expect(card()?.getAttribute('data-tone')).toBe('light'); // light card on the dark theme
    document.documentElement.setAttribute('data-theme', 'light');
    notice().show('Salvo.');
    expect(card()?.getAttribute('data-tone')).toBe('dark');
  });

  it('drops the motion under reduced motion', () => {
    notice().show('Salvo.');
    expect(host()?.shadowRoot?.querySelector('style')?.textContent).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
});
