import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { getVersion, subscribe } from "@/lib/db";

/** Re-renders whenever the local application data store changes. */
export function useDbVersion() {
  return useSyncExternalStore(
    (cb) => subscribe(cb),
    () => getVersion(),
    () => 0,
  );
}

export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

/**
 * Reads derived data from the service layer.
 * Returns a loading flag until the browser has hydrated after the app shell mounts.
 */
export function useLiveData<T>(
  selector: () => T,
  deps: unknown[] = [],
): { data: T | undefined; loading: boolean; error: string | null; refresh: () => void } {
  const version = useDbVersion();
  const hydrated = useHydrated();
  const [nonce, setNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const selectorRef = useRef(selector);
  selectorRef.current = selector;

  const result = useMemo(() => {
    if (!hydrated) return { data: undefined, error: null };
    try {
      return { data: selectorRef.current() as T, error: null };
    } catch (e) {
      return {
        data: undefined,
        error: e instanceof Error ? e.message : "Something went wrong loading this data.",
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, version, nonce, ...deps]);

  useEffect(() => {
    setError(result.error);
  }, [result.error]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);
  return { data: result.data, loading: !hydrated, error, refresh };
}

/** Wraps a service mutation with pending state. */
export function useAction<TArgs extends unknown[]>(fn: (...args: TArgs) => Promise<unknown>) {
  const [pending, setPending] = useState(false);
  const run = useCallback(
    async (...args: TArgs) => {
      setPending(true);
      try {
        return await fn(...args);
      } finally {
        setPending(false);
      }
    },
    [fn],
  );
  return { run, pending };
}
