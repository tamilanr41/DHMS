import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, CalendarDays, ListOrdered, Stethoscope, Grid3X3, ClipboardList,
  Pill, ReceiptText, Wallet, Package, FlaskConical, BarChart3, UserCog, Settings, DatabaseBackup,
  ScrollText, ChevronsLeft, ChevronsRight, LogOut, KeyRound, BellRing, ShieldCheck, Layers,
  Activity, Sparkles, ChevronDown, X
} from 'lucide-react';
import { useAuth } from '../services/auth.jsx';
import { useClinic, useBrandImage } from '../hooks/useClinic.js';
import { initials } from '../utils/format.js';
import { ConfirmDialog } from '../components/ui/Modal.jsx';
import Logo from '../components/ui/Logo.jsx';
import heroTooth from '../assets/dental/hero-tooth.svg';
import zhanxBrandLockup from '../assets/dental/zhanx-brand-lockup.png';

const NAV = [
  {
    title: 'Main',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view', end: true },
      { to: '/queue', label: 'Waiting Queue', icon: ListOrdered, permission: 'queue.view', badge: 'Live' }
    ]
  },
  {
    title: 'Dental Clinic',
    items: [
      { to: '/appointments', label: 'Appointments', icon: CalendarDays, permission: 'appointments.view' },
      { to: '/patients', label: 'Patients', icon: Users, permission: 'patients.view' },
      { to: '/follow-ups', label: 'Follow-ups', simpleLabel: 'Next Visits', icon: BellRing, permission: 'appointments.view' },
      { to: '/recalls', label: 'Recall Visits', icon: Activity, permission: 'patients.view' }
    ]
  },
  {
    title: 'Clinical Suite',
    items: [
      { to: '/consultations', label: 'Consultations', icon: Stethoscope, permission: 'consultations.view' },
      { to: '/dental-chart', label: 'Dental Chart', icon: Grid3X3, permission: 'chart.view' },
      { to: '/treatment-plans', label: 'Treatment Plans', icon: ClipboardList, permission: 'plans.view' },
      { to: '/prescriptions', label: 'Prescriptions', simpleLabel: 'Medicines', icon: Pill, permission: 'prescriptions.view' },
      { to: '/doctors', label: 'Doctors', icon: UserCog, permission: 'patients.view' }
    ]
  },
  {
    title: 'Billing & Finance',
    items: [
      { to: '/invoices', label: 'Invoices & Billing', icon: ReceiptText, permission: 'invoices.view' },
      { to: '/payments', label: 'Transactions', simpleLabel: 'Payment History', icon: Wallet, permission: 'payments.view' },
      { to: '/claims', label: 'Insurance Claims', icon: ShieldCheck, permission: 'claims.view' }
    ]
  },
  {
    title: 'Operations',
    items: [
      { to: '/inventory', label: 'Inventory', icon: Package, permission: 'inventory.view' },
      { to: '/labs', label: 'Laboratory Requests', simpleLabel: 'Lab Work', icon: FlaskConical, permission: 'labs.view', labOnly: true },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, permission: 'reports.view' }
    ]
  },
  {
    title: 'Administration',
    items: [
      { to: '/masters', label: 'Master Records', icon: Layers, permission: 'settings.manage' },
      { to: '/admin/users', label: 'Users & Roles', icon: UserCog, permission: 'users.manage' },
      { to: '/admin/clinic', label: 'Clinic Settings', icon: Settings, permission: 'settings.manage' },
      { to: '/admin/backups', label: 'Backup & Restore', icon: DatabaseBackup, permission: 'backups.manage' },
      { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText, permission: 'audit.view' }
    ]
  }
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }) {
  const { user, has, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data: clinic } = useClinic();
  const labEnabled = clinic?.labModuleEnabled !== false;
  const [signOutOpen, setSignOutOpen] = useState(false);
  const navRef = useRef(null);

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex flex-col text-white transition-all duration-300 ${
        mobileOpen
          ? 'translate-x-0 w-[280px] drop-shadow-2xl'
          : '-translate-x-full lg:translate-x-0'
      } ${collapsed ? 'lg:w-[78px]' : 'lg:w-[276px]'}`}
      aria-label="Sidebar"
    >
      {/* True Curved Midnight-Sapphire Silhouette + Luminous Cyan Edge Glow */}
      <svg
        aria-hidden="true"
        viewBox="0 0 280 900"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      >
        <defs>
          <linearGradient id="sb-bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#040b1d" />
            <stop offset="50%" stopColor="#071636" />
            <stop offset="100%" stopColor="#030919" />
          </linearGradient>
          <radialGradient id="sb-top-glow" cx="85%" cy="10%" r="45%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sb-bot-glow" cx="85%" cy="90%" r="45%">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sb-edge-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="20%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#0ea5e9" stopOpacity="0.65" />
            <stop offset="80%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#bae6fd" />
          </linearGradient>
          <filter id="sb-neon-blur" x="-30%" y="-5%" width="160%" height="110%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* Curved Sapphire Body */}
        <path
          d="M0,0 L242,0 C276,65 276,125 273,200 L273,700 C276,775 276,835 242,900 L0,900 Z"
          fill="url(#sb-bg-grad)"
        />
        <path
          d="M0,0 L242,0 C276,65 276,125 273,200 L273,700 C276,775 276,835 242,900 L0,900 Z"
          fill="url(#sb-top-glow)"
        />
        <path
          d="M0,0 L242,0 C276,65 276,125 273,200 L273,700 C276,775 276,835 242,900 L0,900 Z"
          fill="url(#sb-bot-glow)"
        />
        {/* Outer Glowing Neon Cyan Curve */}
        <path
          d="M242,0 C276,65 276,125 273,200 L273,700 C276,775 276,835 242,900"
          fill="none"
          stroke="url(#sb-edge-grad)"
          strokeWidth="3.2"
          filter="url(#sb-neon-blur)"
        />
        {/* Subtle Secondary Inner Ribbon Curve */}
        <path
          d="M210,0 C260,72 264,135 262,215 M262,685 C264,765 260,828 210,900"
          fill="none"
          stroke="#7dd3fc"
          strokeWidth="1.2"
          strokeOpacity="0.4"
        />
      </svg>

      {/* Brand Header */}
      <div className="relative z-10 flex h-[74px] shrink-0 items-center justify-between border-b border-white/10 px-4">
        <NavLink to="/" onClick={() => onCloseMobile?.()} className="flex min-w-0 items-center">
          {!collapsed || mobileOpen ? (
            <img
              src={zhanxBrandLockup}
              alt={clinic?.name || 'ZhanX DentalCare'}
              className="h-11 w-auto max-w-[195px] object-contain drop-shadow-[0_0_12px_rgba(56,189,248,0.45)] select-none"
            />
          ) : (
            <Logo glow className="h-10 w-10 shrink-0 drop-shadow-[0_0_14px_rgba(56,189,248,0.55)]" />
          )}
        </NavLink>

        {/* Mobile Close Button */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
          aria-label="Close sidebar"
        >
          <X size={18} />
        </button>

        {/* Desktop Collapse Toggle */}
        {!collapsed && (
          <button
            type="button"
            onClick={onToggle}
            className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-sky-200/70 transition hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Collapse sidebar"
            title="Collapse sidebar (Ctrl+B)"
          >
            <ChevronsLeft size={16} />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <nav ref={navRef} className="relative z-10 no-scrollbar flex-1 overflow-y-auto px-3.5 py-4" aria-label="Main navigation">
        {NAV.map((group, groupIndex) => {
          const visible = group.items.filter((item) => has(item.permission) && (!item.labOnly || labEnabled));
          if (!visible.length) return null;
          return (
            <div key={group.title} className={groupIndex === 0 ? '' : 'mt-5'}>
              {!collapsed || mobileOpen ? (
                <p className="px-3 pb-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-sky-200/80">
                  {group.title}
                </p>
              ) : groupIndex > 0 ? (
                <div className="mx-2 mb-2 h-px bg-white/10" />
              ) : null}
              <div className="space-y-1">
                {visible.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => onCloseMobile?.()}
                    title={collapsed && !mobileOpen ? item.label : undefined}
                    className={({ isActive }) =>
                      `group relative flex items-center rounded-xl text-[13px] font-semibold transition-all duration-200 ${
                        collapsed && !mobileOpen ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5'
                      } ${
                        isActive
                          ? 'glow-pill-blue text-white font-bold'
                          : 'text-slate-100 hover:bg-white/[0.1] hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          size={18}
                          strokeWidth={isActive ? 2.2 : 1.8}
                          className={
                            isActive
                              ? 'text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]'
                              : 'text-sky-200/90 transition-colors group-hover:text-white'
                          }
                        />
                        {(!collapsed || mobileOpen) && (
                          <span className="flex-1 truncate">
                            {user?.role === 'receptionist' && item.simpleLabel ? item.simpleLabel : item.label}
                          </span>
                        )}
                        {(!collapsed || mobileOpen) && item.badge && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${isActive
                              ? 'bg-white/25 text-white'
                              : 'bg-sky-400/20 text-sky-300 border border-sky-400/30'
                              }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User Footer Card */}
      <div className="relative z-10 shrink-0 border-t border-white/10 p-3">
        {collapsed && !mobileOpen ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onToggle}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-sky-200/75 hover:bg-white/10 hover:text-white"
              aria-label="Expand sidebar"
              title="Expand sidebar (Ctrl+B)"
            >
              <ChevronsRight size={16} />
            </button>
            <div className="relative">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-[11px] font-bold text-white shadow-[0_0_12px_rgba(56,189,248,0.5)]">
                {initials(user?.fullName)}
              </div>
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#07142b] bg-emerald-400" />
            </div>
            <button
              type="button"
              onClick={() => setSignOutOpen(true)}
              className="rounded-lg p-2 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <>
            {/* Clinic Status Promo Card */}
            <div className="promo-card mb-3">
              <span className="pointer-events-none absolute -right-3 -top-3 h-20 w-20 rounded-full bg-sky-400/25 blur-xl" />
              <div className="relative flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-200">Clinic Status</p>
                  <p className="mt-0.5 text-base font-extrabold text-white">99.4% Ready</p>
                  <p className="mt-0.5 text-[11px] text-sky-100/90">4 Chairs Sanitized</p>
                </div>
                <img
                  src={heroTooth}
                  alt="Dental Care"
                  className="size-14 shrink-0 object-contain drop-shadow-[0_8px_16px_rgba(56,189,248,0.45)] animate-float-doccure"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-[11px] font-bold text-white shadow-[0_0_12px_rgba(56,189,248,0.45)]">
                    {initials(user?.fullName)}
                  </span>
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#091836] bg-emerald-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-white">
                    {user?.fullName || 'Doctor'}
                  </p>
                  <p className="truncate text-[11px] font-medium text-sky-200/75">
                    {user?.roleName || 'Dentist'} · Online
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/change-password')}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-white/20"
                >
                  <KeyRound size={13} /> Password
                </button>
                <button
                  type="button"
                  onClick={() => setSignOutOpen(true)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/20 px-2 py-1.5 text-[11px] font-semibold text-rose-200 shadow-sm transition hover:bg-rose-500/35"
                >
                  <LogOut size={13} /> Sign out
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        title="Sign out"
        message="You will be returned to the sign-in screen. Any unsaved form changes will be lost."
        confirmLabel="Sign out"
        tone="danger"
        onConfirm={async () => {
          setSignOutOpen(false);
          await logout();
          navigate('/login');
        }}
      />
    </aside>
  );
}
