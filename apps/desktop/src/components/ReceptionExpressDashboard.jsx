import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search, UserPlus, CalendarDays, Users, Wallet, AlertCircle, BellRing,
  CheckCircle2, MessageCircle, Send, ArrowRight, Stethoscope, Clock3, Phone
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';
import { useClinic } from '../hooks/useClinic.js';
import { useToast } from './ui/Toast.jsx';
import { formatDate, formatMoney, formatTime, humanize, todayISO } from '../utils/format.js';
import { usePlainLabel } from '../utils/terminology.js';

export default function ReceptionExpressDashboard({
  dashboardData,
  schedule = [],
  queueList = [],
  onSwitchFullView
}) {
  const { user, has } = useAuth();
  const clinic = useClinic();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const today = todayISO();
  const t = usePlainLabel(user?.role || 'receptionist', clinic.data);

  const [searchQ, setSearchQ] = useState('');
  const [sendingId, setSendingId] = useState(null);

  const searchQuery = useQuery({
    queryKey: ['reception-patient-search', searchQ.trim()],
    queryFn: async () => (await api.get(`/patients/search?q=${encodeURIComponent(searchQ.trim())}`)).data,
    enabled: searchQ.trim().length >= 2
  });

  const checkInMutation = useMutation({
    mutationFn: (id) => api.post(`/appointments/${id}/status`, { status: 'checked_in' }),
    onSuccess: () => {
      toast.success('Patient checked in & added to Waiting list');
      queryClient.invalidateQueries({ queryKey: ['dashboard-full-data'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-today-schedule'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-queue-today'] });
    },
    onError: (err) => toast.error(err.message)
  });

  const sendAutoAlert = async ({ patientId, eventType, context }) => {
    setSendingId(`${eventType}-${patientId}`);
    try {
      await api.post('/reminders/automation/dispatch', {
        patientId,
        eventType,
        context,
        channels: ['whatsapp', 'sms']
      });
      toast.success('Automated WhatsApp & SMS sent to patient');
    } catch (err) {
      toast.error(err.message || 'Could not send automated message');
    } finally {
      setSendingId(null);
    }
  };

  const stats = dashboardData?.stats || {};
  const todayCollectionsByMode = dashboardData?.todayCollectionsByMode || [];
  const pendingPaymentPatients = dashboardData?.pendingPaymentPatients || [];
  const dueFollowUps = dashboardData?.dueFollowUps || [];
  const waitingPatients = queueList.filter((q) => ['checked_in', 'waiting'].includes(q.status));
  const totalTodayCollected = todayCollectionsByMode.reduce((s, m) => s + Number(m.total || 0), 0);

  const results = searchQuery.data || [];

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Header Bar */}
      <div className="rounded-3xl bg-gradient-to-r from-[#061229] via-[#0c2b63] to-[#0f4ec6] p-6 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-blue-100">
              Reception Front Desk · Simple Mode
            </span>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
              {clinic.data?.clinicName || 'ZhanX DentalCare'} — Daily Desk
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-blue-50/90">
              Today ({formatDate(today)}): Quick check-in, patient search, waiting queue, collections &amp; next visits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {has('patients.create') && (
              <Link
                to="/patients/new"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-black text-[#061229] shadow-lg transition hover:bg-blue-50"
              >
                <UserPlus size={18} />
                <span>3. New Patient</span>
              </Link>
            )}
            {onSwitchFullView && user?.role !== 'receptionist' && (
              <button
                type="button"
                onClick={onSwitchFullView}
                className="rounded-2xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition cursor-pointer"
              >
                Switch to Analytics View
              </button>
            )}
          </div>
        </div>

        {/* Item 4: Existing Patient Search (Name, Mobile Number, or Patient ID) */}
        <div className="mt-5 relative">
          <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-slate-900 shadow-lg">
            <Search size={19} className="text-[#2563eb] shrink-0" />
            <input
              type="search"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="4. Existing Patient Search — Type patient name, mobile number or Patient ID (e.g. P000001)…"
              className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder-slate-400 outline-none"
            />
            {searchQ && (
              <button
                type="button"
                onClick={() => setSearchQ('')}
                className="text-xs font-bold text-slate-400 hover:text-slate-700"
              >
                Clear
              </button>
            )}
          </div>

          {searchQ.trim().length >= 2 && (
            <div className="mt-2 rounded-2xl border border-blue-200 bg-white text-slate-900 shadow-2xl overflow-hidden">
              <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Search Results ({results.length})</span>
                <Link to={`/patients/new`} className="text-[#2563eb] hover:underline">
                  + Register New Patient Instead
                </Link>
              </div>
              {results.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">
                  {searchQuery.isFetching ? 'Searching…' : 'No matching patients found.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2">Patient ID</th>
                        <th className="px-4 py-2">Patient Name</th>
                        <th className="px-4 py-2">Age / Gender</th>
                        <th className="px-4 py-2">Mobile</th>
                        <th className="px-4 py-2">Last Visit</th>
                        <th className="px-4 py-2 text-right">{t('outstandingBalance')}</th>
                        <th className="px-4 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {results.map((r) => (
                        <tr
                          key={r.id}
                          onClick={() => navigate(`/patients/${r.id}`)}
                          className="cursor-pointer hover:bg-blue-50/60 transition"
                        >
                          <td className="px-4 py-2.5 font-mono font-bold text-[#2563eb]">{r.patientNo}</td>
                          <td className="px-4 py-2.5 font-bold text-slate-900">{r.fullName}</td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {r.age != null ? `${r.age} yrs` : '—'} · {r.gender ? humanize(r.gender) : '—'}
                          </td>
                          <td className="px-4 py-2.5 font-mono">{r.mobile}</td>
                          <td className="px-4 py-2.5 text-slate-500">{r.lastVisit ? formatDate(r.lastVisit) : 'New'}</td>
                          <td className="px-4 py-2.5 text-right font-bold">
                            {Number(r.outstanding) > 0 ? (
                              <span className="text-amber-600">{formatMoney(r.outstanding)}</span>
                            ) : (
                              <span className="text-emerald-600">Clear</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <span className="inline-flex items-center gap-1 font-bold text-[#2563eb]">
                              Open <ArrowRight size={12} />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 7 Operational Items Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Item 1: Today's Appointments */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#2563eb]">
                <CalendarDays size={18} />
              </span>
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white">1. Today's Appointments ({schedule.length})</h2>
                <p className="text-[11px] text-slate-400">Patients booked today with doctor &amp; time</p>
              </div>
            </div>
            <Link to="/appointments?new=1" className="text-xs font-bold text-[#2563eb] hover:underline">
              + Book Visit
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {schedule.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No appointments booked for today yet.</p>
            ) : (
              schedule.map((apt) => (
                <div key={apt.id} className="flex items-center justify-between py-2.5 gap-2">
                  <div className="min-w-0">
                    <p
                      onClick={() => navigate(`/patients/${apt.patientId}`)}
                      className="cursor-pointer truncate text-xs font-bold text-slate-900 hover:text-[#2563eb] dark:text-white"
                    >
                      {apt.patientName} <span className="font-mono text-[10.5px] text-slate-400">({apt.patientNo})</span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-[#2563eb]">{formatTime(apt.startTime)}</span> · Dr. {apt.dentistName} · {apt.reason || t('consultation')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {['scheduled', 'confirmed'].includes(apt.status) ? (
                      <button
                        type="button"
                        onClick={() => checkInMutation.mutate(apt.id)}
                        className="rounded-xl bg-[#2563eb] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#086770] transition cursor-pointer"
                      >
                        Check In
                      </button>
                    ) : (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10.5px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {humanize(apt.status)}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Item 2: Waiting Patients */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Users size={18} />
              </span>
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white">2. Waiting Patients ({waitingPatients.length})</h2>
                <p className="text-[11px] text-slate-400">Checked in &amp; waiting to see a doctor</p>
              </div>
            </div>
            <Link to="/queue" className="text-xs font-bold text-[#2563eb] hover:underline">
              Open Queue →
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {waitingPatients.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No patients currently waiting.</p>
            ) : (
              waitingPatients.map((q, idx) => (
                <div key={q.id} className="flex items-center justify-between py-2.5 gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-xs font-black text-amber-800">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p
                        onClick={() => navigate(`/patients/${q.patientId}`)}
                        className="cursor-pointer truncate text-xs font-bold text-slate-900 hover:text-[#2563eb] dark:text-white"
                      >
                        {q.patientName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Dr. {q.dentistName} · {q.reason || 'Walk-in'}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[10.5px] font-bold text-amber-700 border border-amber-200">
                    {humanize(q.status)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Item 5: Today's Collections (Split by Payment Mode) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Wallet size={18} />
              </span>
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white">5. Today's Collections</h2>
                <p className="text-[11px] text-slate-400">Amount collected today by payment mode</p>
              </div>
            </div>
            <Link to="/payments" className="text-xs font-bold text-[#2563eb] hover:underline">
              {t('transactionHistory')} →
            </Link>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatMoney(totalTodayCollected)}
            </p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {todayCollectionsByMode.length === 0 ? (
                <p className="col-span-full text-xs text-slate-400">No payments collected today yet.</p>
              ) : (
                todayCollectionsByMode.map((m) => (
                  <div key={m.method} className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                    <p className="text-[10.5px] font-bold uppercase text-slate-500">{m.method}</p>
                    <p className="mt-0.5 text-sm font-black text-slate-900 dark:text-white tabular-nums">{formatMoney(m.total)}</p>
                    <p className="text-[10px] text-slate-400">{m.count} receipt{m.count === 1 ? '' : 's'}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Item 6: Pending Payments (Clickable) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertCircle size={18} />
              </span>
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white">6. {t('outstandingBalance')}s ({pendingPaymentPatients.length})</h2>
                <p className="text-[11px] text-slate-400">Click any patient to collect payment or send SMS/WhatsApp</p>
              </div>
            </div>
            <Link to="/invoices?outstanding=true" className="text-xs font-bold text-[#2563eb] hover:underline">
              All Invoices →
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
            {pendingPaymentPatients.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">All patient balances are clear.</p>
            ) : (
              pendingPaymentPatients.map((p) => (
                <div key={p.patientId} className="flex items-center justify-between py-2.5 gap-2">
                  <div
                    onClick={() => navigate(p.latestInvoiceId ? `/invoices/${p.latestInvoiceId}` : `/patients/${p.patientId}`)}
                    className="min-w-0 cursor-pointer flex-1"
                  >
                    <p className="truncate text-xs font-bold text-slate-900 hover:text-[#2563eb] dark:text-white">
                      {p.patientName} <span className="font-mono text-[10.5px] text-slate-400">({p.patientNo})</span>
                    </p>
                    <p className="text-[11px] text-slate-500">{p.mobile} · {p.invoiceCount} pending bill(s)</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigate(p.latestInvoiceId ? `/invoices/${p.latestInvoiceId}` : `/patients/${p.patientId}`)}
                      className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-700 hover:bg-amber-100 cursor-pointer"
                    >
                      {formatMoney(p.pendingAmount)}
                    </button>
                    <button
                      type="button"
                      disabled={sendingId === `invoice_due-${p.patientId}`}
                      onClick={() => sendAutoAlert({
                        patientId: p.patientId,
                        eventType: 'invoice_due',
                        context: { remaining_balance: p.pendingAmount }
                      })}
                      title="Auto Send SMS & WhatsApp Payment Reminder"
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 cursor-pointer"
                    >
                      <MessageCircle size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Item 7: Follow-up Patients (Due Today or Overdue — Clickable) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <BellRing size={18} />
            </span>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white">7. {t('followUp')} Patients ({dueFollowUps.length})</h2>
              <p className="text-[11px] text-slate-400">Patients due today or overdue for return visit</p>
            </div>
          </div>
          <Link to="/follow-ups" className="text-xs font-bold text-[#2563eb] hover:underline">
            Manage All Next Visits →
          </Link>
        </div>
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {dueFollowUps.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No follow-up visits due today or overdue.</p>
          ) : (
            dueFollowUps.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between py-2.5 gap-3">
                <div onClick={() => navigate(`/patients/${f.patientId}`)} className="cursor-pointer min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 hover:text-[#2563eb] dark:text-white">{f.patientName}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      f.status === 'missed' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {f.status === 'missed' ? 'Overdue / Missed' : 'Due Today'} · {formatDate(f.nextVisitDate)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {f.dentistName ? `Dr. ${f.dentistName} · ` : ''}{f.reason || 'Follow-up checkup'} · {f.mobile}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={sendingId === `follow_up_reminder-${f.patientId}`}
                    onClick={() => sendAutoAlert({
                      patientId: f.patientId,
                      eventType: 'follow_up_reminder',
                      context: { date: formatDate(f.nextVisitDate), dentist: f.dentistName || 'Doctor' }
                    })}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500 transition cursor-pointer"
                  >
                    <Send size={12} /> Auto SMS / WA
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/appointments?new=1&patientId=${f.patientId}`)}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Book Slot
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
