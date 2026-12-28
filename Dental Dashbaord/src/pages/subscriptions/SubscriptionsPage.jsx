import { useState } from 'react';
import {
  Check,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Printer,
  MessageCircle,
  Mail,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS } from '../../data/mockData';
import {
  PageHeader,
  Button,
  Badge,
  Modal,
  Input,
} from '../../components/ui';
import { ShareModal } from '../../components/modals/ShareModal';
import { exportService } from '../../services/api';
import { formatCurrency, formatDate, buildWhatsAppTemplate } from '../../utils/formatters';

function UpiQrGraphic() {
  // Crisp decorative UPI QR visual for demo checkout
  const pattern = [
    1,1,1,1,1,1,1,0,1,0,1,1,1,1,1,1,1,
    1,0,0,0,0,0,1,0,0,1,1,0,0,0,0,0,1,
    1,0,1,1,1,0,1,0,1,0,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,1,1,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,0,0,1,0,1,1,1,0,1,
    1,0,0,0,0,0,1,0,1,0,1,0,0,0,0,0,1,
    1,1,1,1,1,1,1,0,1,0,1,1,1,1,1,1,1,
    0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,
    1,0,1,1,0,1,1,1,0,1,1,0,1,0,1,1,0,
    0,1,0,0,1,0,0,1,1,0,0,1,0,1,0,0,1,
    1,1,1,1,1,1,1,0,1,1,0,1,1,0,1,1,1,
    1,0,0,0,0,0,1,0,0,0,1,0,0,1,0,0,0,
    1,0,1,1,1,0,1,0,1,1,1,1,0,1,1,0,1,
    1,0,1,1,1,0,1,0,0,1,0,0,1,0,1,1,0,
    1,0,1,1,1,0,1,0,1,0,1,1,0,1,0,0,1,
    1,0,0,0,0,0,1,0,1,1,0,0,1,0,1,1,0,
    1,1,1,1,1,1,1,0,0,1,1,0,1,1,0,1,1,
  ];
  return (
    <div className="mx-auto inline-flex flex-col items-center rounded-[16px] border-2 border-[#E7ECF2] bg-white p-4 shadow-sm">
      <div className="grid grid-cols-[repeat(17,minmax(0,1fr))] gap-[2px]">
        {pattern.map((cell, i) => (
          <div
            key={i}
            className={`h-2.5 w-2.5 rounded-[1px] ${cell ? 'bg-[#0B1930]' : 'bg-white'}`}
          />
        ))}
      </div>
      <p className="mt-3 text-xs font-bold text-[#142B4A]">dentaflow.billing@upi</p>
      <p className="text-[11px] text-[#8492A6]">Scan via GPay, PhonePe or Paytm (Demo QR)</p>
    </div>
  );
}

