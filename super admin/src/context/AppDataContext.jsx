import { createContext, useCallback, useMemo, useContext, useEffect } from 'react';
import { adminApi, getAdminTokens } from '../services/api';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { initialClinicRequests, initialClinics } from '../data/mockClinics';
import { initialPlans, initialSubscriptions } from '../data/mockSubscriptions';
import { initialTransactions } from '../data/mockTransactions';
import { initialMembers } from '../data/mockMembers';
import { initialTickets } from '../data/mockTickets';
import {
  buildApprovedClinicRecord,
  computeOverallDocStatus,
} from '../services/clinicService';
import {
  calculateExtendedExpiry,
  calculateRenewedDates,
  hasActiveSubscriptionsForPlan,
} from '../services/subscriptionService';
import { generateNextMemberId } from '../services/memberService';
import { REFERENCE_TODAY } from '../utils/dateUtils';
import { NotificationContext } from './NotificationContext';

export const AppDataContext = createContext(null);

const INITIAL_ACTIVITY_LOG = [
  {
    id: 'ACT-1',
    date: '2026-12-24 09:05',
    actor: 'System',
    module: 'Clinics',
    action: 'New clinic request REQ-2044 submitted by Metro Dental & Implant Center.',
  },
  {
    id: 'ACT-2',
    date: '2026-12-24 08:30',
    actor: 'System',
    module: 'Revenue',
    action: 'Recorded payment TXN-9018 (₹24,999) from Apollo White Dental Care.',
  },
  {
    id: 'ACT-3',
    date: '2026-12-17 15:45',
    actor: 'Dr. Arvind Krishnan',
    module: 'Clinics',
    action: 'Approved Lotus Oral Care & Aesthetics (CLN-1012) and started 1-month trial.',
  },
  {
    id: 'ACT-4',
    date: '2026-12-15 17:00',
    actor: 'Dr. Arvind Krishnan',
    module: 'Clinics',
    action: 'Suspended Crestline Dental Care (CLN-1013) pending compliance audit.',
  },
];

const INITIAL_IMPORT_EXPORT_LOGS = [
  {
    id: 'IE-101',
    type: 'Export',
    format: 'CSV',
    reportType: 'Transaction History',
    dateRange: '01 Jul 2026 - 24 Dec 2026',
    recordsCount: 15,
    status: 'Completed',
    createdAt: '2026-12-23 14:20',
    actor: 'Dr. Arvind Krishnan',
  },
  {
    id: 'IE-102',
    type: 'Export',
    format: 'Excel',
    reportType: 'Revenue Summary by Plan',
    dateRange: '01 Jan 2026 - 24 Dec 2026',
    recordsCount: 4,
    status: 'Completed',
    createdAt: '2026-12-19 11:05',
    actor: 'Rohan Deshpande',
  },
];

const INITIAL_PLATFORM_SETTINGS = {
  platformName: 'DentFlow SaaS',
  supportEmail: 'support@dentflow.in',
  defaultTrialDays: 30,
  autoExpireTrials: true,
  gracePeriodDays: 3,
  suspendAfterGrace: false,
  gstPercentage: 18,
  demoModeNotice: true,
};

