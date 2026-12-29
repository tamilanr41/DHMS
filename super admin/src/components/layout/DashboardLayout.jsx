import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { MobileSidebar } from './MobileSidebar';
import { Header } from './Header';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { useLocalStorage } from '../../hooks/useLocalStorage';

export function DashboardLayout({
  title,
  breadcrumbs = [],
  children,
  dateRangeValue,
  onDateRangeChange,
  showDateFilter = false,
}) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const data = useContext(AppDataContext);

  const [collapsed, setCollapsed] = useLocalStorage('dentflow_sidebar_collapsed', false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const pendingRequestsCount = (data?.requests || []).filter(
    (r) => r.requestStatus === 'Pending' || r.requestStatus === 'Under Review'
  ).length;
  const openTicketsCount = (data?.tickets || []).filter(
    (t) => t.status === 'New' || t.status === 'Open' || t.status === 'In Progress'
  ).length;

  const handleConfirmLogout = () => {
    setLogoutOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f5f9ff] via-[#eef4ff] to-[#e6f0ff] flex">
      {/* Always-Visible Desktop Sidebar */}
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        onRequestLogout={() => setLogoutOpen(true)}
        pendingRequestsCount={pendingRequestsCount}
        openTicketsCount={openTicketsCount}
      />

      {/* Mobile Drawer */}
      <MobileSidebar
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onRequestLogout={() => setLogoutOpen(true)}
        pendingRequestsCount={pendingRequestsCount}
        openTicketsCount={openTicketsCount}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-250 ${
          collapsed ? 'lg:pl-[78px]' : 'lg:pl-[264px]'
        }`}
      >
        <Header
          title={title}
          breadcrumbs={breadcrumbs}
          onOpenMobileMenu={() => setMobileOpen((v) => !v)}
          onRequestLogout={() => setLogoutOpen(true)}
          dateRangeValue={dateRangeValue}
          onDateRangeChange={onDateRangeChange}
          showDateFilter={showDateFilter}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>

        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-[#e1ebfc] text-xs text-slate-600 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            ZhanX DentalCare Super Admin Console • Multi-Clinic SaaS Management
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 font-semibold border border-blue-100">
            PostgreSQL Connected
          </span>
        </footer>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign out of ZhanX Admin?"
        message="Your current session will end and you will be redirected to the Super Admin Login screen."
        confirmLabel="Logout"
        variant="danger"
      />
    </div>
  );
}
