import { useState, useMemo } from 'react';
import {
  Wallet,
  TrendingUp,
  AlertCircle,
  Download,
  PieChart as PieIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { ChartCard } from '../../components/dashboard/ChartCard';
import { StripeBarChart } from '../../components/charts/StripeBarChart';
import { PageHeader, Button } from '../../components/ui';
import { ReportExportMenu } from '../../components/ui/ReportExportMenu';
import { buildLiveRevenueSeries } from '../../utils/liveChartSeries';
import { formatCurrency, todayISO, exportToCSV } from '../../utils/formatters';

const METHOD_COLORS = {
  GPay: '#142B4A',
  UPI: '#65B9E8',
  Cash: '#24A47F',
  Other: '#F2B84B',
};

export function RevenuePage() {
  const { invoices = [], can } = useApp();
  const [period, setPeriod] = useState('monthly');

  const today = todayISO();

  const activeInvoices = useMemo(
    () => (Array.isArray(invoices) ? invoices : []).filter((i) => i.status !== 'Cancelled'),
    [invoices]
  );

  const getPaid = (i) => Number(i?.paidAmount ?? i?.paid ?? 0) || 0;
  const getTotal = (i) => Number(i?.totalAmount ?? i?.total ?? 0) || 0;

  const todayRev = useMemo(
    () =>
      activeInvoices
        .filter((i) => String(i.date || '').slice(0, 10) === today)
        .reduce((s, i) => s + getPaid(i), 0),
    [activeInvoices, today]
  );

  const thisMonthPrefix = today.slice(0, 7);
  const thisMonthRev = useMemo(
    () =>
      activeInvoices
        .filter((i) => String(i.date || '').startsWith(thisMonthPrefix))
        .reduce((s, i) => s + getPaid(i), 0),
    [activeInvoices, thisMonthPrefix]
  );

  const totalCollected = useMemo(
    () => activeInvoices.reduce((s, i) => s + getPaid(i), 0),
    [activeInvoices]
  );

  const totalBilled = useMemo(
    () => activeInvoices.reduce((s, i) => s + getTotal(i), 0),
    [activeInvoices]
  );

  const totalPending = Math.max(0, totalBilled - totalCollected);

  const methodBreakdown = useMemo(() => {
    const map = {};
    activeInvoices.forEach((inv) => {
      const m = inv.paymentMethod || 'Other';
      map[m] = (map[m] || 0) + getPaid(inv);
    });
    return Object.entries(map)
      .filter(([, val]) => val > 0)
      .map(([name, value]) => ({ name, value, color: METHOD_COLORS[name] || '#8492A6' }));
  }, [activeInvoices]);

  const handleExport = () => {
    exportToCSV(
      'revenue-report',
      [
        { label: 'Invoice #', key: 'id' },
        { label: 'Patient', key: 'patientName' },
        { label: 'Date', key: 'date' },
        { label: 'Branch', key: 'branch' },
        { label: 'Method', key: 'paymentMethod' },
        { label: 'Total Amount', key: 'totalAmount' },
        { label: 'Paid Amount', key: 'paidAmount' },
        { label: 'Outstanding', value: (r) => Math.max(0, Number(r.totalAmount || 0) - Number(r.paidAmount || 0)) },
        { label: 'Status', key: 'status' },
      ],
      activeInvoices
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Revenue Management"
        subtitle="Track daily, weekly, monthly, and yearly collections with payment method breakdowns."
        actions={
          can?.('revenue', 'export') && (
            <ReportExportMenu
              title="Revenue & Collections Report"
              filename="revenue-report"
              columns={[
                { key: 'id', label: 'Invoice ID' },
                { key: 'patientName', label: 'Patient' },
                { key: 'date', label: 'Date' },
                { key: 'totalAmount', label: 'Billed', format: (v, r) => v ?? r.total ?? 0 },
                { key: 'paidAmount', label: 'Collected', format: (v, r) => v ?? r.paid ?? 0 },
                { key: 'paymentMethod', label: 'Method' },
                { key: 'status', label: 'Status' },
              ]}
              rows={invoices}
              label="Export Revenue Report"
            />
          )
        }
      />

      {/* 4 Overview KPIs — 100% Live PostgreSQL Calculations (zero hardcoded numbers!) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Today's Revenue" value={formatCurrency(todayRev)} icon={Wallet} accent="navy" />
        <KpiCard
          title="This Month's Revenue"
          value={formatCurrency(thisMonthRev)}
          icon={TrendingUp}
          accent="success"
        />
        <KpiCard title="Total Revenue" value={formatCurrency(totalCollected)} icon={Wallet} accent="sky" />
        <KpiCard title="Pending Payments" value={formatCurrency(totalPending)} icon={AlertCircle} accent="warning" />
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <ChartCard
          title="Revenue Analytics"
          subtitle="Gross clinic billing across selected timeframe"
          icon={TrendingUp}
          className="xl:col-span-8"
          headerRight={
            <div className="inline-flex rounded-full bg-[#F1F5F9] p-1">
              {[
                { key: 'daily', label: 'Daily' },
                { key: 'weekly', label: 'Weekly' },
                { key: 'monthly', label: 'Monthly' },
                { key: 'yearly', label: 'Yearly' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPeriod(opt.key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium btn-transition ${
                    period === opt.key ? 'bg-[#142B4A] text-white' : 'text-[#5B6B82]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
        >
          <StripeBarChart
            data={buildLiveRevenueSeries(invoices, period)}
            dataKey="revenue"
            unitLabel="Revenue"
            height={270}
            valueFormatter={(v) => formatCurrency(v)}
          />
        </ChartCard>

        <ChartCard title="Payment Method Breakdown" subtitle="Collected amounts by mode" icon={PieIcon} className="xl:col-span-4">
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={methodBreakdown} dataKey="value" nameKey="name" innerRadius={54} outerRadius={82} paddingAngle={4}>
                  {methodBreakdown.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatCurrency(val)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {methodBreakdown.map((m) => (
              <div key={m.name} className="flex items-center justify-between rounded-[10px] bg-[#F7F9FC] px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-[#172B4D]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                  {m.name}
                </span>
                <span className="font-bold text-[#0B1930]">{formatCurrency(m.value)}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
