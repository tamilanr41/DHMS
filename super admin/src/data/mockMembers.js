export const PERMISSION_GROUPS = [
  {
    group: 'Clinic Management',
    key: 'clinics',
    permissions: [
      { key: 'clinics.view', label: 'View Clinics' },
      { key: 'clinics.approve', label: 'Approve Clinic Requests' },
      { key: 'clinics.reject', label: 'Reject Clinic Requests' },
      { key: 'clinics.edit', label: 'Edit Clinic Information' },
      { key: 'clinics.verifyDocs', label: 'Verify Documents' },
      { key: 'clinics.suspend', label: 'Suspend Clinics' },
    ],
  },
  {
    group: 'Subscription Management',
    key: 'subscriptions',
    permissions: [
      { key: 'subscriptions.view', label: 'View Subscriptions' },
      { key: 'subscriptions.createPlan', label: 'Create Subscription Plans' },
      { key: 'subscriptions.editPlan', label: 'Edit Subscription Plans' },
      { key: 'subscriptions.deletePlan', label: 'Delete Subscription Plans' },
      { key: 'subscriptions.renew', label: 'Manage Renewals' },
      { key: 'subscriptions.extendTrial', label: 'Extend Free Trials' },
    ],
  },
  {
    group: 'Revenue Management',
    key: 'revenue',
    permissions: [
      { key: 'revenue.view', label: 'View Revenue' },
      { key: 'revenue.transactions', label: 'View Transactions' },
      { key: 'revenue.reports', label: 'Download Reports' },
      { key: 'revenue.importExport', label: 'Import / Export Data' },
    ],
  },
  {
    group: 'Member Management',
    key: 'members',
    permissions: [
      { key: 'members.view', label: 'View Members' },
      { key: 'members.add', label: 'Add Members' },
      { key: 'members.edit', label: 'Edit Members' },
      { key: 'members.roles', label: 'Manage Roles' },
      { key: 'members.permissions', label: 'Assign Permissions' },
    ],
  },
  {
    group: 'Support Management',
    key: 'support',
    permissions: [
      { key: 'support.view', label: 'View Tickets' },
      { key: 'support.reply', label: 'Respond to Tickets' },
      { key: 'support.resolve', label: 'Resolve Tickets' },
      { key: 'support.delete', label: 'Delete Tickets' },
    ],
  },
  {
    group: 'Settings',
    key: 'settings',
    permissions: [
      { key: 'settings.view', label: 'View Settings' },
      { key: 'settings.profile', label: 'Edit Profile' },
      { key: 'settings.notifications', label: 'Manage Notifications' },
    ],
  },
];

export const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.key));

export const DEFAULT_SUPER_ADMIN_PERMISSIONS = ALL_PERMISSION_KEYS.reduce((acc, k) => {
  acc[k] = true;
  return acc;
}, {});

export const DEFAULT_ADMIN_PERMISSIONS = {
  'clinics.view': true,
  'clinics.approve': true,
  'clinics.reject': true,
  'clinics.edit': true,
  'clinics.verifyDocs': true,
  'clinics.suspend': false,
  'subscriptions.view': true,
  'subscriptions.createPlan': false,
  'subscriptions.editPlan': false,
  'subscriptions.deletePlan': false,
  'subscriptions.renew': true,
  'subscriptions.extendTrial': true,
  'revenue.view': true,
  'revenue.transactions': true,
  'revenue.reports': true,
  'revenue.importExport': false,
  'members.view': true,
  'members.add': false,
  'members.edit': false,
  'members.roles': false,
  'members.permissions': false,
  'support.view': true,
  'support.reply': true,
  'support.resolve': true,
  'support.delete': false,
  'settings.view': true,
  'settings.profile': true,
  'settings.notifications': true,
};

export const initialMembers = [
  {
    id: 'MEM-001',
    name: 'Dr. Arvind Krishnan',
    email: 'superadmin@dentflow.in',
    contact: '+91 98400 10001',
    role: 'Super Admin',
    joinedDate: '2025-11-01',
    status: 'Active',
    department: 'Platform Governance',
    permissions: { ...DEFAULT_SUPER_ADMIN_PERMISSIONS },
  },
  {
    id: 'MEM-002',
    name: 'Meera Iyer',
    email: 'admin@dentflow.in',
    contact: '+91 98201 20002',
    role: 'Admin',
    joinedDate: '2026-01-12',
    status: 'Active',
    department: 'Clinic Onboarding & Verification',
    permissions: { ...DEFAULT_ADMIN_PERMISSIONS },
  },
  {
    id: 'MEM-003',
    name: 'Rohan Deshpande',
    email: 'rohan@dentflow.in',
    contact: '+91 98111 30003',
    role: 'Admin',
    joinedDate: '2026-03-04',
    status: 'Active',
    department: 'Billing & Subscriptions',
    permissions: {
      ...DEFAULT_ADMIN_PERMISSIONS,
      'clinics.approve': false,
      'clinics.reject': false,
      'revenue.importExport': true,
    },
  },
  {
    id: 'MEM-004',
    name: 'Nandini Rao',
    email: 'nandini@dentflow.in',
    contact: '+91 98451 40004',
    role: 'Admin',
    joinedDate: '2026-05-19',
    status: 'Active',
    department: 'Support Operations',
    permissions: {
      ...DEFAULT_ADMIN_PERMISSIONS,
      'revenue.view': false,
      'revenue.transactions': false,
      'revenue.reports': false,
    },
  },
  {
    id: 'MEM-005',
    name: 'Vikramjit Gill',
    email: 'vikram@dentflow.in',
    contact: '+91 98140 50005',
    role: 'Admin',
    joinedDate: '2026-08-22',
    status: 'Inactive',
    department: 'Compliance & Audit',
    permissions: { ...DEFAULT_ADMIN_PERMISSIONS },
  },
];
