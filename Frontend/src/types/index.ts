export type InstrumentCategory = 'stock' | 'etf' | 'index';

export type LogLevel = 'INFO' | 'WARNING' | 'ERROR' | 'DEBUG';

export type TradeSide = 'BUY' | 'SELL';

export type TradeStatus = 'EXECUTED' | 'REJECTED' | 'PENDING';

export type TradeKind = 'SIGNAL' | 'TRADE';

export interface PortfolioSummary {
  initialCapital: number;
  currentValue: number;
  cash: number;
  investedCapital: number;
  totalPnl: number;
  totalPnlPct: number;
  dailyPnl: number;
  dailyPnlPct: number;
  overallReturnPct: number;
  openPositions: number;
  completedTrades: number;
  currency?: string;
}

export interface Holding {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  quantity: number;
  avgBuyPrice: number;
  currentPrice: number;
  investedValue: number;
  currentValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  dayChangePct?: number;
}

export interface PortfolioSnapshot {
  date: string;
  value: number;
  dailyPnl: number;
  cumulativeReturnPct: number;
  invested?: number;
  cash?: number;
}

export interface AllocationSlice {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  value: number;
  percentage: number;
}

export interface InstrumentPerformance {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  returnPct: number;
  pnl: number;
  currentPrice: number;
  avgBuyPrice: number;
}

export interface StrategyPerformance {
  name: string;
  trades: number;
  winRate: number;
  pnl: number;
  returnPct: number;
  status: 'ACTIVE' | 'PAUSED' | 'DISABLED';
}

export interface TradeDistributionItem {
  label: string;
  count: number;
}

export interface AnalyticsOverview {
  history: PortfolioSnapshot[];
  allocation: AllocationSlice[];
  instrumentPerformance: InstrumentPerformance[];
  strategyPerformance: StrategyPerformance[];
  tradeDistribution: TradeDistributionItem[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  component: string;
  message: string;
  instrument?: string | null;
  executionId?: string | null;
}

export interface StrategyInfo {
  name: string;
  status: 'ACTIVE' | 'PAUSED' | 'DISABLED';
  description?: string;
  timeframes?: string[];
}

export interface AlgorithmStatus {
  running: boolean;
  mode?: string;
  lastExecutionAt: string | null;
  nextExecutionAt: string | null;
  lastMarketDataUpdateAt: string | null;
  instrumentsMonitored: number;
  signalsGenerated: number;
  tradesExecuted: number;
  failedExecutions: number;
  activeStrategies: StrategyInfo[];
}

export type ExecutionStatus = 'SUCCESS' | 'PARTIAL' | 'FAILED' | 'RUNNING';

export interface AlgorithmExecution {
  id: string;
  startedAt: string;
  completedAt?: string | null;
  durationMs: number;
  status: ExecutionStatus;
  signalsGenerated: number;
  tradesExecuted: number;
  rejectedTrades?: number;
  failedExecutions: number;
  instrumentsProcessed: number;
  marketDataUpdated: boolean;
  summary: string;
  error?: string | null;
}

export interface TradeRecord {
  id: string;
  timestamp: string;
  symbol: string;
  instrumentName: string;
  category?: InstrumentCategory;
  side: TradeSide;
  kind: TradeKind;
  status: TradeStatus;
  signalPrice?: number | null;
  entryPrice?: number | null;
  exitPrice?: number | null;
  quantity: number;
  pnl?: number | null;
  pnlPct?: number | null;
  strategy: string;
  reason: string;
  executionId?: string | null;
}

export interface TradeFilters {
  from?: string;
  to?: string;
  symbol?: string;
  strategy?: string;
  tradeType?: string;
  limit?: number;
}

export type WorkflowStatus = 'RUNNING' | 'IDLE' | 'COMPLETED' | 'ERROR' | 'DEGRADED';

export interface CurrentGraphExecution {
  id: string;
  node: string;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED' | 'QUEUED';
  startedAt: string;
  progressPct: number;
  nodesCompleted?: string[];
  nodesTotal?: number;
}

export interface LangGraphStatus {
  status: WorkflowStatus;
  workflow: string;
  currentExecution: CurrentGraphExecution | null;
  lastCompletedAt: string | null;
  runsToday: number;
}

export type CrewTaskStatus = 'IN_PROGRESS' | 'COMPLETED' | 'PENDING' | 'FAILED';

export interface CrewTask {
  id: string;
  agent: string;
  role?: string;
  task: string;
  status: CrewTaskStatus;
  startedAt: string;
  completedAt?: string | null;
  symbol?: string | null;
  summary: string;
}

export interface AgentActivity {
  id: string;
  timestamp: string;
  agent: string;
  action: string;
  status: 'SUCCESS' | 'INFO' | 'WARNING' | 'ERROR';
  detail?: string;
  symbol?: string | null;
}

export type MarketSentiment = 'BULLISH' | 'BEARISH' | 'NEUTRAL';
export type AnalysisDecision = 'BUY' | 'SELL' | 'HOLD' | 'NO_ACTION';

export interface MarketAnalysis {
  id: string;
  timestamp: string;
  symbol: string;
  name: string;
  title: string;
  summary: string;
  sentiment: MarketSentiment;
  confidence: number;
  decision: AnalysisDecision;
  timeframe?: string;
  evidence: string[];
  generatedBy?: string;
}

export interface StrategyEvaluation {
  id: string;
  strategy: string;
  verdict: 'APPROVE' | 'REJECT' | 'MONITOR' | 'HOLD';
  score: number;
  rationale: string;
  evidence: string[];
  evaluatedAt: string;
  symbol?: string | null;
}

export interface AgentTrace {
  id: string;
  timestamp: string;
  agent: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';
  step: string;
  message: string;
  durationMs?: number | null;
  executionId?: string | null;
}

export interface AiOverview {
  langGraph: LangGraphStatus;
  crewTasks: CrewTask[];
  activities: AgentActivity[];
  analyses: MarketAnalysis[];
  strategyEvaluations: StrategyEvaluation[];
  traces: AgentTrace[];
}

export interface WatchlistItem {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  exchange?: string;
  price: number;
  previousClose: number;
  change: number;
  changePct: number;
  dayHigh?: number;
  dayLow?: number;
  volume?: number;
}

export interface StockBasket {
  id: string;
  name: string;
  description?: string;
  items: WatchlistItem[];
}

export interface WatchlistResponse {
  stocks: WatchlistItem[];
  etfs: WatchlistItem[];
  indices: WatchlistItem[];
  baskets: StockBasket[];
}

export interface HealthResponse {
  status: string;
  version?: string;
}

export interface ApiErrorShape {
  message: string;
  status?: number;
  isTimeout: boolean;
  isNetwork: boolean;
  detail?: unknown;
}

export interface AppSettings {
  apiBaseUrl: string;
  pollIntervalMs: number;
  currency: string;
  logAutoRefresh: boolean;
  compactTables: boolean;
}
