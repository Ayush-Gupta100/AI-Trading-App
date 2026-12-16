import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Eye,
  Landmark,
  Layers,
  RefreshCw,
  Search,
} from 'lucide-react';
import { watchlistService } from '@/api/services';
import { usePolling } from '@/hooks/usePolling';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { cn } from '@/utils/cn';
import { formatCompactNumber, formatCurrency, formatNumber, formatPct, formatTime } from '@/utils/format';
import type { InstrumentCategory, StockBasket, WatchlistItem } from '@/types';

type TabKey = 'stocks' | 'etfs' | 'indices' | 'baskets';

const categoryVariant: Record<InstrumentCategory, BadgeVariant> = {
  stock: 'info',
  etf: 'violet',
  index: 'warn',
};

export function WatchlistPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('stocks');
  const [query, setQuery] = useState('');

  const watchlistPoll = usePolling(() => watchlistService.overview(), []);
  const data = watchlistPoll.data;

  const filtered = useMemo(() => {
    const empty = {
      stocks: [] as WatchlistItem[],
      etfs: [] as WatchlistItem[],
      indices: [] as WatchlistItem[],
      baskets: [] as StockBasket[],
    };
    if (!data) return empty;
    const term = query.trim().toLowerCase();
    const matches = (item: WatchlistItem) =>
      !term || item.symbol.toLowerCase().includes(term) || item.name.toLowerCase().includes(term);
    return {
      stocks: data.stocks.filter(matches),
      etfs: data.etfs.filter(matches),
      indices: data.indices.filter(matches),
      baskets: data.baskets
        .map((basket) => ({ ...basket, items: basket.items.filter(matches) }))
        .filter(
          (basket) =>
            !term || basket.name.toLowerCase().includes(term) || basket.description?.toLowerCase().includes(term) || basket.items.length > 0,
        ),
    };
  }, [data, query]);

  const breadth = useMemo(() => {
    if (!data) return { advancing: 0, declining: 0, total: 0 };
    const all = [...data.stocks, ...data.etfs, ...data.indices];
    return {
      total: all.length,
      advancing: all.filter((item) => item.changePct > 0).length,
      declining: all.filter((item) => item.changePct < 0).length,
    };
  }, [data]);

  const tabs: { key: TabKey; label: string; icon: typeof Eye; count: number }[] = data
    ? [
        { key: 'stocks', label: 'Stocks', icon: BarChart3, count: data.stocks.length },
        { key: 'etfs', label: 'ETFs', icon: Layers, count: data.etfs.length },
        { key: 'indices', label: 'Indices', icon: Landmark, count: data.indices.length },
        { key: 'baskets', label: 'Custom Baskets', icon: Briefcase, count: data.baskets.length },
      ]
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Market Watch"
        title="Watchlist"
        description="Latest available prices and session changes across stocks, ETFs, indices, and custom baskets."
        actions={
          <>
            {watchlistPoll.lastUpdated && (
              <span className="text-[11px] text-slate-500">Synced {formatTime(watchlistPoll.lastUpdated)}</span>
            )}
            <button type="button" onClick={watchlistPoll.refresh} className="btn-ghost">
              <RefreshCw size={13} className={watchlistPoll.refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </>
        }
      />

      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="stat-card !p-3.5">
            <p className="label-caps">Instruments Tracked</p>
            <p className="mono mt-1.5 text-lg font-semibold text-slate-100">{breadth.total}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Across all watchlists</p>
          </div>
          <div className="stat-card !p-3.5">
            <p className="label-caps">Advancing</p>
            <p className="mono mt-1.5 flex items-center gap-1 text-lg font-semibold text-up">
              <ArrowUpRight size={16} /> {breadth.advancing}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Positive session change</p>
          </div>
          <div className="stat-card !p-3.5">
            <p className="label-caps">Declining</p>
            <p className="mono mt-1.5 flex items-center gap-1 text-lg font-semibold text-down">
              <ArrowDownRight size={16} /> {breadth.declining}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Negative session change</p>
          </div>
          <div className="stat-card !p-3.5">
            <p className="label-caps">Custom Baskets</p>
            <p className="mono mt-1.5 text-lg font-semibold text-accent">{data.baskets.length}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Curated symbol groups</p>
          </div>
        </div>
      )}

      <Card>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-terminal-700/70 bg-terminal-900/70 p-1">
            {(tabs.length ? tabs : [{ key: 'stocks' as TabKey, label: 'Stocks', icon: BarChart3, count: 0 }]).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                    activeTab === tab.key
                      ? 'bg-accent/15 text-accent shadow-sm'
                      : 'text-slate-400 hover:bg-terminal-800 hover:text-slate-200',
                  )}
                >
                  <Icon size={13} />
                  {tab.label}
                  <span className="mono rounded bg-terminal-800/80 px-1 text-[10px] text-slate-500">{tab.count}</span>
                </button>
              );
            })}
          </div>
          <div className="relative w-full lg:w-64">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search symbol or name"
              className="field-input !pl-8"
              aria-label="Search watchlist"
            />
          </div>
        </div>
      </Card>

      {watchlistPoll.loading && !data ? (
        <Card noPadding>
          <TableSkeleton rows={7} cols={6} />
        </Card>
      ) : watchlistPoll.error && !data ? (
        <ErrorState error={watchlistPoll.error} onRetry={watchlistPoll.refresh} title="Failed to load watchlist" />
      ) : data ? (
        <>
          {watchlistPoll.error && <ErrorState error={watchlistPoll.error} onRetry={watchlistPoll.refresh} compact />}
          {activeTab === 'baskets' ? (
            filtered.baskets.length ? (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {filtered.baskets.map((basket) => (
                  <BasketCard key={basket.id} basket={basket} />
                ))}
              </div>
            ) : (
              <Card>
                <EmptyState title="No custom baskets" description="Custom stock baskets returned by the backend will appear here." icon={<Briefcase size={20} />} />
              </Card>
            )
          ) : (
            <Card noPadding>
              <WatchlistTable
                items={activeTab === 'stocks' ? filtered.stocks : activeTab === 'etfs' ? filtered.etfs : filtered.indices}
                emptyLabel={`No ${activeTab} match your search.`}
              />
            </Card>
          )}
        </>
      ) : null}
    </div>
  );
}

