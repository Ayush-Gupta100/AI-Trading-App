import { AlertTriangle, Inbox, RefreshCw, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { ApiError } from '@/api/client';

interface ErrorStateProps {
  error: ApiError | Error | null;
  onRetry?: () => void;
  title?: string;
  compact?: boolean;
}

export function ErrorState({ error, onRetry, title, compact }: ErrorStateProps) {
  const isApiError = error instanceof ApiError;
  const isOffline = isApiError && (error.isNetwork || error.isTimeout);
  const Icon = isOffline ? WifiOff : AlertTriangle;
  const heading = title || (isOffline ? 'Backend unreachable' : 'Unable to load data');
  const message =
    error instanceof Error
      ? error.message
      : 'An unexpected error occurred while loading data from the backend.';

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-down/25 bg-down/5 px-3 py-2 text-xs text-down">
        <span className="flex items-center gap-2">
          <AlertTriangle size={14} />
          <span>{message}</span>
        </span>
        {onRetry && (
          <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2 hover:text-red-300">
            Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-terminal-700/70 bg-terminal-850/60 px-6 py-12 text-center">
      <span className="rounded-full border border-down/30 bg-down/10 p-3 text-down">
        <Icon size={22} />
      </span>
      <div>
        <p className="text-sm font-semibold text-slate-200">{heading}</p>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">{message}</p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary">
          <RefreshCw size={13} />
          Retry request
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <span className="rounded-full border border-terminal-700 bg-terminal-900 p-3 text-slate-500">
        {icon ?? <Inbox size={20} />}
      </span>
      <p className="text-sm font-medium text-slate-300">{title}</p>
      {description && <p className="max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>}
    </div>
  );
}
