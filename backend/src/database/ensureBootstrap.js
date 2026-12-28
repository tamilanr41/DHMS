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
    // 1. Primary clinic
    await query(
      `INSERT INTO clinics (id, name, tagline, phone, email, address, status, branches, meta)
       VALUES ('CLN-001', 'ZhanX DentalCare', 'Multi-Specialty Dental Studio', '+91 98401 22440', 'care@smilecraftdental.in', 'Chennai, TN', 'Active', $1, '{}'::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify([{ id: 'BR-01', name: 'Main Branch', location: 'Primary', phone: '+91 98401 22440' }])]
    );

    // 2. Default role permissions
    await query(
      `INSERT INTO role_permissions (clinic_id, role, permissions)
       VALUES ('CLN-001', 'doctor', $1), ('CLN-001', 'receptionist', $2)
       ON CONFLICT (clinic_id, role) DO NOTHING`,
      [JSON.stringify(DEFAULT_DOCTOR_PERMS), JSON.stringify(DEFAULT_RECEPTIONIST_PERMS)]
    );

    // 3. Clinic Admin account (only if missing)
    const clinicAdminCheck = await query(
      `SELECT id FROM users WHERE LOWER(email) = 'aarav.sharma@smilecraft.in'`
    );
    if (clinicAdminCheck.rows.length === 0) {
      const hash = await hashPassword('Password@123');
      await query(
        `INSERT INTO users (
           id, staff_id, clinic_id, first_name, last_name, name, role, is_clinic_admin,
           email, password_hash, phone, status, avatar_color, custom_permissions, notification_prefs
         )
         VALUES ('USR-101','DOC-2401','CLN-001','Aarav','Sharma','Dr. Aarav Sharma','doctor',TRUE,
                 'aarav.sharma@smilecraft.in',$1,'+91 98450 11223','Active','#2563eb',$2,'{}'::jsonb)
         ON CONFLICT (email) DO NOTHING`,
        [hash, JSON.stringify(FULL_ADMIN_PERMS)]
      );
      console.log('[bootstrap] Created default Clinic Admin: aarav.sharma@smilecraft.in');
    }

    // 4. Super Admin account (only if missing)
    const superAdminCheck = await query(
      `SELECT id FROM admin_members WHERE LOWER(email) = 'superadmin@dentflow.in'`
    );
    if (superAdminCheck.rows.length === 0) {
      const hash = await hashPassword('admin123');
      await query(
        `INSERT INTO admin_members (id, name, email, password_hash, role, department, phone, status, permissions)
         VALUES ('MEM-001','Dr. Arvind Krishnan','superadmin@dentflow.in',$1,'Super Admin','Executive','+91 98400 00001','Active','{}'::jsonb)
         ON CONFLICT (email) DO NOTHING`,
        [hash]
      );
      console.log('[bootstrap] Created default Super Admin: superadmin@dentflow.in');
    }
  } catch (err) {
    console.error('[bootstrap] warning:', err.message);
  }
}
