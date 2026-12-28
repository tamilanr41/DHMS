import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ToggleSwitch } from '../../components/common/ToggleSwitch';
import { Button } from '../../components/common/Button';
import { NotificationContext } from '../../context/NotificationContext';

const CATEGORIES = [
  'New Clinic Requests',
  'Clinic Approval Updates',
  'Document Verification Requests',
  'Subscription Expiry',
  'Successful Payments',
  'Failed Payments',
  'New Support Tickets',
  'Member Activity',
];

export function NotificationSettings() {
  const navigate = useNavigate();
  const {
    preferences = {},
    togglePreference,
    notifications = [],
    markAsRead,
    markAllAsRead,
    unreadCount,
  } = useContext(NotificationContext);

  return (
    <DashboardLayout
      title="Notifications"
      breadcrumbs={[
        { label: 'Settings', to: '/settings/profile' },
        { label: 'Notifications' },
      ]}
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Preferences */}
        <div className="xl:col-span-5 bg-white rounded-[16px] border border-[#E7ECF2] p-6">
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Notification Preferences</h3>
          <p className="text-xs text-[#8492A6] mt-0.5 mb-5">
            Choose which platform events trigger alerts in your dashboard.
          </p>
          <div className="space-y-3">
            {CATEGORIES.map((cat) => (
              <div
                key={cat}
                className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-[12px] border border-[#E7ECF2]"
              >
                <span className="text-sm font-medium text-[#172B4D]">{cat}</span>
                <ToggleSwitch
                  checked={Boolean(preferences[cat])}
                  ariaLabel={cat}
                  onChange={() => togglePreference(cat)}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Notification Center */}
        <div className="xl:col-span-7 bg-white rounded-[16px] border border-[#E7ECF2] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7ECF2] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-5 w-5 text-[#65B9E8]" />
              <div>
                <h3 className="text-[16px] font-semibold text-[#0B1930]">Notification Center</h3>
                <p className="text-xs text-[#8492A6]">{unreadCount} unread notification(s)</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" icon={CheckCheck} onClick={markAllAsRead}>
              Mark All as Read
            </Button>
          </div>

          <div className="divide-y divide-[#E7ECF2]">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  markAsRead(n.id);
                  if (n.link) navigate(n.link);
                }}
                className={`px-6 py-4 flex items-start gap-3 hover:bg-[#F7F9FC] transition-colors cursor-pointer ${
                  !n.read ? 'bg-[#EAF6FC]/40' : ''
                }`}
              >
                <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${!n.read ? 'bg-[#65B9E8]' : 'bg-transparent'}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0B1930]">{n.title}</p>
                    <span className="text-[11px] text-[#8492A6] shrink-0">{n.time}</span>
                  </div>
                  <p className="text-[13px] text-[#8492A6] mt-0.5">{n.message}</p>
                  <span className="inline-block mt-2 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#526277]">
                    {n.category}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