function nowStamp() {
  const d = new Date();
  return `${REFERENCE_TODAY} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

export function AppDataProvider({ children }) {
  const notif = useContext(NotificationContext);
  const [requests, setRequests] = useLocalStorage('dentflow_requests_v1', initialClinicRequests);
  const [clinics, setClinics] = useLocalStorage('dentflow_clinics_v1', initialClinics);
  const [plans, setPlans] = useLocalStorage('dentflow_plans_v1', initialPlans);
  const [subscriptions, setSubscriptions] = useLocalStorage(
    'dentflow_subscriptions_v1',
    initialSubscriptions
  );
  const [transactions, setTransactions] = useLocalStorage(
    'dentflow_transactions_v1',
    initialTransactions
  );
  const [members, setMembers] = useLocalStorage('dentflow_members_v1', initialMembers);
  const [tickets, setTickets] = useLocalStorage('dentflow_tickets_v1', initialTickets);
  const [activityLogs, setActivityLogs] = useLocalStorage(
    'dentflow_activity_v1',
    INITIAL_ACTIVITY_LOG
  );
  const [importExportLogs, setImportExportLogs] = useLocalStorage(
    'dentflow_ie_logs_v1',
    INITIAL_IMPORT_EXPORT_LOGS
  );
  const [platformSettings, setPlatformSettings] = useLocalStorage(
    'dentflow_platform_settings_v1',
    INITIAL_PLATFORM_SETTINGS
  );

  // Hydrate Super Admin state from PostgreSQL backend when authenticated
  useEffect(() => {
    const { accessToken } = getAdminTokens();
    if (!accessToken) return;
    adminApi
      .bootstrap()
      .then((res) => {
        const d = res?.data;
        if (!d) return;
        if (Array.isArray(d.requests)) setRequests(d.requests);
        if (Array.isArray(d.clinics)) setClinics(d.clinics);
        if (Array.isArray(d.plans)) setPlans(d.plans);
        if (Array.isArray(d.subscriptions)) setSubscriptions(d.subscriptions);
        if (Array.isArray(d.transactions)) setTransactions(d.transactions);
        if (Array.isArray(d.members) && d.members.length) setMembers(d.members);
        if (Array.isArray(d.tickets)) setTickets(d.tickets);
        if (Array.isArray(d.activityLogs)) setActivityLogs(d.activityLogs);
        if (Array.isArray(d.importExportLogs)) setImportExportLogs(d.importExportLogs);
        if (d.platformSettings && Object.keys(d.platformSettings).length) {
          setPlatformSettings((prev) => ({ ...prev, ...d.platformSettings }));
        }
      })
      .catch(() => {
        // Keep cached state if backend unreachable
      });
  }, [
    setRequests,
    setClinics,
    setPlans,
    setSubscriptions,
    setTransactions,
    setMembers,
    setTickets,
    setActivityLogs,
    setImportExportLogs,
    setPlatformSettings,
  ]);

  const addLog = useCallback(
    (module, action, actor = 'Super Admin') => {
      setActivityLogs((prev) => [
        { id: `ACT-${Date.now()}`, date: nowStamp(), actor, module, action },
        ...prev.slice(0, 99),
      ]);
    },
    [setActivityLogs]
  );

  // ---- Clinic Requests & Document Verification ----
  const verifyRequestDocument = useCallback(
    (requestId, docId, status, remarks = '', actor = 'Super Admin') => {
      setRequests((prev) =>
        prev.map((req) => {
          if (req.id !== requestId) return req;
          const updatedDocs = req.documents.map((d) =>
            d.id === docId ? { ...d, status, remarks: remarks !== '' ? remarks : d.remarks } : d
          );
          const overall = computeOverallDocStatus(updatedDocs);
          return {
            ...req,
            documents: updatedDocs,
            documentsStatus: overall,
            history: [
              { date: nowStamp(), action: `Document ${docId} marked ${status}`, by: actor },
              ...(req.history || []),
            ],
          };
        })
      );
      addLog('Clinics', `Updated document ${docId} on ${requestId} to ${status}.`, actor);
      notif?.showToast(`Document marked as ${status}.`, status === 'Rejected' ? 'warning' : 'success');
    },
    [setRequests, addLog, notif]
  );

  const updateRequestStatus = useCallback(
    (requestId, status, reason = '', actor = 'Super Admin') => {
      setRequests((prev) =>
        prev.map((req) => {
          if (req.id !== requestId) return req;
          return {
            ...req,
            requestStatus: status,
            rejectionReason: status === 'Rejected' ? reason : req.rejectionReason,
            history: [
              {
                date: nowStamp(),
                action: reason ? `Status changed to ${status}: ${reason}` : `Status changed to ${status}`,
                by: actor,
              },
              ...(req.history || []),
            ],
          };
        })
      );
      addLog('Clinics', `Request ${requestId} status updated to ${status}.`, actor);
      notif?.showToast(`Request ${requestId} updated to ${status}.`, 'info');
    },
    [setRequests, addLog, notif]
  );

  const approveClinicRequest = useCallback(
    (requestId, actor = 'Super Admin') => {
      const target = requests.find((r) => r.id === requestId);
      if (!target) return null;
      if (target.requestStatus === 'Approved') {
        notif?.showToast('Clinic request is already approved.', 'warning');
        return null;
      }

      const { clinic, subscription, newClinicId, startDate, expiryDate } =
        buildApprovedClinicRecord(target, clinics, platformSettings.defaultTrialDays || 30);

      setClinics((prev) => [clinic, ...prev]);
      setSubscriptions((prev) => [subscription, ...prev]);
      setRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                clinicId: newClinicId,
                requestStatus: 'Approved',
                documentsStatus: 'Verified',
                documents: r.documents.map((d) => ({ ...d, status: 'Verified' })),
                history: [
                  {
                    date: nowStamp(),
                    action: `Approved — assigned ${newClinicId} & started trial (${startDate} to ${expiryDate})`,
                    by: actor,
                  },
                  ...(r.history || []),
                ],
              }
            : r
        )
      );

      addLog(
        'Clinics',
        `Approved ${target.clinicName} (${newClinicId}) with ${platformSettings.defaultTrialDays}-day free trial.`,
        actor
      );
      notif?.pushNotification({
        title: 'Clinic Request Approved (Demo)',
        message: `${target.clinicName} assigned ID ${newClinicId}. Trial active until ${expiryDate}.`,
        category: 'Clinic Approval Updates',
        link: `/clinics/${newClinicId}`,
      });
      notif?.showToast(
        `${target.clinicName} approved! Clinic ID: ${newClinicId}. (Approval notification simulated)`,
        'success'
      );
      return newClinicId;
    },
    [requests, clinics, platformSettings.defaultTrialDays, setClinics, setSubscriptions, setRequests, addLog, notif]
  );

  // ---- Clinics Management ----
  const updateClinic = useCallback(
    (clinicId, patch, actor = 'Super Admin') => {
      setClinics((prev) =>
        prev.map((c) =>
          c.id === clinicId
            ? {
                ...c,
                ...patch,
                activityHistory: [
                  { date: nowStamp(), action: 'Clinic profile information updated', actor },
                  ...(c.activityHistory || []),
                ],
              }
            : c
        )
      );
      addLog('Clinics', `Updated clinic information for ${clinicId}.`, actor);
      notif?.showToast(`Clinic ${clinicId} updated successfully.`, 'success');
    },
    [setClinics, addLog, notif]
  );

  const changeClinicStatus = useCallback(
    (clinicId, newStatus, actor = 'Super Admin') => {
      setClinics((prev) =>
        prev.map((c) =>
          c.id === clinicId
            ? {
                ...c,
                status: newStatus,
                activityHistory: [
                  { date: nowStamp(), action: `Clinic status changed to ${newStatus}`, actor },
                  ...(c.activityHistory || []),
                ],
              }
            : c
        )
      );
      addLog('Clinics', `Clinic ${clinicId} status changed to ${newStatus}.`, actor);
      notif?.showToast(`Clinic status set to ${newStatus}.`, 'success');
    },
    [setClinics, addLog, notif]
  );

  // ---- Subscription Plans ----
  const createPlan = useCallback(
    (planData, actor = 'Super Admin') => {
      const id = `PLAN-${planData.name.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}-${Date.now().toString().slice(-3)}`;
      const newPlan = {
        ...planData,
        id,
        price: Number(planData.price),
        durationMonths: Number(planData.durationMonths),
        createdAt: REFERENCE_TODAY,
        updatedAt: REFERENCE_TODAY,
      };
      setPlans((prev) => [...prev, newPlan]);
      addLog('Subscriptions', `Created new plan: ${newPlan.name}.`, actor);
      notif?.showToast(`Plan "${newPlan.name}" created.`, 'success');
      return newPlan;
    },
    [setPlans, addLog, notif]
  );

  const updatePlan = useCallback(
    (planId, patch, actor = 'Super Admin') => {
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                ...patch,
                price: patch.price !== undefined ? Number(patch.price) : p.price,
                durationMonths:
                  patch.durationMonths !== undefined ? Number(patch.durationMonths) : p.durationMonths,
                updatedAt: REFERENCE_TODAY,
              }
            : p
        )
      );
      addLog('Subscriptions', `Updated subscription plan ${planId}.`, actor);
      notif?.showToast('Subscription plan updated.', 'success');
    },
    [setPlans, addLog, notif]
  );

  const deletePlan = useCallback(
    (planId, actor = 'Super Admin') => {
      if (hasActiveSubscriptionsForPlan(subscriptions, planId)) {
        notif?.showToast(
          'Cannot delete a plan with active or trial subscriptions. Deactivate it instead.',
          'error'
        );
        return false;
      }
      setPlans((prev) => prev.filter((p) => p.id !== planId));
      addLog('Subscriptions', `Deleted subscription plan ${planId}.`, actor);
      notif?.showToast('Subscription plan deleted.', 'success');
      return true;
    },
    [subscriptions, setPlans, addLog, notif]
  );

  // ---- Subscriptions Actions ----
  const extendSubscription = useCallback(
    (subscriptionId, days = 14, actor = 'Super Admin') => {
      let targetClinicId = null;
      let newExpiry = null;
      setSubscriptions((prev) =>
        prev.map((s) => {
          if (s.id !== subscriptionId) return s;
          targetClinicId = s.clinicId;
          newExpiry = calculateExtendedExpiry(s.expiryDate, days);
          return {
            ...s,
            expiryDate: newExpiry,
            status: s.planId === 'PLAN-TRIAL' ? 'Free Trial' : 'Active',
          };
        })
      );
      if (targetClinicId && newExpiry) {
        setClinics((prev) =>
          prev.map((c) =>
            c.id === targetClinicId
              ? {
                  ...c,
                  subscriptionExpiryDate: newExpiry,
                  status: c.subscriptionPlanId === 'PLAN-TRIAL' ? 'Free Trial' : 'Active',
                  activityHistory: [
                    { date: nowStamp(), action: `Subscription extended by ${days} days to ${newExpiry}`, actor },
                    ...(c.activityHistory || []),
                  ],
                }
              : c
          )
        );
      }
      addLog('Subscriptions', `Extended ${subscriptionId} by ${days} days.`, actor);
      notif?.showToast(`Subscription extended by ${days} days.`, 'success');
    },
    [setSubscriptions, setClinics, addLog, notif]
  );

  const upgradeOrRenewSubscription = useCallback(
    (subscriptionId, planId, paymentMethod = 'UPI AutoPay', actor = 'Super Admin') => {
      const plan = plans.find((p) => p.id === planId);
      const sub = subscriptions.find((s) => s.id === subscriptionId);
      if (!plan || !sub) return false;

      const { startDate, expiryDate } = calculateRenewedDates(plan.durationMonths);
      const isTrial = plan.id === 'PLAN-TRIAL' || plan.price === 0;
      const newStatus = isTrial ? 'Free Trial' : 'Active';

      setSubscriptions((prev) =>
        prev.map((s) =>
          s.id === subscriptionId
            ? {
                ...s,
                planId: plan.id,
                planName: plan.name,
                billingAmount: plan.price,
                startDate,
                expiryDate,
                paymentStatus: isTrial ? 'Free' : 'Paid',
                status: newStatus,
              }
            : s
        )
      );

      setClinics((prev) =>
        prev.map((c) =>
          c.id === sub.clinicId
            ? {
                ...c,
                subscriptionPlanId: plan.id,
                subscriptionPlanName: plan.name,
                subscriptionStartDate: startDate,
                subscriptionExpiryDate: expiryDate,
                status: newStatus,
                activityHistory: [
                  {
                    date: nowStamp(),
                    action: `Switched/renewed plan to ${plan.name} (${startDate} – ${expiryDate})`,
                    actor,
                  },
                  ...(c.activityHistory || []),
                ],
              }
            : c
        )
      );

      if (!isTrial && plan.price > 0) {
        const txnId = `TXN-${9019 + transactions.length}`;
        const gstAmount = Math.round(plan.price - plan.price / (1 + (platformSettings.gstPercentage || 18) / 100));
        const newTxn = {
          id: txnId,
          clinicId: sub.clinicId,
          clinicName: sub.clinicName,
          planId: plan.id,
          planName: plan.name,
          paymentDate: startDate,
          paymentMethod,
          amount: plan.price,
          status: 'Successful',
          invoiceNo: `INV-2026-${9019 + transactions.length}`,
          gstAmount,
          notes: `${plan.name} subscription renewal/upgrade (demo payment recorded)`,
        };
        setTransactions((prev) => [newTxn, ...prev]);
        notif?.pushNotification({
          title: 'Payment Recorded (Demo)',
          message: `${sub.clinicName} paid ₹${plan.price.toLocaleString('en-IN')} for ${plan.name} (${txnId}).`,
          category: 'Successful Payments',
          link: `/revenue/transactions/${txnId}`,
        });
      }

      addLog('Subscriptions', `${sub.clinicName} renewed/upgraded to ${plan.name}.`, actor);
      notif?.showToast(`${sub.clinicName} updated to ${plan.name} plan!`, 'success');
      return true;
    },
    [
      plans,
      subscriptions,
      transactions.length,
      platformSettings.gstPercentage,
      setSubscriptions,
      setClinics,
      setTransactions,
      addLog,
      notif,
    ]
  );

  const cancelSubscription = useCallback(
    (subscriptionId, actor = 'Super Admin') => {
      const sub = subscriptions.find((s) => s.id === subscriptionId);
      if (!sub) return;
      setSubscriptions((prev) =>
        prev.map((s) =>
          s.id === subscriptionId ? { ...s, status: 'Expired', paymentStatus: 'Cancelled' } : s
        )
      );
      setClinics((prev) =>
        prev.map((c) =>
          c.id === sub.clinicId ? { ...c, status: 'Expired' } : c
        )
      );
      addLog('Subscriptions', `Cancelled subscription ${subscriptionId} (${sub.clinicName}).`, actor);
      notif?.showToast(`Subscription ${subscriptionId} cancelled.`, 'warning');
    },
    [subscriptions, setSubscriptions, setClinics, addLog, notif]
  );

  // ---- Transactions Import/Export ----
  const importTransactions = useCallback(
    (records, actor = 'Super Admin') => {
      const existingIds = new Set(transactions.map((t) => t.id));
      const newOnes = records
        .filter((r) => r.id && !existingIds.has(r.id))
        .map((r) => ({
          id: r.id,
          clinicId: r.clinicId || 'CLN-1001',
          clinicName: r.clinicName || 'Imported Clinic',
          planId: r.planId || 'PLAN-MONTHLY',
          planName: r.planName || 'Monthly',
          paymentDate: r.paymentDate || REFERENCE_TODAY,
          paymentMethod: r.paymentMethod || 'Imported',
          amount: Number(r.amount) || 0,
          status: r.status || 'Successful',
          invoiceNo: r.invoiceNo || `INV-IMP-${r.id}`,
          gstAmount: Math.round((Number(r.amount) || 0) * 0.1525),
          notes: 'Imported via CSV',
        }));

      if (newOnes.length > 0) {
        setTransactions((prev) => [...newOnes, ...prev]);
      }

      setImportExportLogs((prev) => [
        {
          id: `IE-${Date.now().toString().slice(-4)}`,
          type: 'Import',
          format: 'CSV',
          reportType: 'Transaction History',
          dateRange: 'Uploaded File',
          recordsCount: newOnes.length,
          status: 'Completed',
          createdAt: nowStamp(),
          actor,
        },
        ...prev,
      ]);

      addLog('Revenue', `Imported ${newOnes.length} transaction records.`, actor);
      notif?.showToast(`Imported ${newOnes.length} new transaction(s).`, 'success');
      return newOnes.length;
    },
    [transactions, setTransactions, setImportExportLogs, addLog, notif]
  );

  const logExportActivity = useCallback(
    ({ format, reportType, dateRange, recordsCount }, actor = 'Super Admin') => {
      setImportExportLogs((prev) => [
        {
          id: `IE-${Date.now().toString().slice(-4)}`,
          type: 'Export',
          format,
          reportType,
          dateRange,
          recordsCount,
          status: 'Completed',
          createdAt: nowStamp(),
          actor,
        },
        ...prev,
      ]);
      addLog('Revenue', `Exported ${reportType} as ${format} (${recordsCount} rows).`, actor);
    },
    [setImportExportLogs, addLog]
  );

  // ---- Members & Permissions ----
  const addMember = useCallback(
    (data, actor = 'Super Admin') => {
      const id = generateNextMemberId(members);
      const newMember = {
        ...data,
        id,
        joinedDate: REFERENCE_TODAY,
        status: data.status || 'Active',
      };
      setMembers((prev) => [...prev, newMember]);
      addLog('Members', `Added team member ${newMember.name} (${newMember.role}).`, actor);
      notif?.showToast(`Member ${newMember.name} added.`, 'success');
      return newMember;
    },
    [members, setMembers, addLog, notif]
  );

  const updateMember = useCallback(
    (memberId, patch, actor = 'Super Admin') => {
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, ...patch } : m))
      );
      addLog('Members', `Updated member ${memberId}.`, actor);
      notif?.showToast('Member details updated.', 'success');
    },
    [setMembers, addLog, notif]
  );

  const deleteMember = useCallback(
    (memberId, actor = 'Super Admin') => {
      const target = members.find((m) => m.id === memberId);
      if (target?.role === 'Super Admin') {
        notif?.showToast('Cannot delete the primary Super Admin account.', 'error');
        return;
      }
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      addLog('Members', `Removed member ${target?.name || memberId}.`, actor);
      notif?.showToast('Member removed.', 'info');
    },
    [members, setMembers, addLog, notif]
  );

  const updateMemberPermissions = useCallback(
    (memberId, newPermissions, actor = 'Super Admin') => {
      setMembers((prev) =>
        prev.map((m) => {
          if (m.id !== memberId) return m;
          // Guard: never allow changing a Super Admin's full permissions away or self-escalating
          if (m.role === 'Super Admin') return m;
          return { ...m, permissions: { ...newPermissions } };
        })
      );
      addLog('Members', `Updated permissions for member ${memberId}.`, actor);
      notif?.showToast('Role permissions saved and applied immediately.', 'success');
    },
    [setMembers, addLog, notif]
  );

  // ---- Support Tickets ----
  const replyToTicket = useCallback(
    (ticketId, { text, isInternal = false, sender = 'Dr. Arvind Krishnan (Super Admin)' }) => {
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          return {
            ...t,
            status: !isInternal && t.status === 'New' ? 'In Progress' : t.status,
            messages: [
              ...(t.messages || []),
              {
                id: `MSG-${Date.now()}`,
                sender,
                role: 'admin',
                time: nowStamp(),
                text,
                isInternal,
              },
            ],
          };
        })
      );
      addLog('Support', `${isInternal ? 'Added internal note' : 'Replied'} on ticket ${ticketId}.`, sender);
      notif?.showToast(
        isInternal ? 'Internal note added.' : 'Reply sent to clinic (demo simulation).',
        'success'
      );
    },
    [setTickets, addLog, notif]
  );

  const updateTicket = useCallback(
    (ticketId, patch, actor = 'Super Admin') => {
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, ...patch } : t)));
      const parts = [];
      if (patch.status) parts.push(`status → ${patch.status}`);
      if (patch.priority) parts.push(`priority → ${patch.priority}`);
      if (patch.assignedTo) parts.push(`assigned → ${patch.assignedTo}`);
      addLog('Support', `Updated ${ticketId}: ${parts.join(', ')}.`, actor);
      notif?.showToast(`Ticket ${ticketId} updated.`, 'success');
    },
    [setTickets, addLog, notif]
  );

  const deleteTicket = useCallback(
    (ticketId, actor = 'Super Admin') => {
      setTickets((prev) => prev.filter((t) => t.id !== ticketId));
      addLog('Support', `Deleted support ticket ${ticketId}.`, actor);
      notif?.showToast(`Ticket ${ticketId} deleted.`, 'info');
    },
    [setTickets, addLog, notif]
  );

  const sendReminderDemo = useCallback(
    (clinicName, kind = 'renewal') => {
      notif?.pushNotification({
        title: `Reminder Logged (Demo)`,
        message: `${kind === 'trial' ? 'Free trial expiry' : 'Subscription renewal'} reminder queued for ${clinicName}.`,
        category: 'Subscription Expiry',
        link: '/subscriptions/trials',
      });
      notif?.showToast(`Reminder sent to ${clinicName} (demo mode — no real email sent).`, 'info');
    },
    [notif]
  );

  const updatePlatformSettings = useCallback(
    (patch) => {
      setPlatformSettings((prev) => ({ ...prev, ...patch }));
      addLog('Settings', 'Updated platform governance settings.', 'Super Admin');
      notif?.showToast('Platform settings saved.', 'success');
    },
    [setPlatformSettings, addLog, notif]
  );

  const resetDemoData = useCallback(() => {
    setRequests(initialClinicRequests);
    setClinics(initialClinics);
    setPlans(initialPlans);
    setSubscriptions(initialSubscriptions);
    setTransactions(initialTransactions);
    setMembers(initialMembers);
    setTickets(initialTickets);
    setActivityLogs(INITIAL_ACTIVITY_LOG);
    setImportExportLogs(INITIAL_IMPORT_EXPORT_LOGS);
    setPlatformSettings(INITIAL_PLATFORM_SETTINGS);
    notif?.showToast('Demo dataset reset to defaults.', 'info');
  }, [
    setRequests,
    setClinics,
    setPlans,
    setSubscriptions,
    setTransactions,
    setMembers,
    setTickets,
    setActivityLogs,
    setImportExportLogs,
    setPlatformSettings,
    notif,
  ]);

  const value = useMemo(
    () => ({
      requests,
      clinics,
      plans,
      subscriptions,
      transactions,
      members,
      tickets,
      activityLogs,
      importExportLogs,
      platformSettings,
      verifyRequestDocument,
      updateRequestStatus,
      approveClinicRequest,
      updateClinic,
      changeClinicStatus,
      createPlan,
      updatePlan,
      deletePlan,
      extendSubscription,
      upgradeOrRenewSubscription,
      cancelSubscription,
      importTransactions,
      logExportActivity,
      addMember,
      updateMember,
      deleteMember,
      updateMemberPermissions,
      replyToTicket,
      updateTicket,
      deleteTicket,
      sendReminderDemo,
      updatePlatformSettings,
      resetDemoData,
    }),
    [
      requests,
      clinics,
      plans,
      subscriptions,
      transactions,
      members,
      tickets,
      activityLogs,
      importExportLogs,
      platformSettings,
      verifyRequestDocument,
      updateRequestStatus,
      approveClinicRequest,
      updateClinic,
      changeClinicStatus,
      createPlan,
      updatePlan,
      deletePlan,
      extendSubscription,
      upgradeOrRenewSubscription,
      cancelSubscription,
      importTransactions,
      logExportActivity,
      addMember,
      updateMember,
      deleteMember,
      updateMemberPermissions,
      replyToTicket,
      updateTicket,
      deleteTicket,
      sendReminderDemo,
      updatePlatformSettings,
      resetDemoData,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}
