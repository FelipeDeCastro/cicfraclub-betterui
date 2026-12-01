// @ts-check
// Minimal ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level M, Versions 1–10) + SVG renderer.

/** @typedef {{ cap: number, ecPerBlock: number, blocks: readonly (readonly [number, number])[], align: readonly number[] }} VersionSpec */

/**
 * ISO/IEC 18004 Table 9 parameters for ECC Level M, Versions 1–10.
 * `blocks`: array of [count, dataCodewordsPerBlock].
 * @type {readonly (VersionSpec | null)[]}
 */
const VERSIONS = [
  null,
  { cap: 14, ecPerBlock: 10, blocks: [[1, 16]], align: [] },
  { cap: 26, ecPerBlock: 16, blocks: [[1, 28]], align: [6, 18] },
  { cap: 42, ecPerBlock: 26, blocks: [[1, 44]], align: [6, 22] },
  { cap: 62, ecPerBlock: 18, blocks: [[2, 32]], align: [6, 26] },
  { cap: 84, ecPerBlock: 24, blocks: [[2, 43]], align: [6, 30] },
  { cap: 106, ecPerBlock: 16, blocks: [[4, 27]], align: [6, 34] },
  { cap: 122, ecPerBlock: 18, blocks: [[4, 31]], align: [6, 22, 38] },
  { cap: 152, ecPerBlock: 22, blocks: [[2, 38], [2, 39]], align: [6, 24, 42] },
  { cap: 180, ecPerBlock: 22, blocks: [[3, 36], [2, 37]], align: [6, 26, 46] },
  { cap: 213, ecPerBlock: 26, blocks: [[4, 43], [1, 44]], align: [6, 28, 50] },
];

// GF(256) tables for Reed-Solomon (primitive polynomial 0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

/** @param {number} a @param {number} b */
function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

/** @param {number} degree */
function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

/** @param {Uint8Array} data @param {number} ecLen */
function rsEncode(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
  }
  return rem;
}

/** @param {number} version @param {Uint8Array} bytes */
function buildCodewords(version, bytes) {
  const spec = /** @type {VersionSpec} */ (VERSIONS[version]);
  const totalData = spec.blocks.reduce((sum, [count, cw]) => sum + count * cw, 0);
  const bits = [];
  /** @param {number} val @param {number} len */
  const push = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  push(0b0100, 4); // Byte mode indicator
  push(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) push(b, 8);

  const maxBits = totalData * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(totalData);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
    data[i] = byte;
  }
  let padIdx = 0;
  for (let i = bits.length / 8; i < totalData; i++) {
    data[i] = padIdx++ % 2 === 0 ? 0xec : 0x11;
  }

  /** @type {Uint8Array[]} */
  const dataBlocks = [];
  /** @type {Uint8Array[]} */
  const ecBlocks = [];
  let offset = 0;
  for (const [count, cw] of spec.blocks) {
    for (let b = 0; b < count; b++) {
      const slice = data.subarray(offset, offset + cw);
      offset += cw;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, spec.ecPerBlock));
    }
  }

  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  /** @type {number[]} */
  const result = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) result.push(blk[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) result.push(blk[i]);
  }
  return new Uint8Array(result);
}

/** @param {number} mask */
function formatInfoBits(mask) {
  // ECC Level M = 00
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  for (let i = 4; i >= 0; i--) {
    if ((rem >>> (i + 10)) & 1) rem ^= 0x537 << i;
  }
  return ((data << 10) | rem) ^ 0x5412;
}

/** @param {number} version */
function versionInfoBits(version) {
  let rem = version << 12;
  for (let i = 5; i >= 0; i--) {
    if ((rem >>> (i + 12)) & 1) rem ^= 0x1f25 << i;
  }
  return (version << 12) | rem;
}

/** @type {readonly ((r: number, c: number) => boolean)[]} */
const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** @param {Uint8Array} modules @param {number} size */
function penaltyScore(modules, size) {
  let score = 0;
  // Rule 1: runs of 5+ same color in rows and columns
  for (let r = 0; r < size; r++) {
    let runR = 1;
    let runC = 1;
    for (let i = 1; i < size; i++) {
      if (modules[r * size + i] === modules[r * size + i - 1]) runR++;
      else {
        if (runR >= 5) score += 3 + (runR - 5);
        runR = 1;
      }
      if (modules[i * size + r] === modules[(i - 1) * size + r]) runC++;
      else {
        if (runC >= 5) score += 3 + (runC - 5);
        runC = 1;
      }
    }
    if (runR >= 5) score += 3 + (runR - 5);
    if (runC >= 5) score += 3 + (runC - 5);
  }
  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r * size + c];
      if (v === modules[r * size + c + 1] && v === modules[(r + 1) * size + c] && v === modules[(r + 1) * size + c + 1]) {
        score += 3;
      }
    }
  }
  // Rule 4: dark module ratio balance
  let dark = 0;
  for (let i = 0; i < modules.length; i++) dark += modules[i];
  const pct = (dark * 100) / modules.length;
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

