-- 018_hospital_feedback_automation.sql
-- Implements Arumuga Vadivu Hospital research improvements & full SMS/WhatsApp automation

-- 1. Patient Registration Simplification (Section 3: direct age entry, optional DOB, overview fields)
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS age_at_registration integer CHECK (age_at_registration BETWEEN 0 AND 125),
  ADD COLUMN IF NOT EXISTS age_recorded_at timestamptz,
  ADD COLUMN IF NOT EXISTS chief_complaint text,
  ADD COLUMN IF NOT EXISTS consultant_doctor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS default_visit_type text DEFAULT 'walk_in';

CREATE INDEX IF NOT EXISTS patients_consultant_idx ON patients (consultant_doctor_id);

-- 2. Dentist 9-Block Clinical Record & Consultant vs Treating Doctor (Sections 5 & 6)
ALTER TABLE consultations
  ADD COLUMN IF NOT EXISTS consultant_doctor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS extra_oral_exam text,
  ADD COLUMN IF NOT EXISTS intra_oral_exam text,
  ADD COLUMN IF NOT EXISTS treatment_summary text,
  ADD COLUMN IF NOT EXISTS planned_visits integer,
  ADD COLUMN IF NOT EXISTS estimated_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS follow_up_instructions text,
  ADD COLUMN IF NOT EXISTS follow_up_status text DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS approved_by_name text,
  ADD COLUMN IF NOT EXISTS approved_by_reg_no text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS clinic_id uuid REFERENCES clinic_tenants(id) ON DELETE CASCADE;

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS consultant_doctor_id uuid REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE treatment_plans
  ADD COLUMN IF NOT EXISTS consultant_doctor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS planned_visits integer NOT NULL DEFAULT 1;

-- 3. Billing Separation, Per-Line GST, and Doctor Attribution (Sections 6, 9, 10)
ALTER TABLE invoice_items
  ADD COLUMN IF NOT EXISTS charge_category text NOT NULL DEFAULT 'treatment',
  ADD COLUMN IF NOT EXISTS is_tax_exempt boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tax_percent numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_amount numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS doctor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS consultant_doctor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS lab_order_id uuid REFERENCES dental_lab_orders(id) ON DELETE SET NULL;

ALTER TABLE invoice_items DROP CONSTRAINT IF EXISTS invoice_items_charge_category_check;
ALTER TABLE invoice_items ADD CONSTRAINT invoice_items_charge_category_check
  CHECK (charge_category IN ('consultation', 'treatment', 'dental_lab', 'other'));

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS consultant_doctor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS treating_dentist_id uuid REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS consultation_id uuid REFERENCES consultations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS receipt_sent_at timestamptz;

-- 4. Laboratory Management: 4 Categories & 6 Canonical Statuses (Section 7)
ALTER TABLE dental_lab_orders
  ADD COLUMN IF NOT EXISTS lab_category text NOT NULL DEFAULT 'dental_lab',
  ADD COLUMN IF NOT EXISTS requesting_dentist_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS consultation_id uuid REFERENCES consultations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS billed_invoice_id uuid REFERENCES invoices(id) ON DELETE SET NULL;

ALTER TABLE dental_lab_orders DROP CONSTRAINT IF EXISTS dental_lab_orders_category_check;
ALTER TABLE dental_lab_orders ADD CONSTRAINT dental_lab_orders_category_check
  CHECK (lab_category IN ('dental_lab', 'ct_lab', '3d_lab', 'other_lab'));

-- Normalize existing lab statuses smoothly before tightening check constraint
ALTER TABLE dental_lab_orders DROP CONSTRAINT IF EXISTS dental_lab_orders_status_check;
UPDATE dental_lab_orders SET status = 'pending' WHERE status = 'created';
UPDATE dental_lab_orders SET status = 'processing' WHERE status = 'in_progress';
UPDATE dental_lab_orders SET status = 'completed' WHERE status = 'fitted';
ALTER TABLE dental_lab_orders ADD CONSTRAINT dental_lab_orders_status_check
  CHECK (status IN ('pending', 'sent_to_lab', 'processing', 'received', 'completed', 'cancelled'));

-- 5. Dedicated Follow-up Management Table (Section 8)
CREATE TABLE IF NOT EXISTS follow_ups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES clinic_tenants(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  consultation_id uuid REFERENCES consultations(id) ON DELETE SET NULL,
  dentist_id uuid REFERENCES users(id) ON DELETE SET NULL,
  previous_visit_date date NOT NULL DEFAULT CURRENT_DATE,
  next_visit_date date NOT NULL,
  reason text,
  pending_treatment text,
  instructions text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'missed', 'rescheduled')),
  rescheduled_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  reminder_sent_at timestamptz,
  reminder_count integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS follow_ups_clinic_date_idx ON follow_ups (clinic_id, next_visit_date, status);
