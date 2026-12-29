import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  Repeat,
  Users,
  FileText,
  Receipt,
  TrendingUp,
  Stethoscope,
  Package,
  ShieldCheck,
  CreditCard,
  LifeBuoy,
  MessageCircle,
  Database,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { cn } from '../../utils/formatters';
import { Avatar } from '../ui';
import zhanxBrandLockup from '../../assets/dhms/zhanx-brand-lockup.png';

const NAV_GROUPS = [
  {
    label: 'MAIN MENU',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, module: 'dashboard' },
      { to: '/appointments', label: 'Appointments', icon: CalendarDays, module: 'appointments' },
      { to: '/follow-ups', label: 'Follow-Up', icon: Repeat, module: 'appointments' },
      { to: '/patients', label: 'Patients', icon: Users, module: 'patients' },
      { to: '/prescriptions', label: 'Prescriptions', icon: FileText, module: 'prescriptions' },
      { to: '/billing', label: 'Invoices & Billing', icon: Receipt, module: 'billing' },
      { to: '/revenue', label: 'Revenue Management', icon: TrendingUp, module: 'revenue' },
    ],
  },
  {
    label: 'CLINIC MANAGEMENT',
    items: [
      { to: '/doctors', label: 'Doctors', icon: Stethoscope, module: 'doctors' },
      { to: '/inventory', label: 'Inventory Management', icon: Package, module: 'inventory' },
      { to: '/roles-permissions', label: 'Roles & Permissions', icon: ShieldCheck, module: 'roles' },
    ],
  },
  {
    label: 'OTHER',
    items: [
      { to: '/subscriptions', label: 'Subscription Management', icon: CreditCard, module: 'subscriptions' },
      { to: '/whatsapp', label: 'WhatsApp Automation', icon: MessageCircle, module: 'appointments' },
      { to: '/backups', label: 'Daily Backups', icon: Database, module: 'settings' },
      { to: '/support-tickets', label: 'Support Tickets', icon: LifeBuoy, module: 'settings' },
      { to: '/settings', label: 'Profile & Settings', icon: Settings, module: 'settings' },
    ],
  },
];

function isFollowUpStatus(status) {
  const s = String(status || '').trim().toLowerCase();
  return s === 'follow-up' || s === 'followup' || s === 'follow up';
}

function BrandLogo({ collapsed }) {
  if (collapsed) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-[0_0_16px_rgba(56,189,248,0.45)] ring-1 ring-sky-300/40">
        <span className="text-lg font-black leading-none text-white">ழ</span>
      </div>
    );
  }
  return (
    <div className="flex items-center px-1 min-w-0">
      <img
        src={zhanxBrandLockup}
        alt="ZhanX DentalCare"
        className="h-11 w-auto max-w-[172px] object-contain drop-shadow-[0_0_12px_rgba(56,189,248,0.35)] select-none"
      />
    </div>
  );
}

export function Sidebar({ mobileOpen, onCloseMobile }) {
  const {
    currentUser,
    can,
    sidebarCollapsed,
    setSidebarCollapsed,
    logout,
    registrationRequests = [],
    appointments = [],
  } = useApp();
  const navigate = useNavigate();

  const pendingApprovals = registrationRequests.filter((r) => r.status === 'Pending Approval').length;
  const followUpCount = appointments.filter((a) => isFollowUpStatus(a.status)).length;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderContent = (isMobile = false) => {
    const collapsed = isMobile ? false : sidebarCollapsed;
    return (
      <div className="flex h-full flex-col bg-gradient-to-b from-[#07142b] via-[#0b1c3d] to-[#0f172a] text-[#dbeafe]">
        {/* Header */}
        <div className={cn('flex h-[70px] items-center border-b border-white/10 px-4', collapsed ? 'justify-center' : 'justify-between')}>
          <BrandLogo collapsed={collapsed} />
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-[#8FA8C8] hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="rounded-lg p-1.5 text-[#8FA8C8] hover:bg-white/10 hover:text-white btn-transition"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-5">
          {collapsed && !isMobile && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-[#8FA8C8] hover:bg-white/10 hover:text-white btn-transition"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => can(item.module, 'view'));
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.label}>
                {!collapsed && (
                  <p className="mb-2 px-3 text-[10px] font-semibold tracking-wider text-[#6D86A8]">
                    {group.label}
                  </p>
                )}
                <ul className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const showDoctorBadge =
                      item.module === 'doctors' && pendingApprovals > 0 && can('doctors', 'edit');
                    const showFollowUpBadge = item.to === '/follow-ups' && followUpCount > 0;
                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          onClick={isMobile ? onCloseMobile : undefined}
                          title={collapsed ? item.label : undefined}
                          className={({ isActive }) =>
                            cn(
                              'group relative flex items-center gap-3 rounded-[11px] px-3 py-2.5 text-[13.5px] font-medium btn-transition',
                              collapsed && 'justify-center px-0',
                              isActive
                                ? 'bg-[#65B9E8]/18 text-white ring-1 ring-[#65B9E8]/35'
                                : 'text-[#A9BCD5] hover:bg-white/8 hover:text-white'
                            )
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && !collapsed && (
                                <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#65B9E8]" />
                              )}
                              <Icon
                                className={cn(
                                  'h-[18px] w-[18px] shrink-0 transition-colors',
                                  isActive ? 'text-[#65B9E8]' : 'text-[#84A0C2] group-hover:text-white'
                                )}
                              />
                              {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                              {!collapsed && showFollowUpBadge && (
                                <span className="rounded-full bg-[#65B9E8]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#9BD8FA]">
                                  {followUpCount}
                                </span>
                              )}
                              {!collapsed && showDoctorBadge && (
                                <span className="rounded-full bg-[#F2B84B] px-1.5 py-0.5 text-[10px] font-bold text-[#0B1930]">
                                  {pendingApprovals}
                                </span>
                              )}
                            </>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}

          {/* Logout in nav list matching prompt section 4.1 */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleLogout}
              title={collapsed ? 'Logout' : undefined}
              className={cn(
                'flex w-full items-center gap-3 rounded-[11px] px-3 py-2.5 text-[13.5px] font-medium text-[#E8A0A4] hover:bg-[#E56B70]/15 hover:text-[#FFD2D4] btn-transition',
                collapsed && 'justify-center px-0'
              )}
            >
              <LogOut className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span>Logout</span>}
            </button>
          </div>
        </nav>

        {/* Bottom User Profile */}
        {currentUser && (
          <div className="border-t border-white/10 p-3">
            <button
              type="button"
              onClick={() => {
                navigate('/settings');
                if (isMobile) onCloseMobile?.();
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-[12px] bg-white/6 p-2 text-left hover:bg-white/12 btn-transition',
                collapsed && 'justify-center p-1.5'
              )}
            >
              <Avatar name={currentUser.name} color={currentUser.avatarColor || '#65B9E8'} size="sm" />
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-white">{currentUser.name}</p>
                  <p className="truncate text-[11px] text-[#8FA8C8] capitalize">
                    {currentUser.isClinicAdmin ? 'Doctor · Clinic Admin' : currentUser.role}
                  </p>
                </div>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Always-Visible Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col transition-all duration-200 no-print shadow-xl shadow-slate-950/15',
          sidebarCollapsed ? 'lg:w-[78px]' : 'lg:w-[258px]'
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-[#07142b]/55 backdrop-blur-[3px] transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex w-[274px] max-w-[85vw] flex-col shadow-2xl">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
