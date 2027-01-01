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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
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
    registrationRequests,
    currentClinic,
    approveRegistration,
    rejectRegistration,
    toggleStaffStatus,
    updateStaffMember,
    can,
    currentUser,
  } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('staff');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [viewUser, setViewUser] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [viewReq, setViewReq] = useState(null);

  const pendingCount = registrationRequests.filter((r) => r.status === 'Pending Approval').length;
  const canApprove = can('doctors', 'edit') || currentUser?.isClinicAdmin;

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      if (roleFilter && s.role !== roleFilter) return false;
      if (q && !`${s.name} ${s.staffId} ${s.email} ${s.phone} ${s.assignedBranch}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [staff, search, roleFilter]);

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
        title="Doctors & Staff Management"
        subtitle="Manage active doctors, receptionists, and pending registration approvals."
        actions={
          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              { key: 'staff', label: 'Staff Directory', count: staff.length },
              ...(canApprove ? [{ key: 'approvals', label: 'Registration Approvals', count: pendingCount }] : []),
            ]}
          />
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
          <div className="flex items-center justify-between border-b border-[#E7ECF2] px-5 py-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#F2B84B]" />
              <h3 className="text-[15px] font-semibold text-[#0B1930]">Staff Registration Approval Queue</h3>
            </div>
            <Badge variant="warning" dot>{pendingCount} awaiting review</Badge>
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
                {registrationRequests.map((r) => (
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
