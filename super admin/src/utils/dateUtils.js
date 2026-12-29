export function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

export const REFERENCE_TODAY = getTodayISO();

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + Number(days));
  return d.toISOString().split('T')[0];
}

export function addMonths(dateStr, months) {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + Number(months));
  return d.toISOString().split('T')[0];
}

export function getRemainingDays(expiryDateStr, fromDateStr = REFERENCE_TODAY) {
  if (!expiryDateStr) return 0;
  const exp = new Date(expiryDateStr);
  const now = new Date(fromDateStr);
  const diffMs = exp.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getDaysSinceExpiry(expiryDateStr, fromDateStr = REFERENCE_TODAY) {
  const rem = getRemainingDays(expiryDateStr, fromDateStr);
  return rem < 0 ? Math.abs(rem) : 0;
}

export function isWithinDateRange(dateStr, startDate, endDate) {
  if (!dateStr) return true;
  if (startDate && dateStr < startDate) return false;
  if (endDate && dateStr > endDate) return false;
  return true;
}
