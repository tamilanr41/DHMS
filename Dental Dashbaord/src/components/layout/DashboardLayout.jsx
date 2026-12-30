import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Megaphone, WifiOff, X } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useApp } from '../../context/AppContext';
import { cn } from '../../utils/formatters';

export function DashboardLayout() {
  const { sidebarCollapsed, announcement } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dismissedMsg, setDismissedMsg] = useState('');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const showBanner = announcement?.message && announcement.active !== false && announcement.message !== dismissedMsg;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f5f9ff] via-[#eef4ff] to-[#e6f0ff]">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div
        className={cn(
          'flex min-h-screen flex-col transition-all duration-200',
          sidebarCollapsed ? 'lg:pl-[78px]' : 'lg:pl-[258px]'
        )}
      >
        <Topbar onOpenMobileNav={() => setMobileOpen((v) => !v)} />

        {isOffline && (
          <div
            role="alert"
            className="mx-auto mt-3 w-[calc(100%-1.5rem)] max-w-[1600px] rounded-xl border border-rose-300 bg-rose-600 px-4 py-2.5 text-white shadow-sm no-print"
          >
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>
                Network Error — No internet connection. Changes cannot be saved to the database until you reconnect.
              </span>
            </div>
          </div>
        )}

        {showBanner && (
          <div className="mx-auto mt-3 w-[calc(100%-1.5rem)] max-w-[1600px] rounded-xl border border-blue-200 bg-gradient-to-r from-[#0b1930] to-[#1e3a8a] px-4 py-2.5 text-white shadow-sm no-print">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium min-w-0">
                <Megaphone className="h-4 w-4 shrink-0 text-cyan-300" />
                <span className="truncate">
                  <strong className="font-bold text-cyan-200 mr-1.5">
                    {announcement.title || 'ZNS Announcement'}:
                  </strong>
                  {announcement.message}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDismissedMsg(announcement.message)}
                aria-label="Dismiss announcement"
                className="shrink-0 rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
