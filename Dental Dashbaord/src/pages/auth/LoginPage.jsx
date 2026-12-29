import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CircleAlert,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  Wifi,
  WifiOff,
  Workflow,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal, Button } from '../../components/ui';
import { ZhaWaterLoader } from '../../components/ui/ZhaWaterLoader';
import loginBgImg from '../../assets/dhms/hero-sapphire-hd.jpg';
import zhanxBrandLockup from '../../assets/dhms/zhanx-brand-lockup.png';

const PILLARS = [
  { icon: Workflow, title: 'Clinical workflow', sub: 'Queue to consult' },
  { icon: Stethoscope, title: 'Patient records', sub: 'Complete history' },
  { icon: FlaskConical, title: 'Labs & reports', sub: 'Integrated results' },
  { icon: ShieldCheck, title: 'Role-based', sub: 'Audit-ready access' },
];

const DEMO_ACCOUNTS = [
  {
    label: 'Dr. Aarav Sharma',
    role: 'Clinic Admin',
    email: 'aarav.sharma@smilecraft.in',
    password: 'Password@123',
  },
  {
    label: 'Dr. Priya Nair',
    role: 'Branch Doctor',
    email: 'priya.nair@smilecraft.in',
    password: 'Password@123',
  },
  {
    label: 'Ananya Iyer',
    role: 'Receptionist',
    email: 'ananya.iyer@smilecraft.in',
    password: 'Password@123',
  },
];

