import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Play,
  CheckCircle2,
  RefreshCw,
  Users,
  MessageCircle,
  Armchair,
  UserPlus,
  Radio,
  HeartPulse,
  Star,
  Activity,
  ChevronRight
} from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../services/auth.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { todayISO, formatTime, humanize } from '../../utils/format.js';
import { Spinner, ErrorState } from '../../components/ui/States.jsx';
import PatientAvatar from '../../components/PatientAvatar.jsx';
import queueSpotlightChair from '../../assets/dental/queue-spotlight-chair.jpg';
import queueHealthTooth from '../../assets/dental/queue-health-tooth.jpg';
import queueClinicalFloorPanoramic from '../../assets/dental/queue-clinical-floor-panoramic.jpg';

const DENTAL_CHAIRS = [
  { id: 'chair-1', label: 'Chair 1', defaultState: 'Ready', dotColor: 'bg-sky-500' },
  { id: 'chair-2', label: 'Chair 2', defaultState: 'Ready', dotColor: 'bg-sky-500' },
  { id: 'chair-3', label: 'Chair 3', defaultState: 'Standby', dotColor: 'bg-slate-400' },
  { id: 'chair-4', label: 'Chair 4', defaultState: 'Cleaning', dotColor: 'bg-violet-500' }
];

