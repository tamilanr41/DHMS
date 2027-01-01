import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Building2, CheckCircle2, FileText, Loader2, ShieldCheck, Upload, X } from 'lucide-react';
import loginBgImg from '../../assets/dhms/hero-sapphire-hd.jpg';
import zhanxBrandLockup from '../../assets/dhms/zhanx-brand-lockup.png';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export function RegisterClinicPage() {
  const [plans, setPlans] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);
  const [regDoc, setRegDoc] = useState(null);
  const [dciDoc, setDciDoc] = useState(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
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
      .catch(() => {
        // Optional plan list
      });
  }, []);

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
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error?.message || 'Could not submit clinic request.');
      }
      setSubmitted(json.data);
    } catch (err) {
      setError(err.message || 'Unable to submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen overflow-y-auto bg-[#0b1220] text-white px-4 py-8 sm:px-8">
      <img
        src={loginBgImg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-gradient-to-br from-[#050f24]/92 via-[#071530]/82 to-[#040d21]/90"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto w-full max-w-2xl my-auto">
        <div className="flex items-center justify-between mb-6">
          <img
            src={zhanxBrandLockup}
            alt="ZhanX DentalCare"
            className="h-14 w-auto object-contain drop-shadow-[0_0_16px_rgba(56,189,248,0.45)]"
          />
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Login
          </Link>
        </div>

        <div className="rounded-2xl border border-sky-300/30 bg-[#040d21]/80 backdrop-blur-xl p-6 sm:p-8 shadow-[0_24px_64px_-12px_rgba(2,8,23,0.75)]">
          {submitted ? (
            <div className="text-center py-6 space-y-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h1 className="text-2xl font-bold text-white">Request Submitted!</h1>
              <p className="text-sm text-white/80 max-w-md mx-auto">
                Your onboarding request for <strong className="text-white">{submitted.clinicName}</strong> has been received and saved for Super Admin review.
              </p>
              <div className="inline-flex flex-col items-center rounded-xl border border-sky-300/30 bg-white/5 px-6 py-3">
                <span className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">
                  Reference ID
                </span>
                <span className="text-xl font-bold tracking-wide text-white mt-0.5">
                  {submitted.id}
                </span>
              </div>
              <div className="pt-4">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] px-6 py-2.5 text-sm font-semibold text-white shadow-lg hover:brightness-110 transition"
                >
                  Return to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                  <Building2 className="h-3.5 w-3.5" />
                  Clinic Onboarding Request
                </p>
                <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-white">
                  Register Your Dental Clinic
                </h1>
                <p className="mt-1 text-sm text-white/75">
                  Submit your clinic details below. Once verified by Super Admin, your workspace and 30-day Free Trial will be activated.
                </p>
              </div>

              {error && (
                <div className="mb-5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-100">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      Clinic Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.clinicName}
                      onChange={(e) => update('clinicName', e.target.value)}
                      placeholder="e.g. Pearl White Dental Studio"
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      Owner / Lead Doctor Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.doctorName}
                      onChange={(e) => update('doctorName', e.target.value)}
                      placeholder="e.g. Dr. Karthik Raj"
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      Email Address *
                    </label>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) => update('email', e.target.value)}
                      placeholder="clinic@example.com"
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      Contact Number *
                    </label>
                    <input
                      required
                      type="tel"
                      value={form.contact}
                      onChange={(e) => update('contact', e.target.value)}
                      placeholder="+91 98400 12345"
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      City *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.city}
                      onChange={(e) => update('city', e.target.value)}
                      placeholder="Chennai"
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      State
                    </label>
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => update('state', e.target.value)}
                      placeholder="Tamil Nadu"
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      Branches
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={form.branches}
                      onChange={(e) => update('branches', e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-white/85 mb-1.5">
                    Clinic Address *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.address}
                    onChange={(e) => update('address', e.target.value)}
                    placeholder="Street, Area, Pincode"
                    className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      DCI / Clinic Reg. No.
                    </label>
                    <input
                      type="text"
                      value={form.regNumber}
                      onChange={(e) => update('regNumber', e.target.value)}
                      placeholder="e.g. TN-DENT-2026-101"
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      Preferred Plan
                    </label>
                    <select
                      value={form.requestedPlanId}
                      onChange={(e) => update('requestedPlanId', e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#0a1a36] px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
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

                {/* Document / Certificate Attachments (stored in PostgreSQL) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      Clinic Registration Certificate (Image/PDF)
                    </label>
                    {regDoc ? (
                      <div className="flex items-center gap-2.5 rounded-xl border border-emerald-400/40 bg-white/10 p-2.5">
                        {regDoc.mimeType.startsWith('image/') ? (
                          <img src={regDoc.dataUrl} alt={regDoc.name} className="h-10 w-10 rounded-lg object-cover shrink-0 border border-white/20" />
                        ) : (
                          <FileText className="h-8 w-8 text-emerald-300 shrink-0" />
                        )}
                        <span className="truncate text-xs text-white flex-1">{regDoc.name}</span>
                        <button type="button" onClick={() => setRegDoc(null)} className="text-white/60 hover:text-rose-300 cursor-pointer">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300/40 bg-white/5 px-3 py-3 text-xs font-medium text-sky-200 hover:bg-white/10 cursor-pointer transition">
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
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      Lead Doctor DCI License (Image/PDF)
                    </label>
                    {dciDoc ? (
                      <div className="flex items-center gap-2.5 rounded-xl border border-emerald-400/40 bg-white/10 p-2.5">
                        {dciDoc.mimeType.startsWith('image/') ? (
                          <img src={dciDoc.dataUrl} alt={dciDoc.name} className="h-10 w-10 rounded-lg object-cover shrink-0 border border-white/20" />
                        ) : (
                          <FileText className="h-8 w-8 text-emerald-300 shrink-0" />
                        )}
                        <span className="truncate text-xs text-white flex-1">{dciDoc.name}</span>
                        <button type="button" onClick={() => setDciDoc(null)} className="text-white/60 hover:text-rose-300 cursor-pointer">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300/40 bg-white/5 px-3 py-3 text-xs font-medium text-sky-200 hover:bg-white/10 cursor-pointer transition">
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
                  <label className="block text-xs font-semibold text-white/85 mb-1.5">
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => update('notes', e.target.value)}
                    placeholder="Number of chairs, special requirements..."
                    className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none resize-none"
                  />
                </div>

                <label className="flex items-start gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs text-white/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-white/30 bg-white/10 accent-sky-400 cursor-pointer"
                  />
                  <span>
                    I agree to the{' '}
                    <Link to="/terms" target="_blank" className="font-semibold text-sky-300 underline hover:text-sky-200">
                      Terms &amp; Conditions
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" target="_blank" className="font-semibold text-sky-300 underline hover:text-sky-200">
                      Privacy Policy
                    </Link>{' '}
                    of ZhanX DentalCare (ZNS Solution).
                  </span>
                </label>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <p className="inline-flex items-center gap-1.5 text-xs text-white/65">
                    <ShieldCheck className="h-4 w-4 text-emerald-300" />
                    Direct PostgreSQL onboarding · Audited &amp; reviewed by Super Admin
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] px-6 py-2.5 text-sm font-semibold text-white shadow-lg hover:brightness-110 disabled:opacity-60 transition cursor-pointer"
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
    </main>
  );
}
