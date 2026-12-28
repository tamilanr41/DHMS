import { useState, useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  CalendarPlus,
  RefreshCw,
  XCircle,
  Search,
  X,
  RotateCcw,
  Building2,
  CheckCircle2,
  Clock,
  AlertOctagon,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/dateUtils';
import { exportToCSV } from '../../utils/exportUtils';

const STATUS_OPTIONS = [
  { value: 'Active', label: 'Active Subscriptions' },
  { value: 'All', label: 'All' },
  { value: 'Expired', label: 'Expired Subscriptions' },
  { value: 'Trial', label: 'Free Trial Subscriptions' },
];

const PLAN_OPTIONS = [
  { value: '', label: 'Filter Plans' },
  { value: 'Monthly', label: 'Monthly' },
  { value: 'Half-Yearly', label: 'Half-Yearly' },
  { value: 'Yearly', label: 'Yearly' },
];

const TONE_STYLES = {
  slate: {
    iconWrap: 'bg-[#EAF6FC] text-[#2B8AC4] ring-1 ring-[#65B9E8]/25',
    badge: 'bg-[#E9F7F2] text-[#1E8E6E]',
  },
  green: {
    iconWrap: 'bg-[#E9F7F2] text-[#24A47F] ring-1 ring-[#24A47F]/20',
    badge: 'bg-[#E9F7F2] text-[#1E8E6E]',
  },
  blue: {
    iconWrap: 'bg-[#EAF6FC] text-[#2B8AC4] ring-1 ring-[#65B9E8]/25',
    badge: 'bg-[#EAF6FC] text-[#2B8AC4]',
  },
  red: {
    iconWrap: 'bg-[#FDEEEF] text-[#E56B70] ring-1 ring-[#E56B70]/20',
    badge: 'bg-[#FDEEEF] text-[#D44E54]',
  },
};

function matchesStatusFilter(subStatus, filterValue) {
  if (!filterValue || filterValue === 'All') return true;
  const normalized = String(subStatus || '').toLowerCase();
  if (filterValue === 'Active') return normalized === 'active';
  if (filterValue === 'Expired') return normalized === 'expired' || normalized === 'cancelled';
  if (filterValue === 'Trial') {
    return normalized === 'trial' || normalized === 'free trial' || normalized.includes('trial');
  }
  return true;
}

function KpiCard({ title, value, icon: Icon, tone = 'slate', trend, subtitle }) {
  const styles = TONE_STYLES[tone] || TONE_STYLES.slate;

  return (
    <div className="flex w-full flex-col justify-between rounded-[14px] border border-[#E7ECF2] bg-white p-4 text-left select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${styles.iconWrap}`}
          >
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <span className="truncate text-[13px] font-medium text-[#475569]">
            {title}
          </span>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#CBD5E1]" />
      </div>

      <div className="mt-3.5 text-[28px] font-bold leading-tight tracking-tight text-[#0B1930]">
        {value}
      </div>

      <div className="mt-2.5 flex min-h-[22px] flex-wrap items-center gap-2 text-[12px]">
        {trend && (
          <span
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${styles.badge}`}
          >
            <TrendingUp className="h-3 w-3" />
            {trend}
          </span>
        )}
        {subtitle && <span className="text-[#64748B]">{subtitle}</span>}
      </div>
    </div>
  );
}

function SubscriptionKpiCards({ counts }) {
  const activeShare =
    counts.all > 0 ? `${Math.round((counts.active / counts.all) * 100)}% of total` : '0% of total';

  return (
    <div className="mb-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        title="Total Subscriptions"
        value={counts.all}
        icon={Building2}
        tone="slate"
        trend="+14%"
        subtitle="vs last month"
      />
      <KpiCard
        title="Active Subscriptions"
        value={counts.active}
        icon={CheckCircle2}
        tone="green"
        subtitle={activeShare}
      />
      <KpiCard
        title="Free Trial Subscriptions"
        value={counts.trial}
        icon={Clock}
        tone="blue"
        subtitle={`${counts.expiringSoon} expiring soon`}
      />
      <KpiCard
        title="Expired Subscriptions"
        value={counts.expired}
        icon={AlertOctagon}
        tone="red"
        subtitle={`${counts.expired} pending renewal`}
      />
    </div>
  );
}

export function ActiveSubscriptions() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const {
    subscriptions = [],
    plans = [],
    extendSubscription,
    upgradeOrRenewSubscription,
    cancelSubscription,
  } = useContext(AppDataContext);

  const [statusFilter, setStatusFilter] = useState('Active');
  const [planFilter, setPlanFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [extendTarget, setExtendTarget] = useState(null);
  const [extendDays, setExtendDays] = useState('30');
  const [renewTarget, setRenewTarget] = useState(null);
  const [selectedPlanId, setSelectedPlanId] = useState('PLAN-YEARLY');
  const [cancelTarget, setCancelTarget] = useState(null);

  const counts = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const all = subscriptions.length;
    const active = subscriptions.filter((s) => matchesStatusFilter(s.status, 'Active')).length;
    const expired = subscriptions.filter((s) => matchesStatusFilter(s.status, 'Expired')).length;
    const trialRows = subscriptions.filter((s) => matchesStatusFilter(s.status, 'Trial'));
    const expiringSoon = trialRows.filter((s) => {
      const exp = new Date(s.expiryDate).getTime();
      return !Number.isNaN(exp) && exp >= now && exp - now <= sevenDaysMs;
    }).length;
    return { all, active, expired, trial: trialRows.length, expiringSoon };
  }, [subscriptions]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscriptions
      .filter((s) => matchesStatusFilter(s.status, statusFilter))
      .filter((s) => (!planFilter ? true : s.planName === planFilter))
      .filter((s) => {
        if (!q) return true;
        return [s.id, s.clinicId, s.clinicName, s.planName, s.status, s.paymentStatus]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q));
      });
  }, [subscriptions, statusFilter, planFilter, searchQuery]);

  const hasActiveFilters = statusFilter !== 'Active' || Boolean(planFilter) || Boolean(searchQuery.trim());

  const resetFilters = () => {
    setStatusFilter('Active');
    setPlanFilter('');
    setSearchQuery('');
  };

  const pageTitle =
    statusFilter === 'All'
      ? 'All Subscriptions'
      : statusFilter === 'Expired'
        ? 'Expired Subscriptions'
        : statusFilter === 'Trial'
          ? 'Free Trial Subscriptions'
          : 'Active Subscriptions';

  const columns = [
    {
      key: 'id',
      label: 'Subscription ID',
      sortable: true,
      render: (s) => <span className="font-mono text-xs font-semibold text-[#142B4A]">{s.id}</span>,
    },
    {
      key: 'clinicId',
      label: 'Clinic ID',
      sortable: true,
      render: (s) => <span className="font-mono text-xs text-[#475569]">{s.clinicId}</span>,
    },
    {
      key: 'clinicName',
      label: 'Clinic Name',
      sortable: true,
      render: (s) => (
        <button
          type="button"
          onClick={() => navigate(`/clinics/${s.clinicId}?tab=subscription`)}
          className="font-semibold text-[#0B1930] hover:text-[#2B8AC4] transition-colors cursor-pointer text-left"
        >
          {s.clinicName}
        </button>
      ),
    },
    { key: 'planName', label: 'Plan Name', sortable: true },
    {
      key: 'billingAmount',
      label: 'Billing Amount',
      sortable: true,
      render: (s) => <span className="font-semibold text-[#0B1930]">{formatCurrency(s.billingAmount)}</span>,
    },
    { key: 'startDate', label: 'Start Date', sortable: true, render: (s) => formatDate(s.startDate) },
    { key: 'expiryDate', label: 'Expiry Date', sortable: true, render: (s) => formatDate(s.expiryDate) },
    {
      key: 'paymentStatus',
      label: 'Payment Status',
      render: (s) => <StatusBadge status={s.paymentStatus} />,
    },
    {
      key: 'status',
      label: 'Subscription Status',
      render: (s) => <StatusBadge status={s.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (s) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="View clinic subscription"
            onClick={() => navigate(`/clinics/${s.clinicId}?tab=subscription`)}
            className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {hasPermission('subscriptions.renew') && (
            <>
              <button
                type="button"
                title="Extend"
                onClick={() => {
                  setExtendTarget(s);
                  setExtendDays('30');
                }}
                className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#E9F7F2] text-[#24A47F] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Renew / Change Plan"
                onClick={() => {
                  setRenewTarget(s);
                  setSelectedPlanId(s.planId);
                }}
                className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Cancel subscription"
                onClick={() => setCancelTarget(s)}
                className="h-8 w-8 rounded-[8px] bg-[#FDEEEF] text-[#E56B70] hover:bg-[#E56B70] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title={pageTitle}
      breadcrumbs={[
        { label: 'Subscription Management', to: '/subscriptions' },
        { label: pageTitle },
      ]}
    >
      <SubscriptionKpiCards counts={counts} />

      <div className="mb-4 rounded-[14px] border border-[#E7ECF2] bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subscription ID, clinic name, plan..."
              className="h-10 w-full rounded-[10px] border border-[#DCE3EC] bg-[#F8FAFC] pl-10 pr-9 text-sm text-[#0B1930] placeholder:text-[#8492A6] focus:border-[#0B1930] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#65B9E8]/25 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#8492A6] hover:bg-[#E7ECF2] hover:text-[#0B1930] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="min-w-[215px]">
              <label htmlFor="subscription-status-filter" className="sr-only">
                Subscription status filter
              </label>
              <select
                id="subscription-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-[#DCE3EC] bg-white px-3 text-sm font-medium text-[#0B1930] focus:border-[#0B1930] focus:outline-none focus:ring-2 focus:ring-[#65B9E8]/25 cursor-pointer"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[165px]">
              <label htmlFor="subscription-plan-filter" className="sr-only">
                Filter Plans
              </label>
              <select
                id="subscription-plan-filter"
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-[#DCE3EC] bg-white px-3 text-sm font-medium text-[#0B1930] focus:border-[#0B1930] focus:outline-none focus:ring-2 focus:ring-[#65B9E8]/25 cursor-pointer"
              >
                {PLAN_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#E7ECF2] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#475569] hover:bg-[#EEF2F6] hover:text-[#0B1930] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      <DataTable
        data={filteredRows}
        columns={columns}
        showSerialNumber
        onExport={(rows) =>
          exportToCSV(
            rows,
            [
              { key: 'id', label: 'Subscription ID' },
              { key: 'clinicId', label: 'Clinic ID' },
              { key: 'clinicName', label: 'Clinic Name' },
              { key: 'planName', label: 'Plan Name' },
              { key: 'billingAmount', label: 'Billing Amount' },
              { key: 'startDate', label: 'Start Date' },
              { key: 'expiryDate', label: 'Expiry Date' },
              { key: 'status', label: 'Status' },
            ],
            `${statusFilter.toLowerCase()}-subscriptions.csv`
          )
        }
      />

      <Modal
        open={Boolean(extendTarget)}
        onClose={() => setExtendTarget(null)}
        title="Extend Subscription"
        subtitle={extendTarget?.clinicName}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setExtendTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                extendSubscription(extendTarget.id, Number(extendDays), user?.name);
                setExtendTarget(null);
              }}
            >
              Extend +{extendDays} Days
            </Button>
          </>
        }
      >
        <Select
          label="Days to Extend"
          value={extendDays}
          onChange={(e) => setExtendDays(e.target.value)}
          placeholder=""
          options={[
            { value: '7', label: '7 Days' },
            { value: '14', label: '14 Days' },
            { value: '30', label: '30 Days' },
            { value: '90', label: '90 Days' },
          ]}
        />
      </Modal>

      <Modal
        open={Boolean(renewTarget)}
        onClose={() => setRenewTarget(null)}
        title="Renew / Upgrade Subscription"
        subtitle={renewTarget?.clinicName}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRenewTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="success"
              onClick={() => {
                upgradeOrRenewSubscription(renewTarget.id, selectedPlanId, 'UPI AutoPay', user?.name);
                setRenewTarget(null);
              }}
            >
              Confirm Renewal (Demo)
            </Button>
          </>
        }
      >
        <Select
          label="Select Plan"
          value={selectedPlanId}
          onChange={(e) => setSelectedPlanId(e.target.value)}
          placeholder=""
          options={plans
            .filter((p) => p.price > 0)
            .map((p) => ({ value: p.id, label: `${p.name} — ${formatCurrency(p.price)}` }))}
        />
        <p className="text-xs text-[#8492A6] mt-3">
          Confirming records a simulated paid transaction and refreshes revenue analytics immediately.
        </p>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => {
          cancelSubscription(cancelTarget.id, user?.name);
          setCancelTarget(null);
        }}
        title="Cancel Subscription?"
        message={`Cancelling ${cancelTarget?.id} will immediately mark "${cancelTarget?.clinicName}" as Expired.`}
        confirmLabel="Cancel Subscription"
        variant="danger"
      />
    </DashboardLayout>
  );
}
