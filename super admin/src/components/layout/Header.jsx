import { useState, useRef, useEffect, useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  Calendar,
  ChevronDown,
  User,
  Settings,
  LogOut,
  CheckCheck,
  Building2,
  CreditCard,
  HeadphonesIcon,
  ChevronRight,
} from 'lucide-react';
import { Breadcrumbs } from './Breadcrumbs';
import { SearchBar } from '../common/SearchBar';
import { NotificationContext } from '../../context/NotificationContext';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { formatDate, REFERENCE_TODAY } from '../../utils/dateUtils';

export function Header({
  title,
  breadcrumbs = [],
  onOpenMobileMenu,
  onRequestLogout,
  dateRangeValue = 'Last 6 Months',
  onDateRangeChange,
  showDateFilter = false,
}) {
  const navigate = useNavigate();
  const { user, switchDemoAccount } = useAuth();
  const notif = useContext(NotificationContext);
  const data = useContext(AppDataContext);

  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchFocused(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || !data) return [];
    const results = [];
    data.clinics
      .filter((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.ownerName.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((c) =>
        results.push({ type: 'Clinic', label: c.name, sub: `${c.id} • ${c.city}`, to: `/clinics/${c.id}`, icon: Building2 })
      );
    data.requests
      .filter((r) => r.clinicName.toLowerCase().includes(q) || r.id.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((r) =>
        results.push({ type: 'Request', label: r.clinicName, sub: `${r.id} • ${r.requestStatus}`, to: `/clinics/requests/${r.id}`, icon: Building2 })
      );
    data.transactions
      .filter((t) => t.id.toLowerCase().includes(q) || t.clinicName.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((t) =>
        results.push({ type: 'Transaction', label: `${t.id} — ${t.clinicName}`, sub: `₹${t.amount} • ${t.status}`, to: `/revenue/transactions/${t.id}`, icon: CreditCard })
      );
    data.tickets
      .filter((tk) => tk.id.toLowerCase().includes(q) || tk.subject.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((tk) =>
        results.push({ type: 'Ticket', label: tk.subject, sub: `${tk.id} • ${tk.status}`, to: `/support/tickets/${tk.id}`, icon: HeadphonesIcon })
      );
    return results;
  }, [globalQuery, data]);

  const initials = (user?.name || 'SA')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-2 sm:top-3 z-30 mx-auto w-[calc(100%-1rem)] sm:w-[calc(100%-1.5rem)] max-w-[1680px] rounded-full border border-white bg-gradient-to-r from-white/95 via-[#f2f8ff]/95 to-white/95 px-3 sm:px-5 py-2 shadow-[0_14px_34px_-14px_rgba(37,99,235,0.28)] backdrop-blur-2xl transition-all">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Menu + Glowing Badge + Page Title */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden h-9 w-9 rounded-full bg-white/90 border border-slate-200/80 flex items-center justify-center text-slate-700 hover:border-blue-300 hover:text-blue-600 shrink-0 cursor-pointer transition"
          >
            <Menu className="h-[18px] w-[18px]" />
          </button>

          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-[0_4px_14px_rgba(37,99,235,0.4)]">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="truncate max-w-[150px] sm:max-w-[210px] text-sm sm:text-[17px] font-extrabold tracking-tight text-[#061229]">
              ZhanX Admin
            </span>
          </div>

          <div className="hidden xl:flex items-center gap-1 text-xs font-semibold text-slate-500">
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-bold text-[#1e3a8a] truncate max-w-[220px]">{title}</span>
          </div>
        </div>

        {/* Center/Right: Search, Date, Bell, Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {/* Global Search */}
          <div className="relative hidden md:block w-56 lg:w-72" ref={searchRef}>
            <SearchBar
              value={globalQuery}
              onChange={(v) => {
                setGlobalQuery(v);
                setSearchFocused(true);
              }}
              placeholder="Search clinics, TXN, tickets..."
              ariaLabel="Global search"
              inputClassName="rounded-full bg-white shadow-[0_1px_4px_rgba(11,25,48,0.03)]"
            />
            {searchFocused && globalQuery.trim().length > 0 && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-[#E7ECF2] rounded-[14px] shadow-xl overflow-hidden z-40">
                {searchResults.length === 0 ? (
                  <p className="p-4 text-[13px] text-[#8492A6] text-center">
                    No matching results for “{globalQuery}”
                  </p>
                ) : (
                  <div className="py-1.5 divide-y divide-[#F1F5F9]">
                    {searchResults.map((res, idx) => {
                      const Icon = res.icon;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            navigate(res.to);
                            setGlobalQuery('');
                            setSearchFocused(false);
                          }}
                          className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-[#EAF6FC]/60 text-left transition-colors cursor-pointer"
                        >
                          <div className="h-8 w-8 rounded-[8px] bg-[#EAF6FC] text-[#142B4A] flex items-center justify-center shrink-0">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium text-[#172B4D] truncate">
                              {res.label}
                            </p>
                            <p className="text-[11px] text-[#8492A6] truncate">
                              {res.type} • {res.sub}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Current Date / Range */}
          {showDateFilter && onDateRangeChange ? (
            <div className="hidden xl:flex items-center gap-1.5 h-10 px-3 bg-white border border-[#E7ECF2] rounded-[12px]">
              <Calendar className="h-4 w-4 text-[#65B9E8]" />
              <select
                aria-label="Date range"
                value={dateRangeValue}
                onChange={(e) => onDateRangeChange(e.target.value)}
                className="text-[13px] font-medium text-[#172B4D] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="Month">This Month</option>
                <option value="Last 6 Months">Last 6 Months</option>
                <option value="Year">This Year</option>
              </select>
            </div>
          ) : (
            <div className="hidden xl:flex items-center gap-1.5 h-10 px-3.5 bg-white border border-[#E7ECF2] rounded-[12px] text-[13px] font-medium text-[#172B4D]">
              <Calendar className="h-4 w-4 text-[#65B9E8]" />
              <span>{formatDate(REFERENCE_TODAY)}</span>
            </div>
          )}

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              className="relative h-10 w-10 rounded-[12px] bg-white border border-[#E7ECF2] flex items-center justify-center text-[#172B4D] hover:bg-[#EAF6FC] hover:border-[#65B9E8]/50 transition-colors cursor-pointer"
            >
              <Bell className="h-[18px] w-[18px]" />
              {(notif?.unreadCount || 0) > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#E56B70] text-white text-[10px] font-bold flex items-center justify-center">
                  {notif.unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E7ECF2] rounded-[16px] shadow-xl overflow-hidden z-40">
                <div className="px-4 py-3 border-b border-[#E7ECF2] flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0B1930]">Notifications</h3>
                    <p className="text-[11px] text-[#8492A6]">
                      {notif?.unreadCount || 0} unread alerts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => notif?.markAllAsRead()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#142B4A] hover:text-[#65B9E8] cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]">
                  {(notif?.notifications || []).slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        notif?.markAsRead(item.id);
                        setNotifOpen(false);
                        if (item.link) navigate(item.link);
                      }}
                      className={`w-full px-4 py-3 text-left hover:bg-[#F7F9FC] transition-colors flex items-start gap-2.5 cursor-pointer ${
                        !item.read ? 'bg-[#EAF6FC]/40' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                          !item.read ? 'bg-[#65B9E8]' : 'bg-transparent'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-[#172B4D] leading-snug">
                          {item.title}
                        </p>
                        <p className="text-[12px] text-[#8492A6] mt-0.5 line-clamp-2">
                          {item.message}
                        </p>
                        <p className="text-[11px] text-[#8492A6]/80 mt-1">{item.time}</p>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="px-4 py-2.5 bg-[#F7F9FC] border-t border-[#E7ECF2] text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate('/settings/notifications');
                    }}
                    className="text-xs font-semibold text-[#142B4A] hover:underline cursor-pointer"
                  >
                    View Notification Center & Preferences
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Profile dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              aria-label="User profile menu"
              className="flex items-center gap-2.5 h-10 pl-1.5 pr-2.5 bg-white border border-[#E7ECF2] rounded-full hover:border-[#65B9E8]/60 transition-colors cursor-pointer"
            >
              <div className="h-7 w-7 rounded-full bg-[#142B4A] text-white text-xs font-semibold flex items-center justify-center">
                {initials}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-[12.5px] font-semibold text-[#0B1930] max-w-[110px] truncate">
                  {user?.name || 'Super Admin'}
                </p>
                <p className="text-[10.5px] text-[#8492A6]">{user?.role || 'Super Admin'}</p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-[#8492A6] hidden sm:block" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white border border-[#E7ECF2] rounded-[14px] shadow-xl py-1.5 z-40">
                <div className="px-4 py-2.5 border-b border-[#E7ECF2]">
                  <p className="text-sm font-semibold text-[#0B1930] truncate">{user?.name}</p>
                  <p className="text-xs text-[#8492A6] truncate">{user?.email}</p>
                </div>

                {/* Quick RBAC preview switcher */}
                <div className="px-4 py-2 border-b border-[#E7ECF2]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8492A6] mb-1.5">
                    Demo Role Preview
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        switchDemoAccount('MEM-001');
                        setProfileOpen(false);
                        notif?.showToast('Switched to Super Admin (MEM-001)', 'info');
                      }}
                      className={`flex-1 px-2 py-1 text-[11px] font-medium rounded-[7px] border cursor-pointer ${
                        user?.id === 'MEM-001'
                          ? 'bg-[#142B4A] text-white border-[#142B4A]'
                          : 'bg-white text-[#172B4D] border-[#E7ECF2] hover:bg-[#EAF6FC]'
                      }`}
                    >
                      Super Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        switchDemoAccount('MEM-002');
                        setProfileOpen(false);
                        notif?.showToast('Switched to Admin (Meera Iyer) — RBAC applied live', 'info');
                      }}
                      className={`flex-1 px-2 py-1 text-[11px] font-medium rounded-[7px] border cursor-pointer ${
                        user?.id === 'MEM-002'
                          ? 'bg-[#142B4A] text-white border-[#142B4A]'
                          : 'bg-white text-[#172B4D] border-[#E7ECF2] hover:bg-[#EAF6FC]'
                      }`}
                    >
                      Admin
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/settings/profile');
                  }}
                  className="w-full px-4 py-2 text-sm text-[#172B4D] hover:bg-[#F7F9FC] flex items-center gap-2.5 cursor-pointer"
                >
                  <User className="h-4 w-4 text-[#8492A6]" />
                  My Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/settings/account');
                  }}
                  className="w-full px-4 py-2 text-sm text-[#172B4D] hover:bg-[#F7F9FC] flex items-center gap-2.5 cursor-pointer"
                >
                  <Settings className="h-4 w-4 text-[#8492A6]" />
                  Account Settings
                </button>
                <div className="my-1 border-t border-[#E7ECF2]" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onRequestLogout();
                  }}
                  className="w-full px-4 py-2 text-sm text-[#E56B70] hover:bg-[#FDEEEF] flex items-center gap-2.5 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
