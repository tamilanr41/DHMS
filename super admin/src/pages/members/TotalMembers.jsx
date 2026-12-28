import { useState, useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, ShieldCheck, UserCog, CheckCircle2, UserX, Plus, Eye, Edit3, Trash2, Power } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { KPICard } from '../../components/dashboard/KPICard';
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
import { computeMemberKPIs } from '../../services/memberService';
import { DEFAULT_ADMIN_PERMISSIONS } from '../../data/mockMembers';
import { formatDate } from '../../utils/dateUtils';
import { validateEmail, validateRequired } from '../../utils/validation';

export function TotalMembers() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const { members = [], addMember, updateMember, deleteMember } = useContext(AppDataContext);

  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [viewTarget, setViewTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', contact: '', department: '', status: 'Active' });
  const [errors, setErrors] = useState({});

  const kpis = useMemo(() => computeMemberKPIs(members), [members]);
  const filtered = useMemo(
    () =>
      members.filter((m) => {
        if (roleFilter && m.role !== roleFilter) return false;
        if (statusFilter && m.status !== statusFilter) return false;
        return true;
      }),
    [members, roleFilter, statusFilter]
  );

  const openAdd = () => {
    setEditTarget(null);
    setForm({ name: '', email: '', contact: '', department: 'Operations', status: 'Active' });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (m) => {
    setEditTarget(m);
    setForm({
      name: m.name,
      email: m.email,
      contact: m.contact,
      department: m.department || '',
      status: m.status,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = () => {
    const errs = {
      name: validateRequired(form.name, 'Name'),
      email: validateEmail(form.email),
      contact: validateRequired(form.contact, 'Contact number'),
    };
    if (Object.values(errs).some(Boolean)) {
      setErrors(errs);
      return;
    }
    if (editTarget) {
      updateMember(editTarget.id, form, user?.name);
    } else {
      // Never allow creating/escalating directly to Super Admin from member form
      addMember(
        {
          ...form,
          role: 'Admin',
          permissions: { ...DEFAULT_ADMIN_PERMISSIONS },
        },
        user?.name
      );
    }
    setModalOpen(false);
  };

  const columns = [
    { key: 'id', label: 'Member ID', sortable: true, render: (m) => <span className="font-mono text-xs font-semibold text-[#142B4A]">{m.id}</span> },
    { key: 'name', label: 'Name', sortable: true, className: 'font-semibold text-[#0B1930]' },
    { key: 'email', label: 'Email', className: 'text-[#8492A6] text-[13px]' },
    { key: 'contact', label: 'Contact Number' },
    { key: 'role', label: 'Role', sortable: true, render: (m) => <StatusBadge status={m.role} showDot={false} /> },
    { key: 'joinedDate', label: 'Joined Date', sortable: true, render: (m) => formatDate(m.joinedDate) },
    { key: 'status', label: 'Account Status', sortable: true, render: (m) => <StatusBadge status={m.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (m) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="View member"
            onClick={() => setViewTarget(m)}
            className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {hasPermission('members.edit') && (
            <button
              type="button"
              title="Edit member"
              onClick={() => openEdit(m)}
              className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          )}
          {hasPermission('members.edit') && m.role !== 'Super Admin' && (
            <button
              type="button"
              title={m.status === 'Active' ? 'Deactivate' : 'Activate'}
              onClick={() =>
                updateMember(m.id, { status: m.status === 'Active' ? 'Inactive' : 'Active' }, user?.name)
              }
              className="h-8 w-8 rounded-[8px] border border-[#E7ECF2] hover:bg-[#FEF7E6] text-[#B47E14] inline-flex items-center justify-center cursor-pointer"
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          )}
          {hasPermission('members.edit') && m.role !== 'Super Admin' && (
            <button
              type="button"
              title="Delete member"
              onClick={() => setDeleteTarget(m)}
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
      title="Total Members"
      breadcrumbs={[
        { label: 'Member Management', to: '/members' },
        { label: 'Total Members' },
      ]}
    >
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <KPICard title="Total Members" value={kpis.total} icon={Users} tone="navy" />
        <KPICard title="Super Admin" value={kpis.superAdmin} icon={ShieldCheck} tone="sky" />
        <KPICard title="Admin" value={kpis.admin} icon={UserCog} tone="navy" onClick={() => navigate('/members/admins')} />
        <KPICard title="Active Members" value={kpis.active} icon={CheckCircle2} tone="success" />
        <KPICard title="Inactive Members" value={kpis.inactive} icon={UserX} tone="error" />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        showSerialNumber
        searchPlaceholder="Search member ID, name, email..."
        searchKeys={['id', 'name', 'email', 'contact', 'role']}
        filtersSlot={
          <>
            <FilterDropdown label="Role" value={roleFilter} onChange={setRoleFilter} options={['Super Admin', 'Admin']} />
            <FilterDropdown label="Status" value={statusFilter} onChange={setStatusFilter} options={['Active', 'Inactive']} />
          </>
        }
        actionsSlot={
          hasPermission('members.add') && (
            <Button variant="primary" icon={Plus} onClick={openAdd}>
              Add Admin
            </Button>
          )
        }
      />

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editTarget ? `Edit Member — ${editTarget.name}` : 'Add Admin Member'}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>
              {editTarget ? 'Save Changes' : 'Create Admin'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Full Name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={errors.name} />
          <Input label="Email Address" type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} error={errors.email} />
          <Input label="Contact Number" required value={form.contact} onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))} error={errors.contact} />
          <Input label="Department" value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} />
          <Select label="Account Status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} placeholder="" options={['Active', 'Inactive']} />
        </div>
        {!editTarget && (
          <p className="text-xs text-[#8492A6] mt-4">
            New members are created with the <strong>Admin</strong> role. Customize their exact module permissions in <strong>Roles &amp; Permissions</strong>.
          </p>
        )}
      </Modal>

      {/* View Modal */}
      <Modal open={Boolean(viewTarget)} onClose={() => setViewTarget(null)} title={viewTarget?.name} subtitle={viewTarget?.id} size="sm">
        {viewTarget && (
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-[#8492A6]">Email</span><span className="font-medium">{viewTarget.email}</span></div>
            <div className="flex justify-between"><span className="text-[#8492A6]">Contact</span><span className="font-medium">{viewTarget.contact}</span></div>
            <div className="flex justify-between"><span className="text-[#8492A6]">Department</span><span className="font-medium">{viewTarget.department || '—'}</span></div>
            <div className="flex justify-between"><span className="text-[#8492A6]">Role</span><StatusBadge status={viewTarget.role} showDot={false} /></div>
            <div className="flex justify-between"><span className="text-[#8492A6]">Status</span><StatusBadge status={viewTarget.status} /></div>
            <div className="flex justify-between"><span className="text-[#8492A6]">Joined</span><span className="font-medium">{formatDate(viewTarget.joinedDate)}</span></div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          deleteMember(deleteTarget.id, user?.name);
          setDeleteTarget(null);
        }}
        title="Remove Team Member?"
        message={`Are you sure you want to remove "${deleteTarget?.name}" from the platform administration team?`}
        confirmLabel="Remove Member"
        variant="danger"
      />
    </DashboardLayout>
  );
}
