import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { query } from '../database/db.js';
import { unauthorized, forbidden } from '../utils/errors.js';

export function signAccessToken(payload) {
  return jwt.sign(payload, config.auth.jwtSecret, {
    expiresIn: `${config.auth.accessTtlMin}m`,
  });
}

export function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export function verifyAccess(req) {
  const token = extractBearer(req);
  if (!token) throw unauthorized('Missing access token');
  try {
    return jwt.verify(token, config.auth.jwtSecret);
  } catch {
    throw unauthorized('Invalid or expired access token');
  }
}

export async function requireClinicAuth(req, res, next) {
  try {
    const claims = verifyAccess(req);
    if (claims.scope !== 'clinic') throw unauthorized('Clinic access token required');

    const { rows } = await query(
      `SELECT id, staff_id, clinic_id, first_name, last_name, name, role, is_clinic_admin,
              email, phone, qualification, doctor_type, specialty, assigned_branch,
              branch_location, authorized_branches, status, avatar_color,
              custom_permissions, notification_prefs
       FROM users WHERE id = $1`,
      [claims.sub]
    );
    const user = rows[0];
    if (!user || user.status !== 'Active') throw unauthorized('Account inactive or not found');

    const rolePermRes = await query(
      'SELECT permissions FROM role_permissions WHERE clinic_id = $1 AND role = $2',
      [user.clinic_id, user.role]
    );
    const rolePerms = rolePermRes.rows[0]?.permissions || {};
    const effectivePermissions = user.custom_permissions || rolePerms;

    req.user = user;
    req.clinicId = user.clinic_id;
    req.effectivePermissions = effectivePermissions;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireClinicPermission(moduleKey, action = 'view') {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.is_clinic_admin) return next();
    if (req.effectivePermissions?.[moduleKey]?.[action]) return next();
    return next(forbidden(`Missing permission: ${moduleKey}.${action}`));
  };
}

export async function requireAdminAuth(req, res, next) {
  try {
    const claims = verifyAccess(req);
    if (claims.scope !== 'admin') throw unauthorized('Super Admin access token required');

    const { rows } = await query(
      `SELECT id, name, email, role, department, phone, status, permissions, last_active
       FROM admin_members WHERE id = $1`,
      [claims.sub]
    );
    const admin = rows[0];
    if (!admin || admin.status !== 'Active') throw unauthorized('Admin account inactive or not found');

    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdminPermission(permissionKey) {
  return (req, res, next) => {
    if (!req.admin) return next(unauthorized());
    if (req.admin.role === 'Super Admin') return next();
    if (!permissionKey || req.admin.permissions?.[permissionKey]) return next();
    return next(forbidden(`Missing admin permission: ${permissionKey}`));
  };
}
