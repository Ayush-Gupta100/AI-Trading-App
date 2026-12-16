import { ArrowDownRight, ArrowUpRight, Briefcase } from 'lucide-react';
import type { Holding } from '@/types';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { cn } from '@/utils/cn';
import { formatCurrency, formatNumber, formatPct, pnlClass } from '@/utils/format';

const categoryVariant: Record<Holding['category'], BadgeVariant> = {
  stock: 'info',
  etf: 'violet',
  index: 'warn',
};

const categoryLabel: Record<Holding['category'], string> = {
  stock: 'Stock',
  etf: 'ETF',
  index: 'Index',
};

export function HoldingsTable({ holdings, compact }: { holdings: Holding[]; compact?: boolean }) {
  if (!holdings.length) {
    return <EmptyState title="No open positions" description="Holdings will appear here once the algorithm executes paper trades." icon={<Briefcase size={20} />} />;
  }

  const totals = holdings.reduce(
    (acc, row) => ({
      invested: acc.invested + row.investedValue,
      value: acc.value + row.currentValue,
      pnl: acc.pnl + row.unrealizedPnl,
    }),
    { invested: 0, value: 0, pnl: 0 },
  );

  return (
    <div className="table-shell">
      <table className={cn('data-table', compact && 'compact')}>
        <thead>
          <tr>
            <th>Instrument</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Avg Buy</th>
            <th className="text-right">Market Price</th>
            <th className="text-right">Invested</th>
            <th className="text-right">Market Value</th>
            <th className="text-right">Unrealized P&amp;L</th>
            <th className="text-right">P&amp;L %</th>
          </tr>
        </thead>
        <tbody>
          {holdings.map((row) => (
            <tr key={row.symbol}>
              <td>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-lg border border-terminal-700 bg-terminal-900 font-mono text-[10px] font-bold text-accent">
                    {row.symbol.replace('^', '').slice(0, 4)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">{row.name}</p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="mono text-[11px] text-slate-500">{row.symbol}</span>
                      <Badge variant={categoryVariant[row.category]} className="px-1.5 py-0 text-[9px]">
                        {categoryLabel[row.category]}
                      </Badge>
                    </div>
                  </div>
                </div>
              </td>
              <td className="mono text-right text-slate-200">{formatNumber(row.quantity, 0)}</td>
              <td className="mono text-right">{formatCurrency(row.avgBuyPrice)}</td>
              <td className="text-right">
                <div className="mono text-slate-100">{formatCurrency(row.currentPrice)}</div>
                {row.dayChangePct !== undefined && (
                  <div className={cn('mono text-[11px]', pnlClass(row.dayChangePct))}>{formatPct(row.dayChangePct)}</div>
                )}
              </td>
              <td className="mono text-right text-slate-400">{formatCurrency(row.investedValue)}</td>
              <td className="mono text-right font-medium text-slate-100">{formatCurrency(row.currentValue)}</td>
              <td className={cn('mono text-right font-medium', pnlClass(row.unrealizedPnl))}>
                <span className="inline-flex items-center justify-end gap-0.5">
                  {row.unrealizedPnl >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                  {formatCurrency(Math.abs(row.unrealizedPnl))}
                </span>
              </td>
              <td className={cn('mono text-right font-medium', pnlClass(row.unrealizedPnlPct))}>
                {formatPct(row.unrealizedPnlPct)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-terminal-700/70 bg-terminal-900/40">
            <td className="px-3 py-2.5 pl-4 text-xs font-semibold uppercase tracking-wider text-slate-500 sm:pl-5" colSpan={4}>
              Total — {holdings.length} positions
            </td>
            <td className="mono px-3 py-2.5 text-right text-slate-300">{formatCurrency(totals.invested)}</td>
            <td className="mono px-3 py-2.5 text-right font-semibold text-slate-100">{formatCurrency(totals.value)}</td>
            <td className={cn('mono px-3 py-2.5 text-right font-semibold', pnlClass(totals.pnl))}>
              {formatCurrency(totals.pnl)}
            </td>
            <td className={cn('mono px-3 py-2.5 pr-4 text-right font-semibold sm:pr-5', pnlClass(totals.pnl))}>
              {formatPct(totals.invested > 0 ? (totals.pnl / totals.invested) * 100 : 0)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
