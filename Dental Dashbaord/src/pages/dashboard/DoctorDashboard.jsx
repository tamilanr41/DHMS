import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Wallet,
  FileText,
  Plus,
  Stethoscope,
  Receipt,
  ArrowUpRight,
  UserPlus,
  Package,
  AlertTriangle,
  CalendarX2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { ChartCard } from '../../components/dashboard/ChartCard';
import { StripeBarChart } from '../../components/charts/StripeBarChart';
import { Avatar, Badge, Button } from '../../components/ui';
import {
  formatCurrency,
  formatDate,
  formatTime12h,
  getGreeting,
  todayISO,
} from '../../utils/formatters';
import { buildLiveAppointmentSeries } from '../../utils/liveChartSeries';

function getStockQty(item) {
  const raw = item?.stock ?? item?.quantity ?? item?.qty ?? 0;
  const num = Number(raw);
  return Number.isFinite(num) ? num : 0;
}

function getReorderLevel(item) {
  const raw = item?.reorderLevel ?? item?.minStock ?? item?.threshold ?? 10;
  const num = Number(raw);
  return Number.isFinite(num) ? num : 10;
}

function getExpiryDate(item) {
  return String(item?.expiryDate || item?.expiry || item?.expDate || '').trim();
}

function getAppointmentId(apt, index = 0) {
  const existing = String(
    apt?.id || apt?.aptId || apt?.appointmentId || apt?.code || ''
  ).trim();
  if (existing) return existing;

  const datePart = String(apt?.date || todayISO()).replace(/-/g, '').slice(-4);
  const timePart = String(apt?.time || '0000').replace(':', '');
  return `APT-${datePart}${timePart || ''}-${String(index + 1).padStart(2, '0')}`;
}

