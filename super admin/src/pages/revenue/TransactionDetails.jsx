import { useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/dateUtils';
import { exportToPrintablePDF } from '../../utils/exportUtils';

export function TransactionDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { transactions = [], clinics = [] } = useContext(AppDataContext);

  const txn = transactions.find((t) => t.id === id);
  const clinic = clinics.find((c) => c.id === txn?.clinicId);

  if (!txn) {
    return (
      <DashboardLayout title="Transaction Not Found" breadcrumbs={[{ label: 'Transaction History', to: '/revenue/transactions' }]}>
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-10 text-center">
          <p className="font-semibold text-[#0B1930]">Transaction {id} not found.</p>
          <Button variant="primary" className="mt-4" onClick={() => navigate('/revenue/transactions')}>
            Back to Transactions
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const baseAmount = Math.max(0, Number(txn.amount || 0) - Number(txn.gstAmount || 0));

  const handlePrint = () => {
    exportToPrintablePDF(
      `Invoice ${txn.invoiceNo}`,
      [txn],
      [
        { key: 'invoiceNo', label: 'Invoice #' },
        { key: 'id', label: 'Transaction ID' },
        { key: 'clinicName', label: 'Billed To' },
        { key: 'planName', label: 'Subscription Plan' },
        { key: 'paymentDate', label: 'Payment Date' },
        { key: 'amount', label: 'Total Amount (INR)' },
        { key: 'gstAmount', label: 'GST Included (INR)' },
        { key: 'status', label: 'Status' },
      ]
    );
  };

  return (
    <DashboardLayout
      title={`Transaction ${txn.id}`}
      breadcrumbs={[
        { label: 'Revenue Management', to: '/revenue' },
        { label: 'Transactions', to: '/revenue/transactions' },
        { label: txn.id },
      ]}
    >
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/revenue/transactions')}>
            Back to Transactions
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" icon={Printer} onClick={handlePrint}>
              Print Invoice
            </Button>
            <Button variant="primary" size="sm" icon={Download} onClick={handlePrint}>
              Download Invoice PDF
            </Button>
          </div>
        </div>

        {/* Invoice Card */}
        <div className="bg-white rounded-[18px] border border-[#E7ECF2] overflow-hidden shadow-sm">
          <div className="bg-[#0B1930] text-white px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#65B9E8] font-semibold uppercase tracking-wider">DentFlow SaaS Tax Invoice</p>
              <h2 className="text-2xl font-bold mt-1">{txn.invoiceNo}</h2>
              <p className="text-xs text-[#8492A6] mt-0.5">Transaction Ref: {txn.id}</p>
            </div>
            <div className="text-left sm:text-right">
              <StatusBadge status={txn.status} />
              <p className="text-xs text-[#8492A6] mt-2">Issued on {formatDate(txn.paymentDate)}</p>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#8492A6]">Billed To</p>
                <p className="font-bold text-[#0B1930] mt-1">{txn.clinicName}</p>
                <p className="text-[#8492A6] text-xs mt-0.5">Clinic ID: {txn.clinicId}</p>
                {clinic && <p className="text-[#8492A6] text-xs mt-0.5">{clinic.address}</p>}
                {clinic && <p className="text-[#8492A6] text-xs mt-0.5">{clinic.email}</p>}
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#8492A6]">Payment Details</p>
                <p className="font-semibold text-[#0B1930] mt-1">{txn.paymentMethod}</p>
                <p className="text-[#8492A6] text-xs mt-0.5">Plan: {txn.planName}</p>
                <p className="text-[#8492A6] text-xs mt-0.5">Note: {txn.notes || 'Standard subscription billing'}</p>
              </div>
            </div>

            <div className="border border-[#E7ECF2] rounded-[12px] overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F9FC] border-b border-[#E7ECF2] text-xs uppercase text-[#8492A6]">
                  <tr>
                    <th className="px-4 py-3 text-left">Description</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7ECF2]">
                  <tr>
                    <td className="px-4 py-3.5 text-[#172B4D]">
                      DentFlow SaaS — <strong>{txn.planName} Plan</strong> Subscription
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium">{formatCurrency(baseAmount)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 text-[#8492A6]">GST (18% included)</td>
                    <td className="px-4 py-3.5 text-right text-[#8492A6]">{formatCurrency(txn.gstAmount)}</td>
                  </tr>
                  <tr className="bg-[#F7F9FC]">
                    <td className="px-4 py-3.5 font-bold text-[#0B1930]">Total Paid</td>
                    <td className="px-4 py-3.5 text-right font-bold text-lg text-[#0B1930]">
                      {formatCurrency(txn.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="text-xs text-[#8492A6] text-center">
              Demo invoice generated for display purposes only — not a legally filed GST invoice.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
