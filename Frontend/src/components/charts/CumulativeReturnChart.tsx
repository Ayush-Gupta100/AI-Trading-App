import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PortfolioSnapshot } from '@/types';
import { formatPct, formatShortDateTime } from '@/utils/format';
import { AXIS_COLOR, GRID_COLOR, UP_COLOR, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme';

export function CumulativeReturnChart({ data }: { data: PortfolioSnapshot[] }) {
  if (!data.length) {
    return <div className="flex h-full items-center justify-center text-xs text-slate-500">No return history available</div>;
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="cumulativeReturnGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={UP_COLOR} stopOpacity={0.28} />
            <stop offset="100%" stopColor={UP_COLOR} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          minTickGap={32}
          tickFormatter={(value: string) => formatShortDateTime(value).split(',')[0] ?? value}
        />
        <YAxis
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={52}
          tickFormatter={(value: number) => `${value.toFixed(0)}%`}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle}
          formatter={(value: number) => [formatPct(value), 'Cumulative return']}
          labelFormatter={(label) => formatShortDateTime(String(label))}
        />
        <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />
        <Area
          type="monotone"
          dataKey="cumulativeReturnPct"
          stroke={UP_COLOR}
          strokeWidth={2}
          fill="url(#cumulativeReturnGradient)"
          activeDot={{ r: 4, strokeWidth: 0, fill: UP_COLOR }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
