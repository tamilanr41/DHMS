export const MODULES = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'Daily overview, KPIs, and analytics',
    actions: ['view'],
  },
  {
    key: 'appointments',
    label: 'Appointments',
    description: 'Calendar scheduling, booking, rescheduling, and status tracking',
    actions: ['view', 'add', 'edit', 'delete', 'cancel'],
  },
  {
    key: 'patients',
    label: 'Patients',
    description: 'Patient registry, profiles, and medical histories',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'prescriptions',
    label: 'Prescriptions',
    description: 'Clinical prescriptions, medicines, and printable templates',
    actions: ['view', 'add', 'edit'],
  },
  {
    key: 'billing',
    label: 'Invoices & Billing',
    description: 'Invoices, payment recording, cancellations, and exports',
    actions: ['view', 'add', 'edit', 'cancel', 'export'],
  },
  {
    key: 'revenue',
    label: 'Revenue Management',
    description: 'Revenue trends, payment breakdowns, and billing analytics',
    actions: ['view', 'export'],
  },
  {
    key: 'doctors',
    label: 'Doctors',
    description: 'Doctor & staff directory, registration approvals, and status',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'inventory',
    label: 'Inventory Management',
    description: 'Dental supplies, stock alerts, and expiry tracking',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'reports',
    label: 'Reports',
    description: 'Cross-module reports with CSV and PDF exports',
    actions: ['view', 'export'],
  },
  {
    key: 'roles',
    label: 'Roles & Permissions',
    description: 'Role defaults, individual overrides, and audit logs',
    actions: ['view', 'manage'],
  },
  {
    key: 'subscriptions',
    label: 'Subscription Management',
    description: 'Clinic plan, UPI payment requests, and verification',
    actions: ['view', 'manage'],
  },
  {
    key: 'settings',
    label: 'Profile & Settings',
    description: 'Personal profile, password, and notification preferences',
    actions: ['view', 'edit'],
  },
];

export const ALL_ACTIONS = [
  { key: 'view', label: 'View' },
  { key: 'add', label: 'Add' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
  { key: 'cancel', label: 'Cancel' },
  { key: 'export', label: 'Export' },
  { key: 'manage', label: 'Manage' },
];

export const DEFAULT_ROLE_PERMISSIONS = {
  doctor: {
    dashboard: { view: true },
    appointments: { view: true, add: true, edit: true, delete: false, cancel: false },
    patients: { view: true, add: false, edit: false, delete: false },
    prescriptions: { view: true, add: true, edit: true },
    billing: { view: true, add: false, edit: false, cancel: false, export: false },
    revenue: { view: true, export: false },
    doctors: { view: true, add: false, edit: false, delete: false },
    inventory: { view: false, add: false, edit: false, delete: false },
    reports: { view: true, export: false },
    roles: { view: false, manage: false },
    subscriptions: { view: false, manage: false },
    settings: { view: true, edit: true },
  },
  receptionist: {
    dashboard: { view: true },
    appointments: { view: true, add: true, edit: true, delete: false, cancel: true },
    patients: { view: true, add: true, edit: true, delete: false },
    prescriptions: { view: true, add: false, edit: false },
    billing: { view: true, add: true, edit: true, cancel: false, export: false },
    revenue: { view: true, export: false },
    doctors: { view: true, add: false, edit: false, delete: false },
    inventory: { view: true, add: true, edit: true, delete: false },
    reports: { view: false, export: false },
    roles: { view: false, manage: false },
    subscriptions: { view: false, manage: false },
    settings: { view: true, edit: true },
  },
};

export const FULL_ADMIN_PERMISSIONS = MODULES.reduce((acc, mod) => {
  acc[mod.key] = mod.actions.reduce((aAcc, act) => {
    aAcc[act] = true;
    return aAcc;
  }, {});
  return acc;
}, {});

export function clonePermissions(perms) {
  return JSON.parse(JSON.stringify(perms || {}));
}

export function getEffectivePermissions(user, rolePermissions) {
  if (!user) return {};
  const roleKey = String(user.role || '').trim().toLowerCase();
  if (user.isClinicAdmin || roleKey === 'clinic admin' || roleKey === 'admin' || roleKey === 'owner') {
    return FULL_ADMIN_PERMISSIONS;
  }
  if (user.customPermissions && Object.keys(user.customPermissions).length > 0) {
    return user.customPermissions;
  }
  return (
    rolePermissions?.[user.role] ||
    rolePermissions?.[roleKey] ||
    DEFAULT_ROLE_PERMISSIONS[roleKey] ||
    {}
  );
}

export function hasPermission(user, rolePermissions, moduleKey, action = 'view') {
  if (!user || user.status !== 'Active') return false;
  const roleKey = String(user.role || '').trim().toLowerCase();
  if (user.isClinicAdmin || roleKey === 'clinic admin' || roleKey === 'admin' || roleKey === 'owner') {
    return true;
  }
  const effective = getEffectivePermissions(user, rolePermissions);
  return Boolean(effective?.[moduleKey]?.[action]);
}

export function countEnabledPermissions(perms) {
  if (!perms) return 0;
  let count = 0;
  Object.values(perms).forEach((modPerms) => {
    Object.values(modPerms || {}).forEach((val) => {
      if (val) count += 1;
    });
  });
  return count;
}

export function countTotalPossiblePermissions() {
  return MODULES.reduce((sum, m) => sum + m.actions.length, 0);
}

export function canGrantPermission(actorPerms, moduleKey, action) {
  return Boolean(actorPerms?.[moduleKey]?.[action]);
}
