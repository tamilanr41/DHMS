/**
 * DentFlow Clinic API Client (PostgreSQL-backed Express API)
 */

const TOKEN_KEY = 'dentaflow_clinic_access_token';
const REFRESH_KEY = 'dentaflow_clinic_refresh_token';

export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  mode: 'live',
};

export function getClinicTokens() {
  try {
    return {
      accessToken: localStorage.getItem(TOKEN_KEY) || '',
      refreshToken: localStorage.getItem(REFRESH_KEY) || '',
    };
  } catch {
    return { accessToken: '', refreshToken: '' };
  }
}

export function setClinicTokens({ accessToken, refreshToken }) {
  try {
    if (accessToken) localStorage.setItem(TOKEN_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  } catch {
    // ignore storage errors
  }
}

export function clearClinicTokens() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    // ignore
  }
}

async function tryRefresh() {
  const { refreshToken } = getClinicTokens();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_CONFIG.baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const json = await res.json();
    if (json?.accessToken) {
      setClinicTokens(json);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function apiRequest(path, { method = 'GET', body, auth = true, retry = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const { accessToken } = getClinicTokens();
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && auth && retry) {
    const refreshed = await tryRefresh();
    if (refreshed) return apiRequest(path, { method, body, auth, retry: false });
    clearClinicTokens();
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error?.message || `API error (${res.status})`);
    err.status = res.status;
    err.code = json?.error?.code;
    throw err;
  }
  return json;
}

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

export const communicationService = {
  async sendWhatsApp({ recipientPhone, template, entityId }) {
    await delay(300);
    return {
      ok: true,
      simulated: true,
      channel: 'WhatsApp',
      entityId,
      recipient: recipientPhone,
      message: 'WhatsApp template prepared — ready for WhatsApp Business API webhook.',
      preview: template,
      timestamp: new Date().toISOString(),
    };
  },

  async sendEmail({ recipientEmail, subject, body, entityId }) {
    await delay(300);
    return {
      ok: true,
      simulated: true,
      channel: 'Email',
      entityId,
      recipient: recipientEmail,
      subject,
      message: 'Email draft prepared — ready for SMTP provider integration.',
      preview: body,
      timestamp: new Date().toISOString(),
    };
  },
};

export const exportService = {
  printDocument(title) {
    const prev = document.title;
    if (title) document.title = title;
    window.print();
    setTimeout(() => {
      document.title = prev;
    }, 300);
  },
};

export const authService = {
  login: (email, password) => apiRequest('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: payload, auth: false }),
  me: () => apiRequest('/auth/me'),
  logout: () => {
    const { refreshToken } = getClinicTokens();
    clearClinicTokens();
    return apiRequest('/auth/logout', { method: 'POST', body: { refreshToken }, auth: false }).catch(() => ({ ok: true }));
  },
};

export const clinicApi = {
  bootstrap: () => apiRequest('/clinic/bootstrap'),
  addBranch: (data) => apiRequest('/clinic/branches', { method: 'POST', body: data }),
  deleteBranch: (branchId) => apiRequest(`/clinic/branches/${branchId}`, { method: 'DELETE' }),
  createStaff: (data) => apiRequest('/clinic/staff', { method: 'POST', body: data }),
  approveRegistration: (id, payload = {}) => apiRequest(`/clinic/registrations/${id}/approve`, { method: 'POST', body: payload }),
  rejectRegistration: (id) => apiRequest(`/clinic/registrations/${id}/reject`, { method: 'POST' }),
  createPatient: (data) => apiRequest('/clinic/patients', { method: 'POST', body: data }),
  updatePatient: (id, data) => apiRequest(`/clinic/patients/${id}`, { method: 'PUT', body: data }),
  deletePatient: (id) => apiRequest(`/clinic/patients/${id}`, { method: 'DELETE' }),
  createAppointment: (data) => apiRequest('/clinic/appointments', { method: 'POST', body: data }),
  updateAppointment: (id, data) => apiRequest(`/clinic/appointments/${id}`, { method: 'PUT', body: data }),
  deleteAppointment: (id) => apiRequest(`/clinic/appointments/${id}`, { method: 'DELETE' }),
  saveDentalRecord: (data) => apiRequest('/clinic/dental-records', { method: 'POST', body: data }),
  createPrescription: (data) => apiRequest('/clinic/prescriptions', { method: 'POST', body: data }),
  updatePrescription: (id, data) => apiRequest(`/clinic/prescriptions/${id}`, { method: 'PUT', body: data }),
  deletePrescription: (id) => apiRequest(`/clinic/prescriptions/${id}`, { method: 'DELETE' }),
  createInvoice: (data) => apiRequest('/clinic/invoices', { method: 'POST', body: data }),
  updateInvoice: (id, data) => apiRequest(`/clinic/invoices/${id}`, { method: 'PUT', body: data }),
  recordPayment: (id, payment) => apiRequest(`/clinic/invoices/${id}/payments`, { method: 'POST', body: payment }),
  createProduct: (data) => apiRequest('/clinic/inventory', { method: 'POST', body: data }),
  updateProduct: (id, data) => apiRequest(`/clinic/inventory/${id}`, { method: 'PUT', body: data }),
  deleteProduct: (id) => apiRequest(`/clinic/inventory/${id}`, { method: 'DELETE' }),
  getLabOrders: () => apiRequest('/clinic/lab-orders'),
  createLabOrder: (data) => apiRequest('/clinic/lab-orders', { method: 'POST', body: data }),
  updateLabOrder: (id, data) => apiRequest(`/clinic/lab-orders/${id}`, { method: 'PATCH', body: data }),
  deleteLabOrder: (id) => apiRequest(`/clinic/lab-orders/${id}`, { method: 'DELETE' }),
  updateStaff: (id, data) => apiRequest(`/clinic/staff/${id}`, { method: 'PUT', body: data }),
  updateRolePermissions: (role, permissions) => apiRequest(`/clinic/roles/${role}/permissions`, { method: 'PUT', body: { permissions } }),
  approveRegistration: (id) => apiRequest(`/clinic/registrations/${id}/approve`, { method: 'POST' }),
  rejectRegistration: (id) => apiRequest(`/clinic/registrations/${id}/reject`, { method: 'POST' }),
  getSupportTickets: () => apiRequest('/clinic/support-tickets'),
  createSupportTicket: (data) => apiRequest('/clinic/support-tickets', { method: 'POST', body: data }),
  markNotificationRead: (id) => apiRequest(`/clinic/notifications/${id}/read`, { method: 'PUT' }),
  markAllNotificationsRead: () => apiRequest('/clinic/notifications/read-all', { method: 'PUT' }),
};

export const whatsappApi = {
  status: () => apiRequest('/whatsapp/status'),
  logs: () => apiRequest('/whatsapp/logs'),
  send: (payload) => apiRequest('/whatsapp/send', { method: 'POST', body: payload }),
};

export const backupApi = {
  list: () => apiRequest('/backups'),
  create: (payload = {}) => apiRequest('/backups/create', { method: 'POST', body: payload }),
  downloadUrl: (id) => `${API_CONFIG.baseUrl}/backups/${id}/download`,
  async download(id, filename = `zhanx-backup-${id}.json`) {
    const { accessToken } = getClinicTokens();
    const res = await fetch(`${API_CONFIG.baseUrl}/backups/${id}/download`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (!res.ok) throw new Error('Failed to download backup');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
