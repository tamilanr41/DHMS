import express from 'express';
import { query } from '../database/db.js';
import { requireClinicAuth } from '../middleware/auth.js';
import { notFoundErr } from '../utils/errors.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

router.use(requireClinicAuth);

async function buildClinicSnapshot(clinicId) {
  const [
    clinicRes,
    staffRes,
    patientsRes,
    apptsRes,
    dentalRes,
    rxRes,
    invRes,
    stockRes,
    waRes,
    ticketsRes,
    auditRes,
  ] = await Promise.all([
    query('SELECT * FROM clinics WHERE id = $1', [clinicId]),
    query(
      'SELECT id, staff_id, name, role, is_clinic_admin, email, phone, qualification, specialty, assigned_branch, status FROM users WHERE clinic_id = $1',
      [clinicId]
    ),
    query('SELECT * FROM patients WHERE clinic_id = $1 ORDER BY created_at ASC', [clinicId]),
    query('SELECT * FROM appointments WHERE clinic_id = $1 ORDER BY date ASC, time ASC', [clinicId]),
    query('SELECT * FROM dental_records WHERE clinic_id = $1 ORDER BY updated_at ASC', [clinicId]),
    query('SELECT * FROM prescriptions WHERE clinic_id = $1 ORDER BY created_at ASC', [clinicId]),
    query('SELECT * FROM invoices WHERE clinic_id = $1 ORDER BY created_at ASC', [clinicId]),
    query('SELECT * FROM inventory_items WHERE clinic_id = $1 ORDER BY created_at ASC', [clinicId]),
    query('SELECT * FROM whatsapp_logs WHERE clinic_id = $1 ORDER BY created_at ASC', [clinicId]),
    query('SELECT * FROM support_tickets WHERE clinic_id = $1 ORDER BY created_at ASC', [clinicId]),
    query("SELECT * FROM audit_logs WHERE scope = 'clinic' AND clinic_id = $1 ORDER BY created_at DESC LIMIT 500", [clinicId]),
  ]);

  const snapshot = {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    clinicId,
    clinic: clinicRes.rows[0] || null,
    staff: staffRes.rows,
    patients: patientsRes.rows,
    appointments: apptsRes.rows,
    dentalRecords: dentalRes.rows,
    prescriptions: rxRes.rows,
    invoices: invRes.rows,
    inventory: stockRes.rows,
    whatsappLogs: waRes.rows,
    supportTickets: ticketsRes.rows,
    auditLogs: auditRes.rows,
  };

  const recordCounts = {
    patients: patientsRes.rows.length,
    appointments: apptsRes.rows.length,
    dentalRecords: dentalRes.rows.length,
    prescriptions: rxRes.rows.length,
    invoices: invRes.rows.length,
    inventory: stockRes.rows.length,
    whatsappLogs: waRes.rows.length,
    supportTickets: ticketsRes.rows.length,
  };

  return { snapshot, recordCounts };
}

// List backup history (without heavy JSON payloads)
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, clinic_id, label, backup_type, record_counts, size_bytes, created_by, created_at
       FROM clinic_backups WHERE clinic_id = $1 ORDER BY created_at DESC LIMIT 60`,
      [req.clinicId]
    );
    res.json({ ok: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// Create a full PostgreSQL snapshot backup right now
router.post('/create', async (req, res, next) => {
  try {
    const label = String(req.body?.label || `Daily Backup ${new Date().toISOString().slice(0, 10)}`).slice(0, 120);
    const backupType = req.body?.backupType === 'daily' ? 'daily' : 'manual';

    const { snapshot, recordCounts } = await buildClinicSnapshot(req.clinicId);
    const jsonStr = JSON.stringify(snapshot);
    const sizeBytes = Buffer.byteLength(jsonStr, 'utf8');

    const { rows } = await query(
      `INSERT INTO clinic_backups (clinic_id, label, backup_type, record_counts, size_bytes, snapshot, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, clinic_id, label, backup_type, record_counts, size_bytes, created_by, created_at`,
      [req.clinicId, label, backupType, recordCounts, sizeBytes, snapshot, req.user.name]
    );

    await logAudit({
      scope: 'clinic',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'Backup',
      action: `Created ${backupType} backup: ${label}`,
      details: { sizeBytes, recordCounts },
    });

    res.status(201).json({ ok: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Download a saved backup snapshot as a .json file
router.get('/:id/download', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, label, snapshot, created_at FROM clinic_backups WHERE id = $1 AND clinic_id = $2`,
      [req.params.id, req.clinicId]
    );
    const backup = rows[0];
    if (!backup) throw notFoundErr('Backup not found');

    const safeDate = new Date(backup.created_at).toISOString().slice(0, 10);
    const filename = `zhanx-backup-${safeDate}-${backup.id}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(backup.snapshot, null, 2));
  } catch (err) {
    next(err);
  }
});

export default router;
