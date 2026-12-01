import { query } from '../database/db.js';
import { getClinic } from './clinic.service.js';
import { formatIndian } from '../utils/money.js';

export const DEFAULT_AUTOMATION_CONFIG = {
  enabled: true,
  preferredChannel: 'both', // 'whatsapp' | 'sms' | 'both'
  whatsappEnabled: true,
  smsEnabled: true,
  provider: 'smart_gateway', // 'smart_gateway' | 'webhook' | 'fast2sms' | 'meta_whatsapp' | 'twilio'
  webhookUrl: '',
  apiKey: '',
  whatsappPhoneId: '',
  smsSenderId: 'ZHANXD',
  autoOnPatientRegister: true,
  autoOnAppointmentBook: true,
  autoOnAppointmentReminder: true,
  autoOnFollowUpReminder: true,
  autoOnConsultationComplete: true,
  autoOnPaymentReceived: true,
  autoOnLabReceived: true,
  autoOnInvoiceDue: true,
  reminderHourIst: 9,
  simpleReceptionLabels: true,
  tamilReceptionLabels: false
};

export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function fmtDateNice(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function renderMsgTemplate(body, vars = {}) {
  return String(body || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => {
    const val = vars[k];
    return val === undefined || val === null ? m : String(val);
  });
}

async function resolveTemplateMessage(eventType, channel, context) {
  const purposeMap = {
    patient_registered: { purpose: 'confirmation', name: 'Welcome registration' },
    appointment_booked: { purpose: 'confirmation', name: 'Appointment confirmation' },
    appointment_reminder: { purpose: 'reminder', name: channel === 'sms' ? 'Appointment reminder (SMS)' : 'Appointment reminder' },
    follow_up_reminder: { purpose: 'follow_up', name: 'Follow-up reminder' },
    consultation_completed: { purpose: 'clinical', name: 'Consultation summary' },
    payment_received: { purpose: 'payment', name: channel === 'sms' ? 'Payment receipt (SMS)' : 'Payment receipt' },
    lab_ready: { purpose: 'general', name: 'Lab work ready' },
    invoice_due: { purpose: 'payment', name: 'Payment reminder' },
    recall_due: { purpose: 'recall', name: 'Recall reminder' }
  };

  const target = purposeMap[eventType];
  if (target) {
    try {
      const { rows } = await query(
        `SELECT body FROM message_templates
         WHERE is_active AND channel = $1 AND (name = $2 OR purpose = $3)
         ORDER BY (name = $2) DESC LIMIT 1`,
        [channel, target.name, target.purpose]
      );
      if (rows[0]?.body) {
        return renderMsgTemplate(rows[0].body, context);
      }
    } catch {
      // Fallback below
    }
  }

  // Rich defaults if template not found
  switch (eventType) {
    case 'patient_registered':
      return `Welcome ${context.patient}! Your Patient ID at ${context.clinic} is ${context.patient_id}. Save this ID for express check-in. Ph: ${context.phone}`;
    case 'appointment_booked':
      return `Hello ${context.patient}, your visit at ${context.clinic} on ${context.date} at ${context.time} with Dr. ${context.dentist} is booked. Ph: ${context.phone}`;
    case 'appointment_reminder':
      return `Reminder: ${context.patient}, your dental visit at ${context.clinic} is on ${context.date} at ${context.time} with Dr. ${context.dentist}. Ph: ${context.phone}`;
    case 'follow_up_reminder':
      return `Hello ${context.patient}, your dental follow-up visit at ${context.clinic} is scheduled for ${context.date}. Please visit or call ${context.phone}.`;
    case 'consultation_completed':
      return `Hello ${context.patient}, your consultation at ${context.clinic} is completed. Next visit: ${context.next_visit || 'As advised'}. Ph: ${context.phone}`;
    case 'payment_received':
      return `Thank you ${context.patient}! Received Rs.${context.amount_paid} (${context.method}) at ${context.clinic}. Receipt: ${context.receipt_no}. Pending balance: Rs.${context.remaining_balance}.`;
    case 'lab_ready':
      return `Hello ${context.patient}, your dental lab work (${context.work_type}) has arrived at ${context.clinic}. Call ${context.phone} to book fitting.`;
    case 'invoice_due':
      return `Dear ${context.patient}, pending amount of Rs.${context.remaining_balance} is due on your dental bill at ${context.clinic}. Call ${context.phone} for details.`;
    default:
      return `Message from ${context.clinic} for ${context.patient}. Call ${context.phone} for assistance.`;
  }
}

async function dispatchThroughGateway({ channel, phone, message, cfg }) {
  const cleanPhone = normalizeIndianPhone(phone);
  if (!cleanPhone) {
    return { status: 'skipped', provider: 'none', error: 'No mobile number' };
  }

  // 1. Custom Automation Webhook (AiSensy, Interakt, Wati, Zapier, n8n, custom clinic gateway)
  if (cfg.webhookUrl && /^https?:\/\//i.test(cfg.webhookUrl)) {
    try {
      const resp = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}`, 'x-api-key': cfg.apiKey } : {})
        },
        body: JSON.stringify({
          channel,
          to: cleanPhone,
          message,
          senderId: cfg.smsSenderId || 'ZHANXD',
          whatsappPhoneId: cfg.whatsappPhoneId || undefined
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (resp.ok) {
        const json = await resp.json().catch(() => ({}));
        return {
          status: 'sent',
          provider: cfg.provider || 'webhook',
          providerMessageId: json?.id || json?.messageId || `wh_${Date.now()}`
        };
      }
      const errText = await resp.text().catch(() => '');
      return {
        status: 'failed',
        provider: cfg.provider || 'webhook',
        error: `Gateway HTTP ${resp.status}: ${errText.slice(0, 200)}`
      };
    } catch (err) {
      return { status: 'failed', provider: cfg.provider || 'webhook', error: err.message };
    }
  }

  // 2. Built-in Meta WhatsApp Cloud API (via apiKey + whatsappPhoneId)
  if (channel === 'whatsapp' && cfg.provider === 'meta_whatsapp' && cfg.apiKey && cfg.whatsappPhoneId) {
    try {
      const resp = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(cfg.whatsappPhoneId)}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'text',
          text: { body: message }
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (resp.ok) {
        const json = await resp.json().catch(() => ({}));
        return {
          status: 'sent',
          provider: 'meta_whatsapp',
          providerMessageId: json?.messages?.[0]?.id || `wa_${Date.now()}`
        };
      }
      const errText = await resp.text().catch(() => '');
      return { status: 'failed', provider: 'meta_whatsapp', error: `Meta WA ${resp.status}: ${errText.slice(0, 200)}` };
    } catch (err) {
      return { status: 'failed', provider: 'meta_whatsapp', error: err.message };
    }
  }

  // 3. Built-in Fast2SMS India API (via apiKey)
  if (channel === 'sms' && cfg.provider === 'fast2sms' && cfg.apiKey) {
    const mobile10 = cleanPhone.slice(-10);
    try {
      const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: cfg.apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          route: 'q',
          message,
          language: 'english',
          flash: 0,
          numbers: mobile10
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (resp.ok) {
        const json = await resp.json().catch(() => ({}));
        return {
          status: 'sent',
          provider: 'fast2sms',
          providerMessageId: json?.request_id || `sms_${Date.now()}`
        };
      }
      const errText = await resp.text().catch(() => '');
      return { status: 'failed', provider: 'fast2sms', error: `Fast2SMS ${resp.status}: ${errText.slice(0, 200)}` };
    } catch (err) {
      return { status: 'failed', provider: 'fast2sms', error: err.message };
    }
  }

  // 4. Smart Built-in Automation Fallback (records ready-to-dispatch automated entry with 1-click WA/SMS URI)
  return {
    status: 'dispatched_fallback',
    provider: 'smart_gateway',
    providerMessageId: `auto_${channel}_${Date.now()}`
  };
}

/**
 * Triggers automatic SMS & WhatsApp dispatch based on clinic automation settings.
 * Safe to invoke asynchronously; never throws so clinical/billing flows never break.
 */
export async function triggerAutomatedNotification({
  clinicId = null,
  patientId,
  entityType = null,
  entityId = null,
  eventType,
  context = {},
  triggeredBy = null,
  forceChannels = null
}) {
  try {
    if (!patientId) return [];
    const clinic = await getClinic(clinicId);
    const cfg = { ...DEFAULT_AUTOMATION_CONFIG, ...(clinic?.automationConfig || {}) };
    if (!cfg.enabled && !forceChannels) return [];

    // Check if this specific trigger is enabled
    const flagMap = {
      patient_registered: 'autoOnPatientRegister',
      appointment_booked: 'autoOnAppointmentBook',
      appointment_reminder: 'autoOnAppointmentReminder',
      follow_up_reminder: 'autoOnFollowUpReminder',
      consultation_completed: 'autoOnConsultationComplete',
      payment_received: 'autoOnPaymentReceived',
      lab_ready: 'autoOnLabReceived',
      invoice_due: 'autoOnInvoiceDue'
    };
    const flag = flagMap[eventType];
    if (flag && cfg[flag] === false && !forceChannels) return [];

    const { rows: pRows } = await query(
      `SELECT id, full_name, patient_no, mobile FROM patients WHERE id = $1 LIMIT 1`,
      [patientId]
    );
    const patient = pRows[0];
    if (!patient || !patient.mobile) return [];

    const fullContext = {
      patient: patient.full_name || 'Patient',
      patient_id: patient.patient_no || '',
      clinic: clinic?.clinicName || 'ZhanX DentalCare',
      phone: clinic?.phone || clinic?.dentistContact || '',
      address: clinic?.address || '',
      ...context
    };

    const channels = [];
    if (Array.isArray(forceChannels) && forceChannels.length) {
      channels.push(...forceChannels);
    } else {
      if ((cfg.preferredChannel === 'whatsapp' || cfg.preferredChannel === 'both') && cfg.whatsappEnabled) {
        channels.push('whatsapp');
      }
      if ((cfg.preferredChannel === 'sms' || cfg.preferredChannel === 'both') && cfg.smsEnabled) {
        channels.push('sms');
      }
    }

    const results = [];
    for (const channel of channels) {
      const messageBody = await resolveTemplateMessage(eventType, channel, fullContext);
      const dispatch = await dispatchThroughGateway({
        channel,
        phone: patient.mobile,
        message: messageBody,
        cfg
      });

      const { rows: logRows } = await query(
        `INSERT INTO automation_message_logs
           (clinic_id, patient_id, entity_type, entity_id, event_type, channel, recipient_phone, message_body, status, provider, provider_message_id, error, triggered_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          clinicId,
          patientId,
          entityType,
          entityId ? String(entityId) : null,
          eventType,
          channel,
          patient.mobile,
          messageBody,
          dispatch.status,
          dispatch.provider,
          dispatch.providerMessageId || null,
          dispatch.error || null,
          triggeredBy
        ]
      );

      if (triggeredBy && ['sent', 'delivered', 'dispatched_fallback'].includes(dispatch.status)) {
        const purpose = eventType.includes('payment') || eventType.includes('invoice')
          ? 'payment'
          : eventType.includes('follow_up')
          ? 'follow_up'
          : eventType.includes('appointment')
          ? 'reminder'
          : 'general';
        await query(
          `INSERT INTO patient_communications (patient_id, appointment_id, channel, direction, purpose, outcome, notes, created_by)
           VALUES ($1,$2,$3,'outbound',$4,$5,$6,$7)`,
          [
            patientId,
            entityType === 'appointment' ? entityId : null,
            channel,
            purpose,
            dispatch.status === 'sent' ? 'message_sent' : 'message_opened',
            `[Auto ${eventType}] ${messageBody.slice(0, 180)}`,
            triggeredBy
          ]
        ).catch(() => {});
      }

      results.push(logRows[0]);
    }
    return results;
  } catch (err) {
    console.warn('[automation messaging error]', err.message);
    return [];
  }
}

