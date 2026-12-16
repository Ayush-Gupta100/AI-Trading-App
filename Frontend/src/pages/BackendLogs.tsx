import { useMemo, useState } from 'react';
import { AlertTriangle, Bug, Info, RefreshCw, Search, ScrollText, TriangleAlert } from 'lucide-react';
import { logsService } from '@/api/services';
import { useApp } from '@/context/AppContext';
import { usePolling } from '@/hooks/usePolling';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { LogsTable } from '@/components/logs/LogList';
import { cn } from '@/utils/cn';
import { formatTime } from '@/utils/format';
import type { LogLevel } from '@/types';

type LevelFilter = 'ALL' | LogLevel;

const LEVEL_FILTERS: { value: LevelFilter; label: string }[] = [
  { value: 'ALL', label: 'All levels' },
  { value: 'INFO', label: 'INFO' },
  { value: 'WARNING', label: 'WARNING' },
  { value: 'ERROR', label: 'ERROR' },
  { value: 'DEBUG', label: 'DEBUG' },
];

export function BackendLogsPage() {
  const { settings, updateSettings } = useApp();
  const [level, setLevel] = useState<LevelFilter>('ALL');
  const [search, setSearch] = useState('');

  const logsPoll = usePolling(() => logsService.latest(200), [], { autoRefresh: settings.logAutoRefresh });
  const logs = logsPoll.data ?? [];

  const counts = useMemo(() => {
    const base: Record<LogLevel, number> = { INFO: 0, WARNING: 0, ERROR: 0, DEBUG: 0 };
    logs.forEach((log) => {
      if (log.level in base) base[log.level] += 1;
    });
    return base;
  }, [logs]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (level !== 'ALL' && log.level !== level) return false;
      if (!term) return true;
      return (
        log.message.toLowerCase().includes(term) ||
        log.component.toLowerCase().includes(term) ||
        (log.instrument ?? '').toLowerCase().includes(term)
      );
    });
  }, [logs, level, search]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Observability"
        title="Backend Logs"
        description="Structured log stream from the FastAPI trading backend, including component and instrument context."
        actions={
          <>
            {logsPoll.lastUpdated && (
              <span className="text-[11px] text-slate-500">Synced {formatTime(logsPoll.lastUpdated)}</span>
            )}
            <button type="button" onClick={logsPoll.refresh} className="btn-ghost">
              <RefreshCw size={13} className={logsPoll.refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <LogStat label="Total Entries" value={logs.length} icon={ScrollText} tone="neutral" />
        <LogStat label="Info" value={counts.INFO} icon={Info} tone="info" />
        <LogStat label="Warnings" value={counts.WARNING} icon={TriangleAlert} tone="warn" />
        <LogStat label="Errors" value={counts.ERROR} icon={AlertTriangle} tone="down" />
        <LogStat label="Debug" value={counts.DEBUG} icon={Bug} tone="neutral" />
      </div>

      <Card
        title="Live Log Stream"
        subtitle={`Latest ${logs.length} entries from the backend log buffer`}
        noPadding
      >
        <div className="flex flex-col gap-3 border-b border-terminal-700/60 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {LEVEL_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setLevel(filter.value)}
                className={cn(
                  'rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors',
                  level === filter.value
                    ? 'border-accent/30 bg-accent/15 text-accent'
                    : 'border-terminal-700 bg-terminal-900/60 text-slate-400 hover:text-slate-200',
                )}
              >
                {filter.label}
                <span className="mono ml-1.5 text-[10px] opacity-70">
                  {filter.value === 'ALL' ? logs.length : counts[filter.value as LogLevel]}
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search message, component, symbol"
                className="field-input !py-1.5 !pl-8 text-xs"
                aria-label="Search logs"
              />
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.logAutoRefresh}
              onClick={() => updateSettings({ logAutoRefresh: !settings.logAutoRefresh })}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors',
                settings.logAutoRefresh
                  ? 'border-up/25 bg-up/10 text-up'
                  : 'border-terminal-700 bg-terminal-900/60 text-slate-400',
              )}
              title="Toggle automatic log refresh"
            >
              <span
                className={cn(
                  'relative h-3.5 w-6 rounded-full transition-colors',
                  settings.logAutoRefresh ? 'bg-up/50' : 'bg-terminal-600',
                )}
              >
                <span
                  className={cn(
                    'absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all',
                    settings.logAutoRefresh ? 'left-3' : 'left-0.5',
                  )}
                />
              </span>
              Auto-refresh
            </button>
          </div>
        </div>

        {logsPoll.loading && !logsPoll.data ? (
          <TableSkeleton rows={10} cols={5} />
        ) : logsPoll.error && !logsPoll.data ? (
          <div className="p-4">
            <ErrorState error={logsPoll.error} onRetry={logsPoll.refresh} title="Failed to load backend logs" />
          </div>
        ) : (
          <>
            {logsPoll.error && (
              <div className="p-3">
                <ErrorState error={logsPoll.error} onRetry={logsPoll.refresh} compact />
              </div>
            )}
            <div className="max-h-[640px] overflow-y-auto">
              <LogsTable logs={filtered} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-terminal-700/60 px-4 py-2.5 text-[11px] text-slate-500 sm:px-5">
              <span>
                Showing {filtered.length} of {logs.length} entries
              </span>
              <span className="flex items-center gap-1.5">
                {settings.logAutoRefresh ? (
                  <>
                    <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-up" />
                    Auto-refreshing every {Math.round(settings.pollIntervalMs / 1000)}s
                  </>
                ) : (
                  'Auto-refresh paused'
                )}
              </span>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

function LogStat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof Info;
  tone: 'neutral' | 'info' | 'warn' | 'down';
}) {
  const toneClass =
    tone === 'info'
      ? 'text-info'
      : tone === 'warn'
        ? 'text-warn'
        : tone === 'down'
          ? 'text-down'
          : 'text-slate-400';
  return (
    <div className="stat-card !p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="label-caps">{label}</p>
        <Icon size={14} className={toneClass} />
      </div>
      <p className={cn('mono mt-1.5 text-lg font-semibold', tone === 'neutral' ? 'text-slate-100' : toneClass)}>{value}</p>
    </div>
  );
}
