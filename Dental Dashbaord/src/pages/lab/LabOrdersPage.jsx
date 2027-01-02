import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FlaskConical,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  IndianRupee,
  Truck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { clinicApi } from '../../services/api';
import {
  PageHeader,
  Button,
  Badge,
  SearchBar,
  Select,
  Modal,
  Input,
  Textarea,
} from '../../components/ui';
import { ReportExportMenu } from '../../components/ui/ReportExportMenu';
import { formatCurrency, formatDate, todayISO } from '../../utils/formatters';

const LAB_WORK_OPTIONS = [
  'Zirconia Crown Fabrication',
  'PFM Crown / Bridge',
  'E-Max Veneer',
  'CBCT 3D Scan',
  'OPG Panoramic X-Ray',
  'Complete Denture',
  'Partial Denture (RPD)',
  'Orthodontic Clear Aligner',
  'Oral Biopsy / Histopathology',
  'Blood Sugar / CBC Lab Test',
  'Custom Lab Work',
];

const LAB_STATUS_OPTIONS = ['Requested', 'In Progress', 'Received', 'Delivered'];

function getStorageKey(clinicId) {
  return `zhanx_lab_orders_${clinicId || 'default'}`;
}

export function LabOrdersPage() {
  const {
    currentClinic,
    currentUser,
    activeBranch,
    patients = [],
    staff = [],
    addInvoice,
    pushToast,
  } = useApp();

  const clinicId = currentClinic?.id || 'default';
  const branchName = activeBranch?.name || 'Main Branch';

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingOrders(true);
    clinicApi
      .getLabOrders()
      .then((res) => {
        if (!active) return;
        setOrders(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (!active) return;
        try {
          const raw = localStorage.getItem(getStorageKey(clinicId));
          setOrders(raw ? JSON.parse(raw) : []);
        } catch {
          setOrders([]);
        }
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [clinicId]);

  const persistOrders = (next) => {
    setOrders(next);
    try {
      localStorage.setItem(getStorageKey(clinicId), JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [periodMode, setPeriodMode] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const doctors = useMemo(
    () => staff.filter((s) => String(s.role || '').toLowerCase() === 'doctor'),
    [staff]
  );

  const [form, setForm] = useState({
    patientId: '',
    doctorId: '',
    labWork: LAB_WORK_OPTIONS[0],
    customWork: '',
    tooth: '',
    labPartner: '',
    orderDate: todayISO(),
    expectedDate: todayISO(),
    cost: '2500',
    notes: '',
  });

  // Auto-open Lab Request modal pre-filled when clicked from Consultation screen
  useEffect(() => {
    const pid = searchParams.get('patientId');
    const did = searchParams.get('doctorId');
    if (pid) {
      setForm((prev) => ({
        ...prev,
        patientId: pid,
        doctorId: did || prev.doctorId,
      }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const yearPrefix = String(now.getFullYear());

    return orders.filter((o) => {
      if (activeBranch?.id && activeBranch.id !== 'ALL' && o.branch && o.branch !== branchName) {
        return false;
      }
      if (statusFilter && o.status !== statusFilter) return false;
      const d = String(o.orderDate || '');
      if (periodMode === 'month' && !d.startsWith(monthPrefix)) return false;
      if (periodMode === 'year' && !d.startsWith(yearPrefix)) return false;
      if (periodMode === 'range') {
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
      }
      if (q) {
        const hay = `${o.id} ${o.patientName} ${o.patientId} ${o.doctorName} ${o.labWork} ${o.labPartner}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, periodMode, fromDate, toDate, activeBranch?.id, branchName]);

  const totalCost = filtered.reduce((sum, o) => sum + Number(o.cost || 0), 0);
  const pendingCount = filtered.filter((o) => o.status === 'Requested' || o.status === 'In Progress').length;
  const completedCount = filtered.filter((o) => o.status === 'Received' || o.status === 'Delivered').length;

  const handleCreateOrder = (e) => {
    e.preventDefault();
    const pat = patients.find((p) => String(p.id) === String(form.patientId));
    const doc = doctors.find((d) => String(d.id) === String(form.doctorId)) || currentUser;
    const workName = form.labWork === 'Custom Lab Work' ? form.customWork.trim() || 'Custom Lab Work' : form.labWork;
    const costNum = Number(form.cost || 0);
    const id = `LAB-${Math.floor(1000 + Math.random() * 8999)}`;

    const newOrder = {
      id,
      clinicId,
      branch: branchName,
      patientId: pat?.id || form.patientId || '',
      patientName: pat?.name || 'Patient',
      doctorId: doc?.id || '',
      doctorName: doc?.name || 'Doctor',
      labWork: workName,
      tooth: form.tooth.trim(),
      labPartner: form.labPartner.trim() || 'External Dental Lab',
      orderDate: form.orderDate || todayISO(),
      expectedDate: form.expectedDate || todayISO(),
      cost: costNum,
      notes: form.notes.trim(),
      status: 'Requested',
    };

    persistOrders([newOrder, ...orders]);
    clinicApi.createLabOrder({ ...newOrder, branchId: activeBranch?.id || 'BR-01' }).catch(() => {
      pushToast?.('Lab order saved locally (database sync retry pending).', 'warning');
    });

    // Automatically add Lab Fee to Invoices & Billing
    if (addInvoice && costNum > 0) {
      addInvoice({
        patientId: newOrder.patientId,
        patientName: newOrder.patientName,
        doctorId: newOrder.doctorId,
        doctorName: newOrder.doctorName,
        date: newOrder.orderDate,
        items: [
          {
            name: `Lab: ${workName}${newOrder.tooth ? ` (Tooth #${newOrder.tooth})` : ''}`,
            type: 'Lab',
            qty: 1,
            price: costNum,
          },
        ],
        total: costNum,
        paid: 0,
        status: 'Pending',
        notes: `Auto-added from Lab Order ${id} (${newOrder.labPartner})`,
      });
    }

    pushToast?.(`Lab order ${id} created${costNum > 0 ? ` & ₹${costNum} added to Billing.` : '.'}`, 'success');
    setModalOpen(false);
    setForm({
      patientId: '',
      doctorId: '',
      labWork: LAB_WORK_OPTIONS[0],
      customWork: '',
      tooth: '',
      labPartner: '',
      orderDate: todayISO(),
      expectedDate: todayISO(),
      cost: '2500',
      notes: '',
    });
  };

  const handleStatusChange = (id, nextStatus) => {
    persistOrders(orders.map((o) => (o.id === id ? { ...o, status: nextStatus } : o)));
    clinicApi.updateLabOrder(id, { status: nextStatus }).catch(() => {});
    pushToast?.(`Lab order ${id} marked as ${nextStatus}.`, 'info');
  };

  const handleDelete = (id) => {
    persistOrders(orders.filter((o) => o.id !== id));
    clinicApi.deleteLabOrder(id).catch(() => {});
    pushToast?.(`Lab order ${id} removed.`, 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dental Lab Orders & Requests"
        subtitle="Track crowns, scans, biopsies, and external lab work with automatic billing sync."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ReportExportMenu
              title="Dental Lab Orders Report"
              filename="lab-orders-report"
              columns={[
                { key: 'id', label: 'Lab ID' },
                { key: 'patientName', label: 'Patient' },
                { key: 'doctorName', label: 'Doctor' },
                { key: 'labWork', label: 'Lab Work / Test' },
                { key: 'labPartner', label: 'Lab Partner' },
                { key: 'orderDate', label: 'Order Date', format: (v) => formatDate(v) },
                { key: 'cost', label: 'Cost', format: (v) => formatCurrency(v) },
                { key: 'status', label: 'Status' },
              ]}
              rows={filtered}
            />
            <Button variant="primary" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" /> New Lab Request
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-surface flex items-center justify-between p-5">
          <div>
            <p className="text-xs font-semibold uppercase text-[#8492A6]">Total Lab Orders</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0B1930]">{filtered.length}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#063B7E]">
            <FlaskConical className="h-5 w-5" />
          </span>
        </div>
        <div className="card-surface flex items-center justify-between p-5">
          <div>
            <p className="text-xs font-semibold uppercase text-[#8492A6]">Pending / In Progress</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">{pendingCount}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Clock className="h-5 w-5" />
          </span>
        </div>
        <div className="card-surface flex items-center justify-between p-5">
          <div>
            <p className="text-xs font-semibold uppercase text-[#8492A6]">Received / Delivered</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600">{completedCount}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </span>
        </div>
        <div className="card-surface flex items-center justify-between p-5">
          <div>
            <p className="text-xs font-semibold uppercase text-[#8492A6]">Total Lab Charges</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0B1930]">{formatCurrency(totalCost)}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7]">
            <IndianRupee className="h-5 w-5" />
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface flex flex-wrap items-center gap-3 p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search lab ID, patient, test, partner..."
          className="min-w-[220px] flex-1"
        />
        <Select containerClassName="w-[170px]" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {LAB_STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <Select containerClassName="w-[160px]" value={periodMode} onChange={(e) => setPeriodMode(e.target.value)}>
          <option value="all">All Time</option>
          <option value="month">This Month</option>
          <option value="year">This Year</option>
          <option value="range">Custom Range</option>
        </Select>
        {periodMode === 'range' && (
          <>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-36" />
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-36" />
          </>
        )}
      </div>

      {/* Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                <th className="px-5 py-3.5">Lab ID</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Lab Work / Test</th>
                <th className="px-4 py-3.5">Lab Partner</th>
                <th className="px-4 py-3.5">Order / Due</th>
                <th className="px-4 py-3.5">Cost</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-xs text-[#8492A6]">
                    No lab orders yet. Click <strong>New Lab Request</strong> to create one (charges auto-sync to Billing).
                  </td>
                </tr>
              ) : (
                filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#063B7E]">{o.id}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#0B1930]">{o.patientName}</p>
                      <p className="font-mono text-[11px] text-[#64748B]">{o.patientId || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0B1930]">{o.labWork}</p>
                      {o.tooth && <p className="text-[11px] text-[#64748B]">Tooth #{o.tooth}</p>}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5B6B82]">
                      <span className="inline-flex items-center gap-1">
                        <Truck className="h-3.5 w-3.5 text-[#8492A6]" /> {o.labPartner}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5B6B82]">
                      <p>{formatDate(o.orderDate)}</p>
                      <p className="text-[11px] text-[#8492A6]">Due: {formatDate(o.expectedDate)}</p>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-[#0B1930]">{formatCurrency(o.cost)}</td>
                    <td className="px-4 py-3.5">
                      <select
                        value={o.status}
                        onChange={(e) => handleStatusChange(o.id, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[#0B1930]"
                      >
                        {LAB_STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(o.id)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Lab Order"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Lab Order Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Dental Lab Request"
        subtitle="Lab fee is automatically added as a Pending charge in Invoices & Billing."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreateOrder}>
              <FlaskConical className="h-4 w-4" /> Create Lab Order &amp; Add to Bill
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateOrder} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Patient *"
            value={form.patientId}
            onChange={(e) => setForm((p) => ({ ...p, patientId: e.target.value }))}
            required
          >
            <option value="">Select Patient</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.id})
              </option>
            ))}
          </Select>
          <Select
            label="Referring Doctor"
            value={form.doctorId}
            onChange={(e) => setForm((p) => ({ ...p, doctorId: e.target.value }))}
          >
            <option value="">{currentUser?.name || 'Current Doctor'}</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </Select>
          <Select
            label="Lab Work / Test *"
            value={form.labWork}
            onChange={(e) => setForm((p) => ({ ...p, labWork: e.target.value }))}
          >
            {LAB_WORK_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </Select>
          <Input
            label="Tooth # (Optional)"
            placeholder="e.g., 14, 21"
            value={form.tooth}
            onChange={(e) => setForm((p) => ({ ...p, tooth: e.target.value }))}
          />
          {form.labWork === 'Custom Lab Work' && (
            <div className="sm:col-span-2">
              <Input
                label="Custom Lab Work Name *"
                value={form.customWork}
                onChange={(e) => setForm((p) => ({ ...p, customWork: e.target.value }))}
                required
              />
            </div>
          )}
          <Input
            label="Lab Partner / Center"
            placeholder="e.g., Apollo Dental Lab"
            value={form.labPartner}
            onChange={(e) => setForm((p) => ({ ...p, labPartner: e.target.value }))}
          />
          <Input
            label="Lab Fee (₹) — Auto-added to Billing *"
            type="number"
            min="0"
            value={form.cost}
            onChange={(e) => setForm((p) => ({ ...p, cost: e.target.value }))}
            required
          />
          <Input
            label="Order Date"
            type="date"
            value={form.orderDate}
            onChange={(e) => setForm((p) => ({ ...p, orderDate: e.target.value }))}
          />
          <Input
            label="Expected Delivery"
            type="date"
            value={form.expectedDate}
            onChange={(e) => setForm((p) => ({ ...p, expectedDate: e.target.value }))}
          />
          <div className="sm:col-span-2">
            <Textarea
              label="Shade / Instructions / Notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="e.g., Shade A2, urgent delivery..."
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
