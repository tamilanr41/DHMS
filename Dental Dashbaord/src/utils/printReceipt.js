/**
 * Real Printable Dental Clinic GST Invoice / Receipt Generator
 * Opens a crisp, isolated A4 print-ready window (never prints sidebar/search/table UI!).
 */

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtMoney(num) {
  const n = Number(num || 0);
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function printInvoiceReceipt(inv, clinic = {}) {
  if (!inv) return;

  const clinicName = clinic?.name || 'ZhanX DentalCare';
  const clinicTagline = clinic?.tagline || 'Multi-Specialty Dental & Implant Studio';
  const clinicAddress = clinic?.address || '124, Cathedral Road, Chennai - 600086';
  const clinicPhone = clinic?.phone || '+91 98401 22440';
  const clinicGst = clinic?.gst || '33AABCS1429B1Z5';

  const items = Array.isArray(inv.items) && inv.items.length
    ? inv.items
    : [{ description: inv.treatment || 'Dental Consultation & Treatment', qty: 1, unitPrice: inv.totalAmount || inv.total || 0 }];

  const subtotal = items.reduce((sum, it) => {
    const qty = Number(it.qty || 1);
    const rate = Number(it.unitPrice ?? it.rate ?? it.price ?? 0);
    return sum + qty * rate;
  }, 0);

  const discount = Number(inv.discount || 0);
  const grandTotal = Number(inv.totalAmount ?? inv.total ?? Math.max(0, subtotal - discount));
  const paidAmount = Number(inv.paidAmount ?? inv.paid ?? 0);
  const balance = Math.max(0, grandTotal - paidAmount);
  const status = String(inv.status || (balance <= 0 && grandTotal > 0 ? 'Paid' : 'Pending'));
  const statusColor =
    status === 'Paid'
      ? '#059669'
      : status === 'Cancelled'
      ? '#dc2626'
      : '#d97706';
  const statusBg =
    status === 'Paid'
      ? '#ecfdf5'
      : status === 'Cancelled'
      ? '#fef2f2'
      : '#fffbeb';

  const itemRows = items
    .map((it, idx) => {
      const desc = escapeHtml(it.description || it.name || it.service || 'Dental Item');
      const qty = Number(it.qty || 1);
      const rate = Number(it.unitPrice ?? it.rate ?? it.price ?? 0);
      const amt = qty * rate;
      return `
        <tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td><strong>${desc}</strong>${it.category ? `<br><span style="font-size:10px;color:#64748b;">${escapeHtml(it.category)}</span>` : ''}</td>
          <td style="text-align:center;">${qty}</td>
          <td style="text-align:right;font-variant-numeric:tabular-nums;">${fmtMoney(rate)}</td>
          <td style="text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${fmtMoney(amt)}</td>
        </tr>`;
    })
    .join('');

  const payments = Array.isArray(inv.payments) ? inv.payments : [];
  const paymentRows = payments.length
    ? `
      <div style="margin-top:20px;">
        <p style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#475569;margin:0 0 6px;">Payment History</p>
        <table style="width:100%;border-collapse:collapse;font-size:11px;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
          <thead>
            <tr style="background:#f8fafc;color:#334155;">
              <th style="padding:7px 10px;text-align:left;border-bottom:1px solid #e2e8f0;">Date</th>
              <th style="padding:7px 10px;text-align:left;border-bottom:1px solid #e2e8f0;">Method</th>
              <th style="padding:7px 10px;text-align:left;border-bottom:1px solid #e2e8f0;">Reference / Note</th>
              <th style="padding:7px 10px;text-align:right;border-bottom:1px solid #e2e8f0;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${payments
              .map(
                (p) => `
              <tr>
                <td style="padding:6px 10px;border-bottom:1px solid #f1f5f9;">${escapeHtml(p.date || '')}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #f1f5f9;"><strong>${escapeHtml(p.method || 'Cash')}</strong></td>
                <td style="padding:6px 10px;border-bottom:1px solid #f1f5f9;color:#475569;">${escapeHtml(p.note || '—')}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;color:#059669;">${fmtMoney(p.amount)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`
    : '';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice-${escapeHtml(inv.id)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
      background: #f1f5f9;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #dbeafe;
      border-radius: 16px;
      padding: 36px 40px;
      box-shadow: 0 18px 40px -20px rgba(15, 23, 42, 0.25);
    }
    .items-table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12.5px; }
    .items-table th {
      background: #0b1c3d;
      color: #ffffff;
      padding: 10px 12px;
      font-size: 10.5px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .items-table td {
      padding: 11px 12px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
      vertical-align: top;
    }
    .items-table tr:nth-child(even) td { background: #f8fbff; }
    .toolbar {
      max-width: 780px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      border: 0;
      border-radius: 10px;
      padding: 10px 18px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-primary { background: linear-gradient(90deg, #0ea5e9, #2563eb); color: #fff; }
    .btn-close { background: #fff; color: #334155; border: 1px solid #cbd5e1; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { box-shadow: none; border: 0; padding: 0; max-width: 100%; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-close" onclick="window.close()">Close</button>
    <button class="btn btn-primary" onclick="window.print()">Print / Save PDF</button>
  </div>

  <div class="sheet">
    <!-- Clinic Header -->
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2.5px solid #0b1c3d;padding-bottom:18px;gap:20px;">
      <div style="display:flex;align-items:center;gap:14px;">
        <div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#0ea5e9,#2563eb);color:#fff;font-weight:900;font-size:20px;display:flex;align-items:center;justify-content:center;">ZX</div>
        <div>
          <h1 style="margin:0;font-size:21px;font-weight:900;color:#07142b;letter-spacing:-0.02em;">${escapeHtml(clinicName)}</h1>
          <p style="margin:2px 0 0;font-size:11.5px;font-weight:600;color:#475569;">${escapeHtml(clinicTagline)}</p>
          <p style="margin:3px 0 0;font-size:10.5px;color:#64748b;">${escapeHtml(clinicAddress)} · ${escapeHtml(clinicPhone)}</p>
          <p style="margin:2px 0 0;font-size:10px;font-family:monospace;color:#334155;">GSTIN: <strong>${escapeHtml(clinicGst)}</strong></p>
        </div>
      </div>

      <div style="text-align:right;">
        <p style="margin:0;font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#2563eb;">Tax Invoice / Receipt</p>
        <p style="margin:4px 0 0;font-size:20px;font-weight:900;font-family:monospace;color:#07142b;">${escapeHtml(inv.id)}</p>
        <p style="margin:3px 0 0;font-size:11.5px;color:#475569;">Date: <strong>${escapeHtml(inv.date || new Date().toISOString().slice(0, 10))}</strong></p>
        <span style="display:inline-block;margin-top:6px;padding:3px 10px;border-radius:999px;font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:${statusColor};background:${statusBg};border:1px solid ${statusColor}40;">
          ${escapeHtml(status)}
        </span>
      </div>
    </div>

    <!-- Bill To / Doctor Info -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:18px;padding:14px 16px;border-radius:12px;background:#f5f9ff;border:1px solid #dbeafe;">
      <div>
        <p style="margin:0;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">Billed To (Patient)</p>
        <p style="margin:4px 0 0;font-size:15px;font-weight:800;color:#061229;">${escapeHtml(inv.patientName || 'Patient')}</p>
        <p style="margin:2px 0 0;font-size:11.5px;color:#334155;">Patient ID: <strong style="font-family:monospace;">${escapeHtml(inv.patientId || '—')}</strong></p>
        ${inv.contact ? `<p style="margin:2px 0 0;font-size:11.5px;color:#334155;">Phone: ${escapeHtml(inv.contact)}</p>` : ''}
      </div>
      <div style="text-align:right;">
        <p style="margin:0;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">Consulting Doctor</p>
        <p style="margin:4px 0 0;font-size:14px;font-weight:800;color:#061229;">${escapeHtml(inv.doctorName || 'Dr. Aarav Sharma')}</p>
        <p style="margin:2px 0 0;font-size:11.5px;color:#334155;">Payment Mode: <strong>${escapeHtml(inv.paymentMethod || '—')}</strong></p>
      </div>
    </div>

    <!-- Itemized Table -->
    <table class="items-table">
      <thead>
        <tr>
          <th style="width:42px;text-align:center;">#</th>
          <th style="text-align:left;">Treatment / Medicine Description</th>
          <th style="width:64px;text-align:center;">Qty</th>
          <th style="width:110px;text-align:right;">Unit Rate</th>
          <th style="width:120px;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>

    <!-- Summary Totals -->
    <div style="display:flex;justify-content:flex-end;margin-top:20px;">
      <div style="width:280px;border:1px solid #dbeafe;border-radius:12px;overflow:hidden;font-size:12.5px;">
        <div style="display:flex;justify-content:space-between;padding:8px 14px;border-bottom:1px solid #f1f5f9;">
          <span style="color:#475569;">Subtotal</span>
          <strong style="font-variant-numeric:tabular-nums;">${fmtMoney(subtotal)}</strong>
        </div>
        ${discount > 0 ? `
        <div style="display:flex;justify-content:space-between;padding:8px 14px;border-bottom:1px solid #f1f5f9;">
          <span style="color:#475569;">Discount</span>
          <strong style="color:#dc2626;font-variant-numeric:tabular-nums;">-${fmtMoney(discount)}</strong>
        </div>` : ''}
        <div style="display:flex;justify-content:space-between;padding:10px 14px;background:#0b1c3d;color:#fff;font-size:14px;">
          <span style="font-weight:700;">Grand Total</span>
          <strong style="font-variant-numeric:tabular-nums;">${fmtMoney(grandTotal)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;padding:8px 14px;border-bottom:1px solid #f1f5f9;background:#ecfdf5;">
          <span style="color:#065f46;font-weight:600;">Amount Paid</span>
          <strong style="color:#059669;font-variant-numeric:tabular-nums;">${fmtMoney(paidAmount)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;padding:9px 14px;background:${balance > 0 ? '#fef2f2' : '#f8fafc'};">
          <span style="color:${balance > 0 ? '#991b1b' : '#475569'};font-weight:700;">Balance Due</span>
          <strong style="color:${balance > 0 ? '#dc2626' : '#0f172a'};font-variant-numeric:tabular-nums;">${fmtMoney(balance)}</strong>
        </div>
      </div>
    </div>

    ${paymentRows}

    <!-- Footer & Signature -->
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:34px;padding-top:16px;border-top:1.5px solid #e2e8f0;font-size:10.5px;color:#64748b;">
      <div>
        <p style="margin:0;font-weight:700;color:#334155;">Terms &amp; Thank You Note</p>
        <p style="margin:3px 0 0;">• Thank you for choosing ${escapeHtml(clinicName)}! Wishing you a healthy smile.</p>
        <p style="margin:2px 0 0;">• This is a computer-generated receipt and is valid without a wet stamp.</p>
      </div>
      <div style="text-align:center;min-width:150px;">
        <div style="height:28px;"></div>
        <div style="border-top:1px solid #94a3b8;padding-top:4px;font-weight:700;color:#0f172a;">Authorized Signatory</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=760');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
