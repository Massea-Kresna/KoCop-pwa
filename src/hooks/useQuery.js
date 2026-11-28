import { useState, useEffect, useCallback, useRef } from "react";
import { queryCache } from "../services/queryCache";

export function useQuery(key, fetcher, options = {}) {
  const { staleTime = 30000, initialData = null, enabled = true } = options;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const resolveInitial = () =>
    typeof initialData === "function" ? initialData() : initialData;

  const [data, setData] = useState(() => {
    const cached = queryCache.get(key);
    return cached ? cached.data : resolveInitial();
  });
  const [loading, setLoading] = useState(
    () => Boolean(enabled && key) && !queryCache.get(key) && !resolveInitial()
  );
  const [error, setError] = useState(null);

  const revalidate = useCallback(
    async (force = false) => {
      if (!enabled || !key) return;
      try {
        const result = await queryCache.fetch(key, () => fetcherRef.current(), {
          staleTime,
          force,
        });
        setData(result);
        setError(null);
      } catch (err) {
        setError(err.message || "Gagal memuat data");
      } finally {
        setLoading(false);
      }
    },
    [key, staleTime, enabled]
  );

  useEffect(() => {
    if (!enabled || !key) return;

    const cached = queryCache.get(key);
    const fallback = resolveInitial();
    if (cached) {
      setData(cached.data);
      setLoading(false);
    } else if (fallback) {
      setData(fallback);
      setLoading(false);
    }

    revalidate(false);

    const unsubscribe = queryCache.subscribe(key, () => {
      const latest = queryCache.get(key);
      if (latest) {
        setData(latest.data);
        setLoading(false);
      } else {
        revalidate(true);
      }
    });

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === "visible") {
        revalidate(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrOnline);
    window.addEventListener("online", handleVisibilityOrOnline);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
      window.removeEventListener("online", handleVisibilityOrOnline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, revalidate]);

  return {
    data,
    setData,
    loading,
    isLoading: loading,
    error,
    refetch: () => revalidate(true),
  };
}

export default useQuery;