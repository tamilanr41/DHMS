import express from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../database/db.js';
import { requireAdminAuth, requireAdminPermission } from '../middleware/auth.js';
import { hashPassword, verifyPassword, generateId } from '../utils/password.js';
import { badRequest, forbidden, notFoundErr } from '../utils/errors.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

router.use(requireAdminAuth);

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function addDaysISO(dateStr, days) {
  const base = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(base.getTime())) return todayISO();
  base.setDate(base.getDate() + Number(days || 0));
  return base.toISOString().split('T')[0];
}

function addMonthsISO(dateStr, months) {
  const base = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(base.getTime())) return todayISO();
  base.setMonth(base.getMonth() + Number(months || 1));
  return base.toISOString().split('T')[0];
}

function mapMember(row) {
  const meta = row.meta || {};
  return {
    ...meta,
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    department: row.department || 'Operations',
    phone: row.phone || meta.contact || '',
    contact: row.phone || meta.contact || '',
    status: row.status,
    permissions: row.permissions || {},
    lastActive: row.last_active || '',
    joinedDate: meta.joinedDate || (row.created_at ? new Date(row.created_at).toISOString().split('T')[0] : ''),
  };
}

function mapRequest(row, planMap = {}, includeBlobs = false) {
  const d = row.data || {};
  const createdDate = row.created_at ? new Date(row.created_at).toISOString().split('T')[0] : '';
  const requestedPlanId = d.requestedPlanId || 'PLAN-TRIAL';
  const matchedPlan = planMap[requestedPlanId];
  const rawDocs = Array.isArray(d.documents) ? d.documents : [];
  const documents = includeBlobs
    ? rawDocs.map((doc) => ({ ...doc, hasFile: Boolean(doc?.dataUrl) }))
    : rawDocs.map((doc) => ({ ...doc, hasFile: Boolean(doc?.dataUrl), dataUrl: '' }));
  return {
    ...d,
    id: row.id,
    clinicName: row.clinic_name || d.clinicName || '',
    status: row.status || d.requestStatus || 'Pending',
    requestStatus: row.status || d.requestStatus || 'Pending',
    requestedPlanId,
    requestedPlanName: d.requestedPlanName || (matchedPlan ? matchedPlan.name : requestedPlanId === 'PLAN-TRIAL' ? 'Free Trial' : requestedPlanId),
    requestedPlanPrice: matchedPlan ? Number(matchedPlan.price || 0) : 0,
    documents,
    documentsStatus: d.documentsStatus || 'Pending',
    history: Array.isArray(d.history) ? d.history : [],
    submittedDate: d.submittedDate || d.registrationDate || createdDate,
    registrationDate: d.registrationDate || d.submittedDate || createdDate,
  };
}

function mapPlan(row) {
  const d = row.data || {};
  return {
    ...d,
    id: row.id,
    name: row.name,
    price: Number(row.price || 0),
    billingCycle: row.billing_cycle || d.billingCycle || 'Monthly',
    durationMonths: Number(d.durationMonths || (row.billing_cycle === 'Yearly' ? 12 : row.billing_cycle === 'Half-Yearly' ? 6 : 1)),
    status: row.status || 'Active',
    features: Array.isArray(d.features) ? d.features : [],
  };
}

function mapSubscription(row, clinicNameMap = {}, planNameMap = {}) {
  const d = row.data || {};
  return {
    ...d,
    id: row.id,
    clinicId: row.clinic_id || d.clinicId || '',
    clinicName: d.clinicName || clinicNameMap[row.clinic_id] || 'Unknown Clinic',
    planId: row.plan_id || d.planId || '',
    planName: d.planName || planNameMap[row.plan_id] || 'Standard',
    billingAmount: Number(d.billingAmount ?? d.amount ?? 0),
    startDate: row.start_date || d.startDate || '',
    endDate: row.end_date || d.expiryDate || '',
    expiryDate: row.end_date || d.expiryDate || '',
    paymentStatus: d.paymentStatus || (row.status === 'Free Trial' ? 'Free' : 'Paid'),
    status: row.status || 'Active',
  };
}

function mapTransaction(row, clinicNameMap = {}) {
  const d = row.data || {};
  return {
    ...d,
    id: row.id,
    clinicId: row.clinic_id || d.clinicId || '',
    clinicName: d.clinicName || clinicNameMap[row.clinic_id] || 'Unknown Clinic',
    amount: Number(row.amount || 0),
    status: row.status || 'Successful',
    date: row.date || d.paymentDate || '',
    paymentDate: row.date || d.paymentDate || '',
    paidAt: d.paidAt || row.created_at || row.date || '',
    paymentMethod: d.paymentMethod || 'UPI',
    upiRef: d.upiRef || d.razorpayPaymentId || d.referenceId || '',
    planId: d.planId || '',
    planName: d.planName || 'Subscription',
    invoiceNo: d.invoiceNo || `INV-${row.id}`,
    invoiceSent: Boolean(d.invoiceSent),
    payerName: d.payerName || '',
    payerEmail: d.payerEmail || '',
    gstAmount: Number(d.gstAmount || 0),
  };
}

function mapClinic(row, liveStats = {}, subByClinic = {}, planNameMap = {}) {
  const meta = row.meta || {};
  const branchList = Array.isArray(row.branches) ? row.branches : [];
  const stats = liveStats[row.id] || {};
  const sub = subByClinic[row.id];
  const resolvedPlanId = row.plan_id || sub?.planId || meta.subscriptionPlanId || 'PLAN-TRIAL';
  const resolvedPlanName =
    sub?.planName || meta.subscriptionPlanName || planNameMap[resolvedPlanId] || (resolvedPlanId === 'PLAN-TRIAL' ? 'Free Trial' : 'Standard');

  return {
    ...meta,
    id: row.id,
    name: row.name,
    clinicName: row.name,
    ownerName: row.owner_name || meta.ownerName || '',
    phone: row.phone || meta.contact || '',
    contact: row.phone || meta.contact || '',
    email: row.email || meta.email || '',
    address: row.address || meta.address || '',
    city: row.city || meta.location || '',
    location: row.city || meta.location || row.address || '',
    state: row.state || meta.state || '',
    gst: row.gst || meta.gst || '',
    status: row.status || 'Active',
    planId: resolvedPlanId,
    subscriptionPlanId: resolvedPlanId,
    subscriptionPlanName: resolvedPlanName,
    subscriptionStartDate: sub?.startDate || meta.subscriptionStartDate || (row.created_at ? new Date(row.created_at).toISOString().split('T')[0] : ''),
    subscriptionExpiryDate: sub?.expiryDate || meta.subscriptionExpiryDate || '',
    registrationDate: meta.registrationDate || (row.created_at ? new Date(row.created_at).toISOString().split('T')[0] : ''),
    branches: branchList.length || (typeof meta.branches === 'number' ? meta.branches : 1),
    branchList,
    doctorsCount: stats.doctorsCount ?? Number(meta.doctorsCount || 0),
    membersCount: stats.membersCount ?? Number(meta.membersCount || 0),
    patientsCount: stats.patientsCount ?? 0,
    appointmentsCount: stats.appointmentsCount ?? 0,
    clinicRevenue: Number(stats.clinicRevenue || 0),
    doctors: Array.isArray(stats.doctors) && stats.doctors.length ? stats.doctors : Array.isArray(meta.doctors) ? meta.doctors : [],
    documents: Array.isArray(meta.documents) ? meta.documents : [],
    activityHistory: Array.isArray(meta.activityHistory) ? meta.activityHistory : [],
  };
}

