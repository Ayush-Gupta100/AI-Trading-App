import {
  Activity,
  ArrowLeftRight,
  Bot,
  Cpu,
  LayoutDashboard,
  ScrollText,
  Settings,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/utils/cn';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  end?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard, end: true },
  { label: 'Portfolio', path: '/portfolio', icon: Wallet },
  { label: 'Trading History', path: '/trading', icon: ArrowLeftRight },
  { label: 'Algorithm', path: '/algorithm', icon: Cpu },
  { label: 'AI Agents', path: '/ai-agents', icon: Bot },
  { label: 'Watchlist', path: '/watchlist', icon: Star },
  { label: 'Backend Logs', path: '/logs', icon: ScrollText },
  { label: 'Settings', path: '/settings', icon: Settings },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { mockMode } = useApp();

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" onClick={onClose} aria-hidden />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-terminal-700/70 bg-terminal-900/95 backdrop-blur-xl transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Primary navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-terminal-700/60 px-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/30 bg-gradient-to-br from-accent/25 to-blue-500/10 text-accent shadow-glow">
              <Activity size={19} strokeWidth={2.4} />
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">QuantEdge</p>
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">Paper Trading Terminal</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-terminal-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="label-caps mb-2 px-3">Terminal</p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) => cn('nav-link', isActive && 'nav-link-active')}
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-accent" />}
                    <Icon size={17} strokeWidth={2} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-terminal-700/60 p-4">
          <div className="rounded-lg border border-terminal-700/70 bg-terminal-850/80 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Execution Mode</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-up">
                <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-up" />
                Paper
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              Simulated orders only. No real capital is at risk.
            </p>
            {mockMode && (
              <p className="mt-2 rounded border border-warn/25 bg-warn/10 px-2 py-1 text-[10px] font-medium text-warn">
                Development mock data active
              </p>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
