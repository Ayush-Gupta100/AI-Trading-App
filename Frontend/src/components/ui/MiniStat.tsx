import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

interface MiniStatProps {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  valueClass?: string;
  loading?: boolean;
}

export function MiniStat({ label, value, hint, icon: Icon, valueClass, loading }: MiniStatProps) {
  return (
    <div className="rounded-lg border border-terminal-700/60 bg-terminal-900/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</p>
        {Icon && <Icon size={13} className="shrink-0 text-slate-500" />}
      </div>
      {loading ? (
        <div className="mt-2 h-5 w-20 animate-pulse rounded bg-terminal-700/60" />
      ) : (
        <p className={cn('mt-1 truncate font-mono text-sm font-semibold text-slate-100', valueClass)} title={value}>
          {value}
        </p>
      )}
      {hint && !loading && <p className="mt-0.5 truncate text-[11px] text-slate-500" title={hint}>{hint}</p>}
    </div>
  );
}
