import { useState, useContext, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Users,
  CreditCard,
  Receipt,
  FileText,
  History,
  LayoutGrid,
  ShieldCheck,
  CalendarPlus,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Tabs } from '../../components/common/Tabs';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { formatDate, getRemainingDays } from '../../utils/dateUtils';
import { formatCurrency } from '../../utils/formatCurrency';

export function ClinicProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const {
    clinics = [],
    subscriptions = [],
    transactions = [],
    extendSubscription,
  } = useContext(AppDataContext);

  const clinic = clinics.find((c) => c.id === id) || clinics[0];
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'overview');

  useEffect(() => {
    const nextTab = searchParams.get('tab');
    if (nextTab) setActiveTab(nextTab);
  }, [searchParams]);

  if (!clinic) {
    return (
      <DashboardLayout title="Clinic Profile" breadcrumbs={[{ label: 'All Clinics', to: '/clinics' }]}>
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-10 text-center">
          <p className="text-lg font-semibold text-[#0B1930]">Clinic not found.</p>
        </div>
      </DashboardLayout>
    );
  }

  const sub = subscriptions.find((s) => s.clinicId === clinic.id);
  const clinicTxns = transactions.filter((t) => t.clinicId === clinic.id);
  const totalPaid = clinicTxns
    .filter((t) => t.status === 'Successful')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const remDays = getRemainingDays(clinic.subscriptionExpiryDate);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'details', label: 'Clinic Details', icon: Building2 },
    { id: 'doctors', label: 'Doctors & Members', icon: Users },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
    { id: 'payments', label: 'Payment History', icon: Receipt, count: clinicTxns.length },
    { id: 'documents', label: 'Documents', icon: FileText, count: clinic.documents?.length || 0 },
    { id: 'activity', label: 'Activity History', icon: History },
  ];

  return (
    <DashboardLayout
      title={clinic.name}
      breadcrumbs={[
        { label: 'Clinic Management', to: '/clinics' },
        { label: 'All Clinics', to: '/clinics' },
        { label: clinic.id },
      ]}
    >
      <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 mb-5 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate('/clinics')} aria-label="Back to clinics">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#142B4A] bg-[#EAF6FC] px-2.5 py-0.5 rounded-full">
                  {clinic.id}
                </span>
                <StatusBadge status={clinic.status} />
                <span className="px-2.5 py-0.5 rounded-full bg-[#F7F9FC] border border-[#E7ECF2] text-xs font-medium text-[#172B4D]">
                  {clinic.subscriptionPlanName} Plan
                </span>
              </div>
              <h2 className="text-xl font-bold text-[#0B1930] mt-1.5">{clinic.name}</h2>
              <p className="text-xs text-[#8492A6] mt-0.5">
                {clinic.ownerName} • {clinic.location} • Registered {formatDate(clinic.registrationDate)}
              </p>
            </div>
          </div>
          {sub && (
            <Button
              variant="secondary"
              size="sm"
              icon={CalendarPlus}
              onClick={() => extendSubscription(sub.id, 30, user?.name)}
            >
              Extend +30 Days
            </Button>
          )}
        </div>

        <div className="mt-4 px-3.5 py-2.5 rounded-[10px] bg-[#EAF6FC]/65 border border-[#65B9E8]/30 flex items-center gap-2.5 text-xs text-[#142B4A]">
          <ShieldCheck className="h-4 w-4 text-[#65B9E8] shrink-0" />
          <span>
            <strong>Privacy Safeguard:</strong> Super Admin access is scoped to clinic account, billing, and compliance metadata. Confidential patient records remain isolated inside the clinic dashboard.
          </span>
        </div>
      </div>

      <div className="bg-white rounded-[16px] border border-[#E7ECF2] overflow-hidden shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
        <div className="px-4">
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
        </div>

        <div className="p-5 sm:p-6">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-[14px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <p className="text-xs text-[#8492A6]">Doctors</p>
                <p className="text-2xl font-bold text-[#0B1930] mt-1">{clinic.doctorsCount}</p>
              </div>
              <div className="p-4 rounded-[14px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <p className="text-xs text-[#8492A6]">Total Staff & Members</p>
                <p className="text-2xl font-bold text-[#0B1930] mt-1">{clinic.membersCount}</p>
              </div>
              <div className="p-4 rounded-[14px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <p className="text-xs text-[#8492A6]">Lifetime Paid Revenue</p>
                <p className="text-2xl font-bold text-[#0B1930] mt-1">{formatCurrency(totalPaid)}</p>
              </div>
              <div className="p-4 rounded-[14px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <p className="text-xs text-[#8492A6]">Subscription Days Left</p>
                <p className={`text-2xl font-bold mt-1 ${remDays < 0 ? 'text-[#E56B70]' : remDays <= 7 ? 'text-[#B47E14]' : 'text-[#24A47F]'}`}>
                  {remDays < 0 ? `Expired (${Math.abs(remDays)}d)` : `${remDays} Days`}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'details' && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
              <div><dt className="text-xs text-[#8492A6]">Clinic Name</dt><dd className="font-medium text-[#0B1930] mt-1">{clinic.name}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Clinic ID</dt><dd className="font-mono font-medium text-[#172B4D] mt-1">{clinic.id}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Registration Number</dt><dd className="font-mono font-medium text-[#172B4D] mt-1">{clinic.regNumber}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Clinic Type</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.type}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Branches</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.branches}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Owner / Lead Doctor</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.ownerName}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Contact Number</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.contact}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Email</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.email}</dd></div>
              <div className="sm:col-span-2 lg:col-span-3"><dt className="text-xs text-[#8492A6]">Address</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.address}</dd></div>
            </dl>
          )}

          {activeTab === 'doctors' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F7F9FC] border-b border-[#E7ECF2] text-xs uppercase text-[#8492A6]">
                    <th className="px-4 py-3">Doctor ID</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Specialization</th>
                    <th className="px-4 py-3">DCI Reg. No</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7ECF2]">
                  {(clinic.doctors || []).map((doc) => (
                    <tr key={doc.id}>
                      <td className="px-4 py-3 font-mono text-xs text-[#142B4A]">{doc.id}</td>
                      <td className="px-4 py-3 font-semibold text-[#0B1930]">{doc.name}</td>
                      <td className="px-4 py-3">{doc.specialization}</td>
                      <td className="px-4 py-3 font-mono text-xs">{doc.regNo}</td>
                      <td className="px-4 py-3"><StatusBadge status={doc.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'subscription' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-5 rounded-[14px] bg-[#0B1930] text-white">
                <p className="text-xs text-[#65B9E8] font-semibold uppercase tracking-wider">Current Plan</p>
                <p className="text-2xl font-bold mt-1">{clinic.subscriptionPlanName}</p>
                <p className="text-sm text-[#8492A6] mt-1">
                  {sub ? formatCurrency(sub.billingAmount) : '—'} • Status: {sub?.status || clinic.status}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs pt-4 border-t border-white/10">
                  <div>
                    <p className="text-[#8492A6]">Start Date</p>
                    <p className="font-semibold mt-0.5">{formatDate(clinic.subscriptionStartDate)}</p>
                  </div>
                  <div>
                    <p className="text-[#8492A6]">Expiry Date</p>
                    <p className="font-semibold mt-0.5">{formatDate(clinic.subscriptionExpiryDate)}</p>
                  </div>
                </div>
              </div>
              <div className="p-5 rounded-[14px] border border-[#E7ECF2] flex flex-col justify-between">
                <div>
                  <h4 className="font-semibold text-[#0B1930]">Manage Subscription</h4>
                  <p className="text-xs text-[#8492A6] mt-1">
                    Navigate to Subscription Management to upgrade, renew, cancel, or send a renewal reminder to this clinic.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Button variant="primary" size="sm" onClick={() => navigate('/subscriptions/active')}>
                    Active Subscriptions
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => navigate('/subscriptions/plans')}>
                    View Plans
                  </Button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            clinicTxns.length === 0 ? (
              <p className="text-sm text-[#8492A6] py-6 text-center">No transactions recorded for this clinic yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F7F9FC] border-b border-[#E7ECF2] text-xs uppercase text-[#8492A6]">
                      <th className="px-4 py-3">Transaction ID</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7ECF2]">
                    {clinicTxns.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => navigate(`/revenue/transactions/${t.id}`)}
                        className="hover:bg-[#F7F9FC] cursor-pointer"
                      >
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#142B4A]">{t.id}</td>
                        <td className="px-4 py-3">{t.planName}</td>
                        <td className="px-4 py-3">{formatDate(t.paymentDate)}</td>
                        <td className="px-4 py-3 text-[#8492A6]">{t.paymentMethod}</td>
                        <td className="px-4 py-3 font-semibold text-[#0B1930]">{formatCurrency(t.amount)}</td>
                        <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {activeTab === 'documents' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(clinic.documents || []).map((d) => (
                <div key={d.id} className="p-4 rounded-[12px] border border-[#E7ECF2] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0B1930]">{d.name}</p>
                    <p className="text-xs text-[#8492A6] font-mono mt-0.5">{d.fileName}</p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'activity' && (
            <div className="space-y-3">
              {(clinic.activityHistory || []).map((h, idx) => (
                <div key={idx} className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-[#65B9E8] shrink-0" />
                  <div>
                    <p className="text-[#172B4D] font-medium">{h.action}</p>
                    <p className="text-xs text-[#8492A6]">{h.date} • By {h.actor}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
