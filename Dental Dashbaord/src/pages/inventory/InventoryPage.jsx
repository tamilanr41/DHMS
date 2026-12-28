import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Package,
  AlertTriangle,
  ClockAlert,
  Wallet,
  Plus,
  Eye,
  Edit3,
  Trash2,
  Building2,
  Sparkles,
  Minus,
  History,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { ReportExportMenu } from '../../components/ui/ReportExportMenu';
import {
  PageHeader,
  Button,
  Badge,
  SearchBar,
  Select,
  Modal,
  Input,
  ConfirmDialog,
  EmptyState,
} from '../../components/ui';
import {
  formatCurrency,
  formatDate,
  todayISO,
  getProductStockStatus,
} from '../../utils/formatters';

const RX_DEDUCTION_LOG_KEY = 'dentaflow_rx_deduction_log_v1';

const EMPTY_FORM = {
  id: '',
  name: '',
  brand: '',
  category: 'Consumables',
  unit: 'Box',
  batchNo: '',
  supplier: '',
  storageCondition: 'Room Temp',
  price: '',
  stock: '',
  lowStockThreshold: 12,
  mfgDate: todayISO(),
  expiryDate: '',
};

const EDITABLE_FIELDS = ['name', 'brand', 'price', 'stock', 'mfgDate', 'expiryDate'];

const SUPPLIER_DIRECTORY = [
  { name: 'Coimbatore Dental Traders', contact: '+91 98422 41090', city: 'Coimbatore' },
  { name: 'PureMed Oral Supplies', contact: '+91 94431 77210', city: 'Erode' },
  { name: 'SouthIndia EndoMart', contact: '+91 97890 55218', city: 'Chennai' },
  { name: 'Apex Sterile & Lab Care', contact: '+91 98430 19844', city: 'Bengaluru' },
];

