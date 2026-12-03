import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search, X, Loader2, ChevronDown, ChevronRight, KeyRound, LogOut, Bell,
  UserPlus, CalendarDays, PackageX, CheckCircle2,
  Sun, Moon, Tablet, Menu, Volume2, Building2
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';
import { useTheme } from '../services/theme.jsx';
import { useClinic } from '../hooks/useClinic.js';
import { initials } from '../utils/format.js';
import { ConfirmDialog } from '../components/ui/Modal.jsx';
import { requestNotificationPermission, playChimeSound } from '../services/soundAndNotification.js';

function useOutsideClose(onClose) {
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);
  return ref;
}

const CRUMBS = [
  { match: /^\/$/, trail: ['Home', 'Dashboard'] },
  { match: /^\/patients$/, trail: ['Clinic', 'Patients'] },
  { match: /^\/patients\/new$/, trail: ['Clinic', 'Patients', 'New Patient'] },
  { match: /^\/patients\/[^/]+\/edit$/, trail: ['Clinic', 'Patients', 'Edit'] },
  { match: /^\/patients\/[^/]+$/, trail: ['Clinic', 'Patients', 'Profile'] },
  { match: /^\/appointments$/, trail: ['Clinic', 'Appointments'] },
  { match: /^\/queue$/, trail: ['Clinic', 'Waiting Room'] },
  { match: /^\/consultations/, trail: ['Treatment', 'Consultations'] },
  { match: /^\/dental-chart/, trail: ['Treatment', 'Dental Chart'] },
  { match: /^\/treatment-plans/, trail: ['Treatment', 'Treatment Plans'] },
  { match: /^\/prescriptions$/, trail: ['Treatment', 'Prescriptions'] },
  { match: /^\/doctors$/, trail: ['Treatment', 'Doctors'] },
  { match: /^\/follow-ups$/, trail: ['Follow-up', 'Next Visits'] },
  { match: /^\/invoices/, trail: ['Billing', 'Invoices'] },
  { match: /^\/payments$/, trail: ['Billing', 'Payments'] },
  { match: /^\/claims$/, trail: ['Billing', 'Insurance Claims'] },
  { match: /^\/inventory$/, trail: ['Operations', 'Inventory'] },
  { match: /^\/labs$/, trail: ['Operations', 'Lab Management'] },
  { match: /^\/reports$/, trail: ['Operations', 'Reports'] },
  { match: /^\/masters$/, trail: ['Settings', 'Master Records'] },
  { match: /^\/admin\/users$/, trail: ['Settings', 'Users & Roles'] },
  { match: /^\/admin\/clinic$/, trail: ['Settings', 'Clinic Settings'] },
  { match: /^\/admin\/backups$/, trail: ['Settings', 'Backups'] },
  { match: /^\/admin\/audit$/, trail: ['Settings', 'Audit Logs'] },
  { match: /^\/change-password$/, trail: ['Account', 'Change Password'] }
];

function useTrail() {
  const { pathname } = useLocation();
  return useMemo(() => CRUMBS.find((c) => c.match.test(pathname))?.trail || ['Home', 'Workspace'], [pathname]);
}

