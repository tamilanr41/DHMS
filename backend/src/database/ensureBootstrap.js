import { query } from './db.js';
import { hashPassword } from '../utils/password.js';

const DEFAULT_DOCTOR_PERMS = {
  dashboard: { view: true },
  appointments: { view: true, add: true, edit: true, delete: false, cancel: false },
  patients: { view: true, add: false, edit: false, delete: false },
  prescriptions: { view: true, add: true, edit: true },
  billing: { view: true, add: false, edit: false, cancel: false, export: false },
  revenue: { view: true, export: false },
  doctors: { view: true, add: false, edit: false, delete: false },
  inventory: { view: false, add: false, edit: false, delete: false },
  reports: { view: true, export: false },
  roles: { view: false, manage: false },
  subscriptions: { view: false, manage: false },
  settings: { view: true, edit: true },
};

const DEFAULT_RECEPTIONIST_PERMS = {
  dashboard: { view: true },
  appointments: { view: true, add: true, edit: true, delete: false, cancel: true },
  patients: { view: true, add: true, edit: true, delete: false },
  prescriptions: { view: true, add: false, edit: false },
  billing: { view: true, add: true, edit: true, cancel: false, export: false },
  revenue: { view: true, export: false },
  doctors: { view: true, add: false, edit: false, delete: false },
  inventory: { view: true, add: true, edit: true, delete: false },
  reports: { view: false, export: false },
  roles: { view: false, manage: false },
  subscriptions: { view: false, manage: false },
  settings: { view: true, edit: true },
};

const FULL_ADMIN_PERMS = {
  dashboard: { view: true },
  appointments: { view: true, add: true, edit: true, delete: true, cancel: true },
  patients: { view: true, add: true, edit: true, delete: true },
  prescriptions: { view: true, add: true, edit: true },
  billing: { view: true, add: true, edit: true, cancel: true, export: true },
  revenue: { view: true, export: true },
  doctors: { view: true, add: true, edit: true, delete: true },
  inventory: { view: true, add: true, edit: true, delete: true },
  reports: { view: true, export: true },
  roles: { view: true, manage: true },
  subscriptions: { view: true, manage: true },
  settings: { view: true, edit: true },
};

/**
 * Ensures at least one Clinic, Clinic Admin, default role permissions,
 * and Super Admin account exist on fresh empty deployments (e.g. Render Free tier).
 * Does NOT insert any mock patients/appointments/invoices.
 */
