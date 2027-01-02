import { useState, useRef, useEffect } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  FileJson,
  Printer,
  Copy,
  Check,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

function escapeCsv(val) {
  const s = val === null || val === undefined ? '' : String(val);
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Reusable Multi-Format Report Export Menu
 * Supports: PDF (Print View), CSV (UTF-8 BOM), Excel (.xls), JSON, and Copy to Clipboard.
 *
 * Props:
 * - title: string (e.g. "Revenue Report")
 * - filename: string (base filename without extension)
 * - columns: Array<{ key: string, label: string, format?: (val, row) => string }>
 * - rows: Array<object>
 */
export function ReportExportMenu({
  title = 'Report',
  filename = 'zhanx-report',
  columns = [],
  rows = [],
  label = 'Export Report',
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef(null);
  const { currentClinic, currentUser } = useApp() || {};

  const getRxBranding = () => {
    let saved = {};
    try {
      const raw = window.localStorage.getItem('dentaflow_rx_settings_v1');
      saved = raw ? JSON.parse(raw) : {};
    } catch {
      saved = {};
    }
    return {
      clinicName: saved.clinicName || currentClinic?.name || 'Dental Clinic',
      tagline: saved.tagline || currentClinic?.tagline || 'Multi-Specialty Dental Studio',
      address: saved.address || currentClinic?.address || currentClinic?.city || '',
      phone: saved.phone || currentClinic?.phone || '',
      email: saved.email || currentClinic?.email || '',
      accentColor: saved.accentColor || '#142B4A',
      logoUrl: saved.logoUrl || '',
      signatureUrl: saved.signatureUrl || currentUser?.signatureUrl || '',
      doctorName: currentUser?.name || 'Consulting Doctor',
      staffId: currentUser?.staffId || currentUser?.id || '',
    };
  };

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const getFormattedMatrix = () => {
    const headers = columns.map((c) => c.label);
    const body = rows.map((row) =>
      columns.map((c) => {
        const raw = row?.[c.key];
        return c.format ? c.format(raw, row) : raw ?? '';
      })
    );
    return { headers, body };
  };

  const exportCSV = () => {
    const { headers, body } = getFormattedMatrix();
    const csv = [
      headers.map(escapeCsv).join(','),
      ...body.map((r) => r.map(escapeCsv).join(',')),
    ].join('\r\n');
    // UTF-8 BOM so Excel renders ₹ and Tamil characters cleanly
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `${filename}.csv`);
    setOpen(false);
  };

  const exportExcel = () => {
    const { headers, body } = getFormattedMatrix();
    const thead = `<tr>${headers.map((h) => `<th style="background:#0b1c3d;color:#fff;padding:8px;border:1px solid #cbd5e1;">${h}</th>`).join('')}</tr>`;
    const tbody = body
      .map(
        (r) =>
          `<tr>${r
            .map((v) => `<td style="padding:6px 8px;border:1px solid #e2e8f0;">${String(v ?? '')}</td>`)
            .join('')}</tr>`
      )
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8" /><title>${title}</title></head><body><h2>${title}</h2><p>Exported: ${new Date().toLocaleString()}</p><table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px;">${thead}${tbody}</table></body></html>`;
    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    downloadBlob(blob, `${filename}.xls`);
    setOpen(false);
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify({ title, exportedAt: new Date().toISOString(), rows }, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    downloadBlob(blob, `${filename}.json`);
    setOpen(false);
  };

  const openPrintReport = () => {
    const { headers, body } = getFormattedMatrix();
    const b = getRxBranding();
    const contactLine = [b.address, b.phone, b.email].filter(Boolean).join(' · ');
    const win = window.open('', '_blank', 'width=980,height=760');
    if (!win) {
      window.print();
      setOpen(false);
      return;
    }
    const logoHtml = b.logoUrl
      ? `<img src="${b.logoUrl}" alt="${b.clinicName}" style="width:52px;height:52px;border-radius:12px;object-fit:cover;border:1px solid #e2e8f0;" />`
      : `<div style="width:52px;height:52px;border-radius:12px;background:${b.accentColor};color:#fff;font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;">Rx</div>`;
    const sigHtml = b.signatureUrl
      ? `<img src="${b.signatureUrl}" alt="Signature" style="max-height:42px;max-width:140px;object-fit:contain;" />`
      : `<span style="font-family:Georgia,serif;font-style:italic;font-weight:700;font-size:15px;color:#0f172a;">${b.doctorName.split(' ')[1] || b.doctorName}</span>`;
    const emptyRow = rows.length === 0
      ? `<tr><td colspan="${headers.length || 1}" style="text-align:center;padding:34px 16px;color:#64748b;font-style:italic;">No records found for the selected filter / period.</td></tr>`
      : body.map((r) => `<tr>${r.map((v) => `<td>${String(v ?? '')}</td>`).join('')}</tr>`).join('');

    win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>${b.clinicName} — ${title}</title>
      <style>
        * { box-sizing: border-box; }
        body { font-family: 'Segoe UI', 'Plus Jakarta Sans', Arial, sans-serif; color: #0f172a; background: #f1f5f9; margin: 0; padding: 28px; }
        .sheet { max-width: 920px; margin: 0 auto; background: #fff; border-radius: 18px; border: 1px solid #e2e8f0; padding: 32px 36px; box-shadow: 0 12px 30px rgba(15,23,42,0.08); }
        .letterhead { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2.5px solid ${b.accentColor}; padding-bottom: 16px; }
        .brand { display: flex; align-items: flex-start; gap: 14px; }
        .clinic-name { margin: 0; font-size: 20px; font-weight: 800; color: ${b.accentColor}; letter-spacing: -0.02em; }
        .tagline { margin: 2px 0 0; font-size: 12px; color: #475569; font-weight: 500; }
        .contact { margin: 3px 0 0; font-size: 10.5px; color: #64748b; }
        .doc-meta { text-align: right; font-size: 11px; color: #475569; line-height: 1.45; }
        .doc-name { font-weight: 800; font-size: 12.5px; color: #0f172a; }
        .report-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 16px; margin: 18px 0; }
        .report-title { margin: 0; font-size: 15px; font-weight: 800; color: #0f172a; }
        .report-sub { margin: 2px 0 0; font-size: 11px; color: #64748b; }
        .pill { background: ${b.accentColor}14; color: ${b.accentColor}; border: 1px solid ${b.accentColor}30; border-radius: 999px; padding: 4px 12px; font-size: 11px; font-weight: 700; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; border-radius: 10px; overflow: hidden; }
        th { background: ${b.accentColor}; color: #fff; text-align: left; padding: 10px 11px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
        td { border-bottom: 1px solid #e2e8f0; padding: 9px 11px; color: #1e293b; }
        tr:nth-child(even) td { background: #f8fafc; }
        .footer { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; border-top: 2px solid ${b.accentColor}; margin-top: 28px; padding-top: 14px; }
        .foot-note { font-size: 10px; color: #64748b; line-height: 1.5; }
        .sig-box { text-align: center; min-width: 160px; }
        .sig-line { border-top: 1px solid #64748b; margin-top: 4px; padding-top: 4px; font-size: 11px; font-weight: 700; color: #0f172a; }
        .sig-sub { font-size: 9.5px; color: #64748b; }
        .print-btn { background: ${b.accentColor}; color: #fff; border: 0; border-radius: 999px; padding: 8px 18px; font-weight: 700; font-size: 12px; cursor: pointer; }
        @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; border: none; padding: 18px; } .no-print { display: none !important; } }
      </style></head><body>
      <div class="sheet">
        <div class="letterhead">
          <div class="brand">
            ${logoHtml}
            <div>
              <h1 class="clinic-name">${b.clinicName}</h1>
              <p class="tagline">${b.tagline}</p>
              ${contactLine ? `<p class="contact">${contactLine}</p>` : ''}
            </div>
          </div>
          <div class="doc-meta">
            <div class="doc-name">${b.doctorName}</div>
            ${b.staffId ? `<div>ID: ${b.staffId}</div>` : ''}
            <div>${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
          </div>
        </div>
        <div class="report-bar">
          <div>
            <h2 class="report-title">${title}</h2>
            <p class="report-sub">Generated on ${new Date().toLocaleString('en-IN')}</p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="pill">${rows.length} record${rows.length === 1 ? '' : 's'}</span>
            <button class="print-btn no-print" onclick="window.print()">Print / Save PDF</button>
          </div>
        </div>
        <table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${emptyRow}</tbody></table>
        <div class="footer">
          <div class="foot-note">
            <strong>${b.clinicName}</strong><br/>
            Computer-generated report formatted to clinic letterhead standards.<br/>
            Confidential clinical &amp; operational document.
          </div>
          <div class="sig-box">
            <div style="height:42px;display:flex;align-items:flex-end;justify-content:center;">${sigHtml}</div>
            <div class="sig-line">${b.doctorName}</div>
            <div class="sig-sub">Authorized Signatory</div>
          </div>
        </div>
      </div>
      </body></html>`);
    win.document.close();
    setOpen(false);
  };

  const copySummary = async () => {
    const { headers, body } = getFormattedMatrix();
    const text = [headers.join('\t'), ...body.map((r) => r.join('\t'))].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3.5 py-2 text-xs font-bold text-blue-800 shadow-sm transition hover:border-blue-400 hover:bg-blue-50 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5 text-blue-600" />
        <span>{label}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-blue-100 bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.28)]">
          <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            View / Export Format
          </p>
          <button
            type="button"
            onClick={openPrintReport}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 cursor-pointer"
          >
            <Printer className="h-4 w-4 text-blue-600" /> Print / PDF View
          </button>
          <button
            type="button"
            onClick={exportCSV}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 cursor-pointer"
          >
            <FileText className="h-4 w-4 text-emerald-600" /> CSV Spreadsheet (.csv)
          </button>
          <button
            type="button"
            onClick={exportExcel}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-green-700" /> Excel Workbook (.xls)
          </button>
          <button
            type="button"
            onClick={exportJSON}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 cursor-pointer"
          >
            <FileJson className="h-4 w-4 text-amber-600" /> JSON Data (.json)
          </button>
          <div className="my-1 border-t border-slate-100" />
          <button
            type="button"
            onClick={copySummary}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" /> Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-600" /> Copy Table Data
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
