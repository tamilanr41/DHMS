import { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatCurrency';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const current = payload.find((p) => p.dataKey === 'revenue');
  const prev = payload.find((p) => p.dataKey === 'previousRevenue');
  return (
    <div className="bg-[#0B1930] text-white rounded-[12px] px-3.5 py-2.5 shadow-xl border border-white/10 text-xs">
      <p className="font-semibold text-[#65B9E8] mb-1">{label}</p>
      {current && (
        <p className="flex items-center justify-between gap-4">
          <span className="text-white/75">Revenue:</span>
          <span className="font-bold">{formatCurrency(current.value)}</span>
        </p>
      )}
      {prev && (
        <p className="flex items-center justify-between gap-4 mt-0.5">
          <span className="text-white/75">Previous:</span>
          <span className="font-medium text-white/90">{formatCurrency(prev.value)}</span>
        </p>
      )}
    </div>
  );
}

export function RevenueChart({
  data = [],
  period = 'Last 6 Months',
  onPeriodChange,
  title = 'Revenue Overview',
  subtitle = 'Subscription payments collected over time',
  height = 280,
}) {
  const totalRevenue = useMemo(
    () => data.reduce((sum, item) => sum + Number(item.revenue || 0), 0),
    [data]
  );

  const prevTotal = useMemo(
    () => data.reduce((sum, item) => sum + Number(item.previousRevenue || 0), 0),
    [data]
  );

  const growthPct = prevTotal > 0 ? Math.round(((totalRevenue - prevTotal) / prevTotal) * 100) : 0;

  return (
    <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
        <div>
          <h3 className="text-[16px] font-semibold text-[#0B1930]">{title}</h3>
          <p className="text-[12.5px] text-[#8492A6] mt-0.5">{subtitle}</p>
          <div className="flex items-baseline gap-2.5 mt-2.5">
            <span className="text-[26px] font-bold text-[#0B1930] tracking-tight">
              {formatCurrency(totalRevenue)}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                growthPct >= 0
                  ? 'bg-[#E9F7F2] text-[#1E8768]'
                  : 'bg-[#FDEEEF] text-[#C64B50]'
              }`}
            >
              {growthPct >= 0 ? '+' : ''}
              {growthPct}% vs prev.
            </span>
          </div>
        </div>

        {onPeriodChange && (
          <div className="inline-flex bg-[#F7F9FC] p-1 rounded-[10px] border border-[#E7ECF2] self-start">
            {['Month', 'Last 6 Months', 'Year'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onPeriodChange(opt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[8px] transition-colors cursor-pointer whitespace-nowrap ${
                  period === opt
                    ? 'bg-[#142B4A] text-white shadow-xs'
                    : 'text-[#8492A6] hover:text-[#172B4D]'
                }`}
              >
                {opt === 'Last 6 Months' ? '6M' : opt}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="dentflowRevFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#65B9E8" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#65B9E8" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" vertical={false} />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#8492A6', fontSize: 12 }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#8492A6', fontSize: 12 }}
              tickFormatter={(v) => formatCompactCurrency(v)}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="previousRevenue"
              stroke="#CBD5E1"
              strokeWidth={1.75}
              strokeDasharray="4 4"
              fill="none"
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="#142B4A"
              strokeWidth={2.5}
              fill="url(#dentflowRevFill)"
              activeDot={{ r: 6, fill: '#65B9E8', stroke: '#142B4A', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
