import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  Bell,
  Settings,
  Menu,
  Calendar,
  ChevronRight,
  ChevronDown,
  LogOut,
  User,
  ShieldCheck,
  RotateCcw,
  Building2,
  GitBranch,
  Plus,
  Check,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar, Dropdown, Badge, Modal, Button } from '../ui';

const ROUTE_TITLES = {
  '/dashboard': { title: 'Dashboard', crumb: 'Overview' },
  '/appointments': { title: 'Appointments', crumb: 'Scheduling' },
  '/patients': { title: 'Patients', crumb: 'Registry' },
  '/consultation': { title: 'Dental Consultation', crumb: 'Clinical Workspace' },
  '/prescriptions': { title: 'Prescriptions', crumb: 'Clinical Records' },
  '/billing': { title: 'Invoices & Billing', crumb: 'Finance' },
  '/revenue': { title: 'Revenue Management', crumb: 'Analytics' },
  '/doctors': { title: 'Doctors & Staff', crumb: 'Clinic Management' },
  '/inventory': { title: 'Inventory Management', crumb: 'Supplies' },
  '/roles-permissions': { title: 'Roles & Permissions', crumb: 'Access Control' },
  '/reports': { title: 'Reports', crumb: 'Insights & Export' },
  '/subscriptions': { title: 'Subscription Management', crumb: 'Billing Plan' },
  '/notifications': { title: 'Notifications', crumb: 'Activity Feed' },
  '/settings': { title: 'Profile & Settings', crumb: 'Account' },
};

