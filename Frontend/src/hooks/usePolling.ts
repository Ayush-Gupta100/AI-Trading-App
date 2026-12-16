import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { ApiError, toApiError } from '@/api/client';
import { useApp } from '@/context/AppContext';

interface PollingOptions {
  intervalMs?: number;
  enabled?: boolean;
  autoRefresh?: boolean;
}

interface PollingResult<T> {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: ApiError | null;
  lastUpdated: number | null;
  refresh: () => void;
}

export function usePolling<T>(
  fetcher: () => Promise<T>,
  deps: DependencyList,
  options: PollingOptions = {},
): PollingResult<T> {
  const { settings, refreshKey } = useApp();
  const intervalMs = Math.max(2000, options.intervalMs ?? settings.pollIntervalMs);
  const enabled = options.enabled ?? true;
  const autoRefresh = options.autoRefresh ?? true;

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  const dataRef = useRef<T | null>(null);
  const mountedRef = useRef(true);
  const requestSeq = useRef(0);
  const depsKey = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (mode: 'initial' | 'background' | 'manual') => {
    const seq = ++requestSeq.current;
    if (mode === 'manual') setRefreshing(true);
    if (mode === 'initial' && dataRef.current === null) setLoading(true);
    try {
      const result = await fetcherRef.current();
      if (!mountedRef.current || seq !== requestSeq.current) return;
      dataRef.current = result;
      setData(result);
      setError(null);
      setLastUpdated(Date.now());
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeq.current) return;
      setError(toApiError(err));
    } finally {
      if (mountedRef.current && seq === requestSeq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    depsKey.current += 1;
    const generation = depsKey.current;
    void load('initial');
    const timer = autoRefresh
      ? window.setInterval(() => {
          if (document.visibilityState === 'visible' && generation === depsKey.current) {
            void load('background');
          }
        }, intervalMs)
      : undefined;
    return () => {
      if (generation === depsKey.current) depsKey.current += 1;
      if (timer) window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, autoRefresh, intervalMs, refreshKey, ...deps]);

  useEffect(() => {
    if (!enabled) {
      dataRef.current = null;
      setData(null);
      setError(null);
      setLastUpdated(null);
      setLoading(false);
    }
  }, [enabled]);

  const refresh = useCallback(() => {
    void load('manual');
  }, [load]);

  return { data, loading, refreshing, error, lastUpdated, refresh };
}
