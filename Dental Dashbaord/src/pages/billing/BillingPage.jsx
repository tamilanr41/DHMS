import { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Eye,
  CreditCard,
  Printer,
  MessageCircle,
  Mail,
  XCircle,
  Trash2,
  Download,
  Edit3,
  Pill,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ReportExportMenu } from '../../components/ui/ReportExportMenu';
import { printInvoiceReceipt } from '../../utils/printReceipt';
import {
  PageHeader,
  Button,
  Badge,
  SearchBar,
  Select,
  Modal,
  Input,
  ConfirmDialog,
} from '../../components/ui';
import { ShareModal } from '../../components/modals/ShareModal';
import { exportService } from '../../services/api';
import {
  formatCurrency,
  formatDate,
  todayISO,
  exportToCSV,
  buildWhatsAppTemplate,
} from '../../utils/formatters';

const RX_INVOICES_STORAGE_KEY = 'dentaflow_rx_invoices_v1';

function readStoredRxInvoices() {
  try {
    const raw = window.localStorage.getItem(RX_INVOICES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getPatientName(patient) {
  if (!patient) return 'Patient';
  const direct = String(patient.name || patient.fullName || '')
    .replace(/\bundefined\b|\bnull\b/gi, '')
    .trim();
  if (direct) return direct;
  const full = `${patient.firstName || ''} ${patient.lastName || ''}`
    .replace(/\bundefined\b|\bnull\b/gi, '')
    .trim();
  return full || patient.patientId || patient.id || 'Patient';
}

function normalizeText(raw) {
  return String(raw || '')
    .replace(/\b(tab\.?|cap\.?|syr\.?|inj\.?|gel|ointment|mouthwash)\b/gi, '')
    .replace(/\d+\s*(mg|ml|mcg|g|%)\b/gi, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extractMedQty(med) {
  if (Number(med?.quantity) > 0) return Number(med.quantity);
  const daysMatch = String(med?.duration || '').match(/(\d+)/);
  const days = daysMatch ? Math.max(1, Number(daysMatch[1])) : 1;
  const freqStr = String(med?.frequency || '').toLowerCase();
  let perDay = 1;
  if (freqStr.includes('thrice') || freqStr.includes('3')) perDay = 3;
  else if (freqStr.includes('twice') || freqStr.includes('2')) perDay = 2;
  const doseMatch = String(med?.dosage || '').match(/(\d+(?:\.\d+)?)/);
  const dose = doseMatch ? Math.max(1, Math.ceil(Number(doseMatch[1]))) : 1;
  return Math.max(1, dose * perDay * (freqStr.includes('sos') ? 1 : days));
}

function findInventoryPrice(inventory = [], medName = '') {
  const cleanMed = normalizeText(medName);
  if (!cleanMed) return 0;
  const match = inventory.find((item) => {
    const itemName = String(item.name || '').toLowerCase();
    const itemNorm = normalizeText(item.name);
    return (
      itemName.includes(medName.toLowerCase()) ||
      medName.toLowerCase().includes(itemName) ||
      (itemNorm && (itemNorm.includes(cleanMed) || cleanMed.includes(itemNorm)))
    );
  });
  return Number(match?.price || 0);
}

function computeInvoiceTotal(inv) {
  if (typeof inv.totalAmount === 'number') return inv.totalAmount;
  const subtotal = (inv.items || []).reduce(
    (s, it) => s + Number(it.qty || 0) * Number(it.unitPrice ?? it.rate ?? 0),
    0
  );
  return Math.max(0, subtotal - Number(inv.discount || 0));
}

export function BillingPage() {
  const {
    invoices = [],
    patients = [],
    staff = [],
    inventory = [],
    prescriptions = [],
    currentClinic,
    globalSearch = '',
    addInvoice,
    updateInvoice,
    recordPayment,
    cancelInvoice,
    can,
  } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const doctors = useMemo(() => staff.filter((s) => s.role === 'doctor'), [staff]);

  const patientParam = searchParams.get('patientId') || searchParams.get('patient') || '';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [periodMode, setPeriodMode] = useState('all'); // 'all' | 'month' | 'year' | 'range'
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [localRxInvoices, setLocalRxInvoices] = useState(() => readStoredRxInvoices());

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailInv, setDetailInv] = useState(null);
  const [payInv, setPayInv] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [shareState, setShareState] = useState({ open: false, channel: 'whatsapp', inv: null });

  const [form, setForm] = useState({
    patientId: patients[0]?.id || '',
    patientCode: '',
    prescriptionId: '',
    doctorId: doctors[0]?.id || '',
    date: todayISO(),
    discount: 0,
    paidAmount: 0,
    paymentMethod: 'GPay',
    items: [{ description: 'Dental Consultation', qty: 1, unitPrice: 500, isMedicine: false }],
  });

  const [payForm, setPayForm] = useState({ amount: '', method: 'GPay', note: '' });

  const persistLocalRxInvoices = useCallback((nextList) => {
    setLocalRxInvoices(nextList);
    try {
      window.localStorage.setItem(RX_INVOICES_STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage errors
    }
  }, []);

  const buildItemsFromMedicines = useCallback(
    (medicines = []) =>
      (medicines || [])
        .filter((m) => String(m?.name || '').trim())
        .map((m) => {
          const qty = extractMedQty(m);
          const unitPrice = findInventoryPrice(inventory, m.name);
          return {
            description: `${m.name} (${m.dosage || '1 tab'} · ${m.duration || '5 days'})`,
            qty,
            unitPrice,
            isMedicine: true,
          };
        }),
    [inventory]
  );

  // Listen for prescription issue -> auto-create invoice with medicines
  useEffect(() => {
    const onRxInvoiceReady = (event) => {
      const detail = event?.detail;
      if (!detail) return;

      const rxId = detail.prescriptionId || `RX-${Date.now()}`;
      const matchedPatient = patients.find(
        (p) => p.id === detail.patientId || p.patientId === detail.patientCode
      );
      const medItems = buildItemsFromMedicines(detail.medicines || []);
      const items =
        medItems.length > 0
          ? medItems
          : [{ description: 'Dental Consultation', qty: 1, unitPrice: 500, isMedicine: false }];

      const subtotal = items.reduce((s, it) => s + Number(it.qty) * Number(it.unitPrice), 0);

      const alreadyInContext = invoices.some((inv) => inv.prescriptionId === rxId);
      const alreadyInLocal = localRxInvoices.some((inv) => inv.prescriptionId === rxId);
      if (alreadyInContext || alreadyInLocal) return;

      const draftInvoice = {
        id: `INV-${String(Date.now()).slice(-5)}`,
        patientId: matchedPatient?.id || detail.patientId,
        patientCode: detail.patientCode || matchedPatient?.patientId || detail.patientId,
        patientName: detail.patientName || getPatientName(matchedPatient),
        contact: matchedPatient?.phone || '',
        doctorId: doctors[0]?.id || '',
        doctorName: doctors[0]?.name || 'Doctor',
        prescriptionId: rxId,
        date: todayISO(),
        discount: 0,
        paidAmount: 0,
        totalAmount: subtotal,
        paymentMethod: 'GPay',
        status: 'Pending',
        items,
      };

      if (typeof addInvoice === 'function') {
        addInvoice(draftInvoice);
      }
      persistLocalRxInvoices([draftInvoice, ...localRxInvoices]);
    };

    window.addEventListener('dentaflow:prescription-invoice-ready', onRxInvoiceReady);
    return () => {
      window.removeEventListener('dentaflow:prescription-invoice-ready', onRxInvoiceReady);
    };
  }, [invoices, localRxInvoices, patients, doctors, buildItemsFromMedicines, addInvoice, persistLocalRxInvoices]);

  const mergedInvoices = useMemo(() => {
    const contextRxIds = new Set(invoices.map((i) => i.prescriptionId).filter(Boolean));
    const extras = localRxInvoices.filter((i) => !contextRxIds.has(i.prescriptionId));
    return [...extras, ...invoices].map((inv) => {
      const totalAmount = computeInvoiceTotal(inv);
      const paidAmount = Number(inv.paidAmount || 0);
      const matchedPatient = patients.find(
        (p) => p.id === inv.patientId || p.patientId === inv.patientCode || p.patientId === inv.patientId
      );
      return {
        ...inv,
        patientCode: inv.patientCode || matchedPatient?.patientId || inv.patientId,
        patientName: inv.patientName || getPatientName(matchedPatient),
        totalAmount,
        paidAmount,
      };
    });
  }, [invoices, localRxInvoices, patients]);

  const openNew = useCallback(
    (presetPatient) => {
      const matched = patients.find(
        (p) => p.id === presetPatient || p.patientId === presetPatient
      );
      setEditing(null);
      setForm({
        patientId: matched?.id || patients[0]?.id || '',
        patientCode: matched?.patientId || '',
        prescriptionId: '',
        doctorId: doctors[0]?.id || '',
        date: todayISO(),
        discount: 0,
        paidAmount: 0,
        paymentMethod: 'GPay',
        items: [{ description: 'Dental Consultation', qty: 1, unitPrice: 500, isMedicine: false }],
      });
      setFormOpen(true);
    },
    [patients, doctors]
  );

  useEffect(() => {
    if (searchParams.get('new') === '1' && can('billing', 'add')) {
      const presetPatient = searchParams.get('patient') || patients[0]?.id || '';
      openNew(presetPatient);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, can, patients, openNew]);

  const openEdit = (inv) => {
    const linkedRx = prescriptions.find(
      (rx) =>
        rx.id === inv.prescriptionId ||
        (inv.patientId && rx.patientId === inv.patientId && rx.date === inv.date)
    );
    const existingItems = (inv.items || []).map((it) => ({
      description: it.description || it.name || '',
      qty: Number(it.qty || 1),
      unitPrice: Number(it.unitPrice ?? it.rate ?? 0),
      isMedicine: Boolean(it.isMedicine),
    }));

    const rxMedItems = linkedRx ? buildItemsFromMedicines(linkedRx.medicines || []) : [];
    const existingNames = new Set(existingItems.map((i) => i.description.toLowerCase()));
    const missingRxMeds = rxMedItems.filter((m) => !existingNames.has(m.description.toLowerCase()));

    setEditing(inv);
    setForm({
      patientId: inv.patientId,
      patientCode: inv.patientCode || '',
      prescriptionId: inv.prescriptionId || linkedRx?.id || '',
      doctorId: inv.doctorId || doctors[0]?.id || '',
      date: inv.date || todayISO(),
      discount: inv.discount || 0,
      paidAmount: inv.paidAmount || 0,
      paymentMethod: inv.paymentMethod || 'GPay',
      items:
        [...existingItems, ...missingRxMeds].length > 0
          ? [...existingItems, ...missingRxMeds]
          : [{ description: 'Dental Consultation', qty: 1, unitPrice: 500, isMedicine: false }],
    });
    setFormOpen(true);
  };

  const syncInventoryPricesIntoForm = () => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        const cleanName = it.description.replace(/\s*\(.*?\)\s*$/, '').trim();
        const price = findInventoryPrice(inventory, cleanName);
        if (!price) return it;
        return { ...it, unitPrice: price, isMedicine: true };
      }),
    }));
  };

  const calcSubtotal = form.items.reduce(
    (s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0),
    0
  );
  const calcTotal = Math.max(0, calcSubtotal - Number(form.discount || 0));

  const handleSave = (e) => {
    e?.preventDefault?.();
    const validItems = form.items.filter((i) => String(i.description || '').trim());
    if (!form.patientId || validItems.length === 0) return;

    const payload = {
      ...form,
      discount: Number(form.discount || 0),
      totalAmount: calcTotal,
      items: validItems,
    };

    if (editing) {
      if (typeof updateInvoice === 'function') {
        updateInvoice(editing.id, payload);
      }
      const nextLocal = localRxInvoices.map((inv) =>
        inv.id === editing.id ? { ...inv, ...payload } : inv
      );
      persistLocalRxInvoices(nextLocal);
    } else {
      if (typeof addInvoice === 'function') {
        addInvoice(payload);
      }
    }
    setFormOpen(false);
  };

  const handleRecordPayment = (e) => {
    e?.preventDefault?.();
    if (!payInv || !payForm.amount) return;
    recordPayment(payInv.id, payForm);
    setPayInv(null);
  };

  const filtered = useMemo(() => {
    const q = (search || globalSearch).trim().toLowerCase();
    const pParam = patientParam.trim().toLowerCase();
    return mergedInvoices.filter((inv) => {
      if (pParam) {
        const codeMatch = String(inv.patientCode || '').toLowerCase() === pParam;
        const idMatch = String(inv.patientId || '').toLowerCase() === pParam;
        if (!codeMatch && !idMatch) return false;
      }
      if (statusFilter && inv.status !== statusFilter) return false;
      const d = String(inv.date || inv.invoiceDate || '');
      const now = new Date();
      const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const yearPrefix = String(now.getFullYear());
      if (periodMode === 'month' && !d.startsWith(monthPrefix)) return false;
      if (periodMode === 'year' && !d.startsWith(yearPrefix)) return false;
      if (periodMode === 'range') {
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
      }
      if (
        q &&
        !`${inv.id} ${inv.patientCode || ''} ${inv.patientName} ${inv.doctorName} ${inv.paymentMethod || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [mergedInvoices, search, globalSearch, statusFilter, patientParam, periodMode, fromDate, toDate]);

  const handleExport = () => {
    exportToCSV(
      'clinic-invoices',
      [
        { label: 'Invoice ID', key: 'id' },
        { label: 'Patient ID', key: 'patientCode' },
        { label: 'Patient', key: 'patientName' },
        { label: 'Date', key: 'date' },
        { label: 'Total Amount', key: 'totalAmount' },
        { label: 'Paid Amount', key: 'paidAmount' },
        { label: 'Pending', value: (r) => r.totalAmount - r.paidAmount },
        { label: 'Method', key: 'paymentMethod' },
        { label: 'Status', key: 'status' },
      ],
      filtered
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoices & Billing"
        subtitle="Auto-synced from prescriptions & inventory. Edit service charges and tablet amounts anytime."
        actions={
          <>
            {can('billing', 'export') && (
              <ReportExportMenu
                title="Invoices & Billing Report"
                filename="billing-invoices-report"
                columns={[
                  { key: 'id', label: 'Invoice ID' },
                  { key: 'patientName', label: 'Patient' },
                  { key: 'date', label: 'Date' },
                  { key: 'totalAmount', label: 'Total Amount', format: (v, r) => v ?? r.total ?? 0 },
                  { key: 'paidAmount', label: 'Paid Amount', format: (v, r) => v ?? r.paid ?? 0 },
                  { key: 'status', label: 'Status' },
                ]}
                rows={filtered}
                label="Export Report"
              />
            )}
            {can('billing', 'add') && (
              <Button variant="primary" onClick={() => openNew()}>
                <Plus className="h-4 w-4" /> Create Invoice
              </Button>
            )}
          </>
        }
      />

      {patientParam && (
        <div className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
          <span>
            Showing invoices for Patient ID: <strong className="font-mono">{patientParam}</strong>. Click{' '}
            <strong>Edit (pencil)</strong> to add service charges and medicine amounts.
          </span>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="font-semibold underline cursor-pointer"
          >
            Show all patients
          </button>
        </div>
      )}

      <div className="card-surface p-4 flex flex-wrap gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search invoice ID, patient ID, name, method..."
          className="flex-1 min-w-[240px]"
        />
        <Select
          containerClassName="w-[190px]"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Partially Paid">Partially Paid</option>
          <option value="Pending">Pending</option>
          <option value="Cancelled">Cancelled</option>
        </Select>
        <Select
          containerClassName="w-[170px]"
          value={periodMode}
          onChange={(e) => setPeriodMode(e.target.value)}
        >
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

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase tracking-wide text-[#8492A6]">
                <th className="px-5 py-3.5">Invoice ID</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Charges / Source</th>
                <th className="px-4 py-3.5">Invoice Date</th>
                <th className="px-4 py-3.5">Total Amount</th>
                <th className="px-4 py-3.5">Paid Amount</th>
                <th className="px-4 py-3.5">Pending</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((inv) => {
                const pending =
                  inv.status === 'Cancelled' ? 0 : Math.max(0, inv.totalAmount - inv.paidAmount);
                const medCount = (inv.items || []).filter((i) => i.isMedicine).length;
                return (
                  <tr key={inv.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#142B4A]">
                      {inv.id}
                      {inv.prescriptionId && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-sky-700 border border-sky-200">
                          <Pill className="h-2.5 w-2.5" /> {medCount || 'Rx'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0B1930]">
                        {inv.patientName}{' '}
                        {inv.patientCode && (
                          <span className="font-mono text-[11px] text-[#5B6B82]">
                            ({inv.patientCode})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#8492A6]">{inv.doctorName}</p>
                    </td>
                    <td className="px-4 py-3.5 max-w-[260px]">
                      {(() => {
                        const firstItem = (inv.items || [])[0];
                        const srcType = firstItem?.type || inv.source || (inv.prescriptionId ? 'Medicine' : 'Service');
                        const itemLabel = firstItem?.name || firstItem?.description || inv.notes || 'General Charge';
                        const badgeCls =
                          srcType === 'Lab'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : srcType === 'Treatment'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : srcType === 'Consultation'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200';
                        return (
                          <div className="space-y-0.5">
                            <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeCls}`}>
                              {srcType}
                            </span>
                            <p className="truncate text-xs font-medium text-[#334155]" title={itemLabel}>
                              {itemLabel}
                              {(inv.items || []).length > 1 ? ` +${inv.items.length - 1} more` : ''}
                            </p>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3.5 text-[#5B6B82]">{formatDate(inv.date)}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#0B1930]">
                      {formatCurrency(inv.totalAmount)}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#24A47F]">
                      {formatCurrency(inv.paidAmount)}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#C84349]">
                      {formatCurrency(pending)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge dot>{inv.status}</Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailInv(inv)}
                          title="View / Print PDF"
                          className="rounded-lg p-1.5 text-[#5B6B82] hover:bg-[#EAF6FC] hover:text-[#142B4A] cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {can('billing', 'edit') && inv.status !== 'Paid' && inv.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayInv(inv);
                              setPayForm({ amount: String(pending), method: 'GPay', note: '' });
                            }}
                            title="Record Payment"
                            className="rounded-lg p-1.5 text-[#24A47F] hover:bg-[#E9F8F3] cursor-pointer"
                          >
                            <CreditCard className="h-4 w-4" />
                          </button>
                        )}
                        {can('billing', 'edit') && inv.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => openEdit(inv)}
                            title="Edit Service Charge & Medicines"
                            className="rounded-lg p-1.5 text-[#142B4A] hover:bg-[#EAF6FC] cursor-pointer"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShareState({ open: true, channel: 'whatsapp', inv })}
                          title="Send Invoice via WhatsApp"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#E9F8F3] px-2 py-1 text-[11px] font-bold text-[#147a5b] hover:bg-[#d3f2e7] cursor-pointer"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span className="hidden xl:inline">WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShareState({ open: true, channel: 'email', inv })}
                          title="Email Template"
                          className="rounded-lg p-1.5 text-[#65B9E8] hover:bg-[#EAF6FC] cursor-pointer"
                        >
                          <Mail className="h-4 w-4" />
                        </button>
                        {can('billing', 'cancel') && inv.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(inv)}
                            title="Cancel Invoice"
                            className="rounded-lg p-1.5 text-[#E56B70] hover:bg-[#FDEEEF] cursor-pointer"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Invoice Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Invoice ${editing.id} — Service & Medicine Billing` : 'Create Dental Invoice'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {editing ? 'Update Invoice' : 'Save Invoice'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select
              label="Patient"
              required
              value={form.patientId}
              onChange={(e) => {
                const p = patients.find((pt) => pt.id === e.target.value);
                setForm({
                  ...form,
                  patientId: e.target.value,
                  patientCode: p?.patientId || '',
                });
              }}
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {getPatientName(p)} {p.patientId ? `(${p.patientId})` : ''}
                </option>
              ))}
            </Select>
            <Select
              label="Consulting Doctor"
              value={form.doctorId}
              onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
            <Input
              label="Invoice Date"
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E7ECF2] bg-[#FAFBFD] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0B1930]">
                Treatment / Service Charges &amp; Prescribed Medicines
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  onClick={syncInventoryPricesIntoForm}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Sync Inventory Rates
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="soft"
                  onClick={() =>
                    setForm({
                      ...form,
                      items: [
                        ...form.items,
                        { description: 'Dental Service Charge', qty: 1, unitPrice: 500, isMedicine: false },
                      ],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Service
                </Button>
              </div>
            </div>

            {/* Top header once */}
            <div className="hidden sm:grid sm:grid-cols-12 gap-3 px-3 text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              <span className="sm:col-span-6">Service / Medicine</span>
              <span className="sm:col-span-2">Quantity</span>
              <span className="sm:col-span-3">Amount (₹)</span>
              <span className="sm:col-span-1" />
            </div>

            <div className="space-y-2.5">
              {form.items.map((it, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:grid-cols-12 items-center"
                >
                  <Input
                    containerClassName="sm:col-span-6"
                    placeholder="e.g. Dental Consultation"
                    value={it.description}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setForm({ ...form, items: next });
                    }}
                  />
                  <Input
                    containerClassName="sm:col-span-2"
                    type="number"
                    min="1"
                    placeholder="1"
                    value={it.qty}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], qty: e.target.value };
                      setForm({ ...form, items: next });
                    }}
                  />
                  <Input
                    containerClassName="sm:col-span-3"
                    type="number"
                    min="0"
                    placeholder="500"
                    value={it.unitPrice}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], unitPrice: e.target.value };
                      setForm({ ...form, items: next });
                    }}
                  />
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })
                      }
                      aria-label="Remove line item"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#E56B70] hover:bg-[#FDEEEF] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Discount (₹)"
              type="number"
              min="0"
              value={form.discount}
              onChange={(e) => setForm({ ...form, discount: e.target.value })}
            />
            {!editing && (
              <>
                <Input
                  label="Initial Payment (₹)"
                  type="number"
                  min="0"
                  max={calcTotal}
                  value={form.paidAmount}
                  onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                />
                <Select
                  label="Payment Method"
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  options={['Cash', 'UPI', 'GPay', 'Other']}
                />
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EAF6FC] px-5 py-4 text-sm">
            <span className="text-[#145880]">
              Subtotal: <strong>{formatCurrency(calcSubtotal)}</strong> · Discount:{' '}
              <strong>{formatCurrency(form.discount)}</strong>
            </span>
            <span className="text-lg font-bold text-[#0B1930]">
              Total: {formatCurrency(calcTotal)}
            </span>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payInv)}
        onClose={() => setPayInv(null)}
        title={`Record Payment — ${payInv?.id}`}
        subtitle={`Balance due: ${payInv ? formatCurrency(payInv.totalAmount - payInv.paidAmount) : ''}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayInv(null)}>
              Cancel
            </Button>
            <Button variant="success" onClick={handleRecordPayment}>
              Record Payment
            </Button>
          </>
        }
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <Input
            label="Amount Received (₹)"
            type="number"
            min="1"
            required
            value={payForm.amount}
            onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
          />
          <Select
            label="Payment Method"
            value={payForm.method}
            onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
            options={['Cash', 'UPI', 'GPay', 'Other']}
          />
          <Input
            label="Reference / Note"
            value={payForm.note}
            onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
            placeholder="UPI ref number or cash receipt note"
          />
        </form>
      </Modal>

      {/* Printable Invoice Details Modal */}
      <Modal
        open={Boolean(detailInv)}
        onClose={() => setDetailInv(null)}
        title={`Invoice Details — ${detailInv?.id}`}
        size="lg"
        footer={
          detailInv && (
            <>
              <Button variant="secondary" onClick={() => setDetailInv(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => printInvoiceReceipt(detailInv, currentClinic)}
              >
                <Printer className="h-4 w-4" /> Print / Download PDF
              </Button>
            </>
          )
        }
      >
        {detailInv && (
          <div className="print-area space-y-5 rounded-[14px] border border-[#E7ECF2] bg-white p-6">
            <div className="flex flex-wrap justify-between gap-4 border-b border-[#E7ECF2] pb-4">
              <div>
                <h3 className="text-xl font-bold text-[#0B1930]">{currentClinic.name}</h3>
                <p className="text-xs text-[#5B6B82]">{currentClinic.address}</p>
                <p className="text-xs text-[#8492A6]">
                  GST: {currentClinic.gst} · {currentClinic.phone}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-bold text-[#142B4A]">{detailInv.id}</p>
                <p className="text-xs text-[#8492A6]">Date: {formatDate(detailInv.date)}</p>
                <div className="mt-1">
                  <Badge dot>{detailInv.status}</Badge>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-4 text-xs">
              <div>
                <p className="text-[#8492A6]">Billed To</p>
                <p className="text-sm font-bold text-[#0B1930]">{detailInv.patientName}</p>
                <p className="text-[#5B6B82]">{detailInv.contact}</p>
              </div>
              <div className="text-right">
                <p className="text-[#8492A6]">Consulting Doctor</p>
                <p className="text-sm font-bold text-[#0B1930]">{detailInv.doctorName}</p>
                <p className="text-[#5B6B82]">{detailInv.branch}</p>
              </div>
            </div>

            <table className="w-full text-left text-sm border border-[#E7ECF2]">
              <thead className="bg-[#F7F9FC] text-xs uppercase text-[#8492A6]">
                <tr>
                  <th className="p-3">Service / Medicine Description</th>
                  <th className="p-3 text-right">Quantity</th>
                  <th className="p-3 text-right">Amount</th>
                  <th className="p-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECF2]">
                {(detailInv.items || []).map((it, i) => {
                  const unitPrice = Number(it.unitPrice ?? it.rate ?? 0);
                  return (
                    <tr key={i}>
                      <td className="p-3 font-medium text-[#0B1930]">
                        {it.description || it.name}
                      </td>
                      <td className="p-3 text-right">{it.qty}</td>
                      <td className="p-3 text-right">{formatCurrency(unitPrice)}</td>
                      <td className="p-3 text-right font-semibold">
                        {formatCurrency(Number(it.qty || 0) * unitPrice)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="ml-auto max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5B6B82]">
                <span>Subtotal</span>
                <span>{formatCurrency(detailInv.totalAmount + (detailInv.discount || 0))}</span>
              </div>
              <div className="flex justify-between text-[#5B6B82]">
                <span>Discount</span>
                <span>-{formatCurrency(detailInv.discount || 0)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E7ECF2] pt-2 text-base font-bold text-[#0B1930]">
                <span>Total</span>
                <span>{formatCurrency(detailInv.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-[#24A47F] font-semibold">
                <span>Paid</span>
                <span>{formatCurrency(detailInv.paidAmount)}</span>
              </div>
              <div className="flex justify-between text-[#C84349] font-semibold">
                <span>Balance Due</span>
                <span>{formatCurrency(Math.max(0, detailInv.totalAmount - detailInv.paidAmount))}</span>
              </div>
            </div>

            {detailInv.payments?.length > 0 && (
              <div className="border-t border-[#E7ECF2] pt-3">
                <p className="mb-2 text-xs font-semibold uppercase text-[#8492A6]">Payment History</p>
                <div className="space-y-1.5 text-xs">
                  {detailInv.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex justify-between rounded-lg bg-[#F7F9FC] px-3 py-2"
                    >
                      <span>
                        {formatDate(p.date)} · <strong>{p.method}</strong> ({p.note})
                      </span>
                      <span className="font-bold text-[#24A47F]">{formatCurrency(p.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() =>
          cancelTarget &&
          cancelInvoice(cancelTarget.id, 'Cancelled via Billing screen — retained for audit')
        }
        title="Cancel Invoice?"
        description={`Invoice ${cancelTarget?.id} will be marked Cancelled and kept permanently in the audit log. Financial records are never silently deleted.`}
        confirmLabel="Cancel Invoice"
      />

      <ShareModal
        open={shareState.open}
        onClose={() => setShareState({ open: false, channel: 'whatsapp', inv: null })}
        channel={shareState.channel}
        entityId={shareState.inv?.id}
        recipientPhone={shareState.inv?.contact || ''}
        recipientEmail={shareState.inv?.email || ''}
        subject={shareState.inv ? `Invoice ${shareState.inv.id} — ${currentClinic.name}` : ''}
        template={
          shareState.inv
            ? buildWhatsAppTemplate('invoice', { ...shareState.inv, clinicName: currentClinic.name })
            : ''
        }
      />
    </div>
  );
}