function mapTicket(row, clinicNameMap = {}) {
  const d = row.data || {};
  return {
    ...d,
    id: row.id,
    clinicId: row.clinic_id || d.clinicId || '',
    clinicName: row.clinic_name || d.clinicName || clinicNameMap[row.clinic_id] || '',
    subject: row.subject || d.subject || '',
    priority: row.priority || d.priority || 'Medium',
    status: row.status || d.status || 'Open',
    messages: Array.isArray(d.messages) ? d.messages : [],
    createdAt: d.createdAt || (row.created_at ? new Date(row.created_at).toISOString().split('T')[0] : ''),
  };
}

function computeOverallDocStatus(documents = []) {
  if (!documents.length) return 'Pending';
  if (documents.some((d) => d.status === 'Rejected')) return 'Rejected';
  if (documents.every((d) => d.status === 'Verified')) return 'Verified';
  return 'Pending';
}

const createMemberSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(128).optional(),
  role: z.enum(['Super Admin', 'Admin']).optional(),
  department: z.string().max(120).optional(),
  phone: z.string().max(40).optional(),
  contact: z.string().max(40).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  permissions: z.record(z.boolean()).optional(),
});

const createPlanSchema = z.object({
  id: z.string().max(80).optional(),
  name: z.string().min(2).max(100),
  price: z.coerce.number().min(0),
  billingCycle: z.string().max(40).optional(),
  durationMonths: z.coerce.number().min(1).max(60).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  description: z.string().max(500).optional(),
  features: z.array(z.string()).optional(),
  maxDoctors: z.coerce.number().optional(),
  maxBranches: z.coerce.number().optional(),
});

