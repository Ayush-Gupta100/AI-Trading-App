import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Activity,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Clock,
  GitBranch,
  ListChecks,
  Loader2,
  Minus,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { aiService } from '@/api/services';
import { usePolling } from '@/hooks/usePolling';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { cn } from '@/utils/cn';
import { formatDuration, formatRelativeTime, formatShortDateTime } from '@/utils/format';
import type {
  AgentTrace,
  AnalysisDecision,
  CrewTaskStatus,
  MarketAnalysis,
  MarketSentiment,
  StrategyEvaluation,
  WorkflowStatus,
} from '@/types';

const workflowVariant: Record<WorkflowStatus, BadgeVariant> = {
  RUNNING: 'accent',
  IDLE: 'neutral',
  COMPLETED: 'up',
  ERROR: 'down',
  DEGRADED: 'warn',
};

const taskVariant: Record<CrewTaskStatus, BadgeVariant> = {
  IN_PROGRESS: 'accent',
  COMPLETED: 'up',
  PENDING: 'neutral',
  FAILED: 'down',
};

const sentimentVariant: Record<MarketSentiment, BadgeVariant> = {
  BULLISH: 'up',
  BEARISH: 'down',
  NEUTRAL: 'neutral',
};

const decisionVariant: Record<AnalysisDecision, BadgeVariant> = {
  BUY: 'up',
  SELL: 'down',
  HOLD: 'warn',
  NO_ACTION: 'neutral',
};

const traceVariant: Record<AgentTrace['level'], BadgeVariant> = {
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'down',
  DEBUG: 'neutral',
};

