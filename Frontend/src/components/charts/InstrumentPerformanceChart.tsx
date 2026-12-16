import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { InstrumentPerformance } from '@/types';
import { formatPct, formatSignedCurrency } from '@/utils/format';
import { AXIS_COLOR, DOWN_COLOR, GRID_COLOR, UP_COLOR, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme';

export function InstrumentPerformanceChart({ data }: { data: InstrumentPerformance[] }) {
  if (!data.length) {
    return <div className="flex h-full items-center justify-center text-xs text-slate-500">No instrument performance data</div>;
  }
  const sorted = [...data].sort((a, b) => b.returnPct - a.returnPct);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={sorted} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value: number) => `${value.toFixed(0)}%`}
        />
        <YAxis
          type="category"
          dataKey="symbol"
          tick={{ fill: '#cbd5e1', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={52}
        />
        <Tooltip
          cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }}
          contentStyle={tooltipStyle}
          labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle}
          formatter={(value: number, _name: string, item: { payload?: InstrumentPerformance }) => [
            `${formatPct(value)} (${formatSignedCurrency(item.payload?.pnl ?? 0)})`,
            'Return',
          ]}
        />
        <ReferenceLine x={0} stroke="#475569" />
        <Bar dataKey="returnPct" radius={[0, 3, 3, 0]} maxBarSize={16} isAnimationActive={false}>
          {sorted.map((item) => (
            <Cell key={item.symbol} fill={item.returnPct >= 0 ? UP_COLOR : DOWN_COLOR} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
