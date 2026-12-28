import { query } from '../database/db.js';

export const WHATSAPP_TEMPLATES = {
  appointment_confirm: {
    key: 'appointment_confirm',
    label: 'Appointment Confirmation',
    build: ({ patientName, date, time, doctorName, clinicName }) =>
      `Hello ${patientName || 'Patient'}! Your dental appointment at ${clinicName || 'ZhanX DentalCare'} is confirmed.\n📅 Date: ${date || 'TBD'}\n⏰ Time: ${time || 'TBD'}\n👨‍⚕️ Doctor: ${doctorName || 'Duty Doctor'}\nPlease arrive 10 minutes early. Reply to reschedule.`,
  },
  appointment_reminder: {
    key: 'appointment_reminder',
    label: 'Appointment Reminder (Next Day)',
    build: ({ patientName, date, time, doctorName, clinicName }) =>
      `Reminder from ${clinicName || 'ZhanX DentalCare'} 🦷\nHi ${patientName || 'Patient'}, you have a dental appointment tomorrow (${date || 'TBD'}) at ${time || 'TBD'} with ${doctorName || 'our doctor'}. See you soon!`,
  },
  doctor_checkin_alert: {
    key: 'doctor_checkin_alert',
    label: 'Doctor Check-in Alert',
    build: ({ patientName, time, treatment, doctorName }) =>
      `🔔 Patient Arrived!\nHi ${doctorName || 'Doctor'}, ${patientName || 'a patient'} has checked in at Reception (${time || 'now'}) for ${treatment || 'Consultation'}.`,
  },
  prescription_ready: {
    key: 'prescription_ready',
    label: 'Prescription Ready',
    build: ({ patientName, doctorName, clinicName }) =>
      `Hello ${patientName || 'Patient'}, your digital prescription from ${doctorName || 'your dentist'} at ${clinicName || 'ZhanX DentalCare'} is ready. Please take medicines as advised after food.`,
  },
  payment_receipt: {
    key: 'payment_receipt',
    label: 'Payment Receipt',
    build: ({ patientName, amount, invoiceId, balance, clinicName }) =>
      `Thank you ${patientName || 'Patient'}! Payment of ₹${amount || 0} received at ${clinicName || 'ZhanX DentalCare'}.\n🧾 Invoice: ${invoiceId || 'N/A'}\n💰 Balance Due: ₹${balance ?? 0}`,
  },
  recall_6month: {
    key: 'recall_6month',
    label: '6-Month Recall Checkup',
    build: ({ patientName, clinicName }) =>
      `Hi ${patientName || 'Patient'} 😊 It's been 6 months since your last dental visit at ${clinicName || 'ZhanX DentalCare'}. Routine scaling & checkup keeps your smile healthy! Reply to book your slot.`,
  },
};

export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (digits.length === 10) return `91${digits}`; // Default India country code
  return digits;
}

export function buildWaMeLink(phone, message) {
  const clean = normalizePhone(phone);
  return `https://wa.me/${clean}?text=${encodeURIComponent(message || '')}`;
}

/**
 * Sends via Meta WhatsApp Cloud API if WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID
 * are configured in backend/.env. Otherwise logs & returns a ready-to-click wa.me link.
 */
export async function sendWhatsAppMessage({
  clinicId,
  recipientName = '',
  recipientPhone,
  templateType = 'custom',
  message,
  createdBy = 'System',
}) {
  const cleanPhone = normalizePhone(recipientPhone);
  const waLink = buildWaMeLink(cleanPhone, message);
  const token = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';

  let provider = 'wa_me_link';
  let status = 'Prepared';
  let providerResponse = {};

  if (token && phoneNumberId && cleanPhone) {
    try {
      const apiRes = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'text',
          text: { body: message },
        }),
      });
      const json = await apiRes.json().catch(() => ({}));
      provider = 'meta_cloud_api';
      status = apiRes.ok ? 'Sent' : 'Failed';
      providerResponse = json;
    } catch (err) {
      provider = 'meta_cloud_api';
      status = 'Failed';
      providerResponse = { error: err.message };
    }
  }

  const { rows } = await query(
    `INSERT INTO whatsapp_logs (clinic_id, recipient_name, recipient_phone, template_type, message, provider, status, wa_link, provider_response, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [clinicId, recipientName, cleanPhone, templateType, message, provider, status, waLink, providerResponse, createdBy]
  );

  return rows[0];
}
