export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function formatCurrency(amount, currency = 'INR') {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDate(dateStr, options = {}) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  });
}

export function formatTime12h(timeStr) {
  if (!timeStr) return '—';
  const [hStr, mStr] = timeStr.split(':');
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${mStr || '00'} ${suffix}`;
}

export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function getInitials(name = '') {
  return name
    .replace(/^Dr\.\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('');
}

export function generateId(prefix, existingList = [], key = 'id') {
  const safePrefix = String(prefix || 'ID').toUpperCase();
  const escaped = safePrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const seqRegex = new RegExp(`^${escaped}-(\\d{1,5})$`, 'i');

  let maxNum = 0;
  existingList.forEach((item) => {
    const val = String(item?.[key] || '').trim();
    const match = val.match(seqRegex);
    if (match) {
      const n = parseInt(match[1], 10);
      // Ignore legacy year-repeated corrupted IDs like PAT-262626104
      if (Number.isFinite(n) && n < 20000 && n > maxNum) {
        maxNum = n;
      }
    }
  });

  return `${safePrefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export function todayISO() {
  return new Date().toISOString().split('T')[0];
}

export function daysUntil(dateStr) {
  if (!dateStr) return Infinity;
  const target = new Date(dateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export function exportToCSV(filename, columns, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const body = rows.map((row) =>
    columns
      .map((c) => escapeCell(typeof c.value === 'function' ? c.value(row) : row[c.key]))
      .join(',')
  );
  const csv = [header, ...body].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getStatusVariant(status) {
  const map = {
    Active: 'success',
    Completed: 'success',
    Paid: 'success',
    Approved: 'success',
    'In Stock': 'success',
    Verified: 'success',
    Scheduled: 'info',
    'In Consultation': 'info',
    'In Progress': 'info',
    Planned: 'info',
    Waiting: 'warning',
    'Partially Paid': 'warning',
    Pending: 'warning',
    'Pending Approval': 'warning',
    'Pending Verification': 'warning',
    'Low Stock': 'warning',
    'Expiring Soon': 'warning',
    Cancelled: 'error',
    Rejected: 'error',
    'No Show': 'error',
    'Out of Stock': 'error',
    Expired: 'error',
    Inactive: 'neutral',
    Deactivated: 'neutral',
  };
  return map[status] || 'neutral';
}

export function buildWhatsAppTemplate(type, payload) {
  if (type === 'prescription') {
    const meds = (payload.medicines || [])
      .map((m, i) => `${i + 1}. ${m.name} — ${m.dosage}, ${m.frequency} for ${m.duration}`)
      .join('\n');
    return `Hello ${payload.patientName},\n\nYour dental prescription (${payload.id}) from ${payload.clinicName} is ready.\nDoctor: ${payload.doctorName}\nDiagnosis: ${payload.diagnosis}\n\nMedications:\n${meds}\n\nNotes: ${payload.notes || 'Follow dosage strictly.'}\n\nGet well soon!`;
  }
  if (type === 'invoice') {
    return `Hello ${payload.patientName},\n\nInvoice ${payload.id} from ${payload.clinicName}\nDate: ${formatDate(payload.date)}\nTotal Amount: ${formatCurrency(payload.totalAmount)}\nPaid: ${formatCurrency(payload.paidAmount)}\nBalance Due: ${formatCurrency(payload.totalAmount - payload.paidAmount)}\nStatus: ${payload.status}\n\nThank you for visiting ${payload.clinicName}.`;
  }
  if (type === 'appointment') {
    return `Hello ${payload.patientName},\n\nAppointment Reminder from ${payload.clinicName}\nID: ${payload.id}\nDoctor: ${payload.doctorName}\nDate: ${formatDate(payload.date)}\nTime: ${formatTime12h(payload.time)}\nType: ${payload.type}\n\nPlease arrive 10 minutes early.`;
  }
  if (type === 'subscription') {
    return `Subscription Invoice ${payload.invoiceId}\nClinic: ${payload.clinicName}\nPlan: ${payload.planName}\nAmount Paid: ${formatCurrency(payload.amount)}\nStatus: ${payload.status}\nValid Until: ${formatDate(payload.expiryDate)}\n\nThank you for choosing DentaFlow SaaS.`;
  }
  return '';
}

export function getProductStockStatus(product) {
  const days = daysUntil(product.expiryDate);
  if (days < 0) return 'Expired';
  if (Number(product.stock) <= 0) return 'Out of Stock';
  if (days <= 45) return 'Expiring Soon';
  if (Number(product.stock) <= (Number(product.lowStockThreshold) || 15)) return 'Low Stock';
  return 'In Stock';
}
