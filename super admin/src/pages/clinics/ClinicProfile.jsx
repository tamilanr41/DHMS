import { useState, useContext, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Users,
  CreditCard,
  Receipt,
  FileText,
  History,
  LayoutGrid,
  ShieldCheck,
  CalendarPlus,
  KeyRound,
  UserPlus,
  Edit3,
  CheckCircle2,
  RefreshCw,
  Eye,
  Download,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Tabs } from '../../components/common/Tabs';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { AppDataContext } from '../../context/AppDataContext';
import { NotificationContext } from '../../context/NotificationContext';
import { useAuth } from '../../hooks/useAuth';
import { adminApiRequest } from '../../services/api';
import { formatDate, getRemainingDays } from '../../utils/dateUtils';
import { formatCurrency } from '../../utils/formatCurrency';

export function ClinicProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { addToast } = useContext(NotificationContext) || {};
  const {
    clinics = [],
    subscriptions = [],
    transactions = [],
    extendSubscription,
  } = useContext(AppDataContext);

  const clinic = clinics.find((c) => c.id === id) || clinics[0];
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'overview');

  // Live Clinic Users & Support Troubleshooting State
  const [clinicUsers, setClinicUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', role: 'doctor', isClinicAdmin: false, status: 'Active', phone: '' });
  const [resetUser, setResetUser] = useState(null);
  const [tempPassword, setTempPassword] = useState('');
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState({ name: '', email: '', role: 'doctor', isClinicAdmin: false, phone: '', password: '' });
  const [saving, setSaving] = useState(false);

  // Lazy-loaded full base64 clinic documents viewer state
  const [clinicDocs, setClinicDocs] = useState([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);

  const notify = (msg, type = 'success') => {
    if (addToast) addToast(msg, type);
  };

  const loadClinicUsers = useCallback(async () => {
    if (!clinic?.id) return;
    setUsersLoading(true);
    try {
      const res = await adminApiRequest(`/admin/clinics/${clinic.id}/users`);
      if (res?.ok && Array.isArray(res.data)) {
        setClinicUsers(res.data);
      }
    } catch {
      // keep existing state
    } finally {
      setUsersLoading(false);
    }
  }, [clinic?.id]);

  useEffect(() => {
    const nextTab = searchParams.get('tab');
    if (nextTab) setActiveTab(nextTab);
  }, [searchParams]);

  useEffect(() => {
    if (clinic?.id) loadClinicUsers();
  }, [clinic?.id, loadClinicUsers]);

  const loadClinicDocs = useCallback(async () => {
    if (!clinic?.id) return;
    setDocsLoading(true);
    try {
      const res = await adminApiRequest(`/admin/clinics/${clinic.id}/documents`);
      if (res?.ok && Array.isArray(res.data)) {
        setClinicDocs(res.data);
      }
    } catch {
      // fallback to summary docs
    } finally {
      setDocsLoading(false);
    }
  }, [clinic?.id]);

  useEffect(() => {
    if (activeTab === 'documents' && clinic?.id) {
      loadClinicDocs();
    }
  }, [activeTab, clinic?.id, loadClinicDocs]);

  const downloadDoc = (doc) => {
    if (!doc?.dataUrl) {
      notify('No file binary attached to this record.', 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = doc.dataUrl;
    a.download = doc.fileName || `${doc.name || 'document'}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (!clinic) {
    return (
      <DashboardLayout title="Clinic Profile" breadcrumbs={[{ label: 'All Clinics', to: '/clinics' }]}>
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-10 text-center">
          <p className="text-lg font-semibold text-[#0B1930]">Clinic not found.</p>
        </div>
      </DashboardLayout>
    );
  }

  const sub = subscriptions.find((s) => s.clinicId === clinic.id);
  const clinicTxns = transactions.filter((t) => t.clinicId === clinic.id);
  const totalPaid = clinicTxns
    .filter((t) => t.status === 'Successful')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const remDays = getRemainingDays(clinic.subscriptionExpiryDate);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'hierarchy', label: 'Branches & Hierarchy', icon: Building2 },
    { id: 'details', label: 'Clinic Details', icon: Building2 },
    { id: 'doctors', label: 'Users, Roles & Support', icon: Users, count: clinicUsers.length || clinic.membersCount || 0 },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
    { id: 'payments', label: 'Payment History', icon: Receipt, count: clinicTxns.length },
    { id: 'documents', label: 'Documents', icon: FileText, count: clinic.documents?.length || 0 },
    { id: 'activity', label: 'Activity History', icon: History },
  ];

  const openEditUser = (u) => {
    setEditUser(u);
    setEditForm({
      name: u.name || '',
      role: String(u.role || 'doctor').toLowerCase() === 'receptionist' ? 'receptionist' : 'doctor',
      isClinicAdmin: Boolean(u.isClinicAdmin),
      status: u.status || 'Active',
      phone: u.phone || '',
    });
  };

  const handleSaveUserEdit = async (e) => {
    e.preventDefault();
    if (!editUser) return;
    setSaving(true);
    try {
      await adminApiRequest(`/admin/clinics/${clinic.id}/users/${editUser.id}`, {
        method: 'PATCH',
        body: editForm,
      });
      notify(`Updated ${editUser.email} successfully.`, 'success');
      setEditUser(null);
      loadClinicUsers();
    } catch (err) {
      notify(err.message || 'Could not update user.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickActivate = async (u) => {
    try {
      await adminApiRequest(`/admin/clinics/${clinic.id}/users/${u.id}`, {
        method: 'PATCH',
        body: { status: 'Active' },
      });
      notify(`${u.email} activated.`, 'success');
      loadClinicUsers();
    } catch (err) {
      notify(err.message || 'Could not activate user.', 'error');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetUser) return;
    if (tempPassword.length < 8) {
      notify('Temporary password must be at least 8 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      await adminApiRequest(`/admin/clinics/${clinic.id}/users/${resetUser.id}/reset-password`, {
        method: 'POST',
        body: { password: tempPassword },
      });
      notify(`Password reset for ${resetUser.email}. Share temporary password securely.`, 'success');
      setResetUser(null);
      setTempPassword('');
    } catch (err) {
      notify(err.message || 'Password reset failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (newUserForm.password.length < 8) {
      notify('Password must be at least 8 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      await adminApiRequest(`/admin/clinics/${clinic.id}/users`, {
        method: 'POST',
        body: newUserForm,
      });
      notify(`Created account ${newUserForm.email} for ${clinic.name}.`, 'success');
      setAddUserOpen(false);
      setNewUserForm({ name: '', email: '', role: 'doctor', isClinicAdmin: false, phone: '', password: '' });
      loadClinicUsers();
    } catch (err) {
      notify(err.message || 'Could not create user.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title={clinic.name}
      breadcrumbs={[
        { label: 'Clinic Management', to: '/clinics' },
        { label: 'All Clinics', to: '/clinics' },
        { label: clinic.id },
      ]}
    >
      <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 mb-5 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate('/clinics')} aria-label="Back to clinics">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#142B4A] bg-[#EAF6FC] px-2.5 py-0.5 rounded-full">
                  {clinic.id}
                </span>
                <StatusBadge status={clinic.status} />
                <span className="px-2.5 py-0.5 rounded-full bg-[#F7F9FC] border border-[#E7ECF2] text-xs font-medium text-[#172B4D]">
                  {clinic.subscriptionPlanName} Plan
                </span>
              </div>
              <h2 className="text-xl font-bold text-[#0B1930] mt-1.5">{clinic.name}</h2>
              <p className="text-xs text-[#8492A6] mt-0.5">
                {clinic.ownerName} • {clinic.location} • Registered {formatDate(clinic.registrationDate)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Users}
              onClick={() => setActiveTab('doctors')}
            >
              Manage Users &amp; Roles
            </Button>
            {sub && (
              <Button
                variant="secondary"
                size="sm"
                icon={CalendarPlus}
                onClick={() => extendSubscription(sub.id, 30, user?.name)}
              >
                Extend +30 Days
              </Button>
            )}
          </div>
        </div>

        <div className="mt-4 px-3.5 py-2.5 rounded-[10px] bg-[#EAF6FC]/65 border border-[#65B9E8]/30 flex items-center gap-2.5 text-xs text-[#142B4A]">
          <ShieldCheck className="h-4 w-4 text-[#65B9E8] shrink-0" />
          <span>
            <strong>Support Safeguard:</strong> Super Admin can inspect clinic users, fix wrong roles, toggle full Doctor Admin access, activate/suspend logins, and reset forgotten passwords. All actions are recorded in <strong>Audit Logs</strong> while confidential patient clinical records stay isolated.
          </span>
        </div>
      </div>

      <div className="bg-white rounded-[16px] border border-[#E7ECF2] overflow-hidden shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
        <div className="px-4">
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
        </div>

        <div className="p-5 sm:p-6">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-[14px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <p className="text-xs text-[#8492A6]">Doctors</p>
                <p className="text-2xl font-bold text-[#0B1930] mt-1">{clinic.doctorsCount}</p>
              </div>
              <div className="p-4 rounded-[14px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <p className="text-xs text-[#8492A6]">Total Staff &amp; Members</p>
                <p className="text-2xl font-bold text-[#0B1930] mt-1">{clinicUsers.length || clinic.membersCount}</p>
              </div>
              <div className="p-4 rounded-[14px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <p className="text-xs text-[#8492A6]">Lifetime Paid Revenue</p>
                <p className="text-2xl font-bold text-[#0B1930] mt-1">{formatCurrency(totalPaid)}</p>
              </div>
              <div className="p-4 rounded-[14px] bg-[#F7F9FC] border border-[#E7ECF2]">
                <p className="text-xs text-[#8492A6]">Subscription Days Left</p>
                <p className={`text-2xl font-bold mt-1 ${remDays < 0 ? 'text-[#E56B70]' : remDays <= 7 ? 'text-[#B47E14]' : 'text-[#24A47F]'}`}>
                  {remDays < 0 ? `Expired (${Math.abs(remDays)}d)` : `${remDays} Days`}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'hierarchy' && (() => {
            const branchList = Array.isArray(clinic.branchList) && clinic.branchList.length > 0
              ? clinic.branchList
              : Array.isArray(clinic.branchesList) && clinic.branchesList.length > 0
              ? clinic.branchesList
              : [{ id: 'BR-01', name: 'Main Branch', location: clinic.city || clinic.location || 'Primary', phone: clinic.contact || '' }];
            const isPaidClinic = sub?.status === 'Active' || clinic.status === 'Active';
            const paidBadgeText = isPaidClinic ? 'Paid · Active' : sub?.status || clinic.status || 'Free Trial';
            return (
              <div className="space-y-4">
                <div className="rounded-[16px] border-2 border-[#063B7E]/25 bg-[#F4F9FF] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#063B7E] text-white">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#0284C7]">Parent Clinic</p>
                        <h3 className="text-base font-extrabold text-[#0B1930]">{clinic.name}</h3>
                        <p className="font-mono text-xs text-[#5B6B82]">{clinic.id} · {clinic.ownerName}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${isPaidClinic ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                        {paidBadgeText}
                      </span>
                      <span className="rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-semibold text-[#0B1930]">
                        {branchList.length} Branch{branchList.length === 1 ? '' : 'es'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="ml-5 space-y-3 border-l-2 border-dashed border-[#BFDDF0] pl-5">
                  {branchList.map((br, idx) => {
                    const brName = typeof br === 'string' ? br : br.name || `Branch ${idx + 1}`;
                    const brId = typeof br === 'string' ? `BR-0${idx + 1}` : br.id || `BR-0${idx + 1}`;
                    const brStaff = clinicUsers.filter((u) => (u.assignedBranch || 'Main Branch') === brName).length;
                    return (
                      <div key={brId} className="relative rounded-[14px] border border-[#E7ECF2] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="hidden sm:block absolute -left-[22px] top-1/2 h-[2px] w-5 bg-[#BFDDF0]" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold rounded bg-[#F1F5F9] px-2 py-0.5 text-[#142B4A]">{brId}</span>
                            <p className="font-bold text-sm text-[#0B1930]">{brName}</p>
                            {idx === 0 && (
                              <span className="text-[10px] font-bold uppercase text-[#0284C7] bg-sky-50 px-2 py-0.5 rounded-full">Primary</span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#64748B]">
                            {(typeof br === 'object' && br.location) || clinic.city || '—'} · {(typeof br === 'object' && br.phone) || clinic.contact || '—'} · <strong>{brStaff}</strong> staff assigned
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            br?.planStatus === 'Pending Payment'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : br?.planStatus === 'Pending Approval'
                              ? 'bg-amber-50 text-amber-800 border border-amber-300'
                              : isPaidClinic
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {br?.planStatus || (isPaidClinic ? 'Covered by Plan' : 'Trial / Pending Sub')}
                            {br?.planName ? ` · ${br.planName}` : ''}
                          </span>
                          {br?.planStatus === 'Pending Approval' && (
                            <Button
                              size="sm"
                              variant="primary"
                              icon={CheckCircle2}
                              onClick={async () => {
                                try {
                                  await adminApiRequest(`/admin/clinics/${clinic.id}/branches/${brId}/approve`, { method: 'POST' });
                                  notify(`Branch ${brName} (${brId}) approved!`, 'success');
                                  window.location.reload();
                                } catch (err) {
                                  notify(err.message || 'Could not approve branch.', 'error');
                                }
                              }}
                            >
                              Approve Branch
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {activeTab === 'details' && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
              <div><dt className="text-xs text-[#8492A6]">Clinic Name</dt><dd className="font-medium text-[#0B1930] mt-1">{clinic.name}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Clinic ID</dt><dd className="font-mono font-medium text-[#172B4D] mt-1">{clinic.id}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Registration Number</dt><dd className="font-mono font-medium text-[#172B4D] mt-1">{clinic.regNumber}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Clinic Type</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.type}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Branches</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.branches}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Owner / Lead Doctor</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.ownerName}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Contact Number</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.contact}</dd></div>
              <div><dt className="text-xs text-[#8492A6]">Email</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.email}</dd></div>
              <div className="sm:col-span-2 lg:col-span-3"><dt className="text-xs text-[#8492A6]">Address</dt><dd className="font-medium text-[#172B4D] mt-1">{clinic.address}</dd></div>
            </dl>
          )}

          {activeTab === 'doctors' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1930]">Clinic Login Accounts &amp; Role Troubleshooting</h3>
                  <p className="text-xs text-[#8492A6]">
                    Fix wrong roles, grant Doctor Admin access, unlock suspended accounts, or reset forgotten passwords.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadClinicUsers} disabled={usersLoading}>
                    Refresh
                  </Button>
                  <Button variant="primary" size="sm" icon={UserPlus} onClick={() => setAddUserOpen(true)}>
                    Add Clinic User
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-[12px] border border-[#E7ECF2]">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F7F9FC] border-b border-[#E7ECF2] text-[11px] font-semibold uppercase text-[#8492A6]">
                      <th className="px-4 py-3">Staff ID</th>
                      <th className="px-4 py-3">Name &amp; Login Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Support Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7ECF2]">
                    {usersLoading && clinicUsers.length === 0 ? (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-[#8492A6]">Loading clinic accounts…</td></tr>
                    ) : clinicUsers.length === 0 ? (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-[#8492A6]">No login accounts found yet. Click <strong>Add Clinic User</strong> to create one.</td></tr>
                    ) : (
                      clinicUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-[#F7F9FC]">
                          <td className="px-4 py-3 font-mono text-xs text-[#142B4A]">{u.staffId || u.id}</td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#0B1930]">{u.name}</p>
                            <p className="text-xs text-[#8492A6]">{u.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="capitalize rounded-full bg-[#EAF6FC] px-2.5 py-0.5 text-xs font-semibold text-[#142B4A]">
                                {u.role}
                              </span>
                              {u.isClinicAdmin && (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                                  Admin
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#5B6B82]">{u.assignedBranch || 'Main Branch'}</td>
                          <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              {u.status !== 'Active' && (
                                <Button size="sm" variant="secondary" icon={CheckCircle2} onClick={() => handleQuickActivate(u)}>
                                  Activate
                                </Button>
                              )}
                              <Button size="sm" variant="outline" icon={Edit3} onClick={() => openEditUser(u)}>
                                Fix Role
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                icon={KeyRound}
                                onClick={() => {
                                  setResetUser(u);
                                  setTempPassword('');
                                }}
                              >
                                Reset Pwd
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'subscription' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-5 rounded-[14px] bg-[#0B1930] text-white">
                <p className="text-xs text-[#65B9E8] font-semibold uppercase tracking-wider">Current Plan</p>
                <p className="text-2xl font-bold mt-1">{clinic.subscriptionPlanName}</p>
                <p className="text-sm text-[#8492A6] mt-1">
                  {sub ? formatCurrency(sub.billingAmount) : '—'} • Status: {sub?.status || clinic.status}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs pt-4 border-t border-white/10">
                  <div>
                    <p className="text-[#8492A6]">Start Date</p>
                    <p className="font-semibold mt-0.5">{formatDate(clinic.subscriptionStartDate)}</p>
                  </div>
                  <div>
                    <p className="text-[#8492A6]">Expiry Date</p>
                    <p className="font-semibold mt-0.5">{formatDate(clinic.subscriptionExpiryDate)}</p>
                  </div>
                </div>
              </div>
              <div className="p-5 rounded-[14px] border border-[#E7ECF2] flex flex-col justify-between">
                <div>
                  <h4 className="font-semibold text-[#0B1930]">Manage Subscription</h4>
                  <p className="text-xs text-[#8492A6] mt-1">
                    Navigate to Subscription Management to upgrade, renew, cancel, or send a renewal reminder to this clinic.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Button variant="primary" size="sm" onClick={() => navigate('/subscriptions/active')}>
                    Active Subscriptions
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => navigate('/subscriptions/plans')}>
                    View Plans
                  </Button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            clinicTxns.length === 0 ? (
              <p className="text-sm text-[#8492A6] py-6 text-center">No transactions recorded for this clinic yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F7F9FC] border-b border-[#E7ECF2] text-[11px] font-semibold uppercase text-[#8492A6]">
                      <th className="px-4 py-3">Invoice / TXN</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Date &amp; Time</th>
                      <th className="px-4 py-3">Method &amp; Ref</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Invoice Email</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7ECF2]">
                    {clinicTxns.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => navigate(`/revenue/transactions/${t.id}`)}
                        className="hover:bg-[#F7F9FC] cursor-pointer"
                      >
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs font-bold text-[#142B4A]">{t.invoiceNo || t.id}</p>
                          <p className="font-mono text-[10px] text-[#8492A6]">{t.id}</p>
                        </td>
                        <td className="px-4 py-3 font-medium text-[#0B1930]">{t.planName}</td>
                        <td className="px-4 py-3 text-xs text-[#5B6B82]">
                          <p>{formatDate(t.paymentDate)}</p>
                          {t.paidAt && (
                            <p className="text-[10px] text-[#8492A6]">
                              {new Date(t.paidAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-semibold text-[#172B4D]">{t.paymentMethod}</p>
                          {(t.upiRef || t.razorpayPaymentId) && (
                            <p className="font-mono text-[10px] text-[#8492A6]">{t.upiRef || t.razorpayPaymentId}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-[#0B1930]">{formatCurrency(t.amount)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${t.invoiceSent ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {t.invoiceSent ? 'Sent ✓' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {activeTab === 'documents' && (() => {
            const displayDocs = clinicDocs.length > 0 ? clinicDocs : clinic.documents || [];
            if (docsLoading && displayDocs.length === 0) {
              return <p className="text-sm text-[#8492A6] py-6 text-center">Loading documents…</p>;
            }
            if (displayDocs.length === 0) {
              return <p className="text-sm text-[#8492A6] py-6 text-center">No documents uploaded for this clinic.</p>;
            }
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayDocs.map((d) => (
                  <div key={d.id || d.name} className="p-4 rounded-[14px] border border-[#E7ECF2] bg-[#FAFBFD] flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0B1930]">{d.name}</p>
                        <p className="text-xs text-[#8492A6] font-mono mt-0.5 truncate">{d.fileName}</p>
                      </div>
                      <StatusBadge status={d.status} />
                    </div>
                    {d.dataUrl && String(d.dataUrl).startsWith('data:image/') && (
                      <img
                        src={d.dataUrl}
                        alt={d.name}
                        onClick={() => setPreviewDoc(d)}
                        className="h-32 w-full rounded-xl object-cover border border-[#E7ECF2] cursor-pointer hover:opacity-90"
                      />
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        icon={Eye}
                        disabled={!d.dataUrl}
                        onClick={() => setPreviewDoc(d)}
                      >
                        {d.dataUrl ? 'View' : 'No Preview'}
                      </Button>
                      {d.dataUrl && (
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={Download}
                          onClick={() => downloadDoc(d)}
                        >
                          Download
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}

          {activeTab === 'activity' && (
            <div className="space-y-3">
              {(clinic.activityHistory || []).map((h, idx) => (
                <div key={idx} className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-[#65B9E8] shrink-0" />
                  <div>
                    <p className="text-[#172B4D] font-medium">{h.action}</p>
                    <p className="text-xs text-[#8492A6]">{h.date} • By {h.actor}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Role / Status / Fix User Modal */}
      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title={`Fix Account — ${editUser?.email || ''}`}
      >
        <form onSubmit={handleSaveUserEdit} className="space-y-4">
          <Input
            label="Full Name"
            value={editForm.name}
            onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Role"
              value={editForm.role}
              onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
              options={[
                { value: 'doctor', label: 'Doctor' },
                { value: 'receptionist', label: 'Receptionist' },
              ]}
            />
            <Select
              label="Account Status"
              value={editForm.status}
              onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'Pending Approval', label: 'Pending Approval' },
                { value: 'Inactive', label: 'Inactive' },
                { value: 'Suspended', label: 'Suspended' },
              ]}
            />
          </div>
          <label className="flex items-center gap-2.5 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3 text-xs font-semibold text-[#0B1930] cursor-pointer">
            <input
              type="checkbox"
              checked={editForm.isClinicAdmin}
              onChange={(e) => setEditForm((p) => ({ ...p, isClinicAdmin: e.target.checked }))}
              className="h-4 w-4 accent-[#0B1930]"
            />
            Grant Full Clinic Admin Access (all modules &amp; settings)
          </label>
          <Input
            label="Phone"
            value={editForm.phone}
            onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditUser(null)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
          </div>
        </form>
      </Modal>

      {/* Reset Temporary Password Modal */}
      <Modal
        open={Boolean(resetUser)}
        onClose={() => setResetUser(null)}
        title={`Reset Password — ${resetUser?.name || ''}`}
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-xs text-[#5B6B82]">
            Set a temporary password for <strong>{resetUser?.email}</strong>. Share it securely with the clinic doctor/staff.
          </p>
          <Input
            label="New Temporary Password (min 8 chars)"
            type="text"
            value={tempPassword}
            onChange={(e) => setTempPassword(e.target.value)}
            placeholder="e.g., TempPass@2027"
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setResetUser(null)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Resetting…' : 'Set Password'}</Button>
          </div>
        </form>
      </Modal>

      {/* Add Clinic User Modal */}
      <Modal
        open={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        title={`Add Login User — ${clinic.name}`}
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Input
            label="Full Name *"
            value={newUserForm.name}
            onChange={(e) => setNewUserForm((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <Input
            label="Email *"
            type="email"
            value={newUserForm.email}
            onChange={(e) => setNewUserForm((p) => ({ ...p, email: e.target.value }))}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Role"
              value={newUserForm.role}
              onChange={(e) => setNewUserForm((p) => ({ ...p, role: e.target.value }))}
              options={[
                { value: 'doctor', label: 'Doctor' },
                { value: 'receptionist', label: 'Receptionist' },
              ]}
            />
            <Input
              label="Phone"
              value={newUserForm.phone}
              onChange={(e) => setNewUserForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <Input
            label="Initial Password (min 8 chars) *"
            type="text"
            value={newUserForm.password}
            onChange={(e) => setNewUserForm((p) => ({ ...p, password: e.target.value }))}
            placeholder="e.g., Welcome@2027"
            required
          />
          {newUserForm.role === 'doctor' && (
            <label className="flex items-center gap-2.5 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3 text-xs font-semibold text-[#0B1930] cursor-pointer">
              <input
                type="checkbox"
                checked={newUserForm.isClinicAdmin}
                onChange={(e) => setNewUserForm((p) => ({ ...p, isClinicAdmin: e.target.checked }))}
                className="h-4 w-4 accent-[#0B1930]"
              />
              Grant Full Clinic Admin Access
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddUserOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Creating…' : 'Create Account'}</Button>
          </div>
        </form>
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.name || 'Document Preview'}
        subtitle={previewDoc?.fileName}
        size="lg"
        footer={
          previewDoc?.dataUrl ? (
            <Button variant="primary" icon={Download} onClick={() => downloadDoc(previewDoc)}>
              Download Document
            </Button>
          ) : null
        }
      >
        {previewDoc?.dataUrl ? (
          String(previewDoc.dataUrl).startsWith('data:image/') ? (
            <img
              src={previewDoc.dataUrl}
              alt={previewDoc.name}
              className="mx-auto max-h-[65vh] w-auto rounded-xl border border-[#E7ECF2] object-contain"
            />
          ) : (
            <iframe
              src={previewDoc.dataUrl}
              title={previewDoc.name}
              className="h-[65vh] w-full rounded-xl border border-[#E7ECF2]"
            />
          )
        ) : (
          <p className="py-10 text-center text-sm text-[#8492A6]">
            No file preview available for this document.
          </p>
        )}
      </Modal>
    </DashboardLayout>
  );
}
