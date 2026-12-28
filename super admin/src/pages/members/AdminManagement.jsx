import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, KeyRound, Mail, Phone } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { ALL_PERMISSION_KEYS } from '../../data/mockMembers';
import { usePermissions } from '../../hooks/usePermissions';

export function AdminManagement() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { members = [] } = useContext(AppDataContext);

  const admins = members.filter((m) => m.role === 'Admin');

  return (
    <DashboardLayout
      title="Admin Management"
      breadcrumbs={[
        { label: 'Member Management', to: '/members' },
        { label: 'Admin Management' },
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <p className="text-sm text-[#8492A6]">
          Manage delegated platform administrators and review how many permissions each account holds.
        </p>
        {hasPermission('members.permissions') && (
          <Button variant="primary" icon={KeyRound} onClick={() => navigate('/members/permissions')}>
            Configure Roles &amp; Permissions
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {admins.map((admin) => {
          const enabledCount = ALL_PERMISSION_KEYS.filter((k) => admin.permissions?.[k]).length;
          const pct = Math.round((enabledCount / ALL_PERMISSION_KEYS.length) * 100);
          const initials = admin.name
            .split(' ')
            .slice(0, 2)
            .map((p) => p[0])
            .join('')
            .toUpperCase();

          return (
            <div
              key={admin.id}
              className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 shadow-[0_2px_10px_rgba(11,25,48,0.025)] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-full bg-[#EAF6FC] text-[#142B4A] font-bold flex items-center justify-center">
                      {initials}
                    </div>
                    <div>
                      <h3 className="text-[15.5px] font-bold text-[#0B1930]">{admin.name}</h3>
                      <p className="text-xs text-[#8492A6]">{admin.department || 'Platform Admin'}</p>
                    </div>
                  </div>
                  <StatusBadge status={admin.status} />
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-[#172B4D]">
                  <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[#8492A6]" /> {admin.email}</p>
                  <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-[#8492A6]" /> {admin.contact}</p>
                </div>

                <div className="mt-4 pt-4 border-t border-[#E7ECF2]">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#8492A6] flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#65B9E8]" /> Assigned Permissions
                    </span>
                    <span className="font-semibold text-[#0B1930]">
                      {enabledCount} / {ALL_PERMISSION_KEYS.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div className="h-full bg-[#142B4A] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>

              {hasPermission('members.permissions') && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={KeyRound}
                  className="w-full mt-4"
                  onClick={() => navigate(`/members/permissions?member=${admin.id}`)}
                >
                  Edit Permissions
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </DashboardLayout>
  );
}
