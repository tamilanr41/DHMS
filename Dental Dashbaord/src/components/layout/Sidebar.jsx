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
  FlaskConical,
  Package,
  ShieldCheck,
  CreditCard,
  LifeBuoy,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import zhankLogo from '../../assets/Zhank logo.png';
import { useApp } from '../../context/AppContext';
import { cn } from '../../utils/formatters';
import { Avatar } from '../ui';

const NAV_GROUPS = [
  {
    label: 'OVERVIEW',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, module: 'dashboard' },
    ],
  },
  {
    label: 'SCHEDULING',
    items: [
      { to: '/appointments', label: 'Appointments', icon: CalendarDays, module: 'appointments' },
      { to: '/follow-ups', label: 'Follow-Ups', icon: Repeat, module: 'appointments', badgeKey: 'followUp' },
    ],
  },
  {
    label: 'CLINICAL CARE',
    items: [
      { to: '/patients', label: 'Patients', icon: Users, module: 'patients' },
      { to: '/prescriptions', label: 'Prescriptions', icon: FileText, module: 'prescriptions' },
      { to: '/lab', label: 'Lab Orders', icon: FlaskConical, module: 'prescriptions' },
    ],
  },
  {
    label: 'BILLING & FINANCE',
    items: [
      { to: '/billing', label: 'Invoices & Billing', icon: Receipt, module: 'billing' },
      { to: '/revenue', label: 'Revenue & Analytics', icon: TrendingUp, module: 'revenue' },
    ],
  },
  {
    label: 'CLINIC OPS',
    items: [
      { to: '/doctors', label: 'Users & Branches', icon: Users, module: 'doctors', badgeKey: 'doctors' },
      { to: '/inventory', label: 'Inventory', icon: Package, module: 'inventory' },
      { to: '/roles-permissions', label: 'Roles & Permissions', icon: ShieldCheck, module: 'roles' },
    ],
  },
  {
    label: 'ACCOUNT & SUPPORT',
    items: [
      { to: '/subscriptions', label: 'Subscription', icon: CreditCard, module: 'subscriptions' },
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
      <div
        title="Zhanx Dentalcare"
        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden"
      >
        <img
          src={zhankLogo}
          alt="Zhanx Dentalcare logo"
          className="h-full w-full scale-110 object-cover object-left mix-blend-lighten brightness-110 contrast-110 drop-shadow-[0_2px_10px_rgba(12,22,48,0.65)]"
        />
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 items-center pr-2">
      <img
        src={zhankLogo}
        alt="Zhanx Dentalcare — Healthy Smile... Happy Life..."
        className="h-[54px] w-full max-w-[205px] object-contain object-left mix-blend-lighten brightness-110 contrast-110 drop-shadow-[0_2px_12px_rgba(12,22,48,0.65)]"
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

  const getBadge = (item) => {
    if (item.badgeKey === 'followUp' && followUpCount > 0) {
      return {
        value: followUpCount,
        className: 'bg-[#65B9E8]/25 text-[#A8E0FF]',
      };
    }
    if (item.badgeKey === 'doctors' && pendingApprovals > 0 && can('doctors', 'edit')) {
      return {
        value: pendingApprovals,
        className: 'bg-[#F2B84B] text-[#0C1630]',
      };
    }
    return null;
  };

  const renderContent = (isMobile = false) => {
    const collapsed = isMobile ? false : sidebarCollapsed;

    return (
      <div
        className="flex h-full flex-col bg-gradient-to-b from-[#112E77] to-[#0C1630] text-[#D7E3F2]"
        style={{ backgroundImage: 'linear-gradient(180deg, #112E77 0%, #0C1630 100%)' }}
      >
        {/* Header */}
        <div
          className={cn(
            'flex h-[78px] shrink-0 items-center border-b border-white/12 px-3.5',
            collapsed ? 'justify-center' : 'justify-between gap-2'
          )}
        >
          <BrandLogo collapsed={collapsed} />
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-[#9BB4D6] hover:bg-white/10 hover:text-white"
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
                className="rounded-lg p-1.5 text-[#9BB4D6] hover:bg-white/10 hover:text-white btn-transition"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation */}
        <nav aria-label="Primary" className="flex-1 space-y-4 overflow-y-auto px-3 py-3.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {collapsed && !isMobile && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-[#9BB4D6] hover:bg-white/10 hover:text-white btn-transition"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => can(item.module, 'view'));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label}>
                {!collapsed ? (
                  <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-wider text-[#8CA6CA]">
                    {group.label}
                  </p>
                ) : (
                  <div className="my-2 border-t border-white/12" />
                )}

                <ul className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const badge = getBadge(item);

                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          onClick={isMobile ? onCloseMobile : undefined}
                          title={collapsed ? item.label : undefined}
                          className={({ isActive }) =>
                            cn(
                              'group relative flex items-center gap-3 rounded-[10px] px-3 py-2 text-[13px] font-medium btn-transition',
                              collapsed && 'justify-center px-0',
                              isActive
                                ? 'bg-white/14 text-white ring-1 ring-[#65B9E8]/45'
                                : 'text-[#C2D2E8] hover:bg-white/10 hover:text-white'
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
                                  'h-[17px] w-[17px] shrink-0 transition-colors',
                                  isActive ? 'text-[#65B9E8]' : 'text-[#9BB4D6] group-hover:text-white'
                                )}
                              />
                              {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                              {!collapsed && badge && (
                                <span
                                  className={cn(
                                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                                    badge.className
                                  )}
                                >
                                  {badge.value}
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
        </nav>

        {/* Bottom Account Footer */}
        <div className="shrink-0 space-y-2 border-t border-white/12 bg-[#0C1630]/60 p-3">
          {currentUser && (
            <button
              type="button"
              onClick={() => {
                navigate('/settings');
                if (isMobile) onCloseMobile?.();
              }}
              title={collapsed ? `${currentUser.name} · Profile & Settings` : undefined}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-[12px] bg-white/8 p-2 text-left hover:bg-white/14 btn-transition',
                collapsed && 'justify-center p-1.5'
              )}
            >
              <Avatar name={currentUser.name} color={currentUser.avatarColor || '#65B9E8'} size="sm" />
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-white">{currentUser.name}</p>
                  <p className="truncate text-[11px] text-[#9BB4D6] capitalize">
                    {currentUser.isClinicAdmin ? 'Doctor · Clinic Admin' : currentUser.role}
                  </p>
                </div>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Logout' : undefined}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-medium text-[#F3B0B4] hover:bg-[#E56B70]/18 hover:text-white btn-transition',
              collapsed && 'justify-center px-0'
            )}
          >
            <LogOut className="h-[17px] w-[17px] shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col transition-all duration-200 no-print',
          sidebarCollapsed ? 'lg:w-[78px]' : 'lg:w-[258px]'
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-[#0C1630]/65 backdrop-blur-[2px]" onClick={onCloseMobile} />
          <div className="relative z-10 flex w-[270px] max-w-[85vw] flex-col shadow-2xl">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
