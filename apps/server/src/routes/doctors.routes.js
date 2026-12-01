import { Router } from 'express';
import { query } from '../database/db.js';
import { asyncHandler } from '../utils/errors.js';
import { authenticate, requireAnyPermission } from '../middleware/auth.js';
import { parseDateRange } from '../utils/validate.js';

const router = Router();
router.use(authenticate);

/**
 * Doctor Management & Financials (Section 6):
 * Separately tracks Consultant Doctor vs Treating Dentist, consultations, treatments,
 * fees charged, amounts collected, and outstanding amounts.
 */
router.get('/summary', requireAnyPermission('reports.view', 'consultations.view', 'patients.view'), asyncHandler(async (req, res) => {
  const { start, end } = parseDateRange(req.query, { defaultDays: 30 });
  const clinicId = req.user?.clinicId || null;
  const canSeeFinancials =
    req.user.permissions.includes('payments.view') || req.user.permissions.includes('reports.financial');

  const { rows: doctors } = await query(
    `SELECT u.id, u.full_name, u.username, u.phone, u.email, u.is_active
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE r.code = 'dentist' ${clinicId ? 'AND (u.clinic_id = $1 OR u.clinic_id IS NULL)' : ''}
     ORDER BY u.is_active DESC, u.full_name`,
    clinicId ? [clinicId] : []
  );

  const [consultCounts, consultAsConsultant, treatmentStats, billingStats] = await Promise.all([
    query(
      `SELECT dentist_id AS doctor_id, count(*)::int AS total, count(DISTINCT patient_id)::int AS patients
       FROM consultations
       WHERE visit_at::date BETWEEN $1 AND $2 ${clinicId ? 'AND clinic_id = $3' : ''}
       GROUP BY dentist_id`,
      clinicId ? [start, end, clinicId] : [start, end]
    ),
    query(
      `SELECT COALESCE(consultant_doctor_id, dentist_id) AS doctor_id, count(*)::int AS consulted
       FROM consultations
       WHERE visit_at::date BETWEEN $1 AND $2 ${clinicId ? 'AND clinic_id = $3' : ''}
       GROUP BY COALESCE(consultant_doctor_id, dentist_id)`,
      clinicId ? [start, end, clinicId] : [start, end]
    ),
    query(
      `SELECT tp.dentist_id AS doctor_id,
              count(tpi.id) FILTER (WHERE tpi.status <> 'cancelled')::int AS treatments_planned,
              count(tpi.id) FILTER (WHERE tpi.status = 'completed')::int AS treatments_completed,
              COALESCE(sum(tpi.total) FILTER (WHERE tpi.status <> 'cancelled'), 0) AS planned_value
       FROM treatment_plans tp
       LEFT JOIN treatment_plan_items tpi ON tpi.plan_id = tp.id
       WHERE tp.created_at::date BETWEEN $1 AND $2 ${clinicId ? 'AND tp.clinic_id = $3' : ''}
       GROUP BY tp.dentist_id`,
      clinicId ? [start, end, clinicId] : [start, end]
    ),
    canSeeFinancials
      ? query(
          `SELECT
             COALESCE(ii.doctor_id, i.treating_dentist_id, i.consultant_doctor_id) AS doctor_id,
             COALESCE(sum(ii.line_total) FILTER (WHERE ii.charge_category = 'consultation'), 0) AS consultation_fees,
             COALESCE(sum(ii.line_total) FILTER (WHERE ii.charge_category <> 'consultation'), 0) AS treatment_charges,
             COALESCE(sum(ii.line_total), 0) AS total_billed,
             COALESCE(sum(
               CASE WHEN i.total > 0 THEN (ii.line_total / i.total) * i.amount_paid ELSE 0 END
             ), 0) AS collected_attributed,
             COALESCE(sum(
               CASE WHEN i.total > 0 THEN (ii.line_total / i.total) * i.outstanding_balance ELSE 0 END
             ), 0) AS outstanding_attributed
           FROM invoice_items ii
           JOIN invoices i ON i.id = ii.invoice_id
           WHERE i.status NOT IN ('void', 'draft')
             AND i.invoice_date BETWEEN $1 AND $2
             ${clinicId ? 'AND i.clinic_id = $3' : ''}
           GROUP BY COALESCE(ii.doctor_id, i.treating_dentist_id, i.consultant_doctor_id)`,
          clinicId ? [start, end, clinicId] : [start, end]
        )
      : Promise.resolve({ rows: [] })
  ]);

  const mapFrom = (rows) => {
    const m = new Map();
    for (const r of rows) if (r.doctor_id) m.set(r.doctor_id, r);
    return m;
  };
  const cMap = mapFrom(consultCounts.rows);
  const ccMap = mapFrom(consultAsConsultant.rows);
  const tMap = mapFrom(treatmentStats.rows);
  const bMap = mapFrom(billingStats.rows);

  const summary = doctors.map((d) => {
    const c = cMap.get(d.id) || {};
    const cc = ccMap.get(d.id) || {};
    const t = tMap.get(d.id) || {};
    const b = bMap.get(d.id) || {};
    return {
      id: d.id,
      fullName: d.full_name,
      username: d.username,
      phone: d.phone,
      email: d.email,
      isActive: d.is_active,
      consultationsAsConsultant: cc.consulted || 0,
      consultationsAsTreating: c.total || 0,
      uniquePatients: c.patients || 0,
      treatmentsPlanned: t.treatments_planned || 0,
      treatmentsCompleted: t.treatments_completed || 0,
      plannedValue: canSeeFinancials ? Number(t.planned_value || 0).toFixed(2) : null,
      consultationFees: canSeeFinancials ? Number(b.consultation_fees || 0).toFixed(2) : null,
      treatmentCharges: canSeeFinancials ? Number(b.treatment_charges || 0).toFixed(2) : null,
      totalBilled: canSeeFinancials ? Number(b.total_billed || 0).toFixed(2) : null,
      amountCollected: canSeeFinancials ? Number(b.collected_attributed || 0).toFixed(2) : null,
      outstandingAmount: canSeeFinancials ? Number(b.outstanding_attributed || 0).toFixed(2) : null
    };
  });

  res.json({ data: { range: { start, end }, canSeeFinancials, doctors: summary } });
}));