export function AiAgentsPage() {
  const aiPoll = usePolling(() => aiService.overview(), []);
  const [traceFilter, setTraceFilter] = useState<'all' | 'issues'>('all');
  const data = aiPoll.data;

  const filteredTraces = useMemo(() => {
    const traces = data?.traces ?? [];
    return traceFilter === 'issues' ? traces.filter((trace) => trace.level === 'ERROR' || trace.level === 'WARN') : traces;
  }, [data?.traces, traceFilter]);

  const issueCount = (data?.traces ?? []).filter((trace) => trace.level === 'ERROR' || trace.level === 'WARN').length;
  const errorCount = (data?.traces ?? []).filter((trace) => trace.level === 'ERROR').length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="AI Agents"
        title="AI Agent Monitoring"
        description="LangGraph workflow state, CrewAI tasks, analyses, strategy evaluations, and execution traces."
        actions={
          <>
            <Badge variant="accent" className="normal-case tracking-normal">
              <ShieldCheck size={12} /> Safe summaries only
            </Badge>
            <button type="button" onClick={aiPoll.refresh} className="btn-ghost">
              <RefreshCw size={13} className={aiPoll.refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </>
        }
      />

      {aiPoll.loading && !data ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44 lg:col-span-2" />
          </div>
          <Skeleton className="h-56" />
          <Skeleton className="h-72" />
        </div>
      ) : aiPoll.error && !data ? (
        <ErrorState error={aiPoll.error} onRetry={aiPoll.refresh} title="Failed to load AI agent overview" />
      ) : data ? (
        <>
          {aiPoll.error && <ErrorState error={aiPoll.error} onRetry={aiPoll.refresh} compact />}

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card title="LangGraph Workflow" subtitle="Orchestration status">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-lg border border-violet-400/25 bg-violet-400/10 p-2.5 text-violet-300">
                    <GitBranch size={18} />
                  </span>
                  <Badge variant={workflowVariant[data.langGraph.status]} dot>
                    {data.langGraph.status}
                  </Badge>
                </div>
                <div>
                  <p className="label-caps">Active Workflow</p>
                  <p className="mt-1 text-sm font-medium text-slate-100">{data.langGraph.workflow}</p>
                </div>
                <dl className="grid grid-cols-2 gap-3 border-t border-terminal-700/60 pt-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Last Completed</dt>
                    <dd className="mono mt-0.5 text-slate-300">{formatShortDateTime(data.langGraph.lastCompletedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Runs Today</dt>
                    <dd className="mono mt-0.5 text-slate-300">{data.langGraph.runsToday}</dd>
                  </div>
                </dl>
              </div>
            </Card>

            <Card title="Current Graph Execution" subtitle="Live node progress" className="lg:col-span-2">
              {data.langGraph.currentExecution ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="label-caps">Current Node</p>
                      <p className="mt-1 flex items-center gap-2 text-base font-semibold text-slate-100">
                        {data.langGraph.currentExecution.status === 'RUNNING' && (
                          <Loader2 size={16} className="animate-spin text-accent" />
                        )}
                        {data.langGraph.currentExecution.node}
                      </p>
                      <p className="mono mt-1 text-[11px] text-slate-500">
                        Run {data.langGraph.currentExecution.id} · started {formatRelativeTime(data.langGraph.currentExecution.startedAt)}
                      </p>
                    </div>
                    <Badge variant={data.langGraph.currentExecution.status === 'RUNNING' ? 'accent' : 'neutral'}>
                      {data.langGraph.currentExecution.status}
                    </Badge>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        {data.langGraph.currentExecution.nodesCompleted?.length ?? 0} of{' '}
                        {data.langGraph.currentExecution.nodesTotal ?? '—'} nodes complete
                      </span>
                      <span className="mono font-medium text-accent">{data.langGraph.currentExecution.progressPct}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-terminal-700">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-accent via-sky-400 to-violet-400 transition-all duration-700"
                        style={{ width: `${data.langGraph.currentExecution.progressPct}%` }}
                      />
                    </div>
                  </div>
                  {data.langGraph.currentExecution.nodesCompleted?.length ? (
                    <div>
                      <p className="label-caps mb-2">Completed Nodes</p>
                      <div className="flex flex-wrap gap-1.5">
                        {data.langGraph.currentExecution.nodesCompleted.map((node) => (
                          <span
                            key={node}
                            className="inline-flex items-center gap-1 rounded-md border border-up/20 bg-up/5 px-2 py-1 text-[11px] text-slate-300"
                          >
                            <CheckCircle2 size={11} className="text-up" />
                            {node}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex h-full min-h-[140px] flex-col items-center justify-center gap-2 text-center">
                  <Clock size={20} className="text-slate-500" />
                  <p className="text-sm text-slate-400">No graph execution in progress</p>
                  <p className="text-xs text-slate-500">The next workflow run will appear here automatically.</p>
                </div>
              )}
            </Card>
          </section>

          <Card
            title="CrewAI Tasks"
            subtitle="Agent task queue and execution summaries"
            actions={
              <span className="text-[11px] text-slate-500">
                {data.crewTasks.filter((task) => task.status === 'COMPLETED').length}/{data.crewTasks.length} completed
              </span>
            }
          >
            {data.crewTasks.length ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {data.crewTasks.map((task) => (
                  <div key={task.id} className="rounded-lg border border-terminal-700/60 bg-terminal-900/40 p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-terminal-700 bg-terminal-850 text-accent">
                          <Bot size={16} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-100">{task.agent}</p>
                          {task.role && <p className="truncate text-[11px] text-slate-500">{task.role}</p>}
                        </div>
                      </div>
                      <Badge variant={taskVariant[task.status]} className="shrink-0">
                        {task.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="mt-3 text-xs font-medium text-slate-200">{task.task}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{task.summary}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-terminal-800 pt-2 text-[10px] text-slate-500">
                      {task.symbol && <span className="mono font-semibold text-accent">{task.symbol}</span>}
                      <span>Started {formatShortDateTime(task.startedAt)}</span>
                      {task.completedAt && <span>Done {formatShortDateTime(task.completedAt)}</span>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-slate-500">No CrewAI tasks reported.</p>
            )}
          </Card>

          <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card
              title="Agent Activity"
              subtitle="Recent decisions and actions"
              actions={<Activity size={14} className="text-slate-500" />}
            >
              {data.activities.length ? (
                <ol className="relative space-y-3 border-l border-terminal-700/70 pl-4">
                  {data.activities.map((activity) => (
                    <li key={activity.id} className="relative">
                      <span
                        className={cn(
                          'absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-terminal-850',
                          activity.status === 'SUCCESS' && 'bg-up',
                          activity.status === 'INFO' && 'bg-info',
                          activity.status === 'WARNING' && 'bg-warn',
                          activity.status === 'ERROR' && 'bg-down',
                        )}
                      />
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-slate-200">{activity.action}</p>
                        <span className="shrink-0 text-[10px] text-slate-500">{formatRelativeTime(activity.timestamp)}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {activity.agent}
                        {activity.symbol ? <span className="mono text-accent"> · {activity.symbol}</span> : null}
                      </p>
                      {activity.detail && <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{activity.detail}</p>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">No agent activity recorded.</p>
              )}
            </Card>

            <Card
              title="AI-Generated Market Analysis"
              subtitle="Decisions with supporting evidence"
              className="xl:col-span-2"
              actions={<BrainCircuit size={14} className="text-slate-500" />}
            >
              {data.analyses.length ? (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {data.analyses.map((analysis) => (
                    <AnalysisCard key={analysis.id} analysis={analysis} />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">No market analyses generated yet.</p>
              )}
            </Card>
          </section>

          <Card
            title="Strategy Evaluation Results"
            subtitle="Agent verdicts on active strategy configurations"
            actions={<ListChecks size={14} className="text-slate-500" />}
          >
            {data.strategyEvaluations.length ? (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                {data.strategyEvaluations.map((evaluation) => (
                  <EvaluationCard key={evaluation.id} evaluation={evaluation} />
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-slate-500">No strategy evaluations available.</p>
            )}
          </Card>

          <Card
            title="Agent Errors & Execution Traces"
            subtitle="Step-level execution trace summaries (no prompts or internal reasoning)"
            noPadding
            actions={
              <div className="flex items-center gap-1 rounded-lg border border-terminal-700 bg-terminal-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setTraceFilter('all')}
                  className={cn(
                    'rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
                    traceFilter === 'all' ? 'bg-terminal-700 text-white' : 'text-slate-400 hover:text-slate-200',
                  )}
                >
                  All ({data.traces.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTraceFilter('issues')}
                  className={cn(
                    'rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
                    traceFilter === 'issues' ? 'bg-terminal-700 text-white' : 'text-slate-400 hover:text-slate-200',
                  )}
                >
                  Issues ({issueCount})
                </button>
              </div>
            }
          >
            {errorCount > 0 && (
              <div className="flex items-center gap-2 border-b border-terminal-700/60 bg-down/5 px-5 py-2.5 text-xs text-down">
                <AlertTriangle size={14} />
                {errorCount} error{errorCount > 1 ? 's' : ''} recorded in the latest agent traces.
              </div>
            )}
            {aiPoll.loading && !data.traces.length ? (
              <TableSkeleton rows={5} cols={6} />
            ) : filteredTraces.length ? (
              <div className="table-shell max-h-[380px] overflow-y-auto">
                <table className="data-table min-w-[900px]">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Level</th>
                      <th>Agent</th>
                      <th>Step</th>
                      <th className="text-right">Duration</th>
                      <th>Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTraces.map((trace) => (
                      <tr key={trace.id}>
                        <td className="mono text-xs text-slate-400">{formatShortDateTime(trace.timestamp)}</td>
                        <td>
                          <Badge variant={traceVariant[trace.level]} className="w-[58px] justify-center px-1.5 py-0 text-[10px]">
                            {trace.level}
                          </Badge>
                        </td>
                        <td className="text-xs text-slate-200">{trace.agent}</td>
                        <td>
                          <span className="mono rounded bg-terminal-800/80 px-1.5 py-0.5 text-[11px] text-slate-400">{trace.step}</span>
                        </td>
                        <td className="mono text-right text-xs text-slate-400">{formatDuration(trace.durationMs)}</td>
                        <td className="max-w-[420px] whitespace-normal text-xs leading-relaxed text-slate-300">{trace.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-slate-500">
                {traceFilter === 'issues' ? 'No warnings or errors in recent traces.' : 'No execution traces available.'}
              </p>
            )}
          </Card>

          <p className="flex items-start gap-2 rounded-lg border border-terminal-700/60 bg-terminal-900/40 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-accent/70" />
            Only execution summaries, decisions, and supporting evidence are displayed. API keys, credentials, model prompts,
            and confidential internal reasoning are never exposed by this interface.
          </p>
        </>
      ) : null}
    </div>
  );
}

function AnalysisCard({ analysis }: { analysis: MarketAnalysis }) {
  return (
    <article className="flex flex-col rounded-lg border border-terminal-700/60 bg-terminal-900/40 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-lg border border-terminal-700 bg-terminal-850 font-mono text-[10px] font-bold text-accent">
            {analysis.symbol.slice(0, 4)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-100">{analysis.symbol}</p>
            <p className="truncate text-[11px] text-slate-500">{analysis.name}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge variant={sentimentVariant[analysis.sentiment]} className="px-1.5 py-0 text-[9px]">
            {analysis.sentiment}
          </Badge>
          <Badge variant={decisionVariant[analysis.decision]} className="px-1.5 py-0 text-[9px]">
            {analysis.decision.replace('_', ' ')}
          </Badge>
        </div>
      </div>

      <p className="mt-3 text-xs font-semibold text-slate-200">{analysis.title}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{analysis.summary}</p>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[10px] text-slate-500">
          <span>Confidence</span>
          <span className="mono text-slate-300">{analysis.confidence}%</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-terminal-700">
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, analysis.confidence))}%` }} />
        </div>
      </div>

      {analysis.evidence.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-terminal-800 pt-2.5">
          {analysis.evidence.map((item) => (
            <li key={item} className="flex gap-1.5 text-[11px] leading-relaxed text-slate-400">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent/70" />
              {item}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-terminal-800 pt-2 text-[10px] text-slate-500">
        <span>{analysis.timeframe ?? '—'}</span>
        <span>{formatRelativeTime(analysis.timestamp)}</span>
      </div>
      {analysis.generatedBy && <p className="mt-1 text-[10px] text-slate-600">Generated by {analysis.generatedBy}</p>}
    </article>
  );
}

function EvaluationCard({ evaluation }: { evaluation: StrategyEvaluation }) {
  const verdictVariant: BadgeVariant =
    evaluation.verdict === 'APPROVE' ? 'up' : evaluation.verdict === 'REJECT' ? 'down' : evaluation.verdict === 'MONITOR' ? 'warn' : 'neutral';
  const Icon = evaluation.verdict === 'APPROVE' ? TrendingUp : evaluation.verdict === 'REJECT' ? TrendingDown : Minus;
  return (
    <article className="rounded-lg border border-terminal-700/60 bg-terminal-900/40 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-100">{evaluation.strategy}</p>
          {evaluation.symbol && <p className="mono mt-0.5 text-[11px] text-accent">{evaluation.symbol}</p>}
        </div>
        <Badge variant={verdictVariant}>{evaluation.verdict}</Badge>
      </div>
      <div className="mt-3 flex items-center gap-2.5">
        <span className={cn('flex items-center gap-1 text-lg font-semibold', evaluation.score >= 70 ? 'text-up' : evaluation.score >= 55 ? 'text-warn' : 'text-down')}>
          <Icon size={16} />
          {evaluation.score}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-terminal-700">
          <div
            className={cn('h-full rounded-full', evaluation.score >= 70 ? 'bg-up' : evaluation.score >= 55 ? 'bg-warn' : 'bg-down')}
            style={{ width: `${Math.min(100, Math.max(0, evaluation.score))}%` }}
          />
        </div>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">{evaluation.rationale}</p>
      {evaluation.evidence.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {evaluation.evidence.map((item) => (
            <span key={item} className="rounded border border-terminal-700 bg-terminal-850 px-1.5 py-0.5 text-[10px] text-slate-400">
              {item}
            </span>
          ))}
        </div>
      )}
      <p className="mt-3 text-[10px] text-slate-600">Evaluated {formatShortDateTime(evaluation.evaluatedAt)}</p>
    </article>
  );
}
