-- Migration 003: Clinic Daily Backup Snapshots (JSON, works on local & Render Free tier)
CREATE TABLE IF NOT EXISTS clinic_backups (
  id BIGSERIAL PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Manual Backup',
  backup_type TEXT NOT NULL DEFAULT 'manual',
  record_counts JSONB NOT NULL DEFAULT '{}'::jsonb,
  size_bytes INT NOT NULL DEFAULT 0,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT DEFAULT 'System',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clinic_backups_clinic ON clinic_backups(clinic_id, created_at DESC);
