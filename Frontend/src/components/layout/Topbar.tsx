import { Menu, RefreshCw, Wifi, WifiOff, Loader2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/utils/cn';
import { formatTime } from '@/utils/format';
import { NAV_ITEMS } from './Sidebar';
import { useState } from 'react';

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { connectivity, mockMode, triggerRefresh, settings } = useApp();
  const location = useLocation();
  const now = useNow(1000);
  const [spinning, setSpinning] = useState(false);

  const activeNav = NAV_ITEMS.find((item) =>
    item.end ? location.pathname === item.path : location.pathname.startsWith(item.path),
  );
  const pageTitle = activeNav?.label ?? 'Terminal';

  const statusLabel =
    connectivity.status === 'connected' ? 'Connected' : connectivity.status === 'checking' ? 'Checking' : 'Disconnected';

  const statusClasses =
    connectivity.status === 'connected'
      ? 'border-up/25 bg-up/10 text-up'
      : connectivity.status === 'checking'
        ? 'border-warn/25 bg-warn/10 text-warn'
        : 'border-down/25 bg-down/10 text-down';

  const handleRefresh = () => {
    setSpinning(true);
    triggerRefresh();
    window.setTimeout(() => setSpinning(false), 800);
  };

  const tooltip = [
    `Backend: ${settings.apiBaseUrl || 'not configured'}`,
    connectivity.latencyMs !== null ? `Latency: ${connectivity.latencyMs}ms` : null,
    connectivity.lastError ? `Last error: ${connectivity.lastError}` : null,
    mockMode ? 'Development mock adapter active' : null,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-terminal-700/60 bg-terminal-950/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg border border-terminal-700 bg-terminal-850 p-1.5 text-slate-300 hover:text-white lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={18} />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-100">{pageTitle}</p>
          <p className="hidden text-[11px] text-slate-500 sm:block">AI Algorithmic Paper Trading</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span
          title={tooltip}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium',
            statusClasses,
          )}
        >
          {connectivity.status === 'connected' ? (
            <Wifi size={13} />
          ) : connectivity.status === 'checking' ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <WifiOff size={13} />
          )}
          <span className="hidden sm:inline">{statusLabel}</span>
          {connectivity.status === 'connected' && connectivity.latencyMs !== null && (
            <span className="hidden font-mono text-[10px] opacity-70 md:inline">{connectivity.latencyMs}ms</span>
          )}
        </span>

        {mockMode && (
          <span className="hidden rounded-lg border border-warn/25 bg-warn/10 px-2.5 py-1.5 text-[11px] font-medium text-warn sm:inline-flex">
            Mock Data
          </span>
        )}

        <span className="hidden items-center rounded-lg border border-terminal-700 bg-terminal-850 px-2.5 py-1.5 font-mono text-[11px] text-slate-400 lg:inline-flex">
          {formatTime(now)}
        </span>

        <button type="button" onClick={handleRefresh} className="btn-ghost" title="Refresh all data">
          <RefreshCw size={13} className={cn(spinning && 'animate-spin')} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>
    </header>
  );
}
