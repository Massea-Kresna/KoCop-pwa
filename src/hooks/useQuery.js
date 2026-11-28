import { useState, useEffect, useCallback, useRef } from "react";
import { queryCache } from "../services/queryCache";

export function useQuery(key, fetcher, options = {}) {
  const { staleTime = 30000, initialData = null, enabled = true } = options;
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const resolveInitial = () =>
    typeof initialData === "function" ? initialData() : initialData;

  const [state, setState] = useState(() => {
    const cached = queryCache.get(key);
    const fallback = resolveInitial();
    return {
      key,
      data: cached ? cached.data : fallback,
      loading: Boolean(enabled && key) && !cached && !fallback,
      error: null,
    };
  });

  const cachedForKey = enabled && key ? queryCache.get(key) : null;
  const fallbackForKey = resolveInitial();
  const isSameKey = state.key === key;
  const activeData = isSameKey
    ? state.data
    : cachedForKey
      ? cachedForKey.data
      : fallbackForKey;
  const activeLoading = isSameKey
    ? state.loading
    : Boolean(enabled && key) && !cachedForKey && !fallbackForKey;
  const activeError = isSameKey ? state.error : null;

  const setData = useCallback(
    (updater) => {
      setState((prev) => {
        const currentData = prev.key === key ? prev.data : cachedForKey ? cachedForKey.data : fallbackForKey;
        const nextData = typeof updater === "function" ? updater(currentData) : updater;
        return { key, data: nextData, loading: false, error: null };
      });
    },
    [key, cachedForKey, fallbackForKey]
  );

  const revalidate = useCallback(
    async (force = false) => {
      if (!enabled || !key) return;
      try {
        const result = await queryCache.fetch(key, () => fetcherRef.current(), {
          staleTime,
          force,
        });
        setState({ key, data: result, loading: false, error: null });
      } catch (err) {
        setState((prev) => ({
          key,
          data: prev.key === key ? prev.data : cachedForKey ? cachedForKey.data : null,
          loading: false,
          error: err.message || "Gagal memuat data",
        }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, staleTime, enabled]
  );

  useEffect(() => {
    if (!enabled || !key) return undefined;

    revalidate(false);

    const unsubscribe = queryCache.subscribe(key, () => {
      const latest = queryCache.get(key);
      if (latest && latest.data) {
        setState({ key, data: latest.data, loading: false, error: null });
      }
      // Selalu re-fetch setelah invalidate agar data terbaru tampil
      revalidate(true);
    });

    const handleFocusOrOnline = () => {
      if (document.visibilityState === "visible") {
        revalidate(false);
      }
    };

    document.addEventListener("visibilitychange", handleFocusOrOnline);
    window.addEventListener("focus", handleFocusOrOnline);
    window.addEventListener("online", handleFocusOrOnline);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", handleFocusOrOnline);
      window.removeEventListener("focus", handleFocusOrOnline);
      window.removeEventListener("online", handleFocusOrOnline);
    };
  }, [key, enabled, revalidate]);

  return {
    data: activeData,
    setData,
    loading: activeLoading,
    isLoading: activeLoading,
    error: activeError,
    refetch: () => revalidate(true),
  };
}

export default useQuery;