import { BriefcaseBusiness, Coins, Layers, Percent, RefreshCw, TrendingUp, Wallet } from 'lucide-react';
import { portfolioService } from '@/api/services';
import { useApp } from '@/context/AppContext';
import { usePolling } from '@/hooks/usePolling';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { CardsSkeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { HoldingsTable } from '@/components/portfolio/HoldingsTable';
import { ChartCard } from '@/components/charts/ChartCard';
import { PortfolioValueChart } from '@/components/charts/PortfolioValueChart';
import { AllocationChart } from '@/components/charts/AllocationChart';
import { InstrumentPerformanceChart } from '@/components/charts/InstrumentPerformanceChart';
import { CumulativeReturnChart } from '@/components/charts/CumulativeReturnChart';
import { formatCurrency, formatPct, formatSignedCurrency, formatTime } from '@/utils/format';

export function PortfolioPage() {
  const { settings } = useApp();
  const summaryPoll = usePolling(() => portfolioService.summary(), []);
  const holdingsPoll = usePolling(() => portfolioService.holdings(), []);
  const analyticsPoll = usePolling(() => portfolioService.analytics(), []);

  const summary = summaryPoll.data;
  const analytics = analyticsPoll.data;

  const refreshAll = () => {
    summaryPoll.refresh();
    holdingsPoll.refresh();
    analyticsPoll.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Portfolio"
        title="Portfolio Holdings"
        description="Capital allocation, open positions, and instrument-level performance."
        actions={
          <>
            {summaryPoll.lastUpdated && (
              <span className="text-[11px] text-slate-500">Synced {formatTime(summaryPoll.lastUpdated)}</span>
            )}
            <button type="button" onClick={refreshAll} className="btn-ghost">
              <RefreshCw size={13} className={summaryPoll.refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </>
        }
      />

      {summaryPoll.loading && !summary ? (
        <CardsSkeleton count={4} />
      ) : summaryPoll.error && !summary ? (
        <ErrorState error={summaryPoll.error} onRetry={summaryPoll.refresh} title="Failed to load portfolio summary" />
      ) : summary ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Portfolio Value"
            value={formatCurrency(summary.currentValue)}
            icon={Wallet}
            tone={summary.totalPnl >= 0 ? 'up' : 'down'}
            delta={summary.overallReturnPct}
            deltaLabel="overall return"
          />
          <StatCard
            label="Total Profit / Loss"
            value={formatSignedCurrency(summary.totalPnl)}
            icon={TrendingUp}
            tone={summary.totalPnl >= 0 ? 'up' : 'down'}
            delta={summary.totalPnlPct}
            deltaLabel="on initial capital"
          />
          <StatCard label="Available Cash" value={formatCurrency(summary.cash)} icon={Coins} hint="Unallocated balance" />
          <StatCard label="Invested Capital" value={formatCurrency(summary.investedCapital)} icon={BriefcaseBusiness} hint={`${summary.openPositions} open positions`} />
          <StatCard label="Initial Capital" value={formatCurrency(summary.initialCapital, { decimals: 0 })} icon={Layers} hint="Virtual starting balance" />
          <StatCard
            label="Daily Profit / Loss"
            value={formatSignedCurrency(summary.dailyPnl)}
            icon={TrendingUp}
            tone={summary.dailyPnl >= 0 ? 'up' : 'down'}
            delta={summary.dailyPnlPct}
            deltaLabel="today"
          />
          <StatCard
            label="Overall Returns"
            value={formatPct(summary.overallReturnPct)}
            icon={Percent}
            tone={summary.overallReturnPct >= 0 ? 'up' : 'down'}
          />
          <StatCard label="Completed Trades" value={String(summary.completedTrades)} icon={Layers} hint="Closed paper trades" />
        </div>
      ) : null}

      <Card
        title="Holdings Breakdown"
        subtitle="Detailed position-level valuation and unrealized performance"
        noPadding
      >
        {holdingsPoll.loading && !holdingsPoll.data ? (
          <TableSkeleton rows={7} cols={7} />
        ) : holdingsPoll.error && !holdingsPoll.data ? (
          <div className="p-4">
            <ErrorState error={holdingsPoll.error} onRetry={holdingsPoll.refresh} compact />
          </div>
        ) : (
          <>
            {holdingsPoll.error && (
              <div className="p-3">
                <ErrorState error={holdingsPoll.error} onRetry={holdingsPoll.refresh} compact />
              </div>
            )}
            <HoldingsTable holdings={holdingsPoll.data ?? []} compact={settings.compactTables} />
          </>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Portfolio Value Over Time"
          subtitle="Equity curve since inception"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-72"
          className="lg:col-span-2"
        >
          <PortfolioValueChart data={analytics?.history ?? []} />
        </ChartCard>
        <ChartCard
          title="Portfolio Allocation"
          subtitle="By current market value"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-72"
        >
          <AllocationChart data={analytics?.allocation ?? []} />
        </ChartCard>
        <ChartCard
          title="Instrument Performance"
          subtitle="Unrealized return by holding (%)"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-72"
          className="lg:col-span-2"
        >
          <InstrumentPerformanceChart data={analytics?.instrumentPerformance ?? []} />
        </ChartCard>
        <ChartCard
          title="Cumulative Returns"
          subtitle="Return since inception, %"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-72"
        >
          <CumulativeReturnChart data={analytics?.history ?? []} />
        </ChartCard>
      </div>
    </div>
  );
}
