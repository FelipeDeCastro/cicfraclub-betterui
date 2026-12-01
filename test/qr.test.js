// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { encodeQr, renderQrSvg } from '../extension/src/qr.js';
import { buildPixPayload, PIX_AMOUNTS } from '../extension/src/pix.js';

describe('local QR encoder and SVG renderer', () => {
  it('encodes short text into a valid Version 1 (21x21) QR matrix with finder and timing patterns', () => {
    const { version, size, modules } = encodeQr('HELLO');
    expect(version).toBe(1);
    expect(size).toBe(21);
    expect(modules.length).toBe(21 * 21);

    const at = (/** @type {number} */ r, /** @type {number} */ c) => modules[r * size + c];
    // Top-left, top-right, bottom-left 7x7 finder outer borders and 3x3 centers
    for (const [r0, c0] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
      expect(at(r0, c0)).toBe(1);
      expect(at(r0 + 3, c0 + 3)).toBe(1);
      expect(at(r0 + 1, c0 + 1)).toBe(0);
    }
    // Timing patterns (row 6 and col 6 alternating)
    expect(at(6, 8)).toBe(1);
    expect(at(6, 9)).toBe(0);
    expect(at(8, 6)).toBe(1);
    expect(at(9, 6)).toBe(0);
    // Dark module at (size - 8, 8)
    expect(at(size - 8, 8)).toBe(1);
  });

  it('encodes all PIX payloads (open and suggested amounts) into valid QR SVGs', () => {
    const svgs = PIX_AMOUNTS.map((amount) => {
      const payload = buildPixPayload({ amount });
      const qr = encodeQr(payload);
      expect(qr.version).toBeGreaterThanOrEqual(7);
      expect(qr.version).toBeLessThanOrEqual(10);
      expect(qr.size).toBe(qr.version * 4 + 17);
      const svg = renderQrSvg(payload);
      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).toContain('fill="#ffffff"');
      expect(svg).toContain('fill="#111111"');
      return svg;
    });
    // Every preset produces a distinct QR code
    expect(new Set(svgs).size).toBe(PIX_AMOUNTS.length);
  });
});
