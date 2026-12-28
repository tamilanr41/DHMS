import { query } from '../database/db.js';

export async function logAudit({
  scope = 'clinic',
  clinicId = null,
  actorId = null,
  actorName = 'System',
  module = 'General',
  action = '',
  details = {},
}) {
  try {
    await query(
      `INSERT INTO audit_logs (scope, clinic_id, actor_id, actor_name, module, action, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [scope, clinicId, actorId, actorName, module, action, details]
    );
  } catch (err) {
    console.error('[audit] failed to write log:', err.message);
  }
}
