/**
 * Single source of truth for FastAPI routes.
 * Adjust paths here only — every service and view consumes this map.
 */
export const ENDPOINTS = {
  health: '/health',
  portfolio: {
    summary: '/api/portfolio/summary',
    holdings: '/api/portfolio/holdings',
    analytics: '/api/portfolio/analytics',
  },
  trades: {
    list: '/api/trades',
  },
  logs: {
    list: '/api/logs',
  },
  algorithm: {
    status: '/api/algorithm/status',
    executions: '/api/algorithm/executions',
  },
  ai: {
    overview: '/api/ai/overview',
  },
  watchlist: {
    overview: '/api/market/watchlist',
  },
} as const;
