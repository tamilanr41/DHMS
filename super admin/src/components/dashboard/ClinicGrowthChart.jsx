import { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

const MONTHLY_GROWTH = [
  { name: 'Jul', registered: 4, approved: 3, rejected: 1, active: 7 },
  { name: 'Aug', registered: 6, approved: 5, rejected: 1, active: 8 },
  { name: 'Sep', registered: 5, approved: 4, rejected: 0, active: 9 },
  { name: 'Oct', registered: 7, approved: 5, rejected: 1, active: 10 },
  { name: 'Nov', registered: 8, approved: 6, rejected: 1, active: 12 },
  { name: 'Dec', registered: 9, approved: 6, rejected: 1, active: 13 },
];

const YEARLY_GROWTH = [
  { name: '2023', registered: 18, approved: 15, rejected: 2, active: 14 },
  { name: '2024', registered: 36, approved: 31, rejected: 3, active: 28 },
  { name: '2025', registered: 58, approved: 49, rejected: 5, active: 45 },
  { name: '2026', registered: 82, approved: 68, rejected: 7, active: 61 },
];

export function ClinicGrowthChart({ height = 270 }) {
  const [mode, setMode] = useState('monthly');
  const chartData = mode === 'monthly' ? MONTHLY_GROWTH : YEARLY_GROWTH;

  return (
    <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Clinic Growth</h3>
          <p className="text-[12.5px] text-[#8492A6] mt-0.5">
            Registrations, approvals, rejections & active clinics (sample trend)
          </p>
        </div>
        <div className="inline-flex bg-[#F7F9FC] p-1 rounded-[10px] border border-[#E7ECF2] self-start">
          <button
            type="button"
            onClick={() => setMode('monthly')}
            className={`px-3 py-1 text-xs font-medium rounded-[8px] cursor-pointer ${
              mode === 'monthly' ? 'bg-[#142B4A] text-white' : 'text-[#8492A6] hover:text-[#172B4D]'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setMode('yearly')}
            className={`px-3 py-1 text-xs font-medium rounded-[8px] cursor-pointer ${
              mode === 'yearly' ? 'bg-[#142B4A] text-white' : 'text-[#8492A6] hover:text-[#172B4D]'
            }`}
          >
            Yearly
          </button>
        </div>
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" vertical={false} />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#8492A6', fontSize: 12 }}
            />
            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8492A6', fontSize: 12 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0B1930',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '12px',
              }}
            />
            <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            <Bar dataKey="registered" name="Registered" fill="#65B9E8" radius={[6, 6, 0, 0]} maxBarSize={18} />
            <Bar dataKey="approved" name="Approved" fill="#24A47F" radius={[6, 6, 0, 0]} maxBarSize={18} />
            <Bar dataKey="active" name="Active" fill="#142B4A" radius={[6, 6, 0, 0]} maxBarSize={18} />
            <Bar dataKey="rejected" name="Rejected" fill="#E56B70" radius={[6, 6, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
