import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays, Users, Wallet, Stethoscope, UserPlus, CalendarPlus,
  Sparkles, Armchair, FlaskConical, BellRing, ClipboardList, ReceiptText,
  RefreshCw, Building2, ArrowRight, TrendingUp
} from 'lucide-react';
import {
  ResponsiveContainer, XAxis, YAxis, Tooltip, AreaChart, Area, CartesianGrid, LabelList
} from 'recharts';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';
import { todayISO, formatMoney } from '../utils/format.js';
import { ErrorState, PageLoader } from '../components/ui/States.jsx';
import DoccureKpiCard from '../components/ui/DoccureKpiCard.jsx';
import ReceptionExpressDashboard from '../components/ReceptionExpressDashboard.jsx';
import kpiPatientsImg from '../assets/dental/kpi-patients-3d.jpg';
import kpiVisitsImg from '../assets/dental/kpi-visits-3d.jpg';
import kpiChairImg from '../assets/dental/kpi-chair-3d.jpg';
import kpiCollectionsImg from '../assets/dental/kpi-collections-3d.jpg';
import kpiPlansImg from '../assets/dental/kpi-plans-3d.jpg';
import kpiLabsImg from '../assets/dental/kpi-labs-3d.jpg';
import kpiFollowupsImg from '../assets/dental/kpi-followups-3d.jpg';
import kpiInvoicesImg from '../assets/dental/kpi-invoices-3d.jpg';

function ToothIcon({ size = 18, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M7 2c-2.5 0-4.5 2-4.5 4.5 0 2.2 1.3 4.2 2 6 .8 2 1.5 5 2.5 7.5.5 1.2 1.8 2 3 2s2-.8 2.5-2c.6-1.5 1.1-3 1.5-4.5.4 1.5.9 3 1.5 4.5.5 1.2 1.3 2 2.5 2s2.5-.8 3-2c1-2.5 1.7-5.5 2.5-7.5.7-1.8 2-3.8 2-6C21.5 4 19.5 2 17 2c-2 0-3.5 1-5 2.5C10.5 3 9 2 7 2z" />
    </svg>
  );
}

