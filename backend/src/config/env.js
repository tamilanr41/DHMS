import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(BACKEND_ROOT, '.env') });

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProd,
  port: num(process.env.PORT, 4000),
  host: process.env.HOST || (isProd || process.env.RENDER ? '0.0.0.0' : '127.0.0.1'),
  db: {
    url: process.env.DATABASE_URL || '',
    host: process.env.DB_HOST || '127.0.0.1',
    port: num(process.env.DB_PORT, 5432),
    database: process.env.DB_NAME || 'dentaflow_saas',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    max: num(process.env.DB_POOL_MAX, 10),
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET || 'dentaflow-dev-secret-change-in-production-min-32-chars',
    accessTtlMin: num(process.env.ACCESS_TOKEN_TTL_MIN, 30),
    refreshTtlDays: num(process.env.REFRESH_TOKEN_TTL_DAYS, 7),
    bcryptRounds: num(process.env.BCRYPT_ROUNDS, 10),
    loginMaxAttempts: num(process.env.LOGIN_MAX_ATTEMPTS, 5),
    lockMinutes: num(process.env.LOGIN_LOCK_MINUTES, 15),
  },
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
  },
  resend: {
    apiKey: process.env.RESEND_API_KEY || '',
    from: process.env.RESEND_FROM || 'ZhanX DentalCare <onboarding@resend.dev>',
  },
};
