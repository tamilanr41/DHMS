import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { query, withTransaction } from '../database/db.js';
import { badRequest, notFoundErr } from '../utils/errors.js';
import { hashPassword, generateId } from '../utils/password.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

const requestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: { message: 'Too many requests. Please try again later.' } },
});

const documentItemSchema = z.object({
  id: z.string().max(60).optional(),
  name: z.string().min(1).max(160),
  fileName: z.string().max(240).optional(),
  mimeType: z.string().max(120).optional(),
  dataUrl: z.string().max(4_500_000).optional(), // ~3MB base64 file/image
  uploadedAt: z.string().max(40).optional(),
  status: z.string().max(40).optional(),
  remarks: z.string().max(400).optional(),
});

const clinicRequestSchema = z.object({
  clinicName: z.string().min(2, 'Clinic name is required').max(150),
  doctorName: z.string().min(2, 'Owner / Doctor name is required').max(120),
  email: z.string().email('Valid email is required'),
  contact: z.string().min(7, 'Valid phone number is required').max(30),
  city: z.string().min(2, 'City is required').max(100),
  state: z.string().max(100).optional(),
  address: z.string().min(4, 'Clinic address is required').max(400),
  regNumber: z.string().max(100).optional(),
  clinicType: z.string().max(80).optional(),
  branches: z.coerce.number().min(1).max(100).optional(),
  specialization: z.string().max(120).optional(),
  gst: z.string().max(50).optional(),
  requestedPlanId: z.string().max(80).optional(),
  notes: z.string().max(1000).optional(),
  documents: z.array(documentItemSchema).max(6).optional(),
  paymentInfo: z
    .object({
      method: z.string().max(60).optional(),
      referenceId: z.string().max(120).optional(),
      invoiceNo: z.string().max(80).optional(),
      amount: z.coerce.number().optional(),
      planName: z.string().max(100).optional(),
      status: z.string().max(40).optional(),
    })
    .optional(),
});