function normalizeMedName(raw) {
  return String(raw || '')
    .replace(/\b(tab\.?|cap\.?|syr\.?|inj\.?|gel|ointment|mouthwash)\b/gi, '')
    .replace(/\d+\s*(mg|ml|mcg|g|%)\b/gi, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function findMatchingProduct(inventoryList, medKey) {
  const cleanKey = normalizeMedName(medKey);
  if (!cleanKey) return null;

  return (
    inventoryList.find((item) => {
      const itemName = String(item.name || '').trim().toLowerCase();
      const itemNorm = normalizeMedName(item.name);
      return (
        itemName === medKey ||
        (itemNorm && (itemNorm.includes(cleanKey) || cleanKey.includes(itemNorm)))
      );
    }) || null
  );
}

function readDeductionLog() {
  try {
    const raw = window.localStorage.getItem(RX_DEDUCTION_LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function InventoryPage() {
  const {
    inventory = [],
    addProduct,
    updateProduct,
    deleteProduct,
    deductInventoryStock,
    pushToast,
    can,
  } = useApp();

  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [inlineEdit, setInlineEdit] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deductionLog, setDeductionLog] = useState(() => readDeductionLog());

  const processedEventTokensRef = useRef(new Set());
  const canEdit = can('inventory', 'edit');

  const recordPrescriptionDeduction = useCallback(
    (deltas = [], matchedUpdates = [], rxId = '') => {
      if (!Array.isArray(deltas) || deltas.length === 0) return;

      const signature = `${rxId || 'rx'}:${deltas
        .map((d) => `${d.key}:${d.diff}`)
        .sort()
        .join('|')}`;

      if (processedEventTokensRef.current.has(signature)) return;
      processedEventTokensRef.current.add(signature);

      const appliedItems = [];

      if (Array.isArray(matchedUpdates) && matchedUpdates.length > 0) {
        matchedUpdates.forEach((u) => {
          if (Number(u.deducted || 0) > 0) {
            appliedItems.push({ name: u.name, qty: Number(u.deducted) });
          }
        });
      } else if (typeof deductInventoryStock === 'function') {
        deltas.forEach(({ key, diff }) => {
          const qty = Number(diff || 0);
          if (qty <= 0) return;
          const product = findMatchingProduct(inventory, key);
          appliedItems.push({ name: product?.name || key, qty });
        });
      } else if (typeof updateProduct === 'function') {
        deltas.forEach(({ key, diff }) => {
          const qty = Number(diff || 0);
          if (qty <= 0) return;
          const product = findMatchingProduct(inventory, key);
          if (!product) return;
          const currentStock = Number(product.stock ?? 0);
          const nextStock = Math.max(0, currentStock - qty);
          updateProduct(product.id, { ...product, stock: nextStock });
          appliedItems.push({ name: product.name, qty });
        });
        if (appliedItems.length > 0) {
          pushToast?.(`Stock deducted for ${appliedItems.length} prescribed item(s).`, 'info');
        }
      }

      if (appliedItems.length > 0) {
        const entry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          rxId: rxId || 'RX',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          items: appliedItems,
        };
        setDeductionLog((prev) => {
          const next = [entry, ...prev].slice(0, 8);
          try {
            window.localStorage.setItem(RX_DEDUCTION_LOG_KEY, JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
      }
    },
    [inventory, updateProduct, deductInventoryStock, pushToast]
  );

  useEffect(() => {
    const handleRxDeduction = (event) => {
      const deltas = event?.detail?.deltas;
      const matchedUpdates = event?.detail?.matchedUpdates;
      const rxId = event?.detail?.rxId || '';
      if (Array.isArray(deltas) && deltas.length > 0) {
        recordPrescriptionDeduction(deltas, matchedUpdates, rxId);
      }
    };
    window.addEventListener('dentaflow:prescription-inventory-deduct', handleRxDeduction);
    return () => {
      window.removeEventListener('dentaflow:prescription-inventory-deduct', handleRxDeduction);
    };
  }, [recordPrescriptionDeduction]);

  const enriched = useMemo(
    () =>
      inventory.map((p) => {
        const computedStatus = getProductStockStatus(p);
        const isExpiring =
          computedStatus === 'Expiring Soon' ||
          computedStatus === 'Expired' ||
          Boolean(p.expiryDate && p.expiryDate <= todayISO());
        const isLowStock =
          computedStatus === 'Low Stock' ||
          computedStatus === 'Out of Stock' ||
          Number(p.stock ?? 0) <= Number(p.lowStockThreshold ?? 12);
        return {
          ...p,
          status: computedStatus,
          isLowStock,
          isExpiring,
        };
      }),
    [inventory]
  );

  const brands = useMemo(
    () => [...new Set(inventory.map((p) => p.brand).filter(Boolean))],
    [inventory]
  );

  const totalValue = enriched.reduce(
    (s, p) => s + Number(p.price || 0) * Number(p.stock || 0),
    0
  );
  const lowStockCount = enriched.filter((p) => p.isLowStock).length;
  const expiryAlertCount = enriched.filter((p) => p.isExpiring).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((p) => {
      if (brandFilter && p.brand !== brandFilter) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      if (
        q &&
        !`${p.id} ${p.name} ${p.brand} ${p.category} ${p.batchNo || ''} ${p.supplier || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enriched, search, brandFilter, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    const { image: _ignoredImage, ...safeProduct } = p;
    setForm({
      ...EMPTY_FORM,
      ...safeProduct,
      id: p.id,
      name: p.name,
      brand: p.brand,
      category: p.category || 'Consumables',
      unit: p.unit || 'Box',
      batchNo: p.batchNo || '',
      supplier: p.supplier || '',
      storageCondition: p.storageCondition || 'Room Temp',
      price: String(p.price ?? ''),
      stock: String(p.stock ?? ''),
      lowStockThreshold: p.lowStockThreshold ?? 12,
      mfgDate: p.mfgDate || '',
      expiryDate: p.expiryDate || '',
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e?.preventDefault?.();
    if (!form.name.trim() || !form.brand.trim()) return;
    const payload = {
      ...form,
      price: Number(form.price || 0),
      stock: Number(form.stock || 0),
      lowStockThreshold: Number(form.lowStockThreshold || 12),
    };
    if (editing) {
      updateProduct(editing.id, payload);
    } else {
      addProduct(payload);
    }
    setModalOpen(false);
  };

  const adjustQuickStock = (product, delta) => {
    if (!canEdit) return;
    const nextStock = Math.max(0, Number(product.stock ?? 0) + delta);
    if (nextStock === Number(product.stock ?? 0)) return;
    updateProduct(product.id, { ...product, stock: nextStock });
  };

  const startInlineEdit = (product, field) => {
    if (!canEdit || !EDITABLE_FIELDS.includes(field)) return;
    setInlineEdit({
      productId: product.id,
      field,
      value: String(product[field] ?? ''),
    });
  };

  const commitInlineEdit = (product) => {
    if (!inlineEdit || inlineEdit.productId !== product.id) return;
    const { field, value } = inlineEdit;
    const trimmed = value.trim();

    let nextValue = trimmed;
    if (field === 'price' || field === 'stock') {
      const parsed = Number(trimmed);
      if (Number.isNaN(parsed) || parsed < 0) {
        setInlineEdit(null);
        return;
      }
      nextValue = parsed;
    } else if ((field === 'name' || field === 'brand') && !trimmed) {
      setInlineEdit(null);
      return;
    }

    if (String(product[field] ?? '') !== String(nextValue)) {
      updateProduct(product.id, { ...product, [field]: nextValue });
    }
    setInlineEdit(null);
  };

  const handleInlineKeyDown = (e, product) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitInlineEdit(product);
    } else if (e.key === 'Escape') {
      setInlineEdit(null);
    }
  };

  const isCellEditing = (productId, field) =>
    inlineEdit?.productId === productId && inlineEdit?.field === field;

  const activeSupplierMeta = useMemo(
    () =>
      SUPPLIER_DIRECTORY.find(
        (s) => s.name.toLowerCase() === (viewing?.supplier || form.supplier || '').toLowerCase()
      ),
    [viewing, form.supplier]
  );

  const latestDeduction = deductionLog[0] || null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Management"
        subtitle="Track dental materials, suppliers, stock levels, and auto-deductions from prescriptions."
        actions={
          <div className="flex items-center gap-2">
            <ReportExportMenu
              title="Inventory Stock Report"
              filename="inventory-report"
              columns={[
                { key: 'id', label: 'Item ID' },
                { key: 'name', label: 'Item Name' },
                { key: 'category', label: 'Category' },
                { key: 'stock', label: 'Stock', format: (v, r) => v ?? r.quantity ?? 0 },
                { key: 'reorderLevel', label: 'Min Stock', format: (v, r) => v ?? r.minStock ?? 0 },
                { key: 'expiryDate', label: 'Expiry Date' },
              ]}
              rows={inventory}
              label="Export Report"
            />
            {can('inventory', 'add') && (
              <Button
                variant="primary"
                onClick={openAdd}
              >
                <Plus className="h-4 w-4" /> Add Product
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Total Products" value={inventory.length} icon={Package} accent="navy" />
        <KpiCard title="Low Stock Items" value={lowStockCount} icon={AlertTriangle} accent="warning" />
        <KpiCard title="Expiry Alerts" value={expiryAlertCount} icon={ClockAlert} accent="danger" />
        <KpiCard
          title="Total Stock Value"
          value={formatCurrency(totalValue)}
          icon={Wallet}
          accent="success"
        />
      </div>

      {latestDeduction && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-200/80 bg-sky-50/70 px-4 py-2.5 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-sky-700 shrink-0" />
            <span>
              Last Rx deduction (<strong>{latestDeduction.rxId}</strong> at {latestDeduction.time}):{' '}
              {latestDeduction.items.map((it) => `${it.name} (-${it.qty})`).join(', ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeductionLog([]);
              window.localStorage.removeItem(RX_DEDUCTION_LOG_KEY);
            }}
            className="text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer"
          >
            Clear log
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-200/40">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search ID, product, brand, batch, or supplier..."
            />
          </div>
          <div className="md:col-span-3">
            <Select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="rounded-xl"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-3">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl"
            >
              <option value="">All Stock Statuses</option>
              <option>In Stock</option>
              <option>Low Stock</option>
              <option>Out of Stock</option>
              <option>Expiring Soon</option>
              <option>Expired</option>
            </Select>
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="flex items-center gap-2 px-1 text-xs text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-sky-600" />
          <span>
            Prescribed medicines automatically reduce matching stock. Double-click any{' '}
            <strong className="text-slate-800">Product</strong>,{' '}
            <strong className="text-slate-800">Brand</strong>,{' '}
            <strong className="text-slate-800">Price</strong>,{' '}
            <strong className="text-slate-800">Stock</strong>, or{' '}
            <strong className="text-slate-800">Date</strong> cell to edit directly.
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3.5">Product ID</th>
                <th className="px-5 py-3.5">Product</th>
                <th className="px-4 py-3.5">Brand</th>
                <th className="px-4 py-3.5">Price</th>
                <th className="px-4 py-3.5">Total Stock</th>
                <th className="px-4 py-3.5">Mfg Date</th>
                <th className="px-4 py-3.5">Expiry Date</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-sky-50/35">
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-bold text-[#0B1930]">
                      {p.id}
                    </span>
                  </td>

                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 to-indigo-100 text-[#0B1930] ring-1 ring-sky-200/60">
                        <Package className="h-4 w-4" />
                      </div>
                      <div className="min-w-[165px]">
                        {isCellEditing(p.id, 'name') ? (
                          <input
                            type="text"
                            autoFocus
                            value={inlineEdit.value}
                            onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                            onBlur={() => commitInlineEdit(p)}
                            onKeyDown={(e) => handleInlineKeyDown(e, p)}
                            className="w-full rounded-lg border border-sky-400 bg-white px-2 py-1 text-sm font-semibold text-slate-900 focus:outline-none"
                          />
                        ) : (
                          <p
                            onDoubleClick={() => startInlineEdit(p, 'name')}
                            title={canEdit ? 'Double-click to edit name' : undefined}
                            className={`font-semibold text-slate-900 ${
                              canEdit ? 'cursor-text rounded-md px-1 -mx-1 hover:bg-sky-100/70' : ''
                            }`}
                          >
                            {p.name}
                          </p>
                        )}
                        <p className="text-xs text-slate-500">
                          {p.category}
                          {p.supplier ? ` · ${p.supplier}` : ''}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-slate-600">
                    {isCellEditing(p.id, 'brand') ? (
                      <input
                        type="text"
                        autoFocus
                        value={inlineEdit.value}
                        onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                        onBlur={() => commitInlineEdit(p)}
                        onKeyDown={(e) => handleInlineKeyDown(e, p)}
                        className="w-32 rounded-lg border border-sky-400 bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => startInlineEdit(p, 'brand')}
                        title={canEdit ? 'Double-click to edit brand' : undefined}
                        className={canEdit ? 'cursor-text rounded-md px-1.5 py-0.5 hover:bg-sky-100/70' : ''}
                      >
                        {p.brand}
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                    {isCellEditing(p.id, 'price') ? (
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        autoFocus
                        value={inlineEdit.value}
                        onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                        onBlur={() => commitInlineEdit(p)}
                        onKeyDown={(e) => handleInlineKeyDown(e, p)}
                        className="w-24 rounded-lg border border-sky-400 bg-white px-2 py-1 text-sm font-semibold text-slate-900 focus:outline-none"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => startInlineEdit(p, 'price')}
                        title={canEdit ? 'Double-click to edit price' : undefined}
                        className={canEdit ? 'cursor-text rounded-md px-1.5 py-0.5 hover:bg-sky-100/70' : ''}
                      >
                        {formatCurrency(p.price)}
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 font-bold text-[#0B1930] whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => adjustQuickStock(p, -1)}
                          title="Decrease stock by 1"
                          className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                      )}
                      {isCellEditing(p.id, 'stock') ? (
                        <input
                          type="number"
                          min="0"
                          autoFocus
                          value={inlineEdit.value}
                          onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                          onBlur={() => commitInlineEdit(p)}
                          onKeyDown={(e) => handleInlineKeyDown(e, p)}
                          className="w-20 rounded-lg border border-sky-400 bg-white px-2 py-1 text-sm font-bold text-slate-900 focus:outline-none"
                        />
                      ) : (
                        <span
                          onDoubleClick={() => startInlineEdit(p, 'stock')}
                          title={canEdit ? 'Double-click to edit stock' : undefined}
                          className={canEdit ? 'cursor-text rounded-md px-1.5 py-0.5 hover:bg-sky-100/70' : ''}
                        >
                          {p.stock}{' '}
                          {p.unit ? (
                            <span className="text-xs font-normal text-slate-400">{p.unit}</span>
                          ) : null}
                        </span>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => adjustQuickStock(p, 1)}
                          title="Increase stock by 1"
                          className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                    {isCellEditing(p.id, 'mfgDate') ? (
                      <input
                        type="date"
                        autoFocus
                        value={inlineEdit.value}
                        onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                        onBlur={() => commitInlineEdit(p)}
                        onKeyDown={(e) => handleInlineKeyDown(e, p)}
                        className="rounded-lg border border-sky-400 bg-white px-1.5 py-1 text-xs text-slate-900 focus:outline-none"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => startInlineEdit(p, 'mfgDate')}
                        title={canEdit ? 'Double-click to edit manufacturing date' : undefined}
                        className={canEdit ? 'cursor-text rounded-md px-1.5 py-0.5 hover:bg-sky-100/70' : ''}
                      >
                        {formatDate(p.mfgDate)}
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                    {isCellEditing(p.id, 'expiryDate') ? (
                      <input
                        type="date"
                        autoFocus
                        value={inlineEdit.value}
                        onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                        onBlur={() => commitInlineEdit(p)}
                        onKeyDown={(e) => handleInlineKeyDown(e, p)}
                        className="rounded-lg border border-sky-400 bg-white px-1.5 py-1 text-xs text-slate-900 focus:outline-none"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => startInlineEdit(p, 'expiryDate')}
                        title={canEdit ? 'Double-click to edit expiry date' : undefined}
                        className={canEdit ? 'cursor-text rounded-md px-1.5 py-0.5 hover:bg-sky-100/70' : ''}
                      >
                        {formatDate(p.expiryDate)}
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge dot>{p.status}</Badge>
                  </td>

                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setViewing(p)}
                        title="View details & supplier"
                        className="rounded-xl p-1.5 text-slate-500 hover:bg-sky-100/80 hover:text-[#0B1930] transition cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="Edit all details"
                          className="rounded-xl p-1.5 text-slate-500 hover:bg-sky-100/80 hover:text-[#0B1930] transition cursor-pointer"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      )}
                      {can('inventory', 'delete') && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          title="Delete"
                          className="rounded-xl p-1.5 text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="p-8">
            <EmptyState icon={Package} title="No inventory items match this filter" />
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Dental Stock — ${editing.id}` : 'Add Dental Stock'}
        footer={
          <>
            <Button variant="secondary" className="rounded-xl" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" className="rounded-xl" onClick={handleSave}>
              {editing ? 'Save Changes' : 'Add Product'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Product ID"
            disabled={Boolean(editing)}
            placeholder="Auto-generated if blank"
            value={form.id}
            onChange={(e) => setForm({ ...form, id: e.target.value })}
          />
          <Input
            label="Product Name"
            required
            placeholder="e.g. 3M Filtek Z350 XT Composite"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            label="Brand Name"
            required
            placeholder="e.g. 3M ESPE, Septodont"
            value={form.brand}
            onChange={(e) => setForm({ ...form, brand: e.target.value })}
          />
          <Select
            label="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="Consumables">Consumables</option>
            <option value="Restorative">Restorative</option>
            <option value="Anesthetics">Anesthetics</option>
            <option value="Endodontics">Endodontics</option>
            <option value="Impression Materials">Impression Materials</option>
            <option value="Sterilization & PPE">Sterilization &amp; PPE</option>
            <option value="Instruments">Instruments</option>
          </Select>

          <Input
            label="Supplier / Vendor"
            list="dental-suppliers-list"
            placeholder="Select or enter supplier name"
            value={form.supplier}
            onChange={(e) => setForm({ ...form, supplier: e.target.value })}
          />
          <datalist id="dental-suppliers-list">
            {SUPPLIER_DIRECTORY.map((s) => (
              <option key={s.name} value={s.name} />
            ))}
          </datalist>

          <Input
            label="Batch / Lot Number"
            placeholder="e.g. LOT-2026-09A"
            value={form.batchNo}
            onChange={(e) => setForm({ ...form, batchNo: e.target.value })}
          />

          <Input
            label="Product Price (₹)"
            type="number"
            min="0"
            step="0.01"
            required
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Total Stock"
              type="number"
              min="0"
              required
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
            <Select
              label="Unit"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            >
              <option value="Box">Box</option>
              <option value="Pack">Pack</option>
              <option value="Cartridge">Cartridge</option>
              <option value="Syringe">Syringe</option>
              <option value="Bottle">Bottle</option>
              <option value="Piece">Piece</option>
            </Select>
          </div>

          <Input
            label="Low Stock Alert Level"
            type="number"
            min="0"
            value={form.lowStockThreshold}
            onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
          />
          <Select
            label="Storage Condition"
            value={form.storageCondition}
            onChange={(e) => setForm({ ...form, storageCondition: e.target.value })}
          >
            <option value="Room Temp">Room Temp</option>
            <option value="Refrigerated (2–8°C)">Refrigerated (2–8°C)</option>
            <option value="Dry & Cool">Dry &amp; Cool</option>
          </Select>

          <Input
            label="Manufacturing Date"
            type="date"
            value={form.mfgDate}
            onChange={(e) => setForm({ ...form, mfgDate: e.target.value })}
          />
          <Input
            label="Expiry Date"
            type="date"
            value={form.expiryDate}
            onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
          />
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? `${viewing.name} (${viewing.id})` : 'Product Details'}
        footer={
          <Button variant="secondary" className="rounded-xl" onClick={() => setViewing(null)}>
            Close
          </Button>
        }
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <p className="text-xs text-slate-400">Brand</p>
                <p className="font-semibold text-slate-900">{viewing.brand}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Category</p>
                <p className="font-semibold text-slate-900">{viewing.category}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Unit Price</p>
                <p className="font-semibold text-slate-900">{formatCurrency(viewing.price)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Total Stock</p>
                <p className="font-bold text-[#0B1930]">
                  {viewing.stock} {viewing.unit}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Batch No</p>
                <p className="font-mono text-xs text-slate-700">{viewing.batchNo || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Storage</p>
                <p className="text-slate-700">{viewing.storageCondition || 'Room Temp'}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Building2 className="h-4 w-4 text-sky-700" /> Supplier Info
              </div>
              <p className="mt-2 font-semibold text-slate-900">{viewing.supplier || 'Not assigned'}</p>
              {activeSupplierMeta && (
                <p className="text-xs text-slate-500">
                  {activeSupplierMeta.city} · {activeSupplierMeta.contact}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteProduct(deleteTarget.id);
          setDeleteTarget(null);
        }}
        title="Delete Product?"
        description={`Remove "${deleteTarget?.name}" from inventory?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
