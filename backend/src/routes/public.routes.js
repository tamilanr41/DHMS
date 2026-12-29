import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { query } from '../database/db.js';
import { badRequest } from '../utils/errors.js';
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
});

// Public endpoint to list active SaaS subscription plans (read-only)
router.get('/plans', async (_req, res, next) => {
  try {
    const { rows } = await query(
      "SELECT id, name, price, billing_cycle, status, data FROM saas_plans WHERE status = 'Active' ORDER BY price ASC"
    );
    res.json({
      ok: true,
      data: rows.map((r) => ({
        id: r.id,
        name: r.name,
        price: Number(r.price || 0),
        billingCycle: r.billing_cycle,
        description: r.data?.description || '',
        features: Array.isArray(r.data?.features) ? r.data.features : [],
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

    await logAudit({
      scope: 'admin',
      actorName: data.doctorName,
      module: 'Clinics',
      action: `New clinic onboarding request ${id} submitted by ${data.clinicName}`,
    });

    res.status(201).json({
      ok: true,
      data: {
        id,
        clinicName: data.clinicName,
        status: 'Pending',
        submittedDate: today,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
