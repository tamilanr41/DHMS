import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Stethoscope,
  Check,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Building2,
  Upload,
  FileText,
  X,
  CreditCard,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { openRazorpayPlanCheckout } from '../../utils/razorpay';
import { Button, Input, Select, Badge } from '../../components/ui';
import { formatDate, todayISO } from '../../utils/formatters';
import { AuthSplitShell } from '../../components/auth/AuthSplitShell';
import signupRoleHero from '../../assets/signup-role-hero.jpg';
import zhanxOfficialLogo from '../../assets/zhanx-official-logo.png';

const ADD_BRANCH_DRAFT_KEY = 'dentaflow_add_branch_draft_v1';

function readAddBranchDraft(state) {
  if (state?.addBranchMode || state?.doctorContext || state?.step === 2) {
    return state;
  }
  try {
    const raw = localStorage.getItem(ADD_BRANCH_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearAddBranchDraft() {
  try {
    localStorage.removeItem(ADD_BRANCH_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function SignUpPage() {
  const { currentClinic, submitRegistration, pushToast } = useApp();
  const location = useLocation();

  const state = location.state || {};
  const params = new URLSearchParams(location.search);
  const isFromLoginRoleFlow =
    params.get('flow') === 'role' || state?.flow === 'role';

  const initialDraft = isFromLoginRoleFlow ? null : readAddBranchDraft(state);
  const isAddBranchMode = Boolean(initialDraft?.addBranchMode);
  const initialCtx = initialDraft?.doctorContext || {};

  const [step, setStep] = useState(() => (isAddBranchMode ? 2 : 1));
  const [billingCycle, setBillingCycle] = useState('annual'); // 'annual' | 'monthly'
  const [selectedPlanId, setSelectedPlanId] = useState('PLAN-TRIAL');
  const [onboardingPayment, setOnboardingPayment] = useState(null);
  const [payingPlanId, setPayingPlanId] = useState(null);
  const [errors, setErrors] = useState({});
  const [submittedReq, setSubmittedReq] = useState(null);

  const [form, setForm] = useState({
    // Step 1: Role Selection
    role: isAddBranchMode ? 'owner' : initialDraft?.role || 'owner', // 'owner' | 'doctor' | 'receptionist'

    // Step 2: Personal Info (pre-filled from old branch doctor profile when adding branch)
    firstName: initialCtx.firstName || '',
    lastName: initialCtx.lastName || '',
    clinicId: initialCtx.clinicId || currentClinic?.id || '',
    phone: initialCtx.phone || '',
    email: initialCtx.email || '',
    gender: initialCtx.gender || 'Female',
    password: '',
    confirmPassword: '',

    // Step 3 (Owner): Clinic Details
    clinicName: '',
    clinicType: 'General Dental Clinic',
    clinicPhone: initialCtx.phone || '',
    clinicAddress: '',
    clinicEmail: initialCtx.email || '',
    numberOfBranches: '1',
    establishmentCert: null,
    achievementCert: null,

    // Step 3 (Doctor / Receptionist): Role Details
    qualification: initialCtx.qualification || '',
    hospitalName: initialCtx.hospitalName || currentClinic?.name || '',
    doctorType: 'Consulting Doctor',
    assignedBranch: initialCtx.currentBranch || currentClinic?.branches?.[0]?.name || '',
    branchLocation: currentClinic?.branches?.[0]?.location || '',
    parentClinicId: initialCtx.clinicId || currentClinic?.id || '',
    joinedDate: todayISO(),
  });

  useEffect(() => {
    if (isFromLoginRoleFlow) {
      clearAddBranchDraft();
      setStep(1);
      return;
    }

    const draft = readAddBranchDraft(location.state);
    if (!draft) return;

    if (draft.addBranchMode) {
      setStep(2);
    }

    const ctx = draft.doctorContext;
    if (ctx) {
      setForm((prev) => ({
        ...prev,
        role: draft.role || prev.role || 'owner',
        firstName: ctx.firstName || prev.firstName,
        lastName: ctx.lastName || prev.lastName,
        clinicId: ctx.clinicId || prev.clinicId,
        phone: ctx.phone || prev.phone,
        email: ctx.email || prev.email,
        gender: ctx.gender || prev.gender,
        clinicPhone: ctx.phone || prev.clinicPhone,
        clinicEmail: ctx.email || prev.clinicEmail,
        qualification: ctx.qualification || prev.qualification,
        hospitalName: ctx.hospitalName || prev.hospitalName,
        assignedBranch: ctx.currentBranch || prev.assignedBranch,
        parentClinicId: ctx.clinicId || prev.parentClinicId,
      }));
    }
  }, [location.state]);

  const isOwner = form.role === 'owner';

  // Dynamic stepper based on selected role
  const STEPS = isOwner
    ? [
        { num: 1, label: 'Choose Role' },
        { num: 2, label: 'Personal Info' },
        { num: 3, label: 'Clinic Details' },
        { num: 4, label: 'Subscription' },
        { num: 5, label: 'Confirmation' },
      ]
    : [
        { num: 1, label: 'Choose Role' },
        { num: 2, label: 'Personal Info' },
        { num: 3, label: 'Role Details' },
        { num: 4, label: 'Permissions' },
        { num: 5, label: 'Confirmation' },
      ];

  const update = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const handleFileChange = (key, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      pushToast('File size must be under 3 MB.', 'error');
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

  const validateStep2 = () => {
    const errs = {};
    if (!form.firstName.trim()) errs.firstName = 'First name is required';
    if (!form.lastName.trim()) errs.lastName = 'Last name is required';
    if (!isOwner && !form.clinicId.trim()) errs.clinicId = 'Clinic ID is required';
    if (!/^\+?[\d\s-]{8,15}$/.test(form.phone.trim())) errs.phone = 'Enter a valid contact number';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email ID';
    if (form.password.length < 6) errs.password = 'Password must be at least 6 characters';
    if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep3 = () => {
    const errs = {};
    if (isOwner) {
      if (!form.clinicName.trim()) errs.clinicName = 'Clinic name is required';
      if (!form.clinicType.trim()) errs.clinicType = 'Clinic type is required';
      if (!/^\+?[\d\s-]{8,15}$/.test(form.clinicPhone.trim())) errs.clinicPhone = 'Enter a valid contact number';
      if (!form.clinicAddress.trim()) errs.clinicAddress = 'Clinic address is required';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.clinicEmail.trim())) errs.clinicEmail = 'Enter a valid email address';
      if (!form.numberOfBranches || Number(form.numberOfBranches) < 1) {
        errs.numberOfBranches = 'Enter a valid number of branches';
      }
      if (!form.establishmentCert) {
        errs.establishmentCert = 'Clinical Establishment Registration Certificate is required';
      }
      if (!form.achievementCert) {
        errs.achievementCert = 'Government Approved Doctor Achievement Certificate is required';
      }
    } else {
      if (!form.qualification.trim()) {
        errs.qualification =
          form.role === 'doctor'
            ? 'Qualification is required (e.g., BDS, MDS)'
            : 'Qualification is required (e.g., B.Sc, BBA, Diploma)';
      }
      if (!form.hospitalName.trim()) errs.hospitalName = 'Hospital / Clinic name is required';
      if (form.role === 'doctor' && form.doctorType === 'Branch Doctor' && !form.assignedBranch.trim()) {
        errs.assignedBranch = 'Assigned branch is required';
      }
      if (!form.joinedDate) errs.joinedDate = 'Joined date is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    if (step === 2 && !validateStep2()) return;
    if (step === 3 && !validateStep3()) return;
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = () => {
    const req = submitRegistration({
      ...form,
      parentClinicId: initialCtx.clinicId || form.parentClinicId,
      isAdditionalBranchRequest: Boolean(initialDraft?.addBranchMode),
    });
    clearAddBranchDraft();
    setSubmittedReq(req);
    setStep(5);
    pushToast(`Registration request ${req.id} submitted!`, 'success');
  };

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
            onClick={clearAddBranchDraft}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-semibold text-[#063B7E] hover:bg-blue-50 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
          </Link>
        </div>

        {/* Stepper */}
        <div className="mb-5 rounded-[18px] border border-[#E2EAF4] bg-[#F8FBFF] px-4 py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-2 overflow-x-auto">
            {STEPS.map((s, idx) => {
              const done = step > s.num;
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

        {/* Step Content */}
        <div className="rounded-[24px] border border-slate-200/90 bg-white p-6 sm:p-7 shadow-[0_18px_45px_-16px_rgba(6,59,126,0.18)]">
          {/* STEP 1 — CHOOSE ROLE */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#0B1930]">Step 1 — Choose Your Role</h2>
                <p className="text-xs text-[#8492A6]">
                  Select whether you are registering a new dental clinic or joining as clinic staff.
                </p>
              </div>

              <button
                type="button"
                onClick={() => update('role', 'owner')}
                className={`relative flex w-full flex-col items-start rounded-[16px] border-2 p-6 text-left btn-transition ${
                  form.role === 'owner'
                    ? 'border-[#65B9E8] bg-[#EAF6FC]/70 shadow-sm'
                    : 'border-[#E7ECF2] bg-white hover:border-[#BFDDF0] hover:bg-[#F7F9FC]'
                }`}
              >
                <span
                  className={`absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full border ${
                    form.role === 'owner' ? 'border-[#142B4A] bg-[#142B4A] text-white' : 'border-[#CBD5E1] bg-white'
                  }`}
                >
                  {form.role === 'owner' && <Check className="h-3.5 w-3.5" />}
                </span>
                <div
                  className={`mb-4 flex h-12 w-12 items-center justify-center rounded-[13px] ${
                    form.role === 'owner' ? 'bg-[#142B4A] text-[#65B9E8]' : 'bg-[#F1F5F9] text-[#5B6B82]'
                  }`}
                >
                  <Building2 className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-[#0B1930]">Dental Clinic Owner</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5B6B82]">
                  Register your dental clinic, add branches, upload registration & doctor achievement certificates, and manage staff accounts.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (form.role === 'owner') update('role', 'doctor');
                }}
                className={`relative flex w-full flex-col items-start rounded-[16px] border-2 p-6 text-left btn-transition ${
                  !isOwner
                    ? 'border-[#65B9E8] bg-[#EAF6FC]/70 shadow-sm'
                    : 'border-[#E7ECF2] bg-white hover:border-[#BFDDF0] hover:bg-[#F7F9FC]'
                }`}
              >
                <span
                  className={`absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full border ${
                    !isOwner ? 'border-[#142B4A] bg-[#142B4A] text-white' : 'border-[#CBD5E1] bg-white'
                  }`}
                >
                  {!isOwner && <Check className="h-3.5 w-3.5" />}
                </span>
                <div
                  className={`mb-4 flex h-12 w-12 items-center justify-center rounded-[13px] ${
                    !isOwner ? 'bg-[#142B4A] text-[#65B9E8]' : 'bg-[#F1F5F9] text-[#5B6B82]'
                  }`}
                >
                  <Stethoscope className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-[#0B1930]">Doctor / Receptionist</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5B6B82]">
                  Register as clinic staff. You can select either Doctor or Receptionist from the dropdown in the Role Details step.
                </p>
              </button>
            </div>
          )}

          {/* STEP 2 — PERSONAL INFO */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B1930]">Step 2 — Personal Information</h2>
                <p className="text-xs text-[#8492A6]">
                  Provide your personal contact details to set up your account.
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
                {!isOwner && (
                  <Input
                    label="Clinic ID"
                    required
                    value={form.clinicId}
                    onChange={(e) => update('clinicId', e.target.value)}
                    error={errors.clinicId}
                    helper="Default clinic: CLN-001"
                  />
                )}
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
                  label="Password"
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  error={errors.password}
                  placeholder="Min 6 characters"
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={(e) => update('confirmPassword', e.target.value)}
                  error={errors.confirmPassword}
                  placeholder="Re-enter password"
                />
              </div>
            </div>
          )}

          {/* STEP 3 — CLINIC DETAILS */}
          {step === 3 && isOwner && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B1930]">Step 3 — Clinic Details</h2>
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
                  placeholder="e.g., Idudah Dental Care"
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
                <div className="sm:col-span-2">
                  <Input
                    label="Clinic Address"
                    required
                    value={form.clinicAddress}
                    onChange={(e) => update('clinicAddress', e.target.value)}
                    error={errors.clinicAddress}
                    placeholder="Street, Area, City, State, PIN Code"
                  />
                </div>
                <Input
                  label="Number of Branches"
                  type="number"
                  min="1"
                  required
                  value={form.numberOfBranches}
                  onChange={(e) => update('numberOfBranches', e.target.value)}
                  error={errors.numberOfBranches}
                  placeholder="e.g., 1"
                />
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
                        <span className="mt-0.5 text-[11px] text-[#8492A6]">PDF, JPG, or PNG (Max 5MB)</span>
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
                        <span className="mt-0.5 text-[11px] text-[#8492A6]">PDF, JPG, or PNG (Max 5MB)</span>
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

          {/* STEP 3 — ROLE DETAILS */}
          {step === 3 && !isOwner && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B1930]">Step 3 — Role & Staff Details</h2>
                <p className="text-xs text-[#8492A6]">
                  Choose your role from the dropdown and complete your assignment details.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Select Role"
                  required
                  value={form.role === 'doctor' ? 'Doctor' : 'Receptionist'}
                  onChange={(e) =>
                    update('role', e.target.value === 'Doctor' ? 'doctor' : 'receptionist')
                  }
                  options={['Doctor', 'Receptionist']}
                />

                <Input
                  label={form.role === 'doctor' ? 'Doctor ID' : 'Staff ID'}
                  value="Auto-generated after approval"
                  disabled
                  className="bg-[#F7F9FC] text-[#8492A6]"
                />

                <Input
                  label="Hospital / Clinic Name"
                  required
                  value={form.hospitalName}
                  onChange={(e) => update('hospitalName', e.target.value)}
                  error={errors.hospitalName}
                />

                <Input
                  label="Qualification"
                  required
                  value={form.qualification}
                  onChange={(e) => update('qualification', e.target.value)}
                  error={errors.qualification}
                  placeholder={
                    form.role === 'doctor'
                      ? 'e.g., BDS, MDS (Endodontics)'
                      : 'e.g., B.Sc, BBA, Diploma'
                  }
                />

                {form.role === 'doctor' && (
                  <Select
                    label="Doctor Type"
                    required
                    value={form.doctorType}
                    onChange={(e) => update('doctorType', e.target.value)}
                    options={['Consulting Doctor', 'Branch Doctor']}
                  />
                )}

                {form.role === 'doctor' && form.doctorType === 'Consulting Doctor' && (
                  <div className="sm:col-span-2 rounded-[12px] border border-[#CAE6F6] bg-[#EAF6FC]/60 p-3.5 text-xs text-[#145880]">
                    <span className="flex items-center gap-1.5 font-semibold text-[#142B4A]">
                      <Building2 className="h-4 w-4" /> Consulting Doctor Access
                    </span>
                    <p className="mt-1">
                      Upon approval, you can be assigned to authorized clinic locations (
                      {currentClinic.branches.map((b) => b.name).join(', ')}).
                    </p>
                  </div>
                )}

                {((form.role === 'doctor' && form.doctorType === 'Branch Doctor') ||
                  form.role === 'receptionist') && (
                  <Select
                    label="Assigned Branch"
                    required={form.role === 'doctor' && form.doctorType === 'Branch Doctor'}
                    value={form.assignedBranch}
                    onChange={(e) => {
                      const b = currentClinic.branches.find((br) => br.name === e.target.value);
                      update('assignedBranch', e.target.value);
                      if (b) update('branchLocation', b.location);
                    }}
                    options={currentClinic.branches.map((b) => b.name)}
                    error={errors.assignedBranch}
                  />
                )}

                {form.role === 'doctor' && form.doctorType === 'Branch Doctor' && (
                  <>
                    <Input
                      label="Branch Location"
                      value={form.branchLocation}
                      onChange={(e) => update('branchLocation', e.target.value)}
                    />
                    <Input
                      label="Parent Clinic ID"
                      value={form.parentClinicId}
                      onChange={(e) => update('parentClinicId', e.target.value)}
                    />
                  </>
                )}

                <Input
                  label="Joined Date"
                  type="date"
                  required
                  value={form.joinedDate}
                  onChange={(e) => update('joinedDate', e.target.value)}
                  error={errors.joinedDate}
                />
              </div>
            </div>
          )}

          {/* STEP 4 — SUBSCRIPTION (for Owners) / PERMISSIONS (for Staff) */}
          {step === 4 && isOwner && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#0B1930]">Step 4 — Subscription</h2>
                  <p className="text-xs text-[#8492A6]">
                    Start with Free Trial or choose a plan. Clicking any plan selects it for activation.
                  </p>
                </div>
                <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('annual')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      billingCycle === 'annual' ? 'bg-[#0B1930] text-white' : 'text-slate-600'
                    }`}
                  >
                    Annual
                    <span className="rounded-full bg-[#38BDF8]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#7DD3FC]">
                      Save 20%
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      billingCycle === 'monthly' ? 'bg-[#0B1930] text-white' : 'text-slate-600'
                    }`}
                  >
                    Monthly
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {[
                  {
                    id: 'PLAN-TRIAL',
                    name: 'Free Trial',
                    badge: 'Priority #1',
                    cycleLabel: '1 Month (30 Days)',
                    price: 0,
                    unit: billingCycle === 'annual' ? '/year' : '/month',
                    desc: 'Full-featured 30-day onboarding trial for newly approved dental clinics.',
                    dark: true,
                    cta: 'Start Free Trial',
                    features: [
                      'Up to 3 Doctors & 10 Staff Members',
                      'Appointment & Chair Scheduling',
                      'Digital Patient Onboarding',
                      'Basic Billing & GST Invoices',
                      'Email Support',
                    ],
                  },
                  {
                    id: 'PLAN-MONTHLY',
                    name: 'Monthly',
                    badge: 'Popular',
                    cycleLabel: '1 Month',
                    price: billingCycle === 'annual' ? 2399 : 2999,
                    unit: billingCycle === 'annual' ? '/month (billed yearly)' : '/month',
                    desc: 'Flexible monthly plan for growing single-branch dental practices.',
                    dark: false,
                    cta: 'Select Monthly Plan',
                    features: [
                      'Up to 10 Doctors & 25 Staff Members',
                      'Unlimited Appointments & Reminders',
                      'Treatment Plans & Dental Charting',
                      'GST Billing & Payment Tracking',
                      'Standard Support (24h SLA)',
                    ],
                  },
                  {
                    id: 'PLAN-YEARLY',
                    name: 'Yearly',
                    badge: 'Save 20%',
                    cycleLabel: '12 Months',
                    price: billingCycle === 'annual' ? 19999 : 24999,
                    unit: '/year',
                    desc: 'Enterprise annual plan for dental hospitals and multi-city clinic chains.',
                    dark: false,
                    cta: 'Select Yearly Plan',
                    features: [
                      'Unlimited Doctors & Staff Members',
                      'Discounted Sub-Branches (50% Off)',
                      'Custom Role Permissions & Audit Logs',
                      'Lab Orders & Automated Billing',
                      'Dedicated Support & 4h SLA',
                    ],
                  },
                ].map((plan) => {
                  const isSelected = selectedPlanId === plan.id;
                  return (
                    <div
                      key={plan.id}
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`flex flex-col justify-between rounded-2xl border-2 p-5 transition cursor-pointer ${
                        plan.dark
                          ? isSelected
                            ? 'border-[#38BDF8] bg-[#0B1930] text-white'
                            : 'border-[#0B1930] bg-[#0B1930] text-white'
                          : isSelected
                          ? 'border-[#063B7E] bg-blue-50/40 text-[#0B1930]'
                          : 'border-slate-200 bg-white text-[#0B1930] hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className={`text-base font-extrabold ${plan.dark ? 'text-white' : 'text-[#0B1930]'}`}>{plan.name}</h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              plan.dark
                                ? 'bg-white/15 text-sky-200'
                                : 'bg-blue-50 text-[#0284C7] border border-blue-200'
                            }`}
                          >
                            {plan.badge}
                          </span>
                        </div>
                        <p className={`mt-0.5 text-[11px] ${plan.dark ? 'text-slate-300' : 'text-slate-500'}`}>
                          {plan.cycleLabel}
                        </p>
                        <p className="mt-3 text-2xl font-extrabold">
                          ₹{plan.price.toLocaleString('en-IN')}
                          <span className={`text-xs font-medium ${plan.dark ? 'text-slate-300' : 'text-slate-500'}`}>
                            {plan.unit}
                          </span>
                        </p>
                        <p className={`mt-2 text-[11.5px] leading-relaxed ${plan.dark ? 'text-slate-300' : 'text-slate-600'}`}>
                          {plan.desc}
                        </p>
                        <ul className="mt-4 space-y-2 text-[11.5px]">
                          {plan.features.map((f) => (
                            <li key={f} className="flex items-start gap-2">
                              <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${plan.dark ? 'text-sky-300' : 'text-emerald-600'}`} />
                              <span className={plan.dark ? 'text-slate-200' : 'text-slate-600'}>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(payingPlanId)}
                        onClick={async (e) => {
                          e.stopPropagation();
                          setSelectedPlanId(plan.id);
                          update('requestedPlanId', plan.id);
                          if (plan.id === 'PLAN-TRIAL') {
                            setOnboardingPayment(null);
                            return;
                          }
                          setPayingPlanId(plan.id);
                          try {
                            const txn = await openRazorpayPlanCheckout({
                              planId: plan.id,
                              clinicName: form.clinicName || 'New Dental Clinic',
                              email: form.email || '',
                              contact: form.phone || '',
                              auth: false,
                            });
                            setOnboardingPayment({
                              method: 'Razorpay',
                              referenceId: txn?.razorpayPaymentId || txn?.id || 'Razorpay',
                              invoiceNo: txn?.invoiceNo || txn?.id || '',
                              amount: plan.price,
                              planId: plan.id,
                              planName: plan.name,
                              status: 'Paid',
                            });
                            pushToast?.(`Payment verified for ${plan.name}! Click Submit Request to finish.`, 'success');
                          } catch (err) {
                            const msg = err?.message || 'Razorpay payment was not completed.';
                            if (!/cancelled by user/i.test(msg)) {
                              pushToast?.(msg, 'error');
                            } else {
                              pushToast?.('Payment cancelled. Complete payment to proceed with paid plan.', 'info');
                            }
                          } finally {
                            setPayingPlanId(null);
                          }
                        }}
                        className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                          plan.dark
                            ? 'bg-[#7DD3FC] text-[#0B1930] hover:bg-[#38BDF8]'
                            : isSelected && onboardingPayment?.planId === plan.id
                            ? 'bg-emerald-600 text-white'
                            : isSelected
                            ? 'bg-[#063B7E] text-white'
                            : 'bg-[#0B1930] text-white hover:bg-[#142B4A]'
                        }`}
                      >
                        {payingPlanId === plan.id ? (
                          <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Opening Razorpay...</>
                        ) : plan.id === 'PLAN-TRIAL' ? (
                          isSelected ? '✓ Free Trial Selected' : 'Start Free Trial'
                        ) : onboardingPayment?.planId === plan.id ? (
                          `✓ Paid (${onboardingPayment.referenceId.slice(0, 12)})`
                        ) : (
                          <><CreditCard className="h-3.5 w-3.5" /> Continue with Razorpay</>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4 — PERMISSIONS & SUMMARY (for non-Owner Staff) */}
          {step === 4 && !isOwner && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B1930]">Step 4 — Permissions Information</h2>
                <p className="text-xs text-[#8492A6]">Review access rules before submitting your request.</p>
              </div>

              <div className="flex items-start gap-3 rounded-[14px] border border-[#CAE6F6] bg-[#EAF6FC] p-5">
                <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#142B4A]" />
                <div>
                  <h4 className="text-sm font-bold text-[#0B1930]">
                    {isOwner
                      ? 'Full Clinic Owner Access Upon Verification'
                      : form.role === 'receptionist'
                      ? 'Receptionist Permissions Controlled by Admin'
                      : 'Default Doctor Permissions Applied on Approval'}
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#145880]">
                    {isOwner
                      ? 'Once your Clinical Establishment Certificate and Doctor Achievement Certificate are verified by administration, you will receive full administrative control over your clinic and branches.'
                      : form.role === 'receptionist'
                      ? 'Your clinic administrator will assign your access permissions after reviewing your registration.'
                      : 'After your clinic administrator approves your request, default clinical permissions will be applied automatically.'}
                  </p>
                </div>
              </div>

              <div className="rounded-[14px] border border-[#E7ECF2] bg-[#F7F9FC] p-4">
                <h5 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#8492A6]">
                  Registration Summary
                </h5>
                <dl className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#8492A6]">Applicant</dt>
                    <dd className="font-semibold text-[#172B4D]">
                      {form.role === 'doctor' ? 'Dr. ' : ''}
                      {form.firstName} {form.lastName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#8492A6]">Requested Role</dt>
                    <dd className="font-semibold text-[#172B4D] capitalize">
                      {isOwner
                        ? 'Dental Clinic Owner'
                        : `${form.role} ${form.role === 'doctor' ? `(${form.doctorType})` : ''}`}
                    </dd>
                  </div>
                  {isOwner ? (
                    <>
                      <div>
                        <dt className="text-xs text-[#8492A6]">Clinic Name & Type</dt>
                        <dd className="font-semibold text-[#172B4D]">
                          {form.clinicName} · {form.clinicType}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#8492A6]">Branches & Contact</dt>
                        <dd className="font-semibold text-[#172B4D]">
                          {form.numberOfBranches} branch(es) · {form.clinicPhone}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <dt className="text-xs text-[#8492A6]">Clinic / Branch</dt>
                        <dd className="font-semibold text-[#172B4D]">
                          {form.clinicId} · {form.assignedBranch}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#8492A6]">Qualification</dt>
                        <dd className="font-semibold text-[#172B4D]">{form.qualification}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </div>
            </div>
          )}

          {/* STEP 5 — CONFIRMATION */}
          {step === 5 && submittedReq && (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#24A47F]" />
              <h2 className="text-xl font-bold text-[#0B1930]">Registration Submitted</h2>
              <p className="text-sm text-[#5B6B82]">
                Request ID <Badge variant="info">{submittedReq.id}</Badge> submitted on{' '}
                {formatDate(todayISO())}.
              </p>
              <div className="pt-2">
                <Link to="/login" onClick={clearAddBranchDraft}>
                  <Button variant="primary">Go to Sign In</Button>
                </Link>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          {step < 5 && (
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

              {step < 4 ? (
                <Button type="button" variant="primary" onClick={handleNext}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              ) : isOwner && selectedPlanId !== 'PLAN-TRIAL' && onboardingPayment?.planId !== selectedPlanId ? (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2">
                  Complete Razorpay payment above to submit your request.
                </span>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => handleSubmit(onboardingPayment ? { paymentInfo: onboardingPayment } : undefined)}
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
