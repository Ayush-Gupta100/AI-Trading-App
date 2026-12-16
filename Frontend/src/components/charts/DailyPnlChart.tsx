import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PortfolioSnapshot } from '@/types';
import { formatSignedCurrency, formatShortDateTime } from '@/utils/format';
import { AXIS_COLOR, DOWN_COLOR, GRID_COLOR, UP_COLOR, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme';

export function DailyPnlChart({ data }: { data: PortfolioSnapshot[] }) {
  if (!data.length) {
    return <div className="flex h-full items-center justify-center text-xs text-slate-500">No daily P&L data</div>;
  }
  const recent = data.slice(-30);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={recent} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          minTickGap={28}
          tickFormatter={(value: string) => formatShortDateTime(value).split(',')[0] ?? value}
        />
        <YAxis
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={58}
          tickFormatter={(value: number) => formatSignedCurrency(value, { compact: true })}
        />
        <Tooltip
          cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }}
          contentStyle={tooltipStyle}
          labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle}
          formatter={(value: number) => [formatSignedCurrency(value), 'Daily P&L']}
          labelFormatter={(label) => formatShortDateTime(String(label))}
        />
        <ReferenceLine y={0} stroke="#334155" />
        <Bar dataKey="dailyPnl" radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false}>
          {recent.map((entry) => (
            <Cell key={entry.date} fill={entry.dailyPnl >= 0 ? UP_COLOR : DOWN_COLOR} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