export function LoginPage() {
  const { login, pushToast } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('aarav.sharma@smilecraft.in');
  const [password, setPassword] = useState('Password@123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [serverState, setServerState] = useState({ status: 'checking' });
  const [forgotOpen, setForgotOpen] = useState(false);

  // Tamil letter "ழ" water-fill loader states (exact DHMS design)
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginProgress, setLoginProgress] = useState(0);
  const [loginStatusText, setLoginStatusText] = useState('Verifying credentials…');
  const [tamilStatusText, setTamilStatusText] = useState('பயனாளர் சரிபார்ப்பு…');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => setServerState({ status: r.ok ? 'online' : 'offline' }))
      .catch(() => setServerState({ status: 'offline' }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoggingIn(true);
    setLoginProgress(8);
    setLoginStatusText('Verifying credentials…');
    setTamilStatusText('பயனாளர் கணக்கு சரிபார்ப்பு…');

    let current = 8;
    const interval = setInterval(() => {
      current = Math.min(82, current + 2.2);
      setLoginProgress(current);
      if (current >= 58) {
        setLoginStatusText('Connecting clinic database…');
        setTamilStatusText('மருத்துவமனை தரவுத்தள ஒருங்கிணைப்பு…');
      } else if (current >= 28) {
        setLoginStatusText('Securing staff access & JWT session…');
        setTamilStatusText('பாதுகாப்பான பணியாளர் அமர்வு துவக்கம்…');
      }
    }, 45);

    try {
      const res = await login(email, password);
      clearInterval(interval);
      if (!res?.ok) {
        setLoggingIn(false);
        setLoginProgress(0);
        setError(res?.error || 'Invalid email or password.');
        return;
      }

      let finishP = Math.max(current, 82);
      const finishTimer = setInterval(() => {
        finishP += 4;
        if (finishP >= 100) {
          finishP = 100;
          clearInterval(finishTimer);
          setLoginProgress(100);
          setLoginStatusText('Access granted! Opening workspace…');
          setTamilStatusText('அனுமதி வழங்கப்பட்டது! நல்வரவு…');
          setTimeout(() => navigate('/dashboard', { replace: true }), 550);
        } else {
          setLoginProgress(finishP);
        }
      }, 32);
    } catch (err) {
      clearInterval(interval);
      setLoggingIn(false);
      setLoginProgress(0);
      setError(err?.message || 'Unable to sign in. Please try again.');
    }
  };

  const triggerPreview = () => {
    setLoggingIn(true);
    setLoginProgress(4);
    setLoginStatusText('Previewing clinical loading screen…');
    setTamilStatusText('தமிழ் எழுத்து "ழ" நீர் நிரப்பும் அனிமேஷன்…');
    let p = 4;
    const t = setInterval(() => {
      p += 1.6;
      setLoginProgress(Math.min(100, p));
      if (p >= 70) {
        setLoginStatusText('Finalizing workspace…');
        setTamilStatusText('பணியிடம் ஆயத்தப்படுத்துதல்…');
      } else if (p >= 35) {
        setLoginStatusText('Water filling Tamil letter ழ…');
        setTamilStatusText('தமிழ் எழுத்து "ழ"-வில் நீர் நிறைகிறது…');
      }
      if (p >= 100) {
        clearInterval(t);
        setLoginStatusText('Access granted! Welcome to ZhanX…');
        setTamilStatusText('அனுமதி வழங்கப்பட்டது! நல்வரவு…');
        setTimeout(() => {
          setLoggingIn(false);
          setLoginProgress(0);
        }, 900);
      }
    }, 38);
  };

  const quickFill = (acct) => {
    setEmail(acct.email);
    setPassword(acct.password);
    setError('');
  };

  return (
    <main className="relative flex min-h-screen min-h-[100dvh] overflow-y-auto bg-[#0b1220] text-white selection:bg-sky-500 selection:text-white">
      <img
        src={loginBgImg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover"
      />

      <div
        className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#050f24]/90 via-[#071530]/75 to-[#040d21]/78"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          backgroundImage:
            'radial-gradient(1100px 600px at -10% -10%, rgba(59,130,246,0.26), transparent 60%), radial-gradient(900px 560px at 110% 115%, rgba(59,130,246,0.26), transparent 55%)',
        }}
        aria-hidden="true"
      />

      {/* Left Branding Section */}
      <section className="relative hidden w-[46%] flex-col justify-between p-8 lg:flex xl:p-10 z-10">
        <div className="relative">
          <img
            src={zhanxBrandLockup}
            alt="ZhanX DentalCare — Healthy Smile Happy Life"
            className="h-24 xl:h-28 w-auto object-contain drop-shadow-[0_0_20px_rgba(56,189,248,0.45)] select-none"
          />

          <div className="mt-8 max-w-md">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-cyan-300">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              Clinic Management System
            </p>
            <h1 className="mt-2.5 text-4xl font-bold leading-[1.08] tracking-[-0.035em] xl:text-5xl text-white">
              Better care,
              <br />
              <span className="bg-gradient-to-r from-cyan-300 via-blue-300 to-white bg-clip-text text-transparent">
                organized simply.
              </span>
            </h1>
            <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-white/85">
              Patient records, appointments, billing, and clinical workflows in one secure workspace
              powered by PostgreSQL.
            </p>
          </div>

          <ul className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 max-w-md">
            {PILLARS.map((item) => (
              <li key={item.title} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 ring-1 ring-white/10">
                  <item.icon className="h-[18px] w-[18px] text-sky-300" aria-hidden="true" />
                </span>
                <span className="leading-tight">
                  <span className="block text-[13.5px] font-semibold text-white">{item.title}</span>
                  <span className="block text-[12px] text-white/65">{item.sub}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center justify-between text-[12px] text-white/55">
          <span>Version 2.4.0 · Clinic Edition</span>
          <span>Multi-Branch SaaS Ready</span>
        </div>
      </section>

      {/* Right Form Section */}
      <section className="relative flex flex-1 items-center justify-center overflow-y-auto px-4 py-10 sm:px-8 z-10">
        <div className="my-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-center lg:hidden">
            <img
              src={zhanxBrandLockup}
              alt="ZhanX DentalCare"
              className="h-16 w-auto object-contain drop-shadow-[0_0_16px_rgba(56,189,248,0.45)] select-none"
            />
          </div>

          <div className="relative rounded-2xl border border-sky-300/35 bg-[#040d21]/72 backdrop-blur-xl p-6 shadow-[0_24px_64px_-12px_rgba(2,8,23,0.65)] sm:p-7">
            <div className="mb-5">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-sky-300 drop-shadow">
                Secure staff access
              </p>
              <h2 className="text-[27px] font-bold tracking-tight text-white drop-shadow">
                Welcome back
              </h2>
              <p className="mt-1 text-[13.5px] font-medium text-white/90 drop-shadow">
                Sign in to your Dental Clinic account
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-[12.5px] font-bold text-white drop-shadow">
                  Email address
                </label>
                <div className="flex items-center rounded-xl border border-sky-300/40 bg-[#020817]/75 backdrop-blur-md transition-all focus-within:border-sky-400 focus-within:bg-[#020817]/90">
                  <Mail className="ml-3.5 h-[17px] w-[17px] shrink-0 text-sky-200" strokeWidth={1.8} />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(''); }}
                    placeholder="doctor@smilecraft.in"
                    className="w-full flex-1 border-0 bg-transparent px-2.5 py-[13px] text-[14px] font-medium text-white placeholder-white/40 outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-[12.5px] font-bold text-white drop-shadow">
                  Password
                </label>
                <div className="flex items-center rounded-xl border border-sky-300/40 bg-[#020817]/75 backdrop-blur-md transition-all focus-within:border-sky-400 focus-within:bg-[#020817]/90">
                  <Lock className="ml-3.5 h-[17px] w-[17px] shrink-0 text-sky-200" strokeWidth={1.8} />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    placeholder="Enter your password"
                    className="w-full flex-1 border-0 bg-transparent px-2.5 py-[13px] text-[14px] font-medium text-white placeholder-white/40 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="mr-2.5 flex items-center p-1 text-white/50 transition hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-[17px] w-[17px]" /> : <Eye className="h-[17px] w-[17px]" />}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/15 backdrop-blur-md px-3.5 py-2.5 text-[13px] font-medium text-rose-200"
                >
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </p>
              )}

              <div className="flex items-center justify-between pt-1 text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-white">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-[15px] w-[15px] cursor-pointer rounded border-white/40 bg-white/15 accent-sky-500"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="font-bold text-white underline decoration-sky-300/80 underline-offset-2 transition hover:text-sky-200 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 py-3.5 text-[14px] font-bold text-white shadow-[0_8px_24px_-4px_rgba(56,189,248,0.55)] transition-all disabled:opacity-60 cursor-pointer"
              >
                {loggingIn ? (
                  <span className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/20 text-xs font-black text-cyan-200 animate-pulse">
                      ழ
                    </span>
                    <span>Signing in…</span>
                  </span>
                ) : (
                  <>
                    Sign In <ArrowRight className="h-[17px] w-[17px]" strokeWidth={2.2} />
                  </>
                )}
              </button>
            </form>

            {/* Quick Demo Account Pills */}
            <div className="mt-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-sky-200/75">
                Quick fill accounts
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => quickFill(acct)}
                    className="rounded-lg border border-sky-300/25 bg-[#020817]/60 px-2.5 py-1.5 text-[11px] font-semibold text-sky-100 hover:border-sky-300/60 hover:bg-sky-500/20 transition cursor-pointer"
                  >
                    {acct.role}
                  </button>
                ))}
              </div>
            </div>

            <div className="my-4 flex items-center gap-3.5 text-xs font-semibold text-white/70">
              <div className="h-px flex-1 bg-white/20" />
              or
              <div className="h-px flex-1 bg-white/20" />
            </div>

            <Link
              to="/signup"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-300/35 bg-[#020817]/55 hover:bg-[#020817]/75 hover:border-sky-300/60 py-2.5 text-[13px] font-bold text-white backdrop-blur-sm transition-all"
            >
              <KeyRound className="h-4 w-4 text-sky-300" strokeWidth={1.8} />
              Request new staff account
            </Link>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[12px]">
              <span
                className={`flex items-center gap-1.5 ${
                  serverState.status === 'online'
                    ? 'text-emerald-400 font-medium'
                    : serverState.status === 'offline'
                    ? 'text-rose-400 font-medium'
                    : 'text-white/50'
                }`}
              >
                {serverState.status === 'online' ? <Wifi size={13} /> : <WifiOff size={13} />}
                {serverState.status === 'online'
                  ? 'Clinic server online'
                  : serverState.status === 'offline'
                  ? 'Server unreachable'
                  : 'Checking server…'}
              </span>

              <button
                type="button"
                onClick={triggerPreview}
                className="flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 cursor-pointer transition hover:underline"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-sky-400/20 text-[10px] font-black text-sky-200">
                  ழ
                </span>
                <span>&apos;ழ&apos; Animation</span>
              </button>
            </div>
          </div>

          <p className="mt-5 text-center text-[13px] text-white/85">
            New dental clinic?{' '}
            <a
              href="/register-clinic"
              className="font-semibold text-cyan-300 underline decoration-cyan-300/40 underline-offset-4 hover:text-white transition"
            >
              Request Onboarding
            </a>
          </p>

          <p className="mt-4 text-center text-[12px] leading-relaxed text-white/55">
            © {new Date().getFullYear()} ZhanX DentalCare · Clinic Management System
            <br />
            Authorized personnel only. All access is logged and audited.
          </p>
        </div>
      </section>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Reset password" size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">
            For security reasons, clinic credentials are managed by your Clinic Administrator. Contact
            support to reset your password or unlock your account.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setForgotOpen(false);
                pushToast('Contact your Clinic Admin to reset your password.', 'info');
              }}
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {loggingIn && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050f24]/95 backdrop-blur-2xl transition-all duration-300"
        >
          <ZhaWaterLoader
            progress={loginProgress}
            statusText={loginStatusText}
            tamilStatusText={tamilStatusText}
          />
        </div>
      )}
    </main>
  );
}
