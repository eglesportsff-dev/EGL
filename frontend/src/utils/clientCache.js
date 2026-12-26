const cacheStore = new Map();
const inflightRequests = new Map();

export const clearClientCache = () => {
  cacheStore.clear();
  inflightRequests.clear();
};

export const invalidateCache = (...prefixes) => {
  for (const key of cacheStore.keys()) {
    if (prefixes.some((prefix) => key === prefix || key.startsWith(`${prefix}:`))) {
      cacheStore.delete(key);
    }
  }
};

export const getCachedEntry = (key) => (key ? cacheStore.get(key) : undefined);

export const fetchWithCache = async (key, fetcher, { ttlMs = 15000, force = false } = {}) => {
  if (!key) {
    return fetcher();
  }
  const now = Date.now();
  const hit = cacheStore.get(key);
  if (!force && hit && now - hit.at < ttlMs) {
    return hit.data;
  }
  if (!force && inflightRequests.has(key)) {
    return inflightRequests.get(key);
  }
  const pending = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      cacheStore.set(key, { data, at: Date.now() });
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
