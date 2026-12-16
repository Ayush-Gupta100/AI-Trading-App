import { ArrowDownLeft, ArrowUpRight, FileText } from 'lucide-react';
import type { TradeRecord } from '@/types';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { cn } from '@/utils/cn';
import { formatCurrency, formatDateTime, formatNumber, formatPct, pnlClass } from '@/utils/format';

const statusVariant: Record<TradeRecord['status'], BadgeVariant> = {
  EXECUTED: 'up',
  REJECTED: 'down',
  PENDING: 'warn',
};

export function TradesTable({ trades, showReason = true }: { trades: TradeRecord[]; showReason?: boolean }) {
  if (!trades.length) {
    return (
      <EmptyState
        title="No trades found"
        description="No signals or paper trades match the current filters."
        icon={<FileText size={20} />}
      />
    );
  }

  return (
    <div className="table-shell">
      <table className="data-table min-w-[980px]">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Instrument</th>
            <th>Side</th>
            <th>Status</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Entry / Signal</th>
            <th className="text-right">Exit</th>
            <th className="text-right">P&amp;L</th>
            <th>Strategy</th>
            {showReason && <th>Reason</th>}
          </tr>
        </thead>
        <tbody>
          {trades.map((trade) => (
            <tr key={trade.id}>
              <td className="mono text-xs text-slate-400">{formatDateTime(trade.timestamp)}</td>
              <td>
                <div className="flex items-center gap-2">
                  <span className="mono text-sm font-semibold text-slate-100">{trade.symbol}</span>
                  <span className="hidden max-w-[120px] truncate text-xs text-slate-500 2xl:inline">{trade.instrumentName}</span>
                </div>
                <AddBadge kind={trade.kind} />
              </td>
              <td>
                <Badge variant={trade.side === 'BUY' ? 'up' : 'down'} className="gap-1">
                  {trade.side === 'BUY' ? <ArrowUpRight size={11} /> : <ArrowDownLeft size={11} />}
                  {trade.side}
                </Badge>
              </td>
              <td>
                <Badge variant={statusVariant[trade.status]}>{trade.status}</Badge>
              </td>
              <td className="mono text-right text-slate-300">{formatNumber(trade.quantity, 0)}</td>
              <td className="mono text-right text-slate-300">
                {trade.entryPrice != null ? formatCurrency(trade.entryPrice) : trade.signalPrice != null ? formatCurrency(trade.signalPrice) : '—'}
              </td>
              <td className="mono text-right text-slate-300">{trade.exitPrice != null ? formatCurrency(trade.exitPrice) : '—'}</td>
              <td className={cn('mono text-right font-medium', pnlClass(trade.pnl))}>
                {trade.pnl != null ? (
                  <>
                    <div>{formatCurrency(trade.pnl)}</div>
                    {trade.pnlPct != null && <div className="text-[11px] opacity-80">{formatPct(trade.pnlPct)}</div>}
                  </>
                ) : (
                  <span className="text-slate-600">—</span>
                )}
              </td>
              <td>
                <span className="text-xs text-slate-300">{trade.strategy}</span>
              </td>
              {showReason && (
                <td className="max-w-[180px] whitespace-normal break-words text-xs leading-relaxed text-slate-400" title={trade.reason}>
                  {trade.reason}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AddBadge({ kind }: { kind: TradeRecord['kind'] }) {
  return (
    <span
      className={cn(
        'mt-1 inline-block rounded px-1 py-0 text-[9px] font-semibold uppercase tracking-wider',
        kind === 'SIGNAL' ? 'bg-accent/10 text-accent' : 'bg-slate-700/40 text-slate-400',
      )}
    >
      {kind === 'SIGNAL' ? 'Signal' : 'Paper Trade'}
    </span>
  );
}
