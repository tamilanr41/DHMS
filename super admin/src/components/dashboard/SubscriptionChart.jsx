import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';

const SEGMENTS = [
  { key: 'Free Trial', color: '#65B9E8' },
  { key: 'Monthly', color: '#142B4A' },
  { key: 'Half-Yearly', color: '#24A47F' },
  { key: 'Yearly', color: '#0B1930' },
  { key: 'Expired', color: '#E56B70' },
];

export function SubscriptionChart({
  subscriptions = [],
  title = 'Subscription Distribution',
  subtitle = 'Active plans, free trials & expired clinics',
}) {
  const counts = SEGMENTS.map((seg) => {
    let value = 0;
    if (seg.key === 'Free Trial') {
      value = subscriptions.filter((s) => s.status === 'Free Trial').length;
    } else if (seg.key === 'Expired') {
      value = subscriptions.filter((s) => s.status === 'Expired').length;
    } else {
      value = subscriptions.filter((s) => s.status === 'Active' && s.planName === seg.key).length;
    }
    return { name: seg.key === 'Half-Yearly' ? '6 Months' : seg.key, value, color: seg.color };
  });

  const total = counts.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(11,25,48,0.025)] flex flex-col">
      <div>
        <h3 className="text-[16px] font-semibold text-[#0B1930]">{title}</h3>
        <p className="text-[12.5px] text-[#8492A6] mt-0.5">{subtitle}</p>
      </div>

      <div className="relative h-[210px] w-full my-3">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={counts}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={84}
              paddingAngle={3}
              stroke="none"
            >
              {counts.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#0B1930',
                border: 'none',
                borderRadius: '10px',
                color: '#fff',
                fontSize: '12px',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[24px] font-bold text-[#0B1930] leading-none">{total}</span>
          <span className="text-[11px] font-medium text-[#8492A6] mt-1">Total Plans</span>
        </div>
      </div>

      <div className="space-y-2 mt-1">
        {counts.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.name} className="flex items-center justify-between text-[13px]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-[#172B4D] font-medium truncate">{item.name}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs text-[#8492A6]">{pct}%</span>
                <span className="font-semibold text-[#0B1930] w-5 text-right">{item.value}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