function BasketCard({ basket }: { basket: StockBasket }) {
  return (
    <section className="panel overflow-hidden">
      <header className="flex items-start justify-between gap-3 border-b border-terminal-700/60 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <span className="rounded-md border border-accent/25 bg-accent/10 p-1.5 text-accent">
              <Briefcase size={13} />
            </span>
            {basket.name}
          </h2>
          {basket.description && <p className="mt-1 text-xs text-slate-500">{basket.description}</p>}
        </div>
        <Badge variant="accent">{basket.items.length} symbols</Badge>
      </header>
      <WatchlistTable items={basket.items} compact emptyLabel="No symbols in this basket." />
    </section>
  );
}

function WatchlistTable({
  items,
  compact,
  emptyLabel,
}: {
  items: WatchlistItem[];
  compact?: boolean;
  emptyLabel: string;
}) {
  if (!items.length) {
    return <EmptyState title="Nothing here yet" description={emptyLabel} icon={<Eye size={20} />} />;
  }
  return (
    <div className="table-shell">
      <table className={cn('data-table min-w-[760px]', compact && 'compact')}>
        <thead>
          <tr>
            <th>Instrument</th>
            {!compact && <th>Category</th>}
            <th className="text-right">Last Price</th>
            <th className="text-right">Change</th>
            <th className="text-right">Change %</th>
            <th className="text-right">Day Range</th>
            <th className="text-right">Volume</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const up = item.changePct >= 0;
            return (
              <tr key={`${item.symbol}-${item.category}`}>
                <td>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-lg border border-terminal-700 bg-terminal-900 font-mono text-[10px] font-bold text-accent">
                      {item.symbol.replace('^', '').slice(0, 4)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-100">{item.name}</p>
                      <p className="mono text-[11px] text-slate-500">
                        {item.symbol}
                        {item.exchange ? ` · ${item.exchange}` : ''}
                      </p>
                    </div>
                  </div>
                </td>
                {!compact && (
                  <td>
                    <Badge variant={categoryVariant[item.category]}>{item.category}</Badge>
                  </td>
                )}
                <td className="mono text-right font-medium text-slate-100">{formatCurrency(item.price)}</td>
                <td className={cn('mono text-right font-medium', up ? 'text-up' : 'text-down')}>
                  {item.change >= 0 ? '+' : '−'}
                  {formatNumber(Math.abs(item.change))}
                </td>
                <td className="text-right">
                  <span
                    className={cn(
                      'mono inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-xs font-semibold',
                      up ? 'bg-up/10 text-up' : 'bg-down/10 text-down',
                    )}
                  >
                    {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                    {formatPct(item.changePct)}
                  </span>
                </td>
                <td className="mono text-right text-xs text-slate-400">
                  {item.dayLow != null && item.dayHigh != null
                    ? `${formatNumber(item.dayLow)} – ${formatNumber(item.dayHigh)}`
                    : '—'}
                </td>
                <td className="mono text-right text-xs text-slate-400">
                  {item.volume != null ? formatCompactNumber(item.volume) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