export function SubscriptionsPage() {
  const {
    subscription,
    currentClinic,
    currentUser,
    submitSubscriptionPaymentRequest,
    verifySubscriptionPayment,
    can,
  } = useApp();

  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paidAmount, setPaidAmount] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [submittedReq, setSubmittedReq] = useState(null);
  const [shareState, setShareState] = useState({ open: false, channel: 'whatsapp', req: null });

  const canManage = can('subscriptions', 'manage') || currentUser?.isClinicAdmin;

  const openCheckout = (plan) => {
    setSelectedPlan(plan);
    setPaidAmount(String(plan.price));
    setUpiRef('');
    setSubmittedReq(null);
  };

  const handleSubmitPayment = (e) => {
    e.preventDefault();
    if (!selectedPlan || !paidAmount) return;
    const req = submitSubscriptionPaymentRequest({ plan: selectedPlan, amount: paidAmount, upiRef });
    setSubmittedReq(req);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Management"
        subtitle="Manage your clinic plan, submit UPI/GPay payment requests, and verify activations."
      />

      {/* Current Plan Overview */}
      <div className="card-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7ECF2] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#8492A6]">Current Subscription</p>
            <h2 className="mt-1 text-2xl font-bold text-[#0B1930]">{subscription.currentPlanName}</h2>
          </div>
          <Badge variant="success" dot>{subscription.status}</Badge>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
          <div>
            <p className="text-xs text-[#8492A6]">Paid Amount</p>
            <p className="mt-0.5 font-bold text-[#0B1930]">{formatCurrency(subscription.paidAmount)}</p>
          </div>
          <div>
            <p className="text-xs text-[#8492A6]">Start Date</p>
            <p className="mt-0.5 font-semibold text-[#172B4D]">{formatDate(subscription.startDate)}</p>
          </div>
          <div>
            <p className="text-xs text-[#8492A6]">Expiry Date</p>
            <p className="mt-0.5 font-semibold text-[#172B4D]">{formatDate(subscription.expiryDate)}</p>
          </div>
          <div>
            <p className="text-xs text-[#8492A6]">Next Renewal</p>
            <p className="mt-0.5 font-semibold text-[#142B4A]">{formatDate(subscription.nextRenewalDate)}</p>
          </div>
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = plan.id === subscription.currentPlanId;
          return (
            <div
              key={plan.id}
              className={`card-surface p-6 flex flex-col justify-between gap-5 ${
                plan.popular ? 'border-2 border-[#65B9E8] ring-4 ring-[#EAF6FC]' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <Badge variant={plan.popular ? 'navy' : 'info'}>{plan.badge}</Badge>
                  {isCurrent && <Badge variant="success" dot>Active Plan</Badge>}
                </div>
                <h3 className="mt-4 text-xl font-bold text-[#0B1930]">{plan.name}</h3>
                <p className="text-xs text-[#8492A6]">{plan.duration} billing cycle</p>
                <p className="mt-4 text-[34px] font-bold tracking-tight text-[#0B1930]">
                  {formatCurrency(plan.price)}
                  <span className="text-xs font-medium text-[#8492A6]"> / {plan.duration.toLowerCase()}</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-[#5B6B82]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#24A47F]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button variant={plan.popular ? 'primary' : 'secondary'} onClick={() => openCheckout(plan)}>
                {isCurrent ? 'Renew Plan' : 'Select Plan'}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Payment Requests & Invoices */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#E7ECF2] px-5 py-4">
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Payment Requests & Subscription Invoices</h3>
          <p className="text-xs text-[#8492A6]">Payments remain Pending Verification until an authorized admin verifies them.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                <th className="px-5 py-3">Request ID</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">UPI Ref</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {(subscription.paymentRequests || []).map((req) => (
                <tr key={req.id} className="hover:bg-[#F7F9FC]">
                  <td className="px-5 py-3 font-mono text-xs font-bold text-[#142B4A]">{req.id}</td>
                  <td className="px-4 py-3 font-semibold text-[#0B1930]">{req.planName}</td>
                  <td className="px-4 py-3 font-semibold">{formatCurrency(req.amount)}</td>
                  <td className="px-4 py-3 text-xs text-[#5B6B82]">{req.upiRef}</td>
                  <td className="px-4 py-3 text-xs text-[#5B6B82]">{formatDate(req.date)}</td>
                  <td className="px-4 py-3"><Badge dot>{req.status}</Badge></td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {req.status === 'Pending Verification' && canManage && (
                        <>
                          <Button size="xs" variant="success" onClick={() => verifySubscriptionPayment(req.id, true)}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                          </Button>
                          <Button size="xs" variant="dangerSoft" onClick={() => verifySubscriptionPayment(req.id, false)}>
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </>
                      )}
                      {req.status === 'Verified' && (
                        <>
                          <Button size="xs" variant="secondary" onClick={() => exportService.printDocument(req.invoiceId)}>
                            <Printer className="h-3.5 w-3.5" /> PDF
                          </Button>
                          <Button size="xs" variant="secondary" onClick={() => setShareState({ open: true, channel: 'whatsapp', req })}>
                            <MessageCircle className="h-3.5 w-3.5 text-[#24A47F]" />
                          </Button>
                          <Button size="xs" variant="secondary" onClick={() => setShareState({ open: true, channel: 'email', req })}>
                            <Mail className="h-3.5 w-3.5 text-[#65B9E8]" />
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* UPI Checkout Modal */}
      <Modal
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title={selectedPlan ? `Subscribe to ${selectedPlan.name}` : ''}
        subtitle="Scan the QR code with GPay / UPI and submit your payment request."
        size="md"
        footer={
          submittedReq ? (
            <Button variant="primary" onClick={() => setSelectedPlan(null)}>Done</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setSelectedPlan(null)}>Cancel</Button>
              <Button variant="primary" onClick={handleSubmitPayment}>
                <QrCode className="h-4 w-4" /> Submit Payment Request
              </Button>
            </>
          )
        }
      >
        {submittedReq ? (
          <div className="space-y-4 text-center py-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF6E6] text-[#B87C0E]">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h4 className="text-lg font-bold text-[#0B1930]">Payment Submitted for Verification</h4>
            <p className="text-xs text-[#8492A6]">
              Entered amounts are never auto-confirmed. Your subscription activates once verified by an authorized administrator.
            </p>
            <div className="rounded-[12px] bg-[#F7F9FC] p-4 text-left text-sm space-y-1.5">
              <div className="flex justify-between"><span className="text-[#8492A6]">Request ID</span><strong className="font-mono">{submittedReq.id}</strong></div>
              <div className="flex justify-between"><span className="text-[#8492A6]">Plan</span><strong>{submittedReq.planName}</strong></div>
              <div className="flex justify-between"><span className="text-[#8492A6]">Reported Amount</span><strong>{formatCurrency(submittedReq.amount)}</strong></div>
              <div className="flex justify-between"><span className="text-[#8492A6]">Status</span><Badge variant="warning" dot>{submittedReq.status}</Badge></div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitPayment} className="space-y-5">
            <UpiQrGraphic />
            <Input label="Paid Amount (₹)" type="number" required value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} />
            <Input label="UPI / GPay Transaction Reference" placeholder="e.g., UPI4091283912" value={upiRef} onChange={(e) => setUpiRef(e.target.value)} />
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
