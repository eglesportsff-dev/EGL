import { useCallback, useEffect, useRef, useState } from 'react';
import { getCachedEntry } from '../utils/clientCache';

export default function useAsync(fn, deps = [], options = {}) {
  const cacheKey = typeof options === 'string' ? options : options?.cacheKey;
  const persist = typeof options === 'object' ? Boolean(options?.persist) : false;
  const cachedOnMount = cacheKey ? getCachedEntry(cacheKey, { persist })?.data : undefined;

  const [data, setData] = useState(() => (cachedOnMount !== undefined ? cachedOnMount : []));
  const [loading, setLoading] = useState(() => cachedOnMount === undefined);
  const [error, setError] = useState('');
  const hasDataRef = useRef(cachedOnMount !== undefined);

  const run = useCallback(async (forceRefresh = false) => {
    if (!hasDataRef.current) {
      setLoading(true);
    }
    setError('');
    try {
      const result = await fn(forceRefresh);
      hasDataRef.current = true;
      setData(result || []);
    } catch (err) {
      if (!hasDataRef.current) {
        setError(err.message);
        setData([]);
      }
    } finally {
      setLoading(false);
    }
  }, deps);

  useEffect(() => {
    run(false);
  }, [run]);

  const refresh = useCallback(() => run(true), [run]);

  return { data, loading, error, refresh };
}
