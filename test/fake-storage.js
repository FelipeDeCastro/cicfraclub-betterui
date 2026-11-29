// A chrome.storage.StorageArea stand-in: async get/set, onChanged fired for every write
// (as Chrome does, including writes from other extension contexts).
export function createFakeStorageArea(initial = {}) {
  /** @type {Record<string, any>} */
  const data = structuredClone(initial);
  /** @type {Set<(changes: Record<string, {oldValue?: any, newValue?: any}>) => void>} */
  const listeners = new Set();
  let writes = 0;
  return {
    get writes() { return writes; },
    data,
    /** @param {string} key */
    async get(key) { return key in data ? { [key]: structuredClone(data[key]) } : {}; },
    /** @param {Record<string, any>} items */
    async set(items) {
      writes += 1;
      /** @type {Record<string, {oldValue?: any, newValue?: any}>} */
      const changes = {};
      for (const [k, v] of Object.entries(items)) { changes[k] = { oldValue: data[k], newValue: structuredClone(v) }; data[k] = structuredClone(v); }
      for (const l of listeners) l(changes);
    },
    /** Simulates a write from another context (the popup, another tab). @param {Record<string, any>} items */
    async externalSet(items) { return this.set(items); },
    onChanged: {
      /** @param {any} l */ addListener(l) { listeners.add(l); },
      /** @param {any} l */ removeListener(l) { listeners.delete(l); },
    },
  };
}