export function Topbar({ onOpenMobileNav }) {
  const {
    currentUser,
    globalSearch,
    setGlobalSearch,
    dateFilter,
    setDateFilter,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
    resetDemoData,
    availableBranches = [],
    activeBranch,
    switchBranch,
    addBranch,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [branchForm, setBranchForm] = useState({ name: '', location: '', phone: '' });
  const [branchSaving, setBranchSaving] = useState(false);

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    if (!branchForm.name.trim()) return;
    setBranchSaving(true);
    const res = await addBranch(branchForm);
    setBranchSaving(false);
    if (res?.ok) {
      setBranchForm({ name: '', location: '', phone: '' });
      setBranchModalOpen(false);
    }
  };

  const matchedKey =
    Object.keys(ROUTE_TITLES).find((k) => location.pathname.startsWith(k)) || '/dashboard';
  const meta = ROUTE_TITLES[matchedKey];

  const recentNotifs = notifications.slice(0, 4);

  return (
    <header className="sticky top-2 sm:top-3 z-30 mx-auto w-[calc(100%-1rem)] sm:w-[calc(100%-1.5rem)] max-w-[1680px] rounded-full border border-white bg-gradient-to-r from-white/95 via-[#f2f8ff]/95 to-white/95 px-3 sm:px-5 py-2 shadow-[0_14px_34px_-14px_rgba(37,99,235,0.28)] backdrop-blur-2xl transition-all no-print">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Mobile menu + Glowing Clinic Badge + Breadcrumb */}
        <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white/90 text-slate-700 hover:border-blue-300 hover:text-blue-600 transition cursor-pointer lg:hidden"
          >
            <Menu className="h-[18px] w-[18px]" />
          </button>

          <Link to="/dashboard" className="inline-flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-[0_4px_14px_rgba(37,99,235,0.4)]">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="truncate max-w-[160px] sm:max-w-[230px] text-sm sm:text-[17px] font-extrabold tracking-tight text-[#061229]">
              ZhanX DentalCare
            </span>
          </Link>

          <div className="hidden xl:flex items-center gap-1 text-xs font-semibold text-slate-500">
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-bold text-[#1e3a8a]">{meta.title}</span>
          </div>
        </div>

        {/* Center: Floating Pill Global Search */}
        <div className="hidden md:flex flex-1 justify-center px-2 min-w-0">
          <div className="relative w-full max-w-[280px] lg:max-w-[320px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search Patient, Appointment..."
              className="h-9 w-full rounded-full border border-white/90 bg-white/90 pl-9 pr-14 text-[12.5px] font-medium text-slate-800 placeholder-slate-400 shadow-sm outline-none transition-all focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
              Ctrl+K
            </span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Multi-Branch Site Swap Dropdown */}
          <Dropdown
            className="w-[240px] p-1.5"
            trigger={
              <button
                type="button"
                title="Switch active branch / site"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/80 px-3 text-xs font-bold text-[#1e3a8a] hover:bg-blue-100/80 transition cursor-pointer shadow-sm"
              >
                <GitBranch className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span className="truncate max-w-[110px] sm:max-w-[130px]">
                  {activeBranch?.name || 'Main Branch'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-blue-500 shrink-0" />
              </button>
            }
          >
            <div className="px-2.5 py-1.5 border-b border-slate-100">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Switch Branch (Site Swap)
              </p>
            </div>
            <div className="py-1 space-y-0.5">
              {currentUser?.isClinicAdmin && availableBranches.length > 1 && (
                <button
                  type="button"
                  onClick={() => switchBranch('ALL')}
                  className={`flex w-full items-center justify-between rounded-[9px] px-2.5 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                    activeBranch?.id === 'ALL'
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="font-bold">All Branches</p>
                    <p className="text-[10px] text-slate-400">Combined view</p>
                  </div>
                  {activeBranch?.id === 'ALL' && <Check className="h-3.5 w-3.5 text-blue-600" />}
                </button>
              )}
              {availableBranches.map((br) => (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => switchBranch(br.id)}
                  className={`flex w-full items-center justify-between rounded-[9px] px-2.5 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                    activeBranch?.id === br.id
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold">{br.name}</p>
                    <p className="truncate text-[10px] text-slate-400">
                      {br.id} · {br.location || 'Primary'}
                    </p>
                  </div>
                  {activeBranch?.id === br.id && <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                </button>
              ))}
            </div>
            {currentUser?.isClinicAdmin && (
              <div className="border-t border-slate-100 pt-1">
                <button
                  type="button"
                  onClick={() => setBranchModalOpen(true)}
                  className="flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-xs font-bold text-blue-600 hover:bg-blue-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add New Branch
                </button>
              </div>
            )}
          </Dropdown>

          {/* Date Filter Pill */}
          <div className="hidden items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1.5 shadow-sm sm:flex">
            <Calendar className="h-3.5 w-3.5 text-blue-600" />
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Date filter"
              className="bg-transparent text-xs font-semibold text-slate-700 outline-none cursor-pointer"
            >
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="this_year">This Year</option>
            </select>
          </div>

          <div className="hidden sm:block h-6 w-px bg-slate-200/90" />

          {/* Notifications */}
          <Dropdown
            className="w-[330px] p-0 overflow-hidden"
            trigger={
              <button
                type="button"
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E7ECF2] bg-white text-[#172B4D] hover:bg-[#EAF6FC] hover:border-[#65B9E8] btn-transition"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E56B70] px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {unreadCount}
                </span>
              )}
            </button>
          }
        >
          <div className="flex items-center justify-between border-b border-[#E7ECF2] px-4 py-3">
            <span className="text-sm font-semibold text-[#0B1930]">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="text-xs font-medium text-[#65B9E8] hover:text-[#142B4A]"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[280px] divide-y divide-[#F1F5F9] overflow-y-auto">
            {recentNotifs.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  markNotificationRead(n.id);
                  navigate('/notifications');
                }}
                className={`cursor-pointer px-4 py-3 hover:bg-[#F7F9FC] ${!n.read ? 'bg-[#EAF6FC]/40' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#172B4D]">{n.title}</span>
                  <span className="text-[10px] text-[#8492A6]">{n.time}</span>
                </div>
                <p className="mt-0.5 text-xs text-[#5B6B82] line-clamp-2">{n.message}</p>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className="block w-full border-t border-[#E7ECF2] py-2.5 text-center text-xs font-semibold text-[#142B4A] hover:bg-[#F7F9FC]"
          >
            View all notifications
          </button>
        </Dropdown>

        {/* Settings Shortcut */}
        <button
          type="button"
          onClick={() => navigate('/settings')}
          title="Settings"
          aria-label="Settings"
          className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#E7ECF2] bg-white text-[#172B4D] hover:bg-[#EAF6FC] hover:border-[#65B9E8] btn-transition sm:flex"
        >
          <Settings className="h-[18px] w-[18px]" />
        </button>

        {/* Profile Dropdown */}
        {currentUser && (
          <Dropdown
            className="w-[240px]"
            trigger={
              <button
                type="button"
                className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 py-1 pl-1 pr-2.5 shadow-sm hover:border-blue-300 hover:bg-white transition"
              >
                <div className="relative">
                  <Avatar name={currentUser.name} color={currentUser.avatarColor || '#2563eb'} size="sm" />
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                </div>
                <div className="hidden text-left xl:block">
                  <p className="max-w-[120px] truncate text-xs font-bold text-slate-800 leading-tight">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] font-medium text-slate-400 capitalize leading-tight">
                    {currentUser.staffId} · {currentUser.role}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>
            }
          >
            <div className="border-b border-[#E7ECF2] px-3 py-2.5">
              <p className="text-sm font-semibold text-[#0B1930]">{currentUser.name}</p>
              <p className="text-xs text-[#8492A6] truncate">{currentUser.email}</p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <Badge variant="info" dot>
                  {currentUser.role === 'doctor' ? 'Doctor' : 'Receptionist'}
                </Badge>
                {currentUser.isClinicAdmin && <Badge variant="navy">Admin</Badge>}
              </div>
            </div>
            <div className="py-1">
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="flex w-full items-center gap-2.5 rounded-[9px] px-3 py-2 text-left text-[13px] text-[#172B4D] hover:bg-[#F7F9FC]"
              >
                <User className="h-4 w-4 text-[#8492A6]" /> Profile & Settings
              </button>
              <button
                type="button"
                onClick={() => navigate('/notifications')}
                className="flex w-full items-center gap-2.5 rounded-[9px] px-3 py-2 text-left text-[13px] text-[#172B4D] hover:bg-[#F7F9FC]"
              >
                <Bell className="h-4 w-4 text-[#8492A6]" /> Notifications
              </button>
              {currentUser.isClinicAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('/roles-permissions')}
                  className="flex w-full items-center gap-2.5 rounded-[9px] px-3 py-2 text-left text-[13px] text-[#172B4D] hover:bg-[#F7F9FC]"
                >
                  <ShieldCheck className="h-4 w-4 text-[#8492A6]" /> Roles & Permissions
                </button>
              )}
              <button
                type="button"
                onClick={resetDemoData}
                className="flex w-full items-center gap-2.5 rounded-[9px] px-3 py-2 text-left text-[13px] text-[#5B6B82] hover:bg-[#F7F9FC]"
              >
                <RotateCcw className="h-4 w-4 text-[#8492A6]" /> Reset Demo Data
              </button>
            </div>
            <div className="border-t border-[#E7ECF2] pt-1">
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="flex w-full items-center gap-2.5 rounded-[9px] px-3 py-2 text-left text-[13px] font-medium text-[#E56B70] hover:bg-[#FDEEEF]"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </div>
          </Dropdown>
        )}
      </div>
      </div>

      {/* Add Branch Modal (Clinic Admin Only) */}
      <Modal
        open={branchModalOpen}
        onClose={() => setBranchModalOpen(false)}
        title="Add New Branch"
        size="sm"
      >
        <form onSubmit={handleCreateBranch} className="space-y-3.5">
          <p className="text-xs text-slate-500">
            Each branch keeps its own patients, appointments, prescriptions, invoices, and inventory securely isolated.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Branch Name *</label>
            <input
              required
              type="text"
              value={branchForm.name}
              onChange={(e) => setBranchForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Anna Nagar Branch"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Location / Area</label>
            <input
              type="text"
              value={branchForm.location}
              onChange={(e) => setBranchForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="e.g. Chennai West"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Branch Phone</label>
            <input
              type="tel"
              value={branchForm.phone}
              onChange={(e) => setBranchForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+91 98400 12345"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBranchModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={branchSaving}>
              {branchSaving ? 'Creating…' : 'Create Branch'}
            </Button>
          </div>
        </form>
      </Modal>
    </header>
  );
}