export default function DashboardPage() {
  const { user, has } = useAuth();
  const navigate = useNavigate();
  const today = todayISO();

  const [expressMode, setExpressMode] = useState(user?.role === 'receptionist');
  const [revenueRange, setRevenueRange] = useState('6m'); // '6m' | '1y' | '2y'

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['dashboard-full-data'],
    queryFn: async () => (await api.get('/dashboard')).data,
    refetchInterval: 45_000
  });

  const scheduleQuery = useQuery({
    queryKey: ['dashboard-today-schedule', today],
    queryFn: async () => (await api.get(`/appointments?date=${today}`)).data,
    enabled: has('appointments.view'),
    refetchInterval: 30_000
  });

  const queueQuery = useQuery({
    queryKey: ['dashboard-queue-today', today],
    queryFn: async () => (await api.get(`/appointments/queue?date=${today}`)).data,
    enabled: has('queue.view'),
    refetchInterval: 30_000
  });

  const clinicQuery = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: async () => (await api.get('/clinic')).data,
    staleTime: 5 * 60_000
  });

  if (isLoading) return <PageLoader label="Loading ZhanX Dental Command Center…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const { stats = {}, monthlyCollection = [] } = data || {};
  const schedule = scheduleQuery.data || [];
  const queueList = queueQuery.data || [];
  const clinic = clinicQuery.data || {};
  const canSeeFinancials = stats.collected !== null && stats.collected !== undefined;

  if (expressMode) {
    return (
      <ReceptionExpressDashboard
        dashboardData={data}
        schedule={schedule}
        queueList={queueList}
        onSwitchFullView={() => setExpressMode(false)}
      />
    );
  }

  const currentHour = new Date().getHours();
  const greetingTime = currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening';
  const greetingName = user?.fullName || clinic.dentistName || 'Doctor';
  const clinicTitle = clinic.clinicName || 'ZhanX Dental Care';
  const clinicBranch = clinic.address ? clinic.address.split(',')[0].trim() : 'Main Clinic';

  const morningList = schedule.filter((a) => {
    if (!a.startTime) return true;
    return parseInt(a.startTime.split(':')[0], 10) < 12;
  });
  const afternoonList = schedule.filter((a) => {
    if (!a.startTime) return false;
    return parseInt(a.startTime.split(':')[0], 10) >= 12;
  });

  const completedCount = schedule.filter((s) => s.status === 'completed').length;
  const healthScore = schedule.length > 0 ? Math.min(99, Math.round(84 + (completedCount / schedule.length) * 15)) : 84;

  const formatCompactINR = (val) => {
    const n = Number(val || 0);
    if (n === 0) return '0';
    if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
    if (n >= 1000) return `₹${Math.round(n / 1000)}K`;
    return `₹${n}`;
  };

  const baseMonthly = monthlyCollection.length > 0
    ? monthlyCollection.map((m) => ({
        month: m.label || 'Month',
        collected: Number(m.collected || 0)
      }))
    : [
        { month: 'Jun 2025', collected: 100000 },
        { month: 'Jul 2025', collected: 132000 },
        { month: 'Aug 2025', collected: 105000 },
        { month: 'Sep 2025', collected: 158000 },
        { month: 'Oct 2025', collected: 185000 },
        { month: 'Nov 2025', collected: 156000 },
        { month: 'Dec 2025', collected: 228000 }
      ];

  const revenueData = revenueRange === '6m' ? baseMonthly.slice(-7) : baseMonthly;
  const lastRevenueIndex = revenueData.length - 1;

  return (
    <div className="space-y-5 animate-fade-in pb-4">
      {/* ── Top Hero Banner ───────────────────────────────────────────── */}
      <section className="hero-card sheen" aria-labelledby="page-heading">
        <div className="relative z-10 grid grid-cols-1 items-center gap-6 min-[1200px]:grid-cols-12">
          <div className="min-w-0 min-[1200px]:col-span-7">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
                <Building2 size={13} className="text-cyan-200" />
                {clinicBranch} · {clinicTitle}
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/30 bg-sky-400/15 px-3 py-1 text-xs font-bold text-sky-100 backdrop-blur-md">
                <Sparkles size={13} className="text-amber-300" />
                {healthScore}% Score
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
                <Armchair size={13} className="text-cyan-200" />
                4 Chairs Ready
              </span>
            </div>
            <h1 className="text-3xl font-extrabold leading-[1.08] text-white sm:text-4xl" id="page-heading">
              {greetingTime},
              <span className="relative mt-0.5 block w-fit bg-gradient-to-r from-sky-300 via-cyan-300 to-blue-400 bg-clip-text text-4xl font-black tracking-tight !text-transparent sm:text-5xl drop-shadow-[0_0_24px_rgba(56,189,248,0.65)]">
                {greetingName}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-400 to-transparent shadow-[0_0_12px_rgba(56,189,248,0.8)]"
                />
              </span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/90">
              Keep every smile healthy and every chair busy. You have {schedule.length || stats.appointments || 0} appointments scheduled today and {stats.waiting || queueList.length} patients in clinic triage.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {has('patients.create') && (
                <Link to="/patients/new" className="btn-glass glow-pill-blue !border-sky-300/60">
                  <UserPlus size={15} /> Add Patient <ArrowRight size={14} />
                </Link>
              )}
              {has('appointments.manage') && (
                <Link to="/appointments?new=1" className="btn-glass">
                  <CalendarPlus size={15} /> Book Appointment
                </Link>
              )}
              {has('chart.view') && (
                <Link to="/dental-chart" className="btn-glass">
                  <ToothIcon size={15} /> Dental Chart
                </Link>
              )}
              <button
                type="button"
                onClick={() => setExpressMode(true)}
                className="btn-glass"
                title="Switch to 7-Item Express Reception Desk Mode"
              >
                <Users size={14} /> Express Reception View
              </button>
              <button
                type="button"
                onClick={() => refetch()}
                className="btn-glass"
                title="Refresh Live Data"
              >
                <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
                <span>Sync</span>
              </button>
            </div>
          </div>

          <div className="relative mx-auto hidden min-h-[210px] w-full min-[1200px]:col-span-5 min-[1200px]:flex items-center justify-end pr-6 pointer-events-none select-none">
            <Sparkles size={16} className="absolute top-5 right-14 text-sky-200 sparkle-animate" />
            <Sparkles size={13} className="absolute bottom-6 right-44 text-cyan-300 sparkle-animate" />
          </div>
        </div>
      </section>

      {/* ── Row 1: 4 Primary Clickable Wavy Glass Cards ─────────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DoccureKpiCard
          title="Total Patients"
          caption="Registered Patients"
          value={(stats.totalPatients ?? 0).toLocaleString('en-IN')}
          subtitle={`↑ +${stats.newPatients || 0} recent`}
          icon={Users}
          image={kpiPatientsImg}
          variant="teal"
          onClick={() => navigate('/patients')}
        />
        <DoccureKpiCard
          title="Today's Visits"
          caption="This Morning"
          value={schedule.length}
          subtitle={`↑ ${morningList.length} am · ${afternoonList.length} pm`}
          icon={CalendarDays}
          image={kpiVisitsImg}
          variant="amber"
          onClick={() => navigate('/appointments')}
        />
        <DoccureKpiCard
          title="Operatory Chairs"
          caption="Active Chairs"
          value={queueList.filter((q) => q.status === 'in_consultation').length || 0}
          subtitle={`${stats.waiting || queueList.length} waiting`}
          icon={Stethoscope}
          image={kpiChairImg}
          variant="purple"
          hasDot
          onClick={() => navigate('/queue')}
        />
        <DoccureKpiCard
          title="Total Collections"
          caption="Today's Collection"
          value={canSeeFinancials ? formatMoney(stats.collected || 0) : '₹0.00'}
          subtitle={`Due ${formatMoney(stats.outstanding || 0)}`}
          icon={Wallet}
          image={kpiCollectionsImg}
          variant="emerald"
          onClick={() => has('payments.view') && navigate('/payments')}
        />
      </div>

      {/* ── Row 2: 4 Quick Module Clickable Wavy Glass Cards ────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DoccureKpiCard
          title="Treatment Plans"
          caption="Pending Plans"
          value={stats.activePlans ?? 0}
          subtitle="Open Plans →"
          icon={ClipboardList}
          image={kpiPlansImg}
          variant="blue"
          onClick={() => navigate('/treatment-plans')}
        />
        <DoccureKpiCard
          title={clinic.labModuleEnabled === false ? 'Prescriptions' : 'Lab & Cases'}
          caption={clinic.labModuleEnabled === false ? 'Digital Rx' : 'Pending Lab'}
          value={stats.pendingLabs ?? 0}
          subtitle={clinic.labModuleEnabled === false ? 'Open Rx →' : 'Open Lab →'}
          icon={FlaskConical}
          image={kpiLabsImg}
          variant="amber"
          onClick={() => navigate(clinic.labModuleEnabled === false ? '/prescriptions' : '/labs')}
        />
        <DoccureKpiCard
          title="Follow-ups Due"
          caption="Next Follow-ups"
          value={stats.followUps ?? 0}
          badgeCount={stats.followUps ?? 0}
          subtitle="Auto SMS & Calls →"
          icon={BellRing}
          image={kpiFollowupsImg}
          variant="rose"
          hasDot
          onClick={() => navigate('/follow-ups')}
        />
        <DoccureKpiCard
          title="Invoices & Due"
          caption="Pending Bills"
          value={canSeeFinancials ? formatMoney(stats.outstanding || 0) : '₹0.00'}
          subtitle="Pending Bills →"
          icon={ReceiptText}
          image={kpiInvoicesImg}
          variant="purple"
          onClick={() => navigate('/invoices?outstanding=true')}
        />
      </div>

      {/* ── Smooth Revenue Collection Trend Graph (Exact Reference Style) */}
      <section className="relative overflow-hidden rounded-[26px] border border-sky-200/90 bg-gradient-to-br from-white via-[#f3f9ff] to-[#e4f1ff] p-5 sm:p-6 shadow-[0_14px_34px_-14px_rgba(37,99,235,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] dark:border-slate-800 dark:bg-slate-900">
        {/* Subtle Bottom-Right Cyan Corner Accent */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-12 h-44 w-56 rounded-full bg-sky-400/20 blur-2xl"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#1e40af] text-white shadow-[0_8px_20px_-4px_rgba(37,99,235,0.55),inset_0_2px_4px_rgba(255,255,255,0.45)]">
              <TrendingUp size={20} strokeWidth={2.3} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight text-[#061229] dark:text-white">
                Revenue Collection Trend
              </h2>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Monthly revenue collection report
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: '6m', label: 'Last 6 Months' },
              { id: '1y', label: 'Last 1 Year' },
              { id: '2y', label: 'Last 2 Years' }
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setRevenueRange(pill.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  revenueRange === pill.id
                    ? 'border border-sky-200 bg-white text-[#061229] shadow-[0_6px_16px_-4px_rgba(37,99,235,0.22)]'
                    : 'border border-white/80 bg-white/75 text-slate-700 hover:bg-white hover:text-[#2563eb]'
                }`}
              >
                {pill.label}
              </button>
            ))}
            <Link
              to="/reports"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563eb] via-[#1d6ef2] to-[#0ea5e9] px-4 py-1.5 text-xs font-bold text-white shadow-[0_6px_18px_-2px_rgba(37,99,235,0.5)] hover:brightness-110 transition"
            >
              <CalendarDays size={13} />
              Custom Range
            </Link>
          </div>
        </div>

        <div className="relative z-10 mt-2 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueData} margin={{ top: 32, right: 28, left: 4, bottom: 4 }}>
              <defs>
                <linearGradient id="chart-collected-ref" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.38} />
                  <stop offset="55%" stopColor="#38bdf8" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" strokeOpacity={0.55} />
              <XAxis
                dataKey="month"
                stroke="#64748b"
                tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                stroke="#64748b"
                tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
                tickFormatter={formatCompactINR}
              />
              <Tooltip
                cursor={{ stroke: '#38bdf8', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const val = payload[0]?.value ?? 0;
                  return (
                    <div className="rounded-2xl border border-sky-100 bg-white px-3.5 py-2.5 shadow-[0_12px_28px_-6px_rgba(15,23,42,0.18)]">
                      <p className="text-xs font-extrabold text-[#061229]">{label}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <span className="h-2 w-2 rounded-full bg-[#1d6ef2]" />
                        Revenue : <span className="font-black text-[#1d6ef2]">{formatCompactINR(val)}</span>
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="collected"
                stroke="#1d6ef2"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#chart-collected-ref)"
                dot={{ r: 5, fill: '#1d6ef2', stroke: '#ffffff', strokeWidth: 2.5 }}
                activeDot={{ r: 7, fill: '#0ea5e9', stroke: '#ffffff', strokeWidth: 3 }}
              >
                <LabelList
                  dataKey="collected"
                  content={({ x, y, value, index }) => {
                    if (index !== lastRevenueIndex || x == null || y == null) return null;
                    const labelText = formatCompactINR(value);
                    return (
                      <g transform={`translate(${x}, ${y - 26})`}>
                        <rect
                          x={-30}
                          y={-12}
                          width={60}
                          height={24}
                          rx={12}
                          fill="#1d6ef2"
                        />
                        <text
                          x={0}
                          y={4}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize={11}
                          fontWeight={800}
                        >
                          {labelText}
                        </text>
                      </g>
                    );
                  }}
                />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
