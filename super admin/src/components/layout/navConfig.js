import {
  LayoutDashboard,
  Building2,
  CreditCard,
  TrendingUp,
  Users,
  HeadphonesIcon,
  Settings,
} from 'lucide-react';

export const NAV_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    to: '/dashboard',
    permission: null,
  },
  {
    id: 'clinics',
    label: 'Clinic Management',
    icon: Building2,
    permission: 'clinics.view',
    children: [
      { label: 'Clinic Requests', to: '/clinics/requests', permission: 'clinics.view' },
      { label: 'All Clinics', to: '/clinics', permission: 'clinics.view', end: true },
    ],
  },
  {
    id: 'subscriptions',
    label: 'Subscription Management',
    icon: CreditCard,
    permission: 'subscriptions.view',
    children: [
      { label: 'Subscription Overview', to: '/subscriptions', permission: 'subscriptions.view', end: true },
      { label: 'Subscription Plans', to: '/subscriptions/plans', permission: 'subscriptions.view' },
      { label: 'Active Subscriptions', to: '/subscriptions/active', permission: 'subscriptions.view' },
    ],
  },
  {
    id: 'revenue',
    label: 'Revenue Management',
    icon: TrendingUp,
    permission: 'revenue.view',
    children: [
      { label: 'Revenue Overview', to: '/revenue', permission: 'revenue.view', end: true },
      { label: 'Transaction History', to: '/revenue/transactions', permission: 'revenue.transactions' },
    ],
  },
  {
    id: 'members',
    label: 'Member Management',
    icon: Users,
    permission: 'members.view',
    children: [
      { label: 'Total Members', to: '/members', permission: 'members.view', end: true },
      { label: 'Admin Management', to: '/members/admins', permission: 'members.view' },
      { label: 'Roles & Permissions', to: '/members/permissions', permission: 'members.permissions' },
    ],
  },
  {
    id: 'support',
    label: 'Support Management',
    icon: HeadphonesIcon,
    permission: 'support.view',
    children: [
      { label: 'Support Tickets', to: '/support/tickets', permission: 'support.view', end: true },
      { label: 'Queries', to: '/support/tickets?filter=open', permission: 'support.view' },
      { label: 'Resolved Tickets', to: '/support/tickets?filter=resolved', permission: 'support.view' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    permission: 'settings.view',
    children: [
      { label: 'My Profile', to: '/settings/profile', permission: 'settings.profile' },
      { label: 'Notifications', to: '/settings/notifications', permission: 'settings.notifications' },
      { label: 'Audit Logs', to: '/settings/audit-logs', permission: 'settings.view' },
      { label: 'Account Settings', to: '/settings/account', permission: 'settings.view' },
    ],
  },
];