CREATE INDEX IF NOT EXISTS follow_ups_patient_idx ON follow_ups (patient_id, next_visit_date DESC);

DROP TRIGGER IF EXISTS follow_ups_updated_at ON follow_ups;
CREATE TRIGGER follow_ups_updated_at BEFORE UPDATE ON follow_ups
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Backfill follow_ups from existing consultations with follow_up_date
INSERT INTO follow_ups (clinic_id, patient_id, consultation_id, dentist_id, previous_visit_date, next_visit_date, reason, pending_treatment, status, created_by)
SELECT c.clinic_id, c.patient_id, c.id, c.dentist_id, c.visit_at::date, c.follow_up_date,
       COALESCE(c.diagnosis, c.chief_complaint, 'Clinical follow-up'),
       c.recommendations,
       CASE WHEN c.follow_up_date < CURRENT_DATE THEN 'missed' ELSE 'pending' END,
       c.dentist_id
FROM consultations c
WHERE c.follow_up_date IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM follow_ups f WHERE f.consultation_id = c.id);

-- 6. Full SMS & WhatsApp Automation Engine Configuration & Delivery Logs
ALTER TABLE clinic_settings
  ADD COLUMN IF NOT EXISTS gstin text,
  ADD COLUMN IF NOT EXISTS consultation_tax_exempt boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS automation_config jsonb NOT NULL DEFAULT '{
    "enabled": true,
    "preferredChannel": "both",
    "whatsappEnabled": true,
    "smsEnabled": true,
    "provider": "smart_gateway",
    "webhookUrl": "",
    "apiKey": "",
    "whatsappPhoneId": "",
    "smsSenderId": "ZHANXD",
    "autoOnPatientRegister": true,
    "autoOnAppointmentBook": true,
    "autoOnAppointmentReminder": true,
    "autoOnFollowUpReminder": true,
    "autoOnConsultationComplete": true,
    "autoOnPaymentReceived": true,
    "autoOnLabReceived": true,
    "autoOnInvoiceDue": true,
    "reminderHourIst": 9,
    "simpleReceptionLabels": true,
    "tamilReceptionLabels": false
  }'::jsonb;

CREATE TABLE IF NOT EXISTS automation_message_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES clinic_tenants(id) ON DELETE CASCADE,
  patient_id uuid REFERENCES patients(id) ON DELETE SET NULL,
  entity_type text,
  entity_id text,
  event_type text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email')),
  recipient_phone text NOT NULL,
  message_body text NOT NULL,
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('queued', 'sent', 'delivered', 'dispatched_fallback', 'failed', 'skipped')),
  provider text DEFAULT 'built_in_automation',
  provider_message_id text,
  error text,
  triggered_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS automation_logs_clinic_date_idx ON automation_message_logs (clinic_id, created_at DESC);
CREATE INDEX IF NOT EXISTS automation_logs_patient_idx ON automation_message_logs (patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS automation_logs_event_idx ON automation_message_logs (event_type, created_at DESC);

-- Ensure additional helpful message templates exist for automated triggers
INSERT INTO message_templates (name, channel, purpose, body) VALUES
  ('Welcome registration', 'whatsapp', 'confirmation',
   'Welcome {{patient}}! Your Patient ID at {{clinic}} is {{patient_id}}. Keep this ID for quick check-in. Call {{phone}} for help.'),
  ('Payment receipt', 'whatsapp', 'payment',
   'Thank you {{patient}}! Received {{amount_paid}} via {{method}} at {{clinic}} (Receipt: {{receipt_no}}). Total bill: {{total_amount}}, Remaining balance: {{remaining_balance}}.'),
  ('Payment receipt (SMS)', 'sms', 'payment',
   '{{clinic}}: Recd Rs {{amount_paid}} ({{receipt_no}}). Remaining due: Rs {{remaining_balance}}. Thank you {{patient}}.'),
  ('Consultation summary', 'whatsapp', 'clinical',
   'Hello {{patient}}, your visit at {{clinic}} with Dr. {{dentist}} is complete. Next visit: {{next_visit}}. Call {{phone}} for queries.'),
  ('Lab work ready', 'whatsapp', 'general',
   'Hello {{patient}}, your dental lab work ({{work_type}}) at {{clinic}} has arrived. Please call {{phone}} to schedule fitting.')
ON CONFLICT (name) DO UPDATE SET
  channel = EXCLUDED.channel, purpose = EXCLUDED.purpose, body = EXCLUDED.body, is_active = true;
