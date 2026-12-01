// @ts-check
// Static PIX BR Code (EMV QRCPS-MPM) payload generator — 100% offline, zero dependencies.

export const PIX_CONFIG = Object.freeze({
  key: 'd042103a-2c2b-47b9-9b04-71749695f391',
  name: 'Felipe Castro',
  city: 'Brasil',
  txid: '***',
});

/** Open amount (null) + suggested coffee amounts in BRL. */
export const PIX_AMOUNTS = Object.freeze([null, 5, 10, 20]);

/**
 * Strip diacritics and non-ASCII characters and cap length for EMV merchant fields.
 * @param {string} value
 * @param {number} maxLen
 */
function sanitizeAscii(value, maxLen) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Format an EMV Tag-Length-Value field.
 * @param {string} id
 * @param {string} value
 */
function tlv(id, value) {
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

/**
 * CRC16-CCITT (polynomial 0x1021, initial value 0xFFFF) as 4 uppercase hex digits.
 * @param {string} input
 */
export function crc16(input) {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Build a Banco Central static PIX BR Code string ("PIX Copia e Cola").
 * @param {{ key?: string, name?: string, city?: string, txid?: string, amount?: number | null }} [options]
 */
export function buildPixPayload({
  key = PIX_CONFIG.key,
  name = PIX_CONFIG.name,
  city = PIX_CONFIG.city,
  txid = PIX_CONFIG.txid,
  amount = null,
} = {}) {
  const merchantAccount = tlv('00', 'br.gov.bcb.pix') + tlv('01', key);
  const parts = [
    tlv('00', '01'),
    tlv('26', merchantAccount),
    tlv('52', '0000'),
    tlv('53', '986'),
  ];
  if (amount != null && amount > 0) {
    parts.push(tlv('54', amount.toFixed(2)));
  }
  parts.push(
    tlv('58', 'BR'),
    tlv('59', sanitizeAscii(name, 25)),
    tlv('60', sanitizeAscii(city, 15)),
    tlv('62', tlv('05', txid)),
  );
  const body = `${parts.join('')}6304`;
  return `${body}${crc16(body)}`;
}
