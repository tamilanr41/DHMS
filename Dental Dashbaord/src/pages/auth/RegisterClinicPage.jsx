import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import dentalHeroHd from '../../assets/dental-hero-hd.jpg';
import zhanxOfficialLogo from '../../assets/zhanx-official-logo.png';
import PHONEPE_QR from '../../assets/phonepe-qr.jpg';
import { openRazorpayPlanCheckout } from '../../utils/razorpay';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const STORAGE_KEY = 'zhanx_pending_clinic_req';

const ROLE_OPTIONS = [
  { value: 'Clinic Admin', label: 'Clinic Admin (Owner — Full Access)' },
  { value: 'Doctor', label: 'Doctor (Clinical & Prescriptions)' },
  { value: 'Branch Manager', label: 'Branch Manager' },
  { value: 'Receptionist', label: 'Receptionist (Appointments & Billing)' },
];

export function RegisterClinicPage() {
  const [plans, setPlans] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [regDoc, setRegDoc] = useState(null);
  const [dciDoc, setDciDoc] = useState(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Onboarding Plan Payment state (Razorpay + PhonePe UPI QR)
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [payingRazorpay, setPayingRazorpay] = useState(false);
  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [upiRefInput, setUpiRefInput] = useState('');
  const [upiRefError, setUpiRefError] = useState('');

  // Live request status tracking state
  const [trackedReq, setTrackedReq] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupId, setLookupId] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Credential setup state (shown once status === 'Approved')
  const [credForm, setCredForm] = useState({
    fullName: '',
    email: '',
    role: 'Clinic Admin',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [setupSubmitting, setSetupSubmitting] = useState(false);
  const [setupDone, setSetupDone] = useState(null);

  const [form, setForm] = useState({
    clinicName: '',
    doctorName: '',
    email: '',
    contact: '',
    city: '',
    state: 'Tamil Nadu',
    address: '',
    regNumber: '',
    gst: '',
    specialization: 'General Dentistry',
    clinicType: 'Multi-Specialty Dental Clinic',
    branches: 1,
    requestedPlanId: 'PLAN-TRIAL',
    notes: '',
  });

  useEffect(() => {
    fetch(`${API_BASE}/public/plans`)
      .then((r) => r.json())
      .then((json) => {
        if (json?.ok && Array.isArray(json.data)) {
          setPlans(json.data);
        }
      })
      .catch(() => {});
  }, []);

  const persistTracked = useCallback((reqObj) => {
    setTrackedReq(reqObj);
    try {
      if (reqObj) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(reqObj));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const fetchRequestStatus = useCallback(
    async (reqId, silent = false) => {
      const id = String(reqId || '').trim().toUpperCase();
      if (!id) return;
      if (!silent) setCheckingStatus(true);
      setError('');
      try {
        const res = await fetch(`${API_BASE}/public/clinic-request/${encodeURIComponent(id)}/status`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (!silent) setError(json?.error?.message || `Request ${id} not found.`);
          return;
        }
        const data = json.data;
        persistTracked(data);
        setCredForm((prev) => ({
          ...prev,
          fullName: prev.fullName || data.doctorName || '',
          email: prev.email || data.email || '',
        }));
      } catch {
        if (!silent) setError('Could not reach server to check status.');
      } finally {
        if (!silent) setCheckingStatus(false);
      }
    },
    [persistTracked]
  );

  // Auto-poll status every 5 seconds while waiting for Super Admin approval
  useEffect(() => {
    if (!trackedReq?.id) return;
    if (trackedReq.status === 'Approved' || trackedReq.status === 'Rejected' || trackedReq.accountSetupCompleted) {
      return;
    }
    const timer = setInterval(() => {
      fetchRequestStatus(trackedReq.id, true);
    }, 5000);
    return () => clearInterval(timer);
  }, [trackedReq?.id, trackedReq?.status, trackedReq?.accountSetupCompleted, fetchRequestStatus]);

  // Pre-fill credential form when approved
  useEffect(() => {
    if (trackedReq?.status === 'Approved' && !credForm.email && !credForm.fullName) {
      setCredForm((prev) => ({
        ...prev,
        fullName: trackedReq.doctorName || '',
        email: trackedReq.email || '',
      }));
    }
  }, [trackedReq?.status, trackedReq?.doctorName, trackedReq?.email, credForm.email, credForm.fullName]);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleFileSelect = (setter, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setError('Each attachment must be under 3 MB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      setter({
        name: file.name,
        mimeType: file.type || '',
        size: file.size,
        dataUrl: typeof reader.result === 'string' ? reader.result : '',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const documents = [];
      if (regDoc?.dataUrl) {
        documents.push({
          id: 'DOC-REG',
          name: 'Clinic Registration Certificate',
          fileName: regDoc.name,
          mimeType: regDoc.mimeType,
          dataUrl: regDoc.dataUrl,
        });
      }
      if (dciDoc?.dataUrl) {
        documents.push({
          id: 'DOC-DCI',
          name: 'Lead Doctor DCI License',
          fileName: dciDoc.name,
          mimeType: dciDoc.mimeType,
          dataUrl: dciDoc.dataUrl,
        });
      }

      const res = await fetch(`${API_BASE}/public/clinic-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          branches: Number(form.branches || 1),
          documents,
          paymentInfo: paymentInfo || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error?.message || 'Could not submit clinic request.');
      }
      persistTracked(json.data);
      setCredForm({
        fullName: json.data.doctorName || form.doctorName,
        email: json.data.email || form.email,
        role: 'Clinic Admin',
        password: '',
        confirmPassword: '',
      });
    } catch (err) {
      setError(err.message || 'Unable to submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupCredentials = async (e) => {
    e.preventDefault();
    setError('');
    if (credForm.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (credForm.password !== credForm.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSetupSubmitting(true);
    try {
      const res = await fetch(
        `${API_BASE}/public/clinic-request/${encodeURIComponent(trackedReq.id)}/setup`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: credForm.fullName.trim(),
            email: credForm.email.trim(),
            role: credForm.role,
            password: credForm.password,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error?.message || 'Failed to create login account.');
      }
      setSetupDone(json.data);
      persistTracked(null);
    } catch (err) {
      setError(err.message || 'Could not create credentials. Please try again.');
    } finally {
      setSetupSubmitting(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0B1930] placeholder:text-slate-400 focus:border-[#0284C7] focus:ring-2 focus:ring-sky-100 focus:outline-none transition';
  const labelCls = 'block text-xs font-semibold text-[#1E3A5F] mb-1.5';

  return (
    <main className="relative flex min-h-screen overflow-y-auto bg-[#EEF5FC] text-[#0B1930] px-4 py-8 sm:px-8">
      <img
        src={dentalHeroHd}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-25"
        style={{ filter: 'saturate(0.85) hue-rotate(8deg) brightness(1.06)' }}
      />
      <div
        className="pointer-events-none fixed inset-0 bg-gradient-to-br from-[#F4F9FF]/90 via-[#EAF3FC]/85 to-[#DCEBFF]/92"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto w-full max-w-2xl my-auto">
        <div className="flex items-center justify-between mb-6">
          <img
            src={zhanxOfficialLogo}
            alt="ZhanX DentalCare"
            className="h-12 w-auto object-contain"
          />
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-4 py-2 text-xs font-semibold text-[#063B7E] shadow-xs hover:bg-blue-50 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Login
          </Link>
        </div>

        <div className="rounded-[24px] border border-[#D8E6F6] bg-white/95 backdrop-blur-md p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(6,59,126,0.14)]">
          {/* STEP 4: Account Created Successfully */}
          {setupDone ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto flex h-18 w-18 items-center justify-center rounded-full bg-emerald-100 border border-emerald-200 text-emerald-600">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <h1 className="text-2xl font-extrabold text-[#0B1930]">
                Workspace Account Ready!
              </h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Your clinic login account for <strong className="text-[#0B1930]">{setupDone.clinicName}</strong> has been created. You can sign in right now.
              </p>
              <div className="mx-auto max-w-sm rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-left text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Clinic ID</span>
                  <span className="font-mono font-bold text-[#063B7E]">{setupDone.clinicId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Login Email</span>
                  <span className="font-semibold text-[#0B1930]">{setupDone.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Role</span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    {setupDone.role}
                  </span>
                </div>
              </div>
              <div className="pt-3">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#063B7E] px-7 py-3 text-sm font-bold text-white hover:bg-[#0B4DA2] transition"
                >
                  Go to Sign In <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : trackedReq?.status === 'Approved' && !trackedReq.accountSetupCompleted ? (
            /* STEP 3: Super Admin Approved — Create Username, Role & Password (like C:\DHMS SetupPage) */
            <>
              <div className="mb-6">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approved by Super Admin · {trackedReq.id}
                </div>
                <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#0B1930]">
                  Create Your Login Credentials
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Congratulations! <strong className="text-[#0B1930]">{trackedReq.clinicName}</strong> is approved. Set your username/email, role, and password to launch your workspace.
                </p>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSetupCredentials} className="space-y-4">
                <div>
                  <label className={labelCls}>Full Name *</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      type="text"
                      value={credForm.fullName}
                      onChange={(e) => setCredForm((p) => ({ ...p, fullName: e.target.value }))}
                      placeholder="e.g. Dr. Karthik Raj"
                      className={`${inputCls} pl-10`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Login Email / Username *</label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        required
                        type="email"
                        value={credForm.email}
                        onChange={(e) => setCredForm((p) => ({ ...p, email: e.target.value }))}
                        placeholder="admin@yourclinic.in"
                        className={`${inputCls} pl-10`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Role *</label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <select
                        value={credForm.role}
                        onChange={(e) => setCredForm((p) => ({ ...p, role: e.target.value }))}
                        className={`${inputCls} pl-10`}
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Create Password *</label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        required
                        minLength={8}
                        type={showPassword ? 'text' : 'password'}
                        value={credForm.password}
                        onChange={(e) => setCredForm((p) => ({ ...p, password: e.target.value }))}
                        placeholder="Min 8 characters"
                        className={`${inputCls} pl-10 pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Confirm Password *</label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        required
                        minLength={8}
                        type={showPassword ? 'text' : 'password'}
                        value={credForm.confirmPassword}
                        onChange={(e) => setCredForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                        placeholder="Re-enter password"
                        className={`${inputCls} pl-10`}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => persistTracked(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-[#063B7E] cursor-pointer"
                  >
                    ← Register another clinic
                  </button>
                  <button
                    type="submit"
                    disabled={setupSubmitting}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#15803D] disabled:opacity-60 transition cursor-pointer"
                  >
                    {setupSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Create Account &amp; Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </>
          ) : trackedReq ? (
            /* STEP 2: Live Request Status Waiting Screen */
            <div className="py-5 text-center space-y-5">
              {trackedReq.status === 'Rejected' ? (
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 border border-rose-200 text-rose-600">
                  <XCircle className="h-8 w-8" />
                </div>
              ) : trackedReq.accountSetupCompleted ? (
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 border border-emerald-200 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
              ) : (
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 border border-amber-200 text-amber-600">
                  <Clock className="h-8 w-8 animate-pulse" />
                </div>
              )}

              <div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                    trackedReq.status === 'Rejected'
                      ? 'bg-rose-100 text-rose-700'
                      : trackedReq.accountSetupCompleted
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {trackedReq.accountSetupCompleted
                    ? 'Account Active'
                    : trackedReq.status === 'Rejected'
                    ? 'Rejected'
                    : `${trackedReq.status} · Waiting for Approval`}
                </span>
                <h1 className="mt-3 text-2xl font-extrabold text-[#0B1930]">
                  {trackedReq.accountSetupCompleted
                    ? 'Login Account Already Created'
                    : trackedReq.status === 'Rejected'
                    ? 'Request Not Approved'
                    : 'Waiting for Super Admin Approval'}
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                  {trackedReq.accountSetupCompleted ? (
                    <>
                      Account <strong className="text-[#0B1930]">{trackedReq.accountEmail}</strong> ({trackedReq.accountRole}) is ready. Sign in to access your clinic dashboard.
                    </>
                  ) : trackedReq.status === 'Rejected' ? (
                    trackedReq.rejectionReason || 'Please review your clinic details and submit a new request or contact support.'
                  ) : (
                    <>
                      Your onboarding request for <strong className="text-[#0B1930]">{trackedReq.clinicName}</strong> is under review. This page automatically refreshes every 5 seconds — once approved, the <strong>Username, Role &amp; Password</strong> setup form will open right here!
                    </>
                  )}
                </p>
              </div>

              <div className="inline-flex flex-col items-center rounded-2xl border border-blue-200 bg-blue-50/70 px-8 py-4">
                <span className="text-[11px] uppercase tracking-wider text-[#0284C7] font-bold">
                  Reference ID
                </span>
                <span className="text-2xl font-extrabold tracking-wide text-[#063B7E] mt-0.5 font-mono">
                  {trackedReq.id}
                </span>
              </div>

              {error && (
                <div className="mx-auto max-w-md rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {trackedReq.accountSetupCompleted ? (
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#063B7E] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0B4DA2] transition"
                  >
                    Go to Sign In <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => fetchRequestStatus(trackedReq.id, false)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#063B7E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B4DA2] disabled:opacity-60 transition cursor-pointer"
                  >
                    <RefreshCw className={`h-4 w-4 ${checkingStatus ? 'animate-spin' : ''}`} />
                    Check Status Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => persistTracked(null)}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  New Request
                </button>
              </div>
            </div>
          ) : (
            /* STEP 1: Clinic Onboarding Request Form */
            <>
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
                    <Building2 className="h-3.5 w-3.5" />
                    Clinic Onboarding Request
                  </p>
                  <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#0B1930]">
                    Register Your Dental Clinic
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Submit your details below. Once approved by Super Admin, you will create your username, role &amp; password right on this page.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLookupOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/70 px-3.5 py-1.5 text-xs font-semibold text-[#063B7E] hover:bg-blue-100 transition cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  Track Request ID
                </button>
              </div>

              {lookupOpen && (
                <div className="mb-5 flex flex-col sm:flex-row gap-2 rounded-2xl border border-blue-200 bg-[#F4F9FF] p-3">
                  <input
                    type="text"
                    value={lookupId}
                    onChange={(e) => setLookupId(e.target.value)}
                    placeholder="Enter Reference ID (e.g., REQ-2005)"
                    className={`${inputCls} flex-1 font-mono uppercase`}
                  />
                  <button
                    type="button"
                    disabled={checkingStatus || !lookupId.trim()}
                    onClick={() => fetchRequestStatus(lookupId, false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#063B7E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0B4DA2] disabled:opacity-60 transition cursor-pointer"
                  >
                    {checkingStatus && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Check Status
                  </button>
                </div>
              )}

              {error && (
                <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Clinic Name *</label>
                    <input
                      required
                      type="text"
                      value={form.clinicName}
                      onChange={(e) => update('clinicName', e.target.value)}
                      placeholder="e.g. Pearl White Dental Studio"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Owner / Lead Doctor Name *</label>
                    <input
                      required
                      type="text"
                      value={form.doctorName}
                      onChange={(e) => update('doctorName', e.target.value)}
                      placeholder="e.g. Dr. Karthik Raj"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Email Address *</label>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) => update('email', e.target.value)}
                      placeholder="clinic@example.com"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Contact Number *</label>
                    <input
                      required
                      type="tel"
                      value={form.contact}
                      onChange={(e) => update('contact', e.target.value)}
                      placeholder="+91 98400 12345"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>City *</label>
                    <input
                      required
                      type="text"
                      value={form.city}
                      onChange={(e) => update('city', e.target.value)}
                      placeholder="Chennai"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>State</label>
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => update('state', e.target.value)}
                      placeholder="Tamil Nadu"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Branches</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={form.branches}
                      onChange={(e) => update('branches', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Clinic Address *</label>
                  <input
                    required
                    type="text"
                    value={form.address}
                    onChange={(e) => update('address', e.target.value)}
                    placeholder="Street, Area, Pincode"
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>DCI / Clinic Reg. No.</label>
                    <input
                      type="text"
                      value={form.regNumber}
                      onChange={(e) => update('regNumber', e.target.value)}
                      placeholder="e.g. TN-DENT-2026-101"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Preferred Plan</label>
                    <select
                      value={form.requestedPlanId}
                      onChange={(e) => {
                        update('requestedPlanId', e.target.value);
                        setPaymentInfo(null);
                        setUpiModalOpen(false);
                      }}
                      className={inputCls}
                    >
                      {plans.length > 0 ? (
                        plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {p.price === 0 ? 'Free' : `₹${p.price.toLocaleString('en-IN')} / ${p.billingCycle}`}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="PLAN-TRIAL">Free Trial — Free</option>
                          <option value="PLAN-MONTHLY">Monthly — ₹2,999 / Monthly</option>
                          <option value="PLAN-HALF-YEARLY">Half-Yearly — ₹14,999 / Half-Yearly</option>
                          <option value="PLAN-YEARLY">Yearly — ₹24,999 / Yearly</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                {/* Paid Plan Payment Options (Razorpay Popup + PhonePe UPI QR) */}
                {form.requestedPlanId !== 'PLAN-TRIAL' && (() => {
                  const fallbackPrices = {
                    'PLAN-MONTHLY': { name: 'Monthly Plan', price: 2999, billingCycle: 'Monthly' },
                    'PLAN-HALF-YEARLY': { name: 'Half-Yearly Plan', price: 14999, billingCycle: 'Half-Yearly' },
                    'PLAN-YEARLY': { name: 'Yearly Plan', price: 24999, billingCycle: 'Yearly' },
                  };
                  const chosen =
                    plans.find((p) => p.id === form.requestedPlanId) ||
                    fallbackPrices[form.requestedPlanId];
                  const amount = Number(chosen?.price || 0);
                  if (amount <= 0) return null;

                  const handleOnboardingRazorpay = async () => {
                    setError('');
                    setPayingRazorpay(true);
                    try {
                      const txn = await openRazorpayPlanCheckout({
                        planId: form.requestedPlanId,
                        clinicName: form.clinicName || 'New Dental Clinic',
                        email: form.email || '',
                        contact: form.contact || '',
                        auth: false,
                      });
                      setPaymentInfo({
                        method: 'Razorpay',
                        referenceId: txn?.razorpayPaymentId || txn?.id || 'Razorpay',
                        invoiceNo: txn?.invoiceNo || txn?.id || '',
                        amount,
                        planName: chosen.name,
                        status: 'Paid',
                      });
                    } catch (err) {
                      const msg = err?.message || 'Razorpay payment could not be completed.';
                      if (!/cancelled by user/i.test(msg)) setError(msg);
                    } finally {
                      setPayingRazorpay(false);
                    }
                  };

                  return (
                    <div className="rounded-2xl border border-blue-200 bg-[#F4F9FF] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                            Payment Options for {chosen.name}
                          </p>
                          <p className="text-xs text-slate-600">
                            Complete payment now via Razorpay or PhonePe UPI QR (incl. 18% GST).
                          </p>
                        </div>
                        <span className="text-xl font-extrabold text-[#063B7E]">
                          ₹{amount.toLocaleString('en-IN')}
                        </span>
                      </div>

                      {paymentInfo ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                          <div className="flex items-center gap-2 font-semibold">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>
                              Paid via <strong>{paymentInfo.method}</strong> · Ref:{' '}
                              <span className="font-mono">{paymentInfo.referenceId}</span>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPaymentInfo(null)}
                            className="text-[11px] font-bold text-emerald-700 underline hover:text-emerald-900 cursor-pointer"
                          >
                            Change
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={payingRazorpay}
                            onClick={handleOnboardingRazorpay}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#063B7E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0B4DA2] disabled:opacity-60 transition cursor-pointer"
                          >
                            {payingRazorpay ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" /> Opening Razorpay...
                              </>
                            ) : (
                              <>
                                <CreditCard className="h-4 w-4" /> Pay Online (Razorpay)
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUpiRefInput('');
                              setUpiRefError('');
                              setUpiModalOpen(true);
                            }}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#063B7E]/30 bg-white px-4 py-2.5 text-xs font-bold text-[#063B7E] hover:bg-blue-50 transition cursor-pointer"
                          >
                            <QrCode className="h-4 w-4" /> Pay via UPI QR (PhonePe)
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Document / Certificate Attachments */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className={labelCls}>Clinic Registration Certificate (Image/PDF)</label>
                    {regDoc ? (
                      <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
                        {regDoc.mimeType.startsWith('image/') ? (
                          <img src={regDoc.dataUrl} alt={regDoc.name} className="h-10 w-10 rounded-lg object-cover shrink-0 border border-emerald-200" />
                        ) : (
                          <FileText className="h-8 w-8 text-emerald-600 shrink-0" />
                        )}
                        <span className="truncate text-xs font-medium text-[#0B1930] flex-1">{regDoc.name}</span>
                        <button type="button" onClick={() => setRegDoc(null)} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300 bg-[#F4F9FF] px-3 py-3 text-xs font-semibold text-[#0284C7] hover:bg-sky-50 cursor-pointer transition">
                        <Upload className="h-4 w-4" />
                        Upload Image / PDF (max 3MB)
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*,.pdf"
                          onChange={(e) => handleFileSelect(setRegDoc, e)}
                        />
                      </label>
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>Lead Doctor DCI License (Image/PDF)</label>
                    {dciDoc ? (
                      <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
                        {dciDoc.mimeType.startsWith('image/') ? (
                          <img src={dciDoc.dataUrl} alt={dciDoc.name} className="h-10 w-10 rounded-lg object-cover shrink-0 border border-emerald-200" />
                        ) : (
                          <FileText className="h-8 w-8 text-emerald-600 shrink-0" />
                        )}
                        <span className="truncate text-xs font-medium text-[#0B1930] flex-1">{dciDoc.name}</span>
                        <button type="button" onClick={() => setDciDoc(null)} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300 bg-[#F4F9FF] px-3 py-3 text-xs font-semibold text-[#0284C7] hover:bg-sky-50 cursor-pointer transition">
                        <Upload className="h-4 w-4" />
                        Upload Image / PDF (max 3MB)
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*,.pdf"
                          onChange={(e) => handleFileSelect(setDciDoc, e)}
                        />
                      </label>
                    )}
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Additional Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => update('notes', e.target.value)}
                    placeholder="Number of chairs, special requirements..."
                    className={`${inputCls} resize-none`}
                  />
                </div>

                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#063B7E] cursor-pointer"
                  />
                  <span>
                    I agree to the{' '}
                    <Link to="/terms" target="_blank" className="font-semibold text-[#063B7E] underline hover:text-[#0284C7]">
                      Terms &amp; Conditions
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" target="_blank" className="font-semibold text-[#063B7E] underline hover:text-[#0284C7]">
                      Privacy Policy
                    </Link>{' '}
                    of ZhanX DentalCare (ZNS Solution).
                  </span>
                </label>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Direct PostgreSQL onboarding · Reviewed by Super Admin
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#063B7E] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0B4DA2] disabled:opacity-60 transition cursor-pointer"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {submitting ? 'Submitting…' : 'Submit Clinic Request'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* PhonePe UPI QR Payment Modal for Onboarding */}
      {upiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-[#0B1930]">Pay via PhonePe UPI QR</h3>
                <p className="text-xs text-slate-500">
                  Scan QR, pay the plan amount, and enter your UPI number / transaction ID.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpiModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col items-center rounded-2xl bg-black p-3">
              <img
                src={PHONEPE_QR}
                alt="PhonePe QR - Tamilan Rajagopal"
                className="max-h-[300px] w-auto rounded-xl object-contain"
              />
            </div>

            <div>
              <label className={labelCls}>UPI Number / Transaction Reference *</label>
              <input
                type="text"
                value={upiRefInput}
                onChange={(e) => {
                  setUpiRefInput(e.target.value);
                  if (upiRefError) setUpiRefError('');
                }}
                placeholder="e.g. 9876543210@ybl or UTR4091283912"
                className={inputCls}
              />
              {upiRefError && <p className="mt-1 text-xs font-semibold text-rose-600">{upiRefError}</p>}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setUpiModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = upiRefInput.trim();
                  if (!trimmed || trimmed.length < 4) {
                    setUpiRefError('Please enter your UPI number or transaction reference ID.');
                    return;
                  }
                  const fallbackPrices = {
                    'PLAN-MONTHLY': { name: 'Monthly Plan', price: 2999 },
                    'PLAN-HALF-YEARLY': { name: 'Half-Yearly Plan', price: 14999 },
                    'PLAN-YEARLY': { name: 'Yearly Plan', price: 24999 },
                  };
                  const chosen =
                    plans.find((p) => p.id === form.requestedPlanId) ||
                    fallbackPrices[form.requestedPlanId] || { name: 'Paid Plan', price: 0 };
                  setPaymentInfo({
                    method: 'PhonePe UPI QR',
                    referenceId: trimmed,
                    invoiceNo: `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`,
                    amount: Number(chosen.price || 0),
                    planName: chosen.name,
                    status: 'Paid',
                  });
                  setUpiModalOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-5 py-2 text-xs font-bold text-white hover:bg-[#15803D] cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" /> Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
