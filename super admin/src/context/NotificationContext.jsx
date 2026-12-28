import { createContext, useState, useCallback, useMemo } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';

export const NotificationContext = createContext(null);

const INITIAL_NOTIFICATIONS = [
  {
    id: 'NTF-1',
    title: 'New Clinic Request Received',
    message: 'Metro Dental & Implant Center (Delhi) submitted registration request REQ-2044.',
    category: 'New Clinic Requests',
    time: '2026-12-24 09:05',
    read: false,
    link: '/clinics/requests/REQ-2044',
  },
  {
    id: 'NTF-2',
    title: 'Subscription Payment Received',
    message: 'Apollo White Dental Care completed ₹24,999 Yearly renewal (TXN-9018).',
    category: 'Successful Payments',
    time: '2026-12-24 08:30',
    read: false,
    link: '/revenue/transactions/TXN-9018',
  },
  {
    id: 'NTF-3',
    title: 'Trial Expiring Within 3 Days',
    message: 'CareRoot Endodontic Center free trial expires on 26 Dec 2026.',
    category: 'Subscription Expiry',
    time: '2026-12-23 18:10',
    read: false,
    link: '/subscriptions/trials',
  },
  {
    id: 'NTF-4',
    title: 'Urgent Support Ticket',
    message: 'Zenith Dental & Maxillofacial raised TKT-3010 for failed NetBanking payment.',
    category: 'New Support Tickets',
    time: '2026-12-22 16:42',
    read: true,
    link: '/support/tickets/TKT-3010',
  },
  {
    id: 'NTF-5',
    title: 'Failed Renewal Payment',
    message: 'TXN-9016 (₹14,999) from Zenith Dental failed due to bank gateway timeout.',
    category: 'Failed Payments',
    time: '2026-12-22 16:35',
    read: true,
    link: '/revenue/transactions/TXN-9016',
  },
];

const INITIAL_PREFERENCES = {
  'New Clinic Requests': true,
  'Clinic Approval Updates': true,
  'Document Verification Requests': true,
  'Subscription Expiry': true,
  'Successful Payments': true,
  'Failed Payments': true,
  'New Support Tickets': true,
  'Member Activity': false,
};

export function NotificationProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useLocalStorage(
    'dentflow_notifications_v1',
    INITIAL_NOTIFICATIONS
  );
  const [preferences, setPreferences] = useLocalStorage(
    'dentflow_notification_prefs_v1',
    INITIAL_PREFERENCES
  );

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success', title = '') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, type, title }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3800);
    },
    [dismissToast]
  );

  const pushNotification = useCallback(
    ({ title, message, category = 'Member Activity', link = '/dashboard' }) => {
      const now = new Date();
      const time = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      setNotifications((prev) => [
        {
          id: `NTF-${Date.now()}`,
          title,
          message,
          category,
          time,
          read: false,
          link,
        },
        ...prev,
      ]);
    },
    [setNotifications]
  );

  const markAsRead = useCallback(
    (id) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    [setNotifications]
  );

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [setNotifications]);

  const togglePreference = useCallback(
    (category) => {
      setPreferences((prev) => ({ ...prev, [category]: !prev[category] }));
    },
    [setPreferences]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = useMemo(
    () => ({
      toasts,
      showToast,
      dismissToast,
      notifications,
      unreadCount,
      pushNotification,
      markAsRead,
      markAllAsRead,
      preferences,
      togglePreference,
    }),
    [
      toasts,
      showToast,
      dismissToast,
      notifications,
      unreadCount,
      pushNotification,
      markAsRead,
      markAllAsRead,
      preferences,
      togglePreference,
    ]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
