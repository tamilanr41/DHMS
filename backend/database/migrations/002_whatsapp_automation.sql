-- Migration 002: WhatsApp Automation Logs & Templates
CREATE TABLE IF NOT EXISTS whatsapp_logs (
  id BIGSERIAL PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  recipient_name TEXT NOT NULL DEFAULT '',
  recipient_phone TEXT NOT NULL,
  template_type TEXT NOT NULL DEFAULT 'custom',
  message TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'wa_me_link',
  status TEXT NOT NULL DEFAULT 'Prepared',
  wa_link TEXT DEFAULT '',
  provider_response JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT DEFAULT 'System',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_clinic ON whatsapp_logs(clinic_id, created_at DESC);
