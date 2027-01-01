import { config } from '../config/env.js';

/**
 * Send transactional emails using Resend REST API (native fetch, zero extra deps).
 * Fails softly with { ok: false } if RESEND_API_KEY is missing or provider rejects.
 */
export async function sendEmail({ to, subject, html, text }) {
  if (!config.resend.apiKey || !to) {
    return { ok: false, skipped: true, reason: 'RESEND_API_KEY or recipient missing' };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resend.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.resend.from,
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
        text,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, error: json?.message || 'Resend API error' };
    }
    return { ok: true, id: json?.id || null };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export function buildPaymentReceiptEmail({ clinicName, planName, amount, paymentId, invoiceNo, expiryDate }) {
  return {
    subject: `Payment Receipt (${invoiceNo}) — ZhanX DentalCare`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#063b7e;color:#ffffff;padding:20px 24px;">
          <h2 style="margin:0;font-size:20px;">ZhanX DentalCare — Payment Confirmed</h2>
          <p style="margin:4px 0 0;font-size:12px;color:#bfdbfe;">Issued by ZNS Solution</p>
        </div>
        <div style="padding:24px;color:#0f172a;font-size:14px;line-height:1.5;">
          <p>Hello <strong>${clinicName || 'Clinic Partner'}</strong>,</p>
          <p>We have received your subscription payment. Your plan is now active!</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
            <tr><td style="padding:6px 0;color:#64748b;">Plan</td><td style="text-align:right;font-weight:bold;">${planName}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Amount Paid</td><td style="text-align:right;font-weight:bold;">₹${Number(amount || 0).toLocaleString('en-IN')}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Invoice No</td><td style="text-align:right;font-family:monospace;">${invoiceNo}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Razorpay Payment ID</td><td style="text-align:right;font-family:monospace;">${paymentId}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Active Until</td><td style="text-align:right;font-weight:bold;">${expiryDate}</td></tr>
          </table>
          <p style="font-size:12px;color:#64748b;margin-top:20px;">Thank you for choosing ZhanX DentalCare SaaS.</p>
        </div>
      </div>
    `,
    text: `Payment Confirmed — ${planName} (₹${amount}) | Invoice: ${invoiceNo} | Razorpay ID: ${paymentId} | Active until: ${expiryDate}`,
  };
}
