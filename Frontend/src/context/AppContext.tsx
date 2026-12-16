import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ENV_DEFAULTS,
  checkBackendHealth,
  getConnectivity,
  runtimeConfig,
  setRuntimeBaseUrl,
  subscribeConnectivity,
  type ConnectivityState,
} from '@/api/client';
import { setDisplayCurrency } from '@/utils/format';
import type { AppSettings } from '@/types';

const SETTINGS_KEY = 'quantedge.settings.v1';

const defaultSettings = (): AppSettings => ({
  apiBaseUrl: ENV_DEFAULTS.baseUrl,
  pollIntervalMs: ENV_DEFAULTS.pollIntervalMs,
  currency: ENV_DEFAULTS.currency,
  logAutoRefresh: true,
  compactTables: false,
});

function readSettings(): AppSettings {
  const defaults = defaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...defaults,
      ...parsed,
      pollIntervalMs: clampInterval(Number(parsed.pollIntervalMs) || defaults.pollIntervalMs),
    };
  } catch {
    return defaults;
  }
}

function clampInterval(value: number): number {
  return Math.min(120_000, Math.max(2_000, value));
}

interface AppContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  connectivity: ConnectivityState;
  mockMode: boolean;
  refreshKey: number;
  triggerRefresh: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => {
    const initial = readSettings();
    setRuntimeBaseUrl(initial.apiBaseUrl);
    setDisplayCurrency(initial.currency);
    return initial;
  });
  const [connectivity, setConnectivity] = useState<ConnectivityState>(getConnectivity);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => subscribeConnectivity(setConnectivity), []);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // storage may be unavailable in private mode
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((previous) => {
      const next: AppSettings = {
        ...previous,
        ...patch,
        pollIntervalMs: patch.pollIntervalMs !== undefined ? clampInterval(patch.pollIntervalMs) : previous.pollIntervalMs,
      };
      if (patch.apiBaseUrl !== undefined) setRuntimeBaseUrl(next.apiBaseUrl);
      if (patch.currency !== undefined) setDisplayCurrency(next.currency);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    const defaults = defaultSettings();
    setSettings(defaults);
    setRuntimeBaseUrl(defaults.apiBaseUrl);
    setDisplayCurrency(defaults.currency);
    setRefreshKey((key) => key + 1);
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((key) => key + 1);
    void checkBackendHealth();
  }, []);

  useEffect(() => {
    void checkBackendHealth();
    let timer: number | undefined;
    const schedule = () => {
      const interval = Math.min(30_000, Math.max(8_000, settings.pollIntervalMs * 2));
      timer = window.setInterval(() => {
        if (document.visibilityState === 'visible') void checkBackendHealth();
      }, interval);
    };
    schedule();
    const handleOnline = () => void checkBackendHealth();
    const handleOffline = () => {
      void checkBackendHealth();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      if (timer) window.clearInterval(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [settings.pollIntervalMs, settings.apiBaseUrl]);

  const value = useMemo<AppContextValue>(
    () => ({
      settings,
      updateSettings,
      resetSettings,
      connectivity,
      mockMode: runtimeConfig.mockEnabled,
      refreshKey,
      triggerRefresh,
    }),
    [settings, updateSettings, resetSettings, connectivity, refreshKey, triggerRefresh],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
