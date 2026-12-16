import type { LogEntry, LogLevel } from '@/types';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { formatShortDateTime } from '@/utils/format';

const levelVariant: Record<LogLevel, BadgeVariant> = {
  INFO: 'info',
  WARNING: 'warn',
  ERROR: 'down',
  DEBUG: 'neutral',
};

export function LogLevelBadge({ level }: { level: LogLevel }) {
  return (
    <Badge variant={levelVariant[level] ?? 'neutral'} className="w-[68px] justify-center px-1.5 py-0.5 text-[10px]">
      {level}
    </Badge>
  );
}

export function LogList({ logs }: { logs: LogEntry[] }) {
  if (!logs.length) {
    return <EmptyState title="No backend logs" description="Log entries emitted by the trading engine will appear here." />;
  }
  return (
    <ul className="divide-y divide-terminal-800/80">
      {logs.map((log) => (
        <li key={log.id} className="flex flex-col gap-1.5 px-4 py-2.5 transition-colors hover:bg-terminal-800/30 sm:flex-row sm:items-start sm:gap-3 sm:px-5">
          <div className="flex shrink-0 items-center gap-2">
            <span className="mono text-[11px] text-slate-500">{formatShortDateTime(log.timestamp)}</span>
            <LogLevelBadge level={log.level} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mono rounded bg-terminal-800/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                {log.component}
              </span>
              {log.instrument && (
                <span className="mono rounded border border-accent/20 bg-accent/5 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                  {log.instrument}
                </span>
              )}
            </div>
            <p className="mt-1 break-words text-xs leading-relaxed text-slate-300">{log.message}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LogsTable({ logs }: { logs: LogEntry[] }) {
  if (!logs.length) {
    return <EmptyState title="No matching logs" description="Try adjusting the level filter or search query." />;
  }
  return (
    <div className="table-shell">
      <table className="data-table min-w-[820px]">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Level</th>
            <th>Component</th>
            <th>Instrument</th>
            <th>Message</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id}>
              <td className="mono text-xs text-slate-400">{formatShortDateTime(log.timestamp)}</td>
              <td>
                <LogLevelBadge level={log.level} />
              </td>
              <td>
                <span className="mono rounded bg-terminal-800/80 px-1.5 py-0.5 text-[11px] text-slate-300">{log.component}</span>
              </td>
              <td>
                {log.instrument ? (
                  <span className="mono text-xs font-semibold text-accent">{log.instrument}</span>
                ) : (
                  <span className="text-slate-600">—</span>
                )}
              </td>
              <td className="max-w-[520px] whitespace-normal break-words text-xs leading-relaxed text-slate-300">
                {log.message}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