export async function ensureBootstrapAccounts() {
  try {
    // 1. Ensure lab_orders table exists (PostgreSQL-backed Lab Module)
    await query(`
      CREATE TABLE IF NOT EXISTS lab_orders (
        id TEXT PRIMARY KEY,
        clinic_id TEXT NOT NULL,
        branch_id TEXT DEFAULT 'BR-01',
        branch_name TEXT DEFAULT 'Main Branch',
        patient_id TEXT DEFAULT '',
        patient_name TEXT DEFAULT '',
        doctor_id TEXT DEFAULT '',
        doctor_name TEXT DEFAULT '',
        lab_work TEXT NOT NULL,
        tooth TEXT DEFAULT '',
        lab_partner TEXT DEFAULT 'External Dental Lab',
        order_date TEXT DEFAULT '',
        expected_date TEXT DEFAULT '',
        cost NUMERIC DEFAULT 0,
        status TEXT DEFAULT 'Requested',
        notes TEXT DEFAULT '',
        data JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // 2. Keep clean fresh DB on restart (do not auto-seed demo clinic CLN-001 / Dr. Aarav Sharma)
    // Only ensure Super Admin (MEM-001) and default SaaS plans exist.

    // 4. Super Admin account (migrate legacy superadmin@dentflow.in -> znz@slution.com)
    const targetEmail = 'znz@slution.com';
    const targetCheck = await query(
      `SELECT id, name FROM admin_members WHERE LOWER(email) = $1`,
      [targetEmail]
    );
    if (targetCheck.rows.length === 0) {
      const hash = await hashPassword('Admin@znz.com');
      const legacyCheck = await query(
        `SELECT id FROM admin_members WHERE LOWER(email) = 'superadmin@dentflow.in' OR id = 'MEM-001' LIMIT 1`
      );
      if (legacyCheck.rows.length > 0) {
        await query(
          `UPDATE admin_members
           SET email = $1, password_hash = $2, name = 'ZNS Solution', role = 'Super Admin', status = 'Active', updated_at = NOW()
           WHERE id = $3`,
          [targetEmail, hash, legacyCheck.rows[0].id]
        );
        console.log('[bootstrap] Migrated Super Admin credentials to znz@slution.com');
      } else {
        await query(
          `INSERT INTO admin_members (id, name, email, password_hash, role, department, phone, status, permissions)
           VALUES ('MEM-001','ZNS Solution',$1,$2,'Super Admin','Platform Governance','+91 98400 00001','Active','{}'::jsonb)
           ON CONFLICT (email) DO NOTHING`,
          [targetEmail, hash]
        );
        console.log('[bootstrap] Created default Super Admin: znz@slution.com');
      }
    } else if (targetCheck.rows[0].name === 'Dr. Arvind Krishnan') {
      await query(
        `UPDATE admin_members SET name = 'ZNS Solution', updated_at = NOW() WHERE id = $1`,
        [targetCheck.rows[0].id]
      );
      console.log('[bootstrap] Updated Super Admin name to ZNS Solution');
    }

    // 5. Default SaaS subscription plans (idempotent — never overwrites customized plans)
    const today = new Date().toISOString().split('T')[0];
    const defaultPlans = [
      {
        id: 'PLAN-TRIAL',
        name: 'Free Trial',
        price: 0,
        billingCycle: 'Trial',
        durationMonths: 1,
        status: 'Active',
        description: '30-day complimentary access to explore all core clinic workflows.',
        features: ['Up to 3 Doctors', 'Appointments & Dental Chart', 'Basic Billing & Rx', 'WhatsApp Reminders'],
        maxDoctors: 3,
        maxBranches: 1,
      },
      {
        id: 'PLAN-MONTHLY',
        name: 'Monthly',
        price: 2999,
        billingCycle: 'Monthly',
        durationMonths: 1,
        status: 'Active',
        description: 'Flexible monthly subscription for single or growing dental clinics.',
        features: ['Up to 10 Doctors', 'Multi-Branch Ready', 'Stylus Rx Pad & AI Safety', 'Daily DB Backups', 'WhatsApp Automation'],
        maxDoctors: 10,
        maxBranches: 2,
      },
      {
        id: 'PLAN-HALF-YEARLY',
        name: 'Half-Yearly',
        price: 14999,
        billingCycle: 'Half-Yearly',
        durationMonths: 6,
        status: 'Active',
        description: '6-month savings plan for established multi-chair practices.',
        features: ['Up to 25 Doctors', 'Up to 5 Branches', 'Full Analytics & Exports', 'Priority Support', 'Daily DB Backups'],
        maxDoctors: 25,
        maxBranches: 5,
      },
      {
        id: 'PLAN-YEARLY',
        name: 'Yearly',
        price: 24999,
        billingCycle: 'Yearly',
        durationMonths: 12,
        status: 'Active',
        description: 'Best-value annual plan for multi-specialty dental groups.',
        features: ['Unlimited Doctors', 'Unlimited Branches', 'Full SaaS Analytics & Audit', 'Dedicated Support', 'Automated Backups'],
        maxDoctors: 100,
        maxBranches: 20,
      },
    ];
    for (const plan of defaultPlans) {
      await query(
        `INSERT INTO saas_plans (id, name, price, billing_cycle, status, data)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO NOTHING`,
        [
          plan.id,
          plan.name,
          plan.price,
          plan.billingCycle,
          plan.status,
          JSON.stringify({ ...plan, createdAt: today, updatedAt: today }),
        ]
      );
    }
  } catch (err) {
    console.error('[bootstrap] warning:', err.message);
  }
}
