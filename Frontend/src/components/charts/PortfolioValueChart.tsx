import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PortfolioSnapshot } from '@/types';
import { formatCurrency, formatShortDateTime } from '@/utils/format';
import { ACCENT_COLOR, AXIS_COLOR, GRID_COLOR, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme';

interface Props {
  data: PortfolioSnapshot[];
}

export function PortfolioValueChart({ data }: Props) {
  if (!data.length) return <NoData />;
  const values = data.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max(500, (max - min) * 0.12);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="portfolioValueGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={ACCENT_COLOR} stopOpacity={0.32} />
            <stop offset="100%" stopColor={ACCENT_COLOR} stopOpacity={0} />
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
          domain={[Math.floor((min - pad) / 100) * 100, Math.ceil((max + pad) / 100) * 100]}
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={62}
          tickFormatter={(value: number) => formatCurrency(value, { compact: true, decimals: 0 })}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle}
          formatter={(value: number) => [formatCurrency(value), 'Portfolio value']}
          labelFormatter={(label) => formatShortDateTime(String(label))}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={ACCENT_COLOR}
          strokeWidth={2}
          fill="url(#portfolioValueGradient)"
          activeDot={{ r: 4, strokeWidth: 0, fill: ACCENT_COLOR }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function NoData() {
  return <div className="flex h-full items-center justify-center text-xs text-slate-500">No portfolio history available</div>;
}
