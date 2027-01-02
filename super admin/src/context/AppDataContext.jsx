import { createContext, useCallback, useMemo, useContext, useEffect, useRef, useState } from 'react';
import { adminApi, getAdminTokens } from '../services/api';
import { NotificationContext } from './NotificationContext';
import { AuthContext } from './AuthContext';

export const AppDataContext = createContext(null);

const DEFAULT_PLATFORM_SETTINGS = {
  platformName: 'ZhanX DentalCare SaaS',
  supportEmail: 'support@dentflow.in',
  defaultTrialDays: 30,
  autoExpireTrials: true,
  gracePeriodDays: 3,
  suspendAfterGrace: false,
  gstPercentage: 18,
  demoModeNotice: false,
};

export function AppDataProvider({ children }) {
  const notif = useContext(NotificationContext);
  const auth = useContext(AuthContext);
  const isAuthenticated = Boolean(auth?.isAuthenticated);

  const [requests, setRequests] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [plans, setPlans] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [members, setMembers] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [importExportLogs, setImportExportLogs] = useState([]);
  const [platformSettings, setPlatformSettings] = useState(DEFAULT_PLATFORM_SETTINGS);
  const [platformSummary, setPlatformSummary] = useState({
    totalClinics: 0,
    totalPatients: 0,
    totalAppointments: 0,
    totalDoctors: 0,
    totalMembers: 0,
    totalClinicRevenue: 0,
  });
  const [systemHealth, setSystemHealth] = useState(null);
  const [loading, setLoading] = useState(false);
  const inFlightRef = useRef(false);

  const refreshData = useCallback(async ({ silent = false } = {}) => {
    const { accessToken } = getAdminTokens();
    if (!accessToken || inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) setLoading(true);
    try {
      const res = await adminApi.bootstrap();
      const d = res?.data;
      if (!d) return;
      setRequests(Array.isArray(d.requests) ? d.requests : []);
      setClinics(Array.isArray(d.clinics) ? d.clinics : []);
      setPlans(Array.isArray(d.plans) ? d.plans : []);
      setSubscriptions(Array.isArray(d.subscriptions) ? d.subscriptions : []);
      setTransactions(Array.isArray(d.transactions) ? d.transactions : []);
      setMembers(Array.isArray(d.members) ? d.members : []);
      setTickets(Array.isArray(d.tickets) ? d.tickets : []);
      setActivityLogs(Array.isArray(d.activityLogs) ? d.activityLogs : []);
      setImportExportLogs(Array.isArray(d.importExportLogs) ? d.importExportLogs : []);
      if (d.platformSettings && Object.keys(d.platformSettings).length) {
        setPlatformSettings((prev) => ({ ...prev, ...d.platformSettings }));
      }
      if (d.platformSummary) {
        setPlatformSummary(d.platformSummary);
      }
      if (d.systemHealth) {
        setSystemHealth(d.systemHealth);
      }
    } catch (err) {
      if (!silent) {
        notif?.showToast(err.message || 'Failed to load live platform data.', 'error');
      }
    } finally {
      inFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  }, [notif]);

  // Hydrate whenever auth state becomes authenticated; clear on logout
  useEffect(() => {
    if (isAuthenticated) {
      refreshData();
    } else {
      setRequests([]);
      setClinics([]);
      setPlans([]);
      setSubscriptions([]);
      setTransactions([]);
      setMembers([]);
      setTickets([]);
      setActivityLogs([]);
      setImportExportLogs([]);
      setPlatformSummary({
        totalClinics: 0,
        totalPatients: 0,
        totalAppointments: 0,
        totalDoctors: 0,
        totalMembers: 0,
        totalClinicRevenue: 0,
      });
    }
  }, [isAuthenticated, refreshData]);

  // Always auto-refresh live Super Admin data every 10s + on tab focus/visibility
  useEffect(() => {
    if (!isAuthenticated) return;
    const poll = () => {
      if (document.visibilityState === 'visible') {
        refreshData({ silent: true });
      }
    };
    const intervalId = setInterval(poll, 10000);
    window.addEventListener('focus', poll);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', poll);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [isAuthenticated, refreshData]);

  // ---- Clinic Requests & Document Verification ----
  const verifyRequestDocument = useCallback(
    async (requestId, docId, status, remarks = '') => {
      try {
        await adminApi.verifyRequestDocument(requestId, docId, status, remarks);
        await refreshData();
        notif?.showToast(`Document marked as ${status}.`, status === 'Rejected' ? 'warning' : 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to update document status.', 'error');
      }
    },
    [refreshData, notif]
  );

  const updateRequestStatus = useCallback(
    async (requestId, status, reason = '') => {
      try {
        await adminApi.updateRequestStatus(requestId, status, reason);
        await refreshData();
        notif?.showToast(`Request ${requestId} updated to ${status}.`, 'info');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to update request status.', 'error');
      }
    },
    [refreshData, notif]
  );

  const approveClinicRequest = useCallback(
    async (requestId) => {
      try {
        const res = await adminApi.approveRequest(requestId);
        const newClinicId = res?.data?.clinicId;
        await refreshData();
        notif?.pushNotification({
          title: 'Clinic Request Approved',
          message: `Assigned Clinic ID ${newClinicId} and started Free Trial.`,
          category: 'Clinic Approval Updates',
          link: `/clinics/${newClinicId}`,
        });
        notif?.showToast(`Clinic approved! Clinic ID: ${newClinicId}.`, 'success');
        return newClinicId;
      } catch (err) {
        notif?.showToast(err.message || 'Failed to approve clinic request.', 'error');
        return null;
      }
    },
    [refreshData, notif]
  );

  // ---- Clinics Management ----
  const updateClinic = useCallback(
    async (clinicId, patch) => {
      try {
        await adminApi.updateClinic(clinicId, patch);
        await refreshData();
        notif?.showToast(`Clinic ${clinicId} updated successfully.`, 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to update clinic.', 'error');
      }
    },
    [refreshData, notif]
  );

  const changeClinicStatus = useCallback(
    async (clinicId, newStatus) => {
      try {
        await adminApi.updateClinic(clinicId, { status: newStatus });
        await refreshData();
        notif?.showToast(`Clinic status set to ${newStatus}.`, 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to change clinic status.', 'error');
      }
    },
    [refreshData, notif]
  );

  // ---- Subscription Plans ----
  const createPlan = useCallback(
    async (planData) => {
      try {
        const res = await adminApi.createPlan(planData);
        await refreshData();
        notif?.showToast(`Plan "${planData.name}" created.`, 'success');
        return res?.data;
      } catch (err) {
        notif?.showToast(err.message || 'Failed to create plan.', 'error');
        return null;
      }
    },
    [refreshData, notif]
  );

  const updatePlan = useCallback(
    async (planId, patch) => {
      try {
        await adminApi.updatePlan(planId, patch);
        await refreshData();
        notif?.showToast('Subscription plan updated.', 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to update plan.', 'error');
      }
    },
    [refreshData, notif]
  );

  const deletePlan = useCallback(
    async (planId) => {
      try {
        await adminApi.deletePlan(planId);
        await refreshData();
        notif?.showToast('Subscription plan deleted.', 'success');
        return true;
      } catch (err) {
        notif?.showToast(err.message || 'Failed to delete plan.', 'error');
        return false;
      }
    },
    [refreshData, notif]
  );

  // ---- Subscriptions Actions ----
  const extendSubscription = useCallback(
    async (subscriptionId, days = 14) => {
      try {
        await adminApi.extendSubscription(subscriptionId, days);
        await refreshData();
        notif?.showToast(`Subscription extended by ${days} days.`, 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to extend subscription.', 'error');
      }
    },
    [refreshData, notif]
  );

  const upgradeOrRenewSubscription = useCallback(
    async (subscriptionId, planId, paymentMethod = 'UPI AutoPay') => {
      try {
        const res = await adminApi.renewSubscription(subscriptionId, planId, paymentMethod);
        await refreshData();
        const txn = res?.data?.transaction;
        if (txn) {
          notif?.pushNotification({
            title: 'Payment Recorded',
            message: `${txn.clinicName} paid ₹${Number(txn.amount).toLocaleString('en-IN')} for ${txn.planName}.`,
            category: 'Successful Payments',
            link: `/revenue/transactions/${txn.id}`,
          });
        }
        notif?.showToast('Subscription updated successfully!', 'success');
        return true;
      } catch (err) {
        notif?.showToast(err.message || 'Failed to renew/upgrade subscription.', 'error');
        return false;
      }
    },
    [refreshData, notif]
  );

  const cancelSubscription = useCallback(
    async (subscriptionId) => {
      try {
        await adminApi.cancelSubscription(subscriptionId);
        await refreshData();
        notif?.showToast(`Subscription ${subscriptionId} cancelled.`, 'warning');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to cancel subscription.', 'error');
      }
    },
    [refreshData, notif]
  );

  // ---- Transactions Import / Export ----
  const importTransactions = useCallback(
    async (records) => {
      try {
        const res = await adminApi.importTransactions(records);
        const count = res?.data?.importedCount || 0;
        await refreshData();
        notif?.showToast(`Imported ${count} new transaction(s).`, 'success');
        return count;
      } catch (err) {
        notif?.showToast(err.message || 'Failed to import transactions.', 'error');
        return 0;
      }
    },
    [refreshData, notif]
  );

  const logExportActivity = useCallback(
    async ({ format, reportType, dateRange, recordsCount }) => {
      try {
        await adminApi.logImportExport({ type: 'Export', format, reportType, dateRange, recordsCount });
        await refreshData();
      } catch {
        // non-blocking log
      }
    },
    [refreshData]
  );

  // ---- Members & Permissions ----
  const addMember = useCallback(
    async (data) => {
      try {
        const res = await adminApi.createMember(data);
        await refreshData();
        notif?.showToast(`Member ${data.name} added.`, 'success');
        return res?.data;
      } catch (err) {
        notif?.showToast(err.message || 'Failed to add member.', 'error');
        return null;
      }
    },
    [refreshData, notif]
  );

  const updateMember = useCallback(
    async (memberId, patch) => {
      try {
        await adminApi.updateMember(memberId, patch);
        await refreshData();
        notif?.showToast('Member details updated.', 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to update member.', 'error');
      }
    },
    [refreshData, notif]
  );

  const deleteMember = useCallback(
    async (memberId) => {
      try {
        await adminApi.deleteMember(memberId);
        await refreshData();
        notif?.showToast('Member removed.', 'info');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to remove member.', 'error');
      }
    },
    [refreshData, notif]
  );

  const updateMemberPermissions = useCallback(
    async (memberId, newPermissions) => {
      try {
        await adminApi.updateMember(memberId, { permissions: newPermissions });
        await refreshData();
        notif?.showToast('Role permissions saved and applied immediately.', 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to save permissions.', 'error');
      }
    },
    [refreshData, notif]
  );

  // ---- Support Tickets ----
  const replyToTicket = useCallback(
    async (ticketId, { text, isInternal = false }) => {
      try {
        await adminApi.replyTicket(ticketId, text, isInternal);
        await refreshData();
        notif?.showToast(isInternal ? 'Internal note added.' : 'Reply sent to clinic.', 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to send reply.', 'error');
      }
    },
    [refreshData, notif]
  );

  const updateTicket = useCallback(
    async (ticketId, patch) => {
      try {
        await adminApi.updateTicket(ticketId, patch);
        await refreshData();
        notif?.showToast(`Ticket ${ticketId} updated.`, 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to update ticket.', 'error');
      }
    },
    [refreshData, notif]
  );

  const deleteTicket = useCallback(
    async (ticketId) => {
      try {
        await adminApi.deleteTicket(ticketId);
        await refreshData();
        notif?.showToast(`Ticket ${ticketId} deleted.`, 'info');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to delete ticket.', 'error');
      }
    },
    [refreshData, notif]
  );

  const sendReminderDemo = useCallback(
    (clinicName, kind = 'renewal') => {
      notif?.pushNotification({
        title: 'Reminder Queued',
        message: `${kind === 'trial' ? 'Free trial expiry' : 'Subscription renewal'} reminder queued for ${clinicName}.`,
        category: 'Subscription Expiry',
        link: '/subscriptions/active',
      });
      notif?.showToast(`Reminder logged for ${clinicName}.`, 'info');
    },
    [notif]
  );

  const updatePlatformSettings = useCallback(
    async (patch) => {
      try {
        const res = await adminApi.updateSettings(patch);
        setPlatformSettings((prev) => ({ ...prev, ...(res?.data || patch) }));
        notif?.showToast('Platform settings saved to database.', 'success');
      } catch (err) {
        notif?.showToast(err.message || 'Failed to save platform settings.', 'error');
      }
    },
    [notif]
  );

  const runExpiryCheck = useCallback(async () => {
    try {
      const res = await adminApi.runExpiryCheck();
      const d = res?.data || {};
      await refreshData();
      notif?.showToast(
        `Expiry check done: ${d.warned?.length || 0} expiring soon, ${d.expired?.length || 0} marked Expired.`,
        d.expired?.length > 0 ? 'warning' : 'success'
      );
      return d;
    } catch (err) {
      notif?.showToast(err.message || 'Expiry check failed.', 'error');
      return null;
    }
  }, [refreshData, notif]);

  const resetDemoData = useCallback(() => {
    refreshData();
    notif?.showToast('Refreshed live data from database.', 'info');
  }, [refreshData, notif]);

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
      platformSummary,
      systemHealth,
      loading,
      refreshData,
      runExpiryCheck,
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
      platformSummary,
      systemHealth,
      loading,
      refreshData,
      runExpiryCheck,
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