export function GlobalSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [debounced, setDebounced] = useState('');
  const inputRef = useRef(null);
  const ref = useOutsideClose(() => setOpen(false));

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const { data, isFetching } = useQuery({
    queryKey: ['global-search', debounced],
    queryFn: async () => {
      if (!debounced) return { patients: [] };
      const res = await api.get(`/patients?q=${encodeURIComponent(debounced)}&pageSize=5`);
      return { patients: res.data || [] };
    },
    enabled: Boolean(debounced),
    staleTime: 30_000
  });

  const results = data?.patients || [];

  const goToPatient = (p) => {
    setOpen(false);
    setQ('');
    navigate(`/patients/${p.id}`);
  };

  return (
    <div ref={ref} className="relative w-full max-w-[200px] sm:max-w-[320px] md:max-w-[420px] lg:max-w-[480px]">
      <div
        className={`flex h-10 w-full items-center gap-2.5 rounded-full border bg-white/95 px-3.5 text-xs transition-all duration-200 dark:bg-slate-800/90 ${
          focused
            ? 'border-blue-400 ring-4 ring-blue-500/15 shadow-[0_6px_22px_rgba(37,99,235,0.22)]'
            : 'border-white/90 shadow-[0_4px_18px_-6px_rgba(37,99,235,0.16)] hover:border-blue-200 dark:border-slate-700'
        }`}
      >
        <Search size={15} className="shrink-0 text-blue-500/70" />
        <input
          ref={inputRef}
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setFocused(true);
            setOpen(true);
          }}
          onBlur={() => setFocused(false)}
          placeholder="Search Patient, Mobile, or ID..."
          className="w-full bg-transparent text-[12.5px] font-medium text-slate-800 placeholder-slate-400 outline-none dark:text-slate-100"
        />
        {isFetching ? (
          <Loader2 size={14} className="shrink-0 animate-spin text-blue-600" />
        ) : q ? (
          <button type="button" onClick={() => setQ('')} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X size={13} />
          </button>
        ) : (
          <span className="hidden items-center gap-0.5 rounded-md border border-blue-100 bg-blue-50/70 px-1.5 py-0.5 text-[10px] font-bold text-blue-600 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            ⌘K
          </span>
        )}
      </div>

      {open && debounced && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800">
          {results.length > 0 ? (
            <ul className="max-h-[300px] divide-y divide-slate-100 overflow-y-auto py-1 dark:divide-slate-700/60">
              {results.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => goToPatient(p)}
                    className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-blue-50/70 dark:hover:bg-slate-700/60 cursor-pointer"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
                      {initials(p.fullName)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">
                        {p.fullName}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        {p.patientNo} · {p.mobile}
                      </span>
                    </span>
                    <ChevronRight size={14} className="text-slate-300" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-3 text-center text-xs text-slate-400">
              {isFetching ? 'Searching clinical database…' : 'No patients found matching this query.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function NewPatientCta() {
  const navigate = useNavigate();
  const { has } = useAuth();
  if (!has('patients.create') && !has('appointments.manage')) return null;

  return (
    <button
      type="button"
      onClick={() => navigate(has('patients.create') ? '/patients/new' : '/appointments?new=1')}
      className="glow-pill-blue hidden items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-white transition hover:brightness-110 sm:inline-flex cursor-pointer"
    >
      <UserPlus size={14} className="text-white" />
      <span>{has('patients.create') ? '+ New Patient' : '+ Book Visit'}</span>
    </button>
  );
}

function Notifications() {
  const { has } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(() => setOpen(false));
  const allowed = has('inventory.view');

  const { data } = useQuery({
    queryKey: ['inventory-alerts'],
    queryFn: async () => (await api.get('/inventory/alerts')).data,
    enabled: allowed,
    refetchInterval: 120_000
  });

  const low = data?.lowStock?.length || 0;
  const expiring = data?.expiring?.length || 0;
  const total = low + expiring;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((v) => !v)}
        className="btn-header relative"
      >
        <Bell size={16} />
        {total > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white shadow-[0_0_8px_rgba(244,63,94,0.65)] dark:ring-slate-900">
            {total}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-blue-100 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-800">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 dark:border-slate-700">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Alerts</span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200/70">
              {total} Pending
            </span>
          </div>

          <div className="border-b border-slate-100 p-2.5 bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-800 dark:text-white">Sound Alerts</p>
                <p className="text-[10px] text-slate-400">Chime when patient checks in</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  playChimeSound('arrival');
                  await requestNotificationPermission();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[10.5px] font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
              >
                <Volume2 size={12} />
                <span>Test</span>
              </button>
            </div>
          </div>

          <div className="p-1">
            {total === 0 ? (
              <div className="flex items-center gap-2 px-3 py-4 text-xs text-slate-500">
                <CheckCircle2 size={16} className="text-emerald-500" />
                All supplies and clinic alerts are normal.
              </div>
            ) : (
              <div className="space-y-1">
                {low > 0 && (
                  <button
                    type="button"
                    onClick={() => { setOpen(false); navigate('/inventory?lowStock=true'); }}
                    className="flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left transition hover:bg-blue-50/70 dark:hover:bg-slate-700/60 cursor-pointer"
                  >
                    <PackageX size={16} className="mt-0.5 text-amber-500" />
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{low} supplies low on stock</p>
                      <p className="text-[11px] text-slate-400">Order replacements</p>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ThemeToggle() {
  const { toggleTheme, isDark } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle theme"
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className="btn-header"
    >
      {isDark ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-slate-600" />}
    </button>
  );
}

function ClinicAccountPill() {
  const { user, logout } = useAuth();
  const { data: clinic } = useClinic();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ref = useOutsideClose(() => setOpen(false));

  const clinicShort = clinic?.clinicName || 'ZhanX Clinic';
  const branch = clinic?.address ? clinic.address.split(',')[0].trim() : 'Main Clinic';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-white/90 bg-white/90 p-1 pr-3 shadow-[0_4px_16px_-6px_rgba(37,99,235,0.22)] transition hover:border-blue-200 hover:bg-white dark:border-slate-700 dark:bg-slate-800/90 cursor-pointer"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-sky-400 text-white shadow-[0_0_12px_rgba(37,99,235,0.45)]">
          <Building2 size={14} />
        </span>
        <div className="hidden text-left xl:block leading-tight">
          <p className="max-w-[125px] truncate text-[12px] font-extrabold text-slate-900 dark:text-white">
            {clinicShort}
          </p>
          <p className="max-w-[125px] truncate text-[10px] font-semibold text-blue-600 dark:text-sky-400">
            {branch}
          </p>
        </div>
        <ChevronDown size={13} className="text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-blue-100 bg-white p-1 shadow-2xl dark:border-slate-700 dark:bg-slate-800">
          <div className="border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-700">
            <p className="text-xs font-bold text-slate-800 dark:text-white">{user?.fullName}</p>
            <p className="text-[11px] text-slate-400">@{user?.username} · {user?.roleName}</p>
          </div>
          <div className="p-1">
            <button
              type="button"
              onClick={() => { setOpen(false); navigate('/kiosk'); }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:bg-blue-50/70 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Tablet size={14} className="text-blue-500" /> Tablet Self Check-in
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); navigate('/change-password'); }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:bg-blue-50/70 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            >
              <KeyRound size={14} className="text-slate-400" /> Change password
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); setConfirm(true); }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Sign out"
        message="You will be returned to the sign-in screen. Any unsaved form changes will be lost."
        confirmLabel="Sign out"
        tone="danger"
        onConfirm={async () => {
          setConfirm(false);
          await logout();
          navigate('/login');
        }}
      />
    </div>
  );
}

export default function Topbar({ onToggleSidebar, onToggleMobile }) {
  const trail = useTrail();
  const navigate = useNavigate();

  return (
    <header className="sticky top-2 sm:top-3 z-30 mx-auto w-[calc(100%-1rem)] sm:w-[calc(100%-1.5rem)] max-w-[1680px] rounded-2xl border border-white/90 bg-white/75 px-3 sm:px-4 py-2 sm:py-2.5 shadow-[0_14px_34px_-16px_rgba(37,99,235,0.22)] backdrop-blur-2xl transition-all dark:border-slate-800/80 dark:bg-slate-900/80">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Sidebar Toggle + Compact Search */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onToggleMobile}
            aria-label="Open mobile menu"
            className="btn-header lg:hidden cursor-pointer shrink-0"
          >
            <Menu size={18} />
          </button>

          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar"
            className="btn-header hidden lg:flex cursor-pointer shrink-0"
          >
            <Menu size={17} />
          </button>

          <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 shrink-0 mr-1">
            {trail.map((item, idx) => (
              <span key={item} className="flex items-center gap-1">
                {idx > 0 && <ChevronRight size={11} className="text-slate-300" />}
                <span className={idx === trail.length - 1 ? 'text-slate-700 dark:text-white' : ''}>{item}</span>
              </span>
            ))}
          </span>

          <GlobalSearch />
        </div>

        {/* Right: + New Patient, Bell, Calendar, Theme, Clinic Pill */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <NewPatientCta />
          <Notifications />
          <button
            type="button"
            onClick={() => navigate('/appointments')}
            aria-label="Appointments Calendar"
            title="View Appointments"
            className="btn-header hidden sm:inline-flex"
          >
            <CalendarDays size={16} className="text-blue-600 dark:text-sky-400" />
          </button>
          <ThemeToggle />
          <ClinicAccountPill />
        </div>
      </div>
    </header>
  );
}
