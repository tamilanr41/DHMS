import { useState, useContext, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, FileText, Download } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/common/DataTable';
import { FilterDropdown } from '../../components/common/FilterDropdown';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AppDataContext } from '../../context/AppDataContext';
import { NotificationContext } from '../../context/NotificationContext';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/dateUtils';
import { exportToCSV, exportToPrintablePDF } from '../../utils/exportUtils';

export function TransactionHistory() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const notif = useContext(NotificationContext);
  const { transactions = [] } = useContext(AppDataContext);

  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [planFilter, setPlanFilter] = useState('');

  const filtered = useMemo(
    () =>
      transactions.filter((t) => {
        if (statusFilter && t.status !== statusFilter) return false;
        if (planFilter && t.planName !== planFilter) return false;
        return true;
      }),
    [transactions, statusFilter, planFilter]
  );

  const downloadInvoice = (txn) => {
    exportToPrintablePDF(
      `Tax Invoice — ${txn.invoiceNo}`,
      [txn],
      [
        { key: 'invoiceNo', label: 'Invoice #' },
        { key: 'id', label: 'Transaction ID' },
        { key: 'clinicName', label: 'Clinic' },
        { key: 'planName', label: 'Plan' },
        { key: 'paymentDate', label: 'Date' },
        { key: 'paymentMethod', label: 'Method' },
        { key: 'amount', label: 'Amount (INR)' },
        { key: 'gstAmount', label: 'GST Included (INR)' },
        { key: 'status', label: 'Status' },
      ]
    );
    notif?.showToast(`Prepared printable invoice ${txn.invoiceNo}.`, 'info');
  };

  const columns = [
    { key: 'id', label: 'Transaction ID', sortable: true, render: (t) => <span className="font-mono text-xs font-semibold text-[#142B4A]">{t.id}</span> },
    { key: 'clinicId', label: 'Clinic ID', sortable: true, render: (t) => <span className="font-mono text-xs">{t.clinicId}</span> },
    { key: 'clinicName', label: 'Clinic Name', sortable: true, className: 'font-semibold text-[#0B1930]' },
    { key: 'planName', label: 'Subscription Plan', sortable: true },
    { key: 'paymentDate', label: 'Payment Date', sortable: true, render: (t) => formatDate(t.paymentDate) },
    { key: 'paymentMethod', label: 'Payment Method' },
    { key: 'amount', label: 'Transaction Amount', sortable: true, render: (t) => <span className="font-bold text-[#0B1930]">{formatCurrency(t.amount)}</span> },
    { key: 'status', label: 'Payment Status', sortable: true, render: (t) => <StatusBadge status={t.status} /> },
    { key: 'invoiceNo', label: 'Invoice', render: (t) => <span className="font-mono text-xs text-[#65B9E8] font-medium">{t.invoiceNo}</span> },
    {
      key: 'actions',
      label: 'Actions',
      render: (t) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="View Transaction"
            onClick={() => navigate(`/revenue/transactions/${t.id}`)}
            className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="View Invoice"
            onClick={() => navigate(`/revenue/transactions/${t.id}`)}
            className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Download Invoice"
            onClick={() => downloadInvoice(t)}
            className="h-8 w-8 rounded-[8px] bg-[#EAF6FC] hover:bg-[#142B4A] text-[#142B4A] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Transaction History"
      breadcrumbs={[
        { label: 'Revenue Management', to: '/revenue' },
        { label: 'Transaction History' },
      ]}
    >
      <DataTable
        data={filtered}
        columns={columns}
        showSerialNumber
        searchPlaceholder="Search TXN ID, invoice, clinic..."
        searchKeys={['id', 'clinicId', 'clinicName', 'invoiceNo', 'paymentMethod']}
        onRowClick={(t) => navigate(`/revenue/transactions/${t.id}`)}
        onExport={(rows) =>
          exportToCSV(
            rows,
            [
              { key: 'id', label: 'Transaction ID' },
              { key: 'clinicId', label: 'Clinic ID' },
              { key: 'clinicName', label: 'Clinic Name' },
              { key: 'planName', label: 'Plan' },
              { key: 'paymentDate', label: 'Payment Date' },
              { key: 'paymentMethod', label: 'Method' },
              { key: 'amount', label: 'Amount' },
              { key: 'status', label: 'Status' },
              { key: 'invoiceNo', label: 'Invoice' },
            ],
            'transaction-history.csv'
          )
        }
        filtersSlot={
          <>
            <FilterDropdown
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={['Successful', 'Pending', 'Failed', 'Refunded']}
            />
            <FilterDropdown
              label="Plan"
              value={planFilter}
              onChange={setPlanFilter}
              options={['Monthly', 'Half-Yearly', 'Yearly']}
            />
          </>
        }
      />
    </DashboardLayout>
  );
}
