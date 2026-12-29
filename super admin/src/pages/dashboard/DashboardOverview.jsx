import { useContext, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  AlertOctagon,
  Users,
  IndianRupee,
  FileClock,
  HeadphonesIcon,
  ArrowRight,
  Eye,
  Check,
  FileSpreadsheet,
  FileText,
  Megaphone,
  ShieldAlert,
  Activity,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { KPICard } from '../../components/dashboard/KPICard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import {
  computeRevenueKPIs,
  buildMonthlyRevenueSeries,
  buildQuarterlyRevenueSeries,
} from '../../services/revenueService';
import { getExpiringTrials } from '../../services/subscriptionService';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/dateUtils';

function buildLiveClinicRequestSeries(requests = [], clinics = [], granularity = 'monthly') {
  const now = new Date();
  if (granularity === 'yearly') {
    const currentYear = now.getFullYear();
    const years = [currentYear - 3, currentYear - 2, currentYear - 1, currentYear];
    return years.map((y) => {
      const prefix = String(y);
      const yReqs = requests.filter((r) => String(r.submittedDate || r.createdAt || '').startsWith(prefix));
      const yClinics = clinics.filter((c) => String(c.registrationDate || '').startsWith(prefix));
      return {
        period: prefix,
        registrations: yReqs.length,
        approvals: yReqs.filter((r) => r.requestStatus === 'Approved').length,
        rejections: yReqs.filter((r) => r.requestStatus === 'Rejected').length,
        activeClinics: yClinics.filter((c) => c.status === 'Active' || c.status === 'Free Trial').length,
      };
    });
  }

  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleDateString('en-IN', { month: 'short' }),
    });
  }
  return months.map((m) => {
    const mReqs = requests.filter((r) => String(r.submittedDate || r.createdAt || '').startsWith(m.key));
    const mClinics = clinics.filter((c) => String(c.registrationDate || '').startsWith(m.key));
    return {
      period: m.label,
      registrations: mReqs.length,
      approvals: mReqs.filter((r) => r.requestStatus === 'Approved').length,
      rejections: mReqs.filter((r) => r.requestStatus === 'Rejected').length,
      activeClinics: mClinics.filter((c) => c.status === 'Active' || c.status === 'Free Trial').length,
    };
  });
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function downloadExcelXls(sheetName, headers, rows, filename) {
  if (!Array.isArray(rows) || rows.length === 0) return;

  const headerCells = headers
    .map((h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('');

  const bodyRows = rows
    .map((row) => {
      const cells = row
        .map((v) => {
          const isNum = typeof v === 'number' && Number.isFinite(v);
          const type = isNum ? 'Number' : 'String';
          return `<Cell><Data ss:Type="${type}">${escapeXml(v)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#142B4A" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="${escapeXml(sheetName.slice(0, 31))}">
    <Table>
      <Row>${headerCells}</Row>
      ${bodyRows}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.replace(/\.csv$/i, '.xls'));
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportChartPdf(title, subtitle, periodLabel, headers, rows) {
  const win = window.open('', '_blank', 'width=900,height=650');
  if (!win) return;
  const tableRows = rows
    .map((r) => `<tr>${r.map((c) => `<td>${escapeXml(c)}</td>`).join('')}</tr>`)
    .join('');

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${escapeXml(title)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #0B1930; }
          h1 { margin: 0 0 4px; font-size: 20px; }
          p { margin: 0 0 18px; color: #64748B; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th, td { border: 1px solid #E2E8F0; padding: 10px 12px; text-align: left; }
          th { background: #F8FAFC; font-weight: 600; }
        </style>
      </head>
      <body>
        <h1>${escapeXml(title)} — ${escapeXml(periodLabel)}</h1>
        <p>${escapeXml(subtitle)}</p>
        <table>
          <thead><tr>${headers.map((h) => `<th>${escapeXml(h)}</th>`).join('')}</tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
}

function RevenueOverviewSection({ data = [], period, onPeriodChange }) {
  const total = data.reduce((sum, item) => sum + Number(item.revenue || 0), 0);

  const handleExportExcel = () => {
    downloadExcelXls(
      'Revenue Overview',
      ['Period', 'Revenue', 'Previous Revenue'],
      data.map((d) => [d.name, Number(d.revenue || 0), Number(d.previousRevenue || 0)]),
      `revenue-overview-${period.toLowerCase().replace(/\s+/g, '-')}.xls`
    );
  };

  const handleExportPdf = () => {
    exportChartPdf(
      'Revenue Overview',
      'Subscription payments collected over time',
      period,
      ['Period', 'Revenue', 'Previous Revenue'],
      data.map((d) => [d.name, formatCurrency(d.revenue), formatCurrency(d.previousRevenue)])
    );
  };

  return (
    <section className="w-full mb-6 bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Revenue Overview</h3>
          <p className="text-xs text-[#8492A6] mt-0.5">Subscription payments collected over time</p>
          <div className="flex items-center gap-2.5 mt-2">
            <span className="text-2xl font-bold text-[#0B1930]">{formatCurrency(total)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[#E7ECF2] bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#142B4A] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#24A47F]" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[#E7ECF2] bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#142B4A] transition-colors cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#E56B70]" />
            Export PDF
          </button>

          <div className="inline-flex rounded-[10px] bg-[#F7F9FC] p-1 border border-[#E7ECF2]">
            {[
              { key: 'Month', label: 'Month' },
              { key: 'Last 6 Months', label: '6M' },
              { key: 'Year', label: 'Year' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onPeriodChange?.(tab.key)}
                className={`px-3 py-1 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                  period === tab.key
                    ? 'bg-[#142B4A] text-white'
                    : 'text-[#64748B] hover:text-[#0B1930]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-[270px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#65B9E8" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#65B9E8" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={{ stroke: '#E7ECF2' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `₹${Math.round(v / 1000)}K`}
            />
            <Tooltip
              formatter={(value) => formatCurrency(value)}
              contentStyle={{
                backgroundColor: '#0B1930',
                border: 'none',
                borderRadius: '10px',
                color: '#fff',
                fontSize: '12px',
              }}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              name="Revenue"
              stroke="#142B4A"
              strokeWidth={2.5}
              fill="url(#revenueFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function ClinicRequestAnalyticsSection({ requests = [], clinics = [], onNavigateRequests }) {
  const [granularity, setGranularity] = useState('monthly');
  const chartData = useMemo(
    () => buildLiveClinicRequestSeries(requests, clinics, granularity),
    [requests, clinics, granularity]
  );

  const handleGranularityClick = (next) => {
    setGranularity(next);
    onNavigateRequests?.(`/clinics/requests?period=${next}`);
  };

  const handleExportExcel = () => {
    downloadExcelXls(
      'Clinic Requests',
      [
        granularity === 'yearly' ? 'Year' : 'Month',
        'Registrations',
        'Approvals',
        'Rejections',
        'Active Clinics',
      ],
      chartData.map((d) => [
        d.period,
        Number(d.registrations || 0),
        Number(d.approvals || 0),
        Number(d.rejections || 0),
        Number(d.activeClinics || 0),
      ]),
      `clinic-request-analytics-${granularity}.xls`
    );
  };

  const handleExportPdf = () => {
    exportChartPdf(
      'Clinic Request Analytics',
      'Registrations, approvals, rejections & active clinics (sample trend)',
      granularity === 'yearly' ? 'Yearly' : 'Monthly',
      [
        granularity === 'yearly' ? 'Year' : 'Month',
        'Registrations',
        'Approvals',
        'Rejections',
        'Active Clinics',
      ],
      chartData.map((d) => [d.period, d.registrations, d.approvals, d.rejections, d.activeClinics])
    );
  };

  return (
    <section className="w-full mb-6 bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Clinic Request Analytics</h3>
          <p className="text-xs text-[#8492A6] mt-0.5">
            Live registrations, approvals, rejections &amp; active clinics from database
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[#E7ECF2] bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#142B4A] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#24A47F]" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[#E7ECF2] bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#142B4A] transition-colors cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#E56B70]" />
            Export PDF
          </button>

          <div className="inline-flex rounded-[10px] bg-[#F7F9FC] p-1 border border-[#E7ECF2]">
            <button
              type="button"
              onClick={() => handleGranularityClick('monthly')}
              className={`px-3 py-1 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                granularity === 'monthly'
                  ? 'bg-[#142B4A] text-white'
                  : 'text-[#64748B] hover:text-[#0B1930]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => handleGranularityClick('yearly')}
              className={`px-3 py-1 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                granularity === 'yearly'
                  ? 'bg-[#142B4A] text-white'
                  : 'text-[#64748B] hover:text-[#0B1930]'
              }`}
            >
              Yearly
            </button>
          </div>
        </div>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" vertical={false} />
            <XAxis
              dataKey="period"
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={{ stroke: '#E7ECF2' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0B1930',
                border: 'none',
                borderRadius: '10px',
                color: '#fff',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            <Bar dataKey="registrations" name="Registrations" fill="#65B9E8" radius={[6, 6, 0, 0]} />
            <Bar dataKey="approvals" name="Approvals" fill="#24A47F" radius={[6, 6, 0, 0]} />
            <Bar dataKey="rejections" name="Rejections" fill="#E56B70" radius={[6, 6, 0, 0]} />
            <Bar dataKey="activeClinics" name="Active Clinics" fill="#142B4A" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function DashboardOverview() {
  const navigate = useNavigate();
  const data = useContext(AppDataContext);
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const [period, setPeriod] = useState('Last 6 Months');
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastForm, setBroadcastForm] = useState({ title: 'Platform Notice', message: '', active: true });
  const [expiryRunning, setExpiryRunning] = useState(false);

  const {
    clinics = [],
    requests = [],
    subscriptions = [],
    transactions = [],
    tickets = [],
    platformSummary = {},
    platformSettings = {},
    systemHealth = null,
    approveClinicRequest,
    runExpiryCheck,
    updatePlatformSettings,
  } = data || {};

  // MNC SaaS Metrics: live MRR, ARR, Trial -> Paid Conversion %
  const saasMetrics = useMemo(() => {
    let mrr = 0;
    subscriptions.forEach((s) => {
      if (s.status !== 'Active') return;
      const amt = Number(s.billingAmount || 0);
      if (s.planId === 'PLAN-YEARLY') mrr += amt / 12;
      else if (s.planId === 'PLAN-HALF-YEARLY') mrr += amt / 6;
      else mrr += amt;
    });
    mrr = Math.round(mrr);
    const arr = mrr * 12;
    const paidCount = subscriptions.filter((s) => s.status === 'Active' && Number(s.billingAmount || 0) > 0).length;
    const totalCount = subscriptions.length || 1;
    const conversionPct = Math.round((paidCount / totalCount) * 100);
    return { mrr, arr, conversionPct };
  }, [subscriptions]);

  const handleRunExpiry = async () => {
    if (!runExpiryCheck) return;
    setExpiryRunning(true);
    await runExpiryCheck();
    setExpiryRunning(false);
  };

  const handleSaveBroadcast = async (e) => {
    e.preventDefault();
    await updatePlatformSettings?.({
      broadcastAnnouncement: {
        title: broadcastForm.title.trim() || 'ZNS Announcement',
        message: broadcastForm.message.trim(),
        active: broadcastForm.active && Boolean(broadcastForm.message.trim()),
        updatedAt: new Date().toISOString(),
      },
    });
    setBroadcastOpen(false);
  };

  const revKPIs = useMemo(() => computeRevenueKPIs(transactions), [transactions]);
  const revSeries = useMemo(() => {
    const base = buildMonthlyRevenueSeries(transactions);
    if (period === 'Month') return base.slice(-2);
    if (period === 'Year') {
      return buildQuarterlyRevenueSeries(transactions);
    }
    return base;
  }, [transactions, period]);

  const expiringTrials = useMemo(() => getExpiringTrials(subscriptions, 7), [subscriptions]);

  const activeClinicsCount = clinics.filter((c) => c.status === 'Active').length;
  const trialClinicsCount = clinics.filter((c) => c.status === 'Free Trial').length;
  const expiredClinicsCount = clinics.filter((c) => c.status === 'Expired').length;
  const totalClinicMembers =
    Number(platformSummary.totalMembers || 0) ||
    clinics.reduce((sum, c) => sum + Number(c.membersCount || 0), 0);
  const totalPatientsAcrossNetwork = Number(platformSummary.totalPatients || 0);
  const totalAppointmentsAcrossNetwork = Number(platformSummary.totalAppointments || 0);
  const totalClinicRevenueAcrossNetwork = Number(platformSummary.totalClinicRevenue || 0);
  const pendingRequests = requests.filter(
    (r) =>
      r.requestStatus === 'Pending' ||
      r.requestStatus === 'Under Review' ||
      r.requestStatus === 'Documents Required'
  );
  const pendingTickets = tickets.filter(
    (t) => t.status !== 'Resolved' && t.status !== 'Closed'
  );

  return (
    <DashboardLayout
      title="Dashboard Overview"
      breadcrumbs={[{ label: 'Dashboard' }]}
      showDateFilter
      dateRangeValue={period}
      onDateRangeChange={setPeriod}
    >
      <div className="bg-white rounded-[18px] border border-[#E7ECF2] p-5 sm:p-6 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#65B9E8]">
            Welcome back, {user?.name || 'Super Admin'}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0B1930] mt-1">
            Platform Health &amp; Dental Network Command
          </h2>
          <p className="text-sm text-[#8492A6] mt-1 max-w-2xl">
            Monitor registered dental clinics, verify onboarding requests, and track subscription revenue in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            onClick={handleRunExpiry}
            disabled={expiryRunning}
            icon={ShieldAlert}
          >
            {expiryRunning ? 'Checking…' : 'Run Expiry Check'}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const cur = platformSettings.broadcastAnnouncement || {};
              setBroadcastForm({
                title: cur.title || 'Platform Notice',
                message: cur.message || '',
                active: cur.active !== false,
              });
              setBroadcastOpen(true);
            }}
            icon={Megaphone}
          >
            Broadcast
          </Button>
          <Button
            variant="secondary"
            onClick={() => navigate('/clinics/requests')}
            icon={FileClock}
          >
            Review Requests ({pendingRequests.length})
          </Button>
          <Button
            variant="primary"
            onClick={() => navigate('/revenue')}
            iconRight={ArrowRight}
          >
            Revenue Overview
          </Button>
        </div>
      </div>

      {/* MNC Enterprise SaaS Metrics & System Health Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-[14px] border border-[#E7ECF2] bg-white p-4 flex items-center justify-between shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">MRR (Monthly Recurring)</p>
            <p className="text-xl font-extrabold text-[#0B1930] mt-1">{formatCurrency(saasMetrics.mrr)}</p>
          </div>
          <span className="h-9 w-9 rounded-xl bg-[#EAF6FC] text-[#142B4A] flex items-center justify-center">
            <TrendingUp className="h-4 w-4" />
          </span>
        </div>
        <div className="rounded-[14px] border border-[#E7ECF2] bg-white p-4 flex items-center justify-between shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">ARR (Annual Run Rate)</p>
            <p className="text-xl font-extrabold text-[#0B1930] mt-1">{formatCurrency(saasMetrics.arr)}</p>
          </div>
          <span className="h-9 w-9 rounded-xl bg-[#E9F7F2] text-[#24A47F] flex items-center justify-center">
            <IndianRupee className="h-4 w-4" />
          </span>
        </div>
        <div className="rounded-[14px] border border-[#E7ECF2] bg-white p-4 flex items-center justify-between shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Trial → Paid Conversion</p>
            <p className="text-xl font-extrabold text-[#0B1930] mt-1">{saasMetrics.conversionPct}%</p>
          </div>
          <span className="h-9 w-9 rounded-xl bg-[#FEF7E6] text-[#B47E14] flex items-center justify-center">
            <CheckCircle2 className="h-4 w-4" />
          </span>
        </div>
        <div className="rounded-[14px] border border-[#E7ECF2] bg-white p-4 flex items-center justify-between shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">System Health</p>
            <p className="text-sm font-bold text-[#24A47F] mt-1 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#24A47F]" />
              {systemHealth?.dbStatus === 'connected' ? 'PostgreSQL Live' : 'Monitoring'}
            </p>
            <p className="text-[11px] text-[#64748B]">
              {systemHealth?.uptimeSeconds ? `Uptime ${Math.round(systemHealth.uptimeSeconds / 60)}m` : 'API Healthy'}
            </p>
          </div>
          <span className="h-9 w-9 rounded-xl bg-[#E9F7F2] text-[#24A47F] flex items-center justify-center">
            <Activity className="h-4 w-4" />
          </span>
        </div>
      </section>

      <section
        aria-label="Key Performance Indicators"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6"
      >
        <KPICard
          title="Total Clinics"
          value={clinics.length}
          subtitle={`${activeClinicsCount} active • ${trialClinicsCount} trial`}
          icon={Building2}
          tone="navy"
          onClick={() => navigate('/clinics')}
        />
        <KPICard
          title="Active Clinics"
          value={activeClinicsCount}
          subtitle={`${Math.round((activeClinicsCount / (clinics.length || 1)) * 100)}% of network`}
          icon={CheckCircle2}
          tone="success"
          onClick={() => navigate('/clinics?status=Active')}
        />
        <KPICard
          title="Free Trial Clinics"
          value={trialClinicsCount}
          subtitle={`${expiringTrials.length} expiring soon`}
          icon={Clock}
          tone="sky"
          onClick={() => navigate('/subscriptions/active')}
        />
        <KPICard
          title="Expired Clinics"
          value={expiredClinicsCount}
          subtitle={`${expiredClinicsCount} pending renewal`}
          icon={AlertOctagon}
          tone="error"
          onClick={() => navigate('/subscriptions/active')}
        />
        <KPICard
          title="Total Members"
          value={totalClinicMembers}
          subtitle={`${totalPatientsAcrossNetwork} patients • ${totalAppointmentsAcrossNetwork} appts`}
          icon={Users}
          tone="navy"
          onClick={() => navigate('/members')}
        />
        <KPICard
          title="Platform Revenue"
          value={formatCurrency(revKPIs.totalRevenue)}
          subtitle={`Clinic collections: ${formatCurrency(totalClinicRevenueAcrossNetwork)}`}
          icon={IndianRupee}
          tone="success"
          onClick={() => navigate('/revenue')}
        />
        <KPICard
          title="Pending Clinic Requests"
          value={pendingRequests.length}
          subtitle="Awaiting approval"
          icon={FileClock}
          tone="warning"
          onClick={() => navigate('/clinics/requests?status=Pending')}
        />
        <KPICard
          title="Pending Support Tickets"
          value={pendingTickets.length}
          subtitle="Unresolved queries"
          icon={HeadphonesIcon}
          tone="warning"
          onClick={() => navigate('/support/tickets?filter=open')}
        />
      </section>

      <RevenueOverviewSection
        data={revSeries}
        period={period}
        onPeriodChange={setPeriod}
      />

      <ClinicRequestAnalyticsSection
        requests={requests}
        clinics={clinics}
        onNavigateRequests={(url) => navigate(url)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-[16px] border border-[#E7ECF2] overflow-hidden shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
          <div className="px-5 py-4 border-b border-[#E7ECF2] flex items-center justify-between">
            <div>
              <h3 className="text-[15.5px] font-semibold text-[#0B1930]">Recent Clinic Requests</h3>
              <p className="text-xs text-[#8492A6]">Latest registrations awaiting review</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/clinics/requests')}
              className="text-xs font-semibold text-[#142B4A] hover:text-[#65B9E8] cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F9FC] border-b border-[#E7ECF2] text-[11px] uppercase tracking-wide text-[#8492A6]">
                  <th className="px-4 py-3 font-semibold">Clinic</th>
                  <th className="px-4 py-3 font-semibold">City</th>
                  <th className="px-4 py-3 font-semibold">Docs</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECF2] text-[13px]">
                {requests.slice(0, 5).map((req) => (
                  <tr key={req.id} className="hover:bg-[#F7F9FC]/70 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0B1930]">{req.clinicName}</p>
                      <p className="text-[11px] text-[#8492A6]">{req.doctorName}</p>
                    </td>
                    <td className="px-4 py-3 text-[#172B4D]">{req.city}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={req.documentsStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={req.requestStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/clinics/requests/${req.id}`)}
                          title="View request details"
                          className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {req.requestStatus !== 'Approved' &&
                          req.requestStatus !== 'Rejected' &&
                          hasPermission('clinics.approve') && (
                            <button
                              type="button"
                              onClick={() => approveClinicRequest?.(req.id, user?.name)}
                              title="Quick approve clinic"
                              className="h-8 w-8 rounded-[8px] bg-[#E9F7F2] hover:bg-[#24A47F] text-[#24A47F] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-[16px] border border-[#E7ECF2] p-5 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-[15.5px] font-semibold text-[#0B1930]">Recent Transactions</h3>
            <button
              type="button"
              onClick={() => navigate('/revenue/transactions')}
              className="text-xs font-semibold text-[#142B4A] hover:text-[#65B9E8] cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="space-y-2.5">
            {transactions.slice(0, 5).map((txn) => (
              <button
                key={txn.id}
                type="button"
                onClick={() => navigate(`/revenue/transactions/${txn.id}`)}
                className="w-full flex items-center justify-between gap-3 p-2.5 rounded-[12px] hover:bg-[#F7F9FC] transition-colors text-left cursor-pointer border border-transparent hover:border-[#E7ECF2]"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#0B1930] truncate">
                    {txn.clinicName}
                  </p>
                  <p className="text-[11px] text-[#8492A6]">
                    {txn.planName} • {formatDate(txn.paymentDate)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[13px] font-bold text-[#0B1930]">
                    {formatCurrency(txn.amount)}
                  </p>
                  <StatusBadge status={txn.status} className="mt-0.5 text-[10px] px-2 py-0.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* Broadcast Announcement Modal */}
      <Modal
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        title="Global Broadcast Announcement"
        subtitle="Displays as a top banner across all active Dental Clinic Dashboards"
        size="sm"
      >
        <form onSubmit={handleSaveBroadcast} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Banner Title</label>
            <input
              type="text"
              value={broadcastForm.title}
              onChange={(e) => setBroadcastForm((p) => ({ ...p, title: e.target.value }))}
              className="h-10 w-full rounded-[10px] border border-[#E7ECF2] px-3 text-sm focus:border-[#65B9E8] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Message</label>
            <textarea
              rows={3}
              value={broadcastForm.message}
              onChange={(e) => setBroadcastForm((p) => ({ ...p, message: e.target.value }))}
              placeholder="e.g. Scheduled server maintenance tonight from 11:00 PM to 11:30 PM IST."
              className="w-full rounded-[10px] border border-[#E7ECF2] p-3 text-sm focus:border-[#65B9E8] focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
            <input
              type="checkbox"
              checked={broadcastForm.active}
              onChange={(e) => setBroadcastForm((p) => ({ ...p, active: e.target.checked }))}
            />
            Show banner live (uncheck or clear message to hide)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setBroadcastOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Publish Banner
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
