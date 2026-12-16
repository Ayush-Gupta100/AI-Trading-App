import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiErrorShape } from '@/types';

const DEFAULT_BASE_URL = 'http://localhost:8000';
const REQUEST_TIMEOUT_MS = 15_000;

export const ENV_DEFAULTS = Object.freeze({
  baseUrl: import.meta.env.VITE_API_BASE_URL?.trim() || DEFAULT_BASE_URL,
  pollIntervalMs: Number(import.meta.env.VITE_POLL_INTERVAL_MS) || 10_000,
  currency: import.meta.env.VITE_CURRENCY?.trim() || 'USD',
});

export const runtimeConfig = {
  baseUrl: ENV_DEFAULTS.baseUrl,
  pollIntervalMs: ENV_DEFAULTS.pollIntervalMs,
  currency: ENV_DEFAULTS.currency,
  mockEnabled: import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_DATA === 'true',
};

export function setRuntimeBaseUrl(url: string | null) {
  runtimeConfig.baseUrl = url?.trim() || ENV_DEFAULTS.baseUrl;
}

export function toApiError(error: unknown): ApiError {
  return normalizeAxiosError(error);
}

export class ApiError extends Error implements ApiErrorShape {
  status?: number;
  isTimeout: boolean;
  isNetwork: boolean;
  detail?: unknown;

  constructor(shape: ApiErrorShape) {
    super(shape.message);
    this.name = 'ApiError';
    this.status = shape.status;
    this.isTimeout = shape.isTimeout;
    this.isNetwork = shape.isNetwork;
    this.detail = shape.detail;
  }
}

export type ConnectivityStatus = 'connected' | 'disconnected' | 'checking';

export interface ConnectivityState {
  status: ConnectivityStatus;
  latencyMs: number | null;
  lastSuccessAt: number | null;
  lastCheckedAt: number | null;
  lastError: string | null;
  mode: 'live' | 'mock';
}

let connectivity: ConnectivityState = {
  status: 'checking',
  latencyMs: null,
  lastSuccessAt: null,
  lastCheckedAt: null,
  lastError: null,
  mode: runtimeConfig.mockEnabled ? 'mock' : 'live',
};

const listeners = new Set<(state: ConnectivityState) => void>();

export function getConnectivity(): ConnectivityState {
  return connectivity;
}

export function subscribeConnectivity(listener: (state: ConnectivityState) => void): () => void {
  listeners.add(listener);
  listener(connectivity);
  return () => listeners.delete(listener);
}

function setConnectivity(patch: Partial<ConnectivityState>) {
  connectivity = { ...connectivity, ...patch };
  listeners.forEach((listener) => listener(connectivity));
}

function markReachable(latencyMs: number | null, mode: ConnectivityState['mode'] = 'live') {
  setConnectivity({
    status: 'connected',
    latencyMs,
    lastSuccessAt: Date.now(),
    lastCheckedAt: Date.now(),
    lastError: null,
    mode,
  });
}

function markUnreachable(message: string) {
  setConnectivity({
    status: 'disconnected',
    latencyMs: null,
    lastCheckedAt: Date.now(),
    lastError: message,
  });
}

function normalizeAxiosError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ detail?: unknown; message?: string }>;
    const isTimeout = axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT';
    const isNetwork = !axiosError.response && !isTimeout;
    const data = axiosError.response?.data;
    let message = 'Unable to reach the trading backend.';

    if (isTimeout) {
      message = 'Request timed out. The backend took too long to respond.';
    } else if (typeof data?.detail === 'string') {
      message = data.detail;
    } else if (Array.isArray(data?.detail)) {
      message = data.detail
        .map((item) => (typeof item === 'object' && item && 'msg' in item ? String((item as { msg: unknown }).msg) : String(item)))
        .join('; ');
    } else if (typeof data?.message === 'string') {
      message = data.message;
    } else if (axiosError.response) {
      message = `Backend responded with HTTP ${axiosError.response.status}.`;
    } else if (axiosError.message) {
      message = axiosError.message;
    }

    return new ApiError({
      message,
      status: axiosError.response?.status,
      isTimeout,
      isNetwork,
      detail: data?.detail,
    });
  }
  return new ApiError({
    message: error instanceof Error ? error.message : 'Unexpected error while contacting the backend.',
    isTimeout: false,
    isNetwork: false,
  });
}

const http = axios.create({
  timeout: REQUEST_TIMEOUT_MS,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use((config) => {
  config.baseURL = runtimeConfig.baseUrl;
  config.metadata = { startedAt: performance.now() };
  return config;
});

declare module 'axios' {
  export interface AxiosRequestConfig {
    metadata?: { startedAt: number };
  }
}

http.interceptors.response.use(
  (response) => {
    const startedAt = response.config.metadata?.startedAt;
    markReachable(startedAt ? Math.max(1, Math.round(performance.now() - startedAt)) : null);
    return response;
  },
  (error: unknown) => {
    const normalized = normalizeAxiosError(error);
    if (!axios.isCancel(error)) {
      if (normalized.isNetwork || normalized.isTimeout) {
        markUnreachable(normalized.message);
      } else if (normalized.status) {
        markReachable(null);
      }
    }
    return Promise.reject(normalized);
  },
);

export interface RequestOptions {
  params?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
  signal?: AbortSignal;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiRequest<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  options: RequestOptions = {},
): Promise<T> {
  if (runtimeConfig.mockEnabled) {
    const startedAt = performance.now();
    const { handleMockRequest } = await import('@/mocks/mockTransport');
    await sleep(160 + Math.random() * 180);
    if (options.signal?.aborted) {
      throw new ApiError({ message: 'Request cancelled', isTimeout: false, isNetwork: false });
    }
    const data = handleMockRequest(method, path, options.params);
    markReachable(Math.round(performance.now() - startedAt), 'mock');
    return data as T;
  }

  const config: AxiosRequestConfig = {
    url: path,
    method,
    params: options.params,
    timeout: options.timeoutMs ?? REQUEST_TIMEOUT_MS,
    signal: options.signal,
  };

  const response = await http.request<T>(config);
  return response.data;
}

export function apiGet<T>(path: string, options?: RequestOptions): Promise<T> {
  return apiRequest<T>(path, 'GET', options);
}

export async function checkBackendHealth(): Promise<boolean> {
  if (runtimeConfig.mockEnabled) {
    markReachable(12, 'mock');
    return true;
  }
  setConnectivity({ status: connectivity.status === 'connected' ? 'connected' : 'checking' });
  try {
    await apiRequest<{ status?: string }>('/health', 'GET', { timeoutMs: 6000 });
    return true;
  } catch {
    return false;
  }
}
