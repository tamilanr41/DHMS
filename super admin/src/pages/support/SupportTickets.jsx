import { useState, useContext, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  HeadphonesIcon,
  Sparkles,
  Loader,
  CheckCircle2,
  Archive,
  Eye,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { KPICard } from '../../components/dashboard/KPICard';
import { DataTable } from '../../components/common/DataTable';
import { FilterDropdown } from '../../components/common/FilterDropdown';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { computeSupportKPIs } from '../../services/supportService';
import { formatDate } from '../../utils/dateUtils';

export function SupportTickets() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const { tickets = [], deleteTicket } = useContext(AppDataContext);

  const initialPreset = searchParams.get('filter');
  const [statusFilter, setStatusFilter] = useState(
    initialPreset === 'resolved' ? 'Resolved' : ''
  );
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const kpis = useMemo(() => computeSupportKPIs(tickets), [tickets]);
  const categories = useMemo(() => [...new Set(tickets.map((t) => t.category))].sort(), [tickets]);

  const filtered = useMemo(() => {
    return tickets.filter((t) => {
      if (initialPreset === 'open' && !statusFilter && (t.status === 'Resolved' || t.status === 'Closed')) {
        return false;
      }
      if (statusFilter && t.status !== statusFilter) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (categoryFilter && t.category !== categoryFilter) return false;
      if (dateFilter && t.createdDate !== dateFilter) return false;
      return true;
    });
  }, [tickets, initialPreset, statusFilter, priorityFilter, categoryFilter, dateFilter]);

  const columns = [
    { key: 'id', label: 'Ticket ID', sortable: true, render: (t) => <span className="font-mono text-xs font-semibold text-[#142B4A]">{t.id}</span> },
    { key: 'clinicId', label: 'Clinic ID', render: (t) => <span className="font-mono text-xs">{t.clinicId}</span> },
    { key: 'clinicName', label: 'Clinic Name', sortable: true, className: 'font-semibold text-[#0B1930]' },
    { key: 'raisedBy', label: 'Raised By' },
    {
      key: 'subject',
      label: 'Subject',
      render: (t) => <span className="max-w-[240px] truncate block font-medium text-[#172B4D]">{t.subject}</span>,
    },
    { key: 'category', label: 'Category', sortable: true },
    { key: 'priority', label: 'Priority', sortable: true, render: (t) => <StatusBadge status={t.priority} /> },
    { key: 'createdDate', label: 'Created Date', sortable: true, render: (t) => formatDate(t.createdDate) },
    { key: 'assignedTo', label: 'Assigned To' },
    { key: 'status', label: 'Ticket Status', sortable: true, render: (t) => <StatusBadge status={t.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (t) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="View Conversation"
            onClick={() => navigate(`/support/tickets/${t.id}`)}
            className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {hasPermission('support.delete') && (
            <button
              type="button"
              title="Delete Ticket"
              onClick={() => setDeleteTarget(t)}
              className="h-8 w-8 rounded-[8px] bg-[#FDEEEF] text-[#E56B70] hover:bg-[#E56B70] hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Support Tickets"
      breadcrumbs={[
        { label: 'Support Management', to: '/support/tickets' },
        { label: initialPreset === 'resolved' ? 'Resolved Tickets' : initialPreset === 'open' ? 'Open Queries' : 'All Tickets' },
      ]}
    >
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <KPICard title="Total Tickets" value={kpis.total} icon={HeadphonesIcon} tone="navy" onClick={() => setStatusFilter('')} />
        <KPICard title="New Tickets" value={kpis.newCount} icon={Sparkles} tone="sky" onClick={() => setStatusFilter('New')} />
        <KPICard title="In Progress" value={kpis.inProgress} icon={Loader} tone="warning" onClick={() => setStatusFilter('In Progress')} />
        <KPICard title="Resolved" value={kpis.resolved} icon={CheckCircle2} tone="success" onClick={() => setStatusFilter('Resolved')} />
        <KPICard title="Closed" value={kpis.closed} icon={Archive} tone="navy" onClick={() => setStatusFilter('Closed')} />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        showSerialNumber
        searchPlaceholder="Search ticket ID, clinic, subject..."
        searchKeys={['id', 'clinicName', 'subject', 'raisedBy', 'category']}
        onRowClick={(t) => navigate(`/support/tickets/${t.id}`)}
        filtersSlot={
          <>
            <FilterDropdown
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={['New', 'Open', 'In Progress', 'Waiting for Response', 'Resolved', 'Closed']}
            />
            <FilterDropdown
              label="Priority"
              value={priorityFilter}
              onChange={setPriorityFilter}
              options={['Low', 'Medium', 'High', 'Urgent']}
            />
            <FilterDropdown
              label="Category"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categories}
            />
            <input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-10 bg-white border border-[#E7ECF2] rounded-[10px] px-3 text-xs text-[#172B4D] focus:outline-none focus:border-[#65B9E8]"
            />
          </>
        }
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          deleteTicket(deleteTarget.id, user?.name);
          setDeleteTarget(null);
        }}
        title="Delete Support Ticket?"
        message={`Ticket ${deleteTarget?.id} and its conversation history will be permanently removed.`}
        confirmLabel="Delete Ticket"
        variant="danger"
      />
    </DashboardLayout>
  );
}
