import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import pino from 'pino';
import pinoHttp from 'pino-http';
import { config } from './config/env.js';
import { healthCheck } from './database/db.js';
import { notFound, errorHandler } from './middleware/error.js';

import authRoutes from './routes/auth.routes.js';
import clinicRoutes from './routes/clinic.routes.js';
import adminAuthRoutes from './routes/adminAuth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import whatsappRoutes from './routes/whatsapp.routes.js';
import backupsRoutes from './routes/backups.routes.js';
import publicRoutes from './routes/public.routes.js';
import paymentsRoutes from './routes/payments.routes.js';

export const logger = pino({
  level: config.env === 'test' ? 'silent' : process.env.LOG_LEVEL || 'info',
  redact: ['req.headers.authorization', 'req.body.password', 'req.body.refreshToken'],
});

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        if (
          origin.endsWith('.netlify.app') ||
          origin.endsWith('.onrender.com') ||
          origin.includes('localhost') ||
          origin.includes('127.0.0.1')
        ) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));

  if (config.env !== 'test') {
    app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));
  }

  app.get(['/', '/healthz', '/api/health'], async (_req, res) => {
    try {
      const ok = await healthCheck();
      res.status(ok ? 200 : 503).json({
        ok,
        service: 'DentFlow SaaS API',
        version: '1.0.0',
        database: ok ? 'connected' : 'disconnected',
        time: new Date().toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        service: 'DentFlow SaaS API',
        database: 'disconnected',
        error: err.message,
        time: new Date().toISOString(),
      });
    }
  });

  // Razorpay Payments & Resend Email Receipts
  app.use('/api/v1/payments', paymentsRoutes);

  // Public onboarding & plans (rate-limited, no auth required)
  app.use('/api/v1/public', publicRoutes);

  // Clinic Dashboard Auth & API
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/clinic', clinicRoutes);

  // Super Admin SaaS Auth & API
  app.use('/api/v1/admin/auth', adminAuthRoutes);
  app.use('/api/v1/admin', adminRoutes);

  // WhatsApp Automation (Meta Cloud API + wa.me deep-link fallback)
  app.use('/api/v1/whatsapp', whatsappRoutes);

  // Clinic Daily Backups (PostgreSQL JSON snapshots + downloadable archive)
  app.use('/api/v1/backups', backupsRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
