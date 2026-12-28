import { query, closePool } from './db.js';

/**
 * Removes ALL demo/mock operational data from PostgreSQL while preserving:
 * - Primary clinic (CLN-001)
 * - Primary Clinic Admin account (aarav.sharma@smilecraft.in / Password@123)
 * - Default role_permissions
 * - Primary Super Admin account (superadmin@dentflow.in / admin123)
 * - SaaS plans catalog (saas_plans) & platform_settings
 */
async function resetToCleanLiveState() {
  console.log('[reset:clean] Clearing demo operational data...');

  await query(`
    TRUNCATE TABLE
      whatsapp_logs,
      clinic_notifications,
      audit_logs,
      dental_records,
      prescriptions,
      invoices,
      appointments,
      patients,
      inventory_items,
      registration_requests,
      saas_clinic_requests,
      saas_subscriptions,
      saas_transactions,
      support_tickets,
      import_export_logs,
      refresh_sessions
    RESTART IDENTITY CASCADE
  `);

  // Keep only primary clinic CLN-001
  await query(`DELETE FROM clinics WHERE id <> 'CLN-001'`);

  // Keep only primary Clinic Admin login
  await query(`DELETE FROM users WHERE LOWER(email) <> 'aarav.sharma@smilecraft.in'`);

  // Keep only primary Super Admin login
  await query(`DELETE FROM admin_members WHERE LOWER(email) <> 'superadmin@dentflow.in'`);

  const counts = await query(`
    SELECT
      (SELECT COUNT(*)::int FROM clinics) AS clinics,
      (SELECT COUNT(*)::int FROM users) AS users,
      (SELECT COUNT(*)::int FROM admin_members) AS admin_members,
      (SELECT COUNT(*)::int FROM patients) AS patients,
      (SELECT COUNT(*)::int FROM appointments) AS appointments,
      (SELECT COUNT(*)::int FROM prescriptions) AS prescriptions,
      (SELECT COUNT(*)::int FROM invoices) AS invoices,
      (SELECT COUNT(*)::int FROM inventory_items) AS inventory_items,
      (SELECT COUNT(*)::int FROM whatsapp_logs) AS whatsapp_logs,
      (SELECT COUNT(*)::int FROM support_tickets) AS support_tickets,
      (SELECT COUNT(*)::int FROM saas_clinic_requests) AS saas_clinic_requests,
      (SELECT COUNT(*)::int FROM saas_transactions) AS saas_transactions
  `);

  console.log('[reset:clean] Done! Remaining row counts:', JSON.stringify(counts.rows[0]));
}

resetToCleanLiveState()
  .then(() => closePool())
  .catch((err) => {
    console.error('[reset:clean] failed:', err.message);
    closePool().finally(() => process.exit(1));
  });
