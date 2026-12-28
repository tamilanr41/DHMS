import { ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '../hooks/usePermissions';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';

export function PermissionRoute({ permission, children }) {
  const { hasPermission } = usePermissions();
  const navigate = useNavigate();

  if (!permission || hasPermission(permission)) {
    return children;
  }

  return (
    <DashboardLayout
      title="Access Restricted"
      breadcrumbs={[{ label: 'Access Denied' }]}
    >
      <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-10 text-center max-w-lg mx-auto mt-8">
        <div className="h-14 w-14 rounded-[16px] bg-[#FDEEEF] text-[#E56B70] flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-[#0B1930]">Permission Required</h2>
        <p className="text-sm text-[#8492A6] mt-2 leading-relaxed">
          Your current Admin role does not have the{' '}
          <code className="px-1.5 py-0.5 bg-[#F7F9FC] rounded text-[#142B4A] font-medium">
            {permission}
          </code>{' '}
          permission enabled. Contact the Super Admin to update your access rights.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="primary" onClick={() => navigate('/dashboard')}>
            Return to Dashboard
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
