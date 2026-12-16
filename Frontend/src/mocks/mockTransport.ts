import type {
  AgentActivity,
  AgentTrace,
  AiOverview,
  AlgorithmExecution,
  AlgorithmStatus,
  AllocationSlice,
  AnalyticsOverview,
  CrewTask,
  Holding,
  InstrumentPerformance,
  LogEntry,
  LogLevel,
  MarketAnalysis,
  PortfolioSnapshot,
  PortfolioSummary,
  StrategyEvaluation,
  StrategyPerformance,
  StrategyInfo,
  TradeDistributionItem,
  TradeRecord,
  WatchlistItem,
  WatchlistResponse,
  StockBasket,
} from '@/types';

const INITIAL_CAPITAL = 100_000;
const REALIZED_PNL = 2_100;
const DAY = 86_400_000;
const MINUTE = 60_000;

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const round = (value: number, digits = 2) => Number(value.toFixed(digits));
const iso = (timestamp: number) => new Date(timestamp).toISOString();

const STRATEGIES: StrategyInfo[] = [
  { name: 'Momentum Rider', status: 'ACTIVE', description: '12/26 EMA crossover with volume confirmation', timeframes: ['15m', '1h'] },
  { name: 'Mean Reversion', status: 'ACTIVE', description: 'Bollinger band + RSI exhaustion entries', timeframes: ['1h', '4h'] },
  { name: 'AI Sentiment Alpha', status: 'ACTIVE', description: 'LLM-scored news and earnings sentiment', timeframes: ['1d'] },
  { name: 'Breakout Scanner', status: 'ACTIVE', description: 'Range breakout with ATR-based risk sizing', timeframes: ['30m', '1h'] },
  { name: 'Trend Following', status: 'PAUSED', description: 'Donchian channel trend system', timeframes: ['4h', '1d'] },
];

interface InstrumentSeed {
  symbol: string;
  name: string;
  category: 'stock' | 'etf' | 'index';
  price: number;
  dayChangePct: number;
  qty: number;
  avgBuy: number;
  exchange: string;
  volume: number;
}

const HOLDING_SEEDS: InstrumentSeed[] = [
  { symbol: 'AAPL', name: 'Apple Inc.', category: 'stock', price: 192.3, dayChangePct: 0.84, qty: 80, avgBuy: 165.2, exchange: 'NASDAQ', volume: 48_200_000 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', category: 'stock', price: 421.75, dayChangePct: 0.52, qty: 45, avgBuy: 372.5, exchange: 'NASDAQ', volume: 21_400_000 },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', category: 'stock', price: 132.45, dayChangePct: 1.92, qty: 100, avgBuy: 104.3, exchange: 'NASDAQ', volume: 312_000_000 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'stock', price: 186.9, dayChangePct: -0.34, qty: 60, avgBuy: 171.8, exchange: 'NASDAQ', volume: 39_800_000 },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', category: 'etf', price: 571.2, dayChangePct: 0.41, qty: 30, avgBuy: 518.4, exchange: 'NYSE Arca', volume: 61_200_000 },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', category: 'etf', price: 489.35, dayChangePct: 0.67, qty: 20, avgBuy: 448.2, exchange: 'NASDAQ', volume: 34_500_000 },
  { symbol: 'VOO', name: 'Vanguard S&P 500 ETF', category: 'etf', price: 524.1, dayChangePct: 0.39, qty: 12, avgBuy: 482.6, exchange: 'NYSE Arca', volume: 5_400_000 },
];