/**
 * Encode a UTF-8 string into a QR Code matrix (ECC Level M, versions 1–10).
 * @param {string} text
 * @returns {{ version: number, size: number, modules: Uint8Array }}
 */
export function encodeQr(text) {
  const bytes = new TextEncoder().encode(text);
  let version = -1;
  for (let v = 1; v < VERSIONS.length; v++) {
    const spec = VERSIONS[v];
    if (spec && bytes.length <= spec.cap) {
      version = v;
      break;
    }
  }
  if (version === -1) throw new RangeError(`QR payload too long (${bytes.length} bytes)`);

  const spec = /** @type {VersionSpec} */ (VERSIONS[version]);
  const size = version * 4 + 17;
  const base = new Uint8Array(size * size);
  const isFunc = new Uint8Array(size * size);

  /** @param {number} r @param {number} c @param {number} val */
  const setFunc = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      base[r * size + c] = val;
      isFunc[r * size + c] = 1;
    }
  };

  // Finder patterns + separators
  for (const [r0, c0] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r0 + dr, c0 + dc, dark ? 1 : 0);
      }
    }
  }

  // Alignment patterns
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (isFunc[ar * size + ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFunc(ar + dr, ac + dc, dark ? 1 : 0);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0 ? 1 : 0);
    setFunc(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Dark module
  setFunc(size - 8, 8, 1);

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunc(8, i, 0);
      setFunc(i, 8, 0);
    }
  }
  for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, 0);
  for (let i = 0; i < 7; i++) setFunc(size - 1 - i, 8, 0);

  // Version info (versions >= 7)
  if (version >= 7) {
    const vBits = versionInfoBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >>> i) & 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFunc(b, a, bit);
      setFunc(a, b, bit);
    }
  }

  // Place data + EC codewords in zigzag order
  const codewords = buildCodewords(version, bytes);
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (isFunc[row * size + c]) continue;
        const cwIdx = bitIdx >>> 3;
        const bit = cwIdx < codewords.length ? (codewords[cwIdx] >>> (7 - (bitIdx & 7))) & 1 : 0;
        base[row * size + c] = bit;
        bitIdx++;
      }
    }
    upward = !upward;
  }

  // Evaluate all 8 masks and keep the best
  let bestScore = Infinity;
  let bestModules = base;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = new Uint8Array(base);
    const fn = MASKS[mask];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r * size + c] && fn(r, c)) {
          candidate[r * size + c] ^= 1;
        }
      }
    }
    // Write format info
    const fBits = formatInfoBits(mask);
    for (let i = 0; i < 6; i++) candidate[8 * size + i] = (fBits >>> (14 - i)) & 1;
    candidate[8 * size + 7] = (fBits >>> 8) & 1;
    candidate[8 * size + 8] = (fBits >>> 7) & 1;
    candidate[7 * size + 8] = (fBits >>> 6) & 1;
    for (let i = 0; i < 6; i++) candidate[(5 - i) * size + 8] = (fBits >>> (5 - i)) & 1;

    for (let i = 0; i < 7; i++) candidate[(size - 1 - i) * size + 8] = (fBits >>> (14 - i)) & 1;
    for (let i = 0; i < 8; i++) candidate[8 * size + (size - 8 + i)] = (fBits >>> (7 - i)) & 1;

    const score = penaltyScore(candidate, size);
    if (score < bestScore) {
      bestScore = score;
      bestModules = candidate;
    }
  }

  return { version, size, modules: bestModules };
}

/**
 * Render a QR code as a standalone high-contrast SVG string with a 4-module quiet zone.
 * @param {string} text
 * @param {{ quietZone?: number, label?: string }} [options]
 */
export function renderQrSvg(text, { quietZone = 4, label = 'QR Code PIX' } = {}) {
  const { size, modules } = encodeQr(text);
  const total = size + quietZone * 2;
  /** @type {string[]} */
  const paths = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r * size + c]) {
        paths.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
      }
    }
  }
  const safeLabel = label.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" role="img" aria-label="${safeLabel}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${paths.join('')}" fill="#111111"/></svg>`;
}
