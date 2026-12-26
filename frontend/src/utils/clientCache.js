import { getAuthStorage } from './storage';

const STORAGE_PREFIX = 'nexus_swr:';
const cacheStore = new Map();
const inflightRequests = new Map();

const readStoredEntry = (key) => {
  try {
    const raw = getAuthStorage().getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'data' in parsed) {
      cacheStore.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore malformed or unavailable storage entries
  }
  return undefined;
};

const writeStoredEntry = (key, entry) => {
  try {
    getAuthStorage().setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore quota/private mode storage errors
  }
};

export const clearClientCache = () => {
  cacheStore.clear();
  inflightRequests.clear();
  try {
    const storage = getAuthStorage();
    const keysToRemove = [];
    for (let i = 0; i < (storage.length || 0); i += 1) {
      const k = storage.key?.(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => storage.removeItem(k));
  } catch {
    // Ignore storage cleanup errors
  }
};

export const invalidateCache = (...prefixes) => {
  for (const key of cacheStore.keys()) {
    if (prefixes.some((prefix) => key === prefix || key.startsWith(`${prefix}:`))) {
      cacheStore.delete(key);
    }
  }
  try {
    const storage = getAuthStorage();
    const keysToRemove = [];
    for (let i = 0; i < (storage.length || 0); i += 1) {
      const k = storage.key?.(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        const shortKey = k.slice(STORAGE_PREFIX.length);
        if (prefixes.some((prefix) => shortKey === prefix || shortKey.startsWith(`${prefix}:`))) {
          keysToRemove.push(k);
        }
      }
    }
    keysToRemove.forEach((k) => storage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
};

export const getCachedEntry = (key, { persist = false } = {}) => {
  if (!key) return undefined;
  const hit = cacheStore.get(key);
  if (hit !== undefined) return hit;
  return persist ? readStoredEntry(key) : undefined;
};

export const fetchWithCache = async (key, fetcher, { ttlMs = 15000, force = false, persist = false } = {}) => {
  if (!key) {
    return fetcher();
  }
  const now = Date.now();
  const hit = getCachedEntry(key, { persist });
  if (!force && hit && now - hit.at < ttlMs) {
    return hit.data;
  }
  if (!force && inflightRequests.has(key)) {
    return inflightRequests.get(key);
  }
  const pending = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      const entry = { data, at: Date.now() };
      cacheStore.set(key, entry);
      if (persist) {
        writeStoredEntry(key, entry);
      }
      inflightRequests.delete(key);
      return data;
    })
    .catch((err) => {
      inflightRequests.delete(key);
      throw err;
    });
  inflightRequests.set(key, pending);
  return pending;
};
