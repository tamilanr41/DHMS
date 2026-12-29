import { Component, useEffect, useState } from 'react';
import { ZhaWaterLoader } from './components/ui/ZhaWaterLoader';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { ToastContainer } from './components/ui';

import { LoginPage } from './pages/auth/LoginPage';
import { SignUpPage } from './pages/auth/SignUpPage';
import { RegisterClinicPage } from './pages/auth/RegisterClinicPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { AppointmentsPage } from './pages/appointments/AppointmentsPage';
import { FollowUpPlansPage } from './pages/FollowUpPlansPage/FollowUpPlansPage';
import { PatientsPage } from './pages/patients/PatientsPage';
import { PatientProfilePage } from './pages/patients/PatientProfilePage';
import { ConsultationPage } from './pages/consultation/ConsultationPage';
import { PrescriptionsPage } from './pages/prescriptions/PrescriptionsPage';
import { BillingPage } from './pages/billing/BillingPage';
import { RevenuePage } from './pages/revenue/RevenuePage';
import { DoctorsPage } from './pages/doctors/DoctorsPage';
import { InventoryPage } from './pages/inventory/InventoryPage';
import { RolesPermissionsPage } from './pages/roles-permissions/RolesPermissionsPage';
import { SubscriptionsPage } from './pages/subscriptions/SubscriptionsPage';

import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import ClinicSupportTickets from './pages/Support ticket/support ticket.jsx';
import { WhatsAppPage } from './pages/whatsapp/WhatsAppPage';
import { BackupsPage } from './pages/backups/BackupsPage';

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="m-6 rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
          <h2 className="text-base font-bold">Page failed to render</h2>
          <pre className="mt-2 whitespace-pre-wrap text-xs">
            {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

function hasAddBranchDraft() {
  try {
    const raw = localStorage.getItem('dentaflow_add_branch_draft_v1');
    if (!raw) return false;
    return Boolean(JSON.parse(raw)?.addBranchMode);
  } catch {
    return false;
  }
}

function AppRoutes() {
  const { currentUser, toasts, dismissToast } = useApp();
  const addBranchActive = hasAddBranchDraft();

  return (
    <>
      <Routes>
        {/* Public Auth Routes */}
        <Route
          path="/login"
          element={currentUser && !addBranchActive ? <Navigate to="/dashboard" replace /> : <LoginPage />}
        />
        <Route path="/register-clinic" element={<RegisterClinicPage />} />
        <Route
          path="/signup"
          element={
            <ProtectedRoute allowAddBranch>
              <SignUpPage />
            </ProtectedRoute>
          }
        />

        {/* Protected Clinic Shell */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<ProtectedRoute moduleKey="dashboard"><DashboardPage /></ProtectedRoute>} />
          <Route path="appointments" element={<ProtectedRoute moduleKey="appointments"><AppointmentsPage /></ProtectedRoute>} />
          <Route path="follow-ups" element={<ProtectedRoute moduleKey="appointments"><FollowUpPlansPage /></ProtectedRoute>} />
          <Route path="patients" element={<ProtectedRoute moduleKey="patients"><PatientsPage /></ProtectedRoute>} />
          <Route
            path="patients/:patientId"
            element={
              <ProtectedRoute moduleKey="patients">
                <RouteErrorBoundary>
                  <PatientProfilePage />
                </RouteErrorBoundary>
              </ProtectedRoute>
            }
          />
          <Route path="consultation" element={<ProtectedRoute moduleKey="patients"><ConsultationPage /></ProtectedRoute>} />
          <Route path="consultation/:patientId" element={<ProtectedRoute moduleKey="patients"><ConsultationPage /></ProtectedRoute>} />
          <Route path="prescriptions" element={<ProtectedRoute moduleKey="prescriptions"><PrescriptionsPage /></ProtectedRoute>} />
          <Route path="billing" element={<ProtectedRoute moduleKey="billing"><BillingPage /></ProtectedRoute>} />
          <Route path="revenue" element={<ProtectedRoute moduleKey="revenue"><RevenuePage /></ProtectedRoute>} />
          <Route path="doctors" element={<ProtectedRoute moduleKey="doctors"><DoctorsPage /></ProtectedRoute>} />
          <Route path="inventory" element={<ProtectedRoute moduleKey="inventory"><InventoryPage /></ProtectedRoute>} />
          <Route path="roles-permissions" element={<ProtectedRoute moduleKey="roles"><RolesPermissionsPage /></ProtectedRoute>} />
          <Route path="subscriptions" element={<ProtectedRoute moduleKey="subscriptions"><SubscriptionsPage /></ProtectedRoute>} />

          <Route path="notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
          <Route path="settings" element={<ProtectedRoute moduleKey="settings"><SettingsPage /></ProtectedRoute>} />
          <Route path="support-tickets" element={<ProtectedRoute><ClinicSupportTickets /></ProtectedRoute>} />
          <Route path="whatsapp" element={<ProtectedRoute><WhatsAppPage /></ProtectedRoute>} />
          <Route path="backups" element={<ProtectedRoute><BackupsPage /></ProtectedRoute>} />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to={currentUser ? '/dashboard' : '/login'} replace />} />
      </Routes>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

function RefreshSplash({ onFinish }) {
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('Initializing clinic workspace…');
  const [tamilStatusText, setTamilStatusText] = useState('பயனாளர் அமர்வு சரிபார்ப்பு…');
  const [fading, setFading] = useState(false);

  useEffect(() => {
    let current = 0;
    const timer = setInterval(() => {
      current += 1.6;
      if (current >= 100) {
        current = 100;
        clearInterval(timer);
        setProgress(100);
        setStatusText('Welcome to ZhanX DentalCare!');
        setTamilStatusText('நல்வரவு! ZhanX பல் மருத்துவமனை…');
        setTimeout(() => {
          setFading(true);
          setTimeout(() => onFinish(), 420);
        }, 320);
      } else {
        setProgress(current);
        if (current >= 75) {
          setStatusText('Preparing operatory & dental records…');
          setTamilStatusText('பல் மருத்துவப் பிரிவு ஆயத்தப்படுத்துதல்…');
        } else if (current >= 45) {
          setStatusText('Connecting clinical database…');
          setTamilStatusText('மருத்துவமனை தரவுத்தள இணைப்பு…');
        } else if (current >= 20) {
          setStatusText('Verifying security & clinic session…');
          setTamilStatusText('பாதுகாப்பு & உரிமம் சரிபார்ப்பு…');
        }
      }
    }, 34);
    return () => clearInterval(timer);
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#020817] transition-opacity duration-500 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <ZhaWaterLoader
        progress={progress}
        statusText={statusText}
        tamilStatusText={tamilStatusText}
      />
    </div>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
        {showSplash && <RefreshSplash onFinish={() => setShowSplash(false)} />}
      </AppProvider>
    </BrowserRouter>
  );
}