export function DoctorDashboard() {
  const { currentUser, appointments = [], invoices = [], inventory = [], can } = useApp();
  const navigate = useNavigate();
  const [chartRange, setChartRange] = useState('monthly');
  const [alertTab, setAlertTab] = useState('low-stock');
  const [showTodayApts, setShowTodayApts] = useState(false);

  const today = todayISO();

  const todayApts = useMemo(
    () =>
      appointments
        .filter((a) => a.date === today)
        .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))
        .map((apt, idx) => ({
          ...apt,
          displayAptId: getAppointmentId(apt, idx),
        })),
    [appointments, today]
  );

  const lowStockItems = useMemo(
    () =>
      (Array.isArray(inventory) ? inventory : [])
        .filter((item) => getStockQty(item) <= getReorderLevel(item))
        .sort((a, b) => getStockQty(a) - getStockQty(b)),
    [inventory]
  );

  const expiryItems = useMemo(() => {
    const todayDate = new Date(`${today}T00:00:00`);
    const cutoffDate = new Date(todayDate);
    cutoffDate.setDate(cutoffDate.getDate() + 45);
    const cutoffISO = cutoffDate.toISOString().slice(0, 10);

    return (Array.isArray(inventory) ? inventory : [])
      .map((item) => ({ item, expiry: getExpiryDate(item) }))
      .filter(({ expiry }) => expiry && expiry <= cutoffISO)
      .sort((a, b) => a.expiry.localeCompare(b.expiry))
      .map(({ item, expiry }) => ({ ...item, _expiry: expiry, _isExpired: expiry < today }));
  }, [inventory, today]);

  const totalRevenue = useMemo(
    () =>
      invoices
        .filter((i) => i.status !== 'Cancelled')
        .reduce((s, i) => s + Number(i.paidAmount ?? i.paid ?? 0), 0),
    [invoices]
  );

  const todayRevenue = useMemo(
    () =>
      invoices
        .filter((i) => String(i.date || '').slice(0, 10) === today && i.status !== 'Cancelled')
        .reduce((s, i) => s + Number(i.paidAmount ?? i.paid ?? 0), 0),
    [invoices, today]
  );

  const totalPending = useMemo(
    () =>
      invoices
        .filter((i) => i.status !== 'Cancelled')
        .reduce(
          (s, i) =>
            s + Math.max(0, Number(i.totalAmount ?? i.total ?? 0) - Number(i.paidAmount ?? i.paid ?? 0)),
          0
        ),
    [invoices]
  );

  const alertCount = lowStockItems.length + expiryItems.length;
  const activeAlertList = alertTab === 'low-stock' ? lowStockItems : expiryItems;

  const barData = useMemo(
    () => buildLiveAppointmentSeries(appointments, chartRange),
    [appointments, chartRange]
  );
  const displayName = currentUser?.name?.startsWith('Dr.')
    ? currentUser.name
    : `Dr. ${currentUser?.firstName || ''}`;

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[#0B1930] sm:text-[30px]">
            {getGreeting()}, <span className="font-medium text-[#5B6B82]">{displayName}</span>
          </h1>
          <p className="mt-1 text-sm text-[#8492A6]">Here&apos;s your clinic overview for today.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {can?.('patients', 'add') && (
            <Button variant="secondary" size="sm" onClick={() => navigate('/patients?new=1')}>
              <UserPlus className="h-4 w-4" /> Add Patient
            </Button>
          )}
          {can?.('appointments', 'add') && (
            <Button variant="secondary" size="sm" onClick={() => navigate('/appointments?new=1')}>
              <Plus className="h-4 w-4" /> Book Appointment
            </Button>
          )}
          {can?.('prescriptions', 'add') && (
            <Button variant="primary" size="sm" onClick={() => navigate('/prescriptions?new=1')}>
              <FileText className="h-4 w-4" /> Create Prescription
            </Button>
          )}
          {can?.('billing', 'add') && (
            <Button variant="sky" size="sm" onClick={() => navigate('/billing?new=1')}>
              <Receipt className="h-4 w-4" /> Generate Invoice
            </Button>
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Today's Appointments"
          value={todayApts.length}
          subtitle={`${todayApts.filter((a) => a.status === 'Completed').length} completed today`}
          icon={CalendarDays}
          accent="navy"
          onClick={() => navigate('/appointments')}
        />
        <KpiCard
          title="Total Revenue"
          value={formatCurrency(totalRevenue)}
          subtitle={`Pending: ${formatCurrency(totalPending)}`}
          icon={Wallet}
          accent="success"
          onClick={() => navigate('/revenue')}
        />
        <KpiCard
          title="Today's Revenue"
          value={formatCurrency(todayRevenue)}
          subtitle="Collected today"
          icon={Receipt}
          accent="sky"
          onClick={() => navigate('/billing')}
        />
        <KpiCard
          title="Inventory Stock Alert"
          value={alertCount}
          subtitle={`${lowStockItems.length} low · ${expiryItems.length} expiring`}
          icon={AlertTriangle}
          accent={alertCount > 0 ? 'warning' : 'success'}
          onClick={() => navigate('/inventory')}
        />
      </div>

      {/* Middle Analytics Grid: Appointment Overview + Low Stock & Expiry Alerts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <ChartCard
          title="Appointment Overview"
          subtitle="Consultation trends by period"
          icon={CalendarDays}
          className="xl:col-span-7"
          onExpand={() => navigate('/appointments')}
          headerRight={
            <div className="inline-flex items-center rounded-full bg-[#F1F5F9] p-1">
              {[
                { key: 'daily', label: 'Daily' },
                { key: 'weekly', label: 'Weekly' },
                { key: 'monthly', label: 'Monthly' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setChartRange(opt.key)}
                  className={`btn-transition rounded-full px-3 py-1 text-xs font-medium ${
                    chartRange === opt.key
                      ? 'bg-[#142B4A] text-white shadow-xs'
                      : 'text-[#5B6B82] hover:text-[#172B4D]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
        >
          <StripeBarChart
            data={barData}
            dataKey="appointments"
            unitLabel="Appointments"
            height={250}
          />
        </ChartCard>

        <div className="card-surface flex flex-col p-5 xl:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-[#142B4A]" />
              <div>
                <h3 className="text-[16px] font-semibold text-[#0B1930]">Stock &amp; Expiry Alerts</h3>
                <p className="text-xs text-[#8492A6]">Replaces upcoming appointments</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/inventory?filter=${alertTab}`)}
              className="text-xs font-semibold text-[#142B4A] hover:underline"
            >
              Manage
            </button>
          </div>

          <div className="mb-3.5 grid grid-cols-2 rounded-xl bg-[#F1F5F9] p-1">
            <button
              type="button"
              onClick={() => setAlertTab('low-stock')}
              className={`btn-transition flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                alertTab === 'low-stock'
                  ? 'bg-[#142B4A] text-white shadow-xs'
                  : 'text-[#5B6B82] hover:text-[#0B1930]'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Low Stock ({lowStockItems.length})
            </button>
            <button
              type="button"
              onClick={() => setAlertTab('expiry')}
              className={`btn-transition flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                alertTab === 'expiry'
                  ? 'bg-[#142B4A] text-white shadow-xs'
                  : 'text-[#5B6B82] hover:text-[#0B1930]'
              }`}
            >
              <CalendarX2 className="h-3.5 w-3.5" />
              Expiry ({expiryItems.length})
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            {activeAlertList.slice(0, 5).map((item) => {
              const qty = getStockQty(item);
              const reorder = getReorderLevel(item);
              const itemName = item?.name || item?.itemName || 'Inventory Item';

              return (
                <div
                  key={item.id || itemName}
                  onClick={() => navigate(`/inventory?filter=${alertTab}`)}
                  className="btn-transition flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-[#E7ECF2] p-3 hover:border-[#65B9E8] hover:bg-[#F7F9FC]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0B1930]">{itemName}</p>
                    <p className="text-xs text-[#8492A6]">
                      {alertTab === 'low-stock'
                        ? `Stock: ${qty} · Min: ${reorder}`
                        : `Exp: ${formatDate(item._expiry)}`}
                    </p>
                  </div>
                  {alertTab === 'low-stock' ? (
                    <Badge variant={qty === 0 ? 'danger' : 'warning'}>
                      {qty === 0 ? 'Out' : `${qty} left`}
                    </Badge>
                  ) : (
                    <Badge variant={item._isExpired ? 'danger' : 'warning'}>
                      {item._isExpired ? 'Expired' : 'Soon'}
                    </Badge>
                  )}
                </div>
              );
            })}

            {activeAlertList.length === 0 && (
              <div className="flex h-full items-center justify-center rounded-[12px] border border-dashed border-[#E7ECF2] p-6 text-center text-xs text-[#8492A6]">
                {alertTab === 'low-stock'
                  ? 'All inventory items are above reorder level.'
                  : 'No medicines expiring within 45 days.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Full Horizontal Section: Collapsible Today's Appointments Card */}
      <div className="card-surface w-full overflow-hidden">
        <div
          onClick={() => setShowTodayApts((v) => !v)}
          role="button"
          tabIndex={0}
          aria-expanded={showTodayApts}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setShowTodayApts((v) => !v)}
          className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-blue-50/70 sm:px-6"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]">
              <CalendarDays className="h-[19px] w-[19px]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[17px] font-bold text-[#061229]">Today&apos;s Appointments</h3>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                  {todayApts.length}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-600">
                {showTodayApts
                  ? 'Click to hide today’s schedule'
                  : 'Click to view today’s scheduled consultations'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate('/appointments');
              }}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition cursor-pointer"
            >
              View All <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-blue-700">
              {showTodayApts ? (
                <>Hide <ChevronUp className="h-3.5 w-3.5" /></>
              ) : (
                <>Show <ChevronDown className="h-3.5 w-3.5" /></>
              )}
            </span>
          </div>
        </div>

        {showTodayApts && (
          <div className="border-t border-blue-100 px-5 pb-5 pt-3 sm:px-6">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                <th className="pb-3 pr-3">Apt ID</th>
                <th className="px-3 pb-3">Patient</th>
                <th className="px-3 pb-3">Time</th>
                <th className="px-3 pb-3">Consulting Doctor</th>
                <th className="px-3 pb-3">Type</th>
                <th className="px-3 pb-3">Status</th>
                <th className="pb-3 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-50 text-sm">
              {todayApts.map((apt) => (
                <tr
                  key={apt.displayAptId}
                  onClick={() =>
                    navigate('/appointments', {
                      state: { openConsultAptId: apt.id || apt.displayAptId },
                    })
                  }
                  className="cursor-pointer transition-colors hover:bg-blue-50/75"
                >
                  <td className="py-3.5 pr-3 font-mono text-xs font-bold text-blue-700">
                    {apt.displayAptId}
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={apt.patientName} color="#2563eb" size="sm" />
                      <div>
                        <p className="font-bold text-[#061229]">{apt.patientName}</p>
                        <p className="text-xs font-medium text-slate-600">{apt.branch || 'Main Branch'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 font-semibold text-slate-800">
                    {formatTime12h(apt.time)}
                  </td>
                  <td className="px-3 py-3.5 font-medium text-slate-700">{apt.doctorName}</td>
                  <td className="px-3 py-3.5 font-medium text-slate-700">{apt.type}</td>
                  <td className="px-3 py-3.5">
                    <Badge dot>{apt.status}</Badge>
                  </td>
                  <td className="py-3.5 pl-3 text-right">
                    <Button
                      size="xs"
                      variant={apt.status === 'In Consultation' ? 'primary' : 'soft'}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('/appointments', {
                          state: { openConsultAptId: apt.id || apt.displayAptId },
                        });
                      }}
                    >
                      <Stethoscope className="h-3.5 w-3.5" /> Consult
                    </Button>
                  </td>
                </tr>
              ))}
              {todayApts.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm font-medium text-slate-600">
                    No appointments scheduled for today.
                  </td>
                </tr>
              )}
            </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
