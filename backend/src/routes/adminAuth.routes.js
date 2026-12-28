import crypto from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config/env.js';
import { query } from '../database/db.js';
import { signAccessToken, requireAdminAuth } from '../middleware/auth.js';
import { verifyPassword, hashToken } from '../utils/password.js';
import { unauthorized, badRequest } from '../utils/errors.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function publicAdmin(row) {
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

async function issueAdminSession(adminId) {
  const accessToken = signAccessToken({ sub: adminId, scope: 'admin' });
  const rawRefresh = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + config.auth.refreshTtlDays * 24 * 60 * 60 * 1000);
  await query(
    `INSERT INTO refresh_sessions (subject_type, subject_id, token_hash, expires_at)
     VALUES ('admin', $1, $2, $3)`,
    [adminId, hashToken(rawRefresh), expiresAt]
  );
  return { accessToken, refreshToken: rawRefresh, expiresIn: config.auth.accessTtlMin * 60 };
}

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const { rows } = await query('SELECT * FROM admin_members WHERE LOWER(email) = $1', [email.trim().toLowerCase()]);
    const admin = rows[0];
    if (!admin) throw unauthorized('Invalid email or password');

    if (admin.locked_until && new Date(admin.locked_until) > new Date()) {
      throw unauthorized('Account temporarily locked. Try again later.');
    }

    const ok = await verifyPassword(password, admin.password_hash);
    if (!ok) {
      const attempts = (admin.failed_login_attempts || 0) + 1;
      const lockedUntil =
        attempts >= config.auth.loginMaxAttempts
          ? new Date(Date.now() + config.auth.lockMinutes * 60 * 1000)
          : null;
      await query('UPDATE admin_members SET failed_login_attempts=$1, locked_until=$2 WHERE id=$3', [attempts, lockedUntil, admin.id]);
      throw unauthorized('Invalid email or password');
    }

    if (admin.status !== 'Active') throw unauthorized('Your admin account is inactive.');

    await query("UPDATE admin_members SET failed_login_attempts=0, locked_until=NULL, last_active=NOW()::text WHERE id=$1", [admin.id]);
    const session = await issueAdminSession(admin.id);

    await logAudit({ scope: 'admin', actorId: admin.id, actorName: admin.name, module: 'Auth', action: 'Super Admin signed in' });
    res.json({ ok: true, ...session, member: publicAdmin(admin) });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = String(req.body?.refreshToken || '');
    if (!refreshToken) throw badRequest('refreshToken is required');
    const { rows } = await query(
      `SELECT * FROM refresh_sessions WHERE token_hash=$1 AND subject_type='admin' AND revoked_at IS NULL AND expires_at > NOW()`,
      [hashToken(refreshToken)]
    );
    const existing = rows[0];
    if (!existing) throw unauthorized('Invalid or expired refresh token');
    await query('UPDATE refresh_sessions SET revoked_at=NOW() WHERE id=$1', [existing.id]);
    const session = await issueAdminSession(existing.subject_id);
    res.json({ ok: true, ...session });
  } catch (err) { next(err); }
});

router.post('/logout', async (req, res, next) => {
  try {
    const refreshToken = String(req.body?.refreshToken || '');
    if (refreshToken) {
      await query('UPDATE refresh_sessions SET revoked_at=NOW() WHERE token_hash=$1', [hashToken(refreshToken)]);
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/me', requireAdminAuth, async (req, res) => {
  res.json({ ok: true, member: publicAdmin(req.admin) });
});

export default router;