// ---- BOOTSTRAP ENTIRE SUPER ADMIN WITH LIVE CROSS-CLINIC DB MAPPING ----
router.get('/bootstrap', async (req, res, next) => {
  try {
    const [
      reqRes,
      clinicsRes,
      plansRes,
      subsRes,
      txRes,
      memRes,
      tktRes,
      logRes,
      ieRes,
      setRes,
      usersAggRes,
      patientsAggRes,
      apptsAggRes,
      invoicesAggRes,
      doctorsListRes,
    ] = await Promise.all([
      query('SELECT * FROM saas_clinic_requests ORDER BY created_at DESC'),
      query('SELECT * FROM clinics ORDER BY created_at DESC'),
      query('SELECT * FROM saas_plans ORDER BY price ASC'),
      query('SELECT * FROM saas_subscriptions ORDER BY created_at DESC'),
      query('SELECT * FROM saas_transactions ORDER BY created_at DESC'),
      query('SELECT * FROM admin_members ORDER BY created_at ASC'),
      query('SELECT * FROM support_tickets ORDER BY updated_at DESC'),
      query("SELECT * FROM audit_logs WHERE scope='admin' ORDER BY created_at DESC LIMIT 150"),
      query('SELECT * FROM import_export_logs ORDER BY created_at DESC LIMIT 100'),
      query("SELECT value FROM platform_settings WHERE key='global'"),
      query(`
        SELECT clinic_id,
               COUNT(*)::int AS members_count,
               COUNT(*) FILTER (WHERE LOWER(role) = 'doctor')::int AS doctors_count
        FROM users
        GROUP BY clinic_id
      `),
      query('SELECT clinic_id, COUNT(*)::int AS patients_count FROM patients GROUP BY clinic_id'),
      query('SELECT clinic_id, COUNT(*)::int AS appointments_count FROM appointments GROUP BY clinic_id'),
      query('SELECT clinic_id, COALESCE(SUM(paid), 0)::numeric AS paid_total FROM invoices GROUP BY clinic_id'),
      query(`
        SELECT id, clinic_id, name, specialty, qualification, doctor_type, status
        FROM users
        WHERE LOWER(role) = 'doctor'
        ORDER BY name ASC
      `),
    ]);

    const clinicNameMap = {};
    clinicsRes.rows.forEach((c) => { clinicNameMap[c.id] = c.name; });

    const planNameMap = {};
    const planMap = {};
    plansRes.rows.forEach((p) => {
      planNameMap[p.id] = p.name;
      planMap[p.id] = p;
    });

    const liveStats = {};
    usersAggRes.rows.forEach((r) => {
      liveStats[r.clinic_id] = {
        ...(liveStats[r.clinic_id] || {}),
        membersCount: r.members_count,
        doctorsCount: r.doctors_count,
      };
    });
    patientsAggRes.rows.forEach((r) => {
      liveStats[r.clinic_id] = {
        ...(liveStats[r.clinic_id] || {}),
        patientsCount: r.patients_count,
      };
    });
    apptsAggRes.rows.forEach((r) => {
      liveStats[r.clinic_id] = {
        ...(liveStats[r.clinic_id] || {}),
        appointmentsCount: r.appointments_count,
      };
    });
    invoicesAggRes.rows.forEach((r) => {
      liveStats[r.clinic_id] = {
        ...(liveStats[r.clinic_id] || {}),
        clinicRevenue: Number(r.paid_total || 0),
      };
    });
    doctorsListRes.rows.forEach((d) => {
      if (!liveStats[d.clinic_id]) liveStats[d.clinic_id] = {};
      if (!liveStats[d.clinic_id].doctors) liveStats[d.clinic_id].doctors = [];
      liveStats[d.clinic_id].doctors.push({
        id: d.id,
        name: d.name,
        specialization: d.specialty || d.doctor_type || 'General Dentistry',
        regNo: d.qualification || 'Verified',
        status: d.status || 'Active',
      });
    });

    const mappedSubscriptions = subsRes.rows.map((r) => mapSubscription(r, clinicNameMap, planNameMap));
    const subByClinic = {};
    mappedSubscriptions.forEach((s) => {
      if (s.clinicId && !subByClinic[s.clinicId]) {
        subByClinic[s.clinicId] = s;
      }
    });

    const mappedClinics = clinicsRes.rows.map((r) => mapClinic(r, liveStats, subByClinic, planNameMap));

    const platformSummary = {
      totalClinics: mappedClinics.length,
      totalPatients: mappedClinics.reduce((sum, c) => sum + Number(c.patientsCount || 0), 0),
      totalAppointments: mappedClinics.reduce((sum, c) => sum + Number(c.appointmentsCount || 0), 0),
      totalDoctors: mappedClinics.reduce((sum, c) => sum + Number(c.doctorsCount || 0), 0),
      totalMembers: mappedClinics.reduce((sum, c) => sum + Number(c.membersCount || 0), 0),
      totalClinicRevenue: mappedClinics.reduce((sum, c) => sum + Number(c.clinicRevenue || 0), 0),
    };

    res.json({
      ok: true,
      data: {
        requests: reqRes.rows.map((r) => mapRequest(r, planMap)),
        clinics: mappedClinics,
        plans: plansRes.rows.map(mapPlan),
        subscriptions: mappedSubscriptions,
        transactions: txRes.rows.map((r) => mapTransaction(r, clinicNameMap)),
        members: memRes.rows.map(mapMember),
        tickets: tktRes.rows.map((r) => mapTicket(r, clinicNameMap)),
        activityLogs: logRes.rows.map((r) => ({
          id: `ACT-${r.id}`,
          date: r.created_at,
          actor: r.actor_name,
          module: r.module,
          action: r.action,
          scope: r.scope,
          clinicId: r.clinic_id,
        })),
        importExportLogs: ieRes.rows.map((r) => ({
          id: r.id,
          type: r.type,
          format: r.format,
          reportType: r.report_type,
          ...(r.data || {}),
        })),
        platformSettings: setRes.rows[0]?.value || {},
        platformSummary,
        systemHealth: {
          dbStatus: 'connected',
          uptimeSeconds: Math.round(process.uptime()),
          nodeVersion: process.version,
          serverTime: new Date().toISOString(),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---- LAZY-LOAD REQUEST DOCUMENTS (KEEPS BOOTSTRAP FAST) ----
router.get('/requests/:id/documents', requireAdminPermission('clinics.view'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT id, data FROM saas_clinic_requests WHERE id=$1', [req.params.id]);
    if (!rows[0]) throw notFoundErr('Request not found');
    const docs = Array.isArray(rows[0].data?.documents) ? rows[0].data.documents : [];
    res.json({
      ok: true,
      data: docs.map((doc) => ({ ...doc, hasFile: Boolean(doc?.dataUrl) })),
    });
  } catch (err) {
    next(err);
  }
});

// ---- CLINIC REQUESTS & DOCUMENT VERIFICATION ----
router.post('/requests/:id/approve', requireAdminPermission('clinics.approve'), async (req, res, next) => {
  try {
    const result = await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM saas_clinic_requests WHERE id = $1 FOR UPDATE', [req.params.id]);
      const reqRow = rows[0];
      if (!reqRow) throw notFoundErr('Clinic request not found');
      if (reqRow.status === 'Approved') throw badRequest('Clinic request is already approved');

      const d = reqRow.data || {};
      const settingsRes = await client.query("SELECT value FROM platform_settings WHERE key='global'");
      const setVal = settingsRes.rows[0]?.value || {};
      const trialDays = Number(setVal.defaultTrialDays ?? setVal.trialDays ?? 30);

      const allClinicsRes = await client.query('SELECT id FROM clinics');
      const maxNum = allClinicsRes.rows.reduce((max, c) => {
        const m = String(c.id).match(/CLN-(\d+)/);
        return m ? Math.max(max, Number(m[1])) : max;
      }, 1000);
      const clinicId = `CLN-${maxNum + 1}`;
      const startDate = todayISO();

      const chosenPlanId = d.requestedPlanId || 'PLAN-TRIAL';
      const hasPaidOnboarding = Boolean(d.paymentInfo && Number(d.paymentInfo.amount || 0) > 0);
      const planRes = await client.query('SELECT * FROM saas_plans WHERE id = $1', [chosenPlanId]);
      const chosenPlan = planRes.rows[0];
      const finalPlanId = chosenPlan?.id || 'PLAN-TRIAL';
      const finalPlanName = chosenPlan?.name || (hasPaidOnboarding ? d.paymentInfo.planName || chosenPlanId : 'Free Trial');
      const finalStatus = hasPaidOnboarding && finalPlanId !== 'PLAN-TRIAL' ? 'Active' : 'Free Trial';
      const finalAmount = hasPaidOnboarding ? Number(d.paymentInfo.amount || chosenPlan?.price || 0) : 0;

      const expiryDate =
        finalPlanId === 'PLAN-YEARLY'
          ? addMonthsISO(startDate, 12)
          : finalPlanId === 'PLAN-HALF-YEARLY'
          ? addMonthsISO(startDate, 6)
          : finalPlanId === 'PLAN-MONTHLY'
          ? addMonthsISO(startDate, 1)
          : addDaysISO(startDate, trialDays);

      const verifiedDocs = (Array.isArray(d.documents) ? d.documents : []).map((doc) => ({ ...doc, status: 'Verified' }));

      const clinicMeta = {
        ...d,
        id: clinicId,
        status: finalStatus,
        registrationDate: startDate,
        subscriptionPlanId: finalPlanId,
        subscriptionPlanName: finalPlanName,
        subscriptionStartDate: startDate,
        subscriptionExpiryDate: expiryDate,
        documents: verifiedDocs,
        activityHistory: [
          { date: new Date().toISOString(), action: `Clinic approved (${clinicId}) — ${finalPlanName} (${startDate} to ${expiryDate})`, actor: req.admin.name },
        ],
      };

      const branchesJson = JSON.stringify([
        { id: 'BR-01', name: 'Main Branch', location: d.city || 'Primary', phone: d.contact || d.phone || '' },
      ]);

      await client.query(
        `INSERT INTO clinics (id, name, owner_name, phone, email, address, city, state, gst, status, plan_id, branches, meta)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          clinicId,
          reqRow.clinic_name,
          d.ownerName || d.doctorName || '',
          d.phone || d.contact || '',
          d.email || '',
          d.address || '',
          d.city || '',
          d.state || '',
          d.gst || '',
          finalStatus,
          finalPlanId,
          branchesJson,
          clinicMeta,
        ]
      );

      // Seed default role permissions for the newly approved clinic
      const defaultDoctorPerms = {
        dashboard: { view: true },
        appointments: { view: true, add: true, edit: true, delete: false, cancel: false },
        patients: { view: true, add: true, edit: true, delete: false },
        prescriptions: { view: true, add: true, edit: true },
        billing: { view: true, add: false, edit: false, cancel: false, export: false },
        revenue: { view: true, export: false },
        doctors: { view: true, add: false, edit: false, delete: false },
        inventory: { view: true, add: false, edit: false, delete: false },
        reports: { view: true, export: false },
        roles: { view: false, manage: false },
        subscriptions: { view: false, manage: false },
        settings: { view: true, edit: true },
      };
      const defaultReceptionistPerms = {
        dashboard: { view: true },
        appointments: { view: true, add: true, edit: true, delete: false, cancel: true },
        patients: { view: true, add: true, edit: true, delete: false },
        prescriptions: { view: true, add: false, edit: false },
        billing: { view: true, add: true, edit: true, cancel: false, export: false },
        revenue: { view: true, export: false },
        doctors: { view: true, add: false, edit: false, delete: false },
        inventory: { view: true, add: true, edit: true, delete: false },
        reports: { view: false, export: false },
        roles: { view: false, manage: false },
        subscriptions: { view: false, manage: false },
        settings: { view: true, edit: true },
      };
      await client.query(
        `INSERT INTO role_permissions (clinic_id, role, permissions)
         VALUES ($1, 'doctor', $2), ($1, 'receptionist', $3)
         ON CONFLICT (clinic_id, role) DO NOTHING`,
        [clinicId, JSON.stringify(defaultDoctorPerms), JSON.stringify(defaultReceptionistPerms)]
      );

      const subId = generateId('SUB');
      const subData = {
        id: subId,
        clinicId,
        clinicName: reqRow.clinic_name,
        planId: finalPlanId,
        planName: finalPlanName,
        billingAmount: finalAmount,
        startDate,
        expiryDate,
        paymentStatus: hasPaidOnboarding ? 'Paid' : 'Free',
        paymentMethod: d.paymentInfo?.method || '',
        upiRef: d.paymentInfo?.referenceId || '',
        status: finalStatus,
      };
      await client.query(
        `INSERT INTO saas_subscriptions (id, clinic_id, plan_id, status, start_date, end_date, data)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [subId, clinicId, finalPlanId, finalStatus, startDate, expiryDate, subData]
      );

      // Link any onboarding saas_transactions row(s) to the newly assigned clinic_id
      await client.query(
        `UPDATE saas_transactions
         SET clinic_id = $1,
             data = jsonb_set(COALESCE(data, '{}'::jsonb), '{clinicId}', to_jsonb($1::text))
         WHERE clinic_id IS NULL
           AND (data->>'requestId' = $2 OR LOWER(COALESCE(data->>'payerEmail', '')) = LOWER($3))`,
        [clinicId, reqRow.id, d.email || '']
      );

      const updatedReqData = {
        ...d,
        clinicId,
        requestStatus: 'Approved',
        documentsStatus: 'Verified',
        documents: verifiedDocs,
        history: [
          { date: new Date().toISOString(), action: `Approved — assigned ${clinicId} & started trial (${startDate} to ${expiryDate})`, by: req.admin.name },
          ...(Array.isArray(d.history) ? d.history : []),
        ],
      };
      await client.query(
        "UPDATE saas_clinic_requests SET status='Approved', data=$1, updated_at=NOW() WHERE id=$2",
        [updatedReqData, reqRow.id]
      );

      return { requestId: reqRow.id, clinicId, subscription: subData, clinic: { ...clinicMeta, name: reqRow.clinic_name } };
    });

    await logAudit({
      scope: 'admin',
      actorId: req.admin.id,
      actorName: req.admin.name,
      module: 'Clinics',
      action: `Approved clinic request ${req.params.id} -> ${result.clinicId}`,
    });
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/requests/:id/status', requireAdminPermission('clinics.view'), async (req, res, next) => {
  try {
    const { status, reason = '', data = {} } = req.body || {};
    const existing = await query('SELECT * FROM saas_clinic_requests WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Request not found');
    const prev = existing.rows[0].data || {};
    const nextStatus = status || existing.rows[0].status;
    if (nextStatus === 'Rejected' && req.admin.role !== 'Super Admin' && !req.admin.permissions?.['clinics.reject']) {
      throw forbidden('Missing admin permission: clinics.reject');
    }
    const merged = {
      ...prev,
      ...data,
      status: nextStatus,
      requestStatus: nextStatus,
      rejectionReason: nextStatus === 'Rejected' ? reason : prev.rejectionReason,
      history: [
        { date: new Date().toISOString(), action: reason ? `Status changed to ${nextStatus}: ${reason}` : `Status changed to ${nextStatus}`, by: req.admin.name },
        ...(Array.isArray(prev.history) ? prev.history : []),
      ],
    };
    await query('UPDATE saas_clinic_requests SET status=$1, data=$2, updated_at=NOW() WHERE id=$3', [nextStatus, merged, req.params.id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Clinics', action: `Request ${req.params.id} status changed to ${nextStatus}` });
    res.json({ ok: true, data: merged });
  } catch (err) {
    next(err);
  }
});

router.put('/requests/:id/documents/:docId', requireAdminPermission('clinics.verifyDocs'), async (req, res, next) => {
  try {
    const { status, remarks = '' } = req.body || {};
    const existing = await query('SELECT * FROM saas_clinic_requests WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Request not found');
    const prev = existing.rows[0].data || {};
    const docs = (Array.isArray(prev.documents) ? prev.documents : []).map((d) =>
      d.id === req.params.docId ? { ...d, status, remarks: remarks !== '' ? remarks : d.remarks } : d
    );
    const overall = computeOverallDocStatus(docs);
    const merged = {
      ...prev,
      documents: docs,
      documentsStatus: overall,
      history: [
        { date: new Date().toISOString(), action: `Document ${req.params.docId} marked ${status}`, by: req.admin.name },
        ...(Array.isArray(prev.history) ? prev.history : []),
      ],
    };
    await query('UPDATE saas_clinic_requests SET data=$1, updated_at=NOW() WHERE id=$2', [merged, req.params.id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Clinics', action: `Document ${req.params.docId} on ${req.params.id} marked ${status}` });
    res.json({ ok: true, data: merged });
  } catch (err) {
    next(err);
  }
});

// ---- CLINICS ----
router.put('/clinics/:id', requireAdminPermission('clinics.edit'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM clinics WHERE id=$1', [req.params.id]);
    const row = existing.rows[0];
    if (!row) throw notFoundErr('Clinic not found');
    const body = req.body || {};

    if (body.status && body.status === 'Suspended' && req.admin.role !== 'Super Admin' && !req.admin.permissions?.['clinics.suspend']) {
      throw forbidden('Missing admin permission: clinics.suspend');
    }

    const prevMeta = row.meta || {};
    const historyAction = body.status && body.status !== row.status
      ? `Clinic status changed to ${body.status}`
      : 'Clinic profile information updated';
    const meta = {
      ...prevMeta,
      ...body,
      activityHistory: [
        { date: new Date().toISOString(), action: historyAction, actor: req.admin.name },
        ...(Array.isArray(prevMeta.activityHistory) ? prevMeta.activityHistory : []),
      ],
    };

    const branches = Array.isArray(body.branchList) ? JSON.stringify(body.branchList) : JSON.stringify(row.branches || []);

    await query(
      `UPDATE clinics
       SET name=$1, owner_name=$2, status=$3, phone=$4, email=$5, address=$6,
           city=$7, state=$8, gst=$9, plan_id=$10, branches=$11, meta=$12, updated_at=NOW()
       WHERE id=$13`,
      [
        body.name ?? body.clinicName ?? row.name,
        body.ownerName ?? row.owner_name,
        body.status ?? row.status,
        body.phone ?? body.contact ?? row.phone,
        body.email ?? row.email,
        body.address ?? row.address,
        body.city ?? body.location ?? row.city,
        body.state ?? row.state,
        body.gst ?? row.gst,
        body.planId ?? body.subscriptionPlanId ?? row.plan_id,
        branches,
        meta,
        req.params.id,
      ]
    );
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Clinics', action: `${historyAction} (${req.params.id})` });
    res.json({ ok: true, data: meta });
  } catch (err) {
    next(err);
  }
});

// ---- PLANS ----
router.post('/plans', requireAdminPermission('subscriptions.createPlan'), async (req, res, next) => {
  try {
    const parsed = createPlanSchema.parse(req.body || {});
    const id = parsed.id || `PLAN-${parsed.name.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}-${Date.now().toString().slice(-3)}`;
    const today = todayISO();
    const payload = {
      ...req.body,
      ...parsed,
      id,
      billingCycle: parsed.billingCycle || 'Monthly',
      durationMonths: parsed.durationMonths || 1,
      status: parsed.status || 'Active',
      createdAt: today,
      updatedAt: today,
    };
    await query(
      `INSERT INTO saas_plans (id, name, price, billing_cycle, status, data) VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, payload.name, Number(payload.price), payload.billingCycle, payload.status, payload]
    );
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Subscriptions', action: `Created plan ${payload.name}` });
    res.status(201).json({ ok: true, data: payload });
  } catch (err) {
    next(err);
  }
});

router.put('/plans/:id', requireAdminPermission('subscriptions.editPlan'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM saas_plans WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Plan not found');
    const merged = {
      ...(existing.rows[0].data || {}),
      ...(req.body || {}),
      id: req.params.id,
      updatedAt: todayISO(),
    };
    await query(
      'UPDATE saas_plans SET name=$1, price=$2, billing_cycle=$3, status=$4, data=$5, updated_at=NOW() WHERE id=$6',
      [merged.name, Number(merged.price || 0), merged.billingCycle || 'Monthly', merged.status || 'Active', merged, req.params.id]
    );
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Subscriptions', action: `Updated plan ${req.params.id}` });
    res.json({ ok: true, data: merged });
  } catch (err) {
    next(err);
  }
});

router.delete('/plans/:id', requireAdminPermission('subscriptions.deletePlan'), async (req, res, next) => {
  try {
    const activeSubs = await query(
      "SELECT COUNT(*)::int AS cnt FROM saas_subscriptions WHERE plan_id=$1 AND status IN ('Active', 'Free Trial')",
      [req.params.id]
    );
    if ((activeSubs.rows[0]?.cnt || 0) > 0) {
      throw badRequest('Cannot delete a plan with active or trial subscriptions. Deactivate it instead.');
    }
    await query('DELETE FROM saas_plans WHERE id=$1', [req.params.id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Subscriptions', action: `Deleted plan ${req.params.id}` });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---- SUBSCRIPTIONS ----
router.post('/subscriptions/:id/extend', requireAdminPermission('subscriptions.extendTrial'), async (req, res, next) => {
  try {
    const days = Number(req.body?.days || 14);
    if (!Number.isFinite(days) || days <= 0 || days > 365) throw badRequest('Days must be between 1 and 365');
    const result = await withTransaction(async (client) => {
      const subRes = await client.query('SELECT * FROM saas_subscriptions WHERE id=$1 FOR UPDATE', [req.params.id]);
      const sub = subRes.rows[0];
      if (!sub) throw notFoundErr('Subscription not found');
      const today = todayISO();
      const baseExpiry = sub.end_date && sub.end_date >= today ? sub.end_date : today;
      const newExpiry = addDaysISO(baseExpiry, days);
      const nextStatus = sub.plan_id === 'PLAN-TRIAL' ? 'Free Trial' : 'Active';
      const subData = { ...(sub.data || {}), expiryDate: newExpiry, endDate: newExpiry, status: nextStatus };

      await client.query(
        'UPDATE saas_subscriptions SET end_date=$1, status=$2, data=$3, updated_at=NOW() WHERE id=$4',
        [newExpiry, nextStatus, subData, sub.id]
      );
      if (sub.clinic_id) {
        const clnRes = await client.query('SELECT meta FROM clinics WHERE id=$1', [sub.clinic_id]);
        if (clnRes.rows[0]) {
          const meta = {
            ...(clnRes.rows[0].meta || {}),
            subscriptionExpiryDate: newExpiry,
            activityHistory: [
              { date: new Date().toISOString(), action: `Subscription extended by ${days} days to ${newExpiry}`, actor: req.admin.name },
              ...((clnRes.rows[0].meta || {}).activityHistory || []),
            ],
          };
          await client.query('UPDATE clinics SET status=$1, meta=$2, updated_at=NOW() WHERE id=$3', [nextStatus, meta, sub.clinic_id]);
        }
      }
      return { id: sub.id, clinicId: sub.clinic_id, expiryDate: newExpiry, status: nextStatus };
    });
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Subscriptions', action: `Extended ${req.params.id} by ${days} days` });
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/subscriptions/:id/renew', requireAdminPermission('subscriptions.renew'), async (req, res, next) => {
  try {
    const { planId, paymentMethod = 'UPI AutoPay' } = req.body || {};
    if (!planId) throw badRequest('planId is required');
    const result = await withTransaction(async (client) => {
      const [subRes, planRes, settingsRes] = await Promise.all([
        client.query('SELECT * FROM saas_subscriptions WHERE id=$1 FOR UPDATE', [req.params.id]),
        client.query('SELECT * FROM saas_plans WHERE id=$1', [planId]),
        client.query("SELECT value FROM platform_settings WHERE key='global'"),
      ]);
      const sub = subRes.rows[0];
      const planRow = planRes.rows[0];
      if (!sub) throw notFoundErr('Subscription not found');
      if (!planRow) throw notFoundErr('Plan not found');

      const plan = mapPlan(planRow);
      const startDate = todayISO();
      const expiryDate = addMonthsISO(startDate, plan.durationMonths);
      const isTrial = plan.id === 'PLAN-TRIAL' || plan.price === 0;
      const newStatus = isTrial ? 'Free Trial' : 'Active';
      const subData = {
        ...(sub.data || {}),
        planId: plan.id,
        planName: plan.name,
        billingAmount: plan.price,
        startDate,
        expiryDate,
        endDate: expiryDate,
        paymentStatus: isTrial ? 'Free' : 'Paid',
        status: newStatus,
      };

      await client.query(
        'UPDATE saas_subscriptions SET plan_id=$1, status=$2, start_date=$3, end_date=$4, data=$5, updated_at=NOW() WHERE id=$6',
        [plan.id, newStatus, startDate, expiryDate, subData, sub.id]
      );

      let clinicName = subData.clinicName || 'Clinic';
      if (sub.clinic_id) {
        const clnRes = await client.query('SELECT name, meta FROM clinics WHERE id=$1', [sub.clinic_id]);
        if (clnRes.rows[0]) {
          clinicName = clnRes.rows[0].name;
          const meta = {
            ...(clnRes.rows[0].meta || {}),
            subscriptionPlanId: plan.id,
            subscriptionPlanName: plan.name,
            subscriptionStartDate: startDate,
            subscriptionExpiryDate: expiryDate,
            activityHistory: [
              { date: new Date().toISOString(), action: `Switched/renewed plan to ${plan.name} (${startDate} – ${expiryDate})`, actor: req.admin.name },
              ...((clnRes.rows[0].meta || {}).activityHistory || []),
            ],
          };
          await client.query(
            'UPDATE clinics SET plan_id=$1, status=$2, meta=$3, updated_at=NOW() WHERE id=$4',
            [plan.id, newStatus, meta, sub.clinic_id]
          );
        }
      }

      let transaction = null;
      if (!isTrial && plan.price > 0) {
        const gstPct = Number(settingsRes.rows[0]?.value?.gstPercentage || 18);
        const gstAmount = Math.round(plan.price - plan.price / (1 + gstPct / 100));
        const txnId = generateId('TXN');
        const txData = {
          id: txnId,
          clinicId: sub.clinic_id,
          clinicName,
          planId: plan.id,
          planName: plan.name,
          paymentDate: startDate,
          paymentMethod,
          amount: plan.price,
          status: 'Successful',
          invoiceNo: `INV-${new Date().getFullYear()}-${txnId.replace('TXN-', '')}`,
          gstAmount,
          notes: `${plan.name} subscription renewal/upgrade`,
        };
        await client.query(
          `INSERT INTO saas_transactions (id, clinic_id, amount, status, date, data)
           VALUES ($1,$2,$3,'Successful',$4,$5)`,
          [txnId, sub.clinic_id, plan.price, startDate, txData]
        );
        transaction = txData;
      }

      return { subscription: subData, transaction };
    });
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Subscriptions', action: `Renewed/upgraded ${req.params.id} to ${planId}` });
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/subscriptions/:id/cancel', requireAdminPermission('subscriptions.renew'), async (req, res, next) => {
  try {
    await withTransaction(async (client) => {
      const subRes = await client.query('SELECT * FROM saas_subscriptions WHERE id=$1 FOR UPDATE', [req.params.id]);
      const sub = subRes.rows[0];
      if (!sub) throw notFoundErr('Subscription not found');
      const subData = { ...(sub.data || {}), status: 'Expired', paymentStatus: 'Cancelled' };
      await client.query("UPDATE saas_subscriptions SET status='Expired', data=$1, updated_at=NOW() WHERE id=$2", [subData, sub.id]);
      if (sub.clinic_id) {
        await client.query("UPDATE clinics SET status='Expired', updated_at=NOW() WHERE id=$1", [sub.clinic_id]);
      }
    });
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Subscriptions', action: `Cancelled subscription ${req.params.id}` });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---- TRANSACTIONS IMPORT & EXPORT LOGS ----
router.post('/transactions/import', requireAdminPermission('revenue.importExport'), async (req, res, next) => {
  try {
    const records = Array.isArray(req.body?.records) ? req.body.records : [];
    const imported = [];
    await withTransaction(async (client) => {
      for (const r of records) {
        if (!r?.id) continue;
        const exists = await client.query('SELECT id FROM saas_transactions WHERE id=$1', [r.id]);
        if (exists.rows.length > 0) continue;
        const amount = Number(r.amount) || 0;
        const paymentDate = r.paymentDate || todayISO();
        const payload = {
          id: String(r.id),
          clinicId: r.clinicId || '',
          clinicName: r.clinicName || 'Imported Clinic',
          planId: r.planId || 'PLAN-MONTHLY',
          planName: r.planName || 'Monthly',
          paymentDate,
          paymentMethod: r.paymentMethod || 'Imported',
          amount,
          status: r.status || 'Successful',
          invoiceNo: r.invoiceNo || `INV-IMP-${r.id}`,
          gstAmount: Math.round(amount * 0.1525),
          notes: 'Imported via CSV',
        };
        await client.query(
          `INSERT INTO saas_transactions (id, clinic_id, amount, status, date, data)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [payload.id, payload.clinicId || null, amount, payload.status, paymentDate, payload]
        );
        imported.push(payload);
      }
      const logId = generateId('IE');
      await client.query(
        `INSERT INTO import_export_logs (id, type, format, report_type, data)
         VALUES ($1,'Import','CSV','Transaction History',$2)`,
        [logId, { dateRange: 'Uploaded File', recordsCount: imported.length, status: 'Completed', createdAt: new Date().toISOString(), actor: req.admin.name }]
      );
    });
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Revenue', action: `Imported ${imported.length} transactions` });
    res.json({ ok: true, data: { importedCount: imported.length, records: imported } });
  } catch (err) {
    next(err);
  }
});

router.post('/import-export-logs', requireAdminPermission('revenue.reports'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const id = generateId('IE');
    const data = {
      dateRange: body.dateRange || 'All Time',
      recordsCount: Number(body.recordsCount || 0),
      status: 'Completed',
      createdAt: new Date().toISOString(),
      actor: req.admin.name,
    };
    await query(
      `INSERT INTO import_export_logs (id, type, format, report_type, data)
       VALUES ($1,$2,$3,$4,$5)`,
      [id, body.type || 'Export', body.format || 'CSV', body.reportType || 'Report', data]
    );
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Revenue', action: `Exported ${body.reportType || 'Report'} as ${body.format || 'CSV'}` });
    res.status(201).json({ ok: true, data: { id, ...body, ...data } });
  } catch (err) {
    next(err);
  }
});

// ---- SUPPORT TICKETS ----
router.post('/tickets/:id/reply', requireAdminPermission('support.reply'), async (req, res, next) => {
  try {
    const { text, isInternal = false } = req.body || {};
    if (!text || !String(text).trim()) throw badRequest('Reply text is required');
    const existing = await query('SELECT * FROM support_tickets WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Ticket not found');
    const prev = existing.rows[0].data || {};
    const nextStatus = !isInternal && existing.rows[0].status === 'New' ? 'In Progress' : existing.rows[0].status;
    const msg = {
      id: `MSG-${Date.now()}`,
      sender: `${req.admin.name} (${req.admin.role})`,
      role: 'admin',
      time: new Date().toISOString(),
      text: String(text).trim(),
      isInternal: Boolean(isInternal),
    };
    const merged = {
      ...prev,
      id: req.params.id,
      status: nextStatus,
      messages: [...(Array.isArray(prev.messages) ? prev.messages : []), msg],
    };
    await query('UPDATE support_tickets SET status=$1, data=$2, updated_at=NOW() WHERE id=$3', [nextStatus, merged, req.params.id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Support', action: `${isInternal ? 'Added internal note' : 'Replied'} on ticket ${req.params.id}` });
    res.json({ ok: true, data: merged });
  } catch (err) {
    next(err);
  }
});

router.put('/tickets/:id', requireAdminPermission('support.view'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM support_tickets WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Ticket not found');
    const merged = { ...(existing.rows[0].data || {}), ...(req.body || {}), id: req.params.id };
    await query(
      'UPDATE support_tickets SET status=$1, priority=$2, data=$3, updated_at=NOW() WHERE id=$4',
      [merged.status || existing.rows[0].status, merged.priority || existing.rows[0].priority, merged, req.params.id]
    );
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Support', action: `Updated ticket ${req.params.id}` });
    res.json({ ok: true, data: merged });
  } catch (err) {
    next(err);
  }
});

router.delete('/tickets/:id', requireAdminPermission('support.delete'), async (req, res, next) => {
  try {
    await query('DELETE FROM support_tickets WHERE id=$1', [req.params.id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Support', action: `Deleted ticket ${req.params.id}` });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---- MEMBERS & PERMISSIONS (HARDENED) ----
router.post('/members', requireAdminPermission('members.add'), async (req, res, next) => {
  try {
    const parsed = createMemberSchema.parse(req.body || {});
    if (parsed.role === 'Super Admin' && req.admin.role !== 'Super Admin') {
      throw forbidden('Only a Super Admin can create another Super Admin account.');
    }
    const id = req.body?.id || generateId('MEM');
    const passwordHash = await hashPassword(parsed.password || 'Admin@123');
    const phone = parsed.phone || parsed.contact || '';
    const joinedDate = todayISO();
    const meta = { joinedDate, contact: phone };
    await query(
      `INSERT INTO admin_members (id, name, email, password_hash, role, department, phone, status, permissions, meta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        id,
        parsed.name.trim(),
        parsed.email.trim().toLowerCase(),
        passwordHash,
        parsed.role || 'Admin',
        parsed.department || 'Operations',
        phone,
        parsed.status || 'Active',
        parsed.permissions || {},
        meta,
      ]
    );
    const created = await query('SELECT * FROM admin_members WHERE id=$1', [id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Members', action: `Added member ${parsed.name} (${parsed.role || 'Admin'})` });
    res.status(201).json({ ok: true, data: mapMember(created.rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.put('/members/:id', requireAdminPermission('members.edit'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM admin_members WHERE id=$1', [req.params.id]);
    const target = existing.rows[0];
    if (!target) throw notFoundErr('Member not found');

    if (target.role === 'Super Admin' && req.admin.role !== 'Super Admin') {
      throw forbidden('Cannot modify a Super Admin account.');
    }
    const body = req.body || {};
    if (body.role === 'Super Admin' && target.role !== 'Super Admin' && req.admin.role !== 'Super Admin') {
      throw forbidden('Only a Super Admin can grant the Super Admin role.');
    }

    const nextRole = target.role === 'Super Admin' ? 'Super Admin' : (body.role ?? target.role);
    const nextPermissions = target.role === 'Super Admin' ? (target.permissions || {}) : (body.permissions ?? target.permissions ?? {});

    await query(
      `UPDATE admin_members
       SET name=$1, role=$2, department=$3, phone=$4, status=$5, permissions=$6, updated_at=NOW()
       WHERE id=$7`,
      [
        body.name ?? target.name,
        nextRole,
        body.department ?? target.department,
        body.phone ?? body.contact ?? target.phone,
        body.status ?? target.status,
        nextPermissions,
        req.params.id,
      ]
    );
    const updated = await query('SELECT * FROM admin_members WHERE id=$1', [req.params.id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Members', action: `Updated member ${req.params.id}` });
    res.json({ ok: true, data: mapMember(updated.rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.delete('/members/:id', requireAdminPermission('members.edit'), async (req, res, next) => {
  try {
    if (req.params.id === req.admin.id) throw badRequest('You cannot delete your own active account.');
    const existing = await query('SELECT role, name FROM admin_members WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Member not found');
    if (existing.rows[0].role === 'Super Admin') throw forbidden('Cannot delete a Super Admin account.');
    await query('DELETE FROM admin_members WHERE id=$1', [req.params.id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Members', action: `Removed member ${existing.rows[0].name} (${req.params.id})` });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---- OWN PROFILE UPDATE ----
router.put('/profile', async (req, res, next) => {
  try {
    const body = req.body || {};
    const existing = await query('SELECT * FROM admin_members WHERE id=$1', [req.admin.id]);
    const me = existing.rows[0];
    if (!me) throw notFoundErr('Admin profile not found');

    let nextPasswordHash = me.password_hash;
    if (body.newPassword) {
      if (!body.currentPassword) throw badRequest('Current password is required to set a new password.');
      const valid = await verifyPassword(String(body.currentPassword), me.password_hash);
      if (!valid) throw badRequest('Current password is incorrect.');
      if (String(body.newPassword).length < 6) throw badRequest('New password must be at least 6 characters.');
      nextPasswordHash = await hashPassword(String(body.newPassword));
    }

    await query(
      `UPDATE admin_members SET name=$1, phone=$2, department=$3, password_hash=$4, updated_at=NOW() WHERE id=$5`,
      [body.name ?? me.name, body.phone ?? body.contact ?? me.phone, body.department ?? me.department, nextPasswordHash, req.admin.id]
    );
    const updated = await query('SELECT * FROM admin_members WHERE id=$1', [req.admin.id]);
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Settings', action: 'Updated own profile' });
    res.json({ ok: true, data: mapMember(updated.rows[0]) });
  } catch (err) {
    next(err);
  }
});

// ---- AUDIT LOGS VIEWER (FULL IMMUTABLE TRAIL) ----
router.get('/audit-logs', requireAdminPermission('settings.view'), async (req, res, next) => {
  try {
    const scope = String(req.query.scope || 'all');
    const mod = String(req.query.module || '');
    const limit = Math.min(500, Math.max(20, Number(req.query.limit || 200)));
    const conditions = [];
    const params = [];
    if (scope === 'admin' || scope === 'clinic') {
      params.push(scope);
      conditions.push(`scope = $${params.length}`);
    }
    if (mod) {
      params.push(mod);
      conditions.push(`module = $${params.length}`);
    }
    params.push(limit);
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT id, scope, clinic_id, actor_id, actor_name, module, action, details, created_at
       FROM audit_logs ${whereSql} ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    );
    res.json({
      ok: true,
      data: rows.map((r) => ({
        id: `AUD-${r.id}`,
        scope: r.scope,
        clinicId: r.clinic_id || '',
        actorId: r.actor_id || '',
        actor: r.actor_name,
        module: r.module,
        action: r.action,
        details: r.details || {},
        date: r.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// ---- TRIAL / PLAN EXPIRY ENFORCEMENT ENGINE ----
router.post('/subscriptions/run-expiry-check', requireAdminPermission('subscriptions.renew'), async (req, res, next) => {
  try {
    const settingsRes = await query("SELECT value FROM platform_settings WHERE key='global'");
    const graceDays = Number(settingsRes.rows[0]?.value?.gracePeriodDays ?? 3);
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    const subsRes = await query(
      "SELECT * FROM saas_subscriptions WHERE status IN ('Active', 'Free Trial')"
    );

    const warned = [];
    const expired = [];

    for (const sub of subsRes.rows) {
      if (!sub.end_date) continue;
      const exp = new Date(sub.end_date);
      if (Number.isNaN(exp.getTime())) continue;
      const remainingDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const clinicId = sub.clinic_id;

      if (remainingDays >= 0 && remainingDays <= 7) {
        warned.push({ subscriptionId: sub.id, clinicId, remainingDays, expiryDate: sub.end_date });
        if (clinicId) {
          const ntfId = `NTF-EXP-${sub.id}-${todayStr}`;
          await query(
            `INSERT INTO clinic_notifications (id, clinic_id, title, message, type, read, data)
             VALUES ($1,$2,$3,$4,'warning',FALSE,$5)
             ON CONFLICT (id) DO NOTHING`,
            [
              ntfId,
              clinicId,
              remainingDays === 0 ? 'Plan Expires Today' : `Plan Expiring in ${remainingDays} Day(s)`,
              `Your ${sub.data?.planName || 'subscription'} plan expires on ${sub.end_date}. Please renew to avoid service interruption.`,
              { category: 'Subscription Expiry', expiryDate: sub.end_date, remainingDays },
            ]
          );
        }
      } else if (remainingDays < -graceDays) {
        expired.push({ subscriptionId: sub.id, clinicId, remainingDays, expiryDate: sub.end_date });
        const nextData = { ...(sub.data || {}), status: 'Expired' };
        await query("UPDATE saas_subscriptions SET status='Expired', data=$1, updated_at=NOW() WHERE id=$2", [nextData, sub.id]);
        if (clinicId) {
          await query("UPDATE clinics SET status='Expired', updated_at=NOW() WHERE id=$1", [clinicId]);
          const ntfId = `NTF-EXPIRED-${sub.id}-${todayStr}`;
          await query(
            `INSERT INTO clinic_notifications (id, clinic_id, title, message, type, read, data)
             VALUES ($1,$2,'Subscription Expired',$3,'error',FALSE,$4)
             ON CONFLICT (id) DO NOTHING`,
            [
              ntfId,
              clinicId,
              `Your subscription expired on ${sub.end_date} (after ${graceDays}-day grace period). Contact ZNS Solution to renew.`,
              { category: 'Subscription Expiry', expiryDate: sub.end_date },
            ]
          );
        }
      }
    }

    await logAudit({
      scope: 'admin',
      actorId: req.admin.id,
      actorName: req.admin.name,
      module: 'Subscriptions',
      action: `Expiry check completed: ${warned.length} expiring soon, ${expired.length} marked Expired`,
    });

    res.json({ ok: true, data: { checked: subsRes.rows.length, warned, expired, graceDays } });
  } catch (err) {
    next(err);
  }
});

// ---- CLINIC SUPPORT & USER TROUBLESHOOTING (Roles, Status, Password Reset, Create User) ----
router.get('/clinics/:clinicId/users', async (req, res, next) => {
  try {
    const { clinicId } = req.params;
    const { rows } = await query(
      `SELECT id, staff_id, clinic_id, first_name, last_name, name, email, role,
              is_clinic_admin, phone, qualification, doctor_type, specialty,
              assigned_branch, branch_location, authorized_branches, status, created_at
       FROM users
       WHERE clinic_id = $1
       ORDER BY is_clinic_admin DESC, created_at ASC`,
      [clinicId]
    );
    res.json({
      ok: true,
      data: rows.map((u) => ({
        id: u.id,
        staffId: u.staff_id || u.id,
        clinicId: u.clinic_id,
        name: u.name,
        firstName: u.first_name || '',
        lastName: u.last_name || '',
        email: u.email,
        role: u.role,
        isClinicAdmin: Boolean(u.is_clinic_admin),
        phone: u.phone || '',
        qualification: u.qualification || '',
        doctorType: u.doctor_type || '',
        specialty: u.specialty || '',
        assignedBranch: u.assigned_branch || 'Main Branch',
        status: u.status || 'Active',
        createdAt: u.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/clinics/:clinicId/users', async (req, res, next) => {
  try {
    const { clinicId } = req.params;
    const schema = z.object({
      name: z.string().trim().min(2).max(150),
      email: z.string().trim().email().max(160),
      role: z.enum(['doctor', 'receptionist', 'Doctor', 'Receptionist']).default('doctor'),
      isClinicAdmin: z.boolean().optional(),
      phone: z.string().max(40).optional(),
      specialty: z.string().max(120).optional(),
      password: z.string().min(8).max(200),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message || 'Invalid user details');

    const { name, email, role, isClinicAdmin, phone, specialty, password } = parsed.data;
    const emailLower = email.toLowerCase();
    const dbRole = String(role).toLowerCase() === 'receptionist' ? 'receptionist' : 'doctor';
    const dup = await query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [emailLower]);
    if (dup.rows.length > 0) throw badRequest(`Email ${emailLower} is already in use.`);

    const userId = generateId('USR');
    const staffId = generateId('STF');
    const passwordHash = await hashPassword(password);
    const parts = name.split(/\s+/);
    const firstName = parts[0] || name;
    const lastName = parts.slice(1).join(' ');

    await query(
      `INSERT INTO users (
         id, staff_id, clinic_id, first_name, last_name, name, role, is_clinic_admin,
         email, password_hash, phone, qualification, doctor_type, specialty,
         assigned_branch, branch_location, authorized_branches, gender, status, avatar_color
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'',$12,$13,'Main Branch','', $14,'','Active',$15)`,
      [
        userId,
        staffId,
        clinicId,
        firstName,
        lastName,
        name,
        dbRole,
        dbRole === 'doctor' ? Boolean(isClinicAdmin) : false,
        emailLower,
        passwordHash,
        phone || '',
        dbRole === 'doctor' ? 'Consulting Doctor' : '',
        specialty || (dbRole === 'doctor' ? 'General Dentistry' : 'Front Desk'),
        JSON.stringify(['Main Branch']),
        dbRole === 'doctor' ? '#063B7E' : '#2563EB',
      ]
    );

    await logAudit({
      scope: 'admin',
      clinicId,
      actorId: req.admin.id,
      actorName: req.admin.name,
      module: 'Clinic Support',
      action: `Created ${dbRole} account (${emailLower}${isClinicAdmin && dbRole === 'doctor' ? ' · Admin' : ''}) for clinic ${clinicId}`,
    });

    res.status(201).json({ ok: true, data: { id: userId, staffId, email: emailLower, role: dbRole } });
  } catch (err) {
    next(err);
  }
});

router.patch('/clinics/:clinicId/users/:userId', async (req, res, next) => {
  try {
    const { clinicId, userId } = req.params;
    const schema = z.object({
      name: z.string().trim().min(2).max(150).optional(),
      role: z.enum(['doctor', 'receptionist', 'Doctor', 'Receptionist']).optional(),
      isClinicAdmin: z.boolean().optional(),
      status: z.enum(['Active', 'Pending Approval', 'Inactive', 'Suspended']).optional(),
      phone: z.string().max(40).optional(),
      assignedBranch: z.string().max(100).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message || 'Invalid update fields');

    const existingRes = await query(
      'SELECT * FROM users WHERE id = $1 AND clinic_id = $2 LIMIT 1',
      [userId, clinicId]
    );
    const u = existingRes.rows[0];
    if (!u) throw notFoundErr('User not found in this clinic');

    const nextName = parsed.data.name ?? u.name;
    const parts = nextName.split(/\s+/);
    const nextRole = parsed.data.role ? String(parsed.data.role).toLowerCase() : u.role;
    const nextIsAdmin =
      parsed.data.isClinicAdmin !== undefined
        ? Boolean(parsed.data.isClinicAdmin)
        : Boolean(u.is_clinic_admin);
    const nextStatus = parsed.data.status ?? u.status;
    const nextPhone = parsed.data.phone ?? u.phone;
    const nextBranch = parsed.data.assignedBranch ?? u.assigned_branch;

    await query(
      `UPDATE users
       SET name=$1, first_name=$2, last_name=$3, role=$4, is_clinic_admin=$5,
           status=$6, phone=$7, assigned_branch=$8, updated_at=NOW()
       WHERE id=$9 AND clinic_id=$10`,
      [nextName, parts[0] || nextName, parts.slice(1).join(' '), nextRole, nextIsAdmin, nextStatus, nextPhone, nextBranch, userId, clinicId]
    );

    await logAudit({
      scope: 'admin',
      clinicId,
      actorId: req.admin.id,
      actorName: req.admin.name,
      module: 'Clinic Support',
      action: `Updated user ${u.email}: role=${nextRole}, admin=${nextIsAdmin}, status=${nextStatus}`,
    });

    res.json({
      ok: true,
      data: { id: userId, name: nextName, role: nextRole, isClinicAdmin: nextIsAdmin, status: nextStatus, phone: nextPhone, assignedBranch: nextBranch },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/clinics/:clinicId/users/:userId/reset-password', async (req, res, next) => {
  try {
    const { clinicId, userId } = req.params;
    const password = String(req.body?.password || '');
    if (password.length < 8) throw badRequest('Temporary password must be at least 8 characters.');

    const existingRes = await query(
      'SELECT id, email FROM users WHERE id = $1 AND clinic_id = $2 LIMIT 1',
      [userId, clinicId]
    );
    const u = existingRes.rows[0];
    if (!u) throw notFoundErr('User not found in this clinic');

    const passwordHash = await hashPassword(password);
    await query('UPDATE users SET password_hash=$1, updated_at=NOW() WHERE id=$2 AND clinic_id=$3', [
      passwordHash,
      userId,
      clinicId,
    ]);

    await logAudit({
      scope: 'admin',
      clinicId,
      actorId: req.admin.id,
      actorName: req.admin.name,
      module: 'Clinic Support',
      action: `Reset temporary password for clinic user ${u.email}`,
    });

    res.json({ ok: true, data: { id: userId, email: u.email } });
  } catch (err) {
    next(err);
  }
});

// Lazy-load full base64 document images/PDFs for an approved clinic profile
router.get('/clinics/:clinicId/documents', async (req, res, next) => {
  try {
    const { clinicId } = req.params;
    const clnRes = await query('SELECT meta, email FROM clinics WHERE id = $1 LIMIT 1', [clinicId]);
    const metaDocs = Array.isArray(clnRes.rows[0]?.meta?.documents) ? clnRes.rows[0].meta.documents : [];
    const hasBlobs = metaDocs.some((d) => d && d.dataUrl);
    if (hasBlobs) {
      return res.json({ ok: true, data: metaDocs });
    }
    // Fallback to originating onboarding request documents
    const reqRes = await query(
      `SELECT data->'documents' AS docs FROM saas_clinic_requests
       WHERE data->>'clinicId' = $1 OR LOWER(COALESCE(data->>'email', '')) = LOWER($2)
       ORDER BY updated_at DESC LIMIT 1`,
      [clinicId, clnRes.rows[0]?.email || '']
    );
    const reqDocs = Array.isArray(reqRes.rows[0]?.docs) ? reqRes.rows[0].docs : metaDocs;
    res.json({ ok: true, data: reqDocs });
  } catch (err) {
    next(err);
  }
});

// Super Admin approves a clinic's newly created sub-branch
router.post('/clinics/:clinicId/branches/:branchId/approve', async (req, res, next) => {
  try {
    const { clinicId, branchId } = req.params;
    const clnRes = await query('SELECT name, branches FROM clinics WHERE id = $1 LIMIT 1', [clinicId]);
    const clinic = clnRes.rows[0];
    if (!clinic) throw notFoundErr('Clinic not found');

    const branches = Array.isArray(clinic.branches) ? clinic.branches : [];
    const target = branches.find((b) => b.id === branchId);
    if (!target) throw notFoundErr(`Branch ${branchId} not found`);

    const isTrial = target.planId === 'PLAN-TRIAL';
    const isAlreadyPaid = Boolean(target.paidAt || target.upiRef);
    const nextStatus = isTrial ? 'Free Trial' : isAlreadyPaid ? 'Active' : 'Pending Payment';

    const updated = branches.map((b) =>
      b.id === branchId
        ? {
            ...b,
            approvalStatus: 'Approved',
            planStatus: nextStatus,
            approvedAt: new Date().toISOString(),
            approvedBy: req.admin.name,
          }
        : b
    );

    await query('UPDATE clinics SET branches = $1::jsonb, updated_at = NOW() WHERE id = $2', [
      JSON.stringify(updated),
      clinicId,
    ]);

    await logAudit({
      scope: 'admin',
      clinicId,
      actorId: req.admin.id,
      actorName: req.admin.name,
      module: 'Clinics',
      action: `Approved sub-branch ${branchId} (${target.name}) for ${clinic.name} → Status: ${nextStatus}`,
    });

    res.json({ ok: true, data: { branchId, planStatus: nextStatus, branches: updated } });
  } catch (err) {
    next(err);
  }
});

// ---- PLATFORM SETTINGS ----
router.put('/settings', requireAdminPermission('settings.view'), async (req, res, next) => {
  try {
    const patch = req.body || {};
    const existing = await query("SELECT value FROM platform_settings WHERE key='global'");
    const merged = { ...(existing.rows[0]?.value || {}), ...patch };
    await query(
      `INSERT INTO platform_settings (key, value, updated_at) VALUES ('global', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [merged]
    );
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Settings', action: 'Updated platform settings' });
    res.json({ ok: true, data: merged });
  } catch (err) {
    next(err);
  }
});

export default router;