const WATCHLIST_SEEDS: InstrumentSeed[] = [
  { symbol: 'GOOGL', name: 'Alphabet Inc.', category: 'stock', price: 176.4, dayChangePct: 1.18, qty: 0, avgBuy: 0, exchange: 'NASDAQ', volume: 24_800_000 },
  { symbol: 'META', name: 'Meta Platforms Inc.', category: 'stock', price: 563.8, dayChangePct: -0.72, qty: 0, avgBuy: 0, exchange: 'NASDAQ', volume: 14_200_000 },
  { symbol: 'TSLA', name: 'Tesla Inc.', category: 'stock', price: 248.6, dayChangePct: 2.64, qty: 0, avgBuy: 0, exchange: 'NASDAQ', volume: 92_100_000 },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', category: 'stock', price: 214.25, dayChangePct: 0.26, qty: 0, avgBuy: 0, exchange: 'NYSE', volume: 8_700_000 },
  { symbol: 'AVGO', name: 'Broadcom Inc.', category: 'stock', price: 168.9, dayChangePct: 1.45, qty: 0, avgBuy: 0, exchange: 'NASDAQ', volume: 26_300_000 },
  { symbol: 'IWM', name: 'iShares Russell 2000 ETF', category: 'etf', price: 221.4, dayChangePct: -0.21, qty: 0, avgBuy: 0, exchange: 'NYSE Arca', volume: 28_100_000 },
  { symbol: 'VTI', name: 'Vanguard Total Stock Market ETF', category: 'etf', price: 271.85, dayChangePct: 0.33, qty: 0, avgBuy: 0, exchange: 'NYSE Arca', volume: 3_800_000 },
  { symbol: 'GLD', name: 'SPDR Gold Shares', category: 'etf', price: 243.7, dayChangePct: 0.58, qty: 0, avgBuy: 0, exchange: 'NYSE Arca', volume: 7_100_000 },
  { symbol: 'XLK', name: 'Technology Select Sector SPDR', category: 'etf', price: 228.15, dayChangePct: 0.94, qty: 0, avgBuy: 0, exchange: 'NYSE Arca', volume: 6_500_000 },
  { symbol: '^GSPC', name: 'S&P 500', category: 'index', price: 5714.2, dayChangePct: 0.42, qty: 0, avgBuy: 0, exchange: 'INDEX', volume: 0 },
  { symbol: '^IXIC', name: 'NASDAQ Composite', category: 'index', price: 18342.9, dayChangePct: 0.71, qty: 0, avgBuy: 0, exchange: 'INDEX', volume: 0 },
  { symbol: '^DJI', name: 'Dow Jones Industrial Average', category: 'index', price: 42310.5, dayChangePct: 0.18, qty: 0, avgBuy: 0, exchange: 'INDEX', volume: 0 },
  { symbol: '^NSEI', name: 'NIFTY 50', category: 'index', price: 24580.3, dayChangePct: -0.12, qty: 0, avgBuy: 0, exchange: 'INDEX', volume: 0 },
];

interface LiveInstrument extends InstrumentSeed {
  prevClose: number;
}

const state: {
  holdings: LiveInstrument[];
  watchlist: LiveInstrument[];
  trades: TradeRecord[];
  logs: LogEntry[];
  executions: AlgorithmExecution[];
  ai: AiOverview;
  history: PortfolioSnapshot[];
  logSeq: number;
  aiTick: number;
} = {
  holdings: HOLDING_SEEDS.map((seed) => ({
    ...seed,
    prevClose: round(seed.price / (1 + seed.dayChangePct / 100), 2),
  })),
  watchlist: WATCHLIST_SEEDS.map((seed) => ({
    ...seed,
    prevClose: round(seed.price / (1 + seed.dayChangePct / 100), 2),
  })),
  trades: [],
  logs: [],
  executions: [],
  ai: {
    langGraph: {
      status: 'RUNNING',
      workflow: 'Daily Market Intelligence & Strategy Pipeline',
      currentExecution: {
        id: 'lg-7f3a91',
        node: 'Strategy Evaluation',
        status: 'RUNNING',
        startedAt: iso(Date.now() - 3 * MINUTE),
        progressPct: 64,
        nodesCompleted: ['Market Data Ingestion', 'Technical Screening', 'Sentiment Analysis', 'Risk Assessment'],
        nodesTotal: 7,
      },
      lastCompletedAt: iso(Date.now() - 34 * MINUTE),
      runsToday: 18,
    },
    crewTasks: [],
    activities: [],
    analyses: [],
    strategyEvaluations: [],
    traces: [],
  },
  history: [],
  logSeq: 0,
  aiTick: 0,
};

const LOG_TEMPLATES: { level: LogLevel; component: string; message: string; instrument?: string }[] = [
  { level: 'INFO', component: 'Scheduler', message: 'Trading cycle scheduled; next run queued' },
  { level: 'INFO', component: 'MarketData', message: 'Market snapshot refreshed for 21 instruments', instrument: 'AAPL' },
  { level: 'INFO', component: 'SignalEngine', message: 'Momentum Rider generated BUY signal (score 0.78)', instrument: 'NVDA' },
  { level: 'DEBUG', component: 'RiskManager', message: 'Position sizing computed: risk 0.75% of equity, ATR 2.4', instrument: 'MSFT' },
  { level: 'WARNING', component: 'MarketData', message: 'Delayed quote detected (>5s), using last confirmed price', instrument: 'IWM' },
  { level: 'ERROR', component: 'PaperBroker', message: 'Order rejected: insufficient cash buffer for requested quantity', instrument: 'META' },
  { level: 'INFO', component: 'PaperBroker', message: 'Paper order filled at simulated market price', instrument: 'AMZN' },
  { level: 'INFO', component: 'PortfolioLedger', message: 'Mark-to-market valuation updated' },
  { level: 'DEBUG', component: 'SignalEngine', message: 'Evaluated 21 instruments across 4 active strategies' },
  { level: 'WARNING', component: 'RiskManager', message: 'Sector exposure approaching 28% concentration limit', instrument: 'NVDA' },
];

