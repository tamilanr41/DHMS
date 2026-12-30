/**
 * DentFlow Super Admin API Client (PostgreSQL-backed Express API)
 */

const TOKEN_KEY = 'dentflow_admin_access_token';
const REFRESH_KEY = 'dentflow_admin_refresh_token';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export function getAdminTokens() {
  try {
    return {
      accessToken: localStorage.getItem(TOKEN_KEY) || '',
      refreshToken: localStorage.getItem(REFRESH_KEY) || '',
    };
  } catch {
    return { accessToken: '', refreshToken: '' };
  }
}

export function setAdminTokens({ accessToken, refreshToken }) {
  try {
    if (accessToken) localStorage.setItem(TOKEN_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  } catch {
    // ignore
  }
}

export function clearAdminTokens() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    // ignore
  }
}

async function tryRefresh() {
  const { refreshToken } = getAdminTokens();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${BASE_URL}/admin/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const json = await res.json();
    if (json?.accessToken) {
      setAdminTokens(json);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function adminApiRequest(path, { method = 'GET', body, auth = true, retry = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const { accessToken } = getAdminTokens();
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && auth && retry) {
    const refreshed = await tryRefresh();
    if (refreshed) return adminApiRequest(path, { method, body, auth, retry: false });
    clearAdminTokens();
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error?.message || `API error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return json;
}

export const adminAuthApi = {
  login: (email, password) =>
    adminApiRequest('/admin/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  me: () => adminApiRequest('/admin/auth/me'),
  logout: () => {
    const { refreshToken } = getAdminTokens();
    clearAdminTokens();
    return adminApiRequest('/admin/auth/logout', { method: 'POST', body: { refreshToken }, auth: false }).catch(() => ({ ok: true }));
  },
};

export const adminApi = {
  bootstrap: () => adminApiRequest('/admin/bootstrap'),
  getRequestDocuments: (id) => adminApiRequest(`/admin/requests/${id}/documents`),
  approveRequest: (id) => adminApiRequest(`/admin/requests/${id}/approve`, { method: 'POST' }),
  updateRequestStatus: (id, status, reason = '', data = {}) =>
    adminApiRequest(`/admin/requests/${id}/status`, { method: 'PUT', body: { status, reason, data } }),
  verifyRequestDocument: (requestId, docId, status, remarks = '') =>
    adminApiRequest(`/admin/requests/${requestId}/documents/${docId}`, { method: 'PUT', body: { status, remarks } }),
  updateClinic: (id, patch) => adminApiRequest(`/admin/clinics/${id}`, { method: 'PUT', body: patch }),
  createPlan: (data) => adminApiRequest('/admin/plans', { method: 'POST', body: data }),
  updatePlan: (id, patch) => adminApiRequest(`/admin/plans/${id}`, { method: 'PUT', body: patch }),
  deletePlan: (id) => adminApiRequest(`/admin/plans/${id}`, { method: 'DELETE' }),
  extendSubscription: (id, days = 14) =>
    adminApiRequest(`/admin/subscriptions/${id}/extend`, { method: 'POST', body: { days } }),
  renewSubscription: (id, planId, paymentMethod = 'UPI AutoPay') =>
    adminApiRequest(`/admin/subscriptions/${id}/renew`, { method: 'POST', body: { planId, paymentMethod } }),
  cancelSubscription: (id) => adminApiRequest(`/admin/subscriptions/${id}/cancel`, { method: 'POST' }),
  importTransactions: (records) =>
    adminApiRequest('/admin/transactions/import', { method: 'POST', body: { records } }),
  logImportExport: (payload) =>
    adminApiRequest('/admin/import-export-logs', { method: 'POST', body: payload }),
  replyTicket: (id, text, isInternal = false) =>
    adminApiRequest(`/admin/tickets/${id}/reply`, { method: 'POST', body: { text, isInternal } }),
  updateTicket: (id, patch) => adminApiRequest(`/admin/tickets/${id}`, { method: 'PUT', body: patch }),
  deleteTicket: (id) => adminApiRequest(`/admin/tickets/${id}`, { method: 'DELETE' }),
  createMember: (data) => adminApiRequest('/admin/members', { method: 'POST', body: data }),
  updateMember: (id, patch) => adminApiRequest(`/admin/members/${id}`, { method: 'PUT', body: patch }),
  deleteMember: (id) => adminApiRequest(`/admin/members/${id}`, { method: 'DELETE' }),
  updateProfile: (patch) => adminApiRequest('/admin/profile', { method: 'PUT', body: patch }),
  updateSettings: (patch) => adminApiRequest('/admin/settings', { method: 'PUT', body: patch }),
  getAuditLogs: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminApiRequest(`/admin/audit-logs${qs ? `?${qs}` : ''}`);
  },
  runExpiryCheck: () => adminApiRequest('/admin/subscriptions/run-expiry-check', { method: 'POST' }),
};
