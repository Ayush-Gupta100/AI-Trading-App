import { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileText, Filter, RefreshCw, TrendingUp, XCircle } from 'lucide-react';
import { tradesService } from '@/api/services';
import { usePolling } from '@/hooks/usePolling';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { TradesTable } from '@/components/trades/TradesTable';
import { formatSignedCurrency, formatTime } from '@/utils/format';

const TRADE_TYPES = [
  { value: 'ALL', label: 'All types' },
  { value: 'BUY', label: 'BUY signals & trades' },
  { value: 'SELL', label: 'SELL signals & trades' },
  { value: 'EXECUTED', label: 'Executed trades' },
  { value: 'REJECTED', label: 'Rejected trades' },
  { value: 'SIGNAL', label: 'Signals only' },
];

type FilterState = {
  from: string;
  to: string;
  symbol: string;
  strategy: string;
  tradeType: string;
};

const EMPTY_FILTERS: FilterState = { from: '', to: '', symbol: 'ALL', strategy: 'ALL', tradeType: 'ALL' };

export function TradingHistoryPage() {
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);

  const tradesPoll = usePolling(
    () =>
      tradesService.list({
        from: filters.from || undefined,
        to: filters.to || undefined,
        symbol: filters.symbol,
        strategy: filters.strategy,
        tradeType: filters.tradeType,
        limit: 500,
      }),
    [filters.from, filters.to, filters.symbol, filters.strategy, filters.tradeType],
  );

  const allTradesPoll = usePolling(() => tradesService.list({ limit: 500 }), [], { autoRefresh: true });

  const symbolOptions = useMemo(() => {
    const set = new Set<string>();
    (allTradesPoll.data ?? []).forEach((trade) => set.add(trade.symbol));
    return Array.from(set).sort();
  }, [allTradesPoll.data]);

  const strategyOptions = useMemo(() => {
    const set = new Set<string>();
    (allTradesPoll.data ?? []).forEach((trade) => set.add(trade.strategy));
    return Array.from(set).sort();
  }, [allTradesPoll.data]);

  const stats = useMemo(() => {
    const trades = tradesPoll.data ?? [];
    const executed = trades.filter((t) => t.kind === 'TRADE' && t.status === 'EXECUTED');
    const rejected = trades.filter((t) => t.status === 'REJECTED');
    const signals = trades.filter((t) => t.kind === 'SIGNAL');
    const realized = executed.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
    const wins = executed.filter((t) => (t.pnl ?? 0) > 0).length;
    const losses = executed.filter((t) => (t.pnl ?? 0) < 0).length;
    return { total: trades.length, executed: executed.length, rejected: rejected.length, signals: signals.length, realized, wins, losses };
  }, [tradesPoll.data]);

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const hasActiveFilters =
    filters.from || filters.to || filters.symbol !== 'ALL' || filters.strategy !== 'ALL' || filters.tradeType !== 'ALL';

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Trading Activity"
        title="Trading History"
        description="BUY/SELL signals, executed paper trades, and rejected orders with full audit context."
        actions={
          <>
            {tradesPoll.lastUpdated && (
              <span className="text-[11px] text-slate-500">Synced {formatTime(tradesPoll.lastUpdated)}</span>
            )}
            <button type="button" onClick={tradesPoll.refresh} className="btn-ghost">
              <RefreshCw size={13} className={tradesPoll.refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <SummaryTile label="Records" value={String(stats.total)} icon={FileText} hint={`${stats.signals} signals`} />
        <SummaryTile label="Executed Trades" value={String(stats.executed)} icon={CheckCircle2} tone="up" hint={`${stats.wins}W / ${stats.losses}L`} />
        <SummaryTile label="Rejected Trades" value={String(stats.rejected)} icon={XCircle} tone="down" />
        <SummaryTile
          label="Realized P&L"
          value={formatSignedCurrency(stats.realized)}
          icon={TrendingUp}
          tone={stats.realized >= 0 ? 'up' : 'down'}
          hint="Closed paper trades"
        />
      </div>

      <Card
        title="Trade Filters"
        subtitle="Filters are applied against backend query parameters"
        actions={
          hasActiveFilters ? (
            <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="btn-ghost">
              <XCircle size={13} /> Clear
            </button>
          ) : null
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="filter-from" className="field-label">
              From date
            </label>
            <input
              id="filter-from"
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => updateFilter('from', event.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="filter-to" className="field-label">
              To date
            </label>
            <input
              id="filter-to"
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => updateFilter('to', event.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="filter-symbol" className="field-label">
              Symbol
            </label>
            <select
              id="filter-symbol"
              value={filters.symbol}
              onChange={(event) => updateFilter('symbol', event.target.value)}
              className="field-input"
            >
              <option value="ALL">All symbols</option>
              {symbolOptions.map((symbol) => (
                <option key={symbol} value={symbol}>
                  {symbol}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-strategy" className="field-label">
              Strategy
            </label>
            <select
              id="filter-strategy"
              value={filters.strategy}
              onChange={(event) => updateFilter('strategy', event.target.value)}
              className="field-input"
            >
              <option value="ALL">All strategies</option>
              {strategyOptions.map((strategy) => (
                <option key={strategy} value={strategy}>
                  {strategy}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-type" className="field-label">
              Trade type
            </label>
            <select
              id="filter-type"
              value={filters.tradeType}
              onChange={(event) => updateFilter('tradeType', event.target.value)}
              className="field-input"
            >
              {TRADE_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {hasActiveFilters && (
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Filter size={12} /> Filters active — showing {tradesPoll.data?.length ?? 0} matching record(s).
          </p>
        )}
      </Card>

      <Card
        title="Signals & Paper Trades"
        subtitle={`${tradesPoll.data?.length ?? 0} record(s)`}
        noPadding
      >
        {tradesPoll.loading && !tradesPoll.data ? (
          <TableSkeleton rows={8} cols={8} />
        ) : tradesPoll.error && !tradesPoll.data ? (
          <div className="p-4">
            <ErrorState error={tradesPoll.error} onRetry={tradesPoll.refresh} compact />
          </div>
        ) : (
          <>
            {tradesPoll.error && (
              <div className="p-3">
                <ErrorState error={tradesPoll.error} onRetry={tradesPoll.refresh} compact />
              </div>
            )}
            <div className="max-h-[680px] overflow-y-auto">
              <TradesTable trades={tradesPoll.data ?? []} />
            </div>
          </>
        )}
      </Card>

      <p className="flex items-center gap-1.5 text-[11px] text-slate-600">
        <Download size={12} /> All figures reflect simulated paper-trading capital only.
      </p>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  icon: Icon,
  hint,
  tone,
}: {
  label: string;
  value: string;
  icon: typeof FileText;
  hint?: string;
  tone?: 'up' | 'down';
}) {
  return (
    <div className="stat-card !p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="label-caps">{label}</p>
        <Icon size={14} className={tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-slate-500'} />
      </div>
      <p className={`mono mt-1.5 text-lg font-semibold ${tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-slate-100'}`}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}
