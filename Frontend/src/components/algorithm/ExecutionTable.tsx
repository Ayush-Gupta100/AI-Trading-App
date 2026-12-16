import type { AlgorithmExecution, ExecutionStatus } from '@/types';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { cn } from '@/utils/cn';
import { formatDuration, formatShortDateTime } from '@/utils/format';

const statusVariant: Record<ExecutionStatus, BadgeVariant> = {
  SUCCESS: 'up',
  PARTIAL: 'warn',
  FAILED: 'down',
  RUNNING: 'accent',
};

export function ExecutionTable({ executions, compact }: { executions: AlgorithmExecution[]; compact?: boolean }) {
  if (!executions.length) {
    return <EmptyState title="No algorithm executions" description="Execution history will populate after the next scheduled cycle." />;
  }
  return (
    <div className="table-shell">
      <table className={cn('data-table', compact ? 'compact min-w-[620px]' : 'min-w-[860px]')}>
        <thead>
          <tr>
            <th>Execution</th>
            <th>Started</th>
            {!compact && <th className="text-right">Duration</th>}
            <th>Status</th>
            <th className="text-right">Signals</th>
            <th className="text-right">Trades</th>
            <th className="text-right">Failed</th>
            <th>Summary</th>
          </tr>
        </thead>
        <tbody>
          {executions.map((execution) => (
            <tr key={execution.id}>
              <td className="mono text-xs text-accent">{execution.id}</td>
              <td className="mono text-xs text-slate-400">{formatShortDateTime(execution.startedAt)}</td>
              {!compact && <td className="mono text-right text-xs text-slate-400">{formatDuration(execution.durationMs)}</td>}
              <td>
                <Badge variant={statusVariant[execution.status]}>{execution.status}</Badge>
              </td>
              <td className="mono text-right text-slate-300">{execution.signalsGenerated}</td>
              <td className="mono text-right text-slate-300">{execution.tradesExecuted}</td>
              <td className={cn('mono text-right', execution.failedExecutions > 0 ? 'text-down' : 'text-slate-500')}>
                {execution.failedExecutions}
              </td>
              <td className={cn('whitespace-normal text-xs leading-relaxed text-slate-400', compact ? 'max-w-[220px]' : 'max-w-[300px]')}>
                {execution.summary}
                {execution.error && <span className="mt-0.5 block text-[11px] text-down/80">{execution.error}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
