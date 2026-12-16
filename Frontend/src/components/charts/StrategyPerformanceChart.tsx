import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { StrategyPerformance } from '@/types';
import { formatPct, formatSignedCurrency } from '@/utils/format';
import { AXIS_COLOR, DOWN_COLOR, GRID_COLOR, UP_COLOR, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme';

export function StrategyPerformanceChart({ data }: { data: StrategyPerformance[] }) {
  if (!data.length) {
    return <div className="flex h-full items-center justify-center text-xs text-slate-500">No strategy performance data</div>;
  }
  const sorted = [...data].sort((a, b) => b.pnl - a.pnl);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={sorted} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value: number) => formatSignedCurrency(value, { compact: true })}
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fill: '#cbd5e1', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={112}
        />
        <Tooltip
          cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }}
          contentStyle={tooltipStyle}
          labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle}
          formatter={(value: number, _name: string, item: { payload?: StrategyPerformance }) => [
            `${formatSignedCurrency(value)} · ${formatPct(item.payload?.returnPct ?? 0)} · win rate ${item.payload?.winRate ?? 0}%`,
            'Net P&L',
          ]}
        />
        <ReferenceLine x={0} stroke="#475569" />
        <Bar dataKey="pnl" radius={[0, 3, 3, 0]} maxBarSize={18} isAnimationActive={false}>
          {sorted.map((item) => (
            <Cell key={item.name} fill={item.pnl >= 0 ? UP_COLOR : DOWN_COLOR} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
