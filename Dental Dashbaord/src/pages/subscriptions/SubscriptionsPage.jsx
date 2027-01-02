import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  FileText,
  MessageCircle,
  Mail,
  CreditCard,
  Loader2,
  ArrowRight,
  Building2,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PageHeader,
  Button,
  Badge,
  Modal,
  Input,
} from '../../components/ui';
import { ShareModal } from '../../components/modals/ShareModal';
import { apiRequest } from '../../services/api';
import { openRazorpayPlanCheckout } from '../../utils/razorpay';
import { formatCurrency, formatDate, buildWhatsAppTemplate } from '../../utils/formatters';
import PHONEPE_QR from '../../assets/phonepe-qr.jpg';

const GST_RATE = 0.18;

const FALLBACK_DB_PLANS = [
  {
    id: 'PLAN-TRIAL',
    name: 'Free Trial',
    duration: 'Trial',
    billingCycle: 'Trial',
    price: 0,
    badge: 'Trial',
    popular: false,
    features: [
      'Patients, Appointments & Follow-Up Plans',
      'Digital Prescriptions & Stylus Pad',
      'Lab Orders & Auto-Calculated Billing',
      'Inventory Management & Period Reports',
    ],
  },
  {
    id: 'PLAN-MONTHLY',
    name: 'Monthly Plan',
    duration: 'Monthly',
    billingCycle: 'Monthly',
    price: 2999,
    badge: 'Flexible',
    popular: false,
    features: [
      'Patients, Appointments & Follow-Up Plans',
      'Digital Prescriptions & Stylus Pad',
      'Lab Orders & Auto-Calculated Billing',
      'Inventory Management & Period Reports',
    ],
  },
  {
    id: 'PLAN-HALF-YEARLY',
    name: 'Half-Yearly Plan',
    duration: '6 Months',
    billingCycle: 'Half-Yearly',
    price: 14999,
    badge: 'Most Popular',
    popular: true,
    features: [
      'Patients, Appointments & Follow-Up Plans',
      'Digital Prescriptions & Stylus Pad',
      'Lab Orders & Auto-Calculated Billing',
      'Multi-Branch Site Swap & Role Permissions',
    ],
  },
  {
    id: 'PLAN-YEARLY',
    name: 'Yearly Plan',
    duration: 'Yearly',
    billingCycle: 'Yearly',
    price: 24999,
    badge: 'Best Value',
    popular: false,
    features: [
      'Patients, Appointments & Follow-Up Plans',
      'Digital Prescriptions & Stylus Pad',
      'Lab Orders & Auto-Calculated Billing',
      'Multi-Branch Site Swap & Role Permissions',
    ],
  },
];

function normalizePlan(p) {
  const cycle = p.billingCycle || p.billing_cycle || p.duration || 'Monthly';
  const price = Number(p.price ?? p.amount ?? 0);
  const rawFeatures = Array.isArray(p.features)
    ? p.features
    : Array.isArray(p.data?.features)
    ? p.data.features
    : [];
  const fallback = FALLBACK_DB_PLANS.find((fp) => fp.id === p.id);
  return {
    id: p.id,
    name: p.name || fallback?.name || p.id,
    duration: p.duration || cycle,
    billingCycle: cycle,
    price,
    badge: p.badge || fallback?.badge || (price === 0 ? 'Trial' : cycle),
    popular: Boolean(p.popular ?? p.isPopular ?? p.id === 'PLAN-HALF-YEARLY'),
    features: rawFeatures.length
      ? rawFeatures
      : fallback?.features || ['Full ZhanX DentalCare SaaS access'],
  };
}

function addMonthsISO(months) {
  const d = new Date();
  d.setMonth(d.getMonth() + Number(months || 1));
  return d.toISOString().split('T')[0];
}

function getDurationMonths(plan) {
  const c = String(plan?.billingCycle || plan?.duration || '').toLowerCase();
  if (c.includes('year') && !c.includes('half')) return 12;
  if (c.includes('half') || c.includes('6')) return 6;
  if (c.includes('trial')) return 0;
  return 1;
}

