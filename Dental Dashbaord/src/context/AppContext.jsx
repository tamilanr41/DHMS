import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  DEFAULT_ROLE_PERMISSIONS,
  clonePermissions,
  getEffectivePermissions,
  hasPermission as checkPermission,
  canGrantPermission,
} from '../permissions/permissionsConfig';
import {
  INITIAL_CLINICS,
  INITIAL_STAFF,
  INITIAL_REGISTRATION_REQUESTS,
  INITIAL_PATIENTS,
  INITIAL_APPOINTMENTS,
  INITIAL_DENTAL_RECORDS,
  INITIAL_PRESCRIPTIONS,
  INITIAL_INVOICES,
  INITIAL_INVENTORY,
  INITIAL_SUBSCRIPTION,
  INITIAL_NOTIFICATIONS,
  INITIAL_AUDIT_LOGS,
} from '../data/mockData';
import { generateId, todayISO } from '../utils/formatters';
import { authService, clinicApi, setClinicTokens, getClinicTokens } from '../services/api';

const STORAGE_KEY = 'dentaflow_state_v1';

const AppContext = createContext(null);

function cleanText(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\bundefined\b/gi, '')
    .replace(/\bnull\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolvePersonName(obj = {}, fallback = 'Unnamed Patient') {
  const direct = cleanText(obj.name || obj.patientName || obj.fullName);
  if (direct) return direct;
  const combined = cleanText(`${obj.firstName || ''} ${obj.lastName || ''}`);
  return combined || fallback;
}

function splitPersonName(fullName, firstOverride = '', lastOverride = '') {
  const cleanFirst = cleanText(firstOverride);
  const cleanLast = cleanText(lastOverride);
  if (cleanFirst || cleanLast) {
    return { firstName: cleanFirst, lastName: cleanLast };
  }
  const parts = cleanText(fullName).split(' ').filter(Boolean);
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' ') || '',
  };
}

function sanitizePatientsList(list) {
  if (!Array.isArray(list)) return [];
  return list.map((p) => {
    const resolvedName = resolvePersonName(p, 'Unnamed Patient');
    const { firstName, lastName } = splitPersonName(resolvedName, p.firstName, p.lastName);
    return {
      ...p,
      firstName,
      lastName,
      name: resolvedName,
    };
  });
}

function sanitizeAppointmentsList(list) {
  if (!Array.isArray(list)) return [];
  return list.map((a) => ({
    ...a,
    patientName: resolvePersonName(a, 'Unnamed Patient'),
  }));
}

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...parsed,
        patients: parsed.patients ? sanitizePatientsList(parsed.patients) : undefined,
        appointments: parsed.appointments ? sanitizeAppointmentsList(parsed.appointments) : undefined,
      };
    }
  } catch {
    // Fallback to initial seed data
  }
  return null;
}

