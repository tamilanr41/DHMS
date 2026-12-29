function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printSaasTaxInvoice(txn, gstPct = 18) {
  if (!txn) return;
  const total = Number(txn.amount || 0);
  const taxable = Math.round((total / (1 + gstPct / 100)) * 100) / 100;
  const gstTotal = Math.round((total - taxable) * 100) / 100;
  const cgst = Math.round((gstTotal / 2) * 100) / 100;
  const sgst = Math.round((gstTotal - cgst) * 100) / 100;

  const win = window.open('', '_blank', 'width=860,height=900');
  if (!win) return;

  win.document.write(`<!doctype html>
<html>
<head>
  <title>Tax Invoice - ${esc(txn.invoiceNo || txn.id)}</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; }
    body { margin: 0; padding: 32px; color: #0b1930; background: #fff; }
    .sheet { max-width: 780px; margin: 0 auto; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 32px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0b1930; padding-bottom: 18px; }
    .brand h1 { margin: 0; font-size: 24px; letter-spacing: -0.02em; color: #0b1930; }
    .brand p { margin: 4px 0 0; font-size: 12px; color: #475569; }
    .meta { text-align: right; font-size: 12px; color: #334155; }
    .meta strong { color: #0b1930; }
    .grid { display: flex; justify-content: space-between; margin: 22px 0; font-size: 13px; gap: 20px; }
    .box { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; }
    .box .lbl { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th { background: #0b1930; color: #fff; padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { border-bottom: 1px solid #e2e8f0; padding: 12px; }
    .num { text-align: right; }
    .totals { width: 300px; margin-left: auto; margin-top: 18px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .totals .grand { border-top: 2px solid #0b1930; margin-top: 6px; padding-top: 10px; font-size: 16px; font-weight: 800; }
    .footer { margin-top: 32px; padding-top: 14px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; }
    @media print { body { padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div class="brand">
        <h1>ZNS SOLUTION</h1>
        <p>ZhanX DentalCare SaaS Platform · Enterprise Cloud Software</p>
        <p>Chennai, Tamil Nadu, India · support@dentflow.in</p>
      </div>
      <div class="meta">
        <div style="font-size:16px;font-weight:800;color:#2563eb;margin-bottom:6px;">TAX INVOICE</div>
        <div>Invoice No: <strong>${esc(txn.invoiceNo || txn.id)}</strong></div>
        <div>Transaction ID: <strong>${esc(txn.id)}</strong></div>
        <div>Date: <strong>${esc(txn.paymentDate || txn.date || '')}</strong></div>
        <div>Status: <strong>${esc(txn.status || 'Successful')}</strong></div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div class="lbl">Billed To</div>
        <div style="font-weight:700;font-size:14px;">${esc(txn.clinicName || 'Dental Clinic')}</div>
        <div style="color:#475569;margin-top:2px;">Clinic ID: ${esc(txn.clinicId || '—')}</div>
      </div>
      <div class="box">
        <div class="lbl">Payment Details</div>
        <div>Method: <strong>${esc(txn.paymentMethod || 'UPI')}</strong></div>
        <div style="color:#475569;margin-top:2px;">SAC Code: 998314 (SaaS Subscription)</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Plan</th>
          <th class="num">Taxable Value</th>
          <th class="num">GST (${gstPct}%)</th>
          <th class="num">Total (INR)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>ZhanX DentalCare Cloud Subscription</td>
          <td>${esc(txn.planName || 'Subscription')}</td>
          <td class="num">₹${taxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          <td class="num">₹${gstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          <td class="num"><strong>₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="totals">
      <div><span>Subtotal (Taxable)</span><span>₹${taxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>
      <div><span>CGST (${gstPct / 2}%)</span><span>₹${cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>
      <div><span>SGST (${gstPct / 2}%)</span><span>₹${sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>
      <div class="grand"><span>Total Paid</span><span>₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>
    </div>

    <div class="footer">
      <div>This is a computer-generated tax invoice issued by ZNS Solution.</div>
      <div><strong>Authorized Signatory — ZNS Solution</strong></div>
    </div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
