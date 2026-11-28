// A chrome.storage.StorageArea stand-in: async get/set, onChanged fired for every write
// (as Chrome does, including writes from other extension contexts).
/**
 * @param {Record<string, any>} [initial]
 * @param {{ maxItems?: number, maxBytes?: number }} [limits] like chrome.storage.sync's quotas: a write past them rejects
 */
export function createFakeStorageArea(initial = {}, { maxItems = Infinity, maxBytes = Infinity } = {}) {
  /** @type {Record<string, any>} */
  const data = structuredClone(initial);
  /** @type {Set<(changes: Record<string, {oldValue?: any, newValue?: any}>) => void>} */
  const listeners = new Set();
  let writes = 0;
  return {
    get writes() { return writes; },
    data,
    /** @param {string | null | undefined} key null or undefined: everything */
    async get(key) {
      if (key == null) return structuredClone(data);
      return key in data ? { [key]: structuredClone(data[key]) } : {};
    },
    /** @param {Record<string, any>} items */
    async set(items) {
      const next = { ...data, ...items };
      const bytes = Object.entries(next).reduce((n, [k, v]) => n + k.length + JSON.stringify(v).length, 0);
      if (Object.keys(next).length > maxItems) throw new Error('MAX_ITEMS quota exceeded');
      if (bytes > maxBytes) throw new Error('QUOTA_BYTES quota exceeded');
      writes += 1;
      /** @type {Record<string, {oldValue?: any, newValue?: any}>} */
      const changes = {};
      for (const [k, v] of Object.entries(items)) { changes[k] = { oldValue: data[k], newValue: structuredClone(v) }; data[k] = structuredClone(v); }
      for (const l of listeners) l(changes);
    },
    /** @param {string | string[]} keys */
    async remove(keys) {
      /** @type {Record<string, {oldValue?: any, newValue?: any}>} */
      const changes = {};
      for (const k of [].concat(/** @type {any} */ (keys))) if (k in data) { changes[k] = { oldValue: data[k] }; delete data[k]; }
      if (Object.keys(changes).length) for (const l of listeners) l(changes);
    },
    /** Simulates a write from another context (the popup, another tab). @param {Record<string, any>} items */
    async externalSet(items) { return this.set(items); },
    onChanged: {
      /** @param {any} l */ addListener(l) { listeners.add(l); },
      /** @param {any} l */ removeListener(l) { listeners.delete(l); },
    },
  };
}
