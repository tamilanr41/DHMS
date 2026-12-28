import express from 'express';
import { query, withTransaction } from '../database/db.js';
import { requireAdminAuth, requireAdminPermission } from '../middleware/auth.js';
import { hashPassword, generateId } from '../utils/password.js';
import { notFoundErr } from '../utils/errors.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

router.use(requireAdminAuth);

function mapMember(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    department: row.department,
    phone: row.phone,
    status: row.status,
    permissions: row.permissions || {},
    lastActive: row.last_active || '',
    ...(row.meta || {}),
  };
}

// Bootstrap entire Super Admin dashboard from PostgreSQL
router.get('/bootstrap', async (req, res, next) => {
  try {
    const [reqRes, clinicsRes, plansRes, subsRes, txRes, memRes, tktRes, logRes, ieRes, setRes] =
      await Promise.all([
        query('SELECT * FROM saas_clinic_requests ORDER BY created_at DESC'),
        query('SELECT * FROM clinics ORDER BY created_at DESC'),
        query('SELECT * FROM saas_plans ORDER BY price ASC'),
        query('SELECT * FROM saas_subscriptions ORDER BY created_at DESC'),
        query('SELECT * FROM saas_transactions ORDER BY created_at DESC'),
        query('SELECT * FROM admin_members ORDER BY created_at ASC'),
        query('SELECT * FROM support_tickets ORDER BY updated_at DESC'),
        query("SELECT * FROM audit_logs WHERE scope='admin' ORDER BY created_at DESC LIMIT 100"),
        query('SELECT * FROM import_export_logs ORDER BY created_at DESC LIMIT 100'),
        query("SELECT value FROM platform_settings WHERE key='global'"),
      ]);

    res.json({
      ok: true,
      data: {
        requests: reqRes.rows.map((r) => ({ id: r.id, clinicName: r.clinic_name, status: r.status, ...(r.data || {}) })),
        clinics: clinicsRes.rows.map((r) => ({
          id: r.id,
          name: r.name,
          clinicName: r.name,
          ownerName: r.owner_name,
          phone: r.phone,
          email: r.email,
          address: r.address,
          city: r.city,
          state: r.state,
          gst: r.gst,
          status: r.status,
          planId: r.plan_id,
          branches: r.branches || [],
          ...(r.meta || {}),
        })),
        plans: plansRes.rows.map((r) => ({ id: r.id, name: r.name, price: r.price, billingCycle: r.billing_cycle, status: r.status, ...(r.data || {}) })),
        subscriptions: subsRes.rows.map((r) => ({ id: r.id, clinicId: r.clinic_id, planId: r.plan_id, status: r.status, startDate: r.start_date, endDate: r.end_date, ...(r.data || {}) })),
        transactions: txRes.rows.map((r) => ({ id: r.id, clinicId: r.clinic_id, amount: r.amount, status: r.status, date: r.date, ...(r.data || {}) })),
        members: memRes.rows.map(mapMember),
        tickets: tktRes.rows.map((r) => ({ id: r.id, clinicId: r.clinic_id, clinicName: r.clinic_name, subject: r.subject, priority: r.priority, status: r.status, ...(r.data || {}) })),
        activityLogs: logRes.rows.map((r) => ({
          id: `ACT-${r.id}`,
          date: r.created_at,
          actor: r.actor_name,
          module: r.module,
          action: r.action,
        })),
        importExportLogs: ieRes.rows.map((r) => ({ id: r.id, type: r.type, format: r.format, reportType: r.report_type, ...(r.data || {}) })),
        platformSettings: setRes.rows[0]?.value || {},
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---- CLINICS & REQUESTS ----
router.post('/requests/:id/approve', requireAdminPermission('clinics.approve'), async (req, res, next) => {
  try {
    const result = await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM saas_clinic_requests WHERE id = $1', [req.params.id]);
      const reqRow = rows[0];
      if (!reqRow) throw notFoundErr('Clinic request not found');
      const d = reqRow.data || {};
      const clinicId = generateId('CLN');
      await client.query(
        `INSERT INTO clinics (id, name, owner_name, phone, email, address, city, state, gst, status, meta)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Active',$10)`,
        [clinicId, reqRow.clinic_name, d.ownerName || '', d.phone || '', d.email || '', d.address || '', d.city || '', d.state || '', d.gst || '', { ...d, id: clinicId, status: 'Active' }]
      );
      await client.query("UPDATE saas_clinic_requests SET status='Approved', updated_at=NOW() WHERE id=$1", [reqRow.id]);
      return { requestId: reqRow.id, clinicId };
    });
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Clinics', action: `Approved clinic request ${req.params.id}` });
    res.json({ ok: true, data: result });
  } catch (err) { next(err); }
});

router.put('/requests/:id/status', requireAdminPermission('clinics.view'), async (req, res, next) => {
  try {
    const { status, data } = req.body || {};
    const existing = await query('SELECT * FROM saas_clinic_requests WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Request not found');
    const merged = { ...(existing.rows[0].data || {}), ...(data || {}), status: status || existing.rows[0].status };
    await query('UPDATE saas_clinic_requests SET status=$1, data=$2, updated_at=NOW() WHERE id=$3', [merged.status, merged, req.params.id]);
    res.json({ ok: true, data: merged });
  } catch (err) { next(err); }
});

router.put('/clinics/:id', requireAdminPermission('clinics.view'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM clinics WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Clinic not found');
    const body = req.body || {};
    const meta = { ...(existing.rows[0].meta || {}), ...body };
    await query(
      `UPDATE clinics SET name=$1, status=$2, phone=$3, email=$4, city=$5, state=$6, meta=$7, updated_at=NOW() WHERE id=$8`,
      [body.name ?? body.clinicName ?? existing.rows[0].name, body.status ?? existing.rows[0].status, body.phone ?? existing.rows[0].phone, body.email ?? existing.rows[0].email, body.city ?? existing.rows[0].city, body.state ?? existing.rows[0].state, meta, req.params.id]
    );
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Clinics', action: `Updated clinic ${req.params.id}` });
    res.json({ ok: true, data: meta });
  } catch (err) { next(err); }
});

// ---- PLANS ----
router.post('/plans', requireAdminPermission('subscriptions.createPlan'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const id = body.id || generateId('PLN');
    await query(
      `INSERT INTO saas_plans (id, name, price, billing_cycle, status, data) VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, body.name || 'New Plan', Number(body.price || 0), body.billingCycle || 'Monthly', body.status || 'Active', { ...body, id }]
    );
    await logAudit({ scope: 'admin', actorId: req.admin.id, actorName: req.admin.name, module: 'Subscriptions', action: `Created plan ${body.name}` });
    res.status(201).json({ ok: true, data: { ...body, id } });
  } catch (err) { next(err); }
});

router.put('/plans/:id', requireAdminPermission('subscriptions.editPlan'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM saas_plans WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Plan not found');
    const merged = { ...(existing.rows[0].data || {}), ...(req.body || {}), id: req.params.id };
    await query('UPDATE saas_plans SET name=$1, price=$2, billing_cycle=$3, status=$4, data=$5, updated_at=NOW() WHERE id=$6', [merged.name, Number(merged.price || 0), merged.billingCycle || 'Monthly', merged.status || 'Active', merged, req.params.id]);
    res.json({ ok: true, data: merged });
  } catch (err) { next(err); }
});

router.delete('/plans/:id', requireAdminPermission('subscriptions.editPlan'), async (req, res, next) => {
  try {
    await query('DELETE FROM saas_plans WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- SUPPORT TICKETS ----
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
  } catch (err) { next(err); }
});

router.delete('/tickets/:id', requireAdminPermission('support.view'), async (req, res, next) => {
  try {
    await query('DELETE FROM support_tickets WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- MEMBERS & PERMISSIONS ----
router.post('/members', requireAdminPermission('members.view'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const id = body.id || generateId('MEM');
    const passwordHash = await hashPassword(body.password || 'admin123');
    await query(
      `INSERT INTO admin_members (id, name, email, password_hash, role, department, phone, status, permissions, meta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [id, body.name || 'Team Member', body.email.toLowerCase(), passwordHash, body.role || 'Admin', body.department || 'Operations', body.phone || '', body.status || 'Active', body.permissions || {}, { ...body, id, password: undefined }]
    );
    res.status(201).json({ ok: true, data: { ...body, id, password: undefined } });
  } catch (err) { next(err); }
});

router.put('/members/:id', requireAdminPermission('members.view'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM admin_members WHERE id=$1', [req.params.id]);
    if (!existing.rows[0]) throw notFoundErr('Member not found');
    const body = req.body || {};
    await query(
      `UPDATE admin_members SET name=$1, role=$2, department=$3, phone=$4, status=$5, permissions=$6, updated_at=NOW() WHERE id=$7`,
      [body.name ?? existing.rows[0].name, body.role ?? existing.rows[0].role, body.department ?? existing.rows[0].department, body.phone ?? existing.rows[0].phone, body.status ?? existing.rows[0].status, body.permissions ?? existing.rows[0].permissions, req.params.id]
    );
    const updated = await query('SELECT * FROM admin_members WHERE id=$1', [req.params.id]);
    res.json({ ok: true, data: mapMember(updated.rows[0]) });
  } catch (err) { next(err); }
});

router.delete('/members/:id', requireAdminPermission('members.view'), async (req, res, next) => {
  try {
    await query('DELETE FROM admin_members WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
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
  } catch (err) { next(err); }
});

export default router;