router.get('/:id/records', requireAnyPermission('reports.view', 'consultations.view', 'patients.view'), asyncHandler(async (req, res) => {
  const doctorId = req.params.id;
  const clinicId = req.user?.clinicId || null;
  const { start, end } = parseDateRange(req.query, { defaultDays: 30 });

  const { rows: consultations } = await query(
    `SELECT c.id, c.consultation_no, c.visit_at, c.chief_complaint, c.diagnosis, c.treatment_summary, c.estimated_amount, c.status,
            c.dentist_id, c.consultant_doctor_id,
            p.id AS patient_id, p.patient_no, p.full_name AS patient_name, p.mobile,
            cd.full_name AS consultant_doctor_name,
            td.full_name AS treating_dentist_name
     FROM consultations c
     JOIN patients p ON p.id = c.patient_id
     LEFT JOIN users cd ON cd.id = COALESCE(c.consultant_doctor_id, c.dentist_id)
     LEFT JOIN users td ON td.id = c.dentist_id
     WHERE (c.dentist_id = $1 OR c.consultant_doctor_id = $1)
       AND c.visit_at::date BETWEEN $2 AND $3
       ${clinicId ? 'AND (c.clinic_id = $4 OR p.clinic_id = $4)' : ''}
     ORDER BY c.visit_at DESC
     LIMIT 100`,
    clinicId ? [doctorId, start, end, clinicId] : [doctorId, start, end]
  );

  res.json({
    data: consultations.map((r) => ({
      id: r.id,
      consultationNo: r.consultation_no,
      visitAt: r.visit_at,
      patientId: r.patient_id,
      patientNo: r.patient_no,
      patientName: r.patient_name,
      mobile: r.mobile,
      chiefComplaint: r.chief_complaint,
      diagnosis: r.diagnosis,
      treatmentSummary: r.treatment_summary,
      estimatedAmount: r.estimated_amount,
      status: r.status,
      roleInVisit:
        r.dentist_id === doctorId && r.consultant_doctor_id === doctorId
          ? 'Consultant & Treating'
          : r.consultant_doctor_id === doctorId
          ? 'Consultant'
          : 'Treating Dentist',
      consultantDoctorName: r.consultant_doctor_name,
      treatingDentistName: r.treating_dentist_name
    }))
  });
}));

export default router;