function formatSlashDate(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return String(iso || '');
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd} / ${mm} / ${d.getFullYear()}`;
}

function printActivationInvoice({ receipt, clinicName, branches }) {
  const branchRows = (branches?.length ? branches : [{ name: clinicName || 'Main Clinic' }])
    .slice(0, 4)
    .map(
      (b) => `
      <div class="branch-row">
        <div class="branch-left">
          <div class="branch-dot">🏥</div>
          <span>${b.name}</span>
        </div>
        <span class="active-pill">● ACTIVE</span>
      </div>`
    )
    .join('');

  const featureRows = (receipt.features || FALLBACK_DB_PLANS[2].features)
    .map(
      (f) => `
      <div class="feat-row">
        <span class="feat-check">✓</span>
        <span>${f}</span>
      </div>`
    )
    .join('');

  const win = window.open('', '_blank', 'width=560,height=860');
  if (!win) return;
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${receipt.invoiceId} - ZhanX DentalCare</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
    body { margin: 0; padding: 32px 20px; background: #F8FAFC; color: #0B1930; }
    .card { max-width: 460px; margin: 0 auto; background: #fff; border-radius: 24px; padding: 36px 28px; box-shadow: 0 12px 32px rgba(15,23,42,0.08); border: 1px solid #E2E8F0; }
    .icon-circle { width: 76px; height: 76px; border-radius: 999px; background: #16A34A; color: #fff; font-size: 40px; font-weight: 800; display: flex; align-items: center; justify-content: center; margin: 0 auto 18px; }
    h1 { text-align: center; font-size: 22px; margin: 0; font-weight: 800; color: #0B1930; }
    .subtitle { text-align: center; font-size: 12.5px; color: #64748B; margin: 8px 0 22px; }
    .branch-row { display: flex; align-items: center; justify-content: space-between; border: 1px solid #E2E8F0; border-radius: 12px; padding: 10px 12px; margin-bottom: 8px; font-size: 13px; font-weight: 600; }
    .branch-left { display: flex; align-items: center; gap: 10px; }
    .branch-dot { width: 32px; height: 32px; border-radius: 8px; background: #ECFDF5; display: flex; align-items: center; justify-content: center; font-size: 16px; }
    .active-pill { background: #16A34A; color: #fff; border-radius: 999px; padding: 3px 10px; font-size: 10px; font-weight: 700; letter-spacing: 0.4px; }
    .summary { border: 1px solid #E2E8F0; border-radius: 16px; padding: 18px; margin-top: 20px; }
    .summary h2 { font-size: 16px; margin: 0 0 12px; font-weight: 800; }
    .sum-row { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid #F1F5F9; font-size: 13px; }
    .sum-row span:first-child { color: #64748B; }
    .sum-row span:last-child { font-weight: 600; color: #0F172A; }
    .sum-total { display: flex; justify-content: space-between; padding-top: 12px; font-size: 16px; font-weight: 800; }
    .sum-total span:last-child { color: #16A34A; }
    .feat-title { font-size: 13px; font-weight: 700; margin: 22px 0 10px; color: #0F172A; }
    .feat-row { display: flex; align-items: center; gap: 10px; background: #F8FAFC; border: 1px solid #F1F5F9; border-radius: 12px; padding: 10px 12px; margin-bottom: 7px; font-size: 12.5px; color: #334155; }
    .feat-check { width: 20px; height: 20px; border-radius: 999px; background: #DCFCE7; color: #16A34A; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; }
    .footer { text-align: center; font-size: 11px; color: #94A3B8; margin-top: 22px; }
    @media print { body { background: #fff; padding: 0; } .card { box-shadow: none; border: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-circle">✓</div>
    <h1>Subscription Activated Successfully !</h1>
    <p class="subtitle">Your payment has been received and your clinic subscription is now active.</p>
    ${branchRows}
    <div class="summary">
      <h2>Payment Summary</h2>
      <div class="sum-row"><span>Invoice ID</span><span>${receipt.invoiceId}</span></div>
      <div class="sum-row"><span>${receipt.planName}</span><span>₹${Number(receipt.baseAmount).toFixed(2)}</span></div>
      <div class="sum-row"><span>Date</span><span>${formatSlashDate(receipt.date)}</span></div>
      <div class="sum-row"><span>UPI / Payment Ref</span><span>${receipt.upiRef || 'UPI'}</span></div>
      <div class="sum-row"><span>GST Included (18%)</span><span>₹${Number(receipt.gstAmount).toFixed(2)}</span></div>
      <div class="sum-total"><span>Total</span><span>₹${Number(receipt.totalAmount).toFixed(2)}</span></div>
    </div>
    <div class="feat-title">Premium Features Unlocked</div>
    ${featureRows}
    <div class="footer">ZNS Solution · ZhanX DentalCare SaaS<br/>Valid Computer-Generated Tax Receipt</div>
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

function SubscriptionSuccessCard({ receipt, clinicName, branches, onDashboard, onDownload }) {
  const activeItems = (branches?.length ? branches : [{ id: 'MAIN', name: clinicName || 'Main Clinic' }]).slice(0, 3);
  const features = receipt.features || FALLBACK_DB_PLANS[2].features;

  return (
    <div className="mx-auto max-w-[460px] py-2">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-sm">
          <Check className="h-11 w-11 stroke-[3]" />
        </div>
        <h3 className="mt-5 text-[22px] font-extrabold tracking-tight text-[#0B1930]">
          Subscription Activated Successfully !
        </h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#64748B]">
          Your payment has been received and your clinic subscription is now active.
        </p>
      </div>

      {/* Active Clinic / Branches */}
      <div className="mt-5 space-y-2">
        {activeItems.map((b) => (
          <div
            key={b.id || b.name}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Building2 className="h-4.5 w-4.5" />
              </div>
              <span className="text-sm font-bold text-[#0B1930]">{b.name}</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#16A34A] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              Active
            </span>
          </div>
        ))}
      </div>

      {/* Payment Summary Card */}
      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
        <h4 className="text-base font-extrabold text-[#0B1930]">Payment Summary</h4>
        <div className="mt-3 divide-y divide-slate-100 text-sm">
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#64748B]">Invoice ID</span>
            <span className="font-mono font-semibold text-[#0B1930]">{receipt.invoiceId}</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#64748B]">{receipt.planName}</span>
            <span className="font-semibold text-[#0B1930]">
              ₹{Number(receipt.baseAmount).toFixed(2)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#64748B]">Date</span>
            <span className="font-semibold text-[#0B1930]">{formatSlashDate(receipt.date)}</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#64748B]">UPI Ref</span>
            <span className="font-mono text-xs font-semibold text-[#0B1930]">
              {receipt.upiRef || 'UPI'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#64748B]">GST Include (18%)</span>
            <span className="font-semibold text-[#0B1930]">
              ₹{Number(receipt.gstAmount).toFixed(2)}
            </span>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-3">
          <span className="text-base font-extrabold text-[#0B1930]">Total</span>
          <span className="text-lg font-extrabold text-[#16A34A]">
            ₹{Number(receipt.totalAmount).toFixed(2)}
          </span>
        </div>
      </div>

      {/* Premium Features Unlocked */}
      <div className="mt-5">
        <p className="mb-2.5 text-xs font-bold text-[#0B1930]">Premium Features Unlocked</p>
        <div className="space-y-2">
          {features.map((f) => (
            <div
              key={f}
              className="flex items-center gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#334155]"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
              <span>{f}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-100 bg-[#F8FAFC] px-3.5 py-2 text-[11px] text-[#64748B]">
        <ShieldCheck className="h-4 w-4 text-emerald-600" />
        <span>Trusted by ZNS Solution · ZhanX DentalCare Clinics</span>
      </div>

      {/* Actions */}
      <div className="mt-5 space-y-2.5">
        <button
          type="button"
          onClick={onDashboard}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#16A34A] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#15803D] cursor-pointer"
        >
          Go To Dashboard <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onDownload}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#334155] transition hover:bg-slate-50 cursor-pointer"
        >
          <FileText className="h-4 w-4" /> Download Invoice
        </button>
      </div>
    </div>
  );
}

function buildReceiptFromAmount({ invoiceId, planName, totalAmount, upiRef, date, features }) {
  const total = Number(totalAmount || 0);
  const base = Number((total / (1 + GST_RATE)).toFixed(2));
  const gst = Number((total - base).toFixed(2));
  return {
    invoiceId,
    planName,
    baseAmount: base,
    gstAmount: gst,
    totalAmount: total,
    upiRef,
    date: date || new Date().toISOString().split('T')[0],
    features: features || FALLBACK_DB_PLANS[2].features,
  };
}

export function SubscriptionsPage() {
  const navigate = useNavigate();
  const {
    subscription,
    setSubscription,
    currentClinic,
    currentUser,
    activeBranch,
    branches,
    verifySubscriptionPayment,
    pushToast,
    can,
  } = useApp();

  const safeBranches = Array.isArray(branches) ? branches : Array.isArray(currentClinic?.branches) ? currentClinic.branches : [];
  const pendingBranches = safeBranches.filter(
    (b) => b && (b.planStatus === 'Pending Payment' || b.planStatus === 'Pending Approval')
  );
  const primaryBranchId = safeBranches[0]?.id || 'BR-01';
  const isSubBranch = Boolean(
    activeBranch && activeBranch.id && activeBranch.id !== primaryBranchId && activeBranch.id !== 'ALL'
  );
  const showSubBranchPricing = isSubBranch || pendingBranches.length > 0;
  const [targetBranch, setTargetBranch] = useState(null);

  const [plans, setPlans] = useState(FALLBACK_DB_PLANS);
  const [trialDays, setTrialDays] = useState(30);
  const [plansLoading, setPlansLoading] = useState(true);
  const [billingToggle, setBillingToggle] = useState('monthly'); // 'monthly' | 'yearly'
  const [payingPlanId, setPayingPlanId] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [checkoutMode, setCheckoutMode] = useState('qr'); // 'qr' | 'razorpay'
  const [upiNumber, setUpiNumber] = useState('');
  const [upiError, setUpiError] = useState('');
  const [activating, setActivating] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [shareState, setShareState] = useState({ open: false, channel: 'whatsapp', req: null });

  const canManage = can('subscriptions', 'manage') || currentUser?.isClinicAdmin;

  useEffect(() => {
    let active = true;
    apiRequest('/public/plans', { auth: false })
      .catch(() => null)
      .then((plansRes) => {
        if (!active) return;
        if (plansRes?.trialDays) setTrialDays(Number(plansRes.trialDays));
        if (plansRes?.ok && Array.isArray(plansRes.data) && plansRes.data.length > 0) {
          setPlans(plansRes.data.map(normalizePlan));
        }
        setPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openUpiModal = (plan, branchOverride = null) => {
    setTargetBranch(branchOverride || (isSubBranch ? activeBranch : null));
    setSelectedPlan(plan);
    setCheckoutMode('qr');
    setUpiNumber('');
    setUpiError('');
    setActiveReceipt(null);
  };

  const openDummyRazorpayModal = (plan) => {
    setSelectedPlan(plan);
    setCheckoutMode('razorpay');
    setUpiNumber('success@razorpay');
    setUpiError('');
    setActiveReceipt(null);
  };

  // Save PhonePe UPI QR payment directly to PostgreSQL (so Super Admin sees plan, amount, ref, timestamp & invoice!)
  const handleDummyUpiSubmit = async (e) => {
    e.preventDefault();
    const trimmed = upiNumber.trim();
    if (!trimmed || trimmed.length < 3) {
      setUpiError('Please enter your UPI ID / number (e.g., success@razorpay).');
      return;
    }
    setUpiError('');
    setActivating(true);

    try {
      const payingBranch = targetBranch || (isSubBranch ? activeBranch : null);
      const apiRes = await apiRequest('/payments/upi-record', {
        method: 'POST',
        auth: true,
        body: {
          planId: selectedPlan.id,
          upiRef: trimmed,
          branchId: payingBranch?.id || '',
          branchName: payingBranch?.name || '',
        },
      });
      const sub = apiRes?.data?.subscription;
      const txn = apiRes?.data?.transaction;
      const today = txn?.paymentDate || new Date().toISOString().split('T')[0];
      const months = getDurationMonths(selectedPlan);
      const expiry = sub?.expiryDate || addMonthsISO(months || 1);
      const invoiceId = txn?.invoiceNo || txn?.id || `INV-${new Date().getFullYear()}-1001`;
      const refId = txn?.upiRef || trimmed;

      const receipt = buildReceiptFromAmount({
        invoiceId,
        planName: sub?.planName || selectedPlan.name,
        totalAmount: Number(txn?.amount ?? selectedPlan.price),
        upiRef: refId,
        date: today,
        features: selectedPlan.features,
      });

      setSubscription((prev) => ({
        ...prev,
        currentPlanId: sub?.planId || selectedPlan.id,
        currentPlanName: sub?.planName || selectedPlan.name,
        status: sub?.status || 'Active',
        paidAmount: Number(txn?.amount ?? selectedPlan.price),
        startDate: sub?.startDate || today,
        expiryDate: expiry,
        nextRenewalDate: expiry,
        paymentRequests: [
          {
            id: txn?.id || invoiceId,
            planName: sub?.planName || selectedPlan.name,
            amount: Number(txn?.amount ?? selectedPlan.price),
            upiRef: refId,
            date: today,
            status: 'Verified',
            invoiceId,
            features: selectedPlan.features,
          },
          ...(prev.paymentRequests || []),
        ],
      }));

      setActiveReceipt(receipt);
      const emailNote = apiRes?.data?.emailSent ? ' Invoice emailed.' : '';
      pushToast?.(`Payment recorded! ${selectedPlan.name} activated (${invoiceId}).${emailNote}`, 'success');
    } catch (err) {
      setUpiError(err?.message || 'Could not save payment to server. Please try again.');
    } finally {
      setActivating(false);
    }
  };

  // Real Razorpay Test Popup flow (kept optional for live Razorpay verification)
  const handleRazorpayPopup = async (plan) => {
    if (!plan || plan.price <= 0) return;
    setPayingPlanId(plan.id);
    try {
      const result = await openRazorpayPlanCheckout({
        planId: plan.id,
        clinicName: currentClinic?.name || 'ZhanX DentalCare',
        email: currentUser?.email || currentClinic?.email || '',
        contact: currentUser?.phone || currentClinic?.phone || '',
        auth: true,
      });

      const sub = result?.subscription;
      const txn = result?.transaction;
      const invoiceId = txn?.invoiceNo || txn?.id || `INV-${new Date().getFullYear()}-1001`;
      const receipt = buildReceiptFromAmount({
        invoiceId,
        planName: sub?.planName || plan.name,
        totalAmount: Number(txn?.amount ?? plan.price),
        upiRef: txn?.razorpayPaymentId || 'Razorpay',
        date: txn?.paymentDate || new Date().toISOString().split('T')[0],
        features: plan.features,
      });

      setSubscription((prev) => ({
        ...prev,
        currentPlanId: sub?.planId || plan.id,
        currentPlanName: sub?.planName || plan.name,
        status: sub?.status || 'Active',
        paidAmount: Number(txn?.amount ?? plan.price),
        startDate: sub?.startDate || prev.startDate,
        expiryDate: sub?.expiryDate || prev.expiryDate,
        nextRenewalDate: sub?.expiryDate || prev.nextRenewalDate,
        paymentRequests: txn
          ? [
              {
                id: txn.id,
                planName: txn.planName || plan.name,
                amount: txn.amount,
                upiRef: txn.razorpayPaymentId || 'Razorpay',
                date: txn.paymentDate,
                status: 'Verified',
                invoiceId,
                features: plan.features,
              },
              ...(prev.paymentRequests || []),
            ]
          : prev.paymentRequests,
      }));

      setSelectedPlan(plan);
      setActiveReceipt(receipt);
      pushToast?.(`Razorpay payment verified! ${plan.name} activated (${invoiceId}).`, 'success');
    } catch (err) {
      const msg = err?.message || 'Razorpay checkout could not be completed.';
      if (!/cancelled by user/i.test(msg)) {
        pushToast?.(msg, 'error');
      } else {
        pushToast?.('Razorpay checkout closed before payment.', 'info');
      }
    } finally {
      setPayingPlanId(null);
    }
  };

  const viewInvoiceForRequest = (req) => {
    const matchedPlan = plans.find((p) => p.name === req.planName);
    setSelectedPlan(matchedPlan || { name: req.planName, price: req.amount });
    setActiveReceipt(
      buildReceiptFromAmount({
        invoiceId: req.invoiceId || req.id,
        planName: req.planName,
        totalAmount: req.amount,
        upiRef: req.upiRef,
        date: req.date,
        features: req.features || matchedPlan?.features,
      })
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Management"
        subtitle="Upgrade your clinic plan, scan PhonePe UPI QR to pay instantly, and download GST invoices."
      />

      {/* Current Subscription Hero Card */}
      <div className="relative overflow-hidden rounded-[22px] border border-[#DCE8F6] bg-gradient-to-r from-[#0B2342] via-[#0F3563] to-[#134B84] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-sky-100">
              <Sparkles className="h-3 w-3" /> Active Workspace Plan
            </div>
            <h2 className="mt-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {subscription.currentPlanName}
            </h2>
            <p className="mt-0.5 text-xs text-sky-100/80">
              {currentClinic?.name || 'ZhanX DentalCare'} · Managed by ZNS Solution
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A] px-3.5 py-1 text-xs font-bold text-white">
              <span className="h-2 w-2 rounded-full bg-white" />
              {subscription.status}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-white/10 px-4 py-3">
            <p className="text-[11px] font-medium text-sky-100/75">Paid Amount</p>
            <p className="mt-1 text-lg font-extrabold text-white">
              {formatCurrency(subscription.paidAmount)}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 px-4 py-3">
            <p className="flex items-center gap-1 text-[11px] font-medium text-sky-100/75">
              <Calendar className="h-3 w-3" /> Start Date
            </p>
            <p className="mt-1 text-sm font-bold text-white">{formatDate(subscription.startDate)}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-4 py-3">
            <p className="text-[11px] font-medium text-sky-100/75">Expiry Date</p>
            <p className="mt-1 text-sm font-bold text-white">{formatDate(subscription.expiryDate)}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-4 py-3">
            <p className="text-[11px] font-medium text-sky-100/75">Next Renewal</p>
            <p className="mt-1 text-sm font-bold text-emerald-300">
              {formatDate(subscription.nextRenewalDate)}
            </p>
          </div>
        </div>
      </div>

      {/* Pending Sub-Branch Payment Alert Banner */}
      {pendingBranches.length > 0 && (
        <div className="rounded-[20px] border-2 border-amber-300 bg-amber-50 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Action Required · Pending Sub-Branch Payment{pendingBranches.length > 1 ? 's' : ''}
              </p>
              <p className="text-sm font-semibold text-[#0B1930] mt-0.5">
                Complete discounted add-on payment to activate your new sub-branch{pendingBranches.length > 1 ? 'es' : ''}.
              </p>
            </div>
            <Badge variant="warning" dot>{pendingBranches.length} Pending</Badge>
          </div>
          <div className="space-y-2">
            {pendingBranches.map((br) => {
              const brPlan =
                br.planId === 'PLAN-BRANCH-YEARLY'
                  ? { id: 'PLAN-BRANCH-YEARLY', name: 'Sub-Branch Yearly Add-On', duration: 'Yearly', billingCycle: 'Yearly', price: 12999, features: FALLBACK_DB_PLANS[3].features }
                  : { id: 'PLAN-BRANCH-MONTHLY', name: 'Sub-Branch Monthly Add-On', duration: 'Monthly', billingCycle: 'Monthly', price: 1499, features: FALLBACK_DB_PLANS[1].features };
              return (
                <div
                  key={br.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-extrabold text-[#0B1930]">
                      {br.name} <span className="font-mono text-xs font-semibold text-[#64748B]">({br.id})</span>
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {brPlan.name} · <strong>{formatCurrency(brPlan.price)}</strong>
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={br.planStatus === 'Pending Approval'}
                    onClick={() => openUpiModal(brPlan, br)}
                  >
                    {br.planStatus === 'Pending Approval'
                      ? 'Waiting Super Admin Approval'
                      : <><QrCode className="h-4 w-4" /> Pay {formatCurrency(brPlan.price)} Now</>}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pricing Cards — Clean 2-Card Layout (Main Clinic OR Discounted Sub-Branch Add-On) */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#0B1930]">
              {showSubBranchPricing
                ? `Sub-Branch Plan (50% Off) — ${isSubBranch ? activeBranch.name : pendingBranches[0]?.name || 'Add-On'}`
                : 'Main Clinic Plan (BR-01)'}
            </h3>
            <p className="text-xs text-[#64748B]">
              {showSubBranchPricing
                ? 'Discounted Sub-Branch Add-On pricing (50% off main clinic plan).'
                : 'Primary clinic subscription pricing. Extra sub-branches get 50% off.'}
            </p>
          </div>
          <Badge variant={showSubBranchPricing ? 'warning' : 'info'}>
            {showSubBranchPricing ? 'Sub-Branch · 50% Off' : 'PhonePe UPI QR · Razorpay Test Ready'}
          </Badge>
        </div>

        {(() => {
          const trialPlan = plans.find((p) => p.id === 'PLAN-TRIAL' || p.price <= 0) || FALLBACK_DB_PLANS[0];
          const monthlyPlan = showSubBranchPricing
            ? { id: 'PLAN-BRANCH-MONTHLY', name: 'Sub-Branch Monthly Add-On', duration: 'Monthly', billingCycle: 'Monthly', price: 1499, features: FALLBACK_DB_PLANS[1].features }
            : plans.find((p) => p.id === 'PLAN-MONTHLY') || FALLBACK_DB_PLANS[1];
          const yearlyPlan = showSubBranchPricing
            ? { id: 'PLAN-BRANCH-YEARLY', name: 'Sub-Branch Yearly Add-On', duration: 'Yearly', billingCycle: 'Yearly', price: 12999, features: FALLBACK_DB_PLANS[3].features }
            : plans.find((p) => p.id === 'PLAN-YEARLY') || FALLBACK_DB_PLANS[3];
          const activePaidPlan = billingToggle === 'yearly' ? yearlyPlan : monthlyPlan;
          const isTrialCurrent = trialPlan.id === subscription.currentPlanId;
          const isPaidCurrent = activePaidPlan.id === subscription.currentPlanId;
          const isPaying = payingPlanId === activePaidPlan.id;
          const yearlySavings = Math.max(0, Number(monthlyPlan.price) * 12 - Number(yearlyPlan.price));

          return (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Card 1: Free Trial */}
              <div className="flex flex-col justify-between gap-6 rounded-[22px] border border-[#E2E8F0] bg-white p-7">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="neutral">Starter Trial</Badge>
                    {isTrialCurrent && (
                      <Badge variant="success" dot>
                        Active Plan
                      </Badge>
                    )}
                  </div>
                  <h4 className="mt-4 text-2xl font-extrabold text-[#0B1930]">{trialPlan.name}</h4>
                  <p className="text-xs text-[#8492A6]">Explore ZhanX DentalCare risk-free</p>
                  <p className="mt-5 text-[40px] font-extrabold tracking-tight text-[#0B1930]">
                    Free
                    <span className="text-sm font-medium text-[#8492A6]"> / {trialDays} days</span>
                  </p>
                  <ul className="mt-6 space-y-3 text-sm text-[#475569]">
                    {trialPlan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button variant="secondary" disabled className="w-full">
                  {isTrialCurrent ? 'Current Free Trial' : `${trialDays}-Day Free Trial`}
                </Button>
              </div>

              {/* Card 2: Paid Plan with Monthly / Yearly Switch */}
              <div className="relative flex flex-col justify-between gap-6 rounded-[22px] border-2 border-[#063B7E] bg-white p-7 shadow-[0_14px_34px_rgba(6,59,126,0.12)]">
                <div className="absolute -top-3.5 right-6 rounded-full bg-[#063B7E] px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                  Recommended
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-full border border-[#DCE6F3] bg-[#F4F8FD] p-1">
                      <button
                        type="button"
                        onClick={() => setBillingToggle('monthly')}
                        className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                          billingToggle === 'monthly'
                            ? 'bg-[#063B7E] text-white'
                            : 'text-[#475569] hover:text-[#0B1930]'
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillingToggle('yearly')}
                        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                          billingToggle === 'yearly'
                            ? 'bg-[#063B7E] text-white'
                            : 'text-[#475569] hover:text-[#0B1930]'
                        }`}
                      >
                        Yearly
                        {yearlySavings > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                              billingToggle === 'yearly'
                                ? 'bg-emerald-400 text-[#063B7E]'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            Save {formatCurrency(yearlySavings)}
                          </span>
                        )}
                      </button>
                    </div>
                    {isPaidCurrent && (
                      <Badge variant="success" dot>
                        Active Plan
                      </Badge>
                    )}
                  </div>

                  <h4 className="mt-4 text-2xl font-extrabold text-[#0B1930]">{activePaidPlan.name}</h4>
                  <p className="text-xs text-[#8492A6]">
                    {billingToggle === 'yearly' ? 'Billed annually · Best value' : 'Billed monthly · Flexible cancel anytime'}
                  </p>
                  <p className="mt-5 text-[40px] font-extrabold tracking-tight text-[#0B1930]">
                    {formatCurrency(activePaidPlan.price)}
                    <span className="text-sm font-medium text-[#8492A6]">
                      {billingToggle === 'yearly' ? ' / year' : ' / month'}
                    </span>
                  </p>
                  <ul className="mt-6 space-y-3 text-sm text-[#475569]">
                    {activePaidPlan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Button
                    variant="primary"
                    className="w-full"
                    disabled={Boolean(payingPlanId) || plansLoading}
                    onClick={() => openUpiModal(activePaidPlan)}
                  >
                    <QrCode className="h-4 w-4" /> Pay via UPI QR
                  </Button>
                  <Button
                    variant="secondary"
                    className="w-full"
                    disabled={Boolean(payingPlanId) || plansLoading}
                    onClick={() => handleRazorpayPopup(activePaidPlan)}
                  >
                    {isPaying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Opening Razorpay...
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4" /> Pay Online (Razorpay)
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}

        <p className="mt-3 text-center text-xs text-[#64748B]">
          By proceeding with a subscription payment, you agree to our{' '}
          <Link to="/terms" className="font-semibold text-[#063B7E] hover:underline">
            Terms &amp; Conditions
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className="font-semibold text-[#063B7E] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      {/* Payment Requests & Invoices Table */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#E7ECF2] px-5 py-4">
          <h3 className="text-[16px] font-bold text-[#0B1930]">
            Subscription Payments &amp; Invoices
          </h3>
          <p className="text-xs text-[#8492A6]">
            View activation receipts, download GST invoices, or share via WhatsApp &amp; Email.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                <th className="px-5 py-3">Invoice ID</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">UPI / Payment Ref</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {(subscription.paymentRequests || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#8492A6]">
                    No subscription payments yet. Select any plan above to activate.
                  </td>
                </tr>
              ) : (
                (subscription.paymentRequests || []).map((req) => (
                  <tr key={req.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-5 py-3 font-mono text-xs font-bold text-[#142B4A]">
                      {req.invoiceId || req.id}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0B1930]">{req.planName}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(req.amount)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#5B6B82]">{req.upiRef}</td>
                    <td className="px-4 py-3 text-xs text-[#5B6B82]">{formatDate(req.date)}</td>
                    <td className="px-4 py-3">
                      <Badge dot>{req.status}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {req.status === 'Pending Verification' && canManage && (
                          <>
                            <Button
                              size="xs"
                              variant="success"
                              onClick={() => verifySubscriptionPayment(req.id, true)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                            </Button>
                            <Button
                              size="xs"
                              variant="dangerSoft"
                              onClick={() => verifySubscriptionPayment(req.id, false)}
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </Button>
                          </>
                        )}
                        {req.status === 'Verified' && (
                          <>
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => viewInvoiceForRequest(req)}
                            >
                              <FileText className="h-3.5 w-3.5" /> Invoice
                            </Button>
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() =>
                                setShareState({ open: true, channel: 'whatsapp', req })
                              }
                            >
                              <MessageCircle className="h-3.5 w-3.5 text-[#24A47F]" />
                            </Button>
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => setShareState({ open: true, channel: 'email', req })}
                            >
                              <Mail className="h-3.5 w-3.5 text-[#65B9E8]" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PhonePe UPI QR Checkout / Success Invoice Modal */}
      <Modal
        open={Boolean(selectedPlan || activeReceipt)}
        onClose={() => {
          setSelectedPlan(null);
          setActiveReceipt(null);
        }}
        title={
          activeReceipt
            ? ''
            : selectedPlan
            ? checkoutMode === 'razorpay'
              ? 'Razorpay Checkout (Test Mode)'
              : `Pay for ${selectedPlan.name}`
            : ''
        }
        subtitle={
          activeReceipt
            ? ''
            : checkoutMode === 'razorpay'
            ? 'Enter any UPI ID / number to complete an instant test payment.'
            : 'Scan the PhonePe QR code below and enter your UPI number / reference to activate.'
        }
        size="md"
        footer={
          activeReceipt ? null : (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setSelectedPlan(null);
                  setActiveReceipt(null);
                }}
              >
                Cancel
              </Button>
              <Button variant="primary" onClick={handleDummyUpiSubmit} disabled={activating}>
                {activating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Processing...
                  </>
                ) : checkoutMode === 'razorpay' ? (
                  <>
                    <CreditCard className="h-4 w-4" /> Pay {formatCurrency(selectedPlan?.price || 0)} Now
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" /> Submit &amp; Activate Plan
                  </>
                )}
              </Button>
            </>
          )
        }
      >
        {activeReceipt ? (
          <SubscriptionSuccessCard
            receipt={activeReceipt}
            clinicName={currentClinic?.name}
            branches={branches}
            onDashboard={() => {
              setSelectedPlan(null);
              setActiveReceipt(null);
              navigate('/');
            }}
            onDownload={() =>
              printActivationInvoice({
                receipt: activeReceipt,
                clinicName: currentClinic?.name,
                branches,
              })
            }
          />
        ) : checkoutMode === 'razorpay' ? (
          <form onSubmit={handleDummyUpiSubmit} className="space-y-4">
            {/* Razorpay-style Branded Test Header */}
            <div className="overflow-hidden rounded-2xl border border-[#1E3A8A]/20 bg-gradient-to-r from-[#072654] to-[#0B5CC8] p-4 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-200">
                    ZhanX DentalCare · ZNS Solution
                  </p>
                  <p className="mt-0.5 text-base font-extrabold">{selectedPlan?.name}</p>
                </div>
                <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#072654]">
                  Test Mode
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between border-t border-white/15 pt-3">
                <span className="text-xs text-sky-100/80">Amount Payable (incl. 18% GST)</span>
                <span className="text-2xl font-extrabold">{formatCurrency(selectedPlan?.price || 0)}</span>
              </div>
            </div>

            <div>
              <Input
                label="UPI ID / Mobile Number *"
                placeholder="e.g., success@razorpay or 9876543210@ybl"
                value={upiNumber}
                onChange={(e) => {
                  setUpiNumber(e.target.value);
                  if (upiError) setUpiError('');
                }}
                required
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-[#64748B]">Quick fill:</span>
                {['success@razorpay', 'clinic@okhdfcbank', '9876543210@ybl'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setUpiNumber(sample);
                      setUpiError('');
                    }}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0B5CC8] hover:bg-blue-50 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              {upiError && <p className="mt-1.5 text-xs font-semibold text-rose-600">{upiError}</p>}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-800">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Dummy/Test checkout: clicking <strong>Pay Now</strong> immediately succeeds and
                generates your Subscription Activated Invoice.
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleRazorpayPopup(selectedPlan)}
              className="w-full text-center text-[11px] font-semibold text-[#0B5CC8] hover:underline cursor-pointer"
            >
              Open official Razorpay SDK popup instead →
            </button>
          </form>
        ) : (
          <form onSubmit={handleDummyUpiSubmit} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-[#F4F9FF] px-4 py-3 text-sm">
              <div>
                <p className="text-xs font-semibold text-[#64748B]">{selectedPlan?.name}</p>
                <p className="text-xs text-[#64748B]">{selectedPlan?.duration} Billing Cycle</p>
              </div>
              <p className="text-xl font-extrabold text-[#0B1930]">
                {formatCurrency(selectedPlan?.price || 0)}
              </p>
            </div>

            {/* Real PhonePe QR Image */}
            <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-black p-3">
              <img
                src={PHONEPE_QR}
                alt="PhonePe QR - Tamilan Rajagopal"
                className="max-h-[340px] w-auto rounded-xl object-contain"
              />
            </div>

            <div>
              <Input
                label="Enter UPI Number / Transaction Ref *"
                placeholder="e.g., 9876543210@ybl or UTR4091283912"
                value={upiNumber}
                onChange={(e) => {
                  setUpiNumber(e.target.value);
                  if (upiError) setUpiError('');
                }}
                required
              />
              {upiError && <p className="mt-1 text-xs font-semibold text-rose-600">{upiError}</p>}
              <p className="mt-1.5 text-[11px] text-[#64748B]">
                Demo/Test mode: entering your UPI number and submitting immediately activates the plan
                and generates your subscription invoice.
              </p>
            </div>
          </form>
        )}
      </Modal>

      <ShareModal
        open={shareState.open}
        onClose={() => setShareState({ open: false, channel: 'whatsapp', req: null })}
        channel={shareState.channel}
        entityId={shareState.req?.invoiceId}
        recipientPhone={currentClinic.phone}
        recipientEmail={currentClinic.email}
        subject={`Subscription Invoice ${shareState.req?.invoiceId}`}
        template={
          shareState.req
            ? buildWhatsAppTemplate('subscription', {
                ...shareState.req,
                clinicName: currentClinic.name,
                expiryDate: subscription.expiryDate,
              })
            : ''
        }
      />
    </div>
  );
}
