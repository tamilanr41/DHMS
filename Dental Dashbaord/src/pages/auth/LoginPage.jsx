import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  ArrowRight,
  Clock,
  AlertCircle,
  ShieldCheck,
  Cloud,
  Zap,
  Headphones,
  Building2,
  UserPlus,
  LogIn,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button, Input, Modal } from '../../components/ui';
import ZHANK_LOGO from '../../assets/zhanx-official-logo.png';
import DENTAL_HERO_IMAGE from '../../assets/dental-hero-hd.jpg';

const TRUST_BADGES = [
  { icon: ShieldCheck, line1: 'Secure', line2: '& Reliable' },
  { icon: Zap, line1: 'Fast', line2: '& Efficient' },
  { icon: Headphones, line1: 'Dedicated', line2: 'Support' },
];

export function LoginPage() {
  const { login, pushToast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';

  const params = new URLSearchParams(location.search);
  const setupRequestId = params.get('setupRequest') || location.state?.setupRequestId || '';
  const setupEmailParam = params.get('email') || location.state?.email || '';
  const setupNameParam = params.get('name') || location.state?.fullName || '';

  const [isSetupMode, setIsSetupMode] = useState(Boolean(setupRequestId));
  const [setupFullName, setSetupFullName] = useState(setupNameParam);
  const [setupConfirmPwd, setSetupConfirmPwd] = useState('');
  const [email, setEmail] = useState(setupEmailParam);
  const [password, setPassword] = useState('');

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const reqId = p.get('setupRequest') || location.state?.setupRequestId || '';
    const em = p.get('email') || location.state?.email || '';
    const nm = p.get('name') || location.state?.fullName || '';
    if (reqId) {
      setIsSetupMode(true);
      if (em) setEmail(em);
      if (nm) setSetupFullName(nm);
    } else if (em) {
      setEmail(em);
    }
  }, [location.search, location.state]);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStep, setResetStep] = useState(1); // 1: enter email, 2: enter OTP + new password, 3: done
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPwd, setResetNewPwd] = useState('');
  const [resetConfirmPwd, setResetConfirmPwd] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');

  const resetPasswordErrorToNormal = () => {
    setPasswordError(false);
    setError('');
    setIsPending(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setPasswordError(false);
    setIsPending(false);

    if (!email.trim() || !password.trim()) {
      setError('Please enter both your email address and password.');
      if (!password.trim()) setPasswordError(true);
      return;
    }

    setLoading(true);
    try {
      if (isSetupMode && setupRequestId) {
        if (password.length < 8) {
          setError('Password must be at least 8 characters.');
          setPasswordError(true);
          setLoading(false);
          return;
        }
        if (password !== setupConfirmPwd) {
          setError('Passwords do not match.');
          setPasswordError(true);
          setLoading(false);
          return;
        }
        const setupRes = await fetch(
          `${apiBase}/public/clinic-request/${encodeURIComponent(setupRequestId)}/setup`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fullName: (setupFullName || email.split('@')[0] || 'Clinic Doctor').trim(),
              email: email.trim().toLowerCase(),
              role: 'Doctor',
              password,
            }),
          }
        );
        const setupJson = await setupRes.json();
        if (!setupRes.ok || !setupJson?.ok) {
          setError(setupJson?.error?.message || 'Unable to create password. Please try again.');
          setPasswordError(true);
          setLoading(false);
          return;
        }
        pushToast?.('Password created! Signing you in...', 'success');
        setIsSetupMode(false);
      }

      const res = await login(email.trim(), password);
      if (res?.ok) {
        navigate('/dashboard');
      } else {
        setError(res?.error || 'Incorrect email or password. Please retry.');
        setIsPending(Boolean(res?.pending));
        if (!res?.pending) setPasswordError(true);
      }
    } catch (err) {
      setError(err?.message || 'Unable to reach server. Please check your connection.');
      setPasswordError(true);
    } finally {
      setLoading(false);
    }
  };

  const openForgotModal = () => {
    setResetEmail(email || '');
    setResetStep(1);
    setResetOtp('');
    setResetNewPwd('');
    setResetConfirmPwd('');
    setResetError('');
    setForgotOpen(true);
  };

  const handleSendResetCode = async (e) => {
    e?.preventDefault?.();
    setResetError('');
    if (!resetEmail.trim()) {
      setResetError('Please enter your registered email.');
      return;
    }
    setResetLoading(true);
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
      const res = await fetch(`${apiBase}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail.trim().toLowerCase() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || 'Could not send reset code.');
      setResetStep(2);
      pushToast?.(json.message || 'Reset code sent.', 'success');
    } catch (err) {
      setResetError(err.message || 'Failed to send reset code.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e?.preventDefault?.();
    setResetError('');
    if (!resetOtp.trim()) {
      setResetError('Enter the 6-digit reset code.');
      return;
    }
    if (resetNewPwd.length < 8) {
      setResetError('New password must be at least 8 characters.');
      return;
    }
    if (resetNewPwd !== resetConfirmPwd) {
      setResetError('Passwords do not match.');
      return;
    }
    setResetLoading(true);
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
      const res = await fetch(`${apiBase}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail.trim().toLowerCase(),
          otp: resetOtp.trim(),
          newPassword: resetNewPwd,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || 'Password reset failed.');
      setResetStep(3);
      setEmail(resetEmail.trim().toLowerCase());
      setPassword('');
      pushToast?.('Password reset successfully! Sign in with your new password.', 'success');
    } catch (err) {
      setResetError(err.message || 'Password reset failed.');
    } finally {
      setResetLoading(false);
    }
  };

  const passwordBoxClass = passwordError
    ? 'flex h-11 cursor-pointer items-center gap-3 rounded-xl border border-rose-400 bg-rose-50/70 px-3.5 transition-all'
    : passwordFocused
    ? 'flex h-11 items-center gap-3 rounded-xl border border-[#063B7E] bg-white px-3.5 ring-4 ring-[#063B7E]/10 transition-all'
    : 'flex h-11 items-center gap-3 rounded-xl border border-[#D8E1EC] bg-white px-3.5 transition-all hover:border-[#94A3B8]';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white">
      {/* LEFT CLEAN PHOTO PANEL WITH REAL HTML TEXT & SINGLE SMOOTH ARC (~60%) */}
      <div className="relative hidden h-full overflow-hidden bg-[#EAF3FF] lg:block lg:w-[60%]">
        <img
          src={DENTAL_HERO_IMAGE}
          alt="Modern dental clinic care"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          style={{
            filter: 'brightness(1.04) contrast(1.04) saturate(0.88)',
          }}
        />

        {/* Cool light-blue clinical color grade (removes yellow warmth) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(186,230,253,0.34) 0%, rgba(125,211,252,0.22) 50%, rgba(219,234,254,0.38) 100%)',
            mixBlendMode: 'multiply',
          }}
        />

        {/* Crisp light-blue top/bottom fade for text readability */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(219,238,255,0.62) 0%, rgba(219,238,255,0.08) 26%, rgba(219,238,255,0.12) 56%, rgba(224,242,254,0.88) 80%, rgba(235,246,255,0.98) 100%)',
          }}
        />

        {/* Single smooth graceful arc divider */}
        <svg
          viewBox="0 0 120 900"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -right-[1px] top-0 z-10 h-full w-[72px] xl:w-[92px]"
          aria-hidden="true"
        >
          <path
            d="M92,0 Q-12,450 92,900 L120,900 L120,0 Z"
            fill="#FFFFFF"
          />
        </svg>

        {/* REAL HTML: Top Floating Pills */}
        <div className="relative z-20 flex items-center justify-between pl-10 pt-6 pr-[95px] xl:pl-14 xl:pr-[115px]">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/88 px-4 py-1.5 text-xs font-bold text-[#0F172A] shadow-sm backdrop-blur-md">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0EA5E9]" />
            ZhanX DentalCare · Multi-Branch Cloud
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-[#EFF6FF]/92 px-4 py-1.5 text-xs font-bold text-[#1E3A8A] shadow-sm backdrop-blur-md">
            <Cloud className="h-3.5 w-3.5 text-[#0284C7]" />
            SaaS Edition 2.4
          </div>
        </div>

        {/* REAL HTML: Handwritten Tagline Accent */}
        <div className="pointer-events-none absolute right-[105px] top-[18%] z-20 hidden -rotate-3 text-center xl:block">
          <p className="font-serif text-[25px] italic font-semibold leading-tight text-[#1E4F9A] drop-shadow-sm">
            Healthy Smiles...
            <br />
            Happier Lives...
          </p>
          <div className="mx-auto mt-1 h-0.5 w-28 rounded-full bg-[#38BDF8]/80" />
        </div>

        {/* REAL HTML: Bottom-Left Headline, Subtitle & Trust Badges */}
        <div className="absolute bottom-8 left-10 right-[120px] z-20 max-w-[560px] xl:left-14">
          <h1 className="text-[34px] xl:text-[42px] font-extrabold leading-[1.12] tracking-[-0.025em] text-[#0B1930]">
            Calm, connected dental care for{' '}
            <span className="text-[#0284C7]">every chair.</span>
          </h1>
          <p className="mt-3 max-w-[460px] text-[13.5px] font-medium leading-relaxed text-[#334155]">
            One intelligent workspace for patient records, chairside charting, prescriptions, GST billing, and branch-isolated operations.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-6">
            {TRUST_BADGES.map((b) => (
              <div key={b.line1} className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-200 bg-white text-[#063B7E] shadow-sm">
                  <b.icon className="h-[18px] w-[18px]" />
                </span>
                <div className="leading-tight">
                  <span className="block text-[11.5px] font-bold text-[#0B1930]">{b.line1}</span>
                  <span className="block text-[11px] font-medium text-[#475569]">{b.line2}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT PURE WHITE INTERACTIVE LOGIN FORM (~40%, shifted slightly left) */}
      <div className="relative flex h-full w-full flex-col justify-between overflow-y-auto bg-white px-8 py-4 sm:px-12 lg:w-[40%] lg:pl-4 lg:pr-14 xl:pl-6 xl:pr-20 lg:py-5">
        {/* Top-right Encrypted Sign-In pill */}
        <div className="flex items-center justify-end">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[#ECFDF5] px-3.5 py-1 text-[11px] font-bold text-[#047857]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Encrypted Sign-In
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          </span>
        </div>

        {/* Center Form Block */}
        <div className="mx-auto my-auto w-full max-w-[380px] lg:mx-0 lg:ml-1 xl:ml-3">
          <div className="mb-5 flex flex-col items-center text-center">
            <img
              src={ZHANK_LOGO}
              alt="ZhanX DentalCare — Healthy Smile... Happy Life..."
              className="mb-3 h-16 w-auto max-w-[290px] object-contain sm:h-[72px]"
            />
            <h2 className="text-[30px] sm:text-[33px] font-extrabold tracking-[-0.03em] text-[#0B1930]">
              {isSetupMode ? 'Create Password' : 'Welcome back'}
            </h2>
            <p className="mt-1 text-xs font-medium text-[#64748B]">
              {isSetupMode
                ? `Approved (${setupRequestId})! Set your new password to sign in.`
                : 'Sign in with your approved clinic or branch credentials.'}
            </p>
            <div className="mt-3 h-0.5 w-14 rounded-full bg-[#7DD3FC]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isSetupMode && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Your clinic request is <b>Approved</b>. Create your login password below.</span>
              </div>
            )}
            {isPending && error && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#1E293B]">
                Email address
              </label>
              <div className="flex h-11 items-center gap-3 rounded-xl border border-[#D8E1EC] bg-white px-3.5 transition-all hover:border-[#94A3B8] focus-within:border-[#063B7E] focus-within:ring-4 focus-within:ring-[#063B7E]/10">
                <Mail className="h-4 w-4 shrink-0 text-[#64748B]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) resetPasswordErrorToNormal();
                  }}
                  placeholder="name@yourclinic.in"
                  className="h-full w-full bg-transparent text-sm font-medium text-[#0B1930] placeholder:text-[#94A3B8] focus:outline-none"
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#1E293B]">
                {isSetupMode ? 'Create Password' : 'Password'}
              </label>
              <div
                className={passwordBoxClass}
                onClick={() => {
                  if (passwordError) resetPasswordErrorToNormal();
                  setPasswordFocused(true);
                }}
              >
                <Lock
                  className={`h-4 w-4 shrink-0 ${
                    passwordError ? 'text-rose-500' : 'text-[#64748B]'
                  }`}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onFocus={() => {
                    if (passwordError) resetPasswordErrorToNormal();
                    setPasswordFocused(true);
                  }}
                  onBlur={() => {
                    setPasswordFocused(false);
                    if (passwordError) resetPasswordErrorToNormal();
                  }}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) resetPasswordErrorToNormal();
                  }}
                  placeholder={isSetupMode ? 'Create a password (min 8 chars)' : 'Enter your password'}
                  className="h-full w-full bg-transparent text-sm font-medium text-[#0B1930] placeholder:text-[#94A3B8] focus:outline-none"
                  autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                />
                {passwordError && <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowPassword((s) => !s);
                  }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="shrink-0 text-[#64748B] hover:text-[#0B1930] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordError && error && (
                <p className="text-[11px] font-medium text-rose-600">{error}</p>
              )}
            </div>

            {isSetupMode && (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E293B]">
                  Confirm New Password
                </label>
                <div className="flex h-11 items-center gap-3 rounded-xl border border-[#D8E1EC] bg-white px-3.5 transition-all hover:border-[#94A3B8] focus-within:border-[#063B7E] focus-within:ring-4 focus-within:ring-[#063B7E]/10">
                  <Lock className="h-4 w-4 shrink-0 text-[#64748B]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={setupConfirmPwd}
                    onChange={(e) => {
                      setSetupConfirmPwd(e.target.value);
                      if (error) resetPasswordErrorToNormal();
                    }}
                    placeholder="Re-enter new password (min 8 chars)"
                    className="h-full w-full bg-transparent text-sm font-medium text-[#0B1930] placeholder:text-[#94A3B8] focus:outline-none"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            )}

            {!isSetupMode && (
              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#334155]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#063B7E]"
                  />
                  Keep me signed in
                </label>
                <button
                  type="button"
                  onClick={openForgotModal}
                  className="text-[11.5px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="h-11 w-full !rounded-xl !border-0 !bg-[#063B7E] !text-sm !font-bold !text-white !shadow-none hover:!bg-[#042D61]"
            >
              <LogIn className="h-4 w-4" />
              {isSetupMode ? 'Create Password & Sign In' : 'Sign in to Workspace'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {!isSetupMode && (
            <>
              {/* "or" divider */}
              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-semibold text-slate-400">or</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              {/* Single New Clinic Registration Card */}
              <Link
                to="/signup?flow=role"
                state={{ flow: 'role', step: 1 }}
                className="group flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-[#063B7E]/40 hover:bg-[#F0F7FF]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#063B7E]">
                  <Building2 className="h-4 w-4" />
                </span>
                <div className="leading-tight text-left">
                  <span className="block text-xs font-bold text-[#0B1930]">New Clinic?</span>
                  <span className="block text-[10.5px] text-[#64748B]">Register clinic &amp; choose plan</span>
                </div>
                <ArrowRight className="ml-auto h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#063B7E]" />
              </Link>
            </>
          )}
        </div>

        <p className="text-center text-[11px] font-medium text-[#64748B]">
          <Link to="/terms" className="hover:text-[#063B7E] hover:underline">Terms</Link>
          {' · '}
          <Link to="/privacy" className="hover:text-[#063B7E] hover:underline">Privacy Policy</Link>
          {' · '}© {new Date().getFullYear()} ZNS Solution
        </p>
      </div>

      {/* Real 2-Step Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Forgot Password"
        subtitle={
          resetStep === 1
            ? 'Enter your registered email to receive a 6-digit reset code.'
            : resetStep === 2
            ? 'Enter the reset code and choose a new password.'
            : 'Your password has been updated!'
        }
        size="sm"
        footer={
          resetStep === 3 ? (
            <Button variant="primary" onClick={() => setForgotOpen(false)}>Back to Sign In</Button>
          ) : resetStep === 2 ? (
            <>
              <Button variant="secondary" onClick={() => setResetStep(1)}>Back</Button>
              <Button variant="primary" loading={resetLoading} onClick={handleConfirmReset}>
                Reset Password
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setForgotOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={resetLoading} onClick={handleSendResetCode}>
                Send Reset Code
              </Button>
            </>
          )
        }
      >
        <div className="space-y-3">
          {resetError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {resetError}
            </div>
          )}
          {resetStep === 1 && (
            <Input
              label="Registered Email ID"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="name@yourclinic.in"
              required
            />
          )}
          {resetStep === 2 && (
            <form onSubmit={handleConfirmReset} className="space-y-3">
              <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-[#063B7E]">
                Enter the 6-digit verification code sent to <strong>{resetEmail}</strong>.
              </div>
              <Input
                label="6-Digit Reset Code"
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value)}
                placeholder="123456"
                required
              />
              <Input
                label="New Password (min 8 chars)"
                type="password"
                value={resetNewPwd}
                onChange={(e) => setResetNewPwd(e.target.value)}
                placeholder="Enter new password"
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                value={resetConfirmPwd}
                onChange={(e) => setResetConfirmPwd(e.target.value)}
                placeholder="Re-enter new password"
                required
              />
            </form>
          )}
          {resetStep === 3 && (
            <div className="rounded-[12px] border border-[#C9EFE2] bg-[#E9F8F3] p-4 text-sm text-[#177E5F]">
              Password updated successfully for <strong>{resetEmail}</strong>. You can now sign in with your new password!
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
