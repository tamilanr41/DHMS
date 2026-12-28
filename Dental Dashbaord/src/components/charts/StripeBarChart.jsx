import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';

/**
 * Capsule bar chart inspired by the uploaded Quixotic SaaS dashboard reference:
 * subtle diagonal-hatched sky-blue bars for regular periods, solid Deep Navy bar
 * for the highlighted peak/active period.
 */
export function StripeBarChart({
  data = [],
  dataKey = 'appointments',
  labelKey = 'label',
  height = 240,
  valueFormatter = (v) => v,
  unitLabel = 'Appointments',
}) {
  const maxVal = Math.max(...data.map((d) => Number(d[dataKey]) || 0), 0);
  const patternId = `stripe_${dataKey}`;
  const activePatternId = `stripe_active_${dataKey}`;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 14, right: 8, left: -16, bottom: 0 }} barCategoryGap="24%">
          <defs>
            <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#B9DDF2" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="#EAF6FC" strokeWidth="3" />
            </pattern>
            <pattern id={activePatternId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#142B4A" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="#1E3F6B" strokeWidth="2.5" />
            </pattern>
          </defs>
          <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="#EEF2F7" />
          <XAxis
            dataKey={labelKey}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#8492A6', fontSize: 12, fontWeight: 500 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#8492A6', fontSize: 12 }}
            tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
          />
          <Tooltip
            cursor={{ fill: 'rgba(101, 185, 232, 0.08)', radius: 12 }}
            contentStyle={{
              backgroundColor: '#0B1930',
              border: 'none',
              borderRadius: '12px',
              color: '#FFFFFF',
              fontSize: '12px',
              padding: '8px 12px',
              boxShadow: '0 10px 25px rgba(11,25,48,0.2)',
            }}
            itemStyle={{ color: '#EAF6FC' }}
            labelStyle={{ color: '#65B9E8', fontWeight: 600, marginBottom: '2px' }}
            formatter={(val) => [valueFormatter(val), unitLabel]}
          />
          <Bar dataKey={dataKey} radius={[18, 18, 18, 18]} maxBarSize={48}>
            {data.map((entry, idx) => {
              const isPeak = Number(entry[dataKey]) === maxVal && maxVal > 0;
              return (
                <Cell
                  key={`cell-${idx}`}
                  fill={isPeak ? `url(#${activePatternId})` : `url(#${patternId})`}
                />
              );
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
