import { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, ShieldCheck } from 'lucide-react';
import { NAV_ITEMS } from './navConfig';
import { usePermissions } from '../../hooks/usePermissions';
import zhanxBrandLockup from '../../assets/dhms/zhanx-brand-lockup.png';

const HIDDEN_CHILD_LABELS = new Set([
  'free trial management',
  'expired subscriptions',
  'revenue analytics',
  'revenue reports',
  'import / export data',
  'import/export data',
  'import & export',
]);

const HIDDEN_CHILD_PATHS = new Set([
  '/subscriptions/trials',
  '/subscriptions/free-trials',
  '/subscriptions/expired',
  '/revenue/analytics',
  '/revenue/reports',
  '/revenue/import-export',
  '/import-export',
]);

function isHiddenChild(child) {
  const normalizedLabel = String(child?.label || '').trim().toLowerCase();
  const basePath = String(child?.to || '').split('?')[0].toLowerCase();
  return HIDDEN_CHILD_LABELS.has(normalizedLabel) || HIDDEN_CHILD_PATHS.has(basePath);
}

export function Sidebar({
  collapsed = false,
  onToggleCollapse,
  onRequestLogout,
  pendingRequestsCount = 0,
  openTicketsCount = 0,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  const [openGroups, setOpenGroups] = useState(() => {
    const active = {};
    NAV_ITEMS.forEach((item) => {
      if (item.children) {
        const matches = item.children
          .filter((c) => !isHiddenChild(c))
          .some((c) =>
            location.pathname.startsWith(c.to.split('?')[0]) && c.to.split('?')[0] !== '/'
          );
        if (matches) active[item.id] = true;
      }
    });
    if (Object.keys(active).length === 0) active.clinics = true;
    return active;
  });

  useEffect(() => {
    NAV_ITEMS.forEach((item) => {
      if (item.children) {
        const match = item.children
          .filter((c) => !isHiddenChild(c))
          .some((c) => {
            const base = c.to.split('?')[0];
            return base === location.pathname || (base !== '/' && location.pathname.startsWith(`${base}/`));
          });
        if (match) {
          setOpenGroups((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: true }));
        }
      }
    });
  }, [location.pathname]);

  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isChildActive = (child) => {
    const [childPath, childQuery] = child.to.split('?');
    if (childQuery) {
      return location.pathname === childPath && location.search === `?${childQuery}`;
    }
    if (child.end) {
      return location.pathname === childPath && !location.search;
    }
    return location.pathname === childPath || location.pathname.startsWith(`${childPath}/`);
  };

  const visibleNav = NAV_ITEMS.filter((item) => hasPermission(item.permission));

  return (
    <aside
      className={`hidden lg:flex flex-col fixed top-0 left-0 bottom-0 z-30 bg-gradient-to-b from-[#07142b] via-[#0b1c3d] to-[#0f172a] text-white transition-all duration-250 border-r border-sky-300/10 ${
        collapsed ? 'w-[78px]' : 'w-[264px]'
      }`}
      aria-label="Primary Sidebar Navigation"
    >
      <div className="h-[72px] px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-3 overflow-hidden cursor-pointer text-left"
          title="ZhanX DentalCare — Super Admin"
        >
          {collapsed ? (
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-[0_0_16px_rgba(56,189,248,0.45)] ring-1 ring-sky-300/40 flex items-center justify-center shrink-0">
              <span className="text-lg font-black leading-none text-white">ழ</span>
            </div>
          ) : (
            <img
              src={zhanxBrandLockup}
              alt="ZhanX DentalCare"
              className="h-11 w-auto max-w-[180px] object-contain drop-shadow-[0_0_12px_rgba(56,189,248,0.35)] select-none"
            />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="h-7 w-7 rounded-[8px] bg-[#142B4A] hover:bg-[#1e3c66] text-[#8492A6] hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const visibleChildren =
            item.children?.filter((c) => !isHiddenChild(c) && hasPermission(c.permission)) || [];
          const hasChildren = visibleChildren.length > 0;

          if (!hasChildren && item.to) {
            return (
              <NavLink
                key={item.id}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13.5px] font-medium transition-all duration-200 relative ${
                    isActive
                      ? 'bg-[#142B4A] text-white'
                      : 'text-white/80 hover:bg-[#142B4A]/60 hover:text-white'
                  } ${collapsed ? 'justify-center' : ''}`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#65B9E8]" />
                    )}
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        isActive ? 'text-[#65B9E8]' : 'text-[#8492A6] group-hover:text-white'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          }

          if (!hasChildren) return null;

          const groupActive = visibleChildren.some((c) => isChildActive(c));
          const isOpen = Boolean(openGroups[item.id]);
          const badgeCount =
            item.id === 'clinics'
              ? pendingRequestsCount
              : item.id === 'support'
              ? openTicketsCount
              : 0;

          return (
            <div key={item.id}>
              <button
                type="button"
                title={collapsed ? item.label : undefined}
                onClick={() => {
                  if (collapsed) {
                    navigate(visibleChildren[0].to);
                  } else {
                    toggleGroup(item.id);
                  }
                }}
                className={`group w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[10px] text-[13.5px] font-medium transition-all duration-200 cursor-pointer relative ${
                  groupActive
                    ? 'bg-[#142B4A] text-white'
                    : 'text-white/80 hover:bg-[#142B4A]/60 hover:text-white'
                } ${collapsed ? 'justify-center' : ''}`}
              >
                {groupActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#65B9E8]" />
                )}
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      groupActive ? 'text-[#65B9E8]' : 'text-[#8492A6] group-hover:text-white'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>

                {!collapsed && (
                  <span className="flex items-center gap-1.5 shrink-0">
                    {badgeCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[#65B9E8] text-[#0B1930]">
                        {badgeCount}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#8492A6] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                )}
              </button>

              {!collapsed && isOpen && (
                <div className="mt-1 ml-5 pl-3 border-l border-white/10 space-y-0.5">
                  {visibleChildren.map((child) => {
                    const active = isChildActive(child);
                    return (
                      <NavLink
                        key={child.label}
                        to={child.to}
                        className={`flex items-center justify-between px-3 py-2 rounded-[8px] text-[13px] transition-colors duration-150 ${
                          active
                            ? 'bg-[#142B4A] text-[#65B9E8] font-medium'
                            : 'text-[#8492A6] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <span className="truncate">{child.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="px-3 py-3 border-t border-white/10 space-y-2 shrink-0">
        {!collapsed && (
          <div className="rounded-[12px] bg-[#142B4A] p-3 border border-white/5">
            <div className="flex items-center gap-2 text-[#65B9E8] text-xs font-semibold">
              <ShieldCheck className="h-4 w-4" />
              <span>Platform Governance</span>
            </div>
            <p className="text-[11px] text-[#8492A6] mt-1 leading-relaxed">
              Confidential patient records stay isolated inside each clinic portal.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onRequestLogout}
          title={collapsed ? 'Logout' : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13.5px] font-medium text-[#E56B70] hover:bg-[#E56B70]/15 transition-colors cursor-pointer ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
