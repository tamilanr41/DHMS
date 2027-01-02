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
import { sendEmail } from '../services/email.service.js';

// In-memory 6-digit password reset OTP store (15-min expiry)
const resetOtpStore = new Map();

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

const registerSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  clinicId: z.string().trim().min(2).max(60).optional(),
  role: z.enum(['doctor', 'receptionist', 'Doctor', 'Receptionist']).optional(),
  firstName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().max(100).optional(),
  name: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(30).optional(),
  qualification: z.string().trim().max(160).optional(),
  specialty: z.string().trim().max(120).optional(),
  assignedBranch: z.string().trim().max(120).optional(),
});

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body || {});
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message || 'Invalid registration details');
    }
    const input = parsed.data;
    const email = input.email.toLowerCase();

    const dup = await query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (dup.rows.length > 0) throw conflict('An account with this email already exists');

    const clinicId = input.clinicId || '';
    if (!clinicId) throw badRequest('Valid Clinic ID is required');
    const clinicCheck = await query('SELECT id FROM clinics WHERE id = $1 LIMIT 1', [clinicId]);
    if (!clinicCheck.rows[0]) throw badRequest('Specified Clinic ID does not exist');

    const id = generateId('REG');
    const role = String(input.role || 'doctor').toLowerCase() === 'receptionist' ? 'receptionist' : 'doctor';
    const passwordHash = await hashPassword(input.password);
    const fullName =
      input.name ||
      (role === 'doctor'
        ? `Dr. ${input.firstName || ''} ${input.lastName || ''}`.trim()
        : `${input.firstName || ''} ${input.lastName || ''}`.trim()) ||
      email;
    const payload = {
      id,
      clinicId,
      role,
      firstName: input.firstName || '',
      lastName: input.lastName || '',
      name: fullName,
      email,
      phone: input.phone || '',
      qualification: input.qualification || '',
      specialty: input.specialty || '',
      assignedBranch: input.assignedBranch || 'Main Branch',
      status: 'Pending Approval',
      passwordHash,
    };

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

// Easy Forgot Password — Step 1: Send 6-digit OTP reset code to email
router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) throw badRequest('Please enter a valid registered email address.');

    const { rows } = await query('SELECT id, name, email FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
    const user = rows[0];
    if (!user) {
      throw badRequest('No account found with this email address.');
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 15 * 60 * 1000;
    resetOtpStore.set(email, { otp, userId: user.id, expiresAt });

    const emailRes = await sendEmail({
      to: email,
      subject: 'ZhanX DentalCare — Password Reset Code',
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#063B7E;margin:0 0 8px;">Password Reset Request</h2>
        <p style="color:#475569;font-size:14px;">Hi ${user.name}, use the 6-digit verification code below to reset your ZhanX DentalCare password:</p>
        <div style="font-size:32px;font-weight:800;letter-spacing:6px;color:#0B1930;background:#F1F7FF;padding:16px;text-align:center;border-radius:10px;margin:16px 0;">${otp}</div>
        <p style="color:#64748b;font-size:12px;">This code expires in 15 minutes. If you did not request this, you can safely ignore this email.</p>
      </div>`,
    });

    const sentViaEmail = Boolean(emailRes?.ok);
    if (!sentViaEmail) {
      resetOtpStore.delete(email);
      throw badRequest(
        emailRes?.error ||
          'Could not deliver reset code email. Please verify your sending domain in Resend or contact support.'
      );
    }

    res.json({
      ok: true,
      sentViaEmail: true,
      message: `A 6-digit reset code has been sent to ${email}. Please check your inbox & spam folder.`,
    });
  } catch (err) {
    next(err);
  }
});

// Easy Forgot Password — Step 2: Verify 6-digit OTP & set new password
router.post('/reset-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!email || !otp) throw badRequest('Email and 6-digit reset code are required.');
    if (newPassword.length < 8) throw badRequest('New password must be at least 8 characters.');

    const entry = resetOtpStore.get(email);
    if (!entry) throw badRequest('Reset code expired or not requested. Please request a new code.');
    if (Date.now() > entry.expiresAt) {
      resetOtpStore.delete(email);
      throw badRequest('Reset code has expired. Please request a new code.');
    }
    if (entry.otp !== otp) throw badRequest('Incorrect reset code. Please check and try again.');

    const passwordHash = await hashPassword(newPassword);
    await query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
      passwordHash,
      entry.userId,
    ]);
    resetOtpStore.delete(email);

    await logAudit({
      scope: 'clinic',
      actorId: entry.userId,
      module: 'Auth',
      action: `Password reset via Forgot Password OTP (${email})`,
    });

    res.json({ ok: true, message: 'Password updated successfully! You can now sign in.' });
  } catch (err) {
    next(err);
  }
});

export default router;
