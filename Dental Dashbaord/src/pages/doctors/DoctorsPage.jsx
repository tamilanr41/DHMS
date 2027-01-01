import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Eye,
  ShieldCheck,
  UserCheck,
  UserX,
  Edit3,
  Clock,
  UserPlus,
  Building2,
  Plus,
  MapPin,
  Phone,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { clinicApi } from '../../services/api';
import {
  PageHeader,
  Button,
  Badge,
  Tabs,
  SearchBar,
  Select,
  Avatar,
  Modal,
  Input,
} from '../../components/ui';
import { formatDate } from '../../utils/formatters';

export function DoctorsPage() {
  const {
    staff,
    setStaff,
    registrationRequests,
    currentClinic,
    approveRegistration,
    rejectRegistration,
    toggleStaffStatus,
    updateStaffMember,
    addBranch,
    pushToast,
    can,
    currentUser,
  } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('staff');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [approvalSearch, setApprovalSearch] = useState('');
  const [approvalStatusFilter, setApprovalStatusFilter] = useState('');
  const [approvalRoleFilter, setApprovalRoleFilter] = useState('');
  const [viewUser, setViewUser] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [viewReq, setViewReq] = useState(null);

  // Doctor-only Add User & Add Branch modals
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'doctor',
    isClinicAdmin: false,
    qualification: '',
    doctorType: 'Consulting Doctor',
    assignedBranch: 'Main Branch',
    password: '',
  });
  const [addBranchOpen, setAddBranchOpen] = useState(false);
  const [savingBranch, setSavingBranch] = useState(false);
  const [newBranchForm, setNewBranchForm] = useState({ name: '', location: '', phone: '', planId: 'PLAN-BRANCH-MONTHLY' });

  const safeBranches = useMemo(
    () =>
      Array.isArray(currentClinic?.branches) && currentClinic.branches.length > 0
        ? currentClinic.branches.map((b, i) =>
            typeof b === 'string' ? { id: `BR-0${i + 1}`, name: b, location: '', phone: '' } : b
          )
        : [{ id: 'BR-01', name: 'Main Branch', location: currentClinic?.city || 'Primary', phone: currentClinic?.phone || '' }],
    [currentClinic?.branches, currentClinic?.city, currentClinic?.phone]
  );

  const pendingCount = registrationRequests.filter((r) => r.status === 'Pending Approval').length;
  const isDoctorUser =
    String(currentUser?.role || '').toLowerCase() === 'doctor' || Boolean(currentUser?.isClinicAdmin);
  const canApprove = isDoctorUser || can('doctors', 'edit');

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUserForm.name.trim() || !newUserForm.email.trim()) {
      pushToast?.('Name and Email are required.', 'error');
      return;
    }
    if ((newUserForm.password || '').length < 8) {
      pushToast?.('Password must be at least 8 characters.', 'error');
      return;
    }
    setSavingUser(true);
    try {
      const res = await clinicApi.createStaff({
        ...newUserForm,
        name: newUserForm.name.trim(),
        email: newUserForm.email.trim().toLowerCase(),
        isClinicAdmin: newUserForm.role === 'doctor' ? Boolean(newUserForm.isClinicAdmin) : false,
        authorizedBranches: [newUserForm.assignedBranch || safeBranches[0].name],
      });
      if (res?.data) {
        setStaff((prev) => [res.data, ...prev]);
      }
      pushToast?.(`Created ${newUserForm.role} account for ${newUserForm.name}.`, 'success');
      setAddUserOpen(false);
      setNewUserForm({
        name: '',
        email: '',
        phone: '',
        role: 'doctor',
        isClinicAdmin: false,
        qualification: '',
        doctorType: 'Consulting Doctor',
        assignedBranch: safeBranches[0].name,
        password: '',
      });
    } catch (err) {
      pushToast?.(err?.message || 'Could not create user.', 'error');
    } finally {
      setSavingUser(false);
    }
  };

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    if (!newBranchForm.name.trim()) {
      pushToast?.('Branch name is required.', 'error');
      return;
    }
    setSavingBranch(true);
    try {
      const planCatalog = {
        'PLAN-TRIAL': { name: 'Sub-Branch Trial (14 Days)', price: 0 },
        'PLAN-BRANCH-MONTHLY': { name: 'Sub-Branch Monthly (₹1,499/mo)', price: 1499 },
        'PLAN-BRANCH-YEARLY': { name: 'Sub-Branch Yearly (₹12,999/yr)', price: 12999 },
      };
      const chosen = planCatalog[newBranchForm.planId] || planCatalog['PLAN-BRANCH-MONTHLY'];
      await addBranch({
        name: newBranchForm.name.trim(),
        location: newBranchForm.location.trim(),
        phone: newBranchForm.phone.trim(),
        planId: newBranchForm.planId || 'PLAN-BRANCH-MONTHLY',
        planName: chosen.name,
        planPrice: chosen.price,
      });
      setAddBranchOpen(false);
      setNewBranchForm({ name: '', location: '', phone: '', planId: 'PLAN-BRANCH-MONTHLY' });
    } catch (err) {
      pushToast?.(err?.message || 'Could not create branch.', 'error');
    } finally {
      setSavingBranch(false);
    }
  };

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      if (roleFilter && s.role !== roleFilter) return false;
      if (branchFilter && s.assignedBranch !== branchFilter) return false;
      if (q && !`${s.name} ${s.staffId} ${s.email} ${s.phone} ${s.assignedBranch}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [staff, search, roleFilter, branchFilter]);

  const filteredApprovals = useMemo(() => {
    const q = approvalSearch.trim().toLowerCase();
    return registrationRequests.filter((r) => {
      if (approvalStatusFilter && r.status !== approvalStatusFilter) return false;
      if (approvalRoleFilter && r.role !== approvalRoleFilter) return false;
      if (q && !`${r.id} ${r.name} ${r.email} ${r.phone} ${r.assignedBranch || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [registrationRequests, approvalSearch, approvalStatusFilter, approvalRoleFilter]);

  const openEdit = (u) => {
    setEditUser(u);
    setEditForm({
      firstName: u.firstName,
      lastName: u.lastName,
      qualification: u.qualification || '',
      doctorType: u.doctorType || 'Consulting Doctor',
      assignedBranch: u.assignedBranch,
      phone: u.phone,
    });
  };

  const handleSaveEdit = () => {
    if (!editUser) return;
    updateStaffMember(editUser.id, editForm);
    setEditUser(null);
  };

  return (
    
    <div className="space-y-5">
      <PageHeader
        title="Users & Branches"
        subtitle="Manage doctors, receptionists, clinic branches, and pending registration approvals."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isDoctorUser && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setAddBranchOpen(true)}
                >
                  <Building2 className="h-4 w-4" /> Add Branch
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setNewUserForm((p) => ({ ...p, assignedBranch: safeBranches[0]?.name || 'Main Branch' }));
                    setAddUserOpen(true);
                  }}
                >
                  <UserPlus className="h-4 w-4" /> Add User
                </Button>
              </>
            )}
            <Tabs
              active={tab}
              onChange={setTab}
              tabs={[
                { key: 'staff', label: 'Users', count: staff.length },
                { key: 'branches', label: 'Branches', count: safeBranches.length },
                ...(canApprove ? [{ key: 'approvals', label: 'Approvals', count: pendingCount }] : []),
              ]}
            />
          </div>
        }
      />

      {tab === 'staff' && (
        <>
        
          <div className="card-surface p-4 flex flex-wrap gap-3">
            <SearchBar value={search} onChange={setSearch} placeholder="Search staff name, ID, email, branch..." className="flex-1 min-w-[240px]" />
            <Select containerClassName="w-[200px]" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All Roles</option>
              <option value="doctor">Doctors</option>
              <option value="receptionist">Receptionists</option>
            </Select>
            <Select containerClassName="w-[200px]" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
              <option value="">All Branches</option>
              {safeBranches.map((b) => (
                <option key={b.id || b.name} value={b.name}>{b.name}</option>
              ))}
            </Select>
          </div>

          <div className="card-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                    <th className="px-4 py-3.5">ID</th>
                    <th className="px-5 py-3.5">Staff Name</th>
                    <th className="px-4 py-3.5">Role / Type</th>
                    <th className="px-4 py-3.5">Qualification</th>
                    <th className="px-4 py-3.5">Clinic & Branch</th>
                    <th className="px-4 py-3.5">Contact</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredStaff.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F7F9FC]">
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#142B4A]">{s.staffId}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={s.name} color={s.avatarColor || '#142B4A'} size="sm" />
                          <div>
                            <p className="font-semibold text-[#0B1930]">{s.name}</p>
                            {s.isClinicAdmin && <span className="text-[10px] font-bold text-[#65B9E8]">Clinic Admin</span>}
                          </div>
                        </div>
                      </td>
                
                      <td className="px-4 py-3.5">
                        <p className="capitalize font-medium text-[#172B4D]">{s.role}</p>
                        {s.doctorType && <p className="text-xs text-[#8492A6]">{s.doctorType}</p>}
                      </td>
                      <td className="px-4 py-3.5 text-[#5B6B82]">{s.qualification || '—'}</td>
                      <td className="px-4 py-3.5">
                        <p className="text-[#172B4D]">{s.assignedBranch}</p>
                        <p className="text-xs text-[#8492A6]">{s.clinicId}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="text-[#172B4D]">{s.phone}</p>
                        <p className="text-[#8492A6]">{s.email}</p>
                      </td>
                      <td className="px-4 py-3.5"><Badge dot>{s.status}</Badge></td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" onClick={() => setViewUser(s)} title="View Details" className="rounded-lg p-1.5 text-[#5B6B82] hover:bg-[#EAF6FC] hover:text-[#142B4A]">
                            <Eye className="h-4 w-4" />
                          </button>
                          {can('doctors', 'edit') && (
                            <button type="button" onClick={() => openEdit(s)} title="Edit Info" className="rounded-lg p-1.5 text-[#5B6B82] hover:bg-[#EAF6FC] hover:text-[#142B4A]">
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {can('roles', 'view') && (
                            <button type="button" onClick={() => navigate('/roles-permissions')} title="View / Customize Permissions" className="rounded-lg p-1.5 text-[#142B4A] hover:bg-[#EAF6FC]">
                              <ShieldCheck className="h-4 w-4" />
                            </button>
                          )}
                          {can('doctors', 'edit') && s.id !== currentUser?.id && (
                            <button
                              type="button"
                              onClick={() => toggleStaffStatus(s.id)}
                              title={s.status === 'Active' ? 'Deactivate Account' : 'Activate Account'}
                              className={`rounded-lg p-1.5 ${
                                s.status === 'Active' ? 'text-[#E56B70] hover:bg-[#FDEEEF]' : 'text-[#24A47F] hover:bg-[#E9F8F3]'
                              }`}
                            >
                              {s.status === 'Active' ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}


      {tab === 'approvals' && (
        
        <div className="card-surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7ECF2] px-5 py-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#F2B84B]" />
              <h3 className="text-[15px] font-semibold text-[#0B1930]">Staff Registration Approval Queue</h3>
            </div>
            <Badge variant="warning" dot>{pendingCount} awaiting review</Badge>
          </div>
          <div className="flex flex-wrap gap-3 border-b border-[#E7ECF2] bg-[#FAFBFD] px-5 py-3">
            <SearchBar value={approvalSearch} onChange={setApprovalSearch} placeholder="Search applicant, ID, email..." className="flex-1 min-w-[220px]" />
            <Select containerClassName="w-[180px]" value={approvalRoleFilter} onChange={(e) => setApprovalRoleFilter(e.target.value)}>
              <option value="">All Roles</option>
              <option value="doctor">Doctor</option>
              <option value="receptionist">Receptionist</option>
              <option value="owner">Branch Owner</option>
            </Select>
            <Select containerClassName="w-[190px]" value={approvalStatusFilter} onChange={(e) => setApprovalStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </Select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                  <th className="px-4 py-3.5">Reg. ID</th>
                  <th className="px-5 py-3.5">Applicant Name</th>
                  <th className="px-4 py-3.5">Role & Type</th>
                  <th className="px-4 py-3.5">Clinic ID</th>
                  <th className="px-4 py-3.5">Contact & Email</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredApprovals.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#142B4A]">{r.id}</td>
                    <td className="px-5 py-3.5 font-semibold text-[#0B1930]">{r.name}</td>
                    <td className="px-4 py-3.5">
                      <p className="capitalize font-medium">{r.role}</p>
                      {r.doctorType && <p className="text-xs text-[#8492A6]">{r.doctorType}</p>}
                    </td>
                    <td className="px-4 py-3.5">{r.clinicId}</td>
                    <td className="px-4 py-3.5 text-xs">
                      <p>{r.phone}</p>
                      <p className="text-[#8492A6]">{r.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5B6B82]">{formatDate(r.registrationDate)}</td>
                    <td className="px-4 py-3.5"><Badge dot>{r.status}</Badge></td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button size="xs" variant="secondary" onClick={() => setViewReq(r)}>
                          <Eye className="h-3.5 w-3.5" /> View
                        </Button>
                        {r.status === 'Pending Approval' && (
                          <>
                            <Button size="xs" variant="success" onClick={() => approveRegistration(r.id)}>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                            </Button>
                            <Button size="xs" variant="dangerSoft" onClick={() => rejectRegistration(r.id)}>
                              <XCircle className="h-3.5 w-3.5" /> Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View Staff Modal */}
      <Modal open={Boolean(viewUser)} onClose={() => setViewUser(null)} title={viewUser?.name || ''} subtitle={viewUser?.staffId}>
        {viewUser && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs text-[#8492A6]">Role</dt><dd className="font-semibold capitalize">{viewUser.role}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Status</dt><dd><Badge dot>{viewUser.status}</Badge></dd></div>
            <div><dt className="text-xs text-[#8492A6]">Qualification</dt><dd className="font-medium">{viewUser.qualification || '—'}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Doctor Type</dt><dd className="font-medium">{viewUser.doctorType || '—'}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Clinic / Branch</dt><dd className="font-medium">{viewUser.clinicId} · {viewUser.assignedBranch}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Joined Date</dt><dd className="font-medium">{formatDate(viewUser.joinedDate)}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Phone</dt><dd className="font-medium">{viewUser.phone}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Email</dt><dd className="font-medium">{viewUser.email}</dd></div>
          </dl>
        )}
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title={`Edit Staff — ${editUser?.staffId}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditUser(null)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveEdit}>Save Changes</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="First Name" value={editForm.firstName || ''} onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })} />
          <Input label="Last Name" value={editForm.lastName || ''} onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })} />
          <Input label="Contact Number" value={editForm.phone || ''} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
          <Select
            label="Assigned Branch"
            value={editForm.assignedBranch || ''}
            onChange={(e) => setEditForm({ ...editForm, assignedBranch: e.target.value })}
            options={(Array.isArray(currentClinic?.branches) && currentClinic.branches.length > 0
              ? currentClinic.branches
              : [{ name: 'Main Branch' }]
            ).map((b) => (typeof b === 'string' ? b : b.name))}
          />
          {editUser?.role === 'doctor' && (
            <>
              <Input label="Qualification" value={editForm.qualification || ''} onChange={(e) => setEditForm({ ...editForm, qualification: e.target.value })} />
              <Select label="Doctor Type" value={editForm.doctorType || ''} onChange={(e) => setEditForm({ ...editForm, doctorType: e.target.value })} options={['Consulting Doctor', 'Branch Doctor']} />
            </>
          )}
        </div>
      </Modal>

      {/* Branches Tab */}
      {tab === 'branches' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {safeBranches.map((br) => {
              const branchStaffCount = staff.filter((s) => s.assignedBranch === br.name).length;
              return (
                <div key={br.id || br.name} className="card-surface p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF6FC] text-[#063B7E]">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-xs font-bold text-[#142B4A] bg-[#F1F5F9] px-2.5 py-0.5 rounded-full">
                        {br.id || 'BR-01'}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#0B1930]">{br.name}</h3>
                    <div className="mt-2 space-y-1 text-xs text-[#5B6B82]">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#8492A6]" />
                        {br.location || currentClinic?.city || 'Primary Clinic Location'}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-[#8492A6]" />
                        {br.phone || currentClinic?.phone || '—'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E7ECF2] pt-3 text-xs">
                    <span className="font-semibold text-[#5B6B82]">{branchStaffCount} Staff · {br.planName || 'Parent Plan'}</span>
                    <Badge variant={br.planStatus === 'Pending Payment' ? 'warning' : 'success'} dot>
                      {br.planStatus || 'Active'}
                    </Badge>
                  </div>
                </div>
              );
            })}

            {isDoctorUser && (
              <button
                type="button"
                onClick={() => setAddBranchOpen(true)}
                className="flex min-h-[170px] flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed border-[#BFDDF0] bg-[#F7FBFF] p-5 text-sm font-bold text-[#063B7E] hover:bg-[#EAF6FC] transition cursor-pointer"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#063B7E] shadow-xs">
                  <Plus className="h-5 w-5" />
                </span>
                Add New Branch
                <span className="text-[11px] font-medium text-[#64748B]">Only Doctors can create branches</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add User Modal (Doctor-only) */}
      <Modal
        open={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        title="Add New Clinic User"
        subtitle="Create a Doctor or Receptionist login account saved directly to PostgreSQL."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddUserOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreateUser} disabled={savingUser}>
              {savingUser ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating…</> : <><UserPlus className="h-4 w-4" /> Create User</>}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateUser} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Full Name *" value={newUserForm.name} onChange={(e) => setNewUserForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g., Dr. Priya Menon" required />
          <Input label="Login Email *" type="email" value={newUserForm.email} onChange={(e) => setNewUserForm((p) => ({ ...p, email: e.target.value }))} placeholder="priya@clinic.in" required />
          <Input label="Contact Number" value={newUserForm.phone} onChange={(e) => setNewUserForm((p) => ({ ...p, phone: e.target.value }))} placeholder="+91 98400 12345" />
          <Select
            label="Role *"
            value={newUserForm.role}
            onChange={(e) => setNewUserForm((p) => ({ ...p, role: e.target.value }))}
            options={[
              { value: 'doctor', label: 'Doctor' },
              { value: 'receptionist', label: 'Receptionist' },
            ]}
          />
          <Select
            label="Assigned Branch *"
            value={newUserForm.assignedBranch}
            onChange={(e) => setNewUserForm((p) => ({ ...p, assignedBranch: e.target.value }))}
            options={safeBranches.map((b) => b.name)}
          />
          <Input
            label="Initial Password (min 8 chars) *"
            type="text"
            value={newUserForm.password}
            onChange={(e) => setNewUserForm((p) => ({ ...p, password: e.target.value }))}
            placeholder="e.g., Welcome@2027"
            required
          />
          {newUserForm.role === 'doctor' && (
            <>
              <Input label="Qualification" value={newUserForm.qualification} onChange={(e) => setNewUserForm((p) => ({ ...p, qualification: e.target.value }))} placeholder="BDS, MDS" />
              <Select label="Doctor Type" value={newUserForm.doctorType} onChange={(e) => setNewUserForm((p) => ({ ...p, doctorType: e.target.value }))} options={['Consulting Doctor', 'Branch Doctor']} />
              <label className="sm:col-span-2 flex items-center gap-2.5 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3 text-xs font-semibold text-[#0B1930] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newUserForm.isClinicAdmin}
                  onChange={(e) => setNewUserForm((p) => ({ ...p, isClinicAdmin: e.target.checked }))}
                  className="h-4 w-4 accent-[#063B7E]"
                />
                Grant Full Clinic Admin Access (allow managing all modules, users &amp; branches)
              </label>
            </>
          )}
        </form>
      </Modal>

      {/* Add Branch Modal (Doctor-only) */}
      <Modal
        open={addBranchOpen}
        onClose={() => setAddBranchOpen(false)}
        title="Add New Clinic Branch"
        subtitle="Branches are strictly isolated for patients, appointments, billing & inventory."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddBranchOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreateBranch} disabled={savingBranch}>
              {savingBranch ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : <><Building2 className="h-4 w-4" /> Create Branch</>}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateBranch} className="space-y-4">
          <Input label="Branch Name *" value={newBranchForm.name} onChange={(e) => setNewBranchForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g., Anna Nagar Branch" required />
          <Input label="Location / Area" value={newBranchForm.location} onChange={(e) => setNewBranchForm((p) => ({ ...p, location: e.target.value }))} placeholder="e.g., Chennai" />
          <Input label="Branch Phone" value={newBranchForm.phone} onChange={(e) => setNewBranchForm((p) => ({ ...p, phone: e.target.value }))} placeholder="+91 98400 00000" />
          <Select
            label="Sub-Branch Add-On Plan (Discounted) *"
            value={newBranchForm.planId}
            onChange={(e) => setNewBranchForm((p) => ({ ...p, planId: e.target.value }))}
            options={[
              { value: 'PLAN-BRANCH-MONTHLY', label: 'Sub-Branch Monthly — ₹1,499 / month (50% Off Main Plan)' },
              { value: 'PLAN-BRANCH-YEARLY', label: 'Sub-Branch Yearly — ₹12,999 / year (Save ₹4,989)' },
              { value: 'PLAN-TRIAL', label: 'Sub-Branch Free Trial — ₹0 (14 Days)' },
            ]}
          />
          {newBranchForm.planId !== 'PLAN-TRIAL' && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              Sub-branch status starts as <strong>Pending Payment</strong>. Complete payment via PhonePe UPI QR or Razorpay in <strong>Subscriptions</strong> to activate.
            </p>
          )}
        </form>
      </Modal>

      {/* View Registration Request Modal */}
      <Modal
        open={Boolean(viewReq)}
        onClose={() => setViewReq(null)}
        title={`Registration Request — ${viewReq?.id}`}
        footer={
          viewReq && (
            <>
              <Button variant="secondary" onClick={() => setViewReq(null)}>Close</Button>
              {viewReq.status === 'Pending Approval' && (
                <>
                  <Button variant="dangerSoft" onClick={() => { rejectRegistration(viewReq.id); setViewReq(null); }}>
                    Cancel Request
                  </Button>
                  <Button variant="success" onClick={() => { approveRegistration(viewReq.id); setViewReq(null); }}>
                    Accept & Activate
                  </Button>
                </>
              )}
            </>
          )
        }
      >
        {viewReq && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs text-[#8492A6]">Applicant</dt><dd className="font-bold">{viewReq.name}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Status</dt><dd><Badge dot>{viewReq.status}</Badge></dd></div>
            <div><dt className="text-xs text-[#8492A6]">Role</dt><dd className="capitalize font-medium">{viewReq.role}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Doctor Type</dt><dd className="font-medium">{viewReq.doctorType || '—'}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Qualification</dt><dd className="font-medium">{viewReq.qualification || '—'}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Clinic / Branch</dt><dd className="font-medium">{viewReq.clinicId} · {viewReq.assignedBranch}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Contact</dt><dd className="font-medium">{viewReq.phone}</dd></div>
            <div><dt className="text-xs text-[#8492A6]">Email</dt><dd className="font-medium">{viewReq.email}</dd></div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
