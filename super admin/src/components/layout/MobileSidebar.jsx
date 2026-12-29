import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { X, ChevronDown, LogOut } from 'lucide-react';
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

export function MobileSidebar({
  open,
  onClose,
  onRequestLogout,
  pendingRequestsCount = 0,
  openTicketsCount = 0,
}) {
  const location = useLocation();
  const { hasPermission } = usePermissions();
  const [openGroups, setOpenGroups] = useState({ clinics: true });

  if (!open) return null;

  const visibleNav = NAV_ITEMS.filter((item) => hasPermission(item.permission));

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden">
      <div
        className="fixed inset-0 bg-[#07142b]/55 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative w-[280px] max-w-[85vw] bg-gradient-to-b from-[#07142b] via-[#0b1c3d] to-[#0f172a] text-white h-full flex flex-col shadow-2xl">
        <div className="h-[68px] px-4 flex items-center justify-between border-b border-white/10">
          <img
            src={zhanxBrandLockup}
            alt="ZhanX DentalCare"
            className="h-10 w-auto max-w-[175px] object-contain drop-shadow-[0_0_12px_rgba(56,189,248,0.35)] select-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="h-8 w-8 rounded-[8px] flex items-center justify-center text-[#8492A6] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const visibleChildren =
              item.children?.filter((c) => !isHiddenChild(c) && hasPermission(c.permission)) || [];

            if (!visibleChildren.length && item.to) {
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium ${
                      isActive ? 'bg-[#142B4A] text-white' : 'text-white/80 hover:bg-white/5'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px] text-[#65B9E8]" />
                  <span>{item.label}</span>
                </NavLink>
              );
            }

            if (!visibleChildren.length) return null;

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
                  onClick={() => setOpenGroups((p) => ({ ...p, [item.id]: !p[item.id] }))}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] text-sm font-medium text-white/85 hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-[18px] w-[18px] text-[#8492A6]" />
                    <span>{item.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {badgeCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[#65B9E8] text-[#0B1930]">
                        {badgeCount}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-4 w-4 text-[#8492A6] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>
                {isOpen && (
                  <div className="mt-1 ml-5 pl-3 border-l border-white/10 space-y-0.5">
                    {visibleChildren.map((child) => {
                      const active = location.pathname === child.to.split('?')[0];
                      return (
                        <NavLink
                          key={child.label}
                          to={child.to}
                          onClick={onClose}
                          className={`block px-3 py-2 rounded-[8px] text-[13px] ${
                            active
                              ? 'bg-[#142B4A] text-[#65B9E8] font-medium'
                              : 'text-[#8492A6] hover:text-white'
                          }`}
                        >
                          {child.label}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="px-3 py-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestLogout();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-[#E56B70] hover:bg-[#E56B70]/15 cursor-pointer"
          >
            <LogOut className="h-[18px] w-[18px]" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
