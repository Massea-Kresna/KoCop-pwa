const STORAGE_PREFIX = "kocop:qc:";
const DEFAULT_STALE_TIME = 30_000; // 30 detik
const MAX_CACHE_AGE = 24 * 60 * 60 * 1000; // 24 jam

const memoryCache = new Map();
const inFlight = new Map();
const listeners = new Map();

function readFromStorage(key) {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.updatedAt !== "number") return null;
    if (Date.now() - parsed.updatedAt > MAX_CACHE_AGE) {
      localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeToStorage(key, entry) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Jika kuota penuh (mis. banyak gambar base64), bersihkan cache terlama lalu coba sekali lagi
    try {
      const entries = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) {
          const item = JSON.parse(localStorage.getItem(k) || "{}");
          entries.push({ k, updatedAt: item.updatedAt || 0 });
        }
      }
      entries.sort((a, b) => a.updatedAt - b.updatedAt);
      const removeCount = Math.max(1, Math.ceil(entries.length / 2));
      for (let i = 0; i < removeCount && i < entries.length; i++) {
        localStorage.removeItem(entries[i].k);
      }
      localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
    } catch {
      // Tetap gunakan memoryCache jika localStorage penuh
    }
  }
}

function notify(key, entry) {
  const subs = listeners.get(key);
  if (!subs) return;
  for (const cb of subs) {
    cb(entry);
  }
}

export const queryCache = {
  get(key) {
    if (!key) return null;
    const mem = memoryCache.get(key);
    if (mem) {
      if (Date.now() - mem.updatedAt <= MAX_CACHE_AGE) {
        return mem;
      }
      memoryCache.delete(key);
    }
    const stored = readFromStorage(key);
    if (stored) {
      memoryCache.set(key, stored);
      return stored;
    }
    return null;
  },

  set(key, data) {
    if (!key) return null;
    const entry = { data, updatedAt: Date.now() };
    memoryCache.set(key, entry);
    writeToStorage(key, entry);
    notify(key, entry);
    return entry;
  },

  isStale(entry, staleTime = DEFAULT_STALE_TIME) {
    if (!entry) return true;
    return Date.now() - entry.updatedAt > staleTime;
  },

  findInList(listKey, id) {
    const cached = this.get(listKey);
    if (!cached || !Array.isArray(cached.data)) return null;
    return cached.data.find((entry) => String(entry.id) === String(id)) || null;
  },

  async fetch(key, fetcher, { staleTime = DEFAULT_STALE_TIME, force = false } = {}) {
    const cached = this.get(key);
    if (!force && cached && !this.isStale(cached, staleTime)) {
      return cached.data;
    }

    if (inFlight.has(key)) {
      return inFlight.get(key);
    }

    const promise = Promise.resolve()
      .then(() => fetcher())
      .then((data) => {
        this.set(key, data);
        return data;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    return promise;
  },

  invalidate(prefixes) {
    const list = Array.isArray(prefixes) ? prefixes : [prefixes];
    const matches = (key) => list.some((p) => key === p || key.startsWith(`${p}:`));

    // Tandai stale (updatedAt = 0) alih-alih hapus.
    // Data lama tetap tampil di UI, tapi fetch() berikutnya akan ambil data baru dari server.
    for (const key of Array.from(memoryCache.keys())) {
      if (matches(key)) {
        const entry = memoryCache.get(key);
        if (entry) {
          entry.updatedAt = 0;
        }
      }
    }

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const fullKey = localStorage.key(i);
        if (fullKey && fullKey.startsWith(STORAGE_PREFIX)) {
          const shortKey = fullKey.slice(STORAGE_PREFIX.length);
          if (matches(shortKey)) {
            try {
              const raw = localStorage.getItem(fullKey);
              if (raw) {
                const parsed = JSON.parse(raw);
                parsed.updatedAt = 0;
                localStorage.setItem(fullKey, JSON.stringify(parsed));
              }
            } catch {
              localStorage.removeItem(fullKey);
            }
          }
        }
      }
    } catch {
      // Abaikan error storage
    }
  },

  subscribe(key, cb) {
    if (!listeners.has(key)) {
      listeners.set(key, new Set());
    }
    listeners.get(key).add(cb);
    return () => {
      const subs = listeners.get(key);
      if (subs) {
        subs.delete(cb);
        if (subs.size === 0) listeners.delete(key);
      }
    };
  },
};
