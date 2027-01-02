import express from 'express';
import { query, withTransaction } from '../database/db.js';
import { requireClinicAuth, requireClinicPermission } from '../middleware/auth.js';
import { hashPassword, generateId } from '../utils/password.js';
import { badRequest, notFoundErr } from '../utils/errors.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

// Every route here requires a valid Clinic JWT
router.use(requireClinicAuth);

function stripSecrets(obj) {
  if (!obj || typeof obj !== 'object') return {};
  const copy = { ...obj };
  delete copy.passwordHash;
  delete copy.password_hash;
  delete copy.password;
  return copy;
}

async function assertPatientInClinic(clinicId, patientId) {
  if (!patientId) return;
  const { rows } = await query(
    'SELECT id FROM patients WHERE id = $1 AND clinic_id = $2 LIMIT 1',
    [patientId, clinicId]
  );
  if (!rows[0]) throw badRequest('Referenced patient does not belong to this clinic');
}

async function assertDoctorInClinic(clinicId, doctorId) {
  if (!doctorId) return;
  const { rows } = await query(
    'SELECT id FROM users WHERE id = $1 AND clinic_id = $2 LIMIT 1',
    [doctorId, clinicId]
  );
  if (!rows[0]) throw badRequest('Referenced doctor/staff member does not belong to this clinic');
}

function mapClinicRow(row) {
  const safeBranches = Array.isArray(row.branches) && row.branches.length > 0
    ? row.branches
    : [{ id: 'BR-01', name: 'Main Branch', location: row.city || 'Primary', phone: row.phone || '' }];
  return {
    ...(row.meta || {}),
    id: row.id,
    name: row.name,
    tagline: row.tagline,
    ownerName: row.owner_name,
    phone: row.phone,
    email: row.email,
    address: row.address,
    city: row.city,
    state: row.state,
    gst: row.gst,
    status: row.status,
    planId: row.plan_id,
    branches: safeBranches,
  };
}

function mapUserRow(row) {
  return {
    id: row.id,
    staffId: row.staff_id,
    clinicId: row.clinic_id,
    firstName: row.first_name,
    lastName: row.last_name,
    name: row.name,
    role: row.role,
    isClinicAdmin: row.is_clinic_admin,
    email: row.email,
    phone: row.phone,
    qualification: row.qualification,
    doctorType: row.doctor_type,
    specialty: row.specialty,
    assignedBranch: row.assigned_branch,
    branchLocation: row.branch_location,
    authorizedBranches: row.authorized_branches || [],
    gender: row.gender || '',
    joinedDate: row.joined_date || '',
    status: row.status,
    avatarColor: row.avatar_color,
    customPermissions: row.custom_permissions || null,
    notificationPrefs: row.notification_prefs || {},
  };
}

