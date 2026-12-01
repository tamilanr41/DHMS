import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../database/db.js';
import { validate, todayISO } from '../utils/validate.js';
import { asyncHandler, ApiError } from '../utils/errors.js';
import { authenticate, requirePermission, requireAnyPermission } from '../middleware/auth.js';
import { requireId } from '../middleware/error.js';
import { logAudit } from '../services/audit.service.js';
import { streamConsultationReport } from '../services/pdf.service.js';
import { triggerAutomatedNotification, fmtDateNice } from '../services/messaging.service.js';

const router = Router();
router.use(authenticate);

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const vitalNumber = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.coerce.number().min(0).max(1000).optional()
);

const vitalsSchema = z.object({
  bloodPressureSystolic: vitalNumber,
  bloodPressureDiastolic: vitalNumber,
  pulse: vitalNumber,
  temperature: vitalNumber,
  spo2: vitalNumber,
  respiratoryRate: vitalNumber,
  weightKg: vitalNumber,
  heightCm: vitalNumber,
  bloodSugar: vitalNumber,
  notes: z.string().trim().max(1000).nullable().optional()
}).partial();

const createSchema = z.object({
  patientId: z.string().uuid('Select a patient'),
  appointmentId: z.string().uuid().nullable().optional(),
  dentistId: z.string().uuid().optional(),
  consultantDoctorId: z.string().uuid().nullable().optional(),
  chiefComplaint: z.string().trim().max(2000).nullable().optional(),
  extraOralExam: z.string().trim().max(4000).nullable().optional(),
  intraOralExam: z.string().trim().max(4000).nullable().optional(),
  examinationFindings: z.string().trim().max(8000).nullable().optional(),
  diagnosis: z.string().trim().max(4000).nullable().optional(),
  clinicalNotes: z.string().trim().max(8000).nullable().optional(),
  recommendations: z.string().trim().max(4000).nullable().optional(),
  treatmentSummary: z.string().trim().max(4000).nullable().optional(),
  plannedVisits: z.coerce.number().int().min(1).max(30).nullable().optional(),
  estimatedAmount: z.coerce.number().min(0).nullable().optional(),
  followUpDate: z.string().regex(DATE).nullable().optional().or(z.literal('')),
  followUpInstructions: z.string().trim().max(2000).nullable().optional(),
  vitals: vitalsSchema.optional()
});

router.get('/', requireAnyPermission('consultations.view', 'patients.view', 'queue.view'), asyncHandler(async (req, res) => {
  const where = ['1=1'];
  const params = [];
  if (req.user?.clinicId) {
    params.push(req.user.clinicId);
    where.push(`(c.clinic_id = $${params.length} OR p.clinic_id = $${params.length})`);
  }
  if (req.query.patientId) {
    params.push(req.query.patientId);
    where.push(`c.patient_id = $${params.length}`);
  }
  if (req.query.dentistId) {
    params.push(req.query.dentistId);
    where.push(`c.dentist_id = $${params.length}`);
  }
  if (DATE.test(req.query.startDate || '')) {
    params.push(req.query.startDate);
    where.push(`c.visit_at >= $${params.length}::date`);
  }
  if (DATE.test(req.query.endDate || '')) {
    params.push(req.query.endDate);
    where.push(`c.visit_at < ($${params.length}::date + interval '1 day')`);
  }
  if (req.query.status && ['draft', 'completed', 'amended'].includes(req.query.status)) {
    params.push(req.query.status);
    where.push(`c.status = $${params.length}`);
  }
  const limit = Math.min(200, Number.parseInt(req.query.pageSize, 10) || 100);
  params.push(limit);
  const { rows } = await query(
    `SELECT c.*, p.full_name AS patient_name, p.patient_no, u.full_name AS dentist_name,
            cd.full_name AS consultant_doctor_name
     FROM consultations c JOIN patients p ON p.id = c.patient_id JOIN users u ON u.id = c.dentist_id
     LEFT JOIN users cd ON cd.id = c.consultant_doctor_id
     WHERE ${where.join(' AND ')}
     ORDER BY c.visit_at DESC LIMIT $${params.length}`,
    params
  );
  res.json({ data: rows.map(mapConsultation) });
}));