function seedLogs() {
  const now = Date.now();
  const entries: LogEntry[] = [];
  for (let i = 0; i < 70; i += 1) {
    const template = LOG_TEMPLATES[i % LOG_TEMPLATES.length];
    state.logSeq += 1;
    entries.push({
      id: `log-${state.logSeq}`,
      timestamp: iso(now - i * rand(40_000, 150_000)),
      level: template.level,
      component: template.component,
      message: template.message,
      instrument: template.instrument ?? null,
      executionId: i % 4 === 0 ? `exec-${1840 - Math.floor(i / 4)}` : null,
    });
  }
  state.logs = entries.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

function seedTrades() {
  const symbols = [
    ...HOLDING_SEEDS.slice(0, 6).map((s) => ({ symbol: s.symbol, name: s.name, price: s.price })),
    { symbol: 'TSLA', name: 'Tesla Inc.', price: 248.6 },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 176.4 },
    { symbol: 'NFLX', name: 'Netflix Inc.', price: 812.4 },
  ];
  const reasons = [
    'EMA 12/26 bullish crossover with above-average volume',
    'RSI(14) recovered from oversold zone; price reclaimed 20 EMA',
    'Positive AI sentiment shift after earnings call summary',
    'Breakout above 30-day consolidation range with volume expansion',
    'Take-profit threshold reached; trailing stop triggered',
    'Momentum score decayed below threshold; signal exit',
    'Risk limit exceeded after gap-up; position trimmed',
    'Insufficient buying power for full position size',
    'Portfolio concentration limit reached for technology sector',
  ];
  const now = Date.now();
  const records: TradeRecord[] = [];

  for (let i = 0; i < 52; i += 1) {
    const scrip = symbols[i % symbols.length];
    const strategy = STRATEGIES[i % 4].name;
    const side = i % 3 === 0 ? 'SELL' : 'BUY';
    const kind: TradeRecord['kind'] = i % 5 === 0 ? 'SIGNAL' : 'TRADE';
    const rejected = kind === 'TRADE' && i % 11 === 7;
    const signalPrice = round(scrip.price * rand(0.9, 1.04));
    const entryPrice = round(signalPrice * rand(0.998, 1.004));
    const exitPrice = side === 'SELL' ? round(entryPrice * rand(0.97, 1.09)) : null;
    const quantity = Math.round(rand(5, 60));
    const pnl = exitPrice ? round((exitPrice - entryPrice) * quantity) : null;
    const timestamp = now - i * rand(6, 18) * 3_600_000;
    records.push({
      id: `trd-${9000 - i}`,
      timestamp: iso(timestamp),
      symbol: scrip.symbol,
      instrumentName: scrip.name,
      category: 'stock',
      side,
      kind,
      status: rejected ? 'REJECTED' : 'EXECUTED',
      signalPrice,
      entryPrice: kind === 'SIGNAL' ? null : entryPrice,
      exitPrice,
      quantity,
      pnl: rejected ? null : pnl,
      pnlPct: pnl !== null && exitPrice ? round(((exitPrice - entryPrice!) / entryPrice!) * 100) : null,
      strategy,
      reason: rejected ? reasons[7 + (i % 2)] : reasons[i % 6],
      executionId: `exec-${1840 - Math.floor(i / 3)}`,
    });
  }
  state.trades = records.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

function seedExecutions() {
  const now = Date.now();
  const executions: AlgorithmExecution[] = [];
  for (let i = 0; i < 24; i += 1) {
    const failed = i === 5 || i === 14;
    const partial = i === 3 || i === 11;
    const status: AlgorithmExecution['status'] = failed ? 'FAILED' : partial ? 'PARTIAL' : 'SUCCESS';
    const startedAt = now - i * 15 * MINUTE - rand(0, 40_000);
    executions.push({
      id: `exec-${1840 - i}`,
      startedAt: iso(startedAt),
      completedAt: iso(startedAt + rand(6000, 18_000)),
      durationMs: Math.round(rand(6000, 18_000)),
      status,
      signalsGenerated: failed ? 0 : Math.round(rand(2, 9)),
      tradesExecuted: failed ? 0 : Math.round(rand(0, 5)),
      rejectedTrades: Math.round(rand(0, 2)),
      failedExecutions: failed ? 1 : 0,
      instrumentsProcessed: failed ? Math.round(rand(4, 10)) : 21,
      marketDataUpdated: !failed,
      summary: failed
        ? 'Market data provider timeout during scan; cycle aborted cleanly.'
        : partial
          ? 'Cycle completed with partial fills and 1 rejected order.'
          : `Cycle completed: ${Math.round(rand(2, 8))} signals evaluated, risk checks passed.`,
      error: failed ? 'Upstream market data request timed out after 10s' : null,
    });
  }
  state.executions = executions;
}

function seedHistory() {
  const days = 64;
  const now = Date.now();
  const targetEnd = 113_000;
  const raw: number[] = [INITIAL_CAPITAL];
  for (let i = 1; i < days; i += 1) {
    const drift = 0.0016 + rand(-0.004, 0.0052);
    raw.push(raw[i - 1] * (1 + drift));
  }
  const correction = targetEnd - raw[raw.length - 1];
  const adjusted = raw.map((value, index) => round(value + correction * (index / (days - 1))));
  const points: PortfolioSnapshot[] = adjusted.map((value, index) => {
    const previous = index === 0 ? INITIAL_CAPITAL : adjusted[index - 1];
    return {
      date: new Date(now - (days - 1 - index) * DAY).toISOString().slice(0, 10),
      value,
      dailyPnl: round(value - previous),
      cumulativeReturnPct: round(((value - INITIAL_CAPITAL) / INITIAL_CAPITAL) * 100),
    };
  });
  state.history = points;
}

function seedAi() {
  const now = Date.now();
  const crewTasks: CrewTask[] = [
    {
      id: 'crew-01',
      agent: 'Market Researcher',
      role: 'Senior Market Analyst',
      task: 'Scan macro headlines and sector rotation for today’s session',
      status: 'COMPLETED',
      startedAt: iso(now - 46 * MINUTE),
      completedAt: iso(now - 35 * MINUTE),
      symbol: null,
      summary: 'Technology and semiconductor leadership persists; breadth improving but concentration risk elevated.',
    },
    {
      id: 'crew-02',
      agent: 'Technical Analyst',
      role: 'Chart Pattern Specialist',
      task: 'Evaluate breakout candidates from the screened universe',
      status: 'COMPLETED',
      startedAt: iso(now - 34 * MINUTE),
      completedAt: iso(now - 21 * MINUTE),
      symbol: 'NVDA',
      summary: 'NVDA holding above 20 EMA with expanding volume; risk defined at 128.40.',
    },
    {
      id: 'crew-03',
      agent: 'Quant Strategist',
      role: 'Strategy Evaluator',
      task: 'Score active strategies against trailing 20-session performance',
      status: 'IN_PROGRESS',
      startedAt: iso(now - 12 * MINUTE),
      completedAt: null,
      symbol: null,
      summary: 'Backtesting revised stop parameters for Mean Reversion.',
    },
    {
      id: 'crew-04',
      agent: 'Risk Officer',
      role: 'Portfolio Risk Manager',
      task: 'Validate proposed allocations against exposure limits',
      status: 'PENDING',
      startedAt: iso(now - 2 * MINUTE),
      completedAt: null,
      symbol: null,
      summary: 'Queued pending strategy scorecard from Quant Strategist.',
    },
  ];

  const activities: AgentActivity[] = [
    { id: 'act-01', timestamp: iso(now - 2 * MINUTE), agent: 'LangGraph Orchestrator', action: 'Advanced pipeline to Strategy Evaluation node', status: 'INFO', detail: '4 of 7 nodes complete', symbol: null },
    { id: 'act-02', timestamp: iso(now - 8 * MINUTE), agent: 'Technical Analyst', action: 'Completed breakout assessment', status: 'SUCCESS', detail: 'Flagged NVDA, AVGO as actionable', symbol: 'NVDA' },
    { id: 'act-03', timestamp: iso(now - 15 * MINUTE), agent: 'Market Researcher', action: 'Published session market brief', status: 'SUCCESS', detail: 'Risk-on tone, tech leadership', symbol: null },
    { id: 'act-04', timestamp: iso(now - 22 * MINUTE), agent: 'Risk Officer', action: 'Warning: sector exposure near limit', status: 'WARNING', detail: 'Technology allocation at 27.4% vs 28% cap', symbol: 'NVDA' },
    { id: 'act-05', timestamp: iso(now - 31 * MINUTE), agent: 'Sentiment Analyst', action: 'Scored earnings-call transcripts', status: 'SUCCESS', detail: 'MSFT positive tone, confidence 0.81', symbol: 'MSFT' },
    { id: 'act-06', timestamp: iso(now - 44 * MINUTE), agent: 'Market Researcher', action: 'News feed fetch retried', status: 'ERROR', detail: 'Primary feed timed out; secondary source used', symbol: null },
    { id: 'act-07', timestamp: iso(now - 52 * MINUTE), agent: 'LangGraph Orchestrator', action: 'Started daily intelligence pipeline', status: 'INFO', detail: 'Run lg-7f3a91', symbol: null },
    { id: 'act-08', timestamp: iso(now - 68 * MINUTE), agent: 'Quant Strategist', action: 'Approved Momentum Rider parameter update', status: 'SUCCESS', detail: 'Sharpe improved from 1.31 to 1.48', symbol: null },
  ];

  const analyses: MarketAnalysis[] = [
    {
      id: 'ana-01',
      timestamp: iso(now - 9 * MINUTE),
      symbol: 'NVDA',
      name: 'NVIDIA Corporation',
      title: 'Momentum continuation above 20 EMA',
      summary: 'Price structure remains constructive with higher lows and volume confirmation. A controlled pullback toward the 20 EMA would offer a better risk-reward entry than chasing the current extension.',
      sentiment: 'BULLISH',
      confidence: 78,
      decision: 'BUY',
      timeframe: 'Swing (3–10 sessions)',
      evidence: [
        'Price above 20 and 50 EMA with positive slope',
        'Volume 1.4x 20-day average on breakout session',
        'RSI(14) at 61 — momentum positive, not overbought',
        'Relative strength vs QQQ positive over 10 sessions',
      ],
      generatedBy: 'Technical Analyst + Market Researcher',
    },
    {
      id: 'ana-02',
      timestamp: iso(now - 27 * MINUTE),
      symbol: 'MSFT',
      name: 'Microsoft Corporation',
      title: 'Steady trend, balanced risk profile',
      summary: 'Earnings-call language improved on cloud demand commentary. Trend score is positive but near-term upside is moderate; maintaining existing position is preferred over adding size.',
      sentiment: 'BULLISH',
      confidence: 69,
      decision: 'HOLD',
      timeframe: 'Position (2–6 weeks)',
      evidence: [
        'Cloud segment commentary improved quarter over quarter',
        'Price holding above 50-day moving average',
        'Risk officer flagged technology sector concentration',
      ],
      generatedBy: 'Sentiment Analyst',
    },
    {
      id: 'ana-03',
      timestamp: iso(now - 58 * MINUTE),
      symbol: 'META',
      name: 'Meta Platforms Inc.',
      title: 'Range-bound; awaiting catalyst',
      summary: 'Mixed signals between short-term weakness and stable medium-term trend. No actionable edge identified at current price.',
      sentiment: 'NEUTRAL',
      confidence: 54,
      decision: 'NO_ACTION',
      timeframe: 'Swing (3–10 sessions)',
      evidence: [
        'Price trading near midpoint of 30-day range',
        'Volume below 20-day average',
        'No fresh sentiment catalyst detected',
      ],
      generatedBy: 'Technical Analyst',
    },
    {
      id: 'ana-04',
      timestamp: iso(now - 95 * MINUTE),
      symbol: 'IWM',
      name: 'iShares Russell 2000 ETF',
      title: 'Small-cap breadth improvement still unconfirmed',
      summary: 'Relative weakness versus large caps persists. Watching for a close above the recent pivot before considering exposure.',
      sentiment: 'BEARISH',
      confidence: 62,
      decision: 'NO_ACTION',
      timeframe: 'Swing (3–10 sessions)',
      evidence: [
        'Underperforming SPY over 20 sessions',
        'Failed to reclaim 50-day moving average',
        'Quote feed delay warning observed during screening',
      ],
      generatedBy: 'Market Researcher',
    },
  ];

  const strategyEvaluations: StrategyEvaluation[] = [
    {
      id: 'eval-01',
      strategy: 'Momentum Rider',
      verdict: 'APPROVE',
      score: 88,
      rationale:
        'Trailing 20-session expectancy is positive with a 62% win rate. Updated volatility filter reduced drawdown without materially lowering participation.',
      evidence: ['Profit factor 1.74', 'Max drawdown -3.8%', '62% win rate over 34 trades', 'Sharpe 1.48'],
      evaluatedAt: iso(now - 68 * MINUTE),
      symbol: null,
    },
    {
      id: 'eval-02',
      strategy: 'Mean Reversion',
      verdict: 'MONITOR',
      score: 61,
      rationale:
        'Performance softened in the current trending regime. Keeping size reduced while stop-width revisions are backtested.',
      evidence: ['Win rate 48% over 22 trades', 'Average holding period increased 1.8x', 'Adverse trend-regime filter triggered'],
      evaluatedAt: iso(now - 3 * 3_600_000),
      symbol: null,
    },
    {
      id: 'eval-03',
      strategy: 'AI Sentiment Alpha',
      verdict: 'APPROVE',
      score: 74,
      rationale:
        'Sentiment signals aligned with price momentum on 3 of the last 4 flagged names. Confidence calibration remains acceptable.',
      evidence: ['Hit rate 67% on 12 signals', 'Average signal lead time 1.4 sessions', 'Two low-confidence signals correctly filtered out'],
      evaluatedAt: iso(now - 5 * 3_600_000),
      symbol: null,
    },
  ];

  const traces: AgentTrace[] = [
    { id: 'trc-01', timestamp: iso(now - 2 * MINUTE), agent: 'LangGraph', level: 'INFO', step: 'strategy_evaluation', message: 'Entering strategy evaluation node with 4 active strategies', durationMs: 120, executionId: 'lg-7f3a91' },
    { id: 'trc-02', timestamp: iso(now - 9 * MINUTE), agent: 'Technical Analyst', level: 'INFO', step: 'breakout_scan', message: 'Scanned 21 instruments; 2 candidates passed filters', durationMs: 2380, executionId: 'crew-02' },
    { id: 'trc-03', timestamp: iso(now - 12 * MINUTE), agent: 'Quant Strategist', level: 'DEBUG', step: 'backtest', message: 'Replaying 60 sessions with revised stop parameters', durationMs: 4120, executionId: 'crew-03' },
    { id: 'trc-04', timestamp: iso(now - 22 * MINUTE), agent: 'Risk Officer', level: 'WARN', step: 'exposure_check', message: 'Technology sector allocation 27.4% vs 28.0% limit', durationMs: 340, executionId: 'crew-04' },
    { id: 'trc-05', timestamp: iso(now - 35 * MINUTE), agent: 'Market Researcher', level: 'INFO', step: 'macro_brief', message: 'Published market brief with 6 supporting observations', durationMs: 5210, executionId: 'crew-01' },
    { id: 'trc-06', timestamp: iso(now - 44 * MINUTE), agent: 'Market Researcher', level: 'ERROR', step: 'news_fetch', message: 'Primary news provider timed out after 8000ms; failed over to secondary source', durationMs: 8120, executionId: 'crew-01' },
    { id: 'trc-07', timestamp: iso(now - 52 * MINUTE), agent: 'LangGraph', level: 'INFO', step: 'start_pipeline', message: 'Workflow initialized with 7 nodes', durationMs: 45, executionId: 'lg-7f3a91' },
    { id: 'trc-08', timestamp: iso(now - 70 * MINUTE), agent: 'Sentiment Analyst', level: 'INFO', step: 'transcript_scoring', message: 'Scored 3 earnings transcripts; average confidence 0.74', durationMs: 3620, executionId: 'crew-01' },
  ];

  state.ai = {
    langGraph: state.ai.langGraph,
    crewTasks,
    activities,
    analyses,
    strategyEvaluations,
    traces,
  };
}

seedLogs();
seedTrades();
seedExecutions();
seedHistory();
seedAi();

function tick() {
  const move = (instrument: LiveInstrument, volatility: number) => {
    const delta = (Math.random() - 0.49) * volatility;
    instrument.price = round(Math.max(0.01, instrument.price * (1 + delta)));
    instrument.dayChangePct = round(((instrument.price - instrument.prevClose) / instrument.prevClose) * 100);
  };
  state.holdings.forEach((instrument) => move(instrument, 0.0016));
  state.watchlist.forEach((instrument) => move(instrument, instrument.category === 'index' ? 0.0005 : 0.0014));

  state.aiTick += 1;
  if (state.aiTick % 3 === 0) {
    state.ai.langGraph.currentExecution = state.ai.langGraph.currentExecution
      ? {
          ...state.ai.langGraph.currentExecution,
          startedAt: iso(Date.now() - (2 + (state.aiTick % 5)) * MINUTE),
          progressPct: Math.min(96, state.ai.langGraph.currentExecution.progressPct + 2),
        }
      : null;
  }

  if (state.aiTick % 4 === 0) {
    const template = LOG_TEMPLATES[Math.floor(Math.random() * LOG_TEMPLATES.length)];
    state.logSeq += 1;
    state.logs.unshift({
      id: `log-${state.logSeq}`,
      timestamp: iso(Date.now()),
      level: template.level,
      component: template.component,
      message: template.message,
      instrument: template.instrument ?? null,
      executionId: null,
    });
    if (state.logs.length > 150) state.logs.length = 150;
  }
}

function getHoldingRow(instrument: LiveInstrument): Holding {
  const investedValue = round(instrument.qty * instrument.avgBuy);
  const currentValue = round(instrument.qty * instrument.price);
  const unrealizedPnl = round(currentValue - investedValue);
  return {
    symbol: instrument.symbol,
    name: instrument.name,
    category: instrument.category,
    quantity: instrument.qty,
    avgBuyPrice: round(instrument.avgBuy),
    currentPrice: instrument.price,
    investedValue,
    currentValue,
    unrealizedPnl,
    unrealizedPnlPct: investedValue > 0 ? round((unrealizedPnl / investedValue) * 100) : 0,
    dayChangePct: instrument.dayChangePct,
  };
}

function getSummary(): PortfolioSummary {
  const holdings = state.holdings.map(getHoldingRow);
  const investedCapital = round(holdings.reduce((sum, h) => sum + h.investedValue, 0));
  const holdingsValue = round(holdings.reduce((sum, h) => sum + h.currentValue, 0));
  const cash = round(INITIAL_CAPITAL - investedCapital + REALIZED_PNL);
  const currentValue = round(holdingsValue + cash);
  const totalPnl = round(currentValue - INITIAL_CAPITAL);
  const dailyPnl = round(
    state.holdings.reduce((sum, instrument) => sum + instrument.qty * (instrument.price - instrument.prevClose), 0),
  );
  const previousValue = currentValue - dailyPnl;
  return {
    initialCapital: INITIAL_CAPITAL,
    currentValue,
    cash,
    investedCapital,
    totalPnl,
    totalPnlPct: round((totalPnl / INITIAL_CAPITAL) * 100),
    dailyPnl,
    dailyPnlPct: previousValue > 0 ? round((dailyPnl / previousValue) * 100) : 0,
    overallReturnPct: round((totalPnl / INITIAL_CAPITAL) * 100),
    openPositions: holdings.filter((h) => h.quantity > 0).length,
    completedTrades: state.trades.filter((t) => t.kind === 'TRADE' && t.status === 'EXECUTED' && t.side === 'SELL').length,
    currency: 'USD',
  };
}

function getAnalytics(): AnalyticsOverview {
  const summary = getSummary();
  const holdings = state.holdings.map(getHoldingRow);

  const history = state.history.map((point, index, all) =>
    index === all.length - 1
      ? {
          ...point,
          value: summary.currentValue,
          dailyPnl: summary.dailyPnl,
          cumulativeReturnPct: summary.overallReturnPct,
        }
      : point,
  );

  const allocationBase = holdings.reduce((sum, h) => sum + h.currentValue, 0) + summary.cash;
  const allocation: AllocationSlice[] = [
    ...holdings.map((h) => ({
      symbol: h.symbol,
      name: h.name,
      category: h.category,
      value: h.currentValue,
      percentage: round((h.currentValue / allocationBase) * 100),
    })),
    {
      symbol: 'CASH',
      name: 'Cash Balance',
      category: 'etf' as const,
      value: summary.cash,
      percentage: round((summary.cash / allocationBase) * 100),
    },
  ];

  const instrumentPerformance: InstrumentPerformance[] = holdings.map((h) => ({
    symbol: h.symbol,
    name: h.name,
    category: h.category,
    returnPct: h.unrealizedPnlPct,
    pnl: h.unrealizedPnl,
    currentPrice: h.currentPrice,
    avgBuyPrice: h.avgBuyPrice,
  }));

  const strategyPerformance: StrategyPerformance[] = [
    { name: 'Momentum Rider', trades: 18, winRate: 62, pnl: 1840.5, returnPct: 4.82, status: 'ACTIVE' },
    { name: 'AI Sentiment Alpha', trades: 11, winRate: 67, pnl: 1284.2, returnPct: 3.36, status: 'ACTIVE' },
    { name: 'Breakout Scanner', trades: 9, winRate: 56, pnl: 692.8, returnPct: 1.94, status: 'ACTIVE' },
    { name: 'Mean Reversion', trades: 6, winRate: 48, pnl: -186.4, returnPct: -0.52, status: 'ACTIVE' },
    { name: 'Trend Following', trades: 4, winRate: 50, pnl: 92.1, returnPct: 0.28, status: 'PAUSED' },
  ];

  const tradeDistribution: TradeDistributionItem[] = [
    { label: 'Executed Buys', count: state.trades.filter((t) => t.kind === 'TRADE' && t.status === 'EXECUTED' && t.side === 'BUY').length },
    { label: 'Executed Sells', count: state.trades.filter((t) => t.kind === 'TRADE' && t.status === 'EXECUTED' && t.side === 'SELL').length },
    { label: 'Rejected', count: state.trades.filter((t) => t.status === 'REJECTED').length },
    { label: 'Signals', count: state.trades.filter((t) => t.kind === 'SIGNAL').length },
  ];

  return { history, allocation, instrumentPerformance, strategyPerformance, tradeDistribution };
}

function getWatchlist(): WatchlistResponse {
  const toItem = (instrument: LiveInstrument): WatchlistItem => ({
    symbol: instrument.symbol,
    name: instrument.name,
    category: instrument.category,
    exchange: instrument.exchange,
    price: instrument.price,
    previousClose: instrument.prevClose,
    change: round(instrument.price - instrument.prevClose),
    changePct: instrument.dayChangePct,
    dayHigh: round(instrument.price * 1.012),
    dayLow: round(instrument.price * 0.988),
    volume: instrument.volume,
  });

  const held = state.holdings.map((i) => ({ ...i, category: i.category }));
  const all = [...held, ...state.watchlist];
  const find = (symbol: string) => {
    const seed = all.find((i) => i.symbol === symbol);
    if (!seed) return null;
    return toItem(seed);
  };

  const baskets: StockBasket[] = [
    {
      id: 'basket-ai',
      name: 'AI & Semiconductor Leaders',
      description: 'High-conviction AI infrastructure names with momentum confirmation',
      items: ['NVDA', 'AVGO', 'MSFT', 'AAPL'].map(find).filter((i): i is WatchlistItem => Boolean(i)),
    },
    {
      id: 'basket-defensive',
      name: 'Defensive Core',
      description: 'Low-beta ETFs and blue-chip holdings for drawdown protection',
      items: ['VOO', 'GLD', 'JPM'].map(find).filter((i): i is WatchlistItem => Boolean(i)),
    },
  ];

  return {
    stocks: getItemsByCategory('stock'),
    etfs: getItemsByCategory('etf'),
    indices: getItemsByCategory('index'),
    baskets,
  };
}

function getItemsByCategory(category: WatchlistItem['category']): WatchlistItem[] {
  return [...state.holdings, ...state.watchlist]
    .filter((instrument) => instrument.category === category)
    .map((instrument) => ({
      symbol: instrument.symbol,
      name: instrument.name,
      category: instrument.category,
      exchange: instrument.exchange,
      price: instrument.price,
      previousClose: instrument.prevClose,
      change: round(instrument.price - instrument.prevClose),
      changePct: instrument.dayChangePct,
      dayHigh: round(instrument.price * 1.012),
      dayLow: round(instrument.price * 0.988),
      volume: instrument.volume,
    }));
}

function getTrades(params: Record<string, string | number | boolean | undefined> = {}): TradeRecord[] {
  let trades = state.trades;
  const from = params.from ? Date.parse(`${params.from}T00:00:00`) : null;
  const to = params.to ? Date.parse(`${params.to}T23:59:59`) : null;
  const symbol = params.symbol ? String(params.symbol).toUpperCase() : null;
  const strategy = params.strategy ? String(params.strategy) : null;
  const type = params.type ? String(params.type).toUpperCase() : null;

  trades = trades.filter((trade) => {
    const ts = Date.parse(trade.timestamp);
    if (from && ts < from) return false;
    if (to && ts > to) return false;
    if (symbol && trade.symbol !== symbol) return false;
    if (strategy && trade.strategy !== strategy) return false;
    if (type) {
      if (type === 'BUY' || type === 'SELL') {
        if (trade.side !== type) return false;
      } else if (type === 'SIGNAL') {
        if (trade.kind !== 'SIGNAL') return false;
      } else if (type === 'REJECTED') {
        if (trade.status !== 'REJECTED') return false;
      } else if (type === 'EXECUTED' || type === 'TRADE') {
        if (trade.status !== 'EXECUTED') return false;
      }
    }
    return true;
  });

  const limit = Number(params.limit);
  return Number.isFinite(limit) && limit > 0 ? trades.slice(0, limit) : trades;
}

function handleMockRequest(
  method: string,
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
): unknown {
  if (method !== 'GET') {
    throw new Error(`Mock transport does not support ${method} ${path}`);
  }
  tick();
  const cleanPath = path.split('?')[0];

  switch (cleanPath) {
    case '/health':
      return { status: 'ok', version: 'mock-dev' };
    case '/api/portfolio/summary':
      return clone(getSummary());
    case '/api/portfolio/holdings':
      return clone(state.holdings.map(getHoldingRow));
    case '/api/portfolio/analytics':
      return clone(getAnalytics());
    case '/api/logs': {
      const limit = Number(params.limit) || 10;
      return clone(state.logs.slice(0, limit));
    }
    case '/api/algorithm/status': {
      const now = Date.now();
      const status: AlgorithmStatus = {
        running: true,
        mode: 'paper',
        lastExecutionAt: iso(now - 4 * MINUTE),
        nextExecutionAt: iso(now + 11 * MINUTE),
        lastMarketDataUpdateAt: iso(now - 48_000),
        instrumentsMonitored: 21,
        signalsGenerated: 126 + (state.aiTick % 5),
        tradesExecuted: 41,
        failedExecutions: 2,
        activeStrategies: STRATEGIES,
      };
      return clone(status);
    }
    case '/api/algorithm/executions': {
      const limit = Number(params.limit) || 20;
      const now = Date.now();
      const executions = state.executions.map((execution, index) =>
        index === 0
          ? {
              ...execution,
              startedAt: iso(now - 4 * MINUTE),
              completedAt: iso(now - 4 * MINUTE + execution.durationMs),
            }
          : execution,
      );
      return clone(executions.slice(0, limit));
    }
    case '/api/trades':
      return clone(getTrades(params));
    case '/api/ai/overview':
      return clone({
        ...state.ai,
        langGraph: {
          ...state.ai.langGraph,
          currentExecution: state.ai.langGraph.currentExecution
            ? { ...state.ai.langGraph.currentExecution, startedAt: iso(Date.now() - 3 * MINUTE) }
            : null,
        },
      });
    case '/api/watchlist':
      return clone(getWatchlist());
    default:
      throw new Error(`No mock handler for GET ${path}`);
  }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export { handleMockRequest };