export function AppProvider({ children }) {
  const saved = useMemo(() => loadInitialState(), []);

  const [clinics, setClinics] = useState(saved?.clinics || INITIAL_CLINICS);
  const [staff, setStaff] = useState(saved?.staff || INITIAL_STAFF);
  const [registrationRequests, setRegistrationRequests] = useState(
    saved?.registrationRequests || INITIAL_REGISTRATION_REQUESTS
  );
  const [rolePermissions, setRolePermissions] = useState(
    saved?.rolePermissions || clonePermissions(DEFAULT_ROLE_PERMISSIONS)
  );
  const [patients, setPatients] = useState(
    saved?.patients || sanitizePatientsList(INITIAL_PATIENTS)
  );
  const [appointments, setAppointments] = useState(
    saved?.appointments || sanitizeAppointmentsList(INITIAL_APPOINTMENTS)
  );
  const [dentalRecords, setDentalRecords] = useState(saved?.dentalRecords || INITIAL_DENTAL_RECORDS);
  const [prescriptions, setPrescriptions] = useState(saved?.prescriptions || INITIAL_PRESCRIPTIONS);
  const [invoices, setInvoices] = useState(saved?.invoices || INITIAL_INVOICES);
  const [inventory, setInventory] = useState(saved?.inventory || INITIAL_INVENTORY);
  const [subscription, setSubscription] = useState(saved?.subscription || INITIAL_SUBSCRIPTION);
  const [notifications, setNotifications] = useState(saved?.notifications || INITIAL_NOTIFICATIONS);
  const [auditLogs, setAuditLogs] = useState(saved?.auditLogs || INITIAL_AUDIT_LOGS);
  const [announcement, setAnnouncement] = useState(null);

  const [currentUserId, setCurrentUserId] = useState(saved?.currentUserId || null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('this_month');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [activeBranchId, setActiveBranchId] = useState(() => {
    try {
      return localStorage.getItem('dentaflow_active_branch_v1') || 'BR-01';
    } catch {
      return 'BR-01';
    }
  });

  // Hydrate clinic state from PostgreSQL backend when authenticated
  const hydrateFromBackend = useCallback(async () => {
    try {
      const res = await clinicApi.bootstrap();
      const d = res?.data;
      if (!d) return;
      if (Array.isArray(d.clinics)) setClinics(d.clinics);
      if (Array.isArray(d.staff)) setStaff(d.staff);
      if (Array.isArray(d.registrationRequests)) setRegistrationRequests(d.registrationRequests);
      if (d.rolePermissions && Object.keys(d.rolePermissions).length) setRolePermissions(d.rolePermissions);
      setPatients(Array.isArray(d.patients) ? sanitizePatientsList(d.patients) : []);
      setAppointments(Array.isArray(d.appointments) ? sanitizeAppointmentsList(d.appointments) : []);
      setDentalRecords(Array.isArray(d.dentalRecords) ? d.dentalRecords : []);
      setPrescriptions(Array.isArray(d.prescriptions) ? d.prescriptions : []);
      setInvoices(Array.isArray(d.invoices) ? d.invoices : []);
      setInventory(Array.isArray(d.inventory) ? d.inventory : []);
      if (d.subscription) {
        const s = d.subscription;
        setSubscription({
          ...INITIAL_SUBSCRIPTION,
          ...s,
          currentPlanId: s.currentPlanId || s.planId || 'PLAN-TRIAL',
          currentPlanName: s.currentPlanName || s.planName || 'Free Trial',
          paidAmount: Number(s.paidAmount ?? s.billingAmount ?? 0),
          startDate: s.startDate || '',
          expiryDate: s.expiryDate || s.endDate || '',
          nextRenewalDate: s.nextRenewalDate || s.expiryDate || s.endDate || '',
          paymentRequests: Array.isArray(s.paymentRequests) ? s.paymentRequests : [],
        });
      } else {
        setSubscription({ ...INITIAL_SUBSCRIPTION, paymentRequests: [] });
      }
      setNotifications(Array.isArray(d.notifications) ? d.notifications : []);
      setAuditLogs(Array.isArray(d.auditLogs) ? d.auditLogs : []);
      if (d.announcement) setAnnouncement(d.announcement);
    } catch {
      // Backend unreachable; keep current state
    }
  }, []);

  useEffect(() => {
    const { accessToken } = getClinicTokens();
    if (!accessToken) return;
    authService
      .me()
      .then((res) => {
        if (res?.user) {
          setCurrentUserId(res.user.id);
          hydrateFromBackend();
        }
      })
      .catch(() => {
        // Token invalid or backend offline
      });
  }, [hydrateFromBackend]);

  // Persist lightweight domain cache (strip heavy base64 images/PDFs so 5MB localStorage quota never breaks)
  useEffect(() => {
    try {
      const stripRxBlobs = (list) =>
        (Array.isArray(list) ? list : []).map((r) => (r?.stylusImage ? { ...r, stylusImage: '' } : r));
      const stripPatientBlobs = (list) =>
        (Array.isArray(list) ? list : []).map((p) => {
          if (!Array.isArray(p?.xrays) || p.xrays.length === 0) return p;
          return {
            ...p,
            xrays: p.xrays.map((x) => (x?.dataUrl ? { ...x, dataUrl: '' } : x)),
          };
        });
      const payload = {
        clinics,
        staff,
        registrationRequests,
        rolePermissions,
        patients: stripPatientBlobs(patients),
        appointments,
        dentalRecords,
        prescriptions: stripRxBlobs(prescriptions),
        invoices,
        inventory,
        subscription,
        notifications,
        auditLogs,
        currentUserId,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    clinics,
    staff,
    registrationRequests,
    rolePermissions,
    patients,
    appointments,
    dentalRecords,
    prescriptions,
    invoices,
    inventory,
    subscription,
    notifications,
    auditLogs,
    currentUserId,
  ]);

  const currentUser = useMemo(
    () => staff.find((s) => s.id === currentUserId) || null,
    [staff, currentUserId]
  );

  const currentClinic = useMemo(() => clinics[0], [clinics]);

  // All branches configured on the current clinic (always has a safe primary BR-01 fallback)
  const clinicBranches = useMemo(() => {
    const raw = Array.isArray(currentClinic?.branches) ? currentClinic.branches : [];
    if (raw.length > 0) return raw;
    return [{ id: 'BR-01', name: 'Main Branch', location: 'Primary', phone: currentClinic?.phone || '' }];
  }, [currentClinic]);

  const primaryBranch = clinicBranches[0];

  // Authorized branches enforced per user role (Clinic Admins get all branches; staff get only assigned/authorized)
  const availableBranches = useMemo(() => {
    if (!currentUser || currentUser.isClinicAdmin) return clinicBranches;
    const authNames = new Set(
      [
        currentUser.assignedBranch,
        ...(Array.isArray(currentUser.authorizedBranches) ? currentUser.authorizedBranches : []),
      ]
        .map((v) => String(v || '').trim().toLowerCase())
        .filter(Boolean)
    );
    if (authNames.size === 0) return [primaryBranch];
    const matched = clinicBranches.filter(
      (b) => authNames.has(String(b.id || '').toLowerCase()) || authNames.has(String(b.name || '').toLowerCase())
    );
    return matched.length > 0 ? matched : [primaryBranch];
  }, [currentUser, clinicBranches, primaryBranch]);

  // Guard activeBranchId so unauthorized or stale branch IDs snap safely back to an allowed branch
  useEffect(() => {
    if (!availableBranches.length) return;
    if (activeBranchId === 'ALL' && currentUser?.isClinicAdmin) return;
    if (!availableBranches.some((b) => b.id === activeBranchId)) {
      const safeId = availableBranches[0].id;
      setActiveBranchId(safeId);
      try {
        localStorage.setItem('dentaflow_active_branch_v1', safeId);
      } catch {
        // ignore
      }
    }
  }, [availableBranches, activeBranchId, currentUser]);

  const activeBranch = useMemo(() => {
    if (activeBranchId === 'ALL' && currentUser?.isClinicAdmin) {
      return { id: 'ALL', name: 'All Branches', location: 'Combined View' };
    }
    return availableBranches.find((b) => b.id === activeBranchId) || availableBranches[0] || primaryBranch;
  }, [activeBranchId, availableBranches, primaryBranch, currentUser]);

  const switchBranch = useCallback(
    (branchId) => {
      if (branchId === 'ALL') {
        if (!currentUser?.isClinicAdmin) return false;
        setActiveBranchId('ALL');
        try { localStorage.setItem('dentaflow_active_branch_v1', 'ALL'); } catch { /* ignore */ }
        return true;
      }
      const allowed = availableBranches.find((b) => b.id === branchId);
      if (!allowed) return false;
      setActiveBranchId(allowed.id);
      try { localStorage.setItem('dentaflow_active_branch_v1', allowed.id); } catch { /* ignore */ }
      return true;
    },
    [availableBranches, currentUser]
  );

  // Strict zero-data-loss multi-tenant + branch matcher:
  // ALWAYS isolate by clinicId first, then by active branchId/branch.
  const matchesActiveBranch = useCallback(
    (record) => {
      if (record?.clinicId && currentClinic?.id && record.clinicId !== currentClinic.id) {
        return false;
      }
      if (activeBranch?.id === 'ALL' && currentUser?.isClinicAdmin) return true;
      const targetId = activeBranch?.id || primaryBranch.id;
      const targetName = String(activeBranch?.name || primaryBranch.name || '').trim().toLowerCase();
      const recId = String(record?.branchId || '').trim();
      const recName = String(record?.branch || '').trim().toLowerCase();
      if (!recId && !recName) {
        return targetId === primaryBranch.id;
      }
      if (recId && recId === targetId) return true;
      if (recName && recName === targetName) return true;
      if (targetId === primaryBranch.id && !recId && (recName === 'main branch' || recName === 'indiranagar main')) {
        return true;
      }
      return false;
    },
    [activeBranch, primaryBranch, currentUser, currentClinic?.id]
  );

  const branchPatients = useMemo(() => patients.filter(matchesActiveBranch), [patients, matchesActiveBranch]);
  const branchAppointments = useMemo(() => appointments.filter(matchesActiveBranch), [appointments, matchesActiveBranch]);
  const branchPrescriptions = useMemo(() => prescriptions.filter(matchesActiveBranch), [prescriptions, matchesActiveBranch]);
  const branchInvoices = useMemo(() => invoices.filter(matchesActiveBranch), [invoices, matchesActiveBranch]);
  const branchInventory = useMemo(() => inventory.filter(matchesActiveBranch), [inventory, matchesActiveBranch]);

  const targetWriteBranch = useMemo(() => {
    if (activeBranch?.id && activeBranch.id !== 'ALL') return activeBranch;
    return primaryBranch;
  }, [activeBranch, primaryBranch]);

  const effectivePermissions = useMemo(
    () => getEffectivePermissions(currentUser, rolePermissions),
    [currentUser, rolePermissions]
  );

  const can = useCallback(
    (moduleKey, action = 'view') => {
      if (!currentUser) return false;
      return checkPermission(currentUser, rolePermissions, moduleKey, action);
    },
    [currentUser, rolePermissions]
  );

  // Route ALL alerts directly into the Top Navbar Notification Bell (no bottom toast popups!)
  const pushToast = useCallback((message, type = 'success', title = '') => {
    const now = new Date();
    const category =
      type === 'error'
        ? 'Alert'
        : type === 'warning'
        ? 'Warning'
        : type === 'info'
        ? 'Update'
        : 'Activity';
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        category,
        title: title || category,
        message,
        date: todayISO(),
        time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const addBranch = useCallback(
    async ({ name, location, phone, planId, planName, planPrice }) => {
      if (!currentUser?.isClinicAdmin) {
        pushToast('Only Clinic Admins can add new branches.', 'error');
        return { ok: false, error: 'Unauthorized' };
      }
      try {
        const res = await clinicApi.addBranch({ name, location, phone, planId, planName, planPrice });
        const nextBranches = res?.data?.branches;
        const newBranch = res?.data?.branch;
        if (Array.isArray(nextBranches)) {
          setClinics((prev) =>
            prev.map((c, idx) => (idx === 0 ? { ...c, branches: nextBranches } : c))
          );
        }
        if (newBranch?.id) {
          setActiveBranchId(newBranch.id);
          try { localStorage.setItem('dentaflow_active_branch_v1', newBranch.id); } catch { /* ignore */ }
        }
        pushToast(`Branch "${name}" created & active.`, 'success', 'Branch Added');
        return { ok: true, branch: newBranch };
      } catch (err) {
        pushToast(err.message || 'Failed to add branch.', 'error');
        return { ok: false, error: err.message };
      }
    },
    [currentUser, pushToast]
  );

  const handleSyncError = useCallback(
    (label, err) => {
      pushToast(
        `${label} failed to sync to database: ${err?.message || 'Network error'}. Please check your connection and retry.`,
        'error',
        'Sync Failed'
      );
    },
    [pushToast]
  );

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addNotification = useCallback((category, title, message) => {
    const now = new Date();
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now()}`,
        category,
        title,
        message,
        date: todayISO(),
        time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      },
      ...prev,
    ]);
  }, []);

  const addAuditLog = useCallback(
    (target, action, details, actorOverride) => {
      const now = new Date();
      const stamp = `${todayISO()} ${now.toTimeString().slice(0, 5)}`;
      setAuditLogs((prev) => [
        {
          id: `AUD-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 90 + 10)}`,
          timestamp: stamp,
          actor: actorOverride || currentUser?.name || 'System',
          target,
          action,
          details,
        },
        ...prev,
      ]);
    },
    [currentUser]
  );

  // Wipe all cached clinic domain records to guarantee zero cross-clinic data leakage
  const clearAllClinicData = useCallback(() => {
    setClinics([]);
    setStaff([]);
    setRegistrationRequests([]);
    setPatients([]);
    setAppointments([]);
    setDentalRecords([]);
    setPrescriptions([]);
    setInvoices([]);
    setInventory([]);
    setNotifications([]);
    setAuditLogs([]);
    setSubscription({ ...INITIAL_SUBSCRIPTION, paymentRequests: [] });
    setActiveBranchId('BR-01');
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('dentaflow_active_branch_v1');
      localStorage.removeItem('dentaflow_prescriptions');
      localStorage.removeItem('dentaflow_rx_invoices_v1');
      localStorage.removeItem('dentaflow_rx_deductions_v1');
      localStorage.removeItem('dentaflow_rx_settings_v1');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auth (PostgreSQL-backed bcrypt + JWT)
  const login = useCallback(
    async (email, password) => {
      try {
        const res = await authService.login(email.trim().toLowerCase(), password);
        if (res?.accessToken && res?.user) {
          clearAllClinicData();
          setClinicTokens(res);
          setStaff([res.user]);
          setCurrentUserId(res.user.id);
          await hydrateFromBackend();
          pushToast(`Welcome back, ${res.user.name}!`, 'success');
          return { ok: true, user: res.user };
        }
        return { ok: false, error: 'Login failed.' };
      } catch (err) {
        return {
          ok: false,
          error: err.message || 'Unable to reach backend API. Ensure server is running on port 4000.',
        };
      }
    },
    [clearAllClinicData, hydrateFromBackend, pushToast]
  );

  const logout = useCallback(() => {
    authService.logout();
    clearAllClinicData();
    setCurrentUserId(null);
    setGlobalSearch('');
    pushToast('You have been signed out safely.', 'info');
  }, [clearAllClinicData, pushToast]);

  const submitRegistration = useCallback(
    (formData) => {
      const id = generateId('REG', registrationRequests);
      const isDoc = formData.role === 'doctor';
      const newReq = {
        id,
        firstName: formData.firstName,
        lastName: formData.lastName,
        name: isDoc
          ? `Dr. ${formData.firstName} ${formData.lastName}`
          : `${formData.firstName} ${formData.lastName}`,
        role: formData.role,
        doctorType: isDoc ? formData.doctorType : '',
        qualification: isDoc ? formData.qualification : '',
        clinicId: formData.clinicId,
        hospitalName: formData.hospitalName || currentClinic?.name || formData.clinicName || 'New Dental Clinic',
        assignedBranch: formData.assignedBranch || 'Indiranagar Main',
        branchLocation: formData.branchLocation || 'Bengaluru East',
        parentClinicId: formData.parentClinicId || formData.clinicId,
        phone: formData.phone,
        email: formData.email,
        password: formData.password,
        gender: formData.gender,
        joinedDate: formData.joinedDate || todayISO(),
        registrationDate: todayISO(),
        status: 'Pending Approval',
      };
      setRegistrationRequests((prev) => [newReq, ...prev]);

      // Persist clinic owner / branch requests straight to PostgreSQL saas_clinic_requests
      // so Super Admin sees them live under Clinic Requests (including uploaded images/PDFs)
      if (formData.role === 'owner') {
        const docs = [];
        if (formData.establishmentCert?.dataUrl) {
          docs.push({
            id: 'DOC-EST',
            name: 'Clinical Establishment Registration Certificate',
            fileName: formData.establishmentCert.name || 'establishment_cert',
            mimeType: formData.establishmentCert.mimeType || '',
            dataUrl: formData.establishmentCert.dataUrl,
          });
        }
        if (formData.achievementCert?.dataUrl) {
          docs.push({
            id: 'DOC-ACH',
            name: 'Government Approved Doctor Certificate',
            fileName: formData.achievementCert.name || 'doctor_cert',
            mimeType: formData.achievementCert.mimeType || '',
            dataUrl: formData.achievementCert.dataUrl,
          });
        }
        const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
        fetch(`${apiBase}/public/clinic-request`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clinicName: formData.clinicName || currentClinic?.name || 'New Dental Clinic',
            doctorName: `${formData.firstName || ''} ${formData.lastName || ''}`.trim() || 'Clinic Owner',
            email: formData.clinicEmail || formData.email || '',
            contact: formData.clinicPhone || formData.phone || '',
            city: formData.city || formData.branchLocation || 'Chennai',
            state: formData.state || 'Tamil Nadu',
            address: formData.clinicAddress || formData.branchLocation || 'Address pending',
            clinicType: formData.clinicType || 'General Dental Clinic',
            branches: Number(formData.numberOfBranches || 1),
            regNumber: formData.regNumber || 'PENDING',
            specialization: formData.qualification || 'General Dentistry',
            documents: docs,
          }),
        }).catch((err) => handleSyncError('Clinic Onboarding Request', err));
      } else {
        // Persist Doctor / Receptionist signup requests to PostgreSQL registration_requests
        authService
          .register({
            ...newReq,
            password: formData.password || 'Password@123',
            clinicId: formData.clinicId || currentClinic?.id || 'CLN-001',
          })
          .then((res) => {
            if (res?.request?.id) {
              setRegistrationRequests((prev) =>
                prev.map((r) => (r.id === id ? { ...r, id: res.request.id, status: 'Pending Approval' } : r))
              );
            }
          })
          .catch((err) => handleSyncError('Staff Registration', err));
      }

      addNotification(
        'Registration',
        'New Registration Request',
        `${newReq.name} (${id}) requested ${isDoc ? 'Doctor' : 'Receptionist'} access.`
      );
      addAuditLog(
        `${id} (${newReq.name})`,
        'Registration Submitted',
        `Requested ${newReq.role} role at ${newReq.clinicId}.`,
        newReq.name
      );
      return newReq;
    },
    [registrationRequests, currentClinic, addNotification, addAuditLog]
  );

  const approveRegistration = useCallback(
    (reqId) => {
      if (!can('doctors', 'edit') && !currentUser?.isClinicAdmin) {
        pushToast('You are not authorized to approve registrations.', 'error');
        return;
      }
      const req = registrationRequests.find((r) => r.id === reqId);
      if (!req || req.status !== 'Pending Approval') return;
      const isDoc = req.role === 'doctor';
      const staffCode = generateId(isDoc ? 'DOC' : 'STF', staff, 'staffId');
      const userId = generateId('USR', staff);

      const newUser = {
        id: userId,
        staffId: staffCode,
        firstName: req.firstName,
        lastName: req.lastName,
        name: req.name,
        role: req.role,
        isClinicAdmin: false,
        qualification: req.qualification,
        doctorType: req.doctorType,
        clinicId: req.clinicId,
        hospitalName: req.hospitalName,
        assignedBranch: req.assignedBranch,
        branchLocation: req.branchLocation,
        parentClinicId: req.parentClinicId,
        authorizedBranches:
          req.doctorType === 'Consulting Doctor'
            ? (Array.isArray(currentClinic?.branches) ? currentClinic.branches.map((b) => b.name) : ['Main Branch'])
            : [req.assignedBranch],
        phone: req.phone,
        email: req.email,
        password: req.password,
        gender: req.gender,
        joinedDate: req.joinedDate,
        status: 'Active',
        avatarColor: isDoc ? '#142B4A' : '#65B9E8',
        specialty: isDoc ? req.qualification : 'Front Desk & Operations',
        customPermissions: null,
        notificationPrefs: {
          appointments: true,
          cancellations: true,
          payments: !isDoc,
          inventoryAlerts: false,
          approvals: false,
          emailDigest: false,
        },
      };

      setStaff((prev) => [newUser, ...prev]);
      setRegistrationRequests((prev) =>
        prev.map((r) =>
          r.id === reqId ? { ...r, status: 'Approved', assignedStaffId: staffCode } : r
        )
      );
      if (getClinicTokens().accessToken) {
        clinicApi
          .approveRegistration(reqId, { userId, staffId: staffCode })
          .catch(() =>
            clinicApi
              .createStaff({
                ...newUser,
                password: req.password || 'Password@123',
              })
              .catch((err) => handleSyncError('Approve Staff Account', err))
          );
      }
      addAuditLog(
        `${req.name} (${staffCode})`,
        'Registration Approved',
        `Activated account from ${reqId} with default ${req.role} permissions.`
      );
      addNotification('Registration', 'Account Approved', `${req.name} is now active with ID ${staffCode}.`);
      pushToast(`${req.name} approved and assigned ${staffCode}.`, 'success');
    },
    [registrationRequests, staff, can, currentUser, currentClinic, addAuditLog, addNotification, pushToast]
  );

  const rejectRegistration = useCallback(
    (reqId, reason = 'Declined by clinic administrator') => {
      if (!can('doctors', 'edit') && !currentUser?.isClinicAdmin) {
        pushToast('You are not authorized to reject registrations.', 'error');
        return;
      }
      const req = registrationRequests.find((r) => r.id === reqId);
      if (!req) return;
      setRegistrationRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, status: 'Rejected', reason } : r))
      );
      if (getClinicTokens().accessToken) {
        clinicApi.rejectRegistration(reqId).catch((err) => handleSyncError('Reject Registration', err));
      }
      addAuditLog(`${reqId} (${req.name})`, 'Registration Rejected', reason);
      pushToast(`Registration request ${reqId} has been rejected.`, 'info');
    },
    [registrationRequests, can, currentUser, addAuditLog, pushToast]
  );

  // RBAC Updates
  const updateRolePermissions = useCallback(
    (roleKey, updatedMatrix) => {
      if (!can('roles', 'manage')) {
        pushToast('Unauthorized: You cannot manage role permissions.', 'error');
        return false;
      }
      const sanitized = clonePermissions(rolePermissions[roleKey]);
      Object.entries(updatedMatrix).forEach(([modKey, modActs]) => {
        sanitized[modKey] = sanitized[modKey] || {};
        Object.entries(modActs).forEach(([act, val]) => {
          if (val && !canGrantPermission(effectivePermissions, modKey, act)) {
            return;
          }
          sanitized[modKey][act] = Boolean(val);
        });
      });
      setRolePermissions((prev) => ({ ...prev, [roleKey]: sanitized }));
      addAuditLog(
        `Role: ${roleKey.charAt(0).toUpperCase() + roleKey.slice(1)}`,
        'Role Permissions Updated',
        `Updated default permission matrix for all ${roleKey}s using role defaults.`
      );
      pushToast(`Default permissions saved for ${roleKey} role.`, 'success');
      return true;
    },
    [can, rolePermissions, effectivePermissions, addAuditLog, pushToast]
  );

  const updateUserCustomPermissions = useCallback(
    (userId, updatedMatrix) => {
      if (!can('roles', 'manage')) {
        pushToast('Unauthorized: You cannot customize staff permissions.', 'error');
        return false;
      }
      if (userId === currentUser?.id) {
        pushToast('Security policy: You cannot modify your own permissions.', 'error');
        return false;
      }
      const target = staff.find((s) => s.id === userId);
      if (!target) return false;
      const sanitized = {};
      Object.entries(updatedMatrix).forEach(([modKey, modActs]) => {
        sanitized[modKey] = {};
        Object.entries(modActs).forEach(([act, val]) => {
          if (val && !canGrantPermission(effectivePermissions, modKey, act)) {
            sanitized[modKey][act] = false;
          } else {
            sanitized[modKey][act] = Boolean(val);
          }
        });
      });
      setStaff((prev) =>
        prev.map((s) => (s.id === userId ? { ...s, customPermissions: sanitized } : s))
      );
      addAuditLog(
        `${target.name} (${target.staffId})`,
        'Customized Permissions',
        'Applied individual permission overrides without altering role defaults.'
      );
      pushToast(`Custom permissions updated for ${target.name}.`, 'success');
      return true;
    },
    [can, currentUser, staff, effectivePermissions, addAuditLog, pushToast]
  );

  const resetUserPermissions = useCallback(
    (userId) => {
      if (!can('roles', 'manage') || userId === currentUser?.id) {
        pushToast('You cannot reset permissions for this account.', 'error');
        return;
      }
      const target = staff.find((s) => s.id === userId);
      if (!target) return;
      setStaff((prev) =>
        prev.map((s) => (s.id === userId ? { ...s, customPermissions: null } : s))
      );
      addAuditLog(
        `${target.name} (${target.staffId})`,
        'Permissions Reset',
        `Reverted to default ${target.role} permissions.`
      );
      pushToast(`${target.name} reset to default ${target.role} permissions.`, 'info');
    },
    [can, currentUser, staff, addAuditLog, pushToast]
  );

  // Staff CRUD
  const updateStaffMember = useCallback(
    (userId, updates) => {
      setStaff((prev) =>
        prev.map((s) => {
          if (s.id !== userId) return s;
          const merged = { ...s, ...updates };
          if (updates.firstName || updates.lastName) {
            merged.name =
              merged.role === 'doctor'
                ? `Dr. ${cleanText(merged.firstName)} ${cleanText(merged.lastName)}`.trim()
                : resolvePersonName(merged, s.name);
          }
          return merged;
        })
      );
      addAuditLog(updates.name || userId, 'Staff Profile Updated', 'Updated profile or account status.');
      pushToast('Staff profile updated successfully.', 'success');
    },
    [addAuditLog, pushToast]
  );

  const toggleStaffStatus = useCallback(
    (userId) => {
      if (userId === currentUser?.id) {
        pushToast('You cannot deactivate your own active account.', 'error');
        return;
      }
      const target = staff.find((s) => s.id === userId);
      if (!target) return;
      const nextStatus = target.status === 'Active' ? 'Deactivated' : 'Active';
      setStaff((prev) => prev.map((s) => (s.id === userId ? { ...s, status: nextStatus } : s)));
      addAuditLog(
        `${target.name} (${target.staffId})`,
        `Account ${nextStatus}`,
        `Status changed to ${nextStatus}.`
      );
      pushToast(`${target.name} is now ${nextStatus}.`, 'info');
    },
    [currentUser, staff, addAuditLog, pushToast]
  );

  // Patients CRUD
  const addPatient = useCallback(
    (data) => {
      const id = generateId('PAT', patients);
      const resolvedName = resolvePersonName(data, 'Unnamed Patient');
      const { firstName, lastName } = splitPersonName(resolvedName, data.firstName, data.lastName);
      const patient = {
        id,
        firstName,
        lastName,
        name: resolvedName,
        phone: cleanText(data.phone || data.contact),
        email: cleanText(data.email),
        age: Number(data.age) || 0,
        gender: cleanText(data.gender) || 'Other',
        bloodGroup: cleanText(data.bloodGroup) || 'O+',
        clinicId: currentClinic?.id || 'CLN-001',
        branchId: data.branchId || targetWriteBranch.id,
        branch: cleanText(data.branch) || targetWriteBranch.name,
        totalVisits: 0,
        lastVisit: data.lastVisit || todayISO(),
        createdAt: todayISO(),
        allergies: cleanText(data.allergies) || 'None',
        medicalHistory: typeof data.medicalHistory === 'string' ? data.medicalHistory : '',
        address: cleanText(data.address),
      };
      setPatients((prev) => [patient, ...prev]);
      if (getClinicTokens().accessToken) {
        clinicApi.createPatient(patient).catch((err) => handleSyncError('Add Patient', err));
      }
      addNotification('Patient', 'New Patient Registered', `${patient.name} (${id}) was registered.`);
      pushToast(`Patient ${patient.name} registered (${id}).`, 'success');
      return patient;
    },
    [patients, currentClinic, currentUser, addNotification, pushToast]
  );

  const updatePatient = useCallback(
    (id, updates) => {
      setPatients((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const merged = { ...p, ...updates };
          const hasNameUpdate =
            updates.name !== undefined ||
            updates.patientName !== undefined ||
            updates.firstName !== undefined ||
            updates.lastName !== undefined;
          const resolvedName = hasNameUpdate
            ? resolvePersonName(merged, resolvePersonName(p, 'Unnamed Patient'))
            : resolvePersonName(p, 'Unnamed Patient');
          const { firstName, lastName } = splitPersonName(
            resolvedName,
            updates.firstName ?? p.firstName,
            updates.lastName ?? p.lastName
          );
          return {
            ...merged,
            id: p.id, // Permanent Patient ID — never overwritten
            firstName,
            lastName,
            name: resolvedName,
          };
        })
      );
      if (getClinicTokens().accessToken) {
        clinicApi.updatePatient(id, updates).catch((err) => handleSyncError('Update Patient', err));
      }
      pushToast('Patient record updated. Historical records preserved.', 'success');
    },
    [pushToast]
  );

  const deletePatient = useCallback(
    (id) => {
      const target = patients.find((p) => p.id === id);
      setPatients((prev) => prev.filter((p) => p.id !== id));
      if (getClinicTokens().accessToken) {
        clinicApi.deletePatient(id).catch((err) => handleSyncError('Delete Patient', err));
      }
      addAuditLog(
        `${target?.name || id} (${id})`,
        'Patient Deleted',
        'Removed patient record from active list.'
      );
      pushToast('Patient removed from active registry.', 'info');
    },
    [patients, addAuditLog, pushToast]
  );

  // Appointments CRUD
  const addAppointment = useCallback(
    (data) => {
      const id = generateId('APT', appointments);
      const patient = patients.find((p) => p.id === data.patientId);
      const doctor = staff.find((s) => s.id === data.doctorId);
      const resolvedPatientName =
        (patient && resolvePersonName(patient, '')) ||
        resolvePersonName(data, 'Unnamed Patient');

      const apt = {
        id,
        patientId: data.patientId,
        patientName: resolvedPatientName,
        contact: cleanText(patient?.phone || data.contact),
        doctorId: data.doctorId,
        doctorName: cleanText(doctor?.name || data.doctorName) || 'Doctor',
        clinicId: currentClinic?.id || 'CLN-001',
        branchId: data.branchId || patient?.branchId || targetWriteBranch.id,
        branch: cleanText(data.branch || patient?.branch) || targetWriteBranch.name,
        date: data.date,
        time: data.time,
        duration: Number(data.duration) || 30,
        type: data.type || 'General Checkup & Scaling',
        status: data.status || 'Scheduled',
        waitMinutes: data.status === 'Waiting' ? 1 : 0,
        notes: data.notes || '',
      };
      setAppointments((prev) => [apt, ...prev]);

      if (patient) {
        setPatients((prev) =>
          prev.map((p) => {
            if (p.id !== patient.id) return p;
            const currentName = resolvePersonName(p, '');
            const finalName =
              currentName && currentName !== 'Unnamed Patient' ? currentName : resolvedPatientName;
            const { firstName, lastName } = splitPersonName(finalName, p.firstName, p.lastName);
            return {
              ...p,
              name: finalName,
              firstName,
              lastName,
              totalVisits: (p.totalVisits || 0) + 1,
              lastVisit: data.date,
            };
          })
        );
      }

      addNotification(
        'Appointment',
        'New Appointment Booked',
        `${apt.patientName} scheduled with ${apt.doctorName} on ${apt.date} at ${apt.time}.`
      );
      if (getClinicTokens().accessToken) {
        clinicApi.createAppointment(apt).catch((err) => handleSyncError('Create Appointment', err));
      }
      pushToast(`Appointment ${id} booked for ${apt.patientName}.`, 'success');
      return apt;
    },
    [appointments, patients, staff, currentClinic, addNotification, pushToast]
  );

  const updateAppointment = useCallback(
    (id, updates) => {
      const existing = appointments.find((a) => a.id === id);
      const doctor = updates.doctorId ? staff.find((s) => s.id === updates.doctorId) : null;
      const nextPatientName =
        updates.patientName !== undefined || updates.name !== undefined
          ? resolvePersonName(updates, existing?.patientName || 'Unnamed Patient')
          : existing?.patientName || 'Unnamed Patient';

      setAppointments((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                ...updates,
                patientName: nextPatientName,
                doctorName: doctor ? doctor.name : updates.doctorName || a.doctorName,
                waitMinutes:
                  updates.status === 'Waiting'
                    ? a.waitMinutes || 5
                    : updates.status
                    ? 0
                    : a.waitMinutes,
              }
            : a
        )
      );
      if (getClinicTokens().accessToken) {
        clinicApi.updateAppointment(id, updates).catch((err) => handleSyncError('Update Appointment', err));
      }
      if (updates.status === 'Cancelled' && existing) {
        addNotification(
          'Appointment',
          'Appointment Cancelled',
          `${existing.patientName} (${id}) was cancelled.`
        );
        addAuditLog(id, 'Appointment Cancelled', `Cancelled appointment for ${existing.patientName}.`);
      }
      pushToast(`Appointment ${id} updated.`, 'success');
    },
    [appointments, staff, addNotification, addAuditLog, pushToast]
  );

  const deleteAppointment = useCallback(
    (id) => {
      setAppointments((prev) => prev.filter((a) => a.id !== id));
      if (getClinicTokens().accessToken) {
        clinicApi.deleteAppointment(id).catch((err) => handleSyncError('Delete Appointment', err));
      }
      addAuditLog(id, 'Appointment Deleted', 'Removed appointment record.');
      pushToast('Appointment deleted.', 'info');
    },
    [addAuditLog, pushToast]
  );

  // Dental Records & Treatment Plans
  const saveDentalRecord = useCallback(
    (patientId, recordUpdates) => {
      setDentalRecords((prev) => ({
        ...prev,
        [patientId]: {
          chiefComplaint: '',
          clinicalExam: '',
          diagnosis: '',
          doctorNotes: '',
          teeth: {},
          treatmentPlans: [],
          ...(prev[patientId] || {}),
          ...recordUpdates,
        },
      }));
      if (getClinicTokens().accessToken) {
        clinicApi.saveDentalRecord({ id: `DREC-${patientId}`, patientId, ...recordUpdates }).catch((err) => handleSyncError('Save Dental Chart', err));
      }
      pushToast('Dental consultation record saved.', 'success');
    },
    [pushToast]
  );

  // Prescriptions
  const addPrescription = useCallback(
    (data) => {
      const id = generateId('RX', prescriptions);
      const patient = patients.find((p) => p.id === data.patientId);
      const doctor = staff.find((s) => s.id === data.doctorId) || currentUser;
      const rx = {
        id,
        patientId: data.patientId,
        patientName: (patient && resolvePersonName(patient, '')) || resolvePersonName(data, 'Unnamed Patient'),
        contact: cleanText(patient?.phone || data.contact),
        doctorId: doctor?.id,
        doctorName: doctor?.name,
        appointmentId: data.appointmentId || '',
        clinicId: currentClinic?.id || 'CLN-001',
        branchId: data.branchId || patient?.branchId || targetWriteBranch.id,
        branch: cleanText(data.branch || patient?.branch) || targetWriteBranch.name,
        date: data.date || todayISO(),
        diagnosis: data.diagnosis,
        treatmentDetails: data.treatmentDetails || '',
        medicines: data.medicines || [],
        notes: data.notes || '',
        stylusImage: data.stylusImage || '',
      };
      setPrescriptions((prev) => [rx, ...prev]);
      if (getClinicTokens().accessToken) {
        clinicApi.createPrescription(rx).catch((err) => handleSyncError('Create Prescription', err));
      }
      pushToast(`Prescription ${id} created for ${rx.patientName}.`, 'success');
      return rx;
    },
    [prescriptions, patients, staff, currentUser, currentClinic, pushToast]
  );

  const updatePrescription = useCallback(
    (id, updates) => {
      setPrescriptions((prev) => prev.map((rx) => (rx.id === id ? { ...rx, ...updates } : rx)));
      if (getClinicTokens().accessToken) {
        clinicApi.updatePrescription(id, updates).catch((err) => handleSyncError('Update Prescription', err));
      }
      pushToast(`Prescription ${id} updated.`, 'success');
    },
    [pushToast]
  );

  const deletePrescription = useCallback(
    (id) => {
      setPrescriptions((prev) => prev.filter((rx) => rx.id !== id));
      if (getClinicTokens().accessToken) {
        clinicApi.deletePrescription(id).catch((err) => handleSyncError('Delete Prescription', err));
      }
      addAuditLog(id, 'Prescription Deleted', 'Removed prescription record.');
      pushToast(`Prescription ${id} deleted.`, 'info');
    },
    [addAuditLog, pushToast]
  );

  // Invoices & Billing
  const addInvoice = useCallback(
    (data) => {
      const id = generateId('INV', invoices);
      const patient = patients.find((p) => p.id === data.patientId);
      const doctor = staff.find((s) => s.id === data.doctorId);
      const normalizedItems = (data.items || []).map((it) => {
        const qty = Math.max(1, Number(it.qty || 1));
        const unitPrice = Number(it.unitPrice ?? it.price ?? it.amount ?? 0);
        return {
          ...it,
          name: it.name || it.description || 'Dental Service',
          description: it.description || it.name || 'Dental Service',
          type: it.type || 'Service',
          qty,
          unitPrice,
          amount: qty * unitPrice,
        };
      });
      const subtotal = normalizedItems.reduce((sum, it) => sum + it.amount, 0) || Number(data.totalAmount ?? data.total ?? 0);
      const discount = Number(data.discount) || 0;
      const incomingPaid = Number(data.paidAmount ?? data.paid) || 0;
      const targetDate = data.date || todayISO();
      const targetBranchId = data.branchId || patient?.branchId || targetWriteBranch.id;

      // Smart Consolidated Visit Invoice:
      // If patient already has an open Pending invoice today on the same branch, append items cleanly instead of creating duplicates!
      if (data.consolidate !== false && incomingPaid === 0 && data.patientId && normalizedItems.length > 0) {
        const openInv = invoices.find(
          (i) =>
            i.patientId === data.patientId &&
            i.date === targetDate &&
            (i.branchId || targetWriteBranch.id) === targetBranchId &&
            i.status === 'Pending' &&
            Number(i.paidAmount || 0) === 0
        );
        if (openInv) {
          const mergedItems = [...(openInv.items || []), ...normalizedItems];
          const mergedSubtotal = mergedItems.reduce(
            (sum, it) => sum + Math.max(1, Number(it.qty || 1)) * Number(it.unitPrice ?? it.price ?? it.amount ?? 0),
            0
          );
          const mergedTotal = Math.max(0, mergedSubtotal - Number(openInv.discount || 0));
          const mergedNotes = [openInv.notes, data.notes].filter(Boolean).join(' · ');
          const updatedInv = {
            ...openInv,
            items: mergedItems,
            totalAmount: mergedTotal,
            notes: mergedNotes,
          };
          setInvoices((prev) => prev.map((x) => (x.id === openInv.id ? updatedInv : x)));
          if (getClinicTokens().accessToken) {
            clinicApi.updateInvoice(openInv.id, updatedInv).catch((err) => handleSyncError('Update Consolidated Invoice', err));
          }
          pushToast(`Added charge to open invoice ${openInv.id} (Total: ₹${mergedTotal}).`, 'success');
          return updatedInv;
        }
      }

      const totalAmount = Math.max(0, subtotal - discount);
      const paidAmount = Math.min(totalAmount, incomingPaid);
      const status =
        paidAmount >= totalAmount && totalAmount > 0
          ? 'Paid'
          : paidAmount > 0
          ? 'Partially Paid'
          : 'Pending';

      const inv = {
        id,
        items: normalizedItems,
        source: data.source || normalizedItems[0]?.type || 'Billing',
        notes: data.notes || '',
        patientId: data.patientId,
        patientName: (patient && resolvePersonName(patient, '')) || resolvePersonName(data, 'Unnamed Patient'),
        contact: cleanText(patient?.phone || data.contact),
        email: cleanText(patient?.email || data.email),
        doctorId: data.doctorId || currentUser?.id,
        doctorName: doctor?.name || currentUser?.name,
        clinicId: currentClinic?.id || 'CLN-001',
        branchId: data.branchId || patient?.branchId || targetWriteBranch.id,
        branch: cleanText(data.branch || patient?.branch) || targetWriteBranch.name,
        date: data.date || todayISO(),
        discount,
        totalAmount,
        paidAmount,
        paymentMethod: data.paymentMethod || 'UPI',
        status,
        payments:
          paidAmount > 0
            ? [
                {
                  id: `PAY-${Date.now().toString().slice(-4)}`,
                  date: data.date || todayISO(),
                  amount: paidAmount,
                  method: data.paymentMethod || 'UPI',
                  note: 'Initial payment',
                },
              ]
            : [],
      };
      setInvoices((prev) => [inv, ...prev]);
      if (getClinicTokens().accessToken) {
        clinicApi.createInvoice({ ...inv, total: inv.totalAmount, paid: inv.paidAmount, balance: Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0)) }).catch((err) => handleSyncError('Create Invoice', err));
      }
      if (paidAmount > 0) {
        addNotification(
          'Payment',
          'Payment Received',
          `${inv.paymentMethod} payment received for ${id} (${inv.patientName}).`
        );
      }
      addAuditLog(id, 'Invoice Created', `Generated invoice for ${inv.patientName} (₹${totalAmount}).`);
      pushToast(`Invoice ${id} created.`, 'success');
      return inv;
    },
    [invoices, patients, staff, currentUser, currentClinic, addNotification, addAuditLog, pushToast]
  );

  const updateInvoice = useCallback(
    (id, updates) => {
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== id) return inv;
          const items = updates.items || inv.items;
          const subtotal = items.reduce(
            (sum, it) => sum + Number(it.qty || 1) * Number(it.unitPrice || 0),
            0
          );
          const discount = updates.discount !== undefined ? Number(updates.discount) : inv.discount;
          const totalAmount = Math.max(0, subtotal - discount);
          const paidAmount = inv.paidAmount;
          const status =
            inv.status === 'Cancelled'
              ? 'Cancelled'
              : paidAmount >= totalAmount && totalAmount > 0
              ? 'Paid'
              : paidAmount > 0
              ? 'Partially Paid'
              : 'Pending';
          return { ...inv, ...updates, items, discount, totalAmount, status };
        })
      );
      if (getClinicTokens().accessToken) {
        clinicApi.updateInvoice(id, updates).catch((err) => handleSyncError('Update Invoice', err));
      }
      addAuditLog(id, 'Invoice Updated', 'Modified invoice line items or details.');
      pushToast(`Invoice ${id} updated.`, 'success');
    },
    [addAuditLog, pushToast]
  );

  const recordPayment = useCallback(
    (invoiceId, { amount, method, note }) => {
      const inv = invoices.find((i) => i.id === invoiceId);
      if (!inv || inv.status === 'Cancelled') return;
      const amt = Number(amount) || 0;
      if (amt <= 0) return;
      const balance = Math.max(0, inv.totalAmount - inv.paidAmount);
      const applied = Math.min(amt, balance);
      const newPaid = inv.paidAmount + applied;
      const newStatus = newPaid >= inv.totalAmount ? 'Paid' : 'Partially Paid';

      setInvoices((prev) =>
        prev.map((item) =>
          item.id === invoiceId
            ? {
                ...item,
                paidAmount: newPaid,
                paymentMethod: method,
                status: newStatus,
                payments: [
                  ...(item.payments || []),
                  {
                    id: `PAY-${Date.now().toString().slice(-4)}`,
                    date: todayISO(),
                    amount: applied,
                    method,
                    note: note || `Received via ${method}`,
                  },
                ],
              }
            : item
        )
      );
      if (getClinicTokens().accessToken) {
        clinicApi.recordPayment(invoiceId, { amount: applied, method, note }).catch((err) => handleSyncError('Record Payment', err));
      }
      addNotification('Payment', 'Payment Recorded', `₹${applied} recorded via ${method} for ${invoiceId}.`);
      addAuditLog(invoiceId, 'Payment Recorded', `Recorded ₹${applied} via ${method}. Status: ${newStatus}.`);
      pushToast(`Payment of ₹${applied.toLocaleString('en-IN')} recorded.`, 'success');
    },
    [invoices, addNotification, addAuditLog, pushToast]
  );

  const cancelInvoice = useCallback(
    (invoiceId, reason = 'Cancelled by authorized staff') => {
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId ? { ...inv, status: 'Cancelled', cancelReason: reason } : inv
        )
      );
      if (getClinicTokens().accessToken) {
        clinicApi.updateInvoice(invoiceId, { status: 'Cancelled', cancelReason: reason }).catch((err) => handleSyncError('Cancel Invoice', err));
      }
      addAuditLog(invoiceId, 'Invoice Cancelled', reason);
      pushToast(`Invoice ${invoiceId} cancelled (audit record retained).`, 'info');
    },
    [addAuditLog, pushToast]
  );

  // Inventory CRUD
  const addProduct = useCallback(
    (data) => {
      const id = data.id?.trim() || generateId('PRD', inventory);
      const product = {
        ...data,
        id,
        price: Number(data.price) || 0,
        stock: Number(data.stock) || 0,
        lowStockThreshold: Number(data.lowStockThreshold) || 12,
        clinicId: currentClinic?.id || 'CLN-001',
        branchId: data.branchId || targetWriteBranch.id,
        branch: cleanText(data.branch) || targetWriteBranch.name,
      };
      setInventory((prev) => [product, ...prev]);
      if (getClinicTokens().accessToken) {
        clinicApi.createProduct(product).catch((err) => handleSyncError('Add Inventory Item', err));
      }
      pushToast(`Product ${product.name} added to inventory.`, 'success');
      return product;
    },
    [inventory, currentClinic, pushToast]
  );

  const updateProduct = useCallback(
    (id, updates) => {
      setInventory((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                ...updates,
                price: updates.price !== undefined ? Number(updates.price) : p.price,
                stock: updates.stock !== undefined ? Number(updates.stock) : p.stock,
              }
            : p
        )
      );
      if (getClinicTokens().accessToken) {
        clinicApi.updateProduct(id, updates).catch((err) => handleSyncError('Update Inventory Item', err));
      }
      pushToast('Inventory item updated.', 'success');
    },
    [pushToast]
  );

  const deleteProduct = useCallback(
    (id) => {
      setInventory((prev) => prev.filter((p) => p.id !== id));
      if (getClinicTokens().accessToken) {
        clinicApi.deleteProduct(id).catch((err) => handleSyncError('Delete Inventory Item', err));
      }
      addAuditLog(id, 'Inventory Deleted', 'Removed inventory product.');
      pushToast('Product deleted from inventory.', 'info');
    },
    [addAuditLog, pushToast]
  );

  // Subscriptions
  const submitSubscriptionPaymentRequest = useCallback(
    ({ plan, amount, upiRef }) => {
      const reqId = `SUB-REQ-${Math.floor(200 + Math.random() * 799)}`;
      const entry = {
        id: reqId,
        invoiceId: `SUB-INV-${Date.now().toString().slice(-4)}`,
        planId: plan.id,
        planName: plan.name,
        durationDays: plan.durationDays,
        amount: Number(amount),
        date: todayISO(),
        upiRef: upiRef || 'Manual UPI Entry',
        status: 'Pending Verification',
        verifiedBy: null,
      };
      setSubscription((prev) => ({
        ...prev,
        paymentRequests: [entry, ...(prev.paymentRequests || [])],
      }));
      addNotification(
        'Subscription',
        'Subscription Payment Pending',
        `Payment request ${reqId} for ${plan.name} (₹${amount}) awaits verification.`
      );
      addAuditLog(reqId, 'Subscription Request Submitted', `Plan: ${plan.name}, Reported Amount: ₹${amount}`);
      pushToast(`Payment request ${reqId} submitted for verification.`, 'info');
      return entry;
    },
    [addNotification, addAuditLog, pushToast]
  );

  const verifySubscriptionPayment = useCallback(
    (reqId, approve = true) => {
      if (!can('subscriptions', 'manage') && !currentUser?.isClinicAdmin) {
        pushToast('Only authorized administrators can verify subscription payments.', 'error');
        return;
      }
      const req = (subscription.paymentRequests || []).find((r) => r.id === reqId);
      if (!req) return;
      const nextStatus = approve ? 'Verified' : 'Rejected';
      setSubscription((prev) => ({
        ...prev,
        paymentRequests: (prev.paymentRequests || []).map((r) =>
          r.id === reqId ? { ...r, status: nextStatus, verifiedBy: currentUser?.name || 'Admin' } : r
        ),
      }));
      addAuditLog(reqId, `Subscription ${nextStatus}`, `${req.planName} (₹${req.amount})`);
      pushToast(`Subscription request ${reqId} marked as ${nextStatus}.`, 'success');
    },
    [can, currentUser, subscription.paymentRequests, addAuditLog, pushToast]
  );

  const markNotificationRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const value = useMemo(
    () => ({
      clinics,
      currentClinic,
      staff,
      setStaff,
      registrationRequests,
      rolePermissions,
      effectivePermissions,
      patients: branchPatients,
      appointments: branchAppointments,
      allPatients: patients,
      allAppointments: appointments,
      dentalRecords,
      prescriptions: branchPrescriptions,
      invoices: branchInvoices,
      inventory: branchInventory,
      allPrescriptions: prescriptions,
      allInvoices: invoices,
      allInventory: inventory,
      branches: clinicBranches,
      availableBranches,
      activeBranch,
      activeBranchId,
      switchBranch,
      addBranch,
      subscription,
      setSubscription,
      announcement,
      setAnnouncement,
      notifications,
      auditLogs,
      currentUserId,
      currentUser,
      globalSearch,
      setGlobalSearch,
      dateFilter,
      setDateFilter,
      sidebarCollapsed,
      setSidebarCollapsed,
      toasts,
      can,
      pushToast,
      dismissToast,
      login,
      logout,
      submitRegistration,
      approveRegistration,
      rejectRegistration,
      updateRolePermissions,
      updateUserCustomPermissions,
      resetUserPermissions,
      updateStaffMember,
      toggleStaffStatus,
      addPatient,
      updatePatient,
      deletePatient,
      addAppointment,
      updateAppointment,
      deleteAppointment,
      saveDentalRecord,
      addPrescription,
      updatePrescription,
      deletePrescription,
      addInvoice,
      updateInvoice,
      recordPayment,
      cancelInvoice,
      addProduct,
      updateProduct,
      deleteProduct,
      submitSubscriptionPaymentRequest,
      verifySubscriptionPayment,
      markNotificationRead,
      markAllNotificationsRead,
      addNotification,
      addAuditLog,
    }),
    [
      clinics,
      currentClinic,
      staff,
      setStaff,
      registrationRequests,
      rolePermissions,
      effectivePermissions,
      patients,
      appointments,
      branchPatients,
      branchAppointments,
      branchPrescriptions,
      branchInvoices,
      branchInventory,
      clinicBranches,
      availableBranches,
      activeBranch,
      activeBranchId,
      switchBranch,
      addBranch,
      dentalRecords,
      prescriptions,
      invoices,
      inventory,
      subscription,
      setSubscription,
      announcement,
      setAnnouncement,
      notifications,
      auditLogs,
      currentUserId,
      currentUser,
      globalSearch,
      dateFilter,
      sidebarCollapsed,
      toasts,
      can,
      pushToast,
      dismissToast,
      login,
      logout,
      submitRegistration,
      approveRegistration,
      rejectRegistration,
      updateRolePermissions,
      updateUserCustomPermissions,
      resetUserPermissions,
      updateStaffMember,
      toggleStaffStatus,
      addPatient,
      updatePatient,
      deletePatient,
      addAppointment,
      updateAppointment,
      deleteAppointment,
      saveDentalRecord,
      addPrescription,
      updatePrescription,
      deletePrescription,
      addInvoice,
      updateInvoice,
      recordPayment,
      cancelInvoice,
      addProduct,
      updateProduct,
      deleteProduct,
      submitSubscriptionPaymentRequest,
      verifySubscriptionPayment,
      markNotificationRead,
      markAllNotificationsRead,
      addNotification,
      addAuditLog,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