router.post('/', requirePermission('consultations.manage'), asyncHandler(async (req, res) => {
  const body = validate(createSchema, req.body);
  const dentistId = req.user.role === 'dentist' ? req.user.id : body.dentistId;
  if (!dentistId) throw ApiError.badRequest('dentistId is required');

  const patient = await query(
    `SELECT 1 FROM patients WHERE id = $1 ${req.user?.clinicId ? 'AND clinic_id = $2' : ''}`,
    req.user?.clinicId ? [body.patientId, req.user.clinicId] : [body.patientId]
  );
  if (!patient.rowCount) throw ApiError.notFound('Patient not found');
  const dentist = await query(
    `SELECT 1 FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1 AND r.code = 'dentist'`,
    [dentistId]
  );
  if (!dentist.rowCount) throw ApiError.badRequest('Selected dentist is not valid');

  const consultation = await withTransaction(async (client) => {
    const { rows: seq } = await client.query(`SELECT nextval('seq_consultation') AS n`);
    const no = `CONS-${String(seq[0].n).padStart(6, '0')}`;
    const { rows } = await client.query(
      `INSERT INTO consultations (consultation_no, patient_id, appointment_id, dentist_id, consultant_doctor_id,
         chief_complaint, extra_oral_exam, intra_oral_exam, examination_findings, diagnosis, clinical_notes,
         recommendations, treatment_summary, planned_visits, estimated_amount, follow_up_date, follow_up_instructions, vitals, clinic_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING *`,
      [
        no, body.patientId, body.appointmentId || null, dentistId, body.consultantDoctorId || dentistId,
        body.chiefComplaint || null, body.extraOralExam || null, body.intraOralExam || null,
        body.examinationFindings || null, body.diagnosis || null,
        body.clinicalNotes || null, body.recommendations || null,
        body.treatmentSummary || null, body.plannedVisits ?? null, body.estimatedAmount ?? null,
        body.followUpDate || null, body.followUpInstructions || null,
        JSON.stringify(body.vitals || {}),
        req.user?.clinicId || null
      ]
    );
    if (body.followUpDate) {
      await client.query(
        `INSERT INTO follow_ups (clinic_id, patient_id, consultation_id, dentist_id, previous_visit_date, next_visit_date, reason, pending_treatment, instructions, status, created_by)
         VALUES ($1,$2,$3,$4,CURRENT_DATE,$5::date,$6,$7,$8,'pending',$9)`,
        [req.user?.clinicId || null, body.patientId, rows[0].id, dentistId, body.followUpDate,
         body.diagnosis || body.chiefComplaint || 'Follow-up checkup', body.treatmentSummary || body.recommendations || null, body.followUpInstructions || null, req.user.id]
      );
    }
    if (body.appointmentId) {
      const { rows: appt } = await client.query('SELECT status FROM appointments WHERE id = $1', [body.appointmentId]);
      if (appt[0] && ['scheduled', 'confirmed', 'checked_in', 'waiting'].includes(appt[0].status)) {
        await client.query(`UPDATE appointments SET status = 'in_consultation', updated_by = $2 WHERE id = $1`, [body.appointmentId, req.user.id]);
        await client.query(
          `INSERT INTO appointment_status_history (appointment_id, from_status, to_status, note, changed_by)
           VALUES ($1,$2,'in_consultation','Consultation started',$3)`,
          [body.appointmentId, appt[0].status, req.user.id]
        );
      }
    }
    return rows[0];
  });

  await logAudit(null, req, { action: 'consultation.created', entityType: 'consultation', entityId: consultation.id, details: { patientId: body.patientId, clinicId: req.user?.clinicId } });
  res.status(201).json({ data: mapConsultation(consultation) });
}));

router.get('/:id', requirePermission('consultations.view'), asyncHandler(async (req, res) => {
  const id = requireId(req.params.id, 'Consultation');
  const { rows } = await query(
    `SELECT c.*, p.full_name AS patient_name, p.patient_no, p.dob, p.gender, p.mobile, p.photo_file, p.photo_data,
            COALESCE(date_part('year', age(p.dob))::int, p.age_at_registration) AS age,
            u.full_name AS dentist_name, u.username AS dentist_code,
            cd.full_name AS consultant_doctor_name,
            a.appointment_no, a.appointment_date, a.status AS appointment_status,
            (SELECT allergies FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS allergies,
            (SELECT conditions FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS conditions,
            (SELECT medications FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS prev_medications,
            (SELECT dental_history FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS dental_history,
            (SELECT previous_treatments FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS previous_treatments
     FROM consultations c
     JOIN patients p ON p.id = c.patient_id
     JOIN users u ON u.id = c.dentist_id
     LEFT JOIN users cd ON cd.id = c.consultant_doctor_id
     LEFT JOIN appointments a ON a.id = c.appointment_id
     WHERE c.id = $1 ${req.user?.clinicId ? 'AND (c.clinic_id = $2 OR p.clinic_id = $2)' : ''}`,
    req.user?.clinicId ? [id, req.user.clinicId] : [id]
  );
  if (!rows[0]) throw ApiError.notFound('Consultation not found');
  const c = rows[0];

  const [amendments, plans, prescriptions] = await Promise.all([
    query(
      `SELECT n.*, u.full_name AS author_name FROM consultation_notes n
       LEFT JOIN users u ON u.id = n.author_id WHERE n.consultation_id = $1 ORDER BY n.created_at`,
      [id]
    ),
    query(
      `SELECT tp.id, tp.plan_no, tp.status, tp.created_at,
              COALESCE(sum(i.total),0) AS estimate,
              count(i.id)::int AS item_count
       FROM treatment_plans tp LEFT JOIN treatment_plan_items i ON i.plan_id = tp.id
       WHERE tp.consultation_id = $1 GROUP BY tp.id ORDER BY tp.created_at DESC`,
      [id]
    ),
    query(
      `SELECT p.id, p.prescription_no, p.prescription_date,
              (SELECT count(*) FROM prescription_items pi WHERE pi.prescription_id = p.id)::int AS item_count
       FROM prescriptions p WHERE p.consultation_id = $1 ORDER BY p.created_at DESC`,
      [id]
    )
  ]);

  res.json({
    data: {
      ...mapConsultation(c),
      patient: {
        id: c.patient_id,
        fullName: c.patient_name,
        patientNo: c.patient_no,
        dob: c.dob,
        age: c.age,
        gender: c.gender,
        mobile: c.mobile,
        hasPhoto: Boolean(c.photo_file || c.photo_data),
        allergies: c.allergies,
        conditions: c.conditions,
        medications: c.prev_medications,
        dentalHistory: c.dental_history,
        previousTreatments: c.previous_treatments
      },
      appointment: c.appointment_id
        ? { id: c.appointment_id, appointmentNo: c.appointment_no, appointmentDate: c.appointment_date, status: c.appointment_status }
        : null,
      notes: amendments.rows.map((n) => ({ id: n.id, noteType: n.note_type, content: n.content, authorName: n.author_name, createdAt: n.created_at })),
      treatmentPlans: plans.rows,
      prescriptions: prescriptions.rows
    }
  });
}));

const updateSchema = createSchema.partial().omit({ patientId: true, appointmentId: true });

router.patch('/:id', requirePermission('consultations.manage'), asyncHandler(async (req, res) => {
  const id = requireId(req.params.id, 'Consultation');
  const body = validate(updateSchema, req.body);
  const { rows: cur } = await query('SELECT * FROM consultations WHERE id = $1', [id]);
  if (!cur[0]) throw ApiError.notFound('Consultation not found');
  if (cur[0].status !== 'draft') {
    throw ApiError.conflict('This consultation is finalized. Use the amendment workflow to correct it.');
  }

  const sets = [];
  const params = [id];
  const map = {
    dentistId: 'dentist_id', consultantDoctorId: 'consultant_doctor_id',
    chiefComplaint: 'chief_complaint', extraOralExam: 'extra_oral_exam', intraOralExam: 'intra_oral_exam',
    examinationFindings: 'examination_findings',
    diagnosis: 'diagnosis', clinicalNotes: 'clinical_notes', recommendations: 'recommendations',
    treatmentSummary: 'treatment_summary', plannedVisits: 'planned_visits', estimatedAmount: 'estimated_amount',
    followUpDate: 'follow_up_date', followUpInstructions: 'follow_up_instructions', vitals: 'vitals'
  };
  for (const [key, col] of Object.entries(map)) {
    if (body[key] === undefined) continue;
    const value = key === 'vitals' ? JSON.stringify(body.vitals || {}) : (body[key] === '' ? null : body[key]);
    params.push(value);
    sets.push(`${col} = $${params.length}${key === 'vitals' ? '::jsonb' : ''}`);
  }
  if (!sets.length) throw ApiError.badRequest('No changes supplied');
  const { rows } = await query(`UPDATE consultations SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);

  // Sync follow-up table when followUpDate is set/updated (Section 8)
  if (body.followUpDate) {
    const existingFu = await query(`SELECT id FROM follow_ups WHERE consultation_id = $1 LIMIT 1`, [id]);
    if (existingFu.rows[0]) {
      await query(
        `UPDATE follow_ups SET next_visit_date = $2::date, reason = COALESCE($3, reason), pending_treatment = COALESCE($4, pending_treatment), instructions = COALESCE($5, instructions), dentist_id = COALESCE($6, dentist_id) WHERE id = $1`,
        [existingFu.rows[0].id, body.followUpDate, rows[0].diagnosis || rows[0].chief_complaint, rows[0].treatment_summary || rows[0].recommendations, rows[0].follow_up_instructions, rows[0].dentist_id]
      );
    } else {
      await query(
        `INSERT INTO follow_ups (clinic_id, patient_id, consultation_id, dentist_id, previous_visit_date, next_visit_date, reason, pending_treatment, instructions, status, created_by)
         VALUES ($1,$2,$3,$4,CURRENT_DATE,$5::date,$6,$7,$8,'pending',$9)`,
        [req.user?.clinicId || rows[0].clinic_id, rows[0].patient_id, id, rows[0].dentist_id, body.followUpDate, rows[0].diagnosis || rows[0].chief_complaint || 'Follow-up checkup', rows[0].treatment_summary || rows[0].recommendations, rows[0].follow_up_instructions, req.user.id]
      );
    }
  }

  res.json({ data: mapConsultation(rows[0]) });
}));

router.post('/:id/complete', requirePermission('consultations.manage'), asyncHandler(async (req, res) => {
  const id = requireId(req.params.id, 'Consultation');
  const { rows: cur } = await query('SELECT * FROM consultations WHERE id = $1', [id]);
  const c = cur[0];
  if (!c) throw ApiError.notFound('Consultation not found');
  if (c.status !== 'draft') throw ApiError.conflict('Consultation is already finalized');
  if (!c.diagnosis || !c.diagnosis.trim()) {
    throw ApiError.unprocessable('Enter a clinical diagnosis before finalizing the consultation');
  }

  const updated = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE consultations
       SET status = 'completed', completed_at = now(), completed_by = $2,
           approved_at = now(), approved_by_name = $3
       WHERE id = $1 RETURNING *`,
      [id, req.user.id, req.user.fullName || req.user.username]
    );
    if (c.appointment_id) {
      const { rows: appt } = await client.query('SELECT status FROM appointments WHERE id = $1', [c.appointment_id]);
      if (appt[0] && appt[0].status !== 'completed') {
        await client.query(`UPDATE appointments SET status = 'completed', updated_by = $2 WHERE id = $1`, [c.appointment_id, req.user.id]);
        await client.query(
          `INSERT INTO appointment_status_history (appointment_id, from_status, to_status, note, changed_by)
           VALUES ($1,$2,'completed','Consultation completed',$3)`,
          [c.appointment_id, appt[0].status, req.user.id]
        );
      }
    }
    if (c.follow_up_date) {
      const existingFu = await client.query(`SELECT id FROM follow_ups WHERE consultation_id = $1 LIMIT 1`, [id]);
      if (!existingFu.rows[0]) {
        await client.query(
          `INSERT INTO follow_ups (clinic_id, patient_id, consultation_id, dentist_id, previous_visit_date, next_visit_date, reason, pending_treatment, instructions, status, created_by)
           VALUES ($1,$2,$3,$4,CURRENT_DATE,$5::date,$6,$7,$8,'pending',$9)`,
          [req.user?.clinicId || c.clinic_id, c.patient_id, id, c.dentist_id, c.follow_up_date, c.diagnosis || c.chief_complaint || 'Follow-up visit', c.treatment_summary || c.recommendations, c.follow_up_instructions, req.user.id]
        );
      }
    }
    return rows[0];
  });

  await logAudit(null, req, { action: 'consultation.completed', entityType: 'consultation', entityId: id });

  // Auto SMS/WhatsApp summary with next visit date
  triggerAutomatedNotification({
    clinicId: req.user?.clinicId || c.clinic_id || null,
    patientId: c.patient_id,
    entityType: 'consultation',
    entityId: id,
    eventType: 'consultation_completed',
    context: {
      dentist: req.user.fullName || 'Dentist',
      next_visit: c.follow_up_date ? fmtDateNice(c.follow_up_date) : 'As advised'
    },
    triggeredBy: req.user.id
  });

  res.json({ data: mapConsultation(updated) });
}));

/* Section 5.3: Printable Consultation Clinical Report PDF */
router.get('/:id/report.pdf', requirePermission('consultations.view'), asyncHandler(async (req, res) => {
  const id = requireId(req.params.id, 'Consultation');
  const { rows } = await query(
    `SELECT c.*, p.full_name AS patient_name, p.patient_no, p.dob, p.gender, p.mobile,
            COALESCE(date_part('year', age(p.dob))::int, p.age_at_registration) AS age,
            u.full_name AS dentist_name, u.username AS dentist_code,
            cd.full_name AS consultant_doctor_name,
            (SELECT allergies FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS allergies,
            (SELECT conditions FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS conditions,
            (SELECT medications FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS prev_medications,
            (SELECT dental_history FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS dental_history,
            (SELECT previous_treatments FROM patient_medical_history h WHERE h.patient_id = c.patient_id AND h.is_current LIMIT 1) AS previous_treatments
     FROM consultations c
     JOIN patients p ON p.id = c.patient_id
     JOIN users u ON u.id = c.dentist_id
     LEFT JOIN users cd ON cd.id = c.consultant_doctor_id
     WHERE c.id = $1 ${req.user?.clinicId ? 'AND (c.clinic_id = $2 OR p.clinic_id = $2)' : ''}`,
    req.user?.clinicId ? [id, req.user.clinicId] : [id]
  );
  if (!rows[0]) throw ApiError.notFound('Consultation not found');
  const c = rows[0];

  const [plans, rx] = await Promise.all([
    query(
      `SELECT tpi.* FROM treatment_plan_items tpi
       JOIN treatment_plans tp ON tp.id = tpi.plan_id
       WHERE tp.consultation_id = $1 AND tpi.status <> 'cancelled'
       ORDER BY tpi.sort_order`,
      [id]
    ),
    query(
      `SELECT pi.* FROM prescription_items pi
       JOIN prescriptions pr ON pr.id = pi.prescription_id
       WHERE pr.consultation_id = $1
       ORDER BY pi.sort_order`,
      [id]
    )
  ]);

  await streamConsultationReport({
    ...mapConsultation(c),
    clinicId: c.clinic_id || req.user?.clinicId,
    dentistCode: c.dentist_code,
    patient: {
      fullName: c.patient_name,
      patientNo: c.patient_no,
      age: c.age,
      gender: c.gender,
      mobile: c.mobile,
      allergies: c.allergies,
      conditions: c.conditions
    },
    medicalHistory: {
      allergies: c.allergies,
      conditions: c.conditions,
      medications: c.prev_medications,
      dentalHistory: c.dental_history,
      previousTreatments: c.previous_treatments
    },
    planItems: plans.rows.map((i) => ({
      toothNumber: i.tooth_number || '-',
      treatmentName: i.treatment_name,
      status: i.status,
      total: i.total
    })),
    prescriptionItems: rx.rows.map((i) => ({
      medicineName: i.medicine_name,
      dosage: i.dosage || '-',
      frequency: i.frequency || '-',
      duration: i.duration || '-',
      instructions: i.instructions || '-'
    }))
  }, res);
}));

const amendSchema = z.object({
  content: z.string().trim().min(3, 'Describe the amendment').max(4000),
  diagnosis: z.string().trim().max(4000).optional(),
  examinationFindings: z.string().trim().max(8000).optional(),
  clinicalNotes: z.string().trim().max(8000).optional(),
  recommendations: z.string().trim().max(4000).optional()
});

router.post('/:id/amend', requirePermission('consultations.amend'), asyncHandler(async (req, res) => {
  const id = requireId(req.params.id, 'Consultation');
  const body = validate(amendSchema, req.body);
  const { rows: cur } = await query('SELECT status FROM consultations WHERE id = $1', [id]);
  if (!cur[0]) throw ApiError.notFound('Consultation not found');
  if (cur[0].status === 'draft') throw ApiError.badRequest('Draft consultations can be edited directly');

  const note = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO consultation_notes (consultation_id, note_type, content, author_id)
       VALUES ($1,'amendment',$2,$3) RETURNING *`,
      [id, body.content, req.user.id]
    );
    const sets = [];
    const params = [id];
    for (const [key, col] of Object.entries({ diagnosis: 'diagnosis', examinationFindings: 'examination_findings', clinicalNotes: 'clinical_notes', recommendations: 'recommendations' })) {
      if (body[key] === undefined) continue;
      params.push(body[key]);
      sets.push(`${col} = $${params.length}`);
    }
    if (sets.length) await client.query(`UPDATE consultations SET ${sets.join(', ')}, status = 'amended' WHERE id = $1`, params);
    else await client.query(`UPDATE consultations SET status = 'amended' WHERE id = $1`, [id]);
    return rows[0];
  });

  await logAudit(null, req, { action: 'consultation.amended', entityType: 'consultation', entityId: id, details: { content: body.content } });
  res.status(201).json({ data: note });
}));

function mapConsultation(r) {
  if (!r) return null;
  return {
    id: r.id,
    consultationNo: r.consultation_no,
    patientId: r.patient_id,
    patientName: r.patient_name,
    patientNo: r.patient_no,
    appointmentId: r.appointment_id,
    dentistId: r.dentist_id,
    dentistName: r.dentist_name,
    consultantDoctorId: r.consultant_doctor_id || r.dentist_id,
    consultantDoctorName: r.consultant_doctor_name || r.dentist_name,
    visitAt: r.visit_at,
    chiefComplaint: r.chief_complaint,
    extraOralExam: r.extra_oral_exam,
    intraOralExam: r.intra_oral_exam,
    examinationFindings: r.examination_findings,
    diagnosis: r.diagnosis,
    clinicalNotes: r.clinical_notes,
    recommendations: r.recommendations,
    treatmentSummary: r.treatment_summary,
    plannedVisits: r.planned_visits,
    estimatedAmount: r.estimated_amount,
    followUpDate: r.follow_up_date,
    followUpInstructions: r.follow_up_instructions,
    followUpStatus: r.follow_up_status || 'pending',
    approvedByName: r.approved_by_name,
    approvedByRegNo: r.approved_by_reg_no,
    approvedAt: r.approved_at,
    vitals: r.vitals || {},
    status: r.status,
    completedAt: r.completed_at,
    createdAt: r.created_at
  };
}

export default router;
