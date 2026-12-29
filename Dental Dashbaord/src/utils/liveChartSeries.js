/**
 * Live Chart Series Calculators
 * Computes 100% REAL chart data directly from PostgreSQL appointments & invoices
 * (zero fake/hardcoded numbers!).
 */

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function getInvoiceAmount(inv) {
  if (!inv || inv.status === 'Cancelled') return 0;
  return Number(inv.paidAmount ?? inv.paid ?? 0) || 0;
}

function getDateBuckets(range = 'monthly') {
  const now = new Date();
  const buckets = [];

  if (range === 'daily') {
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = isoDate(d);
      buckets.push({
        label: i === 0 ? 'TODAY' : DAY_NAMES[d.getDay()],
        match: (dateStr) => String(dateStr || '').slice(0, 10) === key,
      });
    }
    return buckets;
  }

  if (range === 'weekly') {
    for (let w = 3; w >= 0; w -= 1) {
      const end = new Date(now);
      end.setDate(now.getDate() - w * 7);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      const startIso = isoDate(start);
      const endIso = isoDate(end);
      buckets.push({
        label: w === 0 ? 'THIS WK' : `WK -${w}`,
        match: (dateStr) => {
          const s = String(dateStr || '').slice(0, 10);
          return Boolean(s && s >= startIso && s <= endIso);
        },
      });
    }
    return buckets;
  }

  if (range === 'yearly') {
    const year = now.getFullYear();
    for (let y = year - 4; y <= year; y += 1) {
      const ys = String(y);
      buckets.push({
        label: ys,
        match: (dateStr) => String(dateStr || '').startsWith(ys),
      });
    }
    return buckets;
  }

  // Default: monthly (last 6 months)
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.push({
      label: MONTH_NAMES[d.getMonth()],
      match: (dateStr) => String(dateStr || '').startsWith(prefix),
    });
  }
  return buckets;
}

export function buildLiveAppointmentSeries(appointments = [], range = 'monthly') {
  const buckets = getDateBuckets(range);
  const valid = appointments.filter((a) => a && a.status !== 'Cancelled');
  return buckets.map((b) => ({
    label: b.label,
    appointments: valid.filter((a) => b.match(a.date)).length,
  }));
}

export function buildLiveRevenueSeries(invoices = [], range = 'monthly') {
  const buckets = getDateBuckets(range);
  const valid = invoices.filter((i) => i && i.status !== 'Cancelled');
  return buckets.map((b) => ({
    label: b.label,
    revenue: valid.reduce((sum, inv) => (b.match(inv.date) ? sum + getInvoiceAmount(inv) : sum), 0),
  }));
}
