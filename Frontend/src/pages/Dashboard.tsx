import {
  Activity,
  ArrowRight,
  Bot,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  Layers,
  Percent,
  Play,
  RefreshCw,
  ScrollText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { algorithmService, aiService, logsService, portfolioService, tradesService } from '@/api/services';
import { useApp } from '@/context/AppContext';
import { usePolling } from '@/hooks/usePolling';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { MiniStat } from '@/components/ui/MiniStat';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { CardsSkeleton, Skeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { ChartCard } from '@/components/charts/ChartCard';
import { PortfolioValueChart } from '@/components/charts/PortfolioValueChart';
import { AllocationChart } from '@/components/charts/AllocationChart';
import { DailyPnlChart } from '@/components/charts/DailyPnlChart';
import { CumulativeReturnChart } from '@/components/charts/CumulativeReturnChart';
import { HoldingsTable } from '@/components/portfolio/HoldingsTable';
import { LogList } from '@/components/logs/LogList';
import { ExecutionTable } from '@/components/algorithm/ExecutionTable';
import { TradesTable } from '@/components/trades/TradesTable';
import {
  formatCurrency,
  formatPct,
  formatRelativeTime,
  formatShortDateTime,
  formatSignedCurrency,
  formatTime,
} from '@/utils/format';
import type { WorkflowStatus } from '@/types';

const workflowVariant: Record<WorkflowStatus, BadgeVariant> = {
  RUNNING: 'accent',
  IDLE: 'neutral',
  COMPLETED: 'up',
  ERROR: 'down',
  DEGRADED: 'warn',
};

export function DashboardPage() {
  const { triggerRefresh, settings } = useApp();

  const summaryPoll = usePolling(() => portfolioService.summary(), []);
  const holdingsPoll = usePolling(() => portfolioService.holdings(), []);
  const analyticsPoll = usePolling(() => portfolioService.analytics(), []);
  const logsPoll = usePolling(() => logsService.latest(10), [], { autoRefresh: settings.logAutoRefresh });
  const algoPoll = usePolling(() => algorithmService.status(), []);
  const executionsPoll = usePolling(() => algorithmService.executions(20), []);
  const aiPoll = usePolling(() => aiService.overview(), []);
  const tradesPoll = usePolling(() => tradesService.list({ limit: 6 }), []);

  const summary = summaryPoll.data;
  const algo = algoPoll.data;
  const analytics = analyticsPoll.data;
  const ai = aiPoll.data;
  const latestAnalysis = ai?.analyses?.[0];

  const refreshAll = () => {
    triggerRefresh();
    summaryPoll.refresh();
    holdingsPoll.refresh();
    analyticsPoll.refresh();
    logsPoll.refresh();
    algoPoll.refresh();
    executionsPoll.refresh();
    aiPoll.refresh();
    tradesPoll.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Overview"
        title="Trading Dashboard"
        description="Live snapshot of paper-trading performance, algorithm health, and AI agent activity."
        actions={
          <>
            {summaryPoll.lastUpdated && (
              <span className="text-[11px] text-slate-500">
                Synced {formatTime(summaryPoll.lastUpdated)}
              </span>
            )}
            <button type="button" onClick={refreshAll} className="btn-ghost">
              <RefreshCw size={13} className={summaryPoll.refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </>
        }
      />

      <section aria-label="Portfolio overview" className="space-y-3">
        {summaryPoll.loading && !summary ? (
          <CardsSkeleton count={9} />
        ) : summaryPoll.error && !summary ? (
          <ErrorState error={summaryPoll.error} onRetry={summaryPoll.refresh} title="Failed to load portfolio summary" />
        ) : summary ? (
          <>
            {summaryPoll.error && <ErrorState error={summaryPoll.error} onRetry={summaryPoll.refresh} compact />}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Initial Capital" value={formatCurrency(summary.initialCapital, { decimals: 0 })} icon={Coins} hint="Virtual starting balance" />
              <StatCard
                label="Portfolio Value"
                value={formatCurrency(summary.currentValue)}
                icon={Wallet}
                tone={summary.totalPnl >= 0 ? 'up' : 'down'}
                delta={summary.overallReturnPct}
                deltaLabel="since inception"
              />
              <StatCard label="Available Cash" value={formatCurrency(summary.cash)} icon={BriefcaseBusiness} hint="Ready for deployment" />
              <StatCard label="Invested Capital" value={formatCurrency(summary.investedCapital)} icon={Layers} hint="At cost basis" />
              <StatCard
                label="Total Profit / Loss"
                value={formatSignedCurrency(summary.totalPnl)}
                icon={TrendingUp}
                tone={summary.totalPnl >= 0 ? 'up' : 'down'}
                delta={summary.totalPnlPct}
                deltaLabel="on initial capital"
              />
              <StatCard
                label="Daily Profit / Loss"
                value={formatSignedCurrency(summary.dailyPnl)}
                icon={Activity}
                tone={summary.dailyPnl >= 0 ? 'up' : 'down'}
                delta={summary.dailyPnlPct}
                deltaLabel="today"
              />
              <StatCard
                label="Overall Returns"
                value={formatPct(summary.overallReturnPct)}
                icon={Percent}
                tone={summary.overallReturnPct >= 0 ? 'up' : 'down'}
                hint={`${formatCurrency(summary.initialCapital, { decimals: 0 })} → ${formatCurrency(summary.currentValue, { compact: true })}`}
              />
              <div className="stat-card flex min-w-0 flex-col justify-between gap-1 !p-4 sm:!p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="label-caps truncate">Open Positions</p>
                  <Layers size={15} className="shrink-0 text-slate-400" />
                </div>
                <p className="mono text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">{summary.openPositions}</p>
                <div className="flex items-center justify-between gap-2 border-t border-terminal-700/60 pt-2">
                  <p className="label-caps truncate">Completed Trades</p>
                  <span className="mono inline-flex items-center gap-1 text-sm font-semibold text-slate-200">
                    <CheckCircle2 size={13} className="text-up" />
                    {summary.completedTrades}
                  </span>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </section>

      <section aria-label="Performance charts" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Portfolio Value Over Time"
          subtitle="Mark-to-market equity curve"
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
          subtitle="Cash + holdings by market value"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-72"
        >
          <AllocationChart data={analytics?.allocation ?? []} />
        </ChartCard>
        <ChartCard
          title="Daily P&L"
          subtitle="Last 30 sessions"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-60"
          className="lg:col-span-1"
        >
          <DailyPnlChart data={analytics?.history ?? []} />
        </ChartCard>
        <ChartCard
          title="Cumulative Returns"
          subtitle="Return since inception, %"
          loading={analyticsPoll.loading && !analytics}
          error={analyticsPoll.error && !analytics ? analyticsPoll.error : null}
          onRetry={analyticsPoll.refresh}
          height="h-60"
          className="lg:col-span-2"
        >
          <CumulativeReturnChart data={analytics?.history ?? []} />
        </ChartCard>
      </section>

      <Card
        title="Portfolio Holdings"
        subtitle="Open positions with mark-to-market valuation"
        noPadding
        actions={
          <Link to="/portfolio" className="btn-ghost">
            Open portfolio <ArrowRight size={13} />
          </Link>
        }
      >
        {holdingsPoll.loading && !holdingsPoll.data ? (
          <TableSkeleton rows={5} cols={7} />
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

      <section aria-label="Algorithm monitoring" className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card
            title="Algorithm Monitoring"
            subtitle="Scheduler, signal engine, and execution health"
            actions={
              <Link to="/algorithm" className="btn-ghost">
                Details <ArrowRight size={13} />
              </Link>
            }
          >
            {algoPoll.loading && !algo ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-8 w-28" />
                  <Skeleton className="h-4 w-40" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, index) => (
                    <Skeleton key={index} className="h-16" />
                  ))}
                </div>
              </div>
            ) : algoPoll.error && !algo ? (
              <ErrorState error={algoPoll.error} onRetry={algoPoll.refresh} compact />
            ) : algo ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge variant={algo.running ? 'up' : 'down'} dot>
                    {algo.running ? 'Algorithm Running' : 'Algorithm Stopped'}
                  </Badge>
                  {algo.mode && (
                    <span className="text-xs text-slate-500">
                      Mode: <span className="font-medium capitalize text-slate-300">{algo.mode}</span>
                    </span>
                  )}
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <MiniStat label="Running Status" value={algo.running ? 'Running' : 'Stopped'} icon={Play} valueClass={algo.running ? 'text-up' : 'text-down'} />
                  <MiniStat label="Last Execution" value={formatShortDateTime(algo.lastExecutionAt)} hint={formatRelativeTime(algo.lastExecutionAt)} icon={Clock} />
                  <MiniStat label="Next Scheduled" value={formatShortDateTime(algo.nextExecutionAt)} hint={formatRelativeTime(algo.nextExecutionAt)} icon={CalendarClock} />
                  <MiniStat label="Market Data Update" value={formatRelativeTime(algo.lastMarketDataUpdateAt)} hint={formatShortDateTime(algo.lastMarketDataUpdateAt)} icon={Activity} />
                  <MiniStat label="Instruments Monitored" value={String(algo.instrumentsMonitored)} icon={Layers} />
                  <MiniStat label="Signals Generated" value={String(algo.signalsGenerated)} icon={TrendingUp} />
                  <MiniStat label="Trades Executed" value={String(algo.tradesExecuted)} icon={CheckCircle2} valueClass="text-up" />
                  <MiniStat label="Failed Executions" value={String(algo.failedExecutions)} icon={Activity} valueClass={algo.failedExecutions > 0 ? 'text-down' : 'text-slate-100'} />
                </div>
                <div>
                  <p className="label-caps mb-2">Active Trading Strategies</p>
                  <div className="flex flex-wrap gap-2">
                    {algo.activeStrategies?.length ? (
                      algo.activeStrategies.map((strategy) => (
                        <span
                          key={strategy.name}
                          title={strategy.description}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-terminal-700 bg-terminal-900/70 px-2.5 py-1.5 text-xs text-slate-300"
                        >
                          <span className={strategy.status === 'ACTIVE' ? 'h-1.5 w-1.5 rounded-full bg-up' : 'h-1.5 w-1.5 rounded-full bg-warn'} />
                          {strategy.name}
                          <span className="text-[10px] uppercase text-slate-500">{strategy.status}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">No active strategies reported.</span>
                    )}
                  </div>
                </div>
                {algoPoll.error && <ErrorState error={algoPoll.error} onRetry={algoPoll.refresh} compact />}
              </div>
            ) : null}
          </Card>

          <Card
            title="Algorithm Executions"
            subtitle={`Last ${executionsPoll.data?.length ?? 20} scheduled cycles`}
            noPadding
            actions={
              <Link to="/algorithm" className="btn-ghost">
                Full history <ArrowRight size={13} />
              </Link>
            }
          >
            {executionsPoll.loading && !executionsPoll.data ? (
              <TableSkeleton rows={6} cols={6} />
            ) : executionsPoll.error && !executionsPoll.data ? (
              <div className="p-4">
                <ErrorState error={executionsPoll.error} onRetry={executionsPoll.refresh} compact />
              </div>
            ) : (
              <div className="max-h-[340px] overflow-y-auto">
                <ExecutionTable executions={executionsPoll.data ?? []} compact />
              </div>
            )}
          </Card>
        </div>

        <Card
          title="AI Agent Monitoring"
          subtitle="LangGraph workflow and CrewAI task status"
          actions={
            <Link to="/ai-agents" className="btn-ghost">
              AI workspace <ArrowRight size={13} />
            </Link>
          }
        >
          {aiPoll.loading && !ai ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : aiPoll.error && !ai ? (
            <ErrorState error={aiPoll.error} onRetry={aiPoll.refresh} compact />
          ) : ai ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-terminal-700/60 bg-terminal-900/50 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="label-caps">LangGraph Workflow</p>
                    <p className="mt-1 truncate text-sm font-medium text-slate-100" title={ai.langGraph.workflow}>
                      {ai.langGraph.workflow}
                    </p>
                  </div>
                  <Badge variant={workflowVariant[ai.langGraph.status]} dot>
                    {ai.langGraph.status}
                  </Badge>
                </div>
                {ai.langGraph.currentExecution && (
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Node: {ai.langGraph.currentExecution.node}</span>
                      <span className="mono text-accent">{ai.langGraph.currentExecution.progressPct}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-terminal-700">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-accent to-blue-400 transition-all duration-700"
                        style={{ width: `${ai.langGraph.currentExecution.progressPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Started {formatRelativeTime(ai.langGraph.currentExecution.startedAt)} ·{' '}
                      {ai.langGraph.currentExecution.nodesCompleted?.length ?? 0}/{ai.langGraph.currentExecution.nodesTotal ?? 0} nodes
                    </p>
                  </div>
                )}
              </div>

              <div>
                <p className="label-caps mb-2">CrewAI Tasks</p>
                <ul className="space-y-1.5">
                  {ai.crewTasks.slice(0, 4).map((task) => (
                    <li key={task.id} className="flex items-center justify-between gap-2 rounded-lg border border-terminal-800 bg-terminal-900/30 px-2.5 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-200">{task.agent}</p>
                        <p className="truncate text-[11px] text-slate-500">{task.task}</p>
                      </div>
                      <TaskBadge status={task.status} />
                    </li>
                  ))}
                </ul>
              </div>

              {latestAnalysis ? (
                <div className="rounded-lg border border-accent/20 bg-accent/[0.04] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                      <Bot size={13} className="text-accent" />
                      Latest AI Analysis · {latestAnalysis.symbol}
                    </p>
                    <DecisionBadge decision={latestAnalysis.decision} />
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-slate-300">{latestAnalysis.title}</p>
                  <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-slate-500">{latestAnalysis.summary}</p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                    <span>Confidence {latestAnalysis.confidence}%</span>
                    <span>{formatRelativeTime(latestAnalysis.timestamp)}</span>
                  </div>
                </div>
              ) : (
                <EmptyState title="No AI analyses yet" description="Market analyses generated by the agents will appear here." />
              )}
              {aiPoll.error && <ErrorState error={aiPoll.error} onRetry={aiPoll.refresh} compact />}
            </div>
          ) : null}
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card
          title="Backend Logs"
          subtitle="Latest 10 entries · auto-refreshing"
          noPadding
          actions={
            <Link to="/logs" className="btn-ghost">
              <ScrollText size={13} /> All logs
            </Link>
          }
        >
          {logsPoll.loading && !logsPoll.data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          ) : logsPoll.error && !logsPoll.data ? (
            <div className="p-4">
              <ErrorState error={logsPoll.error} onRetry={logsPoll.refresh} compact />
            </div>
          ) : (
            <>
              {logsPoll.error && (
                <div className="p-3">
                  <ErrorState error={logsPoll.error} onRetry={logsPoll.refresh} compact />
                </div>
              )}
              <div className="max-h-[420px] overflow-y-auto">
                <LogList logs={logsPoll.data ?? []} />
              </div>
            </>
          )}
        </Card>

        <Card
          title="Recent Trading Activity"
          subtitle="Latest signals and paper orders"
          noPadding
          actions={
            <Link to="/trading" className="btn-ghost">
              Trading history <ArrowRight size={13} />
            </Link>
          }
        >
          {tradesPoll.loading && !tradesPoll.data ? (
            <TableSkeleton rows={6} cols={6} />
          ) : tradesPoll.error && !tradesPoll.data ? (
            <div className="p-4">
              <ErrorState error={tradesPoll.error} onRetry={tradesPoll.refresh} compact />
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto">
              <TradesTable trades={tradesPoll.data ?? []} showReason={false} />
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}

function TaskBadge({ status }: { status: string }) {
  const variant: BadgeVariant =
    status === 'COMPLETED' ? 'up' : status === 'IN_PROGRESS' ? 'accent' : status === 'FAILED' ? 'down' : 'neutral';
  return (
    <Badge variant={variant} className="shrink-0 px-1.5 py-0 text-[9px]">
      {status.replace('_', ' ')}
    </Badge>
  );
}

function DecisionBadge({ decision }: { decision: string }) {
  const variant: BadgeVariant =
    decision === 'BUY' ? 'up' : decision === 'SELL' ? 'down' : decision === 'HOLD' ? 'warn' : 'neutral';
  return (
    <Badge variant={variant} className="shrink-0">
      {decision.replace('_', ' ')}
    </Badge>
  );
}
