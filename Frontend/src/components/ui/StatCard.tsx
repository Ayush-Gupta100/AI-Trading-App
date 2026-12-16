import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatPct, pnlTone } from '@/utils/format';

interface StatCardProps {
  label: string;
  value: string;
  icon?: LucideIcon;
  delta?: number | null;
  deltaLabel?: string;
  hint?: string;
  tone?: 'default' | 'up' | 'down' | 'accent';
  loading?: boolean;
}

export function StatCard({ label, value, icon: Icon, delta, deltaLabel, hint, tone = 'default', loading }: StatCardProps) {
  const deltaTone = pnlTone(delta);
  const accentRing =
    tone === 'up'
      ? 'text-up'
      : tone === 'down'
        ? 'text-down'
        : tone === 'accent'
          ? 'text-accent'
          : 'text-slate-400';

  return (
    <div className="stat-card">
      <div className="flex items-start justify-between gap-3">
        <p className="label-caps">{label}</p>
        {Icon && (
          <span className={cn('rounded-lg border border-terminal-700 bg-terminal-900/70 p-1.5', accentRing)}>
            <Icon size={15} strokeWidth={2} />
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-3 space-y-2">
          <div className="h-7 w-28 animate-pulse rounded bg-terminal-700/70" />
          <div className="h-3 w-20 animate-pulse rounded bg-terminal-800" />
        </div>
      ) : (
        <>
          <p
            className={cn(
              'mt-2 font-mono text-xl font-semibold tracking-tight sm:text-2xl',
              tone === 'up' && 'text-up',
              tone === 'down' && 'text-down',
              tone === 'accent' && 'text-accent',
              tone === 'default' && 'text-slate-50',
            )}
          >
            {value}
          </p>
          <div className="mt-1.5 flex min-h-5 flex-wrap items-center gap-2 text-xs">
            {delta !== undefined && delta !== null && (
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 font-mono font-medium tabular-nums',
                  deltaTone === 'up' && 'text-up',
                  deltaTone === 'down' && 'text-down',
                  deltaTone === 'flat' && 'text-slate-400',
                )}
              >
                {deltaTone === 'up' && <ArrowUpRight size={13} />}
                {deltaTone === 'down' && <ArrowDownRight size={13} />}
                {deltaTone === 'flat' && <Minus size={13} />}
                {formatPct(delta)}
              </span>
            )}
            {deltaLabel && <span className="text-slate-500">{deltaLabel}</span>}
            {hint && <span className="text-slate-500">{hint}</span>}
          </div>
        </>
      )}
    </div>
  );
}
