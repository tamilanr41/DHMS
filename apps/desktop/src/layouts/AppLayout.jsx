import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import SubscriptionWarningBanner from '../components/SubscriptionWarningBanner.jsx';
import ZhaDentalAiBot from '../components/ai/ZhaDentalAiBot.jsx';

const STORAGE_KEY = 'zhanx.sidebarCollapsed';

export default function AppLayout({ children }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setCollapsed((v) => !v);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Close mobile drawer on route change & scroll to top
  useEffect(() => {
    setMobileOpen(false);
    const main = document.getElementById('main-content');
    if (main) main.scrollTop = 0;
  }, [pathname]);

  // Lock scroll on mobile when sidebar is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    <div className="relative min-h-screen max-w-[100vw] overflow-x-hidden bg-gradient-to-br from-[#f5f9ff] via-[#eef4ff] to-[#e6f0ff] font-sans text-slate-900 transition-colors dark:bg-[#060d1c] dark:text-slate-100">
      {/* Crisp Vector SVG Silk Wave Backdrop (infinite DPI sharpness, zero raster blur) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 h-full w-full opacity-70 dark:opacity-15"
      >
        <defs>
          <linearGradient id="zhanx-canvas-wave" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#bfdbfe" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <path d="M0,620 C360,480 720,760 1440,520 L1440,900 L0,900 Z" fill="url(#zhanx-canvas-wave)" />
        <path d="M0,740 C440,640 980,820 1440,680 L1440,900 L0,900 Z" fill="#dbeafe" fillOpacity="0.4" />
      </svg>
      {/* Luminous Full-Glow Ambient Aura Layers */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-48 right-10 h-[520px] w-[520px] rounded-full bg-blue-400/20 blur-[110px] dark:bg-blue-600/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 left-56 h-[420px] w-[420px] rounded-full bg-sky-300/25 blur-[100px] dark:bg-cyan-600/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 right-1/4 h-[440px] w-[440px] rounded-full bg-indigo-300/20 blur-[110px] dark:bg-indigo-700/15"
      />

      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          role="presentation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-300 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Responsive drawer on mobile, fixed collapsed/expanded on desktop) */}
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Main Content Area */}
      <div
        className={`flex min-h-screen min-w-0 flex-col transition-all duration-300 ml-0 ${
          collapsed ? 'lg:ml-[78px]' : 'lg:ml-[276px]'
        }`}
      >
        <Topbar
          onToggleSidebar={() => setCollapsed((v) => !v)}
          onToggleMobile={() => setMobileOpen((v) => !v)}
        />

        <SubscriptionWarningBanner />

        <main className="flex-1 px-2.5 py-3 sm:px-4 sm:py-4 md:px-5 lg:px-6" id="main-content">
          <div key={pathname} className="mx-auto w-full max-w-[1680px]">
            {children}
          </div>
        </main>
      </div>

      {/* Floating AI Dental Pet & Practice Guide Bot */}
      <ZhaDentalAiBot />
    </div>
  );
}
