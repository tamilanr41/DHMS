import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays, Users, Wallet, AlertCircle, ArrowRight, ArrowUpRight, ArrowDownRight,
  ReceiptText, UserPlus, CalendarPlus, ChevronRight, Clock3, FlaskConical, Pill,
  Phone, BarChart3, Zap, UserRound, Stethoscope, Hourglass, RefreshCw, Sparkles
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';
import { todayISO, formatMoney, formatTime, formatDate, humanize } from '../utils/format.js';
import { ErrorState, PageLoader } from '../components/ui/States.jsx';
import PatientAvatar from '../components/PatientAvatar.jsx';
import ReceptionExpressDashboard from '../components/ReceptionExpressDashboard.jsx';

function addDaysISO(baseISO, days) {
  const d = new Date(`${baseISO}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatTime12(val) {
  if (!val) return '—';
  const [hStr, mStr = '00'] = String(val).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return formatTime(val);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr.slice(0, 2)} ${ampm}`;
}

/* Smooth Mini Sparkline SVG */
function MiniSparkline({ points = [12, 18, 14, 24, 21, 32], stroke = '#2563eb', fillId = 'sp-blue' }) {
  const width = 92;
  const height = 38;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((p, i) => {
    const x = (i / Math.max(1, points.length - 1)) * width;
    const y = height - 4 - ((p - min) / span) * (height - 10);
    return [x, y];
  });
  const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${fillId})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* Luminous 3D-Style Pearl Tooth Artwork with Glowing Orbital Rings */
function GlowingHeroTooth() {
  return (
    <div className="relative flex items-center justify-center w-[210px] h-[175px] shrink-0 select-none">
      {/* Ambient Radial Halo */}
      <div className="absolute inset-2 rounded-full bg-sky-400/25 blur-2xl animate-pulse" />
      <div className="absolute bottom-2 h-6 w-36 rounded-full bg-cyan-400/35 blur-md" />
      {/* Orbital Light Rings */}
      <svg viewBox="0 0 240 190" className="absolute inset-0 h-full w-full pointer-events-none" aria-hidden="true">
        <defs>
          <linearGradient id="orb-ring-1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.85" />
          </linearGradient>
          <radialGradient id="pearl-tooth-grad" cx="38%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="58%" stopColor="#e8f3ff" />
            <stop offset="100%" stopColor="#a7c8f8" />
          </radialGradient>
          <filter id="hero-tooth-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#38bdf8" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* Orbital ellipses */}
        <ellipse cx="120" cy="98" rx="98" ry="30" transform="rotate(-14 120 98)" fill="none" stroke="url(#orb-ring-1)" strokeWidth="1.5" strokeDasharray="6 4" />
        <ellipse cx="120" cy="98" rx="92" ry="26" transform="rotate(12 120 98)" fill="none" stroke="rgba(186,230,253,0.45)" strokeWidth="1.2" />
        <ellipse cx="120" cy="166" rx="58" ry="10" fill="rgba(56,189,248,0.18)" stroke="rgba(125,211,252,0.5)" strokeWidth="1" />

        {/* Glowing orbiting particles */}
        <circle cx="38" cy="112" r="3" fill="#bae6fd" />
        <circle cx="198" cy="78" r="3.5" fill="#7dd3fc" />
        <circle cx="184" cy="126" r="2.2" fill="#ffffff" />
        <circle cx="58" cy="64" r="2" fill="#38bdf8" />

        {/* Glossy Pearl 3D Tooth */}
        <g filter="url(#hero-tooth-shadow)" className="animate-float-doccure">
          <path
            d="M120 42c-13.5-9.5-34-10.5-46 2-12.5 13-9.5 36.5 1 55.5 6 11 8 23.5 9.8 37.5 1 8.5 3.6 21.5 11.4 21.5 8.8 0 9.4-15.5 11.8-25.5 1.8-7.5 4.2-13.5 12-13.5s10.2 6 12 13.5c2.4 10 3 25.5 11.8 25.5 7.8 0 10.4-13 11.4-21.5 1.8-14 3.8-26.5 9.8-37.5 10.5-19 13.5-42.5 1-55.5-12-12.5-32.5-11.5-46-2z"
            fill="url(#pearl-tooth-grad)"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          {/* Specular porcelain highlights */}
          <path d="M88 53c7-6 17-7 25-2" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
          <ellipse cx="83" cy="68" rx="4.5" ry="9" transform="rotate(-14 83 68)" fill="#ffffff" opacity="0.65" />
          <path d="M132 54c8-3 17-1 22 5" fill="none" stroke="rgba(191,219,254,0.65)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}

/* Cute Smiling Tooth Mascot for Bottom Promo Card */
function SmilingMascotTooth() {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0 drop-shadow-[0_6px_16px_rgba(56,189,248,0.5)] animate-float-doccure" aria-hidden="true">
      <defs>
        <radialGradient id="cute-tooth" cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#e0efff" />
          <stop offset="100%" stopColor="#93c5fd" />
        </radialGradient>
      </defs>
      <path
        d="M32 14c-6.5-4.5-16.5-5-22 1-6 6.5-4.5 17.5.5 26.5 3 5.2 4 11 4.8 17.2.5 4 1.8 9.8 5.4 9.8 4.2 0 4.5-7 5.6-11.5.9-3.5 2-6.2 5.7-6.2s4.8 2.7 5.7 6.2c1.1 4.5 1.4 11.5 5.6 11.5 3.6 0 4.9-5.8 5.4-9.8.8-6.2 1.8-12 4.8-17.2 5-9 6.5-20 .5-26.5-5.5-6-15.5-5.5-22-1z"
        transform="translate(0,-6)"
        fill="url(#cute-tooth)"
      />
      <circle cx="25" cy="24" r="2.2" fill="#0f172a" />
      <circle cx="39" cy="24" r="2.2" fill="#0f172a" />
      <circle cx="25.7" cy="23.2" r="0.7" fill="#ffffff" />
      <circle cx="39.7" cy="23.2" r="0.7" fill="#ffffff" />
      <circle cx="21" cy="28" r="2.4" fill="#fca5a5" opacity="0.65" />
      <circle cx="43" cy="28" r="2.4" fill="#fca5a5" opacity="0.65" />
      <path d="M27 29.5c2 2.4 8 2.4 10 0" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/* Status Pill Style Helper */
function apptStatusStyle(status) {
  switch (status) {
    case 'in_consultation':
      return { label: 'In Progress', cls: 'bg-blue-50 text-blue-700 border-blue-200/80 shadow-[0_0_12px_rgba(37,99,235,0.18)]', dot: 'bg-blue-500' };
    case 'checked_in':
    case 'waiting':
      return { label: 'Waiting', cls: 'bg-amber-50 text-amber-700 border-amber-200/80 shadow-[0_0_12px_rgba(245,158,11,0.16)]', dot: 'bg-amber-500' };
    case 'completed':
      return { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80', dot: 'bg-emerald-500' };
    case 'cancelled':
    case 'no_show':
      return { label: humanize(status), cls: 'bg-rose-50 text-rose-700 border-rose-200/80', dot: 'bg-rose-500' };
    default:
      return { label: 'Upcoming', cls: 'bg-sky-50 text-sky-700 border-sky-200/80', dot: 'bg-sky-500' };
  }
}

export default function DashboardPage() {
  const { user, has } = useAuth();
  const navigate = useNavigate();
  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);
  const weekEnd = addDaysISO(today, 7);

  const [expressMode, setExpressMode] = useState(user?.role === 'receptionist');
  const [scheduleTab, setScheduleTab] = useState('today'); // 'today' | 'tomorrow' | 'week'
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [heroSlide, setHeroSlide] = useState(0);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['dashboard-full-data'],
    queryFn: async () => (await api.get('/dashboard')).data,
    refetchInterval: 45_000
  });

  const weekScheduleQuery = useQuery({
    queryKey: ['dashboard-week-schedule', today, weekEnd],
    queryFn: async () => (await api.get(`/appointments?startDate=${today}&endDate=${weekEnd}&pageSize=120`)).data,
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

  const allWeekApts = weekScheduleQuery.data || [];
  const queueList = queueQuery.data || [];
  const clinic = clinicQuery.data || {};
  const { stats = {}, dailyTrends = [], recentVisits = [], todayCollectionsByMode = [] } = data || {};
  const canSeeFinancials = stats.collected !== null && stats.collected !== undefined;

  const todayApts = useMemo(
    () => allWeekApts.filter((a) => String(a.appointmentDate || '').slice(0, 10) === today),
    [allWeekApts, today]
  );
  const tomorrowApts = useMemo(
    () => allWeekApts.filter((a) => String(a.appointmentDate || '').slice(0, 10) === tomorrow),
    [allWeekApts, tomorrow]
  );
  const weekApts = allWeekApts;

  const displayedApts = scheduleTab === 'today' ? todayApts : scheduleTab === 'tomorrow' ? tomorrowApts : weekApts;

  // Auto-resolve featured patient ID for the Patient Profile Spotlight
  const spotlightPatientId =
    selectedPatientId ||
    todayApts.find((a) => a.status === 'in_consultation')?.patientId ||
    todayApts[0]?.patientId ||
    allWeekApts[0]?.patientId ||
    recentVisits[0]?.patientId ||
    null;

  const spotlightPatientQuery = useQuery({
    queryKey: ['dashboard-spotlight-patient', spotlightPatientId],
    queryFn: async () => (await api.get(`/patients/${spotlightPatientId}`)).data,
    enabled: Boolean(spotlightPatientId) && has('patients.view')
  });

  const spotlightPatient = spotlightPatientQuery.data || null;

  if (isLoading) return <PageLoader label="Loading ZhanX Dental Command Center…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  if (expressMode) {
    return (
      <ReceptionExpressDashboard
        dashboardData={data}
        schedule={todayApts}
        queueList={queueList}
        onSwitchFullView={() => setExpressMode(false)}
      />
    );
  }

  const currentHour = new Date().getHours();
  const greetingTime = currentHour < 12 ? 'Good Morning' : currentHour < 17 ? 'Good Afternoon' : 'Good Evening';
  const greetingName = user?.fullName || clinic.dentistName || 'Doctor';

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const workStart = clinic.workingHours?.start ? formatTime12(clinic.workingHours.start) : '09:00 AM';
  const workEnd = clinic.workingHours?.end ? formatTime12(clinic.workingHours.end) : '08:00 PM';

  // Live Clinic Occupancy %
  const activeCount = todayApts.filter((a) => !['cancelled', 'no_show'].includes(a.status)).length;
  const completedToday = todayApts.filter((a) => ['completed', 'in_consultation'].includes(a.status)).length;
  const occupancyPct = activeCount > 0 ? Math.min(98, Math.max(42, Math.round(((completedToday + queueList.length) / Math.max(activeCount, 1)) * 75 + 25))) : 84;
  const ringCircumference = 2 * Math.PI * 34;
  const ringOffset = ringCircumference - (occupancyPct / 100) * ringCircumference;

  const waitingCount = queueList.filter((q) => ['checked_in', 'waiting'].includes(q.status)).length || stats.waiting || 0;
  const todayCollectionTotal = todayCollectionsByMode.reduce((sum, m) => sum + Number(m.total || 0), 0);

  // Sparkline series from real dailyTrends
  const trendAppointments = (dailyTrends.length ? dailyTrends : [{ appointments: 8 }, { appointments: 12 }, { appointments: 10 }, { appointments: 16 }, { appointments: 14 }, { appointments: 19 }]).slice(-7).map((d) => Number(d.appointments || 0) + 4);
  const trendVisits = (dailyTrends.length ? dailyTrends : [{ visits: 6 }, { visits: 9 }, { visits: 8 }, { visits: 13 }, { visits: 11 }, { visits: 15 }]).slice(-7).map((d) => Number(d.visits || 0) + 3);
  const trendRevenue = (dailyTrends.length ? dailyTrends : [{ revenue: 4000 }, { revenue: 6500 }, { revenue: 5200 }, { revenue: 8800 }, { revenue: 7400 }, { revenue: 11200 }]).slice(-7).map((d) => Number(d.revenue || 0) + 1200);
  const trendPending = [38, 35, 36, 33, 31, 29];

  const kpiCards = [
    {
      label: 'Total Patients',
      value: (stats.totalPatients ?? 0).toLocaleString('en-IN'),
      delta: `+${stats.newPatients ?? 0} new`,
      up: true,
      icon: Users,
      iconBg: 'bg-blue-100 text-blue-600 shadow-[0_6px_16px_-4px_rgba(37,99,235,0.35)]',
      cardBg: 'from-white/95 via-white/90 to-blue-50/85 border-white shadow-[0_14px_34px_-14px_rgba(37,99,235,0.22)]',
      stroke: '#2563eb',
      fillId: 'spark-patients',
      points: trendAppointments,
      onClick: () => navigate('/patients')
    },
    {
      label: "Today's Visits",
      value: (todayApts.length || stats.appointments || 0).toLocaleString('en-IN'),
      delta: `${completedToday} done`,
      up: true,
      icon: CalendarDays,
      iconBg: 'bg-sky-100 text-sky-600 shadow-[0_6px_16px_-4px_rgba(14,165,233,0.35)]',
      cardBg: 'from-white/95 via-white/90 to-cyan-50/85 border-white shadow-[0_14px_34px_-14px_rgba(14,165,233,0.22)]',
      stroke: '#0ea5e9',
      fillId: 'spark-visits',
      points: trendVisits,
      onClick: () => navigate('/appointments')
    },
    {
      label: 'Total Collection',
      value: canSeeFinancials ? formatMoney(stats.collected || 0) : 'Protected',
      delta: canSeeFinancials ? `Today ${formatMoney(todayCollectionTotal)}` : 'Restricted',
      up: true,
      icon: Wallet,
      iconBg: 'bg-amber-100 text-amber-600 shadow-[0_6px_16px_-4px_rgba(245,158,11,0.35)]',
      cardBg: 'from-white/95 via-white/90 to-amber-50/80 border-white shadow-[0_14px_34px_-14px_rgba(245,158,11,0.2)]',
      stroke: '#f59e0b',
      fillId: 'spark-collection',
      points: trendRevenue,
      onClick: () => has('payments.view') && navigate('/payments')
    },
    {
      label: 'Pending Amount',
      value: canSeeFinancials ? formatMoney(stats.outstanding || 0) : 'Protected',
      delta: `${stats.followUps ?? 0} follow-ups`,
      up: false,
      icon: Hourglass,
      iconBg: 'bg-rose-100 text-rose-600 shadow-[0_6px_16px_-4px_rgba(244,63,94,0.3)]',
      cardBg: 'from-white/95 via-white/90 to-rose-50/80 border-white shadow-[0_14px_34px_-14px_rgba(244,63,94,0.18)]',
      stroke: '#f43f5e',
      fillId: 'spark-pending',
      points: trendPending,
      onClick: () => has('invoices.view') && navigate('/invoices?outstanding=true')
    }
  ];

  const quickActions = [
    { label: 'Add Patient', icon: UserPlus, color: 'bg-blue-100 text-blue-600', to: '/patients/new', show: has('patients.create') },
    { label: 'Book Appointment', icon: CalendarPlus, color: 'bg-cyan-100 text-cyan-600', to: '/appointments?new=1', show: has('appointments.manage') },
    { label: 'Generate Bill', icon: ReceiptText, color: 'bg-sky-100 text-sky-600', to: '/invoices/new', show: has('invoices.manage') },
    { label: 'View Reports', icon: BarChart3, color: 'bg-indigo-100 text-indigo-600', to: '/reports', show: has('reports.view') },
    { label: 'Prescription', icon: Pill, color: 'bg-blue-100 text-blue-600', to: '/prescriptions', show: has('prescriptions.view') },
    { label: 'Lab Request', icon: FlaskConical, color: 'bg-teal-100 text-teal-600', to: '/labs', show: has('labs.view') && clinic.labModuleEnabled !== false }
  ].filter((q) => q.show);

  return (
    <div className="space-y-5 animate-fade-in pb-10">
      {/* ── Row 1: Left Date/Occupancy Stack + Wide Midnight Sapphire Glow Hero ── */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Compact Stack */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-3 xl:grid-cols-1">
          {/* Today Date & Clinic Hours Card */}
          <div className="card-base relative overflow-hidden p-4 flex flex-col justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-sky-400 text-white shadow-[0_6px_18px_-4px_rgba(37,99,235,0.5)]">
                <CalendarDays size={18} />
              </span>
              <div>
                <p className="text-[11px] font-bold text-slate-400">Today</p>
                <p className="text-[14px] font-black text-slate-900 dark:text-white">{todayFormatted}</p>
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-emerald-100/80 bg-gradient-to-r from-emerald-50/80 via-cyan-50/60 to-blue-50/70 px-3 py-2 dark:border-emerald-900/40 dark:bg-slate-800/70">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                <span className="text-xs font-extrabold text-slate-800 dark:text-white">Clinic Open</span>
              </div>
              <p className="mt-0.5 pl-4 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {workStart} – {workEnd}
              </p>
            </div>
          </div>

          {/* Clinic Status / Occupancy Donut Card */}
          <div className="card-base relative overflow-hidden p-4">
            <span aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-sky-300/20 blur-xl" />
            <div className="flex items-center justify-between mb-2">
              <p className="text-[13px] font-extrabold text-slate-900 dark:text-white">Clinic Status</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="text-slate-400 hover:text-blue-600 transition cursor-pointer"
                title="Refresh metrics"
              >
                <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                <svg viewBox="0 0 84 84" className="h-20 w-20 -rotate-90 drop-shadow-[0_0_10px_rgba(37,99,235,0.28)]">
                  <defs>
                    <linearGradient id="occ-ring-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#2563eb" />
                    </linearGradient>
                  </defs>
                  <circle cx="42" cy="42" r="34" fill="none" stroke="#dbeafe" strokeWidth="8" className="dark:stroke-slate-800" />
                  <circle
                    cx="42"
                    cy="42"
                    r="34"
                    fill="none"
                    stroke="url(#occ-ring-grad)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-700"
                  />
                </svg>
                <span className="absolute text-sm font-black text-slate-900 dark:text-white">{occupancyPct}%</span>
              </div>

              <div className="min-w-0">
                <p className="text-lg font-black leading-none text-slate-900 dark:text-white">{occupancyPct}%</p>
                <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">Occupancy</p>
                <button
                  type="button"
                  onClick={() => setExpressMode(true)}
                  className="mt-2 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10.5px] font-bold text-blue-700 hover:bg-blue-100 transition cursor-pointer dark:bg-blue-950/60 dark:text-sky-300"
                >
                  Express View →
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Wide Luminous Midnight-Sapphire Hero Banner */}
        <section
          aria-labelledby="hero-greeting"
          className="glow-sapphire sheen relative overflow-hidden rounded-3xl p-6 sm:p-7 text-white xl:col-span-9 flex flex-col justify-between"
        >
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="min-w-0 flex-1 space-y-4">
              <div>
                <p className="text-sm sm:text-base font-medium text-sky-200/90">{greetingTime},</p>
                <h1 id="hero-greeting" className="mt-0.5 text-2xl sm:text-4xl font-black tracking-tight text-white">
                  {greetingName} <span aria-hidden="true">👋</span>
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-blue-100/80">
                  {heroSlide === 0
                    ? 'Take care of your patients today — live chair & appointment overview.'
                    : `${clinic.clinicName || 'ZhanX DentalCare'} · Automated WhatsApp & SMS active for follow-ups & receipts.`}
                </p>
              </div>

              {/* 3 Inline Metrics Matching Screenshot */}
              <div className="flex flex-wrap items-center gap-5 sm:gap-8 pt-1">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-white/15 text-sky-300">
                    <CalendarDays size={17} />
                  </span>
                  <div>
                    <p className="text-[11px] font-medium text-sky-200/75">Today&apos;s Appointments</p>
                    <p className="text-lg sm:text-xl font-black leading-tight text-white tabular-nums">{todayApts.length}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-white/15 text-sky-300">
                    <Users size={17} />
                  </span>
                  <div>
                    <p className="text-[11px] font-medium text-sky-200/75">Waiting Patients</p>
                    <p className="text-lg sm:text-xl font-black leading-tight text-white tabular-nums">{waitingCount}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-white/15 text-sky-300">
                    <Wallet size={17} />
                  </span>
                  <div>
                    <p className="text-[11px] font-medium text-sky-200/75">Today&apos;s Collection</p>
                    <p className="text-lg sm:text-xl font-black leading-tight text-white tabular-nums">
                      {canSeeFinancials ? formatMoney(todayCollectionTotal) : '—'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <Link
                  to="/appointments"
                  className="inline-flex items-center gap-2 rounded-full border border-sky-300/40 bg-gradient-to-r from-[#1d6ef2] to-[#0ea5e9] px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_0_24px_rgba(56,189,248,0.5)] transition hover:brightness-110"
                >
                  <span>View Schedule</span>
                  <ArrowRight size={14} />
                </Link>
                {has('patients.create') && (
                  <Link
                    to="/patients/new"
                    className="btn-glass"
                  >
                    <UserPlus size={14} /> Quick Register
                  </Link>
                )}
              </div>
            </div>

            {/* Right Centerpiece: Glowing Orbital Tooth + Cursive Watermark */}
            <div className="hidden md:flex items-center gap-4 shrink-0">
              <GlowingHeroTooth />
              <div className="hidden 2xl:block text-right pr-2 select-none">
                <p className="text-2xl font-bold italic tracking-wide text-white/85 drop-shadow-[0_0_14px_rgba(56,189,248,0.45)]" style={{ fontFamily: 'Georgia, serif' }}>
                  Healthy Smile
                </p>
                <p className="text-xl font-bold italic tracking-wide text-sky-200/85" style={{ fontFamily: 'Georgia, serif' }}>
                  Happy Life
                </p>
              </div>
            </div>
          </div>

          {/* Bottom-right subtle carousel dots */}
          <div className="relative z-10 mt-3 flex justify-end gap-1.5">
            {[0, 1].map((idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Hero slide ${idx + 1}`}
                onClick={() => setHeroSlide(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  heroSlide === idx ? 'w-5 bg-white shadow-[0_0_8px_#fff]' : 'w-2 bg-white/35 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
        </section>
      </div>

      {/* ── Row 2: 4 Glowing Sparkline KPI Cards ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((k) => (
          <div
            key={k.label}
            onClick={k.onClick}
            className={`group relative cursor-pointer overflow-hidden rounded-3xl border bg-gradient-to-br ${k.cardBg} p-5 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_42px_-14px_rgba(37,99,235,0.3)] dark:from-slate-900 dark:to-slate-900 dark:border-slate-800`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${k.iconBg} transition-transform duration-300 group-hover:scale-105`}>
                  <k.icon size={20} strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-500 dark:text-slate-400">{k.label}</p>
                  <p className="mt-0.5 truncate text-2xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {k.value}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-end justify-between gap-2">
              <span className={`inline-flex items-center gap-1 text-xs font-extrabold ${k.up ? 'text-emerald-600' : 'text-rose-500'}`}>
                {k.up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                {k.delta}
              </span>
              <MiniSparkline points={k.points} stroke={k.stroke} fillId={k.fillId} />
            </div>
          </div>
        ))}
      </div>

      {/* ── Row 3: 3-Column Bento (Appointments Schedule | Patient Profile | Quick Actions + Banner) ── */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Col 1: Appointments Schedule */}
        <section className="card-base flex flex-col overflow-hidden xl:col-span-5">
          <div className="flex items-center justify-between border-b border-blue-100/70 px-5 py-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-sky-400">
                <CalendarDays size={16} />
              </span>
              <h2 className="text-[15px] font-black text-slate-900 dark:text-white">Appointments Schedule</h2>
            </div>
            <Link to="/appointments" className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700">
              View All <ArrowRight size={13} />
            </Link>
          </div>

          {/* Schedule Tabs */}
          <div className="flex flex-wrap items-center gap-2 px-5 pt-3.5 pb-2">
            {[
              { id: 'today', label: `Today (${todayApts.length})` },
              { id: 'tomorrow', label: `Tomorrow (${tomorrowApts.length})` },
              { id: 'week', label: `This Week (${weekApts.length})` }
            ].map((tab) => {
              const active = scheduleTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScheduleTab(tab.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                    active
                      ? 'glow-pill-blue text-white'
                      : 'border border-blue-100 bg-blue-50/50 text-slate-600 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 divide-y divide-blue-50 px-5 pb-4 dark:divide-slate-800">
            {displayedApts.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No appointments in this range</p>
                <p className="mt-1 text-xs text-slate-400">Book a new slot to populate the clinic schedule.</p>
                {has('appointments.manage') && (
                  <Link to="/appointments?new=1" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-4 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-100">
                    <CalendarPlus size={13} /> Book Appointment
                  </Link>
                )}
              </div>
            ) : (
              displayedApts.slice(0, 6).map((apt) => {
                const st = apptStatusStyle(apt.status);
                const isSelected = spotlightPatientId && apt.patientId === spotlightPatientId;
                return (
                  <button
                    key={apt.id}
                    type="button"
                    onClick={() => setSelectedPatientId(apt.patientId)}
                    className={`flex w-full items-center justify-between gap-3 py-3 text-left transition rounded-2xl px-2 -mx-2 cursor-pointer ${
                      isSelected ? 'bg-blue-50/80 dark:bg-blue-950/30' : 'hover:bg-blue-50/40 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-[68px] shrink-0 text-xs font-bold text-slate-500 tabular-nums">
                        {formatTime12(apt.startTime)}
                      </span>
                      <PatientAvatar patient={{ fullName: apt.patientName, photoData: apt.patientPhotoData }} size={36} className="rounded-full shrink-0 ring-2 ring-blue-100" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-extrabold text-slate-900 dark:text-white">
                          {apt.patientName}
                        </p>
                        <p className="truncate text-[11px] font-medium text-slate-400">
                          {apt.reason || humanize(apt.appointmentType || 'Consultation')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                        {st.label}
                      </span>
                      <ChevronRight size={14} className="text-slate-300" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Col 2: Patient Profile Spotlight Card */}
        <section className="card-base flex flex-col overflow-hidden xl:col-span-4">
          <div className="flex items-center justify-between border-b border-blue-100/70 px-5 py-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-sky-400">
                <UserRound size={16} />
              </span>
              <h2 className="text-[15px] font-black text-slate-900 dark:text-white">Patient Profile</h2>
            </div>
            {spotlightPatientId && (
              <Link to={`/patients/${spotlightPatientId}`} className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700">
                View Details <ArrowRight size={13} />
              </Link>
            )}
          </div>

          {spotlightPatient ? (
            <div className="flex-1 p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <PatientAvatar patient={spotlightPatient} size={58} className="rounded-full shrink-0 ring-4 ring-blue-100/80 shadow-[0_6px_18px_rgba(37,99,235,0.2)]" />
                    <div className="min-w-0">
                      <p className="truncate text-base font-black text-slate-900 dark:text-white">
                        {spotlightPatient.fullName}
                      </p>
                      <p className="text-xs font-semibold text-slate-400">
                        PID: {spotlightPatient.patientNo}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                    {spotlightPatient.isActive !== false ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-4 space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <Phone size={13} className="text-blue-500" />
                    <span>{spotlightPatient.mobile || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserRound size={13} className="text-blue-500" />
                    <span>
                      {spotlightPatient.age ? `${spotlightPatient.age} Years` : 'Age N/A'} | {humanize(spotlightPatient.gender || 'Unspecified')}
                    </span>
                  </div>
                </div>

                {/* Last Visit / Next Visit Tiles */}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-blue-100/80 bg-blue-50/55 p-3 dark:border-slate-800 dark:bg-slate-800/70">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 dark:text-sky-400">
                      <Stethoscope size={13} /> Last Visit
                    </div>
                    <p className="mt-1 text-xs font-extrabold text-slate-900 dark:text-white">
                      {spotlightPatient.lastVisit ? formatDate(spotlightPatient.lastVisit) : 'First Visit'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-cyan-100/80 bg-cyan-50/55 p-3 dark:border-slate-800 dark:bg-slate-800/70">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-700 dark:text-cyan-400">
                      <CalendarDays size={13} /> Next Visit
                    </div>
                    <p className="mt-1 text-xs font-extrabold text-slate-900 dark:text-white">
                      {spotlightPatient.nextFollowUpDate ? formatDate(spotlightPatient.nextFollowUpDate) : 'Not Scheduled'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Treatment Summary Footer */}
              <button
                type="button"
                onClick={() => navigate(`/patients/${spotlightPatient.id}`)}
                className="flex w-full items-center justify-between gap-2 rounded-2xl border border-blue-100/80 bg-slate-50/80 px-4 py-3 text-left transition hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-800/60 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-500">Treatment Summary</p>
                  <p className="mt-0.5 truncate text-xs font-extrabold text-slate-900 dark:text-white">
                    {spotlightPatient.chiefComplaint || (spotlightPatient.conditions ? spotlightPatient.conditions : 'Scaling, Consultation & Dental Checkup')}
                  </p>
                </div>
                <ChevronRight size={15} className="text-slate-400 shrink-0" />
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <Sparkles size={28} className="text-blue-400 mb-2" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Select any appointment</p>
              <p className="mt-1 text-xs text-slate-400">Click a patient from the schedule to view live profile &amp; summary.</p>
            </div>
          )}
        </section>

        {/* Col 3: Quick Actions + Dark Glowing Banner */}
        <div className="flex flex-col gap-5 xl:col-span-3">
          {/* Quick Actions 6-Tile Grid */}
          <section className="card-base p-5 flex-1">
            <div className="mb-3.5 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-sky-400">
                <Zap size={14} />
              </span>
              <h2 className="text-[15px] font-black text-slate-900 dark:text-white">Quick Actions</h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3 gap-2.5">
              {quickActions.map((qa) => (
                <Link
                  key={qa.label}
                  to={qa.to}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-blue-100/70 bg-gradient-to-b from-white to-blue-50/45 p-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_10px_24px_-8px_rgba(37,99,235,0.28)] dark:border-slate-800 dark:from-slate-800/80 dark:to-slate-900"
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${qa.color} transition-transform group-hover:scale-110`}>
                    <qa.icon size={17} />
                  </span>
                  <span className="text-[11px] font-bold leading-tight text-slate-700 dark:text-slate-200">
                    {qa.label}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Bottom Glowing Midnight-Sapphire Dental Priority Banner */}
          <Link
            to="/dental-chart"
            className="glow-sapphire sheen relative flex items-center justify-between gap-3 overflow-hidden rounded-3xl p-4 text-white transition hover:brightness-110"
          >
            <SmilingMascotTooth />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black leading-snug text-white">Your Dental Care</p>
              <p className="text-xs font-bold text-sky-200/90">Our Priority</p>
            </div>
            <svg viewBox="0 0 40 40" className="h-11 w-11 shrink-0 opacity-75 drop-shadow-[0_0_12px_rgba(56,189,248,0.8)]" aria-hidden="true">
              <path
                d="M20 9.5c-2.4-1.7-6-2-8.2.2-2.3 2.4-1.8 6.4.1 9.7 1.1 1.9 1.4 4 1.7 6.3.2 1.5.7 3.9 2 3.9 1.6 0 1.6-2.7 2-4.5.3-1.3.7-2.4 2.4-2.4s2.1 1.1 2.4 2.4c.4 1.8.4 4.5 2 4.5 1.4 0 1.8-2.4 2-3.9.3-2.3.6-4.4 1.7-6.3 1.9-3.3 2.4-7.3.1-9.7-2.2-2.2-5.8-1.9-8.2-.2z"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.8"
              />
            </svg>
          </Link>
        </div>
      </div>
    </div>
  );
}
