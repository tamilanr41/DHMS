import { useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  CheckCircle2,
  Clock,
  AlertOctagon,
  Calendar,
  CalendarRange,
  Crown,
  Plus,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { KPICard } from '../../components/dashboard/KPICard';
import { SubscriptionChart } from '../../components/dashboard/SubscriptionChart';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { computeSubscriptionKPIs } from '../../services/subscriptionService';

export function SubscriptionOverview() {
  const navigate = useNavigate();
  const { subscriptions = [], plans = [] } = useContext(AppDataContext);
  const kpis = useMemo(() => computeSubscriptionKPIs(subscriptions), [subscriptions]);

  const planBarData = useMemo(
    () =>
      plans.map((p) => ({
        name: p.name,
        active: subscriptions.filter((s) => s.planId === p.id && s.status !== 'Expired').length,
        expired: subscriptions.filter((s) => s.planId === p.id && s.status === 'Expired').length,
      })),
    [plans, subscriptions]
  );

  return (
    <DashboardLayout
      title="Subscription Overview"
      breadcrumbs={[
        { label: 'Subscription Management', to: '/subscriptions' },
        { label: 'Overview' },
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <p className="text-sm text-[#8492A6]">
          Live snapshot of clinic subscriptions, trial conversions, and renewal health.
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate('/subscriptions/plans')}>
            Manage Plans
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => navigate('/subscriptions/plans/create')}>
            Create Plan
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard title="Total Subscriptions" value={kpis.total} icon={Layers} tone="navy" onClick={() => navigate('/subscriptions/active')} />
        <KPICard title="Active Subscriptions" value={kpis.active} icon={CheckCircle2} tone="success" onClick={() => navigate('/subscriptions/active')} />
        <KPICard title="Free Trial Subscriptions" value={kpis.freeTrial} icon={Clock} tone="sky" onClick={() => navigate('/subscriptions/trials')} />
        <KPICard title="Expired Subscriptions" value={kpis.expired} icon={AlertOctagon} tone="error" onClick={() => navigate('/subscriptions/expired')} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <KPICard title="Monthly Subscriptions" value={kpis.monthly} subtitle="1-month billing cycle" icon={Calendar} tone="navy" />
        <KPICard title="6-Month Subscriptions" value={kpis.halfYearly} subtitle="Half-yearly billing cycle" icon={CalendarRange} tone="success" />
        <KPICard title="Yearly Subscriptions" value={kpis.yearly} subtitle="Annual enterprise cycle" icon={Crown} tone="sky" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5">
          <SubscriptionChart subscriptions={subscriptions} />
        </div>
        <div className="xl:col-span-7 bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Subscriptions by Plan</h3>
          <p className="text-[12.5px] text-[#8492A6] mt-0.5 mb-4">
            Active vs expired count across configured subscription tiers
          </p>
          <div className="h-[280px] w-full">
            <ResponsiveContainer>
              <BarChart data={planBarData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#8492A6', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8492A6', fontSize: 12 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B1930', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="active" name="Active / Trial" fill="#142B4A" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="expired" name="Expired" fill="#E56B70" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
