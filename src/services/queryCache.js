const STORAGE_PREFIX = "kocop_cache:";
const MAX_AGE = 24 * 60 * 60 * 1000;
const memoryCache = new Map();
const subscribers = new Map();
const inflightRequests = new Map();

function notify(key) {
  const subs = subscribers.get(key);
  if (subs) {
    subs.forEach((callback) => callback());
  }
}

export const queryCache = {
  get(key) {
    if (!key) return null;
    const mem = memoryCache.get(key);
    if (mem && typeof mem.timestamp === "number" && Date.now() - mem.timestamp < MAX_AGE) {
      return mem;
    }
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.timestamp !== "number" || Date.now() - parsed.timestamp >= MAX_AGE) {
        localStorage.removeItem(STORAGE_PREFIX + key);
        return null;
      }
      memoryCache.set(key, parsed);
      return parsed;
    } catch {
      return null;
    }
  },

  set(key, data) {
    if (!key) return;
    const entry = { data, timestamp: Date.now() };
    memoryCache.set(key, entry);
    try {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
    } catch {
      // Abaikan jika kuota storage penuh
    }
    notify(key);
  },

  findInList(listKey, id, idField = "id") {
    if (!listKey || id === undefined || id === null) return null;
    const cached = this.get(listKey);
    if (!cached || !cached.data) return null;
    const items = Array.isArray(cached.data)
      ? cached.data
      : Array.isArray(cached.data?.data)
        ? cached.data.data
        : [];
    return items.find((item) => String(item?.[idField]) === String(id)) || null;
  },

  subscribe(key, callback) {
    if (!key) return () => { };
    if (!subscribers.has(key)) {
      subscribers.set(key, new Set());
    }
    subscribers.get(key).add(callback);
    return () => {
      const subs = subscribers.get(key);
      if (subs) {
        subs.delete(callback);
        if (subs.size === 0) subscribers.delete(key);
      }
    };
  },

  invalidate(prefixes) {
    const list = Array.isArray(prefixes) ? prefixes : [prefixes];
    const keysToInvalidate = new Set();

    for (const key of memoryCache.keys()) {
      if (list.some((p) => key.startsWith(p))) keysToInvalidate.add(key);
    }
    for (const key of subscribers.keys()) {
      if (list.some((p) => key.startsWith(p))) keysToInvalidate.add(key);
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const storageKey = localStorage.key(i);
        if (storageKey && storageKey.startsWith(STORAGE_PREFIX)) {
          const cleanKey = storageKey.slice(STORAGE_PREFIX.length);
          if (list.some((p) => cleanKey.startsWith(p))) {
            keysToInvalidate.add(cleanKey);
          }
        }
      }
    } catch {
      // Abaikan error storage
    }

    keysToInvalidate.forEach((key) => {
      // Tandai stale (timestamp = 0) alih-alih hapus.
      // Data lama tetap tampil di UI sambil fetch ulang di background.
      const entry = memoryCache.get(key);
      if (entry) {
        entry.timestamp = 0;
      }
      inflightRequests.delete(key);
      try {
        const raw = localStorage.getItem(STORAGE_PREFIX + key);
        if (raw) {
          const parsed = JSON.parse(raw);
          parsed.timestamp = 0;
          localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(parsed));
        }
      } catch {
        // Abaikan error storage
      }
      notify(key);
    });
  },

  invalidatePrefix(prefixes) {
    return this.invalidate(prefixes);
  },

  async fetch(key, fetcher, { staleTime = 30000, force = false } = {}) {
    const cached = this.get(key);
    const isFresh = cached && Date.now() - cached.timestamp < staleTime;

    if (isFresh && !force) {
      return cached.data;
    }

    if (inflightRequests.has(key)) {
      return inflightRequests.get(key);
    }

    const request = Promise.resolve()
      .then(() => fetcher())
      .then((freshData) => {
        this.set(key, freshData);
        return freshData;
      })
      .finally(() => {
        inflightRequests.delete(key);
      });

    inflightRequests.set(key, request);
    return request;
  },

  getOrFetch(key, fetcher, options) {
    return this.fetch(key, fetcher, options);
  },
};

export default queryCache;