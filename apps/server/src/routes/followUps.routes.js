import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../database/db.js';
import { validate, todayISO } from '../utils/validate.js';
import { asyncHandler, ApiError } from '../utils/errors.js';
import { authenticate, requireAnyPermission, requirePermission } from '../middleware/auth.js';
import { requireId } from '../middleware/error.js';
import { logAudit } from '../services/audit.service.js';
import { triggerAutomatedNotification, fmtDateNice } from '../services/messaging.service.js';

const router = Router();
router.use(authenticate);

const DATE = /^\d{4}-\d{2}-\d{2}$/;

router.get('/', requireAnyPermission('patients.view', 'appointments.view', 'consultations.view'), asyncHandler(async (req, res) => {
  const clinicId = req.user?.clinicId || null;

  // Auto-mark overdue pending follow-ups as missed on read (Section 8.2)
  await query(
    `UPDATE follow_ups SET status = 'missed'
     WHERE status = 'pending' AND next_visit_date < CURRENT_DATE ${clinicId ? 'AND clinic_id = $1' : ''}`,
    clinicId ? [clinicId] : []
  ).catch(() => {});

  const where = ['1=1'];
  const params = [];
  if (clinicId) {
    params.push(clinicId);
    where.push(`(f.clinic_id = $${params.length} OR p.clinic_id = $${params.length})`);
  }
  if (req.query.status && ['pending', 'completed', 'missed', 'rescheduled'].includes(req.query.status)) {
    params.push(req.query.status);
    where.push(`f.status = $${params.length}`);
  }
  if (req.query.dentistId) {
    params.push(req.query.dentistId);
    where.push(`f.dentist_id = $${params.length}`);
  }
  if (req.query.patientId) {
    params.push(req.query.patientId);
    where.push(`f.patient_id = $${params.length}`);
  }
  if (DATE.test(req.query.date || '')) {
    params.push(req.query.date);
    where.push(`f.next_visit_date = $${params.length}`);
  } else {
    if (DATE.test(req.query.startDate || '')) {
      params.push(req.query.startDate);
      where.push(`f.next_visit_date >= $${params.length}`);
    }
    if (DATE.test(req.query.endDate || '')) {
      params.push(req.query.endDate);
      where.push(`f.next_visit_date <= $${params.length}`);
    }
  }
  if (req.query.dueFilter === 'due_today') {
    where.push(`f.next_visit_date = CURRENT_DATE AND f.status = 'pending'`);
  } else if (req.query.dueFilter === 'overdue') {
    where.push(`(f.status = 'missed' OR (f.status = 'pending' AND f.next_visit_date < CURRENT_DATE))`);
  }

  params.push(Math.min(300, Number.parseInt(req.query.pageSize, 10) || 150));
  const { rows } = await query(
    `SELECT f.*, p.full_name AS patient_name, p.patient_no, p.mobile, u.full_name AS dentist_name
     FROM follow_ups f
     JOIN patients p ON p.id = f.patient_id
     LEFT JOIN users u ON u.id = f.dentist_id
     WHERE ${where.join(' AND ')}
     ORDER BY
       CASE f.status WHEN 'missed' THEN 0 WHEN 'pending' THEN 1 WHEN 'rescheduled' THEN 2 ELSE 3 END,
       f.next_visit_date ASC
     LIMIT $${params.length}`,
    params
  );

  res.json({
    data: rows.map((r) => ({
      id: r.id,
      patientId: r.patient_id,
      patientName: r.patient_name,
      patientNo: r.patient_no,
      mobile: r.mobile,
      consultationId: r.consultation_id,
      dentistId: r.dentist_id,
      dentistName: r.dentist_name,
      previousVisitDate: r.previous_visit_date,
      nextVisitDate: r.next_visit_date,
      reason: r.reason,
      pendingTreatment: r.pending_treatment,
      instructions: r.instructions,
      status: r.status,
      rescheduledHistory: r.rescheduled_history || [],
      reminderSentAt: r.reminder_sent_at,
      reminderCount: r.reminder_count || 0,
      completedAt: r.completed_at,
      createdAt: r.created_at
    }))
  });
}));

const createSchema = z.object({
  patientId: z.string().uuid('Select a patient'),
  consultationId: z.string().uuid().nullable().optional(),
  dentistId: z.string().uuid().nullable().optional(),
  previousVisitDate: z.string().regex(DATE).optional(),
  nextVisitDate: z.string().regex(DATE, 'Select next visit date'),
  reason: z.string().trim().max(500).nullable().optional(),
  pendingTreatment: z.string().trim().max(1000).nullable().optional(),
  instructions: z.string().trim().max(1000).nullable().optional()
});

router.post('/', requireAnyPermission('consultations.manage', 'appointments.manage'), asyncHandler(async (req, res) => {
  const body = validate(createSchema, req.body);
  const clinicId = req.user?.clinicId || null;
  const { rows } = await query(
    `INSERT INTO follow_ups (clinic_id, patient_id, consultation_id, dentist_id, previous_visit_date, next_visit_date, reason, pending_treatment, instructions, status, created_by)
     VALUES ($1,$2,$3,$4,COALESCE($5::date, CURRENT_DATE),$6::date,$7,$8,$9,'pending',$10)
     RETURNING *`,
    [clinicId, body.patientId, body.consultationId || null, body.dentistId || req.user.id, body.previousVisitDate || todayISO(), body.nextVisitDate, body.reason || null, body.pendingTreatment || null, body.instructions || null, req.user.id]
  );
  await logAudit(null, req, { action: 'follow_up.created', entityType: 'follow_up', entityId: rows[0].id, details: { patientId: body.patientId, nextVisitDate: body.nextVisitDate } });
  res.status(201).json({ data: rows[0] });
}));

const patchSchema = z.object({
  status: z.enum(['pending', 'completed', 'missed', 'rescheduled']).optional(),
  nextVisitDate: z.string().regex(DATE).optional(),
  reason: z.string().trim().max(500).nullable().optional(),
  pendingTreatment: z.string().trim().max(1000).nullable().optional(),
  instructions: z.string().trim().max(1000).nullable().optional()
});

router.patch('/:id', requireAnyPermission('consultations.manage', 'appointments.manage', 'queue.manage'), asyncHandler(async (req, res) => {
  const id = requireId(req.params.id, 'Follow-up');
  const body = validate(patchSchema, req.body);
  const { rows: cur } = await query('SELECT * FROM follow_ups WHERE id = $1', [id]);
  const existing = cur[0];
  if (!existing) throw ApiError.notFound('Follow-up not found');

  let history = Array.isArray(existing.rescheduled_history) ? [...existing.rescheduled_history] : [];
  if (body.nextVisitDate && body.nextVisitDate !== String(existing.next_visit_date).slice(0, 10)) {
    history.push({
      previousDate: String(existing.next_visit_date).slice(0, 10),
      newDate: body.nextVisitDate,
      changedAt: new Date().toISOString(),
      changedBy: req.user.fullName || req.user.username
    });
  }

  const nextStatus = body.status || (body.nextVisitDate ? 'rescheduled' : existing.status);
  const completedAt = nextStatus === 'completed' ? new Date() : existing.completed_at;

  const { rows } = await query(
    `UPDATE follow_ups SET
       status = $2,
       next_visit_date = COALESCE($3::date, next_visit_date),
       reason = COALESCE($4, reason),
       pending_treatment = COALESCE($5, pending_treatment),
       instructions = COALESCE($6, instructions),
       rescheduled_history = $7::jsonb,
       completed_at = $8
     WHERE id = $1 RETURNING *`,
    [id, nextStatus, body.nextVisitDate || null, body.reason ?? null, body.pendingTreatment ?? null, body.instructions ?? null, JSON.stringify(history), completedAt]
  );

  // Send auto WhatsApp/SMS confirmation if rescheduled
  if (body.nextVisitDate) {
    triggerAutomatedNotification({
      clinicId: req.user?.clinicId || existing.clinic_id || null,
      patientId: existing.patient_id,
      entityType: 'follow_up',
      entityId: id,
      eventType: 'follow_up_reminder',
      context: { date: fmtDateNice(body.nextVisitDate), reason: rows[0].reason || 'Follow-up visit' },
      triggeredBy: req.user.id
    });
  }

  await logAudit(null, req, { action: 'follow_up.updated', entityType: 'follow_up', entityId: id, details: body });
  res.json({ data: rows[0] });
}));

router.post('/:id/remind', requirePermission('reminders.manage'), asyncHandler(async (req, res) => {
  const id = requireId(req.params.id, 'Follow-up');
  const { rows } = await query(
    `SELECT f.*, u.full_name AS dentist_name FROM follow_ups f LEFT JOIN users u ON u.id = f.dentist_id WHERE f.id = $1`,
    [id]
  );
  const fu = rows[0];
  if (!fu) throw ApiError.notFound('Follow-up not found');

  const logs = await triggerAutomatedNotification({
    clinicId: req.user?.clinicId || fu.clinic_id || null,
    patientId: fu.patient_id,
    entityType: 'follow_up',
    entityId: id,
    eventType: 'follow_up_reminder',
    context: {
      date: fmtDateNice(fu.next_visit_date),
      dentist: fu.dentist_name || 'your dentist',
      reason: fu.reason || 'Follow-up dental visit'
    },
    triggeredBy: req.user.id,
    forceChannels: ['whatsapp', 'sms']
  });

  await query(
    `UPDATE follow_ups SET reminder_sent_at = now(), reminder_count = reminder_count + 1 WHERE id = $1`,
    [id]
  );

  res.json({ data: { logs } });
}));

export default router;