// Public endpoint to list active SaaS subscription plans + Super Admin trialDays (read-only)
router.get('/plans', async (_req, res, next) => {
  try {
    const [plansRes, setRes] = await Promise.all([
      query("SELECT id, name, price, billing_cycle, status, data FROM saas_plans WHERE status = 'Active' ORDER BY price ASC"),
      query("SELECT value FROM platform_settings WHERE key = 'global' LIMIT 1"),
    ]);
    const val = setRes.rows[0]?.value || {};
    const trialDays = Number(val.defaultTrialDays ?? val.trialDays ?? 30);
    res.json({
      ok: true,
      trialDays,
      data: plansRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        price: Number(r.price || 0),
        billingCycle: r.billing_cycle,
        description: r.data?.description || '',
        features: Array.isArray(r.data?.features) ? r.data.features : [],
        trialDays: r.id === 'PLAN-TRIAL' ? trialDays : undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Public endpoint for new dental clinics to submit an onboarding request
router.post('/clinic-request', requestLimiter, async (req, res, next) => {
  try {
    const parsed = clinicRequestSchema.safeParse(req.body || {});
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message || 'Invalid clinic request details');
    }
    const input = parsed.data;
    const emailLower = input.email.trim().toLowerCase();

    // Prevent spam duplicate pending requests for the same email AND clinic name
    const dupRes = await query(
      `SELECT id FROM saas_clinic_requests
       WHERE LOWER(COALESCE(data->>'email', '')) = $1
         AND LOWER(COALESCE(clinic_name, '')) = $2
         AND status IN ('Pending', 'Pending Review', 'Under Review', 'Documents Required')
       LIMIT 1`,
      [emailLower, input.clinicName.trim().toLowerCase()]
    );
    if (dupRes.rows.length > 0) {
      throw badRequest(`A request for ${input.clinicName.trim()} (${emailLower}) is already pending review (${dupRes.rows[0].id}).`);
    }

    const allReqs = await query('SELECT id FROM saas_clinic_requests');
    const maxNum = allReqs.rows.reduce((max, r) => {
      const m = String(r.id).match(/REQ-(\d+)/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 2000);
    const id = `REQ-${maxNum + 1}`;
    const today = new Date().toISOString().split('T')[0];

    const uploadedDocs = Array.isArray(input.documents)
      ? input.documents
          .filter((doc) => doc && doc.name)
          .map((doc, idx) => ({
            id: doc.id || `DOC-${idx + 1}`,
            name: doc.name,
            fileName: doc.fileName || `document_${idx + 1}`,
            mimeType: doc.mimeType || '',
            dataUrl:
              typeof doc.dataUrl === 'string' &&
              (doc.dataUrl.startsWith('data:image/') || doc.dataUrl.startsWith('data:application/pdf'))
                ? doc.dataUrl
                : '',
            uploadedAt: doc.uploadedAt || today,
            status: 'Pending',
            remarks: doc.remarks || '',
          }))
      : [];

    const documents =
      uploadedDocs.length > 0
        ? uploadedDocs
        : [
            {
              id: 'DOC-REG',
              name: 'Clinic Registration Certificate',
              fileName: 'registration_certificate',
              mimeType: '',
              dataUrl: '',
              uploadedAt: today,
              status: 'Pending',
              remarks: input.regNumber ? `Submitted Reg No: ${input.regNumber}` : 'Verification pending',
            },
            {
              id: 'DOC-DCI',
              name: 'Lead Doctor DCI License',
              fileName: 'dci_license',
              mimeType: '',
              dataUrl: '',
              uploadedAt: today,
              status: 'Pending',
              remarks: 'Awaiting review by onboarding team',
            },
          ];

    const data = {
      id,
      clinicName: input.clinicName.trim(),
      ownerName: input.doctorName.trim(),
      doctorName: input.doctorName.trim(),
      email: emailLower,
      phone: input.contact.trim(),
      contact: input.contact.trim(),
      city: input.city.trim(),
      state: (input.state || '').trim(),
      address: input.address.trim(),
      regNumber: (input.regNumber || 'PENDING').trim(),
      clinicType: input.clinicType || 'Multi-Specialty Dental Clinic',
      branches: Number(input.branches || 1),
      gst: (input.gst || '').trim(),
      requestedPlanId: input.requestedPlanId || 'PLAN-TRIAL',
      paymentInfo: input.paymentInfo || null,
      notes: (input.notes || '').trim(),
      submittedDate: today,
      registrationDate: today,
      requestStatus: 'Pending',
      documentsStatus: 'Pending',
      doctorInfo: {
        name: input.doctorName.trim(),
        specialization: input.specialization || 'General Dentistry',
        regNumber: (input.regNumber || 'PENDING').trim(),
      },
      documents,
      history: [
        {
          date: new Date().toISOString(),
          action: 'Clinic onboarding request submitted online',
          by: input.doctorName.trim(),
        },
      ],
    };

    await query(
      `INSERT INTO saas_clinic_requests (id, clinic_name, status, data)
       VALUES ($1, $2, 'Pending', $3)`,
      [id, data.clinicName, data]
    );

    // If clinic paid via non-Razorpay method (e.g. PhonePe UPI QR), record transaction immediately.
    // Skip for Razorpay because /api/v1/payments/razorpay/verify-onboarding already recorded it (prevents duplicates).
    const isRazorpayAlreadyRecorded =
      String(data.paymentInfo?.method || '').toLowerCase() === 'razorpay' &&
      Boolean(data.paymentInfo?.referenceId);
    if (data.paymentInfo && Number(data.paymentInfo.amount || 0) > 0 && !isRazorpayAlreadyRecorded) {
      const txnId = generateId('TXN');
      const paidAt = new Date().toISOString();
      const invNo = data.paymentInfo.invoiceNo || `INV-${new Date().getFullYear()}-${txnId.replace('TXN-', '')}`;
      const payMethod = data.paymentInfo.method || 'PhonePe UPI QR';
      const payRef = data.paymentInfo.referenceId || '';
      const txData = {
        id: txnId,
        clinicId: null,
        requestId: id,
        clinicName: data.clinicName,
        planId: data.requestedPlanId,
        planName: data.paymentInfo.planName || data.requestedPlanId,
        paymentDate: today,
        paidAt,
        paymentMethod: payMethod,
        amount: Number(data.paymentInfo.amount || 0),
        status: 'Successful',
        invoiceNo: invNo,
        invoiceSent: false,
        upiRef: payRef,
        payerName: data.doctorName,
        payerEmail: data.email,
        notes: `Onboarding payment via ${payMethod} (${payRef}) for ${id}`,
      };
      await query(
        "INSERT INTO saas_transactions (id, clinic_id, amount, status, date, data) VALUES ($1,NULL,$2,'Successful',$3,$4)",
        [txnId, txData.amount, today, txData]
      );
      await logAudit({
        scope: 'admin',
        actorName: data.doctorName,
        module: 'Payments',
        action: `Onboarding payment ₹${txData.amount} for ${data.clinicName} (${txData.planName}) via ${payMethod} (${payRef}) · Invoice ${invNo}`,
      });
    }

    await logAudit({
      scope: 'admin',
      actorName: data.doctorName,
      module: 'Clinics',
      action: `New clinic onboarding request ${id} submitted by ${data.clinicName} (Plan: ${data.requestedPlanId})`,
    });

    res.status(201).json({
      ok: true,
      data: {
        id,
        clinicName: data.clinicName,
        doctorName: data.doctorName,
        email: data.email,
        status: 'Pending',
        submittedDate: today,
        requestedPlanId: data.requestedPlanId,
        paymentInfo: data.paymentInfo || null,
        accountSetupCompleted: false,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Public endpoint to check a submitted clinic onboarding request's live approval status
router.get('/clinic-request/:id/status', async (req, res, next) => {
  try {
    const reqId = String(req.params.id || '').trim().toUpperCase();
    if (!reqId) throw badRequest('Request ID is required');

    const { rows } = await query(
      'SELECT id, clinic_name, status, data, updated_at FROM saas_clinic_requests WHERE UPPER(id) = $1 LIMIT 1',
      [reqId]
    );
    const row = rows[0];
    if (!row) throw notFoundErr(`No clinic request found for ID ${reqId}`);

    const d = row.data || {};
    const requestedPlanId = d.requestedPlanId || 'PLAN-TRIAL';
    const planRes = await query('SELECT id, name, price FROM saas_plans WHERE id = $1 LIMIT 1', [requestedPlanId]);
    const matchedPlan = planRes.rows[0];
    res.json({
      ok: true,
      data: {
        id: row.id,
        clinicName: row.clinic_name || d.clinicName || '',
        doctorName: d.doctorName || d.ownerName || '',
        email: d.email || '',
        status: row.status || d.requestStatus || 'Pending',
        clinicId: d.clinicId || '',
        submittedDate: d.submittedDate || d.registrationDate || '',
        requestedPlanId,
        requestedPlanName: matchedPlan?.name || (requestedPlanId === 'PLAN-TRIAL' ? 'Free Trial' : requestedPlanId),
        requestedPlanPrice: Number(matchedPlan?.price ?? d.paymentInfo?.amount ?? 0),
        paymentInfo: d.paymentInfo || null,
        accountSetupCompleted: Boolean(d.accountSetupCompleted),
        accountEmail: d.accountEmail || '',
        accountRole: d.accountRole || '',
        rejectionReason: d.rejectionReason || d.rejectReason || '',
        updatedAt: row.updated_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

const setupCredentialsSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  email: z.string().trim().email('Valid login email is required').max(160),
  role: z.enum(['Doctor', 'Branch Manager', 'Receptionist', 'doctor', 'receptionist']).default('Doctor'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
});

// Public endpoint to create the first login account for an Approved clinic request (like C:\DHMS SetupPage)
router.post('/clinic-request/:id/setup', requestLimiter, async (req, res, next) => {
  try {
    const reqId = String(req.params.id || '').trim().toUpperCase();
    if (!reqId) throw badRequest('Request ID is required');

    const parsed = setupCredentialsSchema.safeParse(req.body || {});
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message || 'Invalid account credentials');
    }
    const { fullName, email, role, password } = parsed.data;
    const emailLower = email.toLowerCase();

    const result = await withTransaction(async (client) => {
      const { rows } = await client.query(
        'SELECT * FROM saas_clinic_requests WHERE UPPER(id) = $1 LIMIT 1 FOR UPDATE',
        [reqId]
      );
      const row = rows[0];
      if (!row) throw notFoundErr(`Clinic request ${reqId} not found`);

      const d = row.data || {};
      if (row.status !== 'Approved') {
        throw badRequest('Your clinic request is not approved yet. Please wait for Super Admin approval.');
      }
      if (d.accountSetupCompleted) {
        throw badRequest('Account setup has already been completed for this clinic request. Please sign in.');
      }
      const clinicId = d.clinicId;
      if (!clinicId) {
        throw badRequest('Clinic workspace ID is missing. Please contact support.');
      }

      const dupUser = await client.query(
        'SELECT id, clinic_id FROM users WHERE LOWER(email) = $1 LIMIT 1',
        [emailLower]
      );
      if (dupUser.rows.length > 0 && dupUser.rows[0].clinic_id !== clinicId) {
        throw badRequest(`An account with email ${emailLower} already exists in another clinic. Please use a different email.`);
      }

      const passwordHash = await hashPassword(password);
      const roleNormalized = String(role || 'Doctor').trim().toLowerCase();
      const dbRole = roleNormalized === 'receptionist' ? 'receptionist' : roleNormalized === 'branch manager' ? 'doctor' : 'doctor';
      const isClinicAdmin = dbRole === 'doctor';
      const nameParts = fullName.trim().split(/\s+/);
      const firstName = nameParts[0] || fullName;
      const lastName = nameParts.slice(1).join(' ');
      const specialty = d.doctorInfo?.specialization || 'General Dentistry';
      const assignedBranch = 'Main Branch';

      let userId;
      if (dupUser.rows.length > 0 && dupUser.rows[0].clinic_id === clinicId) {
        userId = dupUser.rows[0].id;
        await client.query(
          `UPDATE users
           SET password_hash = $1, first_name = $2, last_name = $3, name = $4,
               role = $5, is_clinic_admin = $6, status = 'Active', updated_at = NOW()
           WHERE id = $7`,
          [passwordHash, firstName, lastName, fullName, dbRole, isClinicAdmin, userId]
        );
      } else {
        userId = generateId('USR');
        const staffId = generateId('STF');
        await client.query(
          `INSERT INTO users (
             id, staff_id, clinic_id, first_name, last_name, name, role, is_clinic_admin,
             email, password_hash, phone, qualification, doctor_type, specialty,
             assigned_branch, branch_location, authorized_branches, gender, status, avatar_color
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'Active',$19)`,
          [
            userId,
            staffId,
            clinicId,
            firstName,
            lastName,
            fullName,
            dbRole,
            isClinicAdmin,
            emailLower,
            passwordHash,
            d.phone || d.contact || '',
            d.doctorInfo?.regNumber || '',
            dbRole === 'doctor' ? 'Consulting Doctor' : '',
            specialty,
            assignedBranch,
            d.city || '',
            JSON.stringify([assignedBranch]),
            '',
            '#063B7E',
          ]
        );
      }

      const updatedData = {
        ...d,
        accountSetupCompleted: true,
        accountUserId: userId,
        accountEmail: emailLower,
        accountRole: role,
        history: [
          {
            date: new Date().toISOString(),
            action: `Clinic login account created (${emailLower} · ${role})`,
            by: fullName,
          },
          ...(Array.isArray(d.history) ? d.history : []),
        ],
      };
      await client.query(
        'UPDATE saas_clinic_requests SET data = $1, updated_at = NOW() WHERE id = $2',
        [updatedData, row.id]
      );

      return {
        requestId: row.id,
        clinicId,
        clinicName: row.clinic_name,
        userId,
        name: fullName,
        email: emailLower,
        role,
      };
    });

    await Promise.all([
      logAudit({
        scope: 'clinic',
        clinicId: result.clinicId,
        actorId: result.userId,
        actorName: result.name,
        module: 'Onboarding',
        action: `Created initial login account (${result.email} · ${result.role}) from ${result.requestId}`,
      }),
      logAudit({
        scope: 'admin',
        clinicId: result.clinicId,
        actorId: result.userId,
        actorName: result.name,
        module: 'Clinics',
        action: `Clinic ${result.clinicName} (${result.clinicId}) created initial login account: ${result.email} (${result.role})`,
      }),
    ]);

    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
