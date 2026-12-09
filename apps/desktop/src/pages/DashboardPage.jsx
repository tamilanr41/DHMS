import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays, Users, Wallet, Stethoscope, UserPlus, CalendarPlus,
  Sparkles, Armchair, FlaskConical, BellRing, ClipboardList, ReceiptText,
  RefreshCw, Building2, ArrowRight, TrendingUp
} from 'lucide-react';
import {
  ResponsiveContainer, XAxis, YAxis, Tooltip, AreaChart, Area
} from 'recharts';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';
import { todayISO, formatMoney } from '../utils/format.js';
import { ErrorState, PageLoader } from '../components/ui/States.jsx';
import DoccureKpiCard from '../components/ui/DoccureKpiCard.jsx';
import ReceptionExpressDashboard from '../components/ReceptionExpressDashboard.jsx';
import heroTooth from '../assets/dental/hero-tooth.svg';
import revenueCoinsTooth from '../assets/dental/revenue-coins-tooth.svg';
import cleaningTooth from '../assets/dental/cleaning-tooth.svg';
import whiteningTooth from '../assets/dental/whitening-tooth.svg';
import implantTooth from '../assets/dental/implant-tooth.svg';
import orthoTooth from '../assets/dental/ortho-tooth.svg';
import aiInsightsTooth from '../assets/dental/ai-insights-tooth.svg';
import receivedTodayTooth from '../assets/dental/received-today-tooth.svg';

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

  const revenueData = (monthlyCollection.length > 0 ? monthlyCollection.map((m) => ({
    month: m.label || 'Month',
    collected: Number(m.collected || 0),
    billed: Number(m.collected || 0) + Number(m.refunded || 0)
  })) : [
    { month: 'Jun', collected: 42000, billed: 46000 },
    { month: 'Jul', collected: 56000, billed: 61000 },
    { month: 'Aug', collected: 68000, billed: 73000 },
    { month: 'Sep', collected: 74000, billed: 82000 },
    { month: 'Oct', collected: 92000, billed: 98000 },
    { month: 'Nov', collected: 118000, billed: 126000 }
  ]);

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

      {/* ── Row 1: 4 Primary Clickable Cards (Opens Dedicated Screen) ─── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DoccureKpiCard
          title="TOTAL PATIENTS"
          value={stats.totalPatients || 0}
          subtitle={`+${stats.newPatients || 0} recent`}
          icon={Users}
          image={heroTooth}
          variant="teal"
          onClick={() => navigate('/patients')}
        />
        <DoccureKpiCard
          title="TODAY'S VISITS"
          value={schedule.length}
          subtitle={`${morningList.length} am · ${afternoonList.length} pm`}
          icon={CalendarDays}
          image={receivedTodayTooth}
          variant="amber"
          onClick={() => navigate('/appointments')}
        />
        <DoccureKpiCard
          title="OPERATORY CHAIRS"
          value={queueList.filter((q) => q.status === 'in_consultation').length || 0}
          subtitle={`${stats.waiting || queueList.length} waiting`}
          icon={Stethoscope}
          image={implantTooth}
          variant="purple"
          hasDot
          onClick={() => navigate('/queue')}
        />
        <DoccureKpiCard
          title="TOTAL COLLECTIONS"
          value={canSeeFinancials ? formatMoney(stats.collected || 0) : '₹0.00'}
          subtitle={`due ${formatMoney(stats.outstanding || 0)}`}
          icon={Wallet}
          image={revenueCoinsTooth}
          variant="emerald"
          onClick={() => has('payments.view') && navigate('/payments')}
        />
      </div>

      {/* ── Row 2: 4 Quick Module Clickable Cards (Opens Dedicated Screen) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DoccureKpiCard
          title="TREATMENT PLANS"
          value={stats.activePlans ?? 0}
          subtitle="Open plans & chart →"
          icon={ClipboardList}
          image={cleaningTooth}
          variant="blue"
          onClick={() => navigate('/treatment-plans')}
        />
        <DoccureKpiCard
          title={clinic.labModuleEnabled === false ? 'PRESCRIPTIONS' : 'LABS & CASES'}
          value={stats.pendingLabs ?? 0}
          subtitle="Open lab & Rx →"
          icon={FlaskConical}
          image={whiteningTooth}
          variant="amber"
          onClick={() => navigate(clinic.labModuleEnabled === false ? '/prescriptions' : '/labs')}
        />
        <DoccureKpiCard
          title="FOLLOW-UPS DUE"
          value={stats.followUps ?? 0}
          subtitle="Auto SMS & recalls →"
          icon={BellRing}
          image={aiInsightsTooth}
          variant="rose"
          hasDot
          onClick={() => navigate('/follow-ups')}
        />
        <DoccureKpiCard
          title="INVOICES & DUE"
          value={canSeeFinancials ? formatMoney(stats.outstanding || 0) : '₹0.00'}
          subtitle="Pending bills →"
          icon={ReceiptText}
          image={orthoTooth}
          variant="purple"
          onClick={() => navigate('/invoices?outstanding=true')}
        />
      </div>

      {/* ── Smooth Revenue Area Graph (No Bar Graph) ─────────────────── */}
      <section className="rounded-[26px] border border-slate-100/90 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-[#2563eb]">
                <TrendingUp size={18} />
              </span>
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">Revenue Collection Trend</h2>
                <p className="text-xs font-semibold text-slate-600">Monthly clinic revenue &amp; billing growth</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800">
              Collected: <strong className="text-[#2563eb]">{canSeeFinancials ? formatMoney(stats.collected || 0) : '₹0'}</strong>
            </span>
            <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800">
              Invoiced: <strong className="text-[#2563eb]">{formatMoney(stats.invoiced || 0)}</strong>
            </span>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#1d4ed8] transition"
            >
              Open Reports <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        <div className="mt-4 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient id="chart-collected" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" stroke="#334155" fontSize={12} tickLine={false} />
              <YAxis stroke="#334155" fontSize={12} tickLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
              <Tooltip formatter={(v) => [formatMoney(v), 'Amount']} />
              <Area type="monotone" dataKey="billed" stroke="#38bdf8" strokeWidth={2} strokeDasharray="4 4" fill="none" />
              <Area type="monotone" dataKey="collected" stroke="#2563eb" strokeWidth={3} fillOpacity={1} fill="url(#chart-collected)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
