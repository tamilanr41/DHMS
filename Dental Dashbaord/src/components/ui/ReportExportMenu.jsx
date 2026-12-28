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
    const win = window.open('', '_blank', 'width=980,height=720');
    if (!win) {
      window.print();
      setOpen(false);
      return;
    }
    win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>${title}</title>
      <style>
        body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0f172a; padding: 28px; }
        h1 { margin: 0 0 4px; font-size: 22px; color: #07142b; }
        p { margin: 0 0 18px; font-size: 12px; color: #475569; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { background: #0b1c3d; color: #fff; text-align: left; padding: 9px 10px; }
        td { border-bottom: 1px solid #dbeafe; padding: 8px 10px; color: #1e293b; }
        tr:nth-child(even) td { background: #f5f9ff; }
        @media print { .no-print { display: none; } }
      </style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div><h1>ZhanX DentalCare — ${title}</h1><p>Generated on ${new Date().toLocaleString()} · ${rows.length} records</p></div>
        <button class="no-print" onclick="window.print()" style="background:#2563eb;color:#fff;border:0;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer;">Print / Save PDF</button>
      </div>
      <table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${body.map((r) => `<tr>${r.map((v) => `<td>${String(v ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table>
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
