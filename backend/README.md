# DentFlow SaaS Backend (Express + PostgreSQL)

Unified production-style REST API powering both:
- **Dental Dashbaord** (`http://localhost:5173`) → `/api/v1/auth/*`, `/api/v1/clinic/*`
- **Super Admin** (`http://localhost:5174`) → `/api/v1/admin/auth/*`, `/api/v1/admin/*`

## Architecture (DHMS-aligned)
- **Runtime:** Node.js + Express 4 (ES modules)
- **Database:** PostgreSQL 16+ (`pg` pool with transactions & append-only `audit_logs`)
- **Auth & Security:** `bcryptjs` password hashing, JWT access tokens, rotating revocable refresh sessions (`refresh_sessions`), account lockout, `helmet`, `cors`, `express-rate-limit`, `zod` validation, `pino` structured logging
- **RBAC:** Server-enforced clinic module permissions (`view`/`add`/`edit`/`delete`/`cancel`/`export`/`manage`) + per-user custom overrides, and Super Admin permissions

## Quick Start
1. Ensure PostgreSQL is running and database `dentaflow_saas` exists:
   ```sql
   CREATE DATABASE dentaflow_saas;
   ```
2. Configure `backend/.env` (copy from `backend/.env.example` and set `DB_PASSWORD` / `JWT_SECRET`).
3. Run migrations and seed:
   ```powershell
   npm --prefix backend install
   npm --prefix backend run migrate
   npm --prefix backend run seed
   ```
4. Start the API server:
   ```powershell
   npm --prefix backend run dev
   ```
   Health check: `http://127.0.0.1:4000/api/health`

## Default Seeded Credentials
- **Clinic Admin:** `aarav.sharma@smilecraft.in` / `Password@123`
- **Doctor:** `priya.nair@smilecraft.in` / `Password@123`
- **Super Admin:** `superadmin@dentflow.in` / `admin123`
