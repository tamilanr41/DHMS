import crypto from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config/env.js';
import { query } from '../database/db.js';
import { signAccessToken, requireClinicAuth } from '../middleware/auth.js';
import { verifyPassword, hashPassword, hashToken, generateId } from '../utils/password.js';
import { badRequest, unauthorized, conflict } from '../utils/errors.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' } },
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    clinicId: row.clinic_id,
    firstName: row.first_name,
    lastName: row.last_name,
    name: row.name,
    role: row.role,
    isClinicAdmin: row.is_clinic_admin,
    email: row.email,
    phone: row.phone,
    qualification: row.qualification,
    doctorType: row.doctor_type,
    specialty: row.specialty,
    assignedBranch: row.assigned_branch,
    branchLocation: row.branch_location,
    authorizedBranches: row.authorized_branches || [],
    gender: row.gender || '',
    joinedDate: row.joined_date || '',
    status: row.status,
    avatarColor: row.avatar_color,
    customPermissions: row.custom_permissions || null,
    notificationPrefs: row.notification_prefs || {},
  };
}

async function issueSession(subjectType, subjectId) {
  const accessToken = signAccessToken({ sub: subjectId, scope: subjectType });
  const rawRefresh = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawRefresh);
  const expiresAt = new Date(Date.now() + config.auth.refreshTtlDays * 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO refresh_sessions (subject_type, subject_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [subjectType, subjectId, tokenHash, expiresAt]
  );

  return { accessToken, refreshToken: rawRefresh, expiresIn: config.auth.accessTtlMin * 60 };
}

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalized = email.trim().toLowerCase();

    const { rows } = await query('SELECT * FROM users WHERE LOWER(email) = $1', [normalized]);
    const user = rows[0];
    if (!user) throw unauthorized('Invalid email or password');

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      throw unauthorized('Account temporarily locked due to repeated failed attempts');
    }

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      const attempts = (user.failed_login_attempts || 0) + 1;
      const lockedUntil =
        attempts >= config.auth.loginMaxAttempts
          ? new Date(Date.now() + config.auth.lockMinutes * 60 * 1000)
          : null;
      await query(
        'UPDATE users SET failed_login_attempts = $1, locked_until = $2, updated_at = NOW() WHERE id = $3',
        [attempts, lockedUntil, user.id]
      );
      throw unauthorized('Invalid email or password');
    }

    if (user.status !== 'Active') {
      throw unauthorized('Your account is not active. Please contact your Clinic Admin.');
    }

    await query(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, updated_at = NOW() WHERE id = $1',
      [user.id]
    );

    const session = await issueSession('clinic', user.id);
    const rolePermRes = await query(
      'SELECT permissions FROM role_permissions WHERE clinic_id = $1 AND role = $2',
      [user.clinic_id, user.role]
    );
    const effectivePermissions = user.custom_permissions || rolePermRes.rows[0]?.permissions || {};

    await logAudit({
      scope: 'clinic',
      clinicId: user.clinic_id,
      actorId: user.id,
      actorName: user.name,
      module: 'Auth',
      action: 'User signed in',
    });

    res.json({
      ok: true,
      ...session,
      user: publicUser(user),
      effectivePermissions,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = String(req.body?.refreshToken || '');
    if (!refreshToken) throw badRequest('refreshToken is required');

    const tokenHash = hashToken(refreshToken);
    const { rows } = await query(
      `SELECT * FROM refresh_sessions
       WHERE token_hash = $1 AND subject_type = 'clinic' AND revoked_at IS NULL AND expires_at > NOW()`,
      [tokenHash]
    );
    const existing = rows[0];
    if (!existing) throw unauthorized('Invalid or expired refresh token');

    // Rotate refresh token
    await query('UPDATE refresh_sessions SET revoked_at = NOW() WHERE id = $1', [existing.id]);
    const session = await issueSession('clinic', existing.subject_id);
    res.json({ ok: true, ...session });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const refreshToken = String(req.body?.refreshToken || '');
    if (refreshToken) {
      await query('UPDATE refresh_sessions SET revoked_at = NOW() WHERE token_hash = $1', [
        hashToken(refreshToken),
      ]);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !body.password) throw badRequest('Email and password are required');

    const dup = await query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (dup.rows.length > 0) throw conflict('An account with this email already exists');

    const clinicId = body.clinicId || 'CLN-001';
    const id = generateId('REG');
    const role = String(body.role || 'doctor').toLowerCase() === 'receptionist' ? 'receptionist' : 'doctor';
    const passwordHash = await hashPassword(body.password);
    const fullName =
      body.name ||
      (role === 'doctor'
        ? `Dr. ${body.firstName || ''} ${body.lastName || ''}`.trim()
        : `${body.firstName || ''} ${body.lastName || ''}`.trim()) ||
      email;
    const payload = {
      ...body,
      id,
      clinicId,
      role,
      name: fullName,
      email,
      status: 'Pending Approval',
      passwordHash,
    };
    delete payload.password;

    await query(
      `INSERT INTO registration_requests (id, clinic_id, status, data)
       VALUES ($1, $2, 'Pending Approval', $3)`,
      [id, clinicId, payload]
    );

    const safePayload = { ...payload };
    delete safePayload.passwordHash;
    res.status(201).json({
      ok: true,
      request: safePayload,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireClinicAuth, async (req, res) => {
  res.json({
    ok: true,
    user: publicUser(req.user),
    effectivePermissions: req.effectivePermissions,
  });
});

export default router;
