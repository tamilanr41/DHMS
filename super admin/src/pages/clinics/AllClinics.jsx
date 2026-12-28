import { useState, useContext, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Edit3, CreditCard, CalendarPlus, Ban, PlayCircle } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/common/DataTable';
import { FilterDropdown } from '../../components/common/FilterDropdown';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { exportToCSV } from '../../utils/exportUtils';
import { formatDate } from '../../utils/dateUtils';

export function AllClinics() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const {
    clinics = [],
    subscriptions = [],
    updateClinic,
    changeClinicStatus,
    extendSubscription,
  } = useContext(AppDataContext);

  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [planFilter, setPlanFilter] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [extendTarget, setExtendTarget] = useState(null);
  const [extendDays, setExtendDays] = useState('14');
  const [statusTarget, setStatusTarget] = useState(null);

  const goToClinicInfo = (clinicId) => {
    navigate(`/clinics/${clinicId}`);
  };

  const filteredClinics = useMemo(() => {
    return clinics.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (planFilter && c.subscriptionPlanName !== planFilter) return false;
      return true;
    });
  }, [clinics, statusFilter, planFilter]);

  const handleExport = (rows) => {
    exportToCSV(
      rows,
      [
        { key: 'id', label: 'Clinic ID' },
        { key: 'name', label: 'Clinic Name' },
        { key: 'ownerName', label: 'Owner / Doctor Name' },
        { key: 'contact', label: 'Contact Number' },
        { key: 'email', label: 'Email' },
        { key: 'location', label: 'Location' },
        { key: 'registrationDate', label: 'Registration Date' },
        { key: 'subscriptionPlanName', label: 'Subscription Plan' },
        { key: 'subscriptionStartDate', label: 'Start Date' },
        { key: 'subscriptionExpiryDate', label: 'Expiry Date' },
        { key: 'status', label: 'Clinic Status' },
      ],
      'all-clinics.csv'
    );
  };

  const openEdit = (clinic) => {
    setEditTarget(clinic);
    setEditForm({
      name: clinic.name,
      ownerName: clinic.ownerName,
      contact: clinic.contact,
      email: clinic.email,
      city: clinic.city,
      location: clinic.location,
      type: clinic.type,
      branches: String(clinic.branches || 1),
    });
  };

  const columns = [
    {
      key: 'id',
      label: 'Clinic ID',
      sortable: true,
      render: (c) => <span className="font-mono text-xs font-semibold text-[#142B4A]">{c.id}</span>,
    },
    {
      key: 'name',
      label: 'Clinic Name',
      sortable: true,
      render: (c) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goToClinicInfo(c.id);
          }}
          className="font-semibold text-[#0B1930] hover:text-[#65B9E8] text-left cursor-pointer"
        >
          {c.name}
        </button>
      ),
    },
    { key: 'ownerName', label: 'Owner / Doctor Name', sortable: true },
    { key: 'contact', label: 'Contact Number' },
    { key: 'email', label: 'Email', className: 'text-[13px] text-[#8492A6]' },
    { key: 'location', label: 'Location', sortable: true },
    { key: 'registrationDate', label: 'Registration Date', sortable: true, render: (c) => formatDate(c.registrationDate) },
    {
      key: 'subscriptionPlanName',
      label: 'Subscription Plan',
      sortable: true,
      render: (c) => (
        <span className="px-2.5 py-0.5 rounded-full bg-[#EAF6FC] text-[#142B4A] text-xs font-medium">
          {c.subscriptionPlanName}
        </span>
      ),
    },
    { key: 'subscriptionStartDate', label: 'Start Date', sortable: true, render: (c) => formatDate(c.subscriptionStartDate) },
    { key: 'subscriptionExpiryDate', label: 'Expiry Date', sortable: true, render: (c) => formatDate(c.subscriptionExpiryDate) },
    { key: 'status', label: 'Clinic Status', sortable: true, render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (c) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="Clinic information"
            onClick={() => goToClinicInfo(c.id)}
            className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {hasPermission('clinics.edit') && (
            <button
              type="button"
              title="Edit clinic"
              onClick={() => openEdit(c)}
              className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            title="View subscription"
            onClick={() => navigate(`/clinics/${c.id}?tab=subscription`)}
            className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
          >
            <CreditCard className="h-3.5 w-3.5" />
          </button>
          {hasPermission('subscriptions.renew') && (
            <button
              type="button"
              title="Extend subscription"
              onClick={() => {
                setExtendTarget(c);
                setExtendDays('14');
              }}
              className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#E9F7F2] text-[#24A47F] inline-flex items-center justify-center cursor-pointer"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
            </button>
          )}
          {hasPermission('clinics.suspend') &&
            (c.status === 'Suspended' ? (
              <button
                type="button"
                title="Reactivate clinic"
                onClick={() => setStatusTarget({ clinic: c, nextStatus: 'Active' })}
                className="h-8 w-8 rounded-[8px] bg-[#E9F7F2] text-[#24A47F] hover:bg-[#24A47F] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <PlayCircle className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                title="Suspend clinic"
                onClick={() => setStatusTarget({ clinic: c, nextStatus: 'Suspended' })}
                className="h-8 w-8 rounded-[8px] bg-[#FDEEEF] text-[#E56B70] hover:bg-[#E56B70] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <Ban className="h-3.5 w-3.5" />
              </button>
            ))}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="All Clinics"
      breadcrumbs={[
        { label: 'Clinic Management', to: '/clinics' },
        { label: 'All Clinics' },
      ]}
    >
      <DataTable
        data={filteredClinics}
        columns={columns}
        showSerialNumber
        searchPlaceholder="Search clinic ID, name, doctor, city..."
        searchKeys={['id', 'name', 'ownerName', 'contact', 'email', 'location']}
        onExport={handleExport}
        onRowClick={(c) => goToClinicInfo(c.id)}
        filtersSlot={
          <>
            <FilterDropdown
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={['Active', 'Free Trial', 'Expired', 'Suspended', 'Inactive']}
            />
            <FilterDropdown
              label="Plan"
              value={planFilter}
              onChange={setPlanFilter}
              options={['Free Trial', 'Monthly', 'Half-Yearly', 'Yearly']}
            />
          </>
        }
      />

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Clinic Information"
        subtitle={editTarget?.id}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                updateClinic(
                  editTarget.id,
                  { ...editForm, branches: Number(editForm.branches) || 1 },
                  user?.name
                );
                setEditTarget(null);
              }}
            >
              Save Changes
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Clinic Name"
            value={editForm.name || ''}
            onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
            className="sm:col-span-2"
          />
          <Input
            label="Owner / Doctor Name"
            value={editForm.ownerName || ''}
            onChange={(e) => setEditForm((f) => ({ ...f, ownerName: e.target.value }))}
          />
          <Input
            label="Contact Number"
            value={editForm.contact || ''}
            onChange={(e) => setEditForm((f) => ({ ...f, contact: e.target.value }))}
          />
          <Input
            label="Email"
            value={editForm.email || ''}
            onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
          />
          <Input
            label="Location"
            value={editForm.location || ''}
            onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
          />
          <Select
            label="Clinic Type"
            value={editForm.type || ''}
            onChange={(e) => setEditForm((f) => ({ ...f, type: e.target.value }))}
            options={[
              'Dental Hospital',
              'Multi-Specialty Dental Clinic',
              'Specialty Dental Clinic',
              'Cosmetic & General Dentistry',
              'General Dental Clinic',
            ]}
          />
          <Input
            label="Branches"
            type="number"
            min="1"
            value={editForm.branches || '1'}
            onChange={(e) => setEditForm((f) => ({ ...f, branches: e.target.value }))}
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(extendTarget)}
        onClose={() => setExtendTarget(null)}
        title="Extend Subscription"
        subtitle={extendTarget?.name}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setExtendTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const sub = subscriptions.find((s) => s.clinicId === extendTarget.id);
                if (sub) {
                  extendSubscription(sub.id, Number(extendDays) || 14, user?.name);
                }
                setExtendTarget(null);
              }}
            >
              Extend by {extendDays} Days
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#8492A6] mb-3">
          Current expiry date: <strong className="text-[#172B4D]">{formatDate(extendTarget?.subscriptionExpiryDate)}</strong>
        </p>
        <Select
          label="Extension Duration"
          value={extendDays}
          onChange={(e) => setExtendDays(e.target.value)}
          placeholder=""
          options={[
            { value: '7', label: '7 Days' },
            { value: '14', label: '14 Days' },
            { value: '30', label: '30 Days (1 Month)' },
            { value: '90', label: '90 Days (3 Months)' },
          ]}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => {
          changeClinicStatus(statusTarget.clinic.id, statusTarget.nextStatus, user?.name);
          setStatusTarget(null);
        }}
        title={statusTarget?.nextStatus === 'Suspended' ? 'Suspend Clinic Account?' : 'Reactivate Clinic Account?'}
        message={
          statusTarget?.nextStatus === 'Suspended'
            ? `"${statusTarget?.clinic.name}" will temporarily lose login access until reactivated by an administrator.`
            : `"${statusTarget?.clinic.name}" will regain access to its dental clinic portal.`
        }
        confirmLabel={statusTarget?.nextStatus === 'Suspended' ? 'Suspend Clinic' : 'Reactivate Clinic'}
        variant={statusTarget?.nextStatus === 'Suspended' ? 'danger' : 'success'}
      />
    </DashboardLayout>
  );
}
