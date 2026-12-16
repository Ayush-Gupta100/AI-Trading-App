import {
  Activity,
  CalendarClock,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Play,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { algorithmService, portfolioService } from '@/api/services';
import { usePolling } from '@/hooks/usePolling';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { MiniStat } from '@/components/ui/MiniStat';
import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { ChartCard } from '@/components/charts/ChartCard';
import { StrategyPerformanceChart } from '@/components/charts/StrategyPerformanceChart';
import { TradeDistributionChart } from '@/components/charts/TradeDistributionChart';
import { ExecutionTable } from '@/components/algorithm/ExecutionTable';
import {
  formatDuration,
  formatPct,
  formatRelativeTime,
  formatShortDateTime,
  formatSignedCurrency,
  formatTime,
  pnlClass,
} from '@/utils/format';

export function AlgorithmPage() {
  const statusPoll = usePolling(() => algorithmService.status(), []);
  const executionsPoll = usePolling(() => algorithmService.executions(20), []);
  const analyticsPoll = usePolling(() => portfolioService.analytics(), []);

  const status = statusPoll.data;
  const analytics = analyticsPoll.data;

  const refreshAll = () => {
    statusPoll.refresh();
    executionsPoll.refresh();
    analyticsPoll.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Algorithm"
        title="Algorithm Monitoring"
        description="Scheduler state, execution reliability, and strategy-level performance."
        actions={
          <>
            {statusPoll.lastUpdated && (
              <span className="text-[11px] text-slate-500">Synced {formatTime(statusPoll.lastUpdated)}</span>
            )}
            <button type="button" onClick={refreshAll} className="btn-ghost">
              <RefreshCw size={13} className={statusPoll.refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </>
        }
      />

      {statusPoll.loading && !status ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-[74px]" />
          ))}
        </div>
      ) : statusPoll.error && !status ? (
        <ErrorState error={statusPoll.error} onRetry={statusPoll.refresh} title="Failed to load algorithm status" />
      ) : status ? (
        <>
          {statusPoll.error && <ErrorState error={statusPoll.error} onRetry={statusPoll.refresh} compact />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MiniStat
              label="Running Status"
              value={status.running ? 'Running' : 'Stopped'}
              hint={status.mode ? `Mode: ${status.mode}` : undefined}
              icon={Play}
              valueClass={status.running ? 'text-up' : 'text-down'}
            />
            <MiniStat
              label="Last Execution"
              value={formatShortDateTime(status.lastExecutionAt)}
              hint={formatRelativeTime(status.lastExecutionAt)}
              icon={Clock}
            />
            <MiniStat
              label="Next Scheduled Execution"
              value={formatShortDateTime(status.nextExecutionAt)}
              hint={formatRelativeTime(status.nextExecutionAt)}
              icon={CalendarClock}
            />
            <MiniStat
              label="Last Market-Data Update"
              value={formatRelativeTime(status.lastMarketDataUpdateAt)}
              hint={formatShortDateTime(status.lastMarketDataUpdateAt)}
              icon={Activity}
            />
            <MiniStat label="Instruments Monitored" value={String(status.instrumentsMonitored)} icon={Layers} />
            <MiniStat label="Signals Generated" value={String(status.signalsGenerated)} icon={TrendingUp} />
            <MiniStat label="Trades Executed" value={String(status.tradesExecuted)} icon={CheckCircle2} valueClass="text-up" />
            <MiniStat
              label="Failed Executions"
              value={String(status.failedExecutions)}
              icon={ShieldAlert}
              valueClass={status.failedExecutions > 0 ? 'text-down' : 'text-slate-100'}
              hint={status.failedExecutions > 0 ? 'Review execution log below' : 'No failures recorded'}
            />
          </div>

          <Card
            title="Active Trading Strategies"
            subtitle="Strategies currently registered with the execution engine"
            actions={<Badge variant={status.running ? 'up' : 'down'} dot>{status.running ? 'Engine Active' : 'Engine Idle'}</Badge>}
          >
            {status.activeStrategies?.length ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {status.activeStrategies.map((strategy) => (
                  <div key={strategy.name} className="rounded-lg border border-terminal-700/60 bg-terminal-900/40 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md border border-terminal-700 bg-terminal-850 p-1.5 text-accent">
                          <Cpu size={14} />
                        </span>
                        <p className="text-sm font-medium text-slate-100">{strategy.name}</p>
                      </div>
                      <Badge variant={strategy.status === 'ACTIVE' ? 'up' : strategy.status === 'PAUSED' ? 'warn' : 'neutral'}>
                        {strategy.status}
                      </Badge>
                    </div>
                    {strategy.description && <p className="mt-2 text-xs leading-relaxed text-slate-500">{strategy.description}</p>}
                    {strategy.timeframes?.length ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {strategy.timeframes.map((timeframe) => (
                          <span key={timeframe} className="mono rounded bg-terminal-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                            {timeframe}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No active strategies" description="Registered trading strategies will be listed here." />
            )}
          </Card>
        </>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard
          title="Strategy-Wise Performance"
          subtitle="Net P&L by strategy"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-72"
        >
          <StrategyPerformanceChart data={analytics?.strategyPerformance ?? []} />
        </ChartCard>
        <ChartCard
          title="Trade Distribution"
          subtitle="Paper trade outcomes by type"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-72"
        >
          <TradeDistributionChart data={analytics?.tradeDistribution ?? []} />
        </ChartCard>
      </div>

      {analytics?.strategyPerformance?.length ? (
        <Card title="Strategy Scorecard" subtitle="Win rate and contribution by strategy" noPadding>
          <div className="table-shell">
            <table className="data-table min-w-[640px]">
              <thead>
                <tr>
                  <th>Strategy</th>
                  <th>Status</th>
                  <th className="text-right">Trades</th>
                  <th className="text-right">Win Rate</th>
                  <th className="text-right">Net P&amp;L</th>
                  <th className="text-right">Return</th>
                </tr>
              </thead>
              <tbody>
                {analytics.strategyPerformance.map((strategy) => (
                  <tr key={strategy.name}>
                    <td className="text-sm font-medium text-slate-100">{strategy.name}</td>
                    <td>
                      <Badge variant={strategy.status === 'ACTIVE' ? 'up' : strategy.status === 'PAUSED' ? 'warn' : 'neutral'}>
                        {strategy.status}
                      </Badge>
                    </td>
                    <td className="mono text-right text-slate-300">{strategy.trades}</td>
                    <td className="mono text-right text-slate-300">{formatPct(strategy.winRate, 0, false)}</td>
                    <td className={`mono text-right font-medium ${pnlClass(strategy.pnl)}`}>{formatSignedCurrency(strategy.pnl)}</td>
                    <td className={`mono text-right font-medium ${pnlClass(strategy.returnPct)}`}>{formatPct(strategy.returnPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <Card
        title="Execution History"
        subtitle={`Last ${executionsPoll.data?.length ?? 20} algorithm executions`}
        noPadding
        actions={
          executionsPoll.data?.length ? (
            <span className="mono text-[11px] text-slate-500">
              Avg duration {formatDuration(executionsPoll.data.reduce((sum, e) => sum + e.durationMs, 0) / executionsPoll.data.length)}
            </span>
          ) : null
        }
      >
        {executionsPoll.loading && !executionsPoll.data ? (
          <TableSkeleton rows={8} cols={8} />
        ) : executionsPoll.error && !executionsPoll.data ? (
          <div className="p-4">
            <ErrorState error={executionsPoll.error} onRetry={executionsPoll.refresh} compact />
          </div>
        ) : (
          <>
            {executionsPoll.error && (
              <div className="p-3">
                <ErrorState error={executionsPoll.error} onRetry={executionsPoll.refresh} compact />
              </div>
            )}
            <ExecutionTable executions={executionsPoll.data ?? []} />
          </>
        )}
      </Card>
    </div>
  );
}
