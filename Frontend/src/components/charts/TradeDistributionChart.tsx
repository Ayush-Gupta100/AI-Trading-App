import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TradeDistributionItem } from '@/types';
import { AXIS_COLOR, CHART_COLORS, GRID_COLOR, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme';

export function TradeDistributionChart({ data }: { data: TradeDistributionItem[] }) {
  if (!data.length) {
    return <div className="flex h-full items-center justify-center text-xs text-slate-500">No trade distribution data</div>;
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          interval={0}
          tickFormatter={(value: string) => value.replace('Executed ', '')}
        />
        <YAxis allowDecimals={false} tick={{ fill: AXIS_COLOR, fontSize: 11 }} tickLine={false} axisLine={false} width={32} />
        <Tooltip
          cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }}
          contentStyle={tooltipStyle}
          labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle}
          formatter={(value: number) => [value, 'Count']}
        />
        <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={42} isAnimationActive={false}>
          {data.map((entry, index) => (
            <Cell key={entry.label} fill={CHART_COLORS[index % CHART_COLORS.length]} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