/**
 * Daily / periodic sweep for automated reminders:
 * 1. Marks past-due pending follow-ups as 'missed'
 * 2. Sends follow-up reminders due today / tomorrow
 * 3. Sends appointment reminders for tomorrow / today
 */
export async function runAutomatedReminderSweep() {
  const summary = { followUpsFlaggedMissed: 0, followUpRemindersSent: 0, appointmentRemindersSent: 0 };

  try {
    // 1. Flag missed follow-ups whose next_visit_date has already passed
    const missedRes = await query(
      `UPDATE follow_ups SET status = 'missed'
       WHERE status = 'pending' AND next_visit_date < CURRENT_DATE`
    );
    summary.followUpsFlaggedMissed = missedRes.rowCount || 0;

    // 2. Send follow-up reminders for due today or tomorrow that haven't been reminded today
    const { rows: dueFollowUps } = await query(
      `SELECT f.*, p.clinic_id AS p_clinic_id, u.full_name AS dentist_name
       FROM follow_ups f
       JOIN patients p ON p.id = f.patient_id
       LEFT JOIN users u ON u.id = f.dentist_id
       WHERE f.status = 'pending'
         AND f.next_visit_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + interval '1 day')::date
         AND (f.reminder_sent_at IS NULL OR f.reminder_sent_at::date < CURRENT_DATE)`
    );

    for (const fu of dueFollowUps) {
      const sent = await triggerAutomatedNotification({
        clinicId: fu.clinic_id || fu.p_clinic_id || null,
        patientId: fu.patient_id,
        entityType: 'follow_up',
        entityId: fu.id,
        eventType: 'follow_up_reminder',
        context: {
          date: fmtDateNice(fu.next_visit_date),
          dentist: fu.dentist_name || 'your dentist',
          reason: fu.reason || 'Follow-up checkup'
        }
      });
      if (sent.length > 0) {
        await query(
          `UPDATE follow_ups SET reminder_sent_at = now(), reminder_count = reminder_count + 1 WHERE id = $1`,
          [fu.id]
        );
        summary.followUpRemindersSent += sent.length;
      }
    }

    // 3. Send appointment reminders for upcoming appointments today/tomorrow not reminded today
    const { rows: dueAppts } = await query(
      `SELECT a.*, u.full_name AS dentist_name
       FROM appointments a
       JOIN users u ON u.id = a.dentist_id
       WHERE a.appointment_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + interval '1 day')::date
         AND a.status IN ('scheduled', 'confirmed')
         AND (a.last_reminder_at IS NULL OR a.last_reminder_at::date < CURRENT_DATE)`
    );

    for (const appt of dueAppts) {
      const sent = await triggerAutomatedNotification({
        clinicId: appt.clinic_id || null,
        patientId: appt.patient_id,
        entityType: 'appointment',
        entityId: appt.id,
        eventType: 'appointment_reminder',
        context: {
          date: fmtDateNice(appt.appointment_date),
          time: String(appt.start_time || '').slice(0, 5),
          dentist: appt.dentist_name || 'your dentist'
        }
      });
      if (sent.length > 0) {
        await query(
          `UPDATE appointments SET last_reminder_at = now(), reminder_count = reminder_count + 1 WHERE id = $1`,
          [appt.id]
        );
        summary.appointmentRemindersSent += sent.length;
      }
    }
  } catch (err) {
    console.warn('[automated sweep error]', err.message);
  }
  return summary;
}

export function buildPaymentContext({ invoice, paymentAmount, method, receiptNo }) {
  return {
    receipt_no: receiptNo || '',
    amount_paid: formatIndian(paymentAmount || 0),
    method: method || 'Cash',
    total_amount: formatIndian(invoice?.total || 0),
    remaining_balance: formatIndian(invoice?.outstanding_balance ?? invoice?.outstanding ?? 0)
  };
}