function GlassWaveRibbon({ id }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 90"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-14 w-full opacity-90"
    >
      <defs>
        <linearGradient id={`${id}-wave-a`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0284c7" stopOpacity="0.88" />
          <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.82" />
        </linearGradient>
        <linearGradient id={`${id}-wave-b`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <path
        d="M0 54 C140 84, 300 22, 470 54 C620 82, 720 40, 800 28 L800 90 L0 90 Z"
        fill={`url(#${id}-wave-b)`}
      />
      <path
        d="M0 68 C170 92, 340 42, 520 68 C660 88, 745 58, 800 48 L800 90 L0 90 Z"
        fill={`url(#${id}-wave-a)`}
      />
    </svg>
  );
}

export default function QueuePage() {
  const { has } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(todayISO());

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['queue', date],
    queryFn: async () => (await api.get(`/appointments/queue?date=${date}`)).data,
    refetchInterval: 30_000
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => api.post(`/appointments/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Patient status updated');
    },
    onError: (err) => toast.error(err.message)
  });

  const startConsultation = async (appointment) => {
    try {
      const res = await api.post('/consultations', {
        patientId: appointment.patientId,
        appointmentId: appointment.id
      });
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      navigate(`/consultations/${res.data.id}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openWhatsApp = (e, mobile, patientName) => {
    e.stopPropagation();
    if (!mobile) {
      toast.error('No mobile number on file');
      return;
    }
    const clean = mobile.replace(/\D/g, '');
    const num = clean.length === 10 ? `91${clean}` : clean;
    const msg = encodeURIComponent(
      `Hello ${patientName}, your dental chair is ready at ZhanX Dental Clinic. Please step in.`
    );
    window.open(`https://wa.me/${num}?text=${msg}`, '_blank');
  };

  const groups = useMemo(() => {
    const rows = data || [];
    return {
      waiting: rows.filter((r) => ['checked_in', 'waiting', 'scheduled', 'confirmed'].includes(r.status)),
      consulting: rows.filter((r) => r.status === 'in_consultation'),
      completed: rows.filter((r) => r.status === 'completed')
    };
  }, [data]);

  const spotlightPatient = groups.consulting[0] || groups.waiting[0] || null;
  const isSpotlightActive = groups.consulting.length > 0;

  const efficiencyPct = useMemo(() => {
    const total = (data || []).length;
    if (total === 0) return 92;
    const active = groups.consulting.length + groups.completed.length;
    return Math.min(99, Math.max(76, Math.round(78 + (active / total) * 20)));
  }, [data, groups.consulting.length, groups.completed.length]);

  const chairUsePct = useMemo(() => {
    const occupied = groups.consulting.length;
    if (occupied === 0) return 86;
    return Math.min(100, Math.round((occupied / 4) * 100));
  }, [groups.consulting.length]);

  const queueRows = useMemo(() => {
    const combined = [...groups.waiting, ...groups.consulting];
    return combined.slice(0, 5);
  }, [groups.waiting, groups.consulting]);

  const efficiencyArcLen = 198;
  const efficiencyOffset = efficiencyArcLen * (1 - efficiencyPct / 100);

  return (
    <div className="space-y-4 animate-fade-in">
      {isLoading ? (
        <div className="flex justify-center py-24">
          <Spinner size={28} />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <>
          {/* ── Top Row: Live Chair Spotlight (Left) + Clinic Health Score (Right) ── */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
            {/* 1. Live Chair Spotlight Card */}
            <div className="lg:col-span-7 relative overflow-hidden rounded-[26px] border border-sky-200/90 bg-gradient-to-br from-white via-[#f3f9ff] to-[#e4f1ff] p-5 pb-6 shadow-[0_18px_40px_-20px_rgba(37,99,235,0.28)]">
              {/* Right-side 3D Operatory Backdrop (Vibrant Electric Blue & Crisp Daylight) */}
              <img
                src={queueSpotlightChair}
                alt="Live Dental Operatory Chair"
                className="pointer-events-none absolute right-0 top-0 h-full w-[72%] object-cover object-center brightness-[1.08] contrast-[1.08] saturate-[1.55]"
                style={{
                  maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 64%, rgba(0,0,0,0) 98%)',
                  WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 64%, rgba(0,0,0,0) 98%)'
                }}
              />
              <GlassWaveRibbon id="spotlight" />

              {/* Header */}
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Radio size={22} className="text-blue-600 shrink-0" />
                  <div>
                    <h2 className="text-[16px] font-extrabold tracking-tight text-slate-900 leading-tight">
                      Live Chair Spotlight
                    </h2>
                    <p className="text-[11.5px] font-medium text-slate-500">
                      Real-time chair status &amp; patient flow
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-100 bg-white/90 px-3 py-1 text-[11px] font-bold text-slate-800 shadow-sm backdrop-blur-md">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isSpotlightActive ? 'bg-emerald-500 animate-pulse' : 'bg-emerald-500'
                    }`}
                  />
                  {isSpotlightActive ? 'Active Care' : 'Active Care'}
                </span>
              </div>

              {/* Left Gauge + Patient Info */}
              <div className="relative z-10 mt-3 flex flex-col justify-between gap-2 max-w-[250px]">
                {/* Arc Gauge */}
                <div className="relative flex flex-col items-center justify-center w-[166px]">
                  <svg className="h-[100px] w-[166px] overflow-visible" viewBox="0 0 180 110">
                    <defs>
                      <linearGradient id="spotlightArc" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#1d4ed8" />
                        <stop offset="60%" stopColor="#0284c7" />
                        <stop offset="100%" stopColor="#38bdf8" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 24 94 A 66 66 0 1 1 156 94"
                      fill="none"
                      stroke="#dbeafe"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 24 94 A 66 66 0 1 1 156 94"
                      fill="none"
                      stroke="url(#spotlightArc)"
                      strokeWidth="12"
                      strokeDasharray="280"
                      strokeDashoffset={isSpotlightActive ? '78' : '125'}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
                    <span className="text-[18px] font-black tracking-tight text-slate-900">
                      Chair 1
                    </span>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[10.5px] font-bold text-white shadow-sm ${
                        isSpotlightActive
                          ? 'bg-gradient-to-r from-blue-600 to-sky-500'
                          : 'bg-gradient-to-r from-blue-600 to-sky-500'
                      }`}
                    >
                      <span>{isSpotlightActive ? 'In Treatment' : spotlightPatient ? 'Next Up' : 'Ready'}</span>
                      <Activity size={11} />
                    </span>
                  </div>
                </div>

                {/* Unboxed Patient Info Row matching reference */}
                {spotlightPatient ? (
                  <div
                    onClick={() =>
                      isSpotlightActive
                        ? startConsultation(spotlightPatient)
                        : has('queue.manage') &&
                          statusMutation.mutate({
                            id: spotlightPatient.id,
                            status: 'in_consultation'
                          })
                    }
                    className="flex items-center gap-3 cursor-pointer group pt-1"
                  >
                    <PatientAvatar
                      patient={{
                        id: spotlightPatient.patientId,
                        fullName: spotlightPatient.patientName,
                        hasPhoto: spotlightPatient.hasPhoto
                      }}
                      size={44}
                      className="rounded-full ring-2 ring-white shadow-sm shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-extrabold text-slate-900 group-hover:text-blue-700 transition">
                        {spotlightPatient.patientName}
                      </p>
                      <p className="truncate text-[11px] font-semibold text-slate-500">
                        PID : {spotlightPatient.patientNo || '—'}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
                        <Clock size={11} className="text-blue-600" />
                        <span>{formatTime(spotlightPatient.startTime)}</span>
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="pt-1">
                    <p className="text-[14px] font-extrabold text-slate-800">All Chairs Ready</p>
                    <p className="text-[11px] font-medium text-slate-500">
                      Sanitized &amp; awaiting check-in
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Clinic Health Score Card */}
            <div className="lg:col-span-5 relative overflow-hidden rounded-[26px] border border-sky-200/90 bg-gradient-to-br from-white via-[#f3f9ff] to-[#e4f1ff] p-5 pb-5 shadow-[0_18px_40px_-20px_rgba(37,99,235,0.28)] flex flex-col justify-between">
              <GlassWaveRibbon id="health" />

              {/* Header */}
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <HeartPulse size={22} className="text-blue-600 shrink-0" />
                  <div>
                    <h2 className="text-[16px] font-extrabold tracking-tight text-slate-900 leading-tight">
                      Clinic Health Score
                    </h2>
                    <p className="text-[11.5px] font-medium text-slate-500">Overall Performance</p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/90 px-2.5 py-1 text-[11px] font-bold text-emerald-700 shadow-xs">
                  <Star size={11} className="fill-emerald-500 text-emerald-500" />
                  Excellent
                </span>
              </div>

              {/* Center Gauge + 3D Glowing Tooth */}
              <div className="relative z-10 my-1 flex items-center justify-between gap-2 px-1">
                <div className="relative flex flex-col items-center justify-center w-[178px]">
                  <svg className="h-[100px] w-[178px] overflow-visible" viewBox="0 0 180 105">
                    <defs>
                      <linearGradient id="healthArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#2dd4bf" />
                        <stop offset="50%" stopColor="#0ea5e9" />
                        <stop offset="100%" stopColor="#1d4ed8" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 22 92 A 68 68 0 0 1 158 92"
                      fill="none"
                      stroke="#dbeafe"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 22 92 A 68 68 0 0 1 158 92"
                      fill="none"
                      stroke="url(#healthArcGrad)"
                      strokeWidth="12"
                      strokeDasharray={efficiencyArcLen}
                      strokeDashoffset={efficiencyOffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute bottom-1 text-center">
                    <div className="text-[32px] font-black tracking-tight text-slate-900 leading-none">
                      {efficiencyPct}
                      <span className="text-lg font-extrabold">%</span>
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-slate-600">
                      Clinic Efficiency
                    </p>
                  </div>
                </div>

                {/* 3D Tooth Illustration (Bright Glossy Pearl-White + Glowing Cyan Ring) */}
                <div className="relative flex h-[142px] w-[142px] shrink-0 items-center justify-center">
                  <span className="pointer-events-none absolute inset-4 rounded-full bg-cyan-300/35 blur-xl" />
                  <img
                    src={queueHealthTooth}
                    alt="Clinic Efficiency 3D Tooth"
                    className="relative z-10 h-full w-full scale-110 object-contain brightness-[1.12] contrast-[1.06] saturate-[1.45] drop-shadow-[0_12px_22px_rgba(14,165,233,0.34)]"
                    style={{
                      maskImage: 'radial-gradient(circle, black 48%, transparent 74%)',
                      WebkitMaskImage: 'radial-gradient(circle, black 48%, transparent 74%)'
                    }}
                  />
                </div>
              </div>

              {/* Bottom 3 Frosted Mini Metric Pills */}
              <div className="relative z-10 grid grid-cols-3 gap-2.5">
                <div className="flex items-center gap-2 rounded-2xl border border-white/95 bg-white/85 px-3 py-2 shadow-sm backdrop-blur-md">
                  <Users size={15} className="text-blue-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-black text-slate-900 leading-tight">
                      {chairUsePct}%
                    </p>
                    <p className="truncate text-[10px] font-semibold text-slate-500">Chair Use</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-2xl border border-white/95 bg-white/85 px-3 py-2 shadow-sm backdrop-blur-md">
                  <Clock size={15} className="text-blue-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-black text-slate-900 leading-tight">92%</p>
                    <p className="truncate text-[10px] font-semibold text-slate-500">On-Time</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-2xl border border-white/95 bg-white/85 px-3 py-2 shadow-sm backdrop-blur-md">
                  <Star size={15} className="fill-blue-600 text-blue-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-black text-slate-900 leading-tight">88%</p>
                    <p className="truncate text-[10px] font-semibold text-slate-500">Collection</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ── Bottom Full-Width Card: Seamless Panoramic 4-Chair Clinical Floor + Patient Queue ── */}
          <section className="relative overflow-hidden rounded-[26px] border border-sky-200/90 bg-gradient-to-br from-white via-[#f3f9ff] to-[#e4f1ff] shadow-[0_18px_40px_-20px_rgba(37,99,235,0.28)]">
            <GlassWaveRibbon id="floor" />

            {/* Header */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
              <div className="flex items-center gap-2.5">
                <Armchair size={22} className="text-blue-600 shrink-0" />
                <div>
                  <h2 className="text-[16px] font-extrabold tracking-tight text-slate-900 leading-tight">
                    Operator Chairs · Live Clinical Floor
                  </h2>
                  <p className="text-[11.5px] font-medium text-slate-600">
                    Real-time room occupancy and chair transitions
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  title="Sync Queue"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-sky-200/80 bg-white/95 text-sky-600 shadow-xs hover:bg-sky-50"
                >
                  <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/appointments?new=1')}
                  title="Check-in Patient"
                  className="inline-flex h-7 items-center gap-1 rounded-full bg-gradient-to-r from-[#2563eb] to-[#0ea5e9] px-3 text-[10.5px] font-bold text-white shadow-sm hover:opacity-95"
                >
                  <UserPlus size={11} />
                  <span>Check-in</span>
                </button>
                <span className="inline-flex items-center gap-2 rounded-full border border-sky-100 bg-white/95 px-3.5 py-1 text-[11px] font-bold text-slate-800 shadow-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  {groups.consulting.length} of 4 Chairs Occupied
                </span>
              </div>
            </div>

            {/* Interactive Floor Container (Left) + Crisp Frosted Patient Queue Panel (Right) */}
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 px-5 pb-6 pt-3 items-stretch min-h-[295px]">
              {/* Left 8.5 cols -> Panoramic 4-Bay Scene Fits Strictly Inside This Container So All 4 Chairs Stay Visible */}
              <div className="lg:col-span-8 xl:col-span-9 relative overflow-hidden rounded-[22px] border border-sky-200/80 bg-[#eef7ff] shadow-[inset_0_0_24px_rgba(56,189,248,0.18)]">
                <img
                  src={queueClinicalFloorPanoramic}
                  alt="Live Dental Operatory Floor"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[18%_62%] brightness-[1.08] contrast-[1.08] saturate-[1.6]"
                />

                <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2 items-start h-full min-h-[250px] px-3 pt-3 pb-2">
                  {DENTAL_CHAIRS.map((chair, idx) => {
                    const occupant = groups.consulting[idx] || null;
                    const canSeat = !occupant && groups.waiting.length > 0 && has('queue.manage');
                    const statusLabel = occupant ? 'In Treatment' : chair.defaultState;

                    return (
                      <div
                        key={chair.id}
                        onClick={() => {
                          if (occupant) {
                            startConsultation(occupant);
                          } else if (canSeat) {
                            statusMutation.mutate({
                              id: groups.waiting[0].id,
                              status: 'in_consultation'
                            });
                          }
                        }}
                        className={`group flex flex-col items-center justify-between h-full transition ${
                          occupant || canSeat ? 'cursor-pointer' : ''
                        }`}
                      >
                        {/* Floating Chair Status Pill Above Each Bay */}
                        <div
                          className={`flex flex-col items-center rounded-2xl px-3.5 py-1.5 text-center shadow-md backdrop-blur-md transition-transform group-hover:-translate-y-0.5 ${
                            occupant
                              ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white'
                              : 'border border-white/95 bg-white/95 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-[11.5px] font-extrabold leading-tight">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                occupant ? 'bg-white animate-pulse' : chair.dotColor
                              }`}
                            />
                            <span>{chair.label}</span>
                          </div>
                          <span
                            className={`text-[10px] font-semibold ${
                              occupant ? 'text-emerald-50' : 'text-slate-500'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>

                        {/* Bottom Interactive Chip (only shown when occupied or ready to seat) */}
                        {occupant ? (
                          <div className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white/95 px-2.5 py-1 text-[10.5px] shadow-md backdrop-blur-md">
                            <span className="max-w-[95px] truncate font-extrabold text-slate-800">
                              {occupant.patientName}
                            </span>
                            {has('queue.manage') && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  statusMutation.mutate({ id: occupant.id, status: 'completed' });
                                }}
                                className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700 hover:bg-emerald-100"
                              >
                                Done
                              </button>
                            )}
                          </div>
                        ) : canSeat ? (
                          <span className="opacity-0 group-hover:opacity-100 transition rounded-full border border-sky-200 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-blue-600 shadow-sm">
                            + Seat {groups.waiting[0].patientName.split(' ')[0]}
                          </span>
                        ) : (
                          <span className="h-5" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right 3.5 cols -> Crisp White Frosted Patient Queue Card */}
              <div className="lg:col-span-4 xl:col-span-3 flex flex-col justify-between rounded-[22px] border border-white bg-white/96 p-3.5 shadow-[0_14px_34px_-14px_rgba(37,99,235,0.22)]">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <Users size={15} className="text-blue-600" />
                      <h3 className="text-[13.5px] font-extrabold text-slate-900">Patient Queue</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/appointments')}
                      className="inline-flex items-center gap-0.5 text-[11px] font-bold text-blue-600 hover:text-blue-700"
                    >
                      <span>View All</span>
                      <ChevronRight size={13} />
                    </button>
                  </div>

                  {queueRows.length === 0 ? (
                    <div className="py-12 text-center">
                      <CheckCircle2 size={24} className="mx-auto text-emerald-500/80" />
                      <p className="mt-2 text-xs font-bold text-slate-700">Queue is Clear</p>
                      <p className="text-[10.5px] text-slate-400">No patients waiting right now</p>
                    </div>
                  ) : (
                    <ul className="mt-1.5 divide-y divide-slate-100">
                      {queueRows.map((r, idx) => {
                        const isWaiting = ['checked_in', 'waiting'].includes(r.status);
                        const isInChair = r.status === 'in_consultation';
                        return (
                          <li
                            key={r.id}
                            className="group flex items-center justify-between gap-2 py-2 transition hover:bg-sky-50/50 rounded-xl px-1"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <PatientAvatar
                                patient={{
                                  id: r.patientId,
                                  fullName: r.patientName,
                                  hasPhoto: r.hasPhoto
                                }}
                                size={32}
                                className="rounded-full ring-1 ring-sky-100 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-[12px] font-extrabold text-slate-900">
                                  {r.patientName}
                                </p>
                                <p className="truncate text-[9.5px] font-semibold text-slate-400">
                                  PID : {r.patientNo || '—'}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isInChair ? (
                                <button
                                  type="button"
                                  onClick={() => startConsultation(r)}
                                  className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-200"
                                >
                                  In Chair
                                </button>
                              ) : isWaiting && has('queue.manage') ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    statusMutation.mutate({ id: r.id, status: 'in_consultation' })
                                  }
                                  title="Call into Chair"
                                  className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-blue-700 hover:bg-blue-600 hover:text-white transition"
                                >
                                  <Play size={9} className="fill-current" />
                                  <span>Waiting</span>
                                </button>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                                  {humanize(r.status) || 'Pending'}
                                </span>
                              )}

                              {r.mobile && (
                                <button
                                  type="button"
                                  onClick={(e) => openWhatsApp(e, r.mobile, r.patientName)}
                                  title="WhatsApp Patient"
                                  className="hidden group-hover:inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                                >
                                  <MessageCircle size={11} />
                                </button>
                              )}

                              <span className="text-[11px] font-black text-slate-500 w-5 text-right">
                                #{idx + 1}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
