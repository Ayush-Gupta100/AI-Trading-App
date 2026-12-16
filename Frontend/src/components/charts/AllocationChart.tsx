import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { AllocationSlice } from '@/types';
import { formatCurrency, formatPct } from '@/utils/format';
import { CHART_COLORS, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme';

export function AllocationChart({ data }: { data: AllocationSlice[] }) {
  if (!data.length) {
    return <div className="flex h-full items-center justify-center text-xs text-slate-500">No allocation data</div>;
  }

  return (
    <div className="flex h-full flex-col items-center gap-3 sm:flex-row">
      <div className="h-44 w-full max-w-[190px] sm:h-full sm:w-1/2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="symbol"
              innerRadius="58%"
              outerRadius="86%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((slice, index) => (
                <Cell key={slice.symbol} fill={CHART_COLORS[index % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={tooltipLabelStyle}
              itemStyle={tooltipItemStyle}
              formatter={(value: number, name: string) => [formatCurrency(value), name]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="grid max-h-full w-full flex-1 grid-cols-2 gap-x-4 gap-y-1.5 overflow-y-auto pr-1 text-xs sm:grid-cols-1">
        {data.map((slice, index) => (
          <li key={slice.symbol} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
              />
              <span className="truncate font-medium text-slate-300">{slice.symbol}</span>
            </span>
            <span className="mono shrink-0 text-slate-500">{formatPct(slice.percentage, 1, false)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
