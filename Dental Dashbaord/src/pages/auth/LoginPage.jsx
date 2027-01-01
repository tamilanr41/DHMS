import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  ArrowRight,
  Clock,
  AlertCircle,
  ShieldCheck,
  Building2,
  UserPlus,
  LogIn,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button, Input, Modal } from '../../components/ui';
import ZHANK_LOGO from '../../assets/Zhank logo.png';
import LOGIN_WAVE_HERO from '../../assets/login-wave-hero.jpg';

export function LoginPage() {
  const { login, pushToast } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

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

  const handleReset = (e) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetSent(true);
    pushToast?.('Contact your Clinic Administrator to reset your password.', 'info');
  };

  const passwordBoxClass = passwordError
    ? 'flex h-11 cursor-pointer items-center gap-3 rounded-xl border border-rose-400 bg-rose-50/70 px-3.5 transition-all'
    : passwordFocused
    ? 'flex h-11 items-center gap-3 rounded-xl border border-[#063B7E] bg-white px-3.5 ring-4 ring-[#063B7E]/10 transition-all'
    : 'flex h-11 items-center gap-3 rounded-xl border border-[#D8E1EC] bg-white px-3.5 transition-all hover:border-[#94A3B8]';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white">
      {/* LEFT EXACT VISUAL HERO PANEL (~62%) */}
      <div className="relative hidden h-full overflow-hidden bg-[#EEF5FF] lg:block lg:w-[62%]">
        <img
          src={LOGIN_WAVE_HERO}
          alt="ZhanX DentalCare — Calm, connected dental care for every chair"
          className="h-full w-full select-none object-cover object-right"
          draggable="false"
        />
      </div>

      {/* RIGHT PURE WHITE INTERACTIVE LOGIN FORM (~38%) */}
      <div className="relative flex h-full w-full flex-col justify-between bg-white px-6 py-5 sm:px-10 lg:w-[38%] lg:px-10 xl:px-12 lg:py-6">
        {/* Top-right Encrypted Sign-In pill */}
        <div className="flex items-center justify-end">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[#ECFDF5] px-3.5 py-1 text-[11px] font-bold text-[#047857]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Encrypted Sign-In
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          </span>
        </div>

        {/* Center Form Block */}
        <div className="mx-auto my-auto w-full max-w-[380px]">
          <div className="mb-5 flex flex-col items-center text-center">
            <img
              src={ZHANK_LOGO}
              alt="ZhanX DentalCare"
              className="mb-2.5 h-14 w-auto object-contain sm:h-16"
            />
            <h2 className="text-[30px] sm:text-[33px] font-extrabold tracking-[-0.03em] text-[#0B1930]">
              Welcome back
            </h2>
            <p className="mt-1 text-xs font-medium text-[#64748B]">
              Sign in with your approved clinic or branch credentials.
            </p>
            <div className="mt-3 h-0.5 w-14 rounded-full bg-[#7DD3FC]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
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
                Password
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
                  placeholder="Enter your password"
                  className="h-full w-full bg-transparent text-sm font-medium text-[#0B1930] placeholder:text-[#94A3B8] focus:outline-none"
                  autoComplete="current-password"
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
                onClick={() => {
                  setResetEmail(email);
                  setResetSent(false);
                  setForgotOpen(true);
                }}
                className="text-[11.5px] font-bold text-[#0284C7] hover:underline cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="h-11 w-full !rounded-xl !border-0 !bg-[#063B7E] !text-sm !font-bold !text-white !shadow-none hover:!bg-[#042D61]"
            >
              <LogIn className="h-4 w-4" />
              Sign in to Workspace
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* "or" divider */}
          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-semibold text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Dual Action Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              to="/signup?flow=role"
              state={{ flow: 'role', step: 1 }}
              className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 transition-colors hover:border-[#063B7E]/40 hover:bg-[#F0F7FF]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#063B7E]">
                <UserPlus className="h-4 w-4" />
              </span>
              <div className="min-w-0 leading-tight">
                <span className="block text-xs font-bold text-[#0B1930]">New Staff?</span>
                <span className="block truncate text-[10.5px] text-[#64748B]">Request access</span>
              </div>
            </Link>

            <Link
              to="/register-clinic"
              className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 transition-colors hover:border-[#063B7E]/40 hover:bg-[#F0F7FF]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#063B7E]">
                <Building2 className="h-4 w-4" />
              </span>
              <div className="min-w-0 leading-tight">
                <span className="block text-xs font-bold text-[#0B1930]">New Clinic?</span>
                <span className="block truncate text-[10.5px] text-[#64748B]">30-day trial</span>
              </div>
            </Link>
          </div>
        </div>

        <p className="text-center text-[11px] font-medium text-[#64748B]">
          © {new Date().getFullYear()} ZNS Solution - ZhanX DentalCare
        </p>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Password"
        subtitle="We will prepare a password reset request for your clinic account."
        size="sm"
        footer={
          resetSent ? (
            <Button onClick={() => setForgotOpen(false)}>Close</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setForgotOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleReset}>Send Reset Link</Button>
            </>
          )
        }
      >
        {resetSent ? (
          <div className="rounded-[12px] border border-[#C9EFE2] bg-[#E9F8F3] p-4 text-sm text-[#177E5F]">
            For security reasons, clinic credentials are managed by your Clinic Administrator. Please
            contact your Clinic Admin to reset access for <strong>{resetEmail}</strong>.
          </div>
        ) : (
          <Input
            label="Registered Email ID"
            type="email"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            placeholder="name@yourclinic.in"
          />
        )}
      </Modal>
    </div>
  );
}
