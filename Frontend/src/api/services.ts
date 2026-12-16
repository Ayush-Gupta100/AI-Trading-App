import { apiGet } from './client';
import { ENDPOINTS } from './endpoints';
import type {
  AiOverview,
  AlgorithmExecution,
  AlgorithmStatus,
  AnalyticsOverview,
  HealthResponse,
  Holding,
  InstrumentCategory,
  LogEntry,
  PortfolioSummary,
  TradeFilters,
  TradeRecord,
  WatchlistItem,
  WatchlistResponse,
} from '@/types';

export const portfolioService = {
  summary: () => apiGet<PortfolioSummary>(ENDPOINTS.portfolio.summary),
  holdings: () => apiGet<Holding[]>(ENDPOINTS.portfolio.holdings),
  analytics: () => apiGet<AnalyticsOverview>(ENDPOINTS.portfolio.analytics),
};

export const logsService = {
  latest: (limit = 10) => apiGet<LogEntry[]>(ENDPOINTS.logs.list, { params: { limit } }),
};

export const algorithmService = {
  status: async () => {
    const raw = await apiGet<{
      is_running: boolean;
      market_open: boolean;
      next_execution: string | null;
      last_execution: string | null;
      interval_minutes: number;
      executions_today: number;
      signals_today: number;
      trades_today: number;
      active_strategies: AlgorithmStatus['activeStrategies'];
    }>(ENDPOINTS.algorithm.status);
    return {
      running: raw.is_running,
      mode: 'paper',
      lastExecutionAt: raw.last_execution,
      nextExecutionAt: raw.next_execution,
      lastMarketDataUpdateAt: null,
      instrumentsMonitored: 0,
      signalsGenerated: raw.signals_today,
      tradesExecuted: raw.trades_today,
      failedExecutions: 0,
      activeStrategies: raw.active_strategies ?? [],
    } as AlgorithmStatus;
  },
  executions: (limit = 20) => apiGet<AlgorithmExecution[]>(ENDPOINTS.algorithm.executions, { params: { limit } }),
};

export const tradesService = {
  list: (filters: TradeFilters = {}) => {
    const params: Record<string, string | number | undefined> = {};
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    if (filters.symbol && filters.symbol !== 'ALL') params.symbol = filters.symbol;
    if (filters.strategy && filters.strategy !== 'ALL') params.strategy = filters.strategy;
    if (filters.tradeType && filters.tradeType !== 'ALL') params.type = filters.tradeType;
    if (filters.limit) params.limit = filters.limit;
    return apiGet<TradeRecord[]>(ENDPOINTS.trades.list, { params });
  },
};

export const aiService = {
  overview: () => apiGet<AiOverview>(ENDPOINTS.ai.overview),
};

export const watchlistService = {
  overview: async () => {
    const items = await apiGet<WatchlistItem[]>(ENDPOINTS.watchlist.overview);
    const categoryMap: Record<string, InstrumentCategory> = {
      EQUITY: 'stock',
      ETF: 'etf',
      INDEX: 'index',
    };
    const normalized = items.map((item) => ({
      ...item,
      category: categoryMap[item.category] ?? 'stock',
    }));
    return {
      stocks: normalized.filter((i) => i.category === 'stock'),
      etfs: normalized.filter((i) => i.category === 'etf'),
      indices: normalized.filter((i) => i.category === 'index'),
      baskets: [],
    } as WatchlistResponse;
  },
};

export const systemService = {
  health: () => apiGet<HealthResponse>(ENDPOINTS.health, { timeoutMs: 6000 }),
};
