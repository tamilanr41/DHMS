import { useState, useContext } from 'react';
import { Save, Lock } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { NotificationContext } from '../../context/NotificationContext';
import { formatDate } from '../../utils/dateUtils';

export function ProfileSettings() {
  const { user, updateCurrentProfile } = useAuth();
  const notif = useContext(NotificationContext);

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    contact: user?.contact || '',
    department: user?.department || '',
  });
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!user?.id) return;
    updateCurrentProfile(user.id, form);
    notif?.showToast('Profile information updated.', 'success');
  };

  const handleChangePassword = (e) => {
    e.preventDefault();
    if (!passwords.next || passwords.next.length < 6) {
      notif?.showToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (passwords.next !== passwords.confirm) {
      notif?.showToast('New passwords do not match.', 'error');
      return;
    }
    setPasswords({ current: '', next: '', confirm: '' });
    notif?.showToast('Password change simulated (demo mode).', 'success');
  };

  const initials = (user?.name || 'SA')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <DashboardLayout
      title="My Profile"
      breadcrumbs={[
        { label: 'Settings', to: '/settings/profile' },
        { label: 'My Profile' },
      ]}
    >
      <div className="max-w-4xl space-y-6">
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#E7ECF2]">
            <div className="h-20 w-20 rounded-full bg-[#0B1930] text-[#65B9E8] text-2xl font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl font-bold text-[#0B1930]">{user?.name}</h2>
                <StatusBadge status={user?.role || 'Super Admin'} showDot={false} />
              </div>
              <p className="text-sm text-[#8492A6] mt-0.5">{user?.email}</p>
              <p className="text-xs text-[#8492A6] mt-1">
                Member ID: <strong className="font-mono text-[#172B4D]">{user?.id}</strong> • Joined {formatDate(user?.joinedDate)}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="pt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Full Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
              <Input label="Email Address" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
              <Input label="Contact Number" value={form.contact} onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))} />
              <Input label="Department" value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setForm({ name: user?.name || '', email: user?.email || '', contact: user?.contact || '', department: user?.department || '' })}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" icon={Save}>Save Changes</Button>
            </div>
          </form>
        </div>

        {/* Change Password */}
        <form onSubmit={handleChangePassword} className="bg-white rounded-[16px] border border-[#E7ECF2] p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#E7ECF2]">
            <Lock className="h-5 w-5 text-[#65B9E8]" />
            <h3 className="text-[16px] font-semibold text-[#0B1930]">Change Password</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label="Current Password" type="password" value={passwords.current} onChange={(e) => setPasswords((p) => ({ ...p, current: e.target.value }))} placeholder="••••••••" />
            <Input label="New Password" type="password" value={passwords.next} onChange={(e) => setPasswords((p) => ({ ...p, next: e.target.value }))} placeholder="Min. 6 characters" />
            <Input label="Confirm New Password" type="password" value={passwords.confirm} onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))} placeholder="Re-enter password" />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="secondary">Update Password (Demo)</Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
