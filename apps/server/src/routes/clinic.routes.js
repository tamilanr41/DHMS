import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../database/db.js';
import { validate } from '../utils/validate.js';
import { asyncHandler, ApiError } from '../utils/errors.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { uploadBrandingImage, DATA_DIRS } from '../middleware/upload.js';
import { getClinic } from '../services/clinic.service.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  res.json({ data: await getClinic(req.user?.clinicId) });
}));

const settingsSchema = z.object({
  clinicName: z.string().trim().min(1).max(150).optional(),
  address: z.string().trim().max(500).nullable().optional(),
  phone: z.string().trim().max(50).nullable().optional(),
  email: z.string().trim().email().max(150).nullable().optional().or(z.literal('')),
  website: z.string().trim().max(200).nullable().optional(),
  workingHours: z.record(z.any()).optional(),
  currency: z.string().trim().min(1).max(10).optional(),
  timezone: z.string().trim().min(1).max(60).optional(),
  receiptFooter: z.string().trim().max(500).nullable().optional(),
  prescriptionFooter: z.string().trim().max(500).nullable().optional(),
  dentistName: z.string().trim().max(150).nullable().optional(),
  dentistQualification: z.string().trim().max(150).nullable().optional(),
  dentistRegistrationNo: z.string().trim().max(100).nullable().optional(),
  dentistContact: z.string().trim().max(100).nullable().optional(),
  appointmentSlotMinutes: z.coerce.number().int().min(5).max(240).optional(),
  invoicePrefix: z.string().trim().min(1).max(10).optional(),
  patientPrefix: z.string().trim().min(1).max(10).optional(),
  prescriptionPrefix: z.string().trim().min(1).max(10).optional(),
  sessionTimeoutMinutes: z.coerce.number().int().min(5).max(480).optional(),
  labModuleEnabled: z.boolean().optional(),
  taxEnabled: z.boolean().optional(),
  taxPercent: z.coerce.number().min(0).max(100).optional(),
  defaultPaymentMethods: z.array(z.string().trim().min(1).max(50)).min(1).max(10).optional(),
  recallMonths: z.coerce.number().int().min(1).max(60).optional(),
  toothNumbering: z.enum(['fdi', 'universal', 'palmer']).optional(),
  periodontalChartingEnabled: z.boolean().optional(),
  labWorkTypes: z.array(z.string().trim().min(1).max(80)).min(1).max(40).optional(),
  backupPreferences: z.record(z.any()).optional(),
  gstin: z.string().trim().max(30).nullable().optional(),
  consultationTaxExempt: z.boolean().optional(),
  automationConfig: z.record(z.any()).optional()
});

const COLUMN_MAP = {
  clinicName: 'clinic_name',
  address: 'address',
  phone: 'phone',
  email: 'email',
  website: 'website',
  workingHours: 'working_hours',
  currency: 'currency',
  timezone: 'timezone',
  receiptFooter: 'receipt_footer',
  prescriptionFooter: 'prescription_footer',
  dentistName: 'dentist_name',
  dentistQualification: 'dentist_qualification',
  dentistRegistrationNo: 'dentist_registration_no',
  dentistContact: 'dentist_contact',
  appointmentSlotMinutes: 'appointment_slot_minutes',
  invoicePrefix: 'invoice_prefix',
  patientPrefix: 'patient_prefix',
  prescriptionPrefix: 'prescription_prefix',
  sessionTimeoutMinutes: 'session_timeout_minutes',
  labModuleEnabled: 'lab_module_enabled',
  taxEnabled: 'tax_enabled',
  taxPercent: 'tax_percent',
  defaultPaymentMethods: 'default_payment_methods',
  recallMonths: 'recall_months',
  toothNumbering: 'tooth_numbering',
  periodontalChartingEnabled: 'periodontal_charting_enabled',
  labWorkTypes: 'lab_work_types',
  backupPreferences: 'backup_preferences',
  gstin: 'gstin',
  consultationTaxExempt: 'consultation_tax_exempt',
  automationConfig: 'automation_config'
};
const JSON_COLUMNS = new Set(['workingHours', 'defaultPaymentMethods', 'labWorkTypes', 'backupPreferences', 'automationConfig']);

