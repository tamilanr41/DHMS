import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Upload,
  FileText,
  X,
  CreditCard,
  Loader2,
  Clock,
  RefreshCw,
  AlertCircle,
  KeyRound,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { openRazorpayPlanCheckout } from '../../utils/razorpay';
import { Button, Input, Select, Badge } from '../../components/ui';
import { formatDate, todayISO } from '../../utils/formatters';
import zhanxOfficialLogo from '../../assets/zhanx-official-logo.png';

const PENDING_REQ_STORAGE_KEY = 'dentaflow_pending_clinic_req_v1';

const STEPS = [
  { num: 1, label: 'Personal Info' },
  { num: 2, label: 'Clinic Details' },
  { num: 3, label: 'Subscription' },
  { num: 4, label: 'Status' },
];

function readSavedRequest() {
  try {
    const raw = localStorage.getItem(PENDING_REQ_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function savePendingRequest(data) {
  try {
    if (data) {
      localStorage.setItem(PENDING_REQ_STORAGE_KEY, JSON.stringify(data));
    } else {
      localStorage.removeItem(PENDING_REQ_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function SignUpPage() {
  const { pushToast } = useApp();
  const navigate = useNavigate();
  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';

  const saved = readSavedRequest();
  const [step, setStep] = useState(() => (saved?.id ? 4 : 1));
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'annual'
  const [selectedPlanId, setSelectedPlanId] = useState('PLAN-TRIAL');
  const [onboardingPayment, setOnboardingPayment] = useState(null);
  const [payingPlanId, setPayingPlanId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [livePlans, setLivePlans] = useState([]);
  const [trialDays, setTrialDays] = useState(30);
  const [errors, setErrors] = useState({});

  const [submittedReq, setSubmittedReq] = useState(() => saved || null);
  const [statusData, setStatusData] = useState(() =>
    saved?.id ? { status: saved.status || 'Pending', ...saved } : null
  );
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [trackInput, setTrackInput] = useState('');
  const [trackError, setTrackError] = useState('');

  const [form, setForm] = useState({
    // Step 1: Personal Info (NO password fields)
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    gender: 'Male',
    qualification: '',
    specialization: 'General Dentistry',
    regNumber: '',

    // Step 2: Clinic Details (NO branches field)
    clinicName: '',
    clinicType: 'General Dental Clinic',
    clinicPhone: '',
    clinicEmail: '',
    city: '',
    clinicAddress: '',
    gst: '',
    establishmentCert: null,
    achievementCert: null,
  });

  useEffect(() => {
    fetch(`${apiBase}/public/plans`)
      .then((r) => r.json())
      .then((json) => {
        if (json?.trialDays) setTrialDays(Number(json.trialDays));
        if (json?.ok && Array.isArray(json.data)) setLivePlans(json.data);
      })
      .catch(() => {});
  }, [apiBase]);

  const goToLoginSetup = useCallback(
    (reqInfo) => {
      const targetId = reqInfo?.id || submittedReq?.id;
      const targetEmail = reqInfo?.email || submittedReq?.email || form.email;
      const targetName =
        reqInfo?.doctorName ||
        submittedReq?.doctorName ||
        `${form.firstName} ${form.lastName}`.trim();
      savePendingRequest(null);
      navigate(
        `/login?setupRequest=${encodeURIComponent(targetId || '')}&email=${encodeURIComponent(
          targetEmail || ''
        )}&name=${encodeURIComponent(targetName || '')}`,
        {
          replace: true,
          state: {
            setupRequestId: targetId,
            email: targetEmail,
            fullName: targetName,
            clinicName: reqInfo?.clinicName || submittedReq?.clinicName || form.clinicName,
          },
        }
      );
    },
    [form.clinicName, form.email, form.firstName, form.lastName, navigate, submittedReq]
  );

  const checkRequestStatus = useCallback(
    async (reqId, { silent = false } = {}) => {
      const cleanId = String(reqId || submittedReq?.id || '').trim().toUpperCase();
      if (!cleanId) return;
      if (!silent) setCheckingStatus(true);
      try {
        const res = await fetch(`${apiBase}/public/clinic-request/${encodeURIComponent(cleanId)}/status`);
        const json = await res.json();
        if (!res.ok || !json?.ok) {
          throw new Error(json?.error?.message || `No request found for ID ${cleanId}`);
        }
        const info = json.data;
        setStatusData(info);
        setSubmittedReq(info);
        savePendingRequest(info);
        setTrackError('');

        if (info.status === 'Approved') {
          if (info.accountSetupCompleted) {
            savePendingRequest(null);
            pushToast?.('Your clinic account is ready! Please sign in.', 'success');
            navigate('/login', { replace: true, state: { email: info.accountEmail || info.email } });
          } else {
            pushToast?.('Approved! Redirecting to create your password...', 'success');
            setTimeout(() => goToLoginSetup(info), 1200);
          }
        }
      } catch (err) {
        if (!silent) {
          setTrackError(err?.message || 'Unable to check status right now.');
        }
      } finally {
        if (!silent) setCheckingStatus(false);
      }
    },
    [apiBase, goToLoginSetup, navigate, pushToast, submittedReq?.id]
  );

  // Auto-poll live Super Admin approval status every 5 seconds on Step 4
  useEffect(() => {
    if (step !== 4 || !submittedReq?.id) return;
    if (statusData?.status === 'Approved' || statusData?.status === 'Rejected') return;

    checkRequestStatus(submittedReq.id, { silent: true });
    const timer = setInterval(() => {
      checkRequestStatus(submittedReq.id, { silent: true });
    }, 5000);
    return () => clearInterval(timer);
  }, [step, submittedReq?.id, statusData?.status, checkRequestStatus]);

  const update = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const handleFileChange = (key, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      pushToast?.('File size must be under 3 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      update(key, {
        name: file.name,
        mimeType: file.type || '',
        size: file.size,
        dataUrl: typeof reader.result === 'string' ? reader.result : '',
      });
    };
    reader.readAsDataURL(file);
  };

  const validateStep1 = () => {
    const errs = {};
    if (!form.firstName.trim()) errs.firstName = 'First name is required';
    if (!form.lastName.trim()) errs.lastName = 'Last name is required';
    if (!/^\+?[\d\s-]{8,15}$/.test(form.phone.trim())) errs.phone = 'Enter a valid contact number';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email ID';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = () => {
    const errs = {};
    if (!form.clinicName.trim()) errs.clinicName = 'Clinic name is required';
    if (!form.clinicType.trim()) errs.clinicType = 'Clinic type is required';
    if (!/^\+?[\d\s-]{8,15}$/.test((form.clinicPhone || form.phone).trim())) {
      errs.clinicPhone = 'Enter a valid contact number';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((form.clinicEmail || form.email).trim())) {
      errs.clinicEmail = 'Enter a valid email address';
    }
    if (!form.city.trim()) errs.city = 'City is required';
    if (!form.clinicAddress.trim()) errs.clinicAddress = 'Clinic address is required';
    if (!form.establishmentCert) {
      errs.establishmentCert = 'Clinical Establishment Registration Certificate is required';
    }
    if (!form.achievementCert) {
      errs.achievementCert = 'Government Approved Doctor Achievement Certificate is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    if (step === 1) {
      if (!validateStep1()) return;
      // Pre-fill clinic phone/email if blank
      setForm((prev) => ({
        ...prev,
        clinicPhone: prev.clinicPhone || prev.phone,
        clinicEmail: prev.clinicEmail || prev.email,
      }));
    }
    if (step === 2 && !validateStep2()) return;
    setStep((s) => Math.min(3, s + 1));
  };

  const handleSubmit = async () => {
    if (selectedPlanId !== 'PLAN-TRIAL' && onboardingPayment?.planId !== selectedPlanId) {
      pushToast?.('Complete Razorpay payment to submit your request.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const doctorName = `${form.firstName.trim()} ${form.lastName.trim()}`.trim();
      const documents = [
        form.establishmentCert && {
          id: 'DOC-EST',
          name: 'Clinical Establishment Registration Certificate',
          fileName: form.establishmentCert.name,
          mimeType: form.establishmentCert.mimeType || '',
          dataUrl: form.establishmentCert.dataUrl || '',
        },
        form.achievementCert && {
          id: 'DOC-ACH',
          name: 'Doctor Achievement Certificate (Govt. Approved)',
          fileName: form.achievementCert.name,
          mimeType: form.achievementCert.mimeType || '',
          dataUrl: form.achievementCert.dataUrl || '',
        },
      ].filter(Boolean);

      const payload = {
        clinicName: form.clinicName.trim(),
        doctorName,
        email: form.email.trim().toLowerCase(),
        contact: (form.clinicPhone || form.phone).trim(),
        city: form.city.trim(),
        address: form.clinicAddress.trim(),
        clinicType: form.clinicType,
        specialization: form.specialization || 'General Dentistry',
        regNumber: form.regNumber.trim() || 'PENDING',
        gst: form.gst.trim(),
        requestedPlanId: selectedPlanId,
        notes: [
          form.gender ? `Gender: ${form.gender}` : '',
          form.qualification ? `Qualification: ${form.qualification.trim()}` : '',
          form.clinicEmail && form.clinicEmail.trim().toLowerCase() !== form.email.trim().toLowerCase()
            ? `Clinic Email: ${form.clinicEmail.trim()}`
            : '',
        ]
          .filter(Boolean)
          .join(' | '),
        documents,
        paymentInfo:
          onboardingPayment && onboardingPayment.planId === selectedPlanId
            ? {
                method: onboardingPayment.method,
                referenceId: onboardingPayment.referenceId,
                invoiceNo: onboardingPayment.invoiceNo,
                amount: onboardingPayment.amount,
                planName: onboardingPayment.planName,
                status: onboardingPayment.status,
              }
            : undefined,
      };

      const res = await fetch(`${apiBase}/public/clinic-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error?.message || 'Could not submit registration request.');
      }

      const created = {
        ...json.data,
        status: json.data?.status || 'Pending',
        email: payload.email,
        doctorName,
        clinicName: payload.clinicName,
        requestedPlanId: selectedPlanId,
        requestedPlanName:
          selectedPlanId === 'PLAN-TRIAL' ? `${trialCard.name} (${trialDays} Days)` : activePaid.name,
        requestedPlanPrice: selectedPlanId === 'PLAN-TRIAL' ? 0 : activePaid.price,
        paymentInfo: payload.paymentInfo || null,
      };
      setSubmittedReq(created);
      setStatusData(created);
      savePendingRequest(created);
      setStep(4);
      pushToast?.(`Registration request ${created.id} submitted! Waiting for approval.`, 'success');
    } catch (err) {
      pushToast?.(err?.message || 'Failed to submit clinic request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const dbTrial = livePlans.find((p) => p.id === 'PLAN-TRIAL' || p.price === 0);
  const dbMonthly = livePlans.find((p) => p.id === 'PLAN-MONTHLY');
  const dbYearly = livePlans.find((p) => p.id === 'PLAN-YEARLY');

  const realCoreFeatures = [
    'Patient Registry & Dental Charting',
    'Appointments & Dynamic Time Slots',
    'Follow-Up Plans & Medical Records',
    'Digital Prescriptions & Stylus Rx Pad',
    'Lab Orders & Auto-Billing Sync',
    'Inventory Management & GST Invoices',
  ];

  const trialCard = {
    id: 'PLAN-TRIAL',
    name: dbTrial?.name || 'Free Trial',
    price: 0,
    cycleLabel: `${trialDays} Days`,
    desc:
      dbTrial?.description ||
      `Try all core clinic features free for ${trialDays} days after Super Admin approval.`,
    features: dbTrial?.features?.length ? dbTrial.features : realCoreFeatures.slice(0, 5),
  };

  const activePaid =
    billingCycle === 'annual'
      ? {
          id: 'PLAN-YEARLY',
          name: dbYearly?.name || 'Annual Plan',
          price: Number(dbYearly?.price ?? 24999),
          unit: '/year',
          cycleLabel: '12 Months',
          desc:
            dbYearly?.description ||
            'Full clinic access billed annually with multi-branch support.',
          features: dbYearly?.features?.length
            ? dbYearly.features
            : [...realCoreFeatures, 'Multi-Branch Site Swap & Role Permissions'],
        }
      : {
          id: 'PLAN-MONTHLY',
          name: dbMonthly?.name || 'Monthly Plan',
          price: Number(dbMonthly?.price ?? 2999),
          unit: '/month',
          cycleLabel: '1 Month',
          desc:
            dbMonthly?.description ||
            'Full clinic access billed monthly. Upgrade to Annual anytime.',
          features: dbMonthly?.features?.length ? dbMonthly.features : realCoreFeatures,
        };

  const isTrialSelected = selectedPlanId === 'PLAN-TRIAL';
  const isPaidSelected = selectedPlanId === activePaid.id;
  const isPaidVerified = onboardingPayment?.planId === activePaid.id;

  const liveStatus = statusData?.status || submittedReq?.status || 'Pending';
  const isApproved = liveStatus === 'Approved';
  const isRejected = liveStatus === 'Rejected';

  return (
    <div className="min-h-screen w-full bg-[#F4F8FD] px-4 py-8 sm:px-6 lg:py-10">
      <div className="mx-auto w-full max-w-5xl">
        {/* Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={zhanxOfficialLogo}
              alt="ZhanX DentalCare"
              className="h-11 w-auto object-contain"
            />
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#063B7E] hover:bg-blue-50 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
          </Link>
        </div>

        {/* Stepper */}
        <div className="mb-5 rounded-[18px] border border-[#E2EAF4] bg-[#F8FBFF] px-4 py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-2 overflow-x-auto">
            {STEPS.map((s, idx) => {
              const done = step > s.num || (s.num === 4 && isApproved);
              const active = step === s.num;
              return (
                <div key={s.num} className="flex flex-1 items-center gap-2 min-w-fit">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                      done
                        ? 'bg-[#24A47F] text-white'
                        : active
                        ? 'bg-[#063B7E] text-white ring-4 ring-[#EAF6FC]'
                        : 'bg-[#EEF2F7] text-[#8492A6]'
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" /> : s.num}
                  </div>
                  <span
                    className={`hidden text-xs font-medium sm:inline ${
                      active ? 'text-[#0B1930]' : done ? 'text-[#24A47F]' : 'text-[#8492A6]'
                    }`}
                  >
                    {s.label}
                  </span>
                  {idx < STEPS.length - 1 && (
                    <div
                      className={`hidden h-[2px] flex-1 rounded-full sm:block ${
                        done ? 'bg-[#24A47F]' : 'bg-[#E7ECF2]'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Card */}
        <div className="rounded-[24px] border border-slate-200/90 bg-white p-6 sm:p-7 shadow-[0_18px_45px_-16px_rgba(6,59,126,0.18)]">
          {/* STEP 1 — PERSONAL INFO (NO PASSWORD) */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B1930]">Step 1 — Personal Information</h2>
                <p className="text-xs text-[#8492A6]">
                  Enter your personal and professional details. You will create your password after approval.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="First Name"
                  required
                  value={form.firstName}
                  onChange={(e) => update('firstName', e.target.value)}
                  error={errors.firstName}
                  placeholder="e.g., Arjun"
                />
                <Input
                  label="Last Name"
                  required
                  value={form.lastName}
                  onChange={(e) => update('lastName', e.target.value)}
                  error={errors.lastName}
                  placeholder="e.g., Nair"
                />
                <Input
                  label="Contact Number"
                  required
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  error={errors.phone}
                  placeholder="+91 98450 00000"
                />
                <Input
                  label="Email ID"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  error={errors.email}
                  placeholder="you@clinic.com"
                />
                <Select
                  label="Gender"
                  required
                  value={form.gender}
                  onChange={(e) => update('gender', e.target.value)}
                  options={['Male', 'Female', 'Other']}
                />
                <Input
                  label="Qualification"
                  value={form.qualification}
                  onChange={(e) => update('qualification', e.target.value)}
                  placeholder="e.g., BDS, MDS"
                />
                <Input
                  label="Specialization"
                  value={form.specialization}
                  onChange={(e) => update('specialization', e.target.value)}
                  placeholder="e.g., General Dentistry"
                />
                <Input
                  label="DCI / Registration Number"
                  value={form.regNumber}
                  onChange={(e) => update('regNumber', e.target.value)}
                  placeholder="e.g., TN-12345"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE6F3] bg-[#F8FBFF] px-4 py-3 text-xs text-[#475569]">
                <span>Already submitted a clinic request?</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={trackInput}
                    onChange={(e) => {
                      setTrackInput(e.target.value);
                      setTrackError('');
                    }}
                    placeholder="REQ-2001"
                    className="h-8 w-28 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold uppercase text-[#0B1930] focus:border-[#063B7E] focus:outline-none"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={checkingStatus}
                    onClick={() => {
                      if (!trackInput.trim()) return;
                      setStep(4);
                      checkRequestStatus(trackInput.trim());
                    }}
                  >
                    Check Status
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 — CLINIC DETAILS (NO BRANCHES) */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B1930]">Step 2 — Clinic Details</h2>
                <p className="text-xs text-[#8492A6]">
                  Enter your clinic details and upload the required verification certificates.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Clinic Name"
                  required
                  value={form.clinicName}
                  onChange={(e) => update('clinicName', e.target.value)}
                  error={errors.clinicName}
                  placeholder="e.g., SmileCraft Dental Care"
                />
                <Select
                  label="Clinic Type"
                  required
                  value={form.clinicType}
                  onChange={(e) => update('clinicType', e.target.value)}
                  error={errors.clinicType}
                  options={[
                    'General Dental Clinic',
                    'Multi-Specialty Dental Hospital',
                    'Orthodontic & Cosmetic Clinic',
                    'Pediatric Dental Clinic',
                    'Implant & Surgical Center',
                  ]}
                />
                <Input
                  label="Contact Number"
                  required
                  value={form.clinicPhone}
                  onChange={(e) => update('clinicPhone', e.target.value)}
                  error={errors.clinicPhone}
                  placeholder="+91 98450 00000"
                />
                <Input
                  label="Email Address"
                  type="email"
                  required
                  value={form.clinicEmail}
                  onChange={(e) => update('clinicEmail', e.target.value)}
                  error={errors.clinicEmail}
                  placeholder="contact@clinic.com"
                />
                <Input
                  label="City"
                  required
                  value={form.city}
                  onChange={(e) => update('city', e.target.value)}
                  error={errors.city}
                  placeholder="e.g., Chennai"
                />
                <Input
                  label="GST Number (Optional)"
                  value={form.gst}
                  onChange={(e) => update('gst', e.target.value)}
                  placeholder="e.g., 33ABCDE1234F1Z5"
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Clinic Address"
                    required
                    value={form.clinicAddress}
                    onChange={(e) => update('clinicAddress', e.target.value)}
                    error={errors.clinicAddress}
                    placeholder="Street, Area, State, PIN Code"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
                    Clinical Establishment Registration Certificate <span className="text-red-500">*</span>
                  </label>
                  <div
                    className={`flex flex-col items-center justify-center rounded-[12px] border-2 border-dashed p-4 text-center transition-colors ${
                      errors.establishmentCert
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-[#CBD5E1] bg-[#F7F9FC] hover:border-[#65B9E8]'
                    }`}
                  >
                    {form.establishmentCert ? (
                      <div className="flex w-full items-center justify-between gap-2 rounded-lg bg-white p-2.5 text-left shadow-sm">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <FileText className="h-4 w-4 shrink-0 text-[#24A47F]" />
                          <span className="truncate text-xs font-medium text-[#172B4D]">
                            {form.establishmentCert.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => update('establishmentCert', null)}
                          className="text-[#8492A6] hover:text-red-500"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex w-full cursor-pointer flex-col items-center">
                        <Upload className="mb-2 h-6 w-6 text-[#65B9E8]" />
                        <span className="text-xs font-semibold text-[#142B4A]">Click to upload certificate</span>
                        <span className="mt-0.5 text-[11px] text-[#8492A6]">PDF, JPG, or PNG (Max 3MB)</span>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => handleFileChange('establishmentCert', e)}
                        />
                      </label>
                    )}
                  </div>
                  {errors.establishmentCert && (
                    <p className="mt-1 text-xs text-red-500">{errors.establishmentCert}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
                    Doctor Achievement Certificate (Govt. Approved) <span className="text-red-500">*</span>
                  </label>
                  <div
                    className={`flex flex-col items-center justify-center rounded-[12px] border-2 border-dashed p-4 text-center transition-colors ${
                      errors.achievementCert
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-[#CBD5E1] bg-[#F7F9FC] hover:border-[#65B9E8]'
                    }`}
                  >
                    {form.achievementCert ? (
                      <div className="flex w-full items-center justify-between gap-2 rounded-lg bg-white p-2.5 text-left shadow-sm">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <FileText className="h-4 w-4 shrink-0 text-[#24A47F]" />
                          <span className="truncate text-xs font-medium text-[#172B4D]">
                            {form.achievementCert.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => update('achievementCert', null)}
                          className="text-[#8492A6] hover:text-red-500"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex w-full cursor-pointer flex-col items-center">
                        <Upload className="mb-2 h-6 w-6 text-[#65B9E8]" />
                        <span className="text-xs font-semibold text-[#142B4A]">Click to upload certificate</span>
                        <span className="mt-0.5 text-[11px] text-[#8492A6]">PDF, JPG, or PNG (Max 3MB)</span>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => handleFileChange('achievementCert', e)}
                        />
                      </label>
                    )}
                  </div>
                  {errors.achievementCert && (
                    <p className="mt-1 text-xs text-red-500">{errors.achievementCert}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 — SUBSCRIPTION (2 CLEAN LIVE DB-SYNCED CARDS) */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B1930]">Step 3 — Subscription</h2>
                <p className="text-xs text-[#8492A6]">
                  Start with a {trialDays}-day Free Trial or choose Monthly / Annual billing.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {/* Card 1: Free Trial (Live trialDays from Super Admin) */}
                <div
                  onClick={() => {
                    setSelectedPlanId('PLAN-TRIAL');
                    setOnboardingPayment(null);
                  }}
                  className={`flex flex-col justify-between rounded-2xl border-2 p-6 text-white transition cursor-pointer ${
                    isTrialSelected ? 'border-[#38BDF8] bg-[#0B1930]' : 'border-[#0B1930] bg-[#0B1930]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-extrabold text-white">{trialCard.name}</h3>
                      <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10.5px] font-bold text-sky-200">
                        {trialDays} Days Free
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{trialCard.cycleLabel}</p>
                    <p className="mt-4 text-3xl font-extrabold text-white">
                      ₹0
                      <span className="text-xs font-medium text-slate-300"> / {trialDays} days</span>
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{trialCard.desc}</p>
                    <ul className="mt-5 space-y-2.5 text-xs">
                      {trialCard.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
                          <span className="text-slate-100">{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlanId('PLAN-TRIAL');
                      setOnboardingPayment(null);
                    }}
                    className="mt-6 w-full rounded-xl bg-[#7DD3FC] px-4 py-2.5 text-xs font-bold text-[#0B1930] hover:bg-[#38BDF8] transition cursor-pointer"
                  >
                    {isTrialSelected ? '✓ Free Trial Selected' : 'Start Free Trial'}
                  </button>
                </div>

                {/* Card 2: Paid Plan (Inside Monthly / Annual Switch) */}
                <div
                  className={`flex flex-col justify-between rounded-2xl border-2 bg-white p-6 text-[#0B1930] transition ${
                    isPaidSelected ? 'border-[#063B7E] bg-blue-50/20' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setBillingCycle('monthly');
                            setSelectedPlanId('PLAN-MONTHLY');
                          }}
                          className={`rounded-full px-4 py-1 text-xs font-bold transition cursor-pointer ${
                            billingCycle === 'monthly' ? 'bg-[#063B7E] text-white' : 'text-slate-600'
                          }`}
                        >
                          Monthly
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBillingCycle('annual');
                            setSelectedPlanId('PLAN-YEARLY');
                          }}
                          className={`rounded-full px-4 py-1 text-xs font-bold transition cursor-pointer ${
                            billingCycle === 'annual' ? 'bg-[#063B7E] text-white' : 'text-slate-600'
                          }`}
                        >
                          Annual
                        </button>
                      </div>
                      {isPaidVerified && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                          ✓ Paid
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 text-xl font-extrabold text-[#0B1930]">{activePaid.name}</h3>
                    <p className="text-xs text-slate-500">{activePaid.cycleLabel} billing cycle</p>
                    <p className="mt-4 text-3xl font-extrabold text-[#0B1930]">
                      ₹{activePaid.price.toLocaleString('en-IN')}
                      <span className="text-xs font-medium text-slate-500"> {activePaid.unit}</span>
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{activePaid.desc}</p>
                    <ul className="mt-5 space-y-2.5 text-xs">
                      {activePaid.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span className="text-slate-700">{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(payingPlanId)}
                    onClick={async () => {
                      setSelectedPlanId(activePaid.id);
                      setPayingPlanId(activePaid.id);
                      try {
                        const txn = await openRazorpayPlanCheckout({
                          planId: activePaid.id,
                          clinicName: form.clinicName || 'New Dental Clinic',
                          email: form.email || '',
                          contact: form.phone || '',
                          auth: false,
                        });
                        setOnboardingPayment({
                          method: 'Razorpay',
                          referenceId: txn?.razorpayPaymentId || txn?.id || 'Razorpay',
                          invoiceNo: txn?.invoiceNo || txn?.id || '',
                          amount: activePaid.price,
                          planId: activePaid.id,
                          planName: activePaid.name,
                          status: 'Paid',
                        });
                        pushToast?.(
                          `Payment verified for ${activePaid.name}! Click Submit Request to finish.`,
                          'success'
                        );
                      } catch (err) {
                        const msg = err?.message || 'Razorpay payment was not completed.';
                        if (!/cancelled by user/i.test(msg)) {
                          pushToast?.(msg, 'error');
                        } else {
                          pushToast?.('Payment cancelled. Complete payment to proceed.', 'info');
                        }
                      } finally {
                        setPayingPlanId(null);
                      }
                    }}
                    className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                      isPaidVerified
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#063B7E] text-white hover:bg-[#042D61]'
                    }`}
                  >
                    {payingPlanId === activePaid.id ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Opening Razorpay...
                      </>
                    ) : isPaidVerified ? (
                      `✓ Paid (${onboardingPayment.referenceId.slice(0, 12)})`
                    ) : (
                      <>
                        <CreditCard className="h-3.5 w-3.5" /> Continue with Razorpay
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 — LIVE APPROVAL STATUS CHECK */}
          {step === 4 && (
            <div className="space-y-5 py-4 text-center">
              {isApproved ? (
                <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
              ) : isRejected ? (
                <AlertCircle className="mx-auto h-14 w-14 text-rose-500" />
              ) : (
                <Clock className="mx-auto h-14 w-14 text-amber-500" />
              )}

              <div>
                <h2 className="text-2xl font-extrabold text-[#0B1930]">
                  {isApproved
                    ? 'Clinic Request Approved!'
                    : isRejected
                    ? 'Clinic Request Rejected'
                    : 'Waiting for Super Admin Approval'}
                </h2>
                <p className="mt-1.5 text-sm text-[#5B6B82]">
                  {isApproved
                    ? 'Your clinic has been approved. Moving to the Login page to create your password...'
                    : isRejected
                    ? statusData?.rejectionReason ||
                      'Your request was not approved. Please contact support for details.'
                    : 'We automatically check your approval status every 5 seconds. Once approved, you will be redirected to create your password and log in.'}
                </p>
              </div>

              {submittedReq?.id && (
                <div className="mx-auto max-w-md rounded-2xl border border-[#DCE6F3] bg-[#F8FBFF] p-5 text-left text-xs">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <span className="font-semibold text-slate-500">Request ID</span>
                    <Badge variant="info">{submittedReq.id}</Badge>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-200 py-3">
                    <span className="font-semibold text-slate-500">Status</span>
                    <Badge variant={isApproved ? 'success' : isRejected ? 'danger' : 'warning'} dot>
                      {liveStatus}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-200 py-3">
                    <span className="font-semibold text-slate-500">Clinic</span>
                    <span className="font-bold text-[#0B1930]">
                      {statusData?.clinicName || submittedReq.clinicName || '-'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-200 py-3">
                    <span className="font-semibold text-slate-500">Email</span>
                    <span className="font-semibold text-[#0B1930]">
                      {statusData?.email || submittedReq.email || '-'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-200 py-3">
                    <span className="font-semibold text-slate-500">Selected Plan</span>
                    <span className="flex items-center gap-1.5 font-bold text-[#0B1930]">
                      {statusData?.requestedPlanName ||
                        submittedReq.requestedPlanName ||
                        (submittedReq.requestedPlanId === 'PLAN-MONTHLY'
                          ? 'Monthly'
                          : submittedReq.requestedPlanId === 'PLAN-YEARLY'
                          ? 'Yearly'
                          : `Free Trial (${trialDays} Days)`)}
                      {Number(statusData?.requestedPlanPrice ?? submittedReq.requestedPlanPrice ?? 0) > 0 && (
                        <span className="text-slate-500 font-medium">
                          · ₹{Number(statusData?.requestedPlanPrice ?? submittedReq.requestedPlanPrice).toLocaleString('en-IN')}
                        </span>
                      )}
                      {(statusData?.paymentInfo || submittedReq.paymentInfo) && (
                        <Badge variant="success">Paid</Badge>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-3">
                    <span className="font-semibold text-slate-500">Submitted</span>
                    <span className="font-medium text-slate-700">
                      {formatDate(statusData?.submittedDate || todayISO())}
                    </span>
                  </div>
                </div>
              )}

              {trackError && (
                <p className="mx-auto max-w-md rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">
                  {trackError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {isApproved ? (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => goToLoginSetup(statusData || submittedReq)}
                  >
                    <KeyRound className="h-4 w-4" /> Create Password & Login
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    loading={checkingStatus}
                    onClick={() => checkRequestStatus(submittedReq?.id)}
                  >
                    <RefreshCw className="h-4 w-4" /> Check Status Now
                  </Button>
                )}

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    savePendingRequest(null);
                    setSubmittedReq(null);
                    setStatusData(null);
                    setStep(1);
                  }}
                >
                  New Registration
                </Button>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          {step < 4 && (
            <div className="mt-8 flex items-center justify-between border-t border-[#E7ECF2] pt-5">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                >
                  <ArrowLeft className="h-4 w-4" /> Previous
                </Button>
              ) : (
                <div />
              )}

              {step < 3 ? (
                <Button type="button" variant="primary" onClick={handleNext}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              ) : selectedPlanId !== 'PLAN-TRIAL' && onboardingPayment?.planId !== selectedPlanId ? (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2">
                  Complete Razorpay payment above to submit your request.
                </span>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  loading={submitting}
                  onClick={handleSubmit}
                >
                  Submit Request
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
