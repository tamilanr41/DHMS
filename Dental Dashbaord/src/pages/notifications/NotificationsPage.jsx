import { useState, useMemo } from 'react';
import { Bell, CheckCheck, Trash2, MailOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PageHeader, Button, Badge, Tabs, EmptyState, Select } from '../../components/ui';
import { formatDate } from '../../utils/formatters';

export function NotificationsPage() {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead, deleteNotification } = useApp();
  const [readTab, setReadTab] = useState('all');
  const [category, setCategory] = useState('');

  const categories = useMemo(() => [...new Set(notifications.map((n) => n.category))], [notifications]);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (readTab === 'unread' && n.read) return false;
      if (readTab === 'read' && !n.read) return false;
      if (category && n.category !== category) return false;
      return true;
    });
  }, [notifications, readTab, category]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notification Center"
        subtitle="Stay updated on appointments, payments, stock alerts, approvals, and renewals."
        actions={
          unreadCount > 0 && (
            <Button variant="primary" size="sm" onClick={markAllNotificationsRead}>
              <CheckCheck className="h-4 w-4" /> Mark All as Read ({unreadCount})
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          active={readTab}
          onChange={setReadTab}
          tabs={[
            { key: 'all', label: 'All', count: notifications.length },
            { key: 'unread', label: 'Unread', count: unreadCount },
            { key: 'read', label: 'Read', count: notifications.length - unreadCount },
          ]}
        />
        <Select containerClassName="w-[200px]" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
      </div>

      <div className="space-y-3">
        {filtered.map((n) => (
          <div
            key={n.id}
            className={`card-surface flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5 ${
              !n.read ? 'border-l-4 border-l-[#65B9E8] bg-[#EAF6FC]/35' : ''
            }`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${!n.read ? 'bg-[#142B4A] text-[#65B9E8]' : 'bg-[#F1F5F9] text-[#8492A6]'}`}>
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-[#0B1930]">{n.title}</h4>
                  <Badge variant={!n.read ? 'info' : 'neutral'}>{n.category}</Badge>
                </div>
                <p className="mt-1 text-sm text-[#5B6B82]">{n.message}</p>
                <p className="mt-1.5 text-xs text-[#8492A6]">{formatDate(n.date)} · {n.time}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {!n.read && (
                <Button size="xs" variant="soft" onClick={() => markNotificationRead(n.id)}>
                  <MailOpen className="h-3.5 w-3.5" /> Mark Read
                </Button>
              )}
              <button
                type="button"
                onClick={() => deleteNotification(n.id)}
                className="rounded-lg p-1.5 text-[#8492A6] hover:bg-[#FDEEEF] hover:text-[#E56B70]"
                aria-label="Delete notification"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <EmptyState icon={Bell} title="No notifications here" description="You are all caught up!" />
        )}
      </div>
    </div>
  );
}
