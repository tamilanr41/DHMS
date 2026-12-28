import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BACKEND_ROOT } from '../config/env.js';
import { query, closePool } from './db.js';
import { hashPassword } from '../utils/password.js';
import { runMigrations } from './migrate.js';

const WORKSPACE_ROOT = path.resolve(BACKEND_ROOT, '..');

async function importModule(relPath) {
  const full = path.join(WORKSPACE_ROOT, relPath);
  return import(pathToFileURL(full).href);
}

export async function seedDatabase() {
  await runMigrations();

  const [
    clinicMock,
    permsMock,
    saClinics,
    saSubs,
    saTx,
    saMembers,
    saTickets,
  ] = await Promise.all([
    importModule('Dental Dashbaord/src/data/mockData.js'),
    importModule('Dental Dashbaord/src/permissions/permissionsConfig.js'),
    importModule('super admin/src/data/mockClinics.js'),
    importModule('super admin/src/data/mockSubscriptions.js'),
    importModule('super admin/src/data/mockTransactions.js'),
    importModule('super admin/src/data/mockMembers.js'),
    importModule('super admin/src/data/mockTickets.js'),
  ]);

  // 1. Primary clinic (SmileCraft)
  for (const c of clinicMock.INITIAL_CLINICS || []) {
    await query(
      `INSERT INTO clinics (id, name, tagline, phone, email, address, gst, status, branches, meta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'Active',$8,$9)
       ON CONFLICT (id) DO NOTHING`,
      [c.id, c.name, c.tagline || '', c.phone || '', c.email || '', c.address || '', c.gst || '', JSON.stringify(c.branches || []), JSON.stringify(c)]
    );
  }

  // 2. Super Admin clinics
  for (const c of saClinics.initialClinics || []) {
    await query(
      `INSERT INTO clinics (id, name, owner_name, phone, email, address, city, state, status, plan_id, meta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id) DO NOTHING`,
      [
        c.id,
        c.name || c.clinicName || 'Clinic',
        c.ownerName || '',
        c.phone || '',
        c.email || '',
        c.address || '',
        c.city || '',
        c.state || '',
        c.status || 'Active',
        c.planId || null,
        JSON.stringify(c),
      ]
    );
  }

  // 3. Default role permissions for CLN-001
  const roleDefaults = permsMock.DEFAULT_ROLE_PERMISSIONS || {};
  for (const [role, perms] of Object.entries(roleDefaults)) {
    await query(
      `INSERT INTO role_permissions (clinic_id, role, permissions)
       VALUES ('CLN-001', $1, $2)
       ON CONFLICT (clinic_id, role) DO NOTHING`,
      [role, JSON.stringify(perms)]
    );
  }

  // 4. Clinic Staff users (bcrypt-hashed passwords!)
  for (const u of clinicMock.INITIAL_STAFF || []) {
    const hash = await hashPassword(u.password || 'Password@123');
    await query(
      `INSERT INTO users (
         id, staff_id, clinic_id, first_name, last_name, name, role, is_clinic_admin,
         email, password_hash, phone, qualification, doctor_type, specialty,
         assigned_branch, branch_location, authorized_branches, gender, joined_date,
         status, avatar_color, custom_permissions, notification_prefs
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       ON CONFLICT (email) DO NOTHING`,
      [
        u.id,
        u.staffId || null,
        u.clinicId || 'CLN-001',
        u.firstName || '',
        u.lastName || '',
        u.name,
        u.role || 'doctor',
        Boolean(u.isClinicAdmin),
        u.email.toLowerCase(),
        hash,
        u.phone || '',
        u.qualification || '',
        u.doctorType || '',
        u.specialty || '',
        u.assignedBranch || '',
        u.branchLocation || '',
        JSON.stringify(u.authorizedBranches || []),
        u.gender || '',
        u.joinedDate || null,
        u.status || 'Active',
        u.avatarColor || '#142B4A',
        u.customPermissions ? JSON.stringify(u.customPermissions) : null,
        JSON.stringify(u.notificationPrefs || {}),
      ]
    );
  }

  // 5. Registration requests
  for (const r of clinicMock.INITIAL_REGISTRATION_REQUESTS || []) {
    await query(
      `INSERT INTO registration_requests (id, clinic_id, status, data)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.clinicId || 'CLN-001', r.status || 'Pending', JSON.stringify(r)]
    );
  }

  // 6. Patients
  for (const p of clinicMock.INITIAL_PATIENTS || []) {
    const name = p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Unnamed Patient';
    await query(
      `INSERT INTO patients (id, clinic_id, name, phone, email, gender, age, blood_group, status, data)
       VALUES ($1, 'CLN-001', $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO NOTHING`,
      [p.id, name, p.phone || '', p.email || '', p.gender || '', Number(p.age) || null, p.bloodGroup || '', p.status || 'Active', JSON.stringify({ ...p, name })]
    );
  }

  // 7. Appointments
  for (const a of clinicMock.INITIAL_APPOINTMENTS || []) {
    await query(
      `INSERT INTO appointments (id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, status, type, data)
       VALUES ($1, 'CLN-001', $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO NOTHING`,
      [a.id, a.patientId || null, a.patientName || '', a.doctorId || null, a.doctorName || '', a.date || '', a.time || '', a.status || 'Scheduled', a.type || a.treatment || '', JSON.stringify(a)]
    );
  }

  // 8. Dental records (handles both object keyed by patientId and array)
  const rawDental = clinicMock.INITIAL_DENTAL_RECORDS;
  if (Array.isArray(rawDental)) {
    for (const d of rawDental) {
      await query(
        `INSERT INTO dental_records (id, clinic_id, patient_id, data)
         VALUES ($1, 'CLN-001', $2, $3)
         ON CONFLICT (id) DO NOTHING`,
        [d.id, d.patientId || 'UNKNOWN', JSON.stringify(d)]
      );
    }
  } else if (rawDental && typeof rawDental === 'object') {
    for (const [patientId, record] of Object.entries(rawDental)) {
      const id = record?.id || `DREC-${patientId}`;
      await query(
        `INSERT INTO dental_records (id, clinic_id, patient_id, data)
         VALUES ($1, 'CLN-001', $2, $3)
         ON CONFLICT (id) DO NOTHING`,
        [id, patientId, JSON.stringify({ id, patientId, ...record })]
      );
    }
  }

  // 9. Prescriptions
  for (const rx of clinicMock.INITIAL_PRESCRIPTIONS || []) {
    await query(
      `INSERT INTO prescriptions (id, clinic_id, patient_id, doctor_id, date, data)
       VALUES ($1, 'CLN-001', $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING`,
      [rx.id, rx.patientId || null, rx.doctorId || null, rx.date || '', JSON.stringify(rx)]
    );
  }

  // 10. Invoices
  for (const inv of clinicMock.INITIAL_INVOICES || []) {
    const total = Number(inv.total ?? inv.grandTotal ?? 0);
    const paid = Number(inv.paid ?? inv.amountPaid ?? 0);
    const balance = Number(inv.balance ?? Math.max(0, total - paid));
    await query(
      `INSERT INTO invoices (id, clinic_id, patient_id, total, paid, balance, status, date, data)
       VALUES ($1, 'CLN-001', $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO NOTHING`,
      [inv.id, inv.patientId || null, total, paid, balance, inv.status || 'Pending', inv.date || '', JSON.stringify({ ...inv, total, paid, balance })]
    );
  }

  // 11. Inventory
  for (const item of clinicMock.INITIAL_INVENTORY || []) {
    await query(
      `INSERT INTO inventory_items (id, clinic_id, name, category, quantity, min_stock, expiry_date, data)
       VALUES ($1, 'CLN-001', $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO NOTHING`,
      [item.id, item.name || 'Item', item.category || '', Number(item.quantity ?? item.stock ?? 0), Number(item.minStock ?? item.reorderLevel ?? 0), item.expiryDate || null, JSON.stringify(item)]
    );
  }

  // 12. Super Admin members (bcrypt-hashed password 'admin123')
  const adminHash = await hashPassword('admin123');
  for (const m of saMembers.initialMembers || []) {
    await query(
      `INSERT INTO admin_members (id, name, email, password_hash, role, department, phone, status, permissions, last_active, meta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (email) DO NOTHING`,
      [m.id, m.name, m.email.toLowerCase(), adminHash, m.role || 'Admin', m.department || 'Operations', m.phone || '', m.status || 'Active', JSON.stringify(m.permissions || {}), m.lastActive || '', JSON.stringify(m)]
    );
  }

  // 13. SaaS clinic requests
  for (const r of saClinics.initialClinicRequests || []) {
    await query(
      `INSERT INTO saas_clinic_requests (id, clinic_name, status, data)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.clinicName || r.name || 'Clinic', r.status || 'Pending Review', JSON.stringify(r)]
    );
  }

  // 14. SaaS plans
  for (const p of saSubs.initialPlans || []) {
    await query(
      `INSERT INTO saas_plans (id, name, price, billing_cycle, status, data)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO NOTHING`,
      [p.id, p.name || 'Plan', Number(p.price || 0), p.billingCycle || 'Monthly', p.status || 'Active', JSON.stringify(p)]
    );
  }

  // 15. SaaS subscriptions
  for (const s of saSubs.initialSubscriptions || []) {
    await query(
      `INSERT INTO saas_subscriptions (id, clinic_id, plan_id, status, start_date, end_date, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO NOTHING`,
      [s.id, s.clinicId || null, s.planId || null, s.status || 'Active', s.startDate || '', s.endDate || s.expiryDate || '', JSON.stringify(s)]
    );
  }

  // 16. SaaS transactions
  for (const t of saTx.initialTransactions || []) {
    await query(
      `INSERT INTO saas_transactions (id, clinic_id, amount, status, date, data)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO NOTHING`,
      [t.id, t.clinicId || null, Number(t.amount || 0), t.status || 'Paid', t.date || '', JSON.stringify(t)]
    );
  }

  // 17. Support tickets
  for (const tk of saTickets.initialTickets || []) {
    await query(
      `INSERT INTO support_tickets (id, clinic_id, clinic_name, subject, priority, status, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO NOTHING`,
      [tk.id, tk.clinicId || null, tk.clinicName || '', tk.subject || 'Ticket', tk.priority || 'Medium', tk.status || 'Open', JSON.stringify(tk)]
    );
  }

  // 18. Platform settings
  await query(
    `INSERT INTO platform_settings (key, value)
     VALUES ('global', $1)
     ON CONFLICT (key) DO NOTHING`,
    [JSON.stringify({
      platformName: 'DentFlow SaaS',
      supportEmail: 'support@dentflow.in',
      defaultTrialDays: 30,
      autoExpireTrials: true,
      gracePeriodDays: 3,
      suspendAfterGrace: false,
      gstPercentage: 18,
      demoModeNotice: false,
    })]
  );

  // 19. Notifications
  for (const n of clinicMock.INITIAL_NOTIFICATIONS || []) {
    await query(
      `INSERT INTO clinic_notifications (id, clinic_id, title, message, type, read, data)
       VALUES ($1, 'CLN-001', $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO NOTHING`,
      [n.id, n.title || '', n.message || n.body || '', n.type || 'info', Boolean(n.read), JSON.stringify(n)]
    );
  }

  console.log('[seed] DentFlow SaaS database seeded successfully.');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  seedDatabase()
    .then(() => closePool())
    .catch((err) => {
      console.error('[seed] failed:', err.message);
      closePool().finally(() => process.exit(1));
    });
}