router.patch('/', requirePermission('settings.manage'), asyncHandler(async (req, res) => {
  const body = validate(settingsSchema, req.body);
  const clinicId = req.user?.clinicId;

  // Check if a row exists for this clinic
  let rowId = null;
  if (clinicId) {
    const { rows } = await query('SELECT id FROM clinic_settings WHERE clinic_id = $1 LIMIT 1', [clinicId]);
    rowId = rows[0]?.id;
  } else {
    const { rows } = await query('SELECT id FROM clinic_settings ORDER BY id ASC LIMIT 1');
    rowId = rows[0]?.id;
  }

  if (rowId) {
    const sets = [];
    const params = [req.user.id];
    for (const [key, column] of Object.entries(COLUMN_MAP)) {
      if (body[key] === undefined) continue;
      params.push(JSON_COLUMNS.has(key) && body[key] !== null ? JSON.stringify(body[key]) : body[key]);
      sets.push(`${column} = $${params.length}${JSON_COLUMNS.has(key) ? '::jsonb' : ''}`);
    }
    if (!sets.length) throw ApiError.badRequest('No changes supplied');
    params.push(new Date());
    params.push(rowId);
    await query(
      `UPDATE clinic_settings SET ${sets.join(', ')}, updated_at = $${params.length - 1}, updated_by = $1 WHERE id = $${params.length}`,
      params
    );
  } else {
    // Insert new row for this clinic
    const cols = ['clinic_id', 'updated_by'];
    const vals = ['$1', '$2'];
    const params = [clinicId, req.user.id];
    for (const [key, column] of Object.entries(COLUMN_MAP)) {
      if (body[key] === undefined) continue;
      cols.push(column);
      params.push(JSON_COLUMNS.has(key) && body[key] !== null ? JSON.stringify(body[key]) : body[key]);
      vals.push(`$${params.length}${JSON_COLUMNS.has(key) ? '::jsonb' : ''}`);
    }
    await query(`INSERT INTO clinic_settings (${cols.join(', ')}) VALUES (${vals.join(', ')})`, params);
  }

  await logAudit(null, req, { action: 'clinic.settings_updated', entityType: 'clinic_settings', entityId: String(rowId || clinicId || '1'), details: body });
  res.json({ data: await getClinic(clinicId) });
}));

function saveBranding(kind) {
  return asyncHandler(async (req, res) => {
    if (!req.file) throw ApiError.badRequest('No image uploaded');
    const clinicId = req.user?.clinicId;
    const column = kind === 'logo' ? 'logo_path' : 'dentist_signature_path';

    let existing;
    if (clinicId) {
      const q = await query(`SELECT id, ${column} AS p FROM clinic_settings WHERE clinic_id = $1 LIMIT 1`, [clinicId]);
      existing = q.rows[0];
    } else {
      const q = await query(`SELECT id, ${column} AS p FROM clinic_settings ORDER BY id ASC LIMIT 1`);
      existing = q.rows[0];
    }

    if (existing) {
      await query(`UPDATE clinic_settings SET ${column} = $1, updated_at = now(), updated_by = $2 WHERE id = $3`, [req.file.filename, req.user.id, existing.id]);
      if (existing.p) {
        const oldPath = path.join(DATA_DIRS.branding, existing.p);
        if (fs.existsSync(oldPath)) fs.unlink(oldPath, () => {});
      }
    } else {
      await query(`INSERT INTO clinic_settings (clinic_id, ${column}, updated_by) VALUES ($1, $2, $3)`, [clinicId, req.file.filename, req.user.id]);
    }

    await logAudit(null, req, { action: `clinic.${kind}_updated`, entityType: 'clinic_settings', entityId: String(existing?.id || clinicId || '1') });
    res.json({ data: { fileName: req.file.filename } });
  });
}

router.post('/logo', requirePermission('settings.manage'), uploadBrandingImage.single('file'), saveBranding('logo'));
router.post('/signature', requirePermission('settings.manage'), uploadBrandingImage.single('file'), saveBranding('signature'));

router.get('/files/:kind', asyncHandler(async (req, res) => {
  const kind = req.params.kind;
  if (!['logo', 'signature'].includes(kind)) throw ApiError.notFound();
  const transparentGif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  const column = kind === 'logo' ? 'logo_path' : 'dentist_signature_path';
  const clinicId = req.query.clinicId || req.user?.clinicId || null;

  let fileName = null;
  if (clinicId) {
    const { rows } = await query(`SELECT ${column} AS file_name FROM clinic_settings WHERE clinic_id = $1 LIMIT 1`, [clinicId]);
    fileName = rows[0]?.file_name;
  }
  if (!fileName) {
    const { rows } = await query(`SELECT ${column} AS file_name FROM clinic_settings ORDER BY id ASC LIMIT 1`);
    fileName = rows[0]?.file_name;
  }

  if (!fileName) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.type('image/gif').send(transparentGif);
  }
  const filePath = path.join(DATA_DIRS.branding, path.basename(fileName));
  if (!fs.existsSync(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.type('image/gif').send(transparentGif);
  }
  res.sendFile(filePath);
}));

export default router;
