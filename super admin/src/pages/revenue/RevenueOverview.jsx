import { useContext, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Calendar,
  CalendarRange,
  TrendingUp,
  Wallet,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { KPICard } from '../../components/dashboard/KPICard';
import { RevenueChart } from '../../components/dashboard/RevenueChart';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import {
  computeRevenueKPIs,
  buildMonthlyRevenueSeries,
  computeRevenueByPlan,
} from '../../services/revenueService';
import { formatCurrency } from '../../utils/formatCurrency';

export function RevenueOverview() {
  const navigate = useNavigate();
  const { transactions = [] } = useContext(AppDataContext);
  const [period, setPeriod] = useState('Last 6 Months');

  const kpis = useMemo(() => computeRevenueKPIs(transactions), [transactions]);
  const series = useMemo(() => buildMonthlyRevenueSeries(transactions), [transactions]);
  const byPlan = useMemo(() => computeRevenueByPlan(transactions), [transactions]);

  return (
    <DashboardLayout
      title="Revenue Overview"
      breadcrumbs={[
        { label: 'Revenue Management', to: '/revenue' },
        { label: 'Overview' },
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <p className="text-sm text-[#8492A6]">
          All metrics are derived directly from actual <strong className="text-[#172B4D]">Successful</strong> subscription transactions.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate('/revenue/import-export')}>
            Import / Export
          </Button>
          <Button variant="primary" iconRight={ArrowRight} onClick={() => navigate('/revenue/analytics')}>
            Full Analytics
          </Button>
        </div>
      </div>

      {/* 8 Required Revenue KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <KPICard title="Today's Revenue" value={formatCurrency(kpis.todayRevenue)} icon={IndianRupee} tone="success" />
        <KPICard title="This Month's Revenue" value={formatCurrency(kpis.monthRevenue)} trend="+14%" icon={Calendar} tone="navy" />
        <KPICard title="Last 6 Months Revenue" value={formatCurrency(kpis.last6MonthsRevenue)} icon={CalendarRange} tone="sky" />
        <KPICard title="This Year's Revenue" value={formatCurrency(kpis.yearRevenue)} icon={TrendingUp} tone="navy" />
        <KPICard title="Total Revenue" value={formatCurrency(kpis.totalRevenue)} icon={Wallet} tone="success" />
        <KPICard
          title="Pending Payments"
          value={formatCurrency(kpis.pendingAmount)}
          subtitle={`${kpis.pendingCount} transaction(s)`}
          icon={Clock}
          tone="warning"
          onClick={() => navigate('/revenue/transactions?status=Pending')}
        />
        <KPICard
          title="Successful Transactions"
          value={kpis.successfulCount}
          subtitle={`Avg ${formatCurrency(kpis.averageSubscriptionValue)}`}
          icon={CheckCircle2}
          tone="success"
          onClick={() => navigate('/revenue/transactions?status=Successful')}
        />
        <KPICard
          title="Failed Transactions"
          value={kpis.failedCount}
          subtitle="Needs follow-up"
          icon={XCircle}
          tone="error"
          onClick={() => navigate('/revenue/transactions?status=Failed')}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8">
          <RevenueChart
            data={period === 'Month' ? series.slice(-2) : series}
            period={period}
            onPeriodChange={setPeriod}
          />
        </div>
        <div className="xl:col-span-4 bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6">
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Revenue by Plan</h3>
          <p className="text-xs text-[#8492A6] mt-0.5 mb-4">Share of successful billing volume</p>
          <div className="space-y-4">
            {byPlan.map((p) => (
              <div key={p.name} className="p-3.5 rounded-[12px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#0B1930]">{p.name} Plan</span>
                  <span className="text-xs font-bold text-[#142B4A] bg-[#EAF6FC] px-2 py-0.5 rounded-full">
                    {p.percentage}%
                  </span>
                </div>
                <p className="text-xl font-bold text-[#0B1930] mt-1.5">{formatCurrency(p.revenue)}</p>
                <p className="text-xs text-[#8492A6] mt-0.5">{p.count} subscription(s) sold</p>
                <div className="h-1.5 w-full bg-[#E7ECF2] rounded-full mt-2.5 overflow-hidden">
                  <div className="h-full bg-[#142B4A] rounded-full" style={{ width: `${p.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
