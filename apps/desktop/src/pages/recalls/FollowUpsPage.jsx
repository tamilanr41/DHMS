import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BellRing, CalendarPlus, CheckCircle2, Clock, Send, AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from '../../services/api.js';
import { useDentists } from '../../hooks/useClinic.js';
import { useToast } from '../../components/ui/Toast.jsx';
import { formatDate, humanize, todayISO } from '../../utils/format.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Input, Select } from '../../components/ui/Input.jsx';
import { PageLoader, ErrorState } from '../../components/ui/States.jsx';

const STATUS_BADGE = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  missed: 'bg-rose-50 text-rose-700 border-rose-200',
  rescheduled: 'bg-sky-50 text-sky-700 border-sky-200'
};

export default function FollowUpsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const dentists = useDentists();

  const [statusFilter, setStatusFilter] = useState('');
  const [dueFilter, setDueFilter] = useState(''); // '' | 'due_today' | 'overdue'
  const [dentistFilter, setDentistFilter] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState(todayISO());

  const qs = new URLSearchParams();
  if (statusFilter) qs.set('status', statusFilter);
  if (dueFilter) qs.set('dueFilter', dueFilter);
  if (dentistFilter) qs.set('dentistId', dentistFilter);

  const followUpsQuery = useQuery({
    queryKey: ['follow-ups', statusFilter, dueFilter, dentistFilter],
    queryFn: async () => (await api.get(`/follow-ups?${qs.toString()}`)).data
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/follow-ups/${id}`, payload),
    onSuccess: () => {
      toast.success('Follow-up updated');
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
      setRescheduleTarget(null);
    },
    onError: (err) => toast.error(err.message)
  });

  const remindMutation = useMutation({
    mutationFn: (id) => api.post(`/follow-ups/${id}/remind`, {}),
    onSuccess: () => {
      toast.success('Automated WhatsApp & SMS reminder sent to patient');
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
    },
    onError: (err) => toast.error(err.message)
  });

  if (followUpsQuery.isLoading) return <PageLoader label="Loading patient follow-ups…" />;
  if (followUpsQuery.error) return <ErrorState error={followUpsQuery.error} onRetry={followUpsQuery.refetch} />;

  const rows = followUpsQuery.data || [];

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <PageHeader
        eyebrow="Section 08 · Continuity of Care"
        title="Follow-up & Next Visit Management"
        subtitle="Automatically created from dentist follow-up dates. Filter due today, overdue/missed, or by doctor, and trigger SMS/WhatsApp reminders."
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: 'All Follow-ups', s: '', d: '' },
            { label: 'Due Today', s: '', d: 'due_today' },
            { label: 'Overdue / Missed', s: '', d: 'overdue' },
            { label: 'Pending', s: 'pending', d: '' },
            { label: 'Rescheduled', s: 'rescheduled', d: '' },
            { label: 'Completed', s: 'completed', d: '' }
          ].map((pill) => {
            const active = statusFilter === pill.s && dueFilter === pill.d;
            return (
              <button
                key={pill.label}
                type="button"
                onClick={() => { setStatusFilter(pill.s); setDueFilter(pill.d); }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  active ? 'bg-[#2563eb] text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="w-56">
          <Select value={dentistFilter} onChange={(e) => setDentistFilter(e.target.value)}>
            <option value="">All Doctors</option>
            {(dentists.data || []).map((d) => (
              <option key={d.id} value={d.id}>Dr. {d.fullName}</option>
            ))}
          </Select>
        </div>
      </div>

      {/* Follow-up Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {rows.length === 0 ? (
          <p className="p-10 text-center text-xs text-slate-500">No follow-up visits matching selected filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Previous Visit</th>
                  <th className="px-4 py-3">Next Visit Date</th>
                  <th className="px-4 py-3">Doctor</th>
                  <th className="px-4 py-3">Reason / Pending Treatment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p
                        onClick={() => navigate(`/patients/${r.patientId}`)}
                        className="cursor-pointer font-bold text-slate-900 hover:text-[#2563eb] dark:text-white"
                      >
                        {r.patientName}
                      </p>
                      <p className="font-mono text-[10.5px] text-slate-400">{r.patientNo} · {r.mobile}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(r.previousVisitDate)}</td>
                    <td className="px-4 py-3 font-black text-slate-900 dark:text-white">
                      {formatDate(r.nextVisitDate)}
                      {r.rescheduledHistory?.length > 0 && (
                        <span className="block text-[10px] font-normal text-slate-400">
                          Rescheduled {r.rescheduledHistory.length}x
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{r.dentistName ? `Dr. ${r.dentistName}` : '—'}</td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{r.reason || 'Follow-up'}</p>
                      {r.pendingTreatment && <p className="text-[11px] text-slate-400 truncate">{r.pendingTreatment}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10.5px] font-black uppercase ${STATUS_BADGE[r.status] || ''}`}>
                        {humanize(r.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {r.status !== 'completed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => remindMutation.mutate(r.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                              title="Send Automated WhatsApp & SMS Reminder"
                            >
                              <Send size={11} /> Remind ({r.reminderCount || 0})
                            </button>
                            <button
                              type="button"
                              onClick={() => { setRescheduleTarget(r); setNewDate(todayISO()); }}
                              className="rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-100 cursor-pointer"
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatusMutation.mutate({ id: r.id, payload: { status: 'completed' } })}
                              className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-500 cursor-pointer"
                            >
                              Done
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Follow-up Date"
        subtitle="Earlier dates remain logged in history automatically."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRescheduleTarget(null)}>Cancel</Button>
            <Button
              loading={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate({
                id: rescheduleTarget.id,
                payload: { status: 'rescheduled', nextVisitDate: newDate }
              })}
            >
              Confirm New Date
            </Button>
          </>
        }
      >
        <Input label="New Next Visit Date" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
      </Modal>
    </div>
  );
}
