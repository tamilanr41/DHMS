import { useState, useMemo } from 'react';
import {
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Edit3,
  RotateCcw,
  Eye,
  History,
  Lock,
  Trash2,
  CheckSquare,
  Square,
  MinusSquare,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  MODULES,
  ALL_ACTIONS,
  clonePermissions,
  countEnabledPermissions,
  countTotalPossiblePermissions,
  getEffectivePermissions,
  canGrantPermission,
} from '../../permissions/permissionsConfig';
import {
  PageHeader,
  Button,
  Badge,
  Tabs,
  Modal,
  ConfirmDialog,
  Avatar,
} from '../../components/ui';

export function RolesPermissionsPage() {
  const {
    staff = [],
    currentUser,
    rolePermissions = {},
    effectivePermissions = {},
    can,
    updateRolePermissions,
    updateUserCustomPermissions,
    resetUserPermissions,
    deleteStaffMember,
    auditLogs = [],
    pushToast,
  } = useApp();

  const [tab, setTab] = useState('roles');
  const [editingRole, setEditingRole] = useState(null); // 'doctor' | 'receptionist'
  const [editingUser, setEditingUser] = useState(null);
  const [draftMatrix, setDraftMatrix] = useState({});
  const [readOnlyMode, setReadOnlyMode] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);

  // Staff Access selection & delete states
  const [selectedStaffIds, setSelectedStaffIds] = useState([]);
  const [staffDeleteTarget, setStaffDeleteTarget] = useState(null); // single staff obj or 'BULK'
  const [deletedStaffIds, setDeletedStaffIds] = useState([]);

  const canManage = typeof can === 'function' ? can('roles', 'manage') : true;
  const totalPossible = countTotalPossiblePermissions();

  const visibleStaff = useMemo(
    () => staff.filter((s) => !deletedStaffIds.includes(s.id)),
    [staff, deletedStaffIds]
  );

  const selectableStaff = useMemo(
    () => visibleStaff.filter((s) => s.id !== currentUser?.id),
    [visibleStaff, currentUser?.id]
  );

  const allStaffSelected =
    selectableStaff.length > 0 &&
    selectableStaff.every((s) => selectedStaffIds.includes(s.id));

  const someStaffSelected = selectedStaffIds.length > 0 && !allStaffSelected;

  const toggleStaffSelection = (id) => {
    if (id === currentUser?.id) return;
    setSelectedStaffIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllStaff = () => {
    if (allStaffSelected) {
      setSelectedStaffIds([]);
    } else {
      setSelectedStaffIds(selectableStaff.map((s) => s.id));
    }
  };

  const openRoleEditor = (roleKey) => {
    setEditingUser(null);
    setEditingRole(roleKey);
    setDraftMatrix(clonePermissions(rolePermissions[roleKey]));
    setReadOnlyMode(!canManage);
  };

  const openUserEditor = (user, viewOnly = false) => {
    setEditingRole(null);
    setEditingUser(user);
    setDraftMatrix(clonePermissions(getEffectivePermissions(user, rolePermissions)));
    setReadOnlyMode(viewOnly || !canManage || user.id === currentUser?.id);
  };

  const togglePerm = (modKey, act) => {
    if (readOnlyMode) return;
    setDraftMatrix((prev) => {
      const currentVal = Boolean(prev?.[modKey]?.[act]);
      return {
        ...prev,
        [modKey]: {
          ...(prev[modKey] || {}),
          [act]: !currentVal,
        },
      };
    });
  };

  const toggleModuleRow = (mod, enable) => {
    if (readOnlyMode) return;
    setDraftMatrix((prev) => {
      const nextRow = { ...(prev[mod.key] || {}) };
      ALL_ACTIONS.forEach((a) => {
        nextRow[a.key] = enable;
      });
      return { ...prev, [mod.key]: nextRow };
    });
  };

  const toggleActionColumn = (actKey, enable) => {
    if (readOnlyMode) return;
    setDraftMatrix((prev) => {
      const next = { ...prev };
      MODULES.forEach((mod) => {
        const row = { ...(next[mod.key] || {}) };
        row[actKey] = enable;
        next[mod.key] = row;
      });
      return next;
    });
  };

  const setAll = (val) => {
    if (readOnlyMode) return;
    const next = {};
    MODULES.forEach((m) => {
      next[m.key] = {};
      ALL_ACTIONS.forEach((a) => {
        next[m.key][a.key] = val;
      });
    });
    setDraftMatrix(next);
  };

  const handleConfirmSave = () => {
    if (editingRole) {
      updateRolePermissions?.(editingRole, draftMatrix);
      setEditingRole(null);
    } else if (editingUser) {
      updateUserCustomPermissions?.(editingUser.id, draftMatrix);
      setEditingUser(null);
    }
    setConfirmSave(false);
    pushToast?.('Permissions updated successfully.', 'success');
  };

  const handleConfirmStaffDelete = () => {
    if (!staffDeleteTarget) return;

    if (staffDeleteTarget === 'BULK') {
      const targets = selectedStaffIds.filter((id) => id !== currentUser?.id);
      targets.forEach((id) => {
        if (typeof deleteStaffMember === 'function') {
          deleteStaffMember(id);
        }
      });
      setDeletedStaffIds((prev) => Array.from(new Set([...prev, ...targets])));
      setSelectedStaffIds([]);
      pushToast?.(`${targets.length} staff member(s) removed.`, 'success');
    } else {
      const target = staffDeleteTarget;
      if (typeof deleteStaffMember === 'function') {
        deleteStaffMember(target.id);
      }
      setDeletedStaffIds((prev) => [...prev, target.id]);
      setSelectedStaffIds((prev) => prev.filter((id) => id !== target.id));
      pushToast?.(`${target.name} removed from staff access.`, 'success');
    }

    setStaffDeleteTarget(null);
  };

  const doctorsCount = visibleStaff.filter((s) => s.role === 'doctor').length;
  const receptionistsCount = visibleStaff.filter((s) => s.role === 'receptionist').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roles & Permissions"
        subtitle="Configure default role access, customize individual staff permissions, and inspect the audit trail."
        actions={
          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              { key: 'roles', label: 'Role Defaults', icon: ShieldCheck },
              { key: 'staff', label: 'Staff Access', icon: UserCheck, count: visibleStaff.length },
              { key: 'audit', label: 'Audit Log', icon: History, count: auditLogs.length },
            ]}
          />
        }
      />

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#CAE6F6] bg-[#EAF6FC] px-4 py-3 text-xs text-[#145880]">
          <Lock className="h-4 w-4 shrink-0 text-[#142B4A]" />
          <span>
            You have <strong>View-only</strong> access to Roles & Permissions. Only authorized clinic
            administrators with Manage permission can alter access matrices.
          </span>
        </div>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[
            {
              key: 'doctor',
              title: 'Doctor',
              desc: 'Clinical workflow access including appointments, patient records, dental charting, prescriptions, and billing overview.',
              count: doctorsCount,
              icon: Stethoscope,
            },
            {
              key: 'receptionist',
              title: 'Receptionist',
              desc: 'Daily operational access including scheduling, patient registration, billing, payments, and optional roles/reports view.',
              count: receptionistsCount,
              icon: UserCheck,
            },
          ].map((role) => {
            const Icon = role.icon;
            const enabled = countEnabledPermissions(rolePermissions[role.key]);
            const pct = totalPossible ? Math.round((enabled / totalPossible) * 100) : 0;
            return (
              <div
                key={role.key}
                className="card-surface card-surface-hover p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#142B4A] text-[#65B9E8] shadow-sm">
                      <Icon className="h-6 w-6" />
                    </div>
                    <Badge variant="info">{role.count} assigned</Badge>
                  </div>
                  <h3 className="mt-4 text-xl font-bold text-[#0B1930]">{role.title}</h3>
                  <p className="mt-1.5 text-sm text-[#5B6B82] leading-relaxed">{role.desc}</p>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-[#8492A6]">Enabled default permissions</span>
                      <span className="font-bold text-[#142B4A]">
                        {enabled} / {totalPossible}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
                <Button
                  variant={canManage ? 'primary' : 'secondary'}
                  className="rounded-xl focus-visible:ring-2 focus-visible:ring-[#142B4A]/40"
                  onClick={() => openRoleEditor(role.key)}
                >
                  {canManage ? <Edit3 className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {canManage ? 'Edit Permissions' : 'View Permissions'}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'staff' && (
        <div className="space-y-3">
          {canManage && selectedStaffIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#142B4A]/20 bg-[#F4F8FC] px-4 py-3 shadow-sm">
              <div className="flex items-center gap-2.5 text-sm">
                <Badge variant="navy">{selectedStaffIds.length} selected</Badge>
                <span className="text-xs text-[#5B6B82]">
                  Select or unselect staff tickets to apply bulk actions.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="xs"
                  variant="secondary"
                  className="rounded-lg"
                  onClick={() => setSelectedStaffIds([])}
                >
                  Clear Selection
                </Button>
                <Button
                  size="xs"
                  variant="dangerSoft"
                  className="rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                  onClick={() => setStaffDeleteTarget('BULK')}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Selected ({selectedStaffIds.length})
                </Button>
              </div>
            </div>
          )}

          <div className="card-surface overflow-hidden rounded-2xl border border-[#E7ECF2]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[940px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase tracking-wider text-[#8492A6]">
                    <th className="w-11 px-4 py-3.5">
                      {canManage && (
                        <button
                          type="button"
                          onClick={toggleSelectAllStaff}
                          aria-label={allStaffSelected ? 'Unselect all staff' : 'Select all staff'}
                          className="inline-flex h-5 w-5 items-center justify-center rounded text-[#142B4A] hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/40 cursor-pointer"
                        >
                          {allStaffSelected ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : someStaffSelected ? (
                            <MinusSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4 text-slate-400" />
                          )}
                        </button>
                      )}
                    </th>
                    <th className="px-4 py-3.5">Staff Member</th>
                    <th className="px-4 py-3.5">Staff ID</th>
                    <th className="px-4 py-3.5">Assigned Role</th>
                    <th className="px-4 py-3.5">Clinic / Branch</th>
                    <th className="px-4 py-3.5">Permission Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {visibleStaff.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    const isCustom = Boolean(u.customPermissions);
                    const isSelected = selectedStaffIds.includes(u.id);

                    return (
                      <tr
                        key={u.id}
                        className={`transition-colors duration-150 ${
                          isSelected ? 'bg-sky-50/70 hover:bg-sky-50' : 'hover:bg-[#F7F9FC]'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          {canManage && !isSelf ? (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleStaffSelection(u.id)}
                              aria-label={`Select ${u.name}`}
                              className="h-4 w-4 rounded border-slate-300 accent-[#142B4A] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#142B4A]/40"
                            />
                          ) : (
                            <span className="inline-block h-4 w-4" />
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={u.name} color={u.avatarColor || '#142B4A'} size="sm" />
                            <div>
                              <p className="font-semibold text-[#0B1930]">
                                {u.name}{' '}
                                {isSelf && (
                                  <span className="text-[10px] text-[#8492A6]">(You)</span>
                                )}
                              </p>
                              <p className="text-xs text-[#8492A6]">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#142B4A]">
                          {u.staffId}
                        </td>
                        <td className="px-4 py-3.5 capitalize">{u.role}</td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="text-[#172B4D] font-medium">{u.assignedBranch}</p>
                          <p className="text-[#8492A6]">{u.clinicId}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={isCustom ? 'info' : 'neutral'}>
                            {isCustom ? 'Customized' : 'Role Default'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="xs"
                              variant="secondary"
                              className="rounded-lg hover:border-slate-300"
                              onClick={() => openUserEditor(u, true)}
                            >
                              <Eye className="h-3.5 w-3.5" /> View
                            </Button>
                            {canManage && !isSelf && (
                              <>
                                <Button
                                  size="xs"
                                  variant="soft"
                                  className="rounded-lg"
                                  onClick={() => openUserEditor(u, false)}
                                >
                                  <Edit3 className="h-3.5 w-3.5" /> Customize
                                </Button>
                                {isCustom && (
                                  <Button
                                    size="xs"
                                    variant="secondary"
                                    className="rounded-lg"
                                    onClick={() => resetUserPermissions?.(u.id)}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                                  </Button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setStaffDeleteTarget(u)}
                                  aria-label={`Delete ${u.name}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 hover:border-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="card-surface overflow-hidden rounded-2xl border border-[#E7ECF2]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-xs">
                {auditLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-5 py-3 font-mono text-[#5B6B82] whitespace-nowrap">
                      {l.timestamp}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0B1930]">{l.actor}</td>
                    <td className="px-4 py-3">
                      <Badge variant="info">{l.action}</Badge>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#172B4D]">{l.target}</td>
                    <td className="px-5 py-3 text-[#5B6B82]">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Permission Matrix Modal — Checkboxes for Every Cell, Green When Checked */}
      <Modal
        open={Boolean(editingRole || editingUser)}
        onClose={() => {
          setEditingRole(null);
          setEditingUser(null);
        }}
        title={
          editingRole
            ? `${editingRole.charAt(0).toUpperCase() + editingRole.slice(1)} Role Permissions`
            : editingUser
            ? `${editingUser.name} — Permissions`
            : ''
        }
        subtitle={
          readOnlyMode
            ? 'Read-only preview. Self-modification and privilege escalation are blocked.'
            : 'Select or unselect any ticket, row, column, or the full matrix below.'
        }
        size="xl"
        footer={
          <>
            <Button
              variant="secondary"
              className="rounded-xl"
              onClick={() => {
                setEditingRole(null);
                setEditingUser(null);
              }}
            >
              {readOnlyMode ? 'Close' : 'Cancel'}
            </Button>
            {!readOnlyMode && (
              <Button variant="primary" className="rounded-xl" onClick={() => setConfirmSave(true)}>
                Save Changes
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-4">
          {!readOnlyMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3.5 py-2.5">
              <div className="flex flex-wrap gap-2">
                <Button size="xs" variant="soft" className="rounded-lg" onClick={() => setAll(true)}>
                  Select All Allowed
                </Button>
                <Button
                  size="xs"
                  variant="secondary"
                  className="rounded-lg"
                  onClick={() => setAll(false)}
                >
                  Deselect All
                </Button>
              </div>
              <span className="text-[11px] font-medium text-[#5B6B82]">
                {countEnabledPermissions(draftMatrix)} / {totalPossible} enabled
              </span>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-[#E7ECF2]">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="bg-[#F7F9FC] border-b border-[#E7ECF2] text-[11px] font-semibold uppercase text-[#8492A6]">
                  <th className="px-4 py-3">Module</th>
                  {ALL_ACTIONS.map((a) => {
                    const allColChecked = MODULES.every((m) =>
                      Boolean(draftMatrix?.[m.key]?.[a.key])
                    );
                    return (
                      <th key={a.key} className="px-2.5 py-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span>{a.label}</span>
                          {!readOnlyMode && (
                            <button
                              type="button"
                              onClick={() => toggleActionColumn(a.key, !allColChecked)}
                              className="rounded px-1.5 py-0.5 text-[10px] font-medium lowercase text-[#142B4A] hover:bg-slate-200/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 cursor-pointer"
                            >
                              {allColChecked ? 'unselect' : 'select'}
                            </button>
                          )}
                        </div>
                      </th>
                    );
                  })}
                  {!readOnlyMode && <th className="px-3 py-3 text-center">Row</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {MODULES.map((mod) => {
                  const allRowChecked = ALL_ACTIONS.every((a) =>
                    Boolean(draftMatrix?.[mod.key]?.[a.key])
                  );
                  return (
                    <tr
                      key={mod.key}
                      className={`transition-colors ${
                        allRowChecked ? 'bg-emerald-50/35' : 'hover:bg-[#F7F9FC]/80'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0B1930]">{mod.label}</p>
                        <p className="text-[11px] text-[#8492A6]">{mod.description}</p>
                      </td>
                      {ALL_ACTIONS.map((act) => {
                        const checked = Boolean(draftMatrix?.[mod.key]?.[act.key]);
                        const allowedByPolicy = canGrantPermission(
                          effectivePermissions,
                          mod.key,
                          act.key
                        );

                        return (
                          <td key={act.key} className="px-2.5 py-3 text-center">
                            <label
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-all ${
                                checked
                                  ? 'border-emerald-600 bg-emerald-50 shadow-xs'
                                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                              } ${
                                readOnlyMode
                                  ? 'opacity-70 cursor-not-allowed'
                                  : 'cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={readOnlyMode}
                                aria-label={`${mod.label} ${act.label}`}
                                onChange={() => togglePerm(mod.key, act.key)}
                                className={`h-4 w-4 rounded cursor-pointer disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                                  checked
                                    ? 'accent-emerald-600'
                                    : 'accent-slate-500'
                                } ${!allowedByPolicy && !checked ? 'opacity-65' : ''}`}
                              />
                            </label>
                          </td>
                        );
                      })}
                      {!readOnlyMode && (
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => toggleModuleRow(mod, !allRowChecked)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#0B1930] hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 cursor-pointer"
                          >
                            {allRowChecked ? 'Clear' : 'All'}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmSave}
        onClose={() => setConfirmSave(false)}
        onConfirm={handleConfirmSave}
        title="Confirm Permission Changes"
        description={
          editingRole
            ? `Apply these changes to the default ${editingRole} role? Staff without custom overrides will inherit them immediately.`
            : `Save individual permission overrides for ${editingUser?.name}? This change will be recorded in the audit log.`
        }
        confirmLabel="Yes, Save Permissions"
        variant="primary"
      />

      <ConfirmDialog
        open={Boolean(staffDeleteTarget)}
        onClose={() => setStaffDeleteTarget(null)}
        onConfirm={handleConfirmStaffDelete}
        title={
          staffDeleteTarget === 'BULK'
            ? `Delete ${selectedStaffIds.length} Selected Staff`
            : 'Delete Staff Access'
        }
        description={
          staffDeleteTarget === 'BULK'
            ? 'Are you sure you want to remove access for all selected staff members? This cannot be undone.'
            : `Are you sure you want to delete ${staffDeleteTarget?.name} (${staffDeleteTarget?.staffId}) from Staff Access?`
        }
        confirmLabel="Yes, Delete"
        variant="danger"
      />
    </div>
  );
}
