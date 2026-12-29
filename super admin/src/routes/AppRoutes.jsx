import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { PermissionRoute } from './PermissionRoute';

// Auth (2 screens)
import { Login } from '../pages/auth/Login';
import { ForgotPassword } from '../pages/auth/ForgotPassword';

// Dashboard (1 screen)
import { DashboardOverview } from '../pages/dashboard/DashboardOverview';

// Clinics (4 screens)
import { ClinicRequests } from '../pages/clinics/ClinicRequests';
import { ClinicRequestDetails } from '../pages/clinics/ClinicRequestDetails';
import { AllClinics } from '../pages/clinics/AllClinics';
import { ClinicProfile } from '../pages/clinics/ClinicProfile';

// Subscriptions (5 screens)
import { SubscriptionOverview } from '../pages/subscriptions/SubscriptionOverview';
import { SubscriptionPlans } from '../pages/subscriptions/SubscriptionPlans';
import { CreatePlan } from '../pages/subscriptions/CreatePlan';
import { EditPlan } from '../pages/subscriptions/EditPlan';
import { ActiveSubscriptions } from '../pages/subscriptions/ActiveSubscriptions';

// Revenue (3 screens)
import { RevenueOverview } from '../pages/revenue/RevenueOverview';
import { TransactionHistory } from '../pages/revenue/TransactionHistory';
import { TransactionDetails } from '../pages/revenue/TransactionDetails';

// Members (3 screens)
import { TotalMembers } from '../pages/members/TotalMembers';
import { AdminManagement } from '../pages/members/AdminManagement';
import { RolesPermissions } from '../pages/members/RolesPermissions';

// Support (2 screens)
import { SupportTickets } from '../pages/support/SupportTickets';
import { TicketDetails } from '../pages/support/TicketDetails';

// Settings (3 screens)
import { ProfileSettings } from '../pages/settings/ProfileSettings';
import { NotificationSettings } from '../pages/settings/NotificationSettings';
import { AccountSettings } from '../pages/settings/AccountSettings';
import { AuditLogsPage } from '../pages/settings/AuditLogsPage';

function Guard({ permission, children }) {
  return (
    <ProtectedRoute>
      <PermissionRoute permission={permission}>{children}</PermissionRoute>
    </ProtectedRoute>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      {/* Root redirect */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* Dashboard */}
      <Route path="/dashboard" element={<Guard><DashboardOverview /></Guard>} />

      {/* Clinic Management */}
      <Route path="/clinics/requests" element={<Guard permission="clinics.view"><ClinicRequests /></Guard>} />
      <Route path="/clinics/requests/:id" element={<Guard permission="clinics.view"><ClinicRequestDetails /></Guard>} />
      <Route path="/clinics" element={<Guard permission="clinics.view"><AllClinics /></Guard>} />
      <Route path="/clinics/:id" element={<Guard permission="clinics.view"><ClinicProfile /></Guard>} />

      {/* Subscription Management */}
      <Route path="/subscriptions" element={<Guard permission="subscriptions.view"><SubscriptionOverview /></Guard>} />
      <Route path="/subscriptions/plans" element={<Guard permission="subscriptions.view"><SubscriptionPlans /></Guard>} />
      <Route path="/subscriptions/plans/create" element={<Guard permission="subscriptions.createPlan"><CreatePlan /></Guard>} />
      <Route path="/subscriptions/plans/:id/edit" element={<Guard permission="subscriptions.editPlan"><EditPlan /></Guard>} />
      <Route path="/subscriptions/active" element={<Guard permission="subscriptions.view"><ActiveSubscriptions /></Guard>} />

      {/* Revenue Management */}
      <Route path="/revenue" element={<Guard permission="revenue.view"><RevenueOverview /></Guard>} />
      <Route path="/revenue/transactions" element={<Guard permission="revenue.transactions"><TransactionHistory /></Guard>} />
      <Route path="/revenue/transactions/:id" element={<Guard permission="revenue.transactions"><TransactionDetails /></Guard>} />

      {/* Member Management */}
      <Route path="/members" element={<Guard permission="members.view"><TotalMembers /></Guard>} />
      <Route path="/members/admins" element={<Guard permission="members.view"><AdminManagement /></Guard>} />
      <Route path="/members/permissions" element={<Guard permission="members.permissions"><RolesPermissions /></Guard>} />

      {/* Support Management */}
      <Route path="/support/tickets" element={<Guard permission="support.view"><SupportTickets /></Guard>} />
      <Route path="/support/tickets/:id" element={<Guard permission="support.view"><TicketDetails /></Guard>} />

      {/* Settings */}
      <Route path="/settings/profile" element={<Guard permission="settings.profile"><ProfileSettings /></Guard>} />
      <Route path="/settings/notifications" element={<Guard permission="settings.notifications"><NotificationSettings /></Guard>} />
      <Route path="/settings/audit-logs" element={<Guard permission="settings.view"><AuditLogsPage /></Guard>} />
      <Route path="/settings/account" element={<Guard permission="settings.view"><AccountSettings /></Guard>} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