// Bootstrap full clinic state in one fast authenticated request
router.get('/bootstrap', async (req, res, next) => {
  try {
    const clinicId = req.clinicId;
    const [
      clinicRes,
      staffRes,
      regRes,
      rolePermRes,
      patientsRes,
      apptsRes,
      dentalRes,
      rxRes,
      invRes,
      stockRes,
      subRes,
      txnRes,
      notifRes,
      auditRes,
      platformSetRes,
      labRes,
      tktRes,
    ] = await Promise.all([
      query('SELECT * FROM clinics WHERE id = $1', [clinicId]),
      query('SELECT * FROM users WHERE clinic_id = $1 ORDER BY created_at ASC', [clinicId]),
      query('SELECT * FROM registration_requests WHERE clinic_id = $1 ORDER BY created_at DESC', [clinicId]),
      query('SELECT role, permissions FROM role_permissions WHERE clinic_id = $1', [clinicId]),
      query('SELECT * FROM patients WHERE clinic_id = $1 ORDER BY created_at DESC', [clinicId]),
      query('SELECT * FROM appointments WHERE clinic_id = $1 ORDER BY date DESC, time ASC', [clinicId]),
      query('SELECT * FROM dental_records WHERE clinic_id = $1 ORDER BY updated_at DESC', [clinicId]),
      query('SELECT * FROM prescriptions WHERE clinic_id = $1 ORDER BY created_at DESC', [clinicId]),
      query('SELECT * FROM invoices WHERE clinic_id = $1 ORDER BY created_at DESC', [clinicId]),
      query('SELECT * FROM inventory_items WHERE clinic_id = $1 ORDER BY created_at DESC', [clinicId]),
      query('SELECT * FROM saas_subscriptions WHERE clinic_id = $1 ORDER BY updated_at DESC LIMIT 1', [clinicId]),
      query('SELECT * FROM saas_transactions WHERE clinic_id = $1 ORDER BY date DESC, created_at DESC LIMIT 50', [clinicId]),
      query('SELECT * FROM clinic_notifications WHERE clinic_id = $1 ORDER BY created_at DESC LIMIT 100', [clinicId]),
      query(
        `SELECT * FROM audit_logs WHERE scope = 'clinic' AND clinic_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [clinicId]
      ),
      query("SELECT value FROM platform_settings WHERE key = 'global'"),
      query('SELECT * FROM lab_orders WHERE clinic_id = $1 ORDER BY created_at DESC', [clinicId]).catch(() => ({ rows: [] })),
      query('SELECT * FROM support_tickets WHERE clinic_id = $1 ORDER BY updated_at DESC LIMIT 50', [clinicId]).catch(() => ({ rows: [] })),
    ]);

    const rolePermissions = {};
    rolePermRes.rows.forEach((r) => {
      rolePermissions[r.role] = r.permissions || {};
    });

    res.json({
      ok: true,
      data: {
        clinics: clinicRes.rows.map(mapClinicRow),
        staff: staffRes.rows.map(mapUserRow),
        registrationRequests: regRes.rows.map((r) => ({ id: r.id, status: r.status, ...stripSecrets(r.data || {}) })),
        rolePermissions,
        patients: patientsRes.rows.map((r) => ({ id: r.id, name: r.name, phone: r.phone, email: r.email, status: r.status, ...(r.data || {}) })),
        appointments: apptsRes.rows.map((r) => ({ id: r.id, patientId: r.patient_id, patientName: r.patient_name, doctorId: r.doctor_id, doctorName: r.doctor_name, date: r.date, time: r.time, status: r.status, type: r.type, ...(r.data || {}) })),
        dentalRecords: dentalRes.rows.map((r) => ({ id: r.id, patientId: r.patient_id, ...(r.data || {}) })),
        prescriptions: rxRes.rows.map((r) => ({ id: r.id, patientId: r.patient_id, doctorId: r.doctor_id, date: r.date, ...(r.data || {}) })),
        invoices: invRes.rows.map((r) => ({ id: r.id, patientId: r.patient_id, total: r.total, paid: r.paid, balance: r.balance, status: r.status, date: r.date, ...(r.data || {}) })),
        inventory: stockRes.rows.map((r) => ({ id: r.id, name: r.name, category: r.category, quantity: r.quantity, minStock: r.min_stock, expiryDate: r.expiry_date, ...(r.data || {}) })),
        labOrders: (labRes?.rows || []).map((r) => ({
          id: r.id,
          clinicId: r.clinic_id,
          branchId: r.branch_id || 'BR-01',
          branch: r.branch_name || 'Main Branch',
          patientId: r.patient_id || '',
          patientName: r.patient_name || '',
          doctorId: r.doctor_id || '',
          doctorName: r.doctor_name || '',
          labWork: r.lab_work,
          tooth: r.tooth || '',
          labPartner: r.lab_partner || 'External Dental Lab',
          orderDate: r.order_date || '',
          expectedDate: r.expected_date || '',
          cost: Number(r.cost || 0),
          status: r.status || 'Requested',
          notes: r.notes || '',
          createdAt: r.created_at,
        })),
        supportTickets: (tktRes?.rows || []).map((r) => ({ id: r.id, status: r.status, ...(r.data || {}) })),
        subscription: (() => {
          const row = subRes.rows[0];
          const txns = (txnRes?.rows || []).map((t) => {
            const td = t.data || {};
            return {
              id: t.id,
              planId: td.planId || '',
              planName: td.planName || td.plan || 'Subscription Plan',
              amount: Number(t.amount ?? td.amount ?? 0),
              upiRef: td.razorpayPaymentId || td.upiRef || td.paymentMethod || 'Online',
              date: td.paymentDate || (t.date ? String(t.date).slice(0, 10) : ''),
              status: t.status === 'Successful' || t.status === 'Paid' ? 'Verified' : t.status || 'Verified',
              invoiceId: td.invoiceNo || td.invoiceId || t.id,
              features: td.features || undefined,
            };
          });
          if (!row && txns.length === 0) return null;
          const sd = row?.data || {};
          const startDate = sd.startDate || (row?.start_date ? String(row.start_date).slice(0, 10) : '');
          const expiryDate = sd.expiryDate || sd.endDate || (row?.end_date ? String(row.end_date).slice(0, 10) : '');
          return {
            id: row?.id || 'SUB-ACTIVE',
            status: row?.status || sd.status || 'Active',
            currentPlanId: sd.planId || sd.currentPlanId || row?.plan_id || txns[0]?.planId || 'PLAN-TRIAL',
            currentPlanName: sd.planName || sd.currentPlanName || txns[0]?.planName || 'Free Trial',
            paidAmount: Number(sd.billingAmount ?? sd.paidAmount ?? txns[0]?.amount ?? 0),
            startDate,
            expiryDate,
            nextRenewalDate: sd.nextRenewalDate || expiryDate,
            razorpayPaymentId: sd.razorpayPaymentId || '',
            paymentRequests: txns,
            ...sd,
          };
        })(),
        notifications: notifRes.rows.map((r) => ({ id: r.id, title: r.title, message: r.message, type: r.type, read: r.read, createdAt: r.created_at, ...(r.data || {}) })),
        auditLogs: auditRes.rows.map((r) => ({
          id: `AUD-${r.id}`,
          actorId: r.actor_id,
          actorName: r.actor_name,
          module: r.module,
          action: r.action,
          details: r.details,
          timestamp: r.created_at,
        })),
        announcement: platformSetRes.rows[0]?.value?.broadcastAnnouncement || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---- PATIENTS ----
router.get('/patients', requireClinicPermission('patients', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM patients WHERE clinic_id = $1 ORDER BY created_at DESC', [req.clinicId]);
    res.json({ ok: true, data: rows.map((r) => ({ id: r.id, name: r.name, phone: r.phone, email: r.email, status: r.status, ...(r.data || {}) })) });
  } catch (err) { next(err); }
});

router.post('/patients', requireClinicPermission('patients', 'add'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const id = generateId('PAT');
    const name = body.name || `${body.firstName || ''} ${body.lastName || ''}`.trim() || 'Unnamed Patient';
    await query(
      `INSERT INTO patients (id, clinic_id, name, phone, email, gender, age, blood_group, status, data)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [id, req.clinicId, name, body.phone || '', body.email || '', body.gender || '', Number(body.age) || null, body.bloodGroup || '', body.status || 'Active', { ...body, id, name }]
    );
    await logAudit({ scope: 'clinic', clinicId: req.clinicId, actorId: req.user.id, actorName: req.user.name, module: 'Patients', action: `Added patient ${name}`, details: { id } });
    res.status(201).json({ ok: true, data: { ...body, id, name } });
  } catch (err) { next(err); }
});

router.put('/patients/:id', requireClinicPermission('patients', 'edit'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = req.body || {};
    const existing = await query('SELECT * FROM patients WHERE id = $1 AND clinic_id = $2', [id, req.clinicId]);
    if (!existing.rows[0]) throw notFoundErr('Patient not found');
    const merged = { ...(existing.rows[0].data || {}), ...body, id };
    const name = merged.name || `${merged.firstName || ''} ${merged.lastName || ''}`.trim() || existing.rows[0].name;
    merged.name = name;
    await query(
      `UPDATE patients SET name=$1, phone=$2, email=$3, gender=$4, age=$5, blood_group=$6, status=$7, data=$8, updated_at=NOW()
       WHERE id=$9 AND clinic_id=$10`,
      [name, merged.phone || '', merged.email || '', merged.gender || '', Number(merged.age) || null, merged.bloodGroup || '', merged.status || 'Active', merged, id, req.clinicId]
    );
    await logAudit({ scope: 'clinic', clinicId: req.clinicId, actorId: req.user.id, actorName: req.user.name, module: 'Patients', action: `Updated patient ${name}`, details: { id } });
    res.json({ ok: true, data: merged });
  } catch (err) { next(err); }
});

router.delete('/patients/:id', requireClinicPermission('patients', 'delete'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const r = await query('DELETE FROM patients WHERE id = $1 AND clinic_id = $2 RETURNING name', [id, req.clinicId]);
    if (!r.rows[0]) throw notFoundErr('Patient not found');
    await logAudit({ scope: 'clinic', clinicId: req.clinicId, actorId: req.user.id, actorName: req.user.name, module: 'Patients', action: `Deleted patient ${r.rows[0].name}`, details: { id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- APPOINTMENTS ----
router.get('/appointments', requireClinicPermission('appointments', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM appointments WHERE clinic_id = $1 ORDER BY date DESC, time ASC', [req.clinicId]);
    res.json({ ok: true, data: rows.map((r) => ({ id: r.id, patientId: r.patient_id, patientName: r.patient_name, doctorId: r.doctor_id, doctorName: r.doctor_name, date: r.date, time: r.time, status: r.status, type: r.type, ...(r.data || {}) })) });
  } catch (err) { next(err); }
});

router.post('/appointments', requireClinicPermission('appointments', 'add'), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (body.patientId) await assertPatientInClinic(req.clinicId, body.patientId);
    if (body.doctorId) await assertDoctorInClinic(req.clinicId, body.doctorId);
    const id = generateId('APT');
    await query(
      `INSERT INTO appointments (id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, status, type, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [id, req.clinicId, body.patientId || null, body.patientName || '', body.doctorId || null, body.doctorName || '', body.date || '', body.time || '', body.status || 'Scheduled', body.type || body.treatment || '', { ...body, id }]
    );
    await logAudit({ scope: 'clinic', clinicId: req.clinicId, actorId: req.user.id, actorName: req.user.name, module: 'Appointments', action: `Booked appointment ${id}`, details: { id, patientName: body.patientName } });
    res.status(201).json({ ok: true, data: { ...body, id } });
  } catch (err) { next(err); }
});

router.put('/appointments/:id', requireClinicPermission('appointments', 'edit'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await query('SELECT * FROM appointments WHERE id = $1 AND clinic_id = $2', [id, req.clinicId]);
    if (!existing.rows[0]) throw notFoundErr('Appointment not found');
    const merged = { ...(existing.rows[0].data || {}), ...(req.body || {}), id };
    await query(
      `UPDATE appointments SET patient_id=$1, patient_name=$2, doctor_id=$3, doctor_name=$4, date=$5, time=$6, status=$7, type=$8, data=$9, updated_at=NOW()
       WHERE id=$10 AND clinic_id=$11`,
      [merged.patientId || null, merged.patientName || '', merged.doctorId || null, merged.doctorName || '', merged.date || '', merged.time || '', merged.status || 'Scheduled', merged.type || merged.treatment || '', merged, id, req.clinicId]
    );
    res.json({ ok: true, data: merged });
  } catch (err) { next(err); }
});

router.delete('/appointments/:id', requireClinicPermission('appointments', 'delete'), async (req, res, next) => {
  try {
    const r = await query('DELETE FROM appointments WHERE id = $1 AND clinic_id = $2 RETURNING id', [req.params.id, req.clinicId]);
    if (!r.rows[0]) throw notFoundErr('Appointment not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- DENTAL RECORDS / ODONTOGRAM ----
router.get('/dental-records', requireClinicPermission('patients', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM dental_records WHERE clinic_id = $1 ORDER BY updated_at DESC', [req.clinicId]);
    res.json({ ok: true, data: rows.map((r) => ({ id: r.id, patientId: r.patient_id, ...(r.data || {}) })) });
  } catch (err) { next(err); }
});

router.post('/dental-records', requireClinicPermission('patients', 'edit'), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.patientId) throw badRequest('patientId is required');
    await assertPatientInClinic(req.clinicId, body.patientId);

    const existing = await query(
      'SELECT id, data FROM dental_records WHERE clinic_id = $1 AND patient_id = $2 ORDER BY updated_at DESC LIMIT 1',
      [req.clinicId, body.patientId]
    );
    if (existing.rows[0]) {
      const id = existing.rows[0].id;
      const merged = { ...(existing.rows[0].data || {}), ...body, id, patientId: body.patientId };
      await query(
        'UPDATE dental_records SET data = $1, updated_at = NOW() WHERE id = $2 AND clinic_id = $3',
        [merged, id, req.clinicId]
      );
      return res.json({ ok: true, data: merged });
    }

    const id = generateId('DREC');
    const record = { ...body, id, patientId: body.patientId };
    await query(
      `INSERT INTO dental_records (id, clinic_id, patient_id, data)
       VALUES ($1,$2,$3,$4)`,
      [id, req.clinicId, body.patientId, record]
    );
    res.status(201).json({ ok: true, data: record });
  } catch (err) { next(err); }
});

router.put('/dental-records/:id', requireClinicPermission('patients', 'edit'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM dental_records WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    if (!existing.rows[0]) throw notFoundErr('Dental record not found');
    const merged = { ...(existing.rows[0].data || {}), ...(req.body || {}), id: req.params.id, patientId: existing.rows[0].patient_id };
    await query('UPDATE dental_records SET data=$1, updated_at=NOW() WHERE id=$2 AND clinic_id=$3', [merged, req.params.id, req.clinicId]);
    res.json({ ok: true, data: merged });
  } catch (err) { next(err); }
});

router.delete('/dental-records/:id', requireClinicPermission('patients', 'edit'), async (req, res, next) => {
  try {
    const r = await query('DELETE FROM dental_records WHERE id = $1 AND clinic_id = $2 RETURNING id', [req.params.id, req.clinicId]);
    if (!r.rows[0]) throw notFoundErr('Dental record not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- PRESCRIPTIONS ----
router.get('/prescriptions', requireClinicPermission('prescriptions', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM prescriptions WHERE clinic_id = $1 ORDER BY created_at DESC', [req.clinicId]);
    res.json({ ok: true, data: rows.map((r) => ({ id: r.id, patientId: r.patient_id, doctorId: r.doctor_id, date: r.date, ...(r.data || {}) })) });
  } catch (err) { next(err); }
});

router.post('/prescriptions', requireClinicPermission('prescriptions', 'add'), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (body.patientId) await assertPatientInClinic(req.clinicId, body.patientId);
    if (body.doctorId) await assertDoctorInClinic(req.clinicId, body.doctorId);
    const id = generateId('RX');
    await query(
      `INSERT INTO prescriptions (id, clinic_id, patient_id, doctor_id, date, data) VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, req.clinicId, body.patientId || null, body.doctorId || req.user.id, body.date || '', { ...body, id }]
    );
    res.status(201).json({ ok: true, data: { ...body, id } });
  } catch (err) { next(err); }
});

router.put('/prescriptions/:id', requireClinicPermission('prescriptions', 'edit'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM prescriptions WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    if (!existing.rows[0]) throw notFoundErr('Prescription not found');
    const merged = { ...(existing.rows[0].data || {}), ...(req.body || {}), id: req.params.id };
    await query('UPDATE prescriptions SET data=$1, date=$2, updated_at=NOW() WHERE id=$3 AND clinic_id=$4', [merged, merged.date || '', req.params.id, req.clinicId]);
    res.json({ ok: true, data: merged });
  } catch (err) { next(err); }
});

router.delete('/prescriptions/:id', requireClinicPermission('prescriptions', 'edit'), async (req, res, next) => {
  try {
    await query('DELETE FROM prescriptions WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- INVOICES & PAYMENTS ----
router.get('/invoices', requireClinicPermission('billing', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM invoices WHERE clinic_id = $1 ORDER BY created_at DESC', [req.clinicId]);
    res.json({ ok: true, data: rows.map((r) => ({ id: r.id, patientId: r.patient_id, total: r.total, paid: r.paid, balance: r.balance, status: r.status, date: r.date, ...(r.data || {}) })) });
  } catch (err) { next(err); }
});

function computeServerInvoiceTotals(source, fallback = {}) {
  const items = Array.isArray(source.items) ? source.items : null;
  let total;
  if (items && items.length > 0) {
    const subtotal = items.reduce(
      (sum, it) => sum + Math.max(0, Number(it?.qty ?? 1)) * Math.max(0, Number(it?.unitPrice ?? it?.price ?? 0)),
      0
    );
    const discount = Math.max(0, Number(source.discount ?? fallback.discount ?? 0));
    total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  } else {
    total = Math.max(0, Math.round(Number(source.totalAmount ?? source.total ?? source.grandTotal ?? fallback.total ?? 0) * 100) / 100);
  }

  let paid;
  if (Array.isArray(source.payments) && source.payments.length > 0) {
    paid = Math.max(0, Math.round(source.payments.reduce((s, p) => s + Math.max(0, Number(p?.amount || 0)), 0) * 100) / 100);
  } else {
    paid = Math.max(0, Math.round(Number(source.paidAmount ?? source.paid ?? source.amountPaid ?? fallback.paid ?? 0) * 100) / 100);
  }

  const balance = Math.max(0, Math.round((total - paid) * 100) / 100);
  const requestedStatus = source.status || fallback.status || '';
  const status =
    requestedStatus === 'Cancelled'
      ? 'Cancelled'
      : paid >= total && total > 0
      ? 'Paid'
      : paid > 0
      ? 'Partially Paid'
      : 'Pending';

  return { total, paid, balance, status };
}

router.post('/invoices', requireClinicPermission('billing', 'add'), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (body.patientId) await assertPatientInClinic(req.clinicId, body.patientId);
    const id = generateId('INV');
    const { total, paid, balance, status } = computeServerInvoiceTotals(body);
    const record = { ...body, id, total, paid, balance, totalAmount: total, paidAmount: paid, status };
    await query(
      `INSERT INTO invoices (id, clinic_id, patient_id, total, paid, balance, status, date, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, req.clinicId, body.patientId || null, total, paid, balance, status, body.date || '', record]
    );
    await logAudit({ scope: 'clinic', clinicId: req.clinicId, actorId: req.user.id, actorName: req.user.name, module: 'Billing', action: `Created invoice ${id}`, details: { total, paid, balance, status } });
    res.status(201).json({ ok: true, data: record });
  } catch (err) { next(err); }
});

router.put('/invoices/:id', requireClinicPermission('billing', 'edit'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM invoices WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    if (!existing.rows[0]) throw notFoundErr('Invoice not found');
    const merged = { ...(existing.rows[0].data || {}), ...(req.body || {}), id: req.params.id };
    const { total, paid, balance, status } = computeServerInvoiceTotals(merged, existing.rows[0]);
    merged.total = total;
    merged.paid = paid;
    merged.balance = balance;
    merged.totalAmount = total;
    merged.paidAmount = paid;
    merged.status = status;
    await query(
      'UPDATE invoices SET total=$1, paid=$2, balance=$3, status=$4, data=$5, updated_at=NOW() WHERE id=$6 AND clinic_id=$7',
      [total, paid, balance, status, merged, req.params.id, req.clinicId]
    );
    res.json({ ok: true, data: merged });
  } catch (err) { next(err); }
});

router.post('/invoices/:id/payments', requireClinicPermission('billing', 'edit'), async (req, res, next) => {
  try {
    const { amount, method = 'Cash', note = '', date } = req.body || {};
    const amt = Number(amount || 0);
    if (amt <= 0) throw badRequest('Payment amount must be greater than 0');

    const updated = await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM invoices WHERE id = $1 AND clinic_id = $2 FOR UPDATE', [req.params.id, req.clinicId]);
      const inv = rows[0];
      if (!inv) throw notFoundErr('Invoice not found');
      const data = inv.data || {};
      const payments = Array.isArray(data.payments) ? [...data.payments] : [];
      payments.push({ id: generateId('PAY'), amount: amt, method, note, date: date || new Date().toISOString().split('T')[0], recordedBy: req.user.name });
      const newPaid = Number(inv.paid || 0) + amt;
      const total = Number(inv.total || 0);
      const balance = Math.max(0, total - newPaid);
      const status = balance <= 0 ? 'Paid' : 'Partial';
      const merged = { ...data, payments, paid: newPaid, amountPaid: newPaid, balance, status };
      await client.query(
        'UPDATE invoices SET paid=$1, balance=$2, status=$3, data=$4, updated_at=NOW() WHERE id=$5 AND clinic_id=$6',
        [newPaid, balance, status, merged, inv.id, req.clinicId]
      );
      return merged;
    });

    await logAudit({ scope: 'clinic', clinicId: req.clinicId, actorId: req.user.id, actorName: req.user.name, module: 'Billing', action: `Recorded payment ₹${amt} on ${req.params.id}`, details: { method } });
    res.json({ ok: true, data: updated });
  } catch (err) { next(err); }
});

router.delete('/invoices/:id', requireClinicPermission('billing', 'cancel'), async (req, res, next) => {
  try {
    const r = await query('DELETE FROM invoices WHERE id = $1 AND clinic_id = $2 RETURNING id', [req.params.id, req.clinicId]);
    if (!r.rows[0]) throw notFoundErr('Invoice not found');
    await logAudit({ scope: 'clinic', clinicId: req.clinicId, actorId: req.user.id, actorName: req.user.name, module: 'Billing', action: `Deleted invoice ${req.params.id}` });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- INVENTORY ----
router.get('/inventory', requireClinicPermission('inventory', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM inventory_items WHERE clinic_id = $1 ORDER BY created_at DESC', [req.clinicId]);
    res.json({ ok: true, data: rows.map((r) => ({ id: r.id, name: r.name, category: r.category, quantity: r.quantity, minStock: r.min_stock, expiryDate: r.expiry_date, ...(r.data || {}) })) });
  } catch (err) { next(err); }
});

router.post('/inventory', requireClinicPermission('inventory', 'add'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const id = generateId('PRD');
    await query(
      `INSERT INTO inventory_items (id, clinic_id, name, category, quantity, min_stock, expiry_date, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, req.clinicId, body.name || 'Unnamed Item', body.category || '', Number(body.quantity ?? body.stock ?? 0), Number(body.minStock ?? body.reorderLevel ?? 0), body.expiryDate || null, { ...body, id }]
    );
    res.status(201).json({ ok: true, data: { ...body, id } });
  } catch (err) { next(err); }
});

router.put('/inventory/:id', requireClinicPermission('inventory', 'edit'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM inventory_items WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    if (!existing.rows[0]) throw notFoundErr('Inventory item not found');
    const merged = { ...(existing.rows[0].data || {}), ...(req.body || {}), id: req.params.id };
    await query(
      `UPDATE inventory_items SET name=$1, category=$2, quantity=$3, min_stock=$4, expiry_date=$5, data=$6, updated_at=NOW()
       WHERE id=$7 AND clinic_id=$8`,
      [merged.name || '', merged.category || '', Number(merged.quantity ?? merged.stock ?? 0), Number(merged.minStock ?? merged.reorderLevel ?? 0), merged.expiryDate || null, merged, req.params.id, req.clinicId]
    );
    res.json({ ok: true, data: merged });
  } catch (err) { next(err); }
});

router.delete('/inventory/:id', requireClinicPermission('inventory', 'delete'), async (req, res, next) => {
  try {
    await query('DELETE FROM inventory_items WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- STAFF & ROLES / PERMISSIONS ----
router.get('/staff', requireClinicPermission('doctors', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM users WHERE clinic_id = $1 ORDER BY created_at ASC', [req.clinicId]);
    res.json({ ok: true, data: rows.map(mapUserRow) });
  } catch (err) { next(err); }
});

router.post('/staff', requireClinicPermission('doctors', 'add'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) throw badRequest('Email is required');
    const dup = await query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (dup.rows.length > 0) throw conflict('An account with this email already exists');

    const role = String(body.role || 'doctor').toLowerCase() === 'receptionist' ? 'receptionist' : 'doctor';
    const isDoc = role === 'doctor';
    const userId = body.id || generateId('USR');
    const staffId = body.staffId || generateId(isDoc ? 'DOC' : 'STF');
    const passwordHash = await hashPassword(body.password || 'Password@123');
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const name =
      String(body.name || '').trim() ||
      (isDoc ? `Dr. ${firstName} ${lastName}`.trim() : `${firstName} ${lastName}`.trim()) ||
      email;
    const assignedBranch = body.assignedBranch || 'Main Branch';
    const authorizedBranches = Array.isArray(body.authorizedBranches) && body.authorizedBranches.length
      ? body.authorizedBranches
      : [assignedBranch];

    await query(
      `INSERT INTO users (
         id, staff_id, clinic_id, first_name, last_name, name, role, is_clinic_admin,
         email, password_hash, phone, qualification, doctor_type, specialty,
         assigned_branch, branch_location, authorized_branches, gender, status, avatar_color
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
      [
        userId,
        staffId,
        req.clinicId,
        firstName,
        lastName,
        name,
        role,
        Boolean(body.isClinicAdmin && req.user?.is_clinic_admin),
        email,
        passwordHash,
        body.phone || '',
        body.qualification || '',
        body.doctorType || (isDoc ? 'Consulting Doctor' : ''),
        body.specialty || (isDoc ? body.qualification || 'General Dentistry' : 'Front Desk & Operations'),
        assignedBranch,
        body.branchLocation || '',
        JSON.stringify(authorizedBranches),
        body.gender || '',
        body.status || 'Active',
        body.avatarColor || (isDoc ? '#142B4A' : '#2563eb'),
      ]
    );
    const created = await query('SELECT * FROM users WHERE id = $1', [userId]);
    await logAudit({
      scope: 'clinic',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'Staff',
      action: `Created ${role} account ${name} (${email})`,
    });
    res.status(201).json({ ok: true, data: mapUserRow(created.rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.put('/staff/:id', requireClinicPermission('doctors', 'edit'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const { rows } = await query('SELECT * FROM users WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    const user = rows[0];
    if (!user) throw notFoundErr('Staff member not found');
    await query(
      `UPDATE users SET name=$1, phone=$2, specialty=$3, qualification=$4, assigned_branch=$5, status=$6,
              custom_permissions=$7, notification_prefs=$8, updated_at=NOW()
       WHERE id=$9 AND clinic_id=$10`,
      [
        body.name ?? user.name,
        body.phone ?? user.phone,
        body.specialty ?? user.specialty,
        body.qualification ?? user.qualification,
        body.assignedBranch ?? user.assigned_branch,
        body.status ?? user.status,
        body.customPermissions === undefined ? user.custom_permissions : body.customPermissions,
        body.notificationPrefs ?? user.notification_prefs,
        req.params.id,
        req.clinicId,
      ]
    );
    const updated = await query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    res.json({ ok: true, data: mapUserRow(updated.rows[0]) });
  } catch (err) { next(err); }
});

router.put('/roles/:role/permissions', requireClinicPermission('roles', 'manage'), async (req, res, next) => {
  try {
    const { role } = req.params;
    const permissions = req.body?.permissions || {};
    await query(
      `INSERT INTO role_permissions (clinic_id, role, permissions, updated_at)
       VALUES ($1,$2,$3,NOW())
       ON CONFLICT (clinic_id, role) DO UPDATE SET permissions = EXCLUDED.permissions, updated_at = NOW()`,
      [req.clinicId, role, permissions]
    );
    await logAudit({ scope: 'clinic', clinicId: req.clinicId, actorId: req.user.id, actorName: req.user.name, module: 'Roles', action: `Updated default permissions for ${role}` });
    res.json({ ok: true, data: { role, permissions } });
  } catch (err) { next(err); }
});

// ---- REGISTRATION REQUESTS ----
router.post('/registrations/:id/approve', requireClinicPermission('doctors', 'add'), async (req, res, next) => {
  try {
    const updated = await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM registration_requests WHERE id = $1 AND clinic_id = $2 FOR UPDATE', [req.params.id, req.clinicId]);
      const rr = rows[0];
      if (!rr) throw notFoundErr('Registration request not found');
      const d = rr.data || {};
      const email = String(d.email || '').trim().toLowerCase();
      if (!email) throw badRequest('Registration request is missing email');

      const dup = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
      if (dup.rows.length > 0) throw conflict('A user account with this email already exists');

      const role = String(d.role || 'doctor').toLowerCase() === 'receptionist' ? 'receptionist' : 'doctor';
      const isDoc = role === 'doctor';
      const newUserId = req.body?.userId || generateId('USR');
      const staffCode = req.body?.staffId || generateId(isDoc ? 'DOC' : 'STF');
      const passwordHash = d.passwordHash || (await hashPassword(d.password || 'Password@123'));
      const assignedBranch = d.assignedBranch || 'Main Branch';
      const authorizedBranches = Array.isArray(d.authorizedBranches) && d.authorizedBranches.length
        ? d.authorizedBranches
        : [assignedBranch];
      const fullName =
        d.name ||
        (isDoc ? `Dr. ${d.firstName || ''} ${d.lastName || ''}`.trim() : `${d.firstName || ''} ${d.lastName || ''}`.trim()) ||
        email;

      await client.query(
        `INSERT INTO users (
           id, staff_id, clinic_id, first_name, last_name, name, role, is_clinic_admin,
           email, password_hash, phone, qualification, doctor_type, specialty,
           assigned_branch, branch_location, authorized_branches, gender, status, avatar_color
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'Active',$18)`,
        [
          newUserId,
          staffCode,
          req.clinicId,
          d.firstName || '',
          d.lastName || '',
          fullName,
          role,
          email,
          passwordHash,
          d.phone || '',
          d.qualification || '',
          d.doctorType || (isDoc ? 'Consulting Doctor' : ''),
          isDoc ? d.qualification || 'General Dentistry' : 'Front Desk & Operations',
          assignedBranch,
          d.branchLocation || '',
          JSON.stringify(authorizedBranches),
          d.gender || '',
          isDoc ? '#142B4A' : '#2563eb',
        ]
      );
      await client.query("UPDATE registration_requests SET status='Approved', updated_at=NOW() WHERE id=$1", [rr.id]);
      const created = await client.query('SELECT * FROM users WHERE id = $1', [newUserId]);
      return { requestId: rr.id, userId: newUserId, staffId: staffCode, user: mapUserRow(created.rows[0]) };
    });
    await logAudit({
      scope: 'clinic',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'Staff',
      action: `Approved registration ${req.params.id} -> ${updated.staffId}`,
    });
    res.json({ ok: true, data: updated });
  } catch (err) { next(err); }
});

router.post('/registrations/:id/reject', requireClinicPermission('doctors', 'add'), async (req, res, next) => {
  try {
    await query("UPDATE registration_requests SET status='Rejected', updated_at=NOW() WHERE id=$1 AND clinic_id=$2", [req.params.id, req.clinicId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- SUPPORT TICKETS (Shared directly with Super Admin!) ----
router.get('/support-tickets', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM support_tickets WHERE clinic_id = $1 ORDER BY updated_at DESC', [req.clinicId]);
    res.json({ ok: true, data: rows.map((r) => ({ id: r.id, clinicId: r.clinic_id, clinicName: r.clinic_name, subject: r.subject, priority: r.priority, status: r.status, ...(r.data || {}) })) });
  } catch (err) { next(err); }
});

router.post('/support-tickets', async (req, res, next) => {
  try {
    const body = req.body || {};
    const id = body.id || generateId('TKT');
    const clinicRes = await query('SELECT name FROM clinics WHERE id = $1', [req.clinicId]);
    const clinicName = clinicRes.rows[0]?.name || 'Clinic';
    const data = { ...body, id, clinicId: req.clinicId, clinicName, raisedBy: req.user.name, messages: body.messages || [] };
    await query(
      `INSERT INTO support_tickets (id, clinic_id, clinic_name, subject, priority, status, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, req.clinicId, clinicName, body.subject || 'Support Request', body.priority || 'Medium', 'Open', data]
    );
    res.status(201).json({ ok: true, data });
  } catch (err) { next(err); }
});

// ---- MULTI-BRANCH MANAGEMENT (CLINIC ADMIN ONLY, SAFE NO-DATA-LOSS) ----
router.post('/branches', async (req, res, next) => {
  try {
    if (!req.user?.is_clinic_admin) {
      throw forbidden('Only Clinic Administrators can add new branches.');
    }
    const name = String(req.body?.name || '').trim();
    const location = String(req.body?.location || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const planId = String(req.body?.planId || 'PLAN-BRANCH-MONTHLY').trim();
    const planName = String(req.body?.planName || 'Sub-Branch Monthly (₹1,499/mo)').trim();
    const planPrice = Number(req.body?.planPrice ?? (planId === 'PLAN-TRIAL' ? 0 : planId === 'PLAN-BRANCH-YEARLY' ? 12999 : 1499));
    if (!name || name.length < 2) throw badRequest('Branch name is required.');

    const clinicRes = await query('SELECT branches FROM clinics WHERE id = $1', [req.clinicId]);
    const existing = Array.isArray(clinicRes.rows[0]?.branches) ? clinicRes.rows[0].branches : [];
    if (existing.some((b) => String(b.name || '').trim().toLowerCase() === name.toLowerCase())) {
      throw badRequest(`A branch named "${name}" already exists.`);
    }

    const maxNum = existing.reduce((max, b) => {
      const m = String(b.id || '').match(/BR-(\d+)/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0);
    const newBranch = {
      id: `BR-${String(maxNum + 1).padStart(2, '0')}`,
      name,
      location: location || 'Branch Location',
      phone,
      planId,
      planName,
      planPrice,
      approvalStatus: 'Pending Approval',
      planStatus: 'Pending Approval',
      createdAt: new Date().toISOString().split('T')[0],
    };
    const nextBranches = [...existing, newBranch];
    await query('UPDATE clinics SET branches = $1, updated_at = NOW() WHERE id = $2', [
      JSON.stringify(nextBranches),
      req.clinicId,
    ]);
    await logAudit({
      scope: 'clinic',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'Branches',
      action: `Added branch ${newBranch.name} (${newBranch.id})`,
    });
    res.status(201).json({ ok: true, data: { branch: newBranch, branches: nextBranches } });
  } catch (err) {
    next(err);
  }
});

router.delete('/branches/:branchId', async (req, res, next) => {
  try {
    if (!req.user?.is_clinic_admin) {
      throw forbidden('Only Clinic Administrators can remove branches.');
    }
    const branchId = req.params.branchId;
    if (branchId === 'BR-01') {
      throw badRequest('Primary branch cannot be deleted.');
    }
    const clinicRes = await query('SELECT branches FROM clinics WHERE id = $1', [req.clinicId]);
    const existing = Array.isArray(clinicRes.rows[0]?.branches) ? clinicRes.rows[0].branches : [];
    const target = existing.find((b) => b.id === branchId);
    if (!target) throw notFoundErr('Branch not found.');

    const [pCnt, aCnt] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS cnt FROM patients WHERE clinic_id = $1 AND (data->>'branchId' = $2 OR LOWER(COALESCE(data->>'branch','')) = $3)`,
        [req.clinicId, branchId, String(target.name || '').toLowerCase()]
      ),
      query(
        `SELECT COUNT(*)::int AS cnt FROM appointments WHERE clinic_id = $1 AND (data->>'branchId' = $2 OR LOWER(COALESCE(data->>'branch','')) = $3)`,
        [req.clinicId, branchId, String(target.name || '').toLowerCase()]
      ),
    ]);
    if ((pCnt.rows[0]?.cnt || 0) > 0 || (aCnt.rows[0]?.cnt || 0) > 0) {
      throw badRequest('Cannot delete a branch that has patient or appointment records. Data is protected.');
    }

    const nextBranches = existing.filter((b) => b.id !== branchId);
    await query('UPDATE clinics SET branches = $1, updated_at = NOW() WHERE id = $2', [
      JSON.stringify(nextBranches),
      req.clinicId,
    ]);
    await logAudit({
      scope: 'clinic',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'Branches',
      action: `Removed empty branch ${target.name} (${branchId})`,
    });
    res.json({ ok: true, data: { branches: nextBranches } });
  } catch (err) {
    next(err);
  }
});

// ---- LAB ORDERS (PostgreSQL-backed, strict clinic_id isolation + RBAC) ----
router.get('/lab-orders', requireClinicPermission('patients', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM lab_orders WHERE clinic_id = $1 ORDER BY created_at DESC',
      [req.clinicId]
    );
    res.json({
      ok: true,
      data: rows.map((r) => ({
        id: r.id,
        clinicId: r.clinic_id,
        branchId: r.branch_id || 'BR-01',
        branch: r.branch_name || 'Main Branch',
        patientId: r.patient_id || '',
        patientName: r.patient_name || '',
        doctorId: r.doctor_id || '',
        doctorName: r.doctor_name || '',
        labWork: r.lab_work,
        tooth: r.tooth || '',
        labPartner: r.lab_partner || 'External Dental Lab',
        orderDate: r.order_date || '',
        expectedDate: r.expected_date || '',
        cost: Number(r.cost || 0),
        status: r.status || 'Requested',
        notes: r.notes || '',
        createdAt: r.created_at,
      })),
    });
  } catch (err) { next(err); }
});

router.post('/lab-orders', requireClinicPermission('patients', 'edit'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (b.patientId) await assertPatientInClinic(req.clinicId, b.patientId);
    const id = generateId('LAB');
    const labWork = String(b.labWork || '').trim();
    if (!labWork) throw badRequest('Lab work / test name is required.');
    const cost = Math.max(0, Number(b.cost || 0));

    await query(
      `INSERT INTO lab_orders (
         id, clinic_id, branch_id, branch_name, patient_id, patient_name,
         doctor_id, doctor_name, lab_work, tooth, lab_partner,
         order_date, expected_date, cost, status, notes, data
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        id,
        req.clinicId,
        b.branchId || 'BR-01',
        b.branch || 'Main Branch',
        b.patientId || '',
        b.patientName || '',
        b.doctorId || '',
        b.doctorName || '',
        labWork,
        b.tooth || '',
        b.labPartner || 'External Dental Lab',
        b.orderDate || new Date().toISOString().split('T')[0],
        b.expectedDate || new Date().toISOString().split('T')[0],
        cost,
        b.status || 'Requested',
        b.notes || '',
        b,
      ]
    );

    await logAudit({
      scope: 'clinic',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'Lab Orders',
      action: `Created lab order ${id}: ${labWork} for ${b.patientName || 'Patient'} (₹${cost})`,
    });

    res.status(201).json({ ok: true, data: { ...b, id, clinicId: req.clinicId, cost, status: b.status || 'Requested' } });
  } catch (err) { next(err); }
});

router.patch('/lab-orders/:id', requireClinicPermission('patients', 'edit'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM lab_orders WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    if (!existing.rows[0]) throw notFoundErr('Lab order not found');
    const row = existing.rows[0];
    const nextStatus = req.body?.status ?? row.status;
    const nextNotes = req.body?.notes ?? row.notes;
    const nextCost = req.body?.cost !== undefined ? Number(req.body.cost) : Number(row.cost || 0);
    await query(
      'UPDATE lab_orders SET status=$1, notes=$2, cost=$3, updated_at=NOW() WHERE id=$4 AND clinic_id=$5',
      [nextStatus, nextNotes, nextCost, req.params.id, req.clinicId]
    );
    res.json({ ok: true, data: { id: req.params.id, status: nextStatus, notes: nextNotes, cost: nextCost } });
  } catch (err) { next(err); }
});

router.delete('/lab-orders/:id', requireClinicPermission('patients', 'delete'), async (req, res, next) => {
  try {
    await query('DELETE FROM lab_orders WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- NOTIFICATIONS & AUDIT ----
router.put('/notifications/:id/read', async (req, res, next) => {
  try {
    await query('UPDATE clinic_notifications SET read = TRUE WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.put('/notifications/read-all', async (req, res, next) => {
  try {
    await query('UPDATE clinic_notifications SET read = TRUE WHERE clinic_id = $1', [req.clinicId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/audit-logs', requireClinicPermission('roles', 'view'), async (req, res, next) => {
  try {
    const { rows } = await query("SELECT * FROM audit_logs WHERE scope = 'clinic' AND clinic_id = $1 ORDER BY created_at DESC LIMIT 200", [req.clinicId]);
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
});

export default router;
