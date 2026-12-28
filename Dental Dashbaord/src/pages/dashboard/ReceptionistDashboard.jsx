import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  CheckCircle2,
  UserPlus,
  Receipt,
  Search,
  Plus,
  ArrowUpRight,
  CreditCard,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { Avatar, Badge, Button } from '../../components/ui';
import { formatCurrency, formatDate, formatTime12h, getGreeting, todayISO } from '../../utils/formatters';

export function ReceptionistDashboard() {
  const { currentUser, appointments, patients, invoices, updateAppointment, can } = useApp();
  const navigate = useNavigate();

  const today = todayISO();

  const todayApts = useMemo(
    () => appointments.filter((a) => a.date === today).sort((a, b) => a.time.localeCompare(b.time)),
    [appointments, today]
  );

  const waitingApts = useMemo(
    () => todayApts.filter((a) => a.status === 'Waiting'),
    [todayApts]
  );

  const completedToday = useMemo(
    () => todayApts.filter((a) => a.status === 'Completed').length,
    [todayApts]
  );

  const pendingInvoices = useMemo(
    () => invoices.filter((i) => i.status === 'Pending' || i.status === 'Partially Paid'),
    [invoices]
  );

  const pendingTotal = useMemo(
    () => pendingInvoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0),
    [pendingInvoices]
  );

  const upcomingApts = useMemo(
    () => appointments.filter((a) => a.date > today && a.status !== 'Cancelled').slice(0, 4),
    [appointments, today]
  );

  const recentPatients = useMemo(() => patients.slice(0, 4), [patients]);

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[#0B1930] sm:text-[30px]">
            {getGreeting()}, <span className="text-[#5B6B82] font-medium">{currentUser?.firstName || currentUser?.name}</span>
          </h1>
          <p className="mt-1 text-sm text-[#8492A6]">Manage today&apos;s clinic activities efficiently.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/patients')}>
            <Search className="h-4 w-4" /> Search Patient
          </Button>
          {can('patients', 'add') && (
            <Button variant="secondary" size="sm" onClick={() => navigate('/patients?new=1')}>
              <UserPlus className="h-4 w-4" /> Register Patient
            </Button>
          )}
          {can('appointments', 'add') && (
            <Button variant="primary" size="sm" onClick={() => navigate('/appointments?new=1')}>
              <Plus className="h-4 w-4" /> Book Appointment
            </Button>
          )}
          {can('billing', 'add') && (
            <Button variant="sky" size="sm" onClick={() => navigate('/billing?new=1')}>
              <Receipt className="h-4 w-4" /> Create Invoice
            </Button>
          )}
        </div>
      </div>

      {/* 5 Receptionist KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard
          title="Today's Appointments"
          value={todayApts.length}
          subtitle="Scheduled front-desk load"
          icon={CalendarDays}
          accent="navy"
          onClick={() => navigate('/appointments')}
        />
        <KpiCard
          title="Waiting Patients"
          value={waitingApts.length}
          subtitle="Currently in lobby"
          icon={Clock}
          accent="warning"
          onClick={() => navigate('/appointments')}
        />
        <KpiCard
          title="Completed Appointments"
          value={completedToday}
          subtitle="Checked out today"
          icon={CheckCircle2}
          accent="success"
          onClick={() => navigate('/appointments')}
        />
        <KpiCard
          title="New Patients"
          value={patients.filter((p) => p.createdAt === today).length || 1}
          subtitle={`${patients.length} total registered`}
          icon={UserPlus}
          accent="sky"
          onClick={() => navigate('/patients')}
        />
        <KpiCard
          title="Pending Payments"
          value={formatCurrency(pendingTotal)}
          subtitle={`${pendingInvoices.length} open invoices`}
          icon={CreditCard}
          accent="error"
          onClick={() => navigate('/billing')}
        />
      </div>

      {/* Operational Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Today's Schedule */}
        <div className="card-surface p-5 xl:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0B1930]">Today&apos;s Appointment Schedule</h3>
              <p className="text-xs text-[#8492A6]">Check patients in, update status, or generate invoices</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E7ECF2] text-[#8492A6] hover:border-[#65B9E8] hover:text-[#142B4A]"
            >
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead>
                <tr className="border-b border-[#E7ECF2] text-[11px] font-semibold uppercase tracking-wide text-[#8492A6]">
                  <th className="pb-3 pr-3">Patient</th>
                  <th className="pb-3 px-3">Time</th>
                  <th className="pb-3 px-3">Doctor</th>
                  <th className="pb-3 px-3">Status</th>
                  <th className="pb-3 pl-3 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50 text-sm">
                {todayApts.map((apt) => (
                  <tr
                    key={apt.id}
                    onClick={() => navigate('/appointments', { state: { openConsultAptId: apt.id } })}
                    className="cursor-pointer transition-colors hover:bg-blue-50/75"
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={apt.patientName} color="#2563eb" size="sm" />
                        <div>
                          <p className="font-bold text-[#061229]">{apt.patientName}</p>
                          <p className="text-xs font-medium text-slate-600">{apt.contact}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800">{formatTime12h(apt.time)}</td>
                    <td className="px-3 py-3 font-medium text-slate-700">{apt.doctorName}</td>
                    <td className="px-3 py-3">
                      <Badge dot>{apt.status}</Badge>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {apt.status === 'Scheduled' && (
                          <Button size="xs" variant="soft" onClick={() => updateAppointment(apt.id, { status: 'Waiting' })}>
                            Check In
                          </Button>
                        )}
                        {apt.status === 'Waiting' && (
                          <Button size="xs" variant="primary" onClick={() => updateAppointment(apt.id, { status: 'In Consultation' })}>
                            Send In
                          </Button>
                        )}
                        {apt.status === 'Completed' && can('billing', 'add') && (
                          <Button size="xs" variant="success" onClick={() => navigate(`/billing?new=1&patient=${apt.patientId}`)}>
                            Invoice
                          </Button>
                        )}
                        <Button size="xs" variant="secondary" onClick={() => navigate(`/patients/${apt.patientId}`)}>
                          Profile
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Waiting Patients Queue */}
        <div className="card-surface p-5 xl:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0B1930]">Waiting Patients</h3>
              <p className="text-xs text-[#8492A6]">Live lobby queue</p>
            </div>
            <Badge variant="warning" dot>{waitingApts.length} waiting</Badge>
          </div>
          <div className="space-y-3">
            {waitingApts.map((w) => (
              <div key={w.id} className="rounded-[13px] border border-[#F8E2B3] bg-[#FEF6E6]/45 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#0B1930]">{w.patientName}</p>
                    <p className="text-xs text-[#5B6B82]">{w.doctorName}</p>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#9E6B0C] border border-[#F8E2B3]">
                    {w.waitMinutes || 12} min
                  </span>
                </div>
                <div className="mt-2.5 flex justify-end">
                  <Button size="xs" variant="primary" onClick={() => updateAppointment(w.id, { status: 'In Consultation' })}>
                    Move to Chair
                  </Button>
                </div>
              </div>
            ))}
            {waitingApts.length === 0 && (
              <div className="rounded-[12px] border border-dashed border-[#E7ECF2] p-6 text-center text-xs text-[#8492A6]">
                Lobby is clear right now.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3 Panels */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#0B1930]">Upcoming Appointments</h3>
            <button type="button" onClick={() => navigate('/appointments')} className="text-xs font-semibold text-[#65B9E8]">View all</button>
          </div>
          <div className="space-y-2.5">
            {upcomingApts.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-[11px] border border-[#E7ECF2] p-3">
                <div>
                  <p className="text-sm font-semibold text-[#0B1930]">{a.patientName}</p>
                  <p className="text-xs text-[#8492A6]">{a.doctorName}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-[#142B4A]">{formatDate(a.date)}</p>
                  <p className="text-[11px] text-[#8492A6]">{formatTime12h(a.time)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#0B1930]">Recent Registrations</h3>
            <button type="button" onClick={() => navigate('/patients')} className="text-xs font-semibold text-[#65B9E8]">Directory</button>
          </div>
          <div className="space-y-2.5">
            {recentPatients.map((p) => (
              <div
                key={p.id}
                onClick={() => navigate(`/patients/${p.id}`)}
                className="flex cursor-pointer items-center gap-3 rounded-[11px] border border-[#E7ECF2] p-2.5 hover:bg-[#F7F9FC]"
              >
                <Avatar name={p.name} color="#142B4A" size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#0B1930]">{p.name}</p>
                  <p className="text-xs text-[#8492A6]">{p.phone}</p>
                </div>
                <Badge variant="neutral">{p.bloodGroup}</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#0B1930]">Pending Billing</h3>
            <button type="button" onClick={() => navigate('/billing')} className="text-xs font-semibold text-[#65B9E8]">Collect</button>
          </div>
          <div className="space-y-2.5">
            {pendingInvoices.slice(0, 4).map((inv) => (
              <div
                key={inv.id}
                onClick={() => navigate('/billing')}
                className="flex cursor-pointer items-center justify-between rounded-[11px] border border-[#E7ECF2] p-3 hover:bg-[#F7F9FC]"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0B1930]">{inv.patientName}</p>
                  <p className="text-xs text-[#8492A6]">{inv.id}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-[#C84349]">
                    {formatCurrency(inv.totalAmount - inv.paidAmount)}
                  </p>
                  <Badge variant="warning">{inv.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
