import { useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, CalendarDays, ListOrdered, Stethoscope, Grid3X3, ClipboardList,
  Pill, ReceiptText, Wallet, Package, FlaskConical, BarChart3, UserCog, Settings, DatabaseBackup,
  ScrollText, ChevronsLeft, ChevronsRight, LogOut, KeyRound, BellRing, ShieldCheck, Layers,
  Activity, ChevronDown, X
} from 'lucide-react';
import { useAuth } from '../services/auth.jsx';
import { useClinic } from '../hooks/useClinic.js';
import { initials } from '../utils/format.js';
import { ConfirmDialog } from '../components/ui/Modal.jsx';
import Logo from '../components/ui/Logo.jsx';

const NAV = [
  {
    title: 'Core Desk',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view', end: true },
      { to: '/patients', label: 'Patients', icon: Users, permission: 'patients.view' },
      { to: '/appointments', label: 'Appointments', icon: CalendarDays, permission: 'appointments.view' },
      { to: '/queue', label: 'Waiting Queue', simpleLabel: 'Waiting Room', icon: ListOrdered, permission: 'queue.view', badge: 'Live' }
    ]
  },
  {
    title: 'Treatment & Care',
    items: [
      { to: '/consultations', label: 'Treatment', icon: Stethoscope, permission: 'consultations.view' },
      { to: '/dental-chart', label: 'Dental Chart', icon: Grid3X3, permission: 'chart.view' },
      { to: '/treatment-plans', label: 'Treatment Plans', icon: ClipboardList, permission: 'plans.view' },
      { to: '/prescriptions', label: 'Prescriptions', simpleLabel: 'Medicines', icon: Pill, permission: 'prescriptions.view' },
      { to: '/doctors', label: 'Doctors', icon: UserCog, permission: 'patients.view' }
    ]
  },
  {
    title: 'Billing & Lab',
    items: [
      { to: '/invoices', label: 'Billing', simpleLabel: 'Bills & Receipts', icon: ReceiptText, permission: 'invoices.view' },
      { to: '/payments', label: 'Payments', simpleLabel: 'Payment History', icon: Wallet, permission: 'payments.view' },
      { to: '/claims', label: 'Insurance Claims', icon: ShieldCheck, permission: 'claims.view' },
      { to: '/reports', label: 'Reports', icon: BarChart3, permission: 'reports.view' },
      { to: '/inventory', label: 'Inventory', icon: Package, permission: 'inventory.view' },
      { to: '/labs', label: 'Lab Management', simpleLabel: 'Lab Work', icon: FlaskConical, permission: 'labs.view', labOnly: true },
      { to: '/follow-ups', label: 'Follow-up', simpleLabel: 'Next Visits', icon: BellRing, permission: 'appointments.view' },
      { to: '/recalls', label: 'Recall Visits', icon: Activity, permission: 'patients.view' }
    ]
  },
  {
    title: 'Settings & Admin',
    items: [
      { to: '/admin/clinic', label: 'Settings', icon: Settings, permission: 'settings.manage' },
      { to: '/masters', label: 'Master Records', icon: Layers, permission: 'settings.manage' },
      { to: '/admin/users', label: 'Users & Roles', icon: UserCog, permission: 'users.manage' },
      { to: '/admin/backups', label: 'Backup & Restore', icon: DatabaseBackup, permission: 'backups.manage' },
      { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText, permission: 'audit.view' }
    ]
  }
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }) {
  const { user, has, logout } = useAuth();
  const navigate = useNavigate();
  const { data: clinic } = useClinic();
  const labEnabled = clinic?.labModuleEnabled !== false;
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const navRef = useRef(null);

  return (
    <aside
      className={`sidebar-glow fixed inset-y-0 left-0 z-50 flex flex-col border-r border-blue-900/50 text-white transition-all duration-300 ${
        mobileOpen
          ? 'translate-x-0 w-[280px] shadow-2xl'
          : '-translate-x-full lg:translate-x-0'
      } ${collapsed ? 'lg:w-[78px]' : 'lg:w-[276px]'}`}
      aria-label="Sidebar"
    >
      {/* Brand Header */}
      <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-white/10 px-4">
        <NavLink to="/" onClick={() => onCloseMobile?.()} className="flex min-w-0 items-center gap-3">
          <Logo glow className="h-11 w-11 shrink-0 drop-shadow-[0_0_16px_rgba(56,189,248,0.55)]" />
          {(!collapsed || mobileOpen) && (
            <div className="min-w-0 leading-tight">
              <span className="block truncate font-sans text-[16px] font-extrabold tracking-tight text-white">
                {clinic?.clinicName || clinic?.name || 'ZhanX'}
              </span>
              <span className="block truncate text-[11px] font-semibold text-sky-300/80">
                Smart Dental Clinic Solution
              </span>
            </div>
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
      <nav ref={navRef} className="no-scrollbar flex-1 overflow-y-auto px-3.5 py-4" aria-label="Main navigation">
        {NAV.map((group, groupIndex) => {
          const visible = group.items.filter((item) => has(item.permission) && (!item.labOnly || labEnabled));
          if (!visible.length) return null;
          return (
            <div key={group.title} className={groupIndex === 0 ? '' : 'mt-4'}>
              {!collapsed || mobileOpen ? (
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-sky-300/45">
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
                        collapsed && !mobileOpen ? 'justify-center px-2 py-2.5' : 'gap-3 px-3.5 py-2.5'
                      } ${
                        isActive
                          ? 'glow-pill-blue text-white font-bold'
                          : 'text-slate-300/85 hover:bg-white/[0.08] hover:text-white'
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
                              : 'text-sky-200/65 transition-colors group-hover:text-sky-300'
                          }
                        />
                        {(!collapsed || mobileOpen) && (
                          <span className="flex-1 truncate">
                            {user?.role === 'receptionist' && item.simpleLabel ? item.simpleLabel : item.label}
                          </span>
                        )}
                        {(!collapsed || mobileOpen) && item.badge && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                              isActive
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

      {/* Bottom Profile & Glowing Motto Card */}
      <div className="shrink-0 border-t border-white/10 p-3 space-y-2.5">
        {collapsed && !mobileOpen ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onToggle}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-sky-200/75 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Expand sidebar"
              title="Expand sidebar (Ctrl+B)"
            >
              <ChevronsRight size={16} />
            </button>
            <div className="relative">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-[11px] font-bold text-white shadow-[0_0_14px_rgba(56,189,248,0.5)]">
                {initials(user?.fullName)}
              </div>
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#07142b] bg-emerald-400" />
            </div>
            <button
              type="button"
              onClick={() => setSignOutOpen(true)}
              className="rounded-lg p-2 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <>
            {/* Dark Glass User Card */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-2.5 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                className="flex w-full items-center gap-2.5 text-left cursor-pointer"
              >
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
                  <p className="truncate text-[10.5px] font-medium text-sky-200/70">
                    {user?.roleName || 'Administrator'}
                  </p>
                </div>
                <ChevronDown size={15} className={`text-sky-200/70 transition-transform ${accountOpen ? 'rotate-180' : ''}`} />
              </button>

              {accountOpen && (
                <div className="mt-2.5 flex items-center gap-2 border-t border-white/10 pt-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('/change-password')}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/20 cursor-pointer"
                  >
                    <KeyRound size={12} /> Password
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignOutOpen(true)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/20 px-2 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/35 cursor-pointer"
                  >
                    <LogOut size={12} /> Sign out
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Glowing Tooth Motto Card */}
            <div className="relative overflow-hidden rounded-2xl border border-sky-400/25 bg-gradient-to-br from-[#081b3e] via-[#0c275a] to-[#0f3c8a] p-3 shadow-[0_0_24px_-6px_rgba(56,189,248,0.3)]">
              <span aria-hidden="true" className="pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full bg-sky-400/25 blur-xl" />
              <div className="relative flex items-center gap-3">
                <Logo glow className="h-10 w-10 shrink-0" />
                <div className="min-w-0 leading-snug">
                  <p className="text-[12px] font-extrabold text-white">Better Smiles</p>
                  <p className="text-[11px] font-semibold text-sky-300/90">Brighter Tomorrow</p>
                </div>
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
