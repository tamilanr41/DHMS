import { useApp } from '../../context/AppContext';
import { DoctorDashboard } from './DoctorDashboard';
import { ReceptionistDashboard } from './ReceptionistDashboard';

export function DashboardPage() {
  const { currentUser } = useApp();
  if (currentUser?.role === 'receptionist') {
    return <ReceptionistDashboard />;
  }
  return <DoctorDashboard />;
}
