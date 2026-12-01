import { Router } from 'express';
import { query } from '../database/db.js';
import { asyncHandler } from '../utils/errors.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { parseDateRange, todayISO } from '../utils/validate.js';
import { clampNonNegative, fromPaise, toPaise } from '../utils/money.js';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('dashboard.view'), asyncHandler(async (req, res) => {
  const { start, end } = parseDateRange(req.query, { defaultDays: 30 });
  const today = todayISO();
  const clinicId = req.user?.clinicId || null;
  // Money on the dashboard follows the same permission as billing data, so an
  // assistant without billing access cannot read collections from this endpoint.
  const canSeeFinancials =
    req.user.permissions.includes('payments.view') || req.user.permissions.includes('reports.financial');

  const [
    appointments,
    queued,
    newPatients,
    totalPatients,
    collections,
    invoiced,
    outstanding,
    recentVisits,
    recentPayments,
    upcoming,
    statusDistribution,
    monthlyCollection,
    followUps,
    lowStock,
    expiring,
    procedureBreakdown,
    patientRetention,
    dailyCollections,
    todayCollectionsByMode,
    pendingPaymentPatients,
    dueFollowUpsList
  ] = await Promise.all([
    query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status = 'completed')::int AS completed,
              count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
              count(*) FILTER (WHERE status = 'no_show')::int AS no_show
       FROM appointments WHERE appointment_date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR clinic_id = $3)`,
      [start, end, clinicId]
    ),
    query(`SELECT count(*)::int AS c FROM appointments WHERE appointment_date = $1 AND status IN ('checked_in','waiting','in_consultation') AND ($2::uuid IS NULL OR clinic_id = $2)`, [today, clinicId]),
    query(`SELECT count(*)::int AS c FROM patients WHERE created_at::date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR clinic_id = $3)`, [start, end, clinicId]),
    query(`SELECT count(*)::int AS c FROM patients WHERE is_active AND ($1::uuid IS NULL OR clinic_id = $1)`, [clinicId]),
    query(
      `SELECT COALESCE((SELECT sum(amount) FROM payments WHERE status='completed' AND payment_date::date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR clinic_id = $3)),0) AS paid,
              COALESCE((SELECT sum(amount) FROM refunds WHERE refunded_at::date BETWEEN $1 AND $2),0) AS refunded`,
      [start, end, clinicId]
    ),
    query(`SELECT COALESCE(sum(total),0) AS c FROM invoices WHERE status NOT IN ('void','draft') AND invoice_date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR clinic_id = $3)`, [start, end, clinicId]),
    query(
      `SELECT COALESCE(sum(outstanding_balance),0) AS c FROM invoices WHERE status IN ('issued','partially_paid') AND ($1::uuid IS NULL OR clinic_id = $1)`,
      [clinicId]
    ),
    query(
      `SELECT c.id, c.consultation_no, c.visit_at, c.diagnosis, c.status, p.full_name AS patient_name, p.id AS patient_id,
              u.full_name AS dentist_name
       FROM consultations c JOIN patients p ON p.id = c.patient_id JOIN users u ON u.id = c.dentist_id
       WHERE c.visit_at::date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR p.clinic_id = $3)
       ORDER BY c.visit_at DESC LIMIT 6`,
      [start, end, clinicId]
    ),
    query(
      `SELECT pay.id, pay.payment_no, pay.amount, pay.method, pay.payment_date, pay.status,
              p.full_name AS patient_name, p.id AS patient_id, i.invoice_no
       FROM payments pay JOIN patients p ON p.id = pay.patient_id JOIN invoices i ON i.id = pay.invoice_id
       WHERE pay.payment_date::date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR i.clinic_id = $3)
       ORDER BY pay.payment_date DESC LIMIT 6`,
      [start, end, clinicId]
    ),
    query(
      `SELECT a.id, a.appointment_no, a.appointment_date, a.start_time, a.status, a.reason,
              p.full_name AS patient_name, p.id AS patient_id, u.full_name AS dentist_name
       FROM appointments a JOIN patients p ON p.id = a.patient_id JOIN users u ON u.id = a.dentist_id
       WHERE a.appointment_date >= $1 AND a.status IN ('scheduled','confirmed') AND a.appointment_date <= ($1::date + interval '7 days')
         AND ($2::uuid IS NULL OR a.clinic_id = $2)
       ORDER BY a.appointment_date, a.start_time LIMIT 8`,
      [today, clinicId]
    ),
    query(
      `SELECT status, count(*)::int AS count FROM appointments
       WHERE appointment_date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR clinic_id = $3) GROUP BY status ORDER BY count DESC`,
      [start, end, clinicId]
    ),
    query(
      `WITH months AS (
         SELECT generate_series(date_trunc('month', $1::date) - interval '5 months', date_trunc('month', $1::date), '1 month')::date AS m
       )
       SELECT to_char(m, 'Mon YYYY') AS label, m,
              COALESCE((SELECT sum(amount) FROM payments WHERE status='completed' AND payment_date >= m AND payment_date < m + interval '1 month' AND ($2::uuid IS NULL OR clinic_id = $2)),0) AS collected,
              COALESCE((SELECT sum(amount) FROM refunds WHERE refunded_at >= m AND refunded_at < m + interval '1 month'),0) AS refunded
       FROM months ORDER BY m`,
      [end, clinicId]
    ),
    query(
      `SELECT count(*)::int AS c FROM consultations c JOIN patients p ON p.id = c.patient_id WHERE c.follow_up_date BETWEEN $1 AND $2 AND c.status <> 'draft' AND ($3::uuid IS NULL OR p.clinic_id = $3)`,
      [today, today, clinicId]
    ),
    query(`SELECT count(*)::int AS c FROM inventory_items WHERE is_active AND quantity <= min_stock AND ($1::uuid IS NULL OR clinic_id = $1)`, [clinicId]),
    query(`SELECT count(*)::int AS c FROM inventory_items WHERE is_active AND expiry_date IS NOT NULL AND expiry_date <= (CURRENT_DATE + interval '60 days') AND ($1::uuid IS NULL OR clinic_id = $1)`, [clinicId]),
    query(
      `SELECT COALESCE(tc.category, 'General Dentistry') AS name,
              count(ii.id)::int AS value,
              COALESCE(sum(ii.line_total), 0)::numeric AS revenue
       FROM invoice_items ii
       JOIN invoices i ON i.id = ii.invoice_id
       LEFT JOIN treatment_catalog tc ON tc.id = ii.treatment_id
       WHERE i.status NOT IN ('void','draft') AND ($1::uuid IS NULL OR i.clinic_id = $1)
       GROUP BY COALESCE(tc.category, 'General Dentistry')
       ORDER BY value DESC LIMIT 6`,
      [clinicId]
    ),
    query(
      `SELECT count(*) FILTER (WHERE (SELECT count(*) FROM consultations c WHERE c.patient_id = p.id) <= 1)::int AS new_patients,
              count(*) FILTER (WHERE (SELECT count(*) FROM consultations c WHERE c.patient_id = p.id) > 1)::int AS returning_patients
       FROM patients p WHERE p.is_active AND ($1::uuid IS NULL OR p.clinic_id = $1)`,
      [clinicId]
    ),
    query(
      `WITH days AS (
         SELECT generate_series(
           GREATEST($1::date, CURRENT_DATE - interval '14 days'),
           LEAST($2::date, CURRENT_DATE + interval '7 days'),
           '1 day'
         )::date AS d
       )
       SELECT to_char(d, 'DD Mon') AS label, d,
              COALESCE((SELECT sum(amount) FROM payments WHERE status='completed' AND payment_date::date = d), 0) AS revenue,
              COALESCE((SELECT count(*) FROM appointments WHERE appointment_date = d AND status <> 'cancelled'), 0)::int AS appointments,
              COALESCE((SELECT count(*) FROM consultations WHERE visit_at::date = d), 0)::int AS visits
       FROM days ORDER BY d`,
      [start, end]
    ),
    canSeeFinancials
      ? query(
          `SELECT method, COALESCE(sum(amount), 0) AS total, count(*)::int AS count
           FROM payments
           WHERE status = 'completed' AND payment_date::date = $1 AND ($2::uuid IS NULL OR clinic_id = $2)
           GROUP BY method ORDER BY total DESC`,
          [today, clinicId]
        )
      : Promise.resolve({ rows: [] }),
    canSeeFinancials
      ? query(
          `SELECT p.id AS patient_id, p.patient_no, p.full_name AS patient_name, p.mobile,
                  sum(i.outstanding_balance) AS pending_amount,
                  min(i.id::text)::uuid AS latest_invoice_id,
                  count(i.id)::int AS invoice_count
           FROM invoices i
           JOIN patients p ON p.id = i.patient_id
           WHERE i.status IN ('issued','partially_paid') AND i.outstanding_balance > 0
             AND ($1::uuid IS NULL OR i.clinic_id = $1)
           GROUP BY p.id, p.patient_no, p.full_name, p.mobile
           ORDER BY pending_amount DESC LIMIT 12`,
          [clinicId]
        )
      : Promise.resolve({ rows: [] }),
    query(
      `SELECT f.id, f.patient_id, p.patient_no, p.full_name AS patient_name, p.mobile,
              f.next_visit_date, f.reason, f.status, u.full_name AS dentist_name
       FROM follow_ups f
       JOIN patients p ON p.id = f.patient_id
       LEFT JOIN users u ON u.id = f.dentist_id
       WHERE f.status IN ('pending', 'missed', 'rescheduled')
         AND f.next_visit_date <= CURRENT_DATE
         AND ($1::uuid IS NULL OR f.clinic_id = $1)
       ORDER BY f.next_visit_date ASC LIMIT 12`,
      [clinicId]
    ).catch(() => ({ rows: [] }))
  ]);

  const collected = clampNonNegative(toPaise(collections.rows[0].paid) - toPaise(collections.rows[0].refunded));

  res.json({
    data: {
      range: { start, end },
      stats: {
        appointments: appointments.rows[0].total,
        completedConsultations: appointments.rows[0].completed,
        cancelledAppointments: appointments.rows[0].cancelled,
        noShows: appointments.rows[0].no_show,
        waiting: queued.rows[0].c,
        newPatients: newPatients.rows[0].c,
        totalPatients: totalPatients.rows[0].c,
        collected: canSeeFinancials ? fromPaise(collected) : null,
        refunded: canSeeFinancials ? fromPaise(toPaise(collections.rows[0].refunded)) : null,
        invoiced: canSeeFinancials ? invoiced.rows[0].c : null,
        outstanding: canSeeFinancials ? outstanding.rows[0].c : null,
        followUps: followUps.rows[0].c,
        lowStock: lowStock.rows[0].c,
        expiringItems: expiring.rows[0].c
      },
      recentVisits: recentVisits.rows.map((r) => ({
        id: r.id,
        consultationNo: r.consultation_no,
        visitAt: r.visit_at,
        diagnosis: r.diagnosis,
        status: r.status,
        patientName: r.patient_name,
        patientId: r.patient_id,
        dentistName: r.dentist_name
      })),
      recentPayments: (canSeeFinancials ? recentPayments.rows : []).map((r) => ({
        id: r.id,
        paymentNo: r.payment_no,
        amount: r.amount,
        method: r.method,
        paymentDate: r.payment_date,
        status: r.status,
        patientName: r.patient_name,
        patientId: r.patient_id,
        invoiceNo: r.invoice_no
      })),
      upcomingAppointments: upcoming.rows.map((r) => ({
        id: r.id,
        appointmentNo: r.appointment_no,
        appointmentDate: r.appointment_date,
        startTime: r.start_time,
        status: r.status,
        reason: r.reason,
        patientName: r.patient_name,
        patientId: r.patient_id,
        dentistName: r.dentist_name
      })),
      statusDistribution: statusDistribution.rows,
      monthlyCollection: (canSeeFinancials ? monthlyCollection.rows : []).map((r) => ({
        label: r.label,
        collected: r.collected,
        refunded: r.refunded
      })),
      procedureDistribution: procedureBreakdown.rows.map((r) => ({
        name: r.name,
        value: Number(r.value || 0),
        revenue: Number(r.revenue || 0)
      })),
      patientRetention: patientRetention.rows[0] || { new_patients: 0, returning_patients: 0 },
      dailyTrends: dailyCollections.rows.map((r) => ({
        label: r.label,
        date: r.d,
        revenue: Number(r.revenue || 0),
        appointments: Number(r.appointments || 0),
        visits: Number(r.visits || 0)
      })),
      todayCollectionsByMode: (canSeeFinancials ? todayCollectionsByMode.rows : []).map((r) => ({
        method: r.method,
        total: Number(r.total || 0),
        count: r.count || 0
      })),
      pendingPaymentPatients: (canSeeFinancials ? pendingPaymentPatients.rows : []).map((r) => ({
        patientId: r.patient_id,
        patientNo: r.patient_no,
        patientName: r.patient_name,
        mobile: r.mobile,
        pendingAmount: Number(r.pending_amount || 0),
        latestInvoiceId: r.latest_invoice_id,
        invoiceCount: r.invoice_count || 1
      })),
      dueFollowUps: dueFollowUpsList.rows.map((r) => ({
        id: r.id,
        patientId: r.patient_id,
        patientNo: r.patient_no,
        patientName: r.patient_name,
        mobile: r.mobile,
        nextVisitDate: r.next_visit_date,
        reason: r.reason,
        status: r.status,
        dentistName: r.dentist_name
      }))
    }
  });
}));

export default router;
