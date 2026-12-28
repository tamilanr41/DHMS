export function exportToCSV(rows, columns, filename = 'export.csv') {
  if (!rows || rows.length === 0) return false;
  const headers = columns.map((c) => `"${String(c.label).replace(/"/g, '""')}"`).join(',');
  const lines = rows.map((row) =>
    columns
      .map((col) => {
        const raw = typeof col.accessor === 'function' ? col.accessor(row) : row[col.key];
        const val = raw === null || raw === undefined ? '' : String(raw);
        return `"${val.replace(/"/g, '""')}"`;
      })
      .join(',')
  );
  const csvContent = '\uFEFF' + [headers, ...lines].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
  return true;
}

export function exportToExcel(rows, columns, filename = 'report.xls') {
  if (!rows || rows.length === 0) return false;
  const headerCells = columns
    .map((c) => `<th style="background:#0B1930;color:#ffffff;padding:8px;border:1px solid #E7ECF2;">${escapeHtml(c.label)}</th>`)
    .join('');
  const bodyRows = rows
    .map((row) => {
      const cells = columns
        .map((col) => {
          const raw = typeof col.accessor === 'function' ? col.accessor(row) : row[col.key];
          return `<td style="padding:6px 8px;border:1px solid #E7ECF2;">${escapeHtml(raw ?? '')}</td>`;
        })
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1">
          <thead><tr>${headerCells}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </body>
    </html>
  `;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.xls') ? filename : `${filename}.xls`);
  return true;
}

export function exportToPrintablePDF(title, rows, columns) {
  if (!rows || rows.length === 0) return false;
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) return false;

  const headerCells = columns
    .map((c) => `<th style="text-align:left;padding:8px 10px;background:#0B1930;color:#fff;font-size:12px;">${escapeHtml(c.label)}</th>`)
    .join('');
  const bodyRows = rows
    .map((row) => {
      const cells = columns
        .map((col) => {
          const raw = typeof col.accessor === 'function' ? col.accessor(row) : row[col.key];
          return `<td style="padding:8px 10px;border-bottom:1px solid #E7ECF2;font-size:12px;color:#172B4D;">${escapeHtml(raw ?? '')}</td>`;
        })
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: Inter, system-ui, sans-serif; padding: 32px; color: #172B4D; }
          h1 { font-size: 20px; margin: 0 0 6px; color: #0B1930; }
          p { font-size: 12px; color: #8492A6; margin: 0 0 20px; }
          table { width: 100%; border-collapse: collapse; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <p>Generated from DentFlow SaaS Super Admin Dashboard (Demo Data) • ${new Date().toLocaleDateString('en-IN')}</p>
        <table>
          <thead><tr>${headerCells}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
  return true;
}

export function parseCSVText(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { headers: [], rows: [] };

  const parseLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = parseLine(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const values = parseLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    return obj;
  });
  return { headers, rows };
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(val) {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
