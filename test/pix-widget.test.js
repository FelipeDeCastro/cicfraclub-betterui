import { describe, it, expect, beforeEach, vi } from 'vitest';
import { makeT } from './i18n.js';
import { buildPixPayload } from '../extension/src/pix.js';
import { createPixSupport } from '../extension/src/pix-widget.js';

const t = makeT('pt_BR');

describe('PIX support widget', () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it('starts collapsed and expands/collapses when the trigger is clicked', () => {
    const el = createPixSupport(document, t);
    document.body.append(el);
    const trigger = /** @type {HTMLButtonElement} */ (el.querySelector('[data-pix-trigger]'));
    expect(trigger.textContent).toContain('Pagar um café (PIX)');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('[data-pix-panel]')?.hasAttribute('hidden')).toBe(true);

    trigger.click();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('[data-pix-panel]')?.hasAttribute('hidden')).toBe(false);
    expect(el.querySelector('[data-pix-qr] svg')).not.toBeNull();

    trigger.click();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('[data-pix-panel]')?.hasAttribute('hidden')).toBe(true);
  });

  it('switches between open and suggested amounts, updating QR and copied payload', async () => {
    const copy = vi.fn().mockResolvedValue(undefined);
    const el = createPixSupport(document, t, { copy });
    document.body.append(el);
    /** @type {HTMLButtonElement} */ (el.querySelector('[data-pix-trigger]')).click();

    const pills = /** @type {HTMLButtonElement[]} */ ([...el.querySelectorAll('[data-pix-amount]')]);
    expect(pills.map((p) => p.textContent)).toEqual(['Livre', 'R$ 5', 'R$ 10', 'R$ 20']);
    expect(pills[0].getAttribute('aria-pressed')).toBe('true');

    const freeSvg = el.querySelector('[data-pix-qr]')?.innerHTML;
    const copyBtn = /** @type {HTMLButtonElement} */ (el.querySelector('[data-pix-copy]'));
    copyBtn.click();
    await Promise.resolve();
    expect(copy).toHaveBeenLastCalledWith(buildPixPayload({ amount: null }));
    expect(copyBtn.textContent).toBe('PIX copiado!');

    // Switch to R$ 10
    pills[2].click();
    expect(pills[2].getAttribute('aria-pressed')).toBe('true');
    expect(pills[0].getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelector('[data-pix-qr]')?.innerHTML).not.toBe(freeSvg);
    expect(copyBtn.textContent).toBe('Copiar PIX Copia e Cola');

    copyBtn.click();
    await Promise.resolve();
    expect(copy).toHaveBeenLastCalledWith(buildPixPayload({ amount: 10 }));
    expect(copyBtn.textContent).toBe('PIX copiado!');
  });
});
