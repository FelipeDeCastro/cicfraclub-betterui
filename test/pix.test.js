// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { PIX_CONFIG, PIX_AMOUNTS, crc16, buildPixPayload } from '../extension/src/pix.js';

describe('PIX BR Code generator', () => {
  it('computes CRC16-CCITT (0x1021 / 0xFFFF) matching the standard check vector', () => {
    expect(crc16('123456789')).toBe('29B1');
  });

  it('exposes the configured random key and open + suggested amounts', () => {
    expect(PIX_CONFIG.key).toBe('d042103a-2c2b-47b9-9b04-71749695f391');
    expect(PIX_AMOUNTS).toEqual([null, 5, 10, 20]);
  });

  it('builds a valid open-amount BR Code payload without tag 54', () => {
    const payload = buildPixPayload({ ...PIX_CONFIG, amount: null });
    expect(payload.startsWith('000201')).toBe(true);
    expect(payload).toContain('0014br.gov.bcb.pix0136d042103a-2c2b-47b9-9b04-71749695f391');
    expect(payload).toContain('520400005303986');
    expect(payload).not.toMatch(/530398654\d\d/);
    expect(payload).toContain('5802BR');
    expect(payload).toContain('5913Felipe Castro');
    expect(payload).toContain('6006Brasil');
    expect(payload).toContain('62070503***');
    const withoutCrc = payload.slice(0, -4);
    expect(withoutCrc.endsWith('6304')).toBe(true);
    expect(payload.slice(-4)).toBe(crc16(withoutCrc));
  });

  it.each([
    [5, '54045.00'],
    [10, '540510.00'],
    [20, '540520.00'],
  ])('includes formatted tag 54 for suggested amount R$ %i with valid CRC', (amount, expectedTag) => {
    const payload = buildPixPayload({ ...PIX_CONFIG, amount });
    expect(payload).toContain(`5303986${expectedTag}5802BR`);
    const withoutCrc = payload.slice(0, -4);
    expect(payload.slice(-4)).toBe(crc16(withoutCrc));
  });
});
