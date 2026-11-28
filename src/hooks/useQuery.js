import { useEffect, useRef, useState } from "react";
import { queryCache } from "../services/queryCache";

export function useQuery(
  key,
  fetcher,
  { staleTime = 30_000, enabled = true, initialData = null } = {}
) {
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const [state, setState] = useState(() => {
    const cached = enabled ? queryCache.get(key) : null;
    return {
      key,
      data: cached ? cached.data : initialData,
      error: "",
      fetching: false,
    };
  });

  const cachedForKey = enabled ? queryCache.get(key) : null;
  const activeData =
    state.key === key && state.data !== null
      ? state.data
      : cachedForKey
        ? cachedForKey.data
        : initialData;
  const activeError = state.key === key ? state.error : "";
  const hasData = activeData !== null;
  const loading = enabled && !hasData && !activeError;
  const isFetching = state.key === key && state.fetching;

  useEffect(() => {
    if (!enabled || !key) return undefined;

    let active = true;
    const cached = queryCache.get(key);

    const unsubscribe = queryCache.subscribe(key, (entry) => {
      if (!active) return;
      if (entry) {
        setState({ key, data: entry.data, error: "", fetching: false });
      }
    });

    if (!cached || queryCache.isStale(cached, staleTime)) {
      Promise.resolve()
        .then(() => {
          if (active) {
            setState((prev) => ({
              key,
              data: prev.key === key ? prev.data : cached ? cached.data : null,
              error: "",
              fetching: true,
            }));
          }
          return queryCache.fetch(key, () => fetcherRef.current(), {
            staleTime,
            force: true,
          });
        })
        .then((fresh) => {
          if (active) {
            setState({ key, data: fresh, error: "", fetching: false });
          }
        })
        .catch((err) => {
          if (active) {
            setState((prev) => ({
              key,
              data: prev.key === key && prev.data !== null ? prev.data : cached ? cached.data : null,
              error: err.message || "Gagal memuat data",
              fetching: false,
            }));
          }
        });
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, [key, staleTime, enabled]);

  return {
    data: activeData,
    loading,
    isFetching,
    error: activeError,
  };
}
