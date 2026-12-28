import { useState, useContext, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ShieldCheck, Lock } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ToggleSwitch } from '../../components/common/ToggleSwitch';
import { Button } from '../../components/common/Button';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { PERMISSION_GROUPS, ALL_PERMISSION_KEYS } from '../../data/mockMembers';

export function RolesPermissions() {
  const [searchParams] = useSearchParams();
  const { user, isSuperAdmin } = useAuth();
  const { members = [], updateMemberPermissions } = useContext(AppDataContext);

  const admins = members.filter((m) => m.role === 'Admin');
  const initialId = searchParams.get('member') || admins[0]?.id || '';

  const [selectedId, setSelectedId] = useState(initialId);
  const [draft, setDraft] = useState({});
  const [expanded, setExpanded] = useState(
    PERMISSION_GROUPS.reduce((acc, g) => ({ ...acc, [g.key]: true }), {})
  );
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selectedMember = members.find((m) => m.id === selectedId);

  useEffect(() => {
    if (selectedMember) {
      setDraft({ ...(selectedMember.permissions || {}) });
    }
  }, [selectedId, selectedMember]);

  const selectAll = () => {
    const next = {};
    ALL_PERMISSION_KEYS.forEach((k) => {
      next[k] = true;
    });
    setDraft(next);
  };

  const deselectAll = () => {
    const next = {};
    ALL_PERMISSION_KEYS.forEach((k) => {
      next[k] = false;
    });
    setDraft(next);
  };

  const toggleGroupAll = (group) => {
    const allEnabled = group.permissions.every((p) => draft[p.key]);
    setDraft((prev) => {
      const next = { ...prev };
      group.permissions.forEach((p) => {
        next[p.key] = !allEnabled;
      });
      return next;
    });
  };

  const canEdit = isSuperAdmin && selectedMember?.role === 'Admin';

  return (
    <DashboardLayout
      title="Roles & Permissions"
      breadcrumbs={[
        { label: 'Member Management', to: '/members' },
        { label: 'Roles & Permissions' },
      ]}
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Role / Member Selector */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5">
            <h3 className="text-[15px] font-semibold text-[#0B1930] mb-1">Default Roles</h3>
            <p className="text-xs text-[#8492A6] mb-3">
              Super Admin always holds full platform access. Admin permissions are strictly delegated.
            </p>
            <div className="space-y-2">
              <div className="p-3 rounded-[12px] bg-[#0B1930] text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4.5 w-4.5 text-[#65B9E8]" />
                  <div>
                    <p className="text-sm font-semibold">Super Admin</p>
                    <p className="text-[11px] text-[#8492A6]">Full platform-level control</p>
                  </div>
                </div>
                <Lock className="h-4 w-4 text-[#65B9E8]" />
              </div>
              <div className="p-3 rounded-[12px] bg-[#EAF6FC] border border-[#65B9E8]/30">
                <p className="text-sm font-semibold text-[#0B1930]">Admin (Customizable)</p>
                <p className="text-[11px] text-[#142B4A]">Select an Admin below to edit permissions.</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5">
            <h3 className="text-[15px] font-semibold text-[#0B1930] mb-3">Select Admin Account</h3>
            <div className="space-y-2">
              {admins.map((admin) => {
                const isSelected = admin.id === selectedId;
                return (
                  <button
                    key={admin.id}
                    type="button"
                    onClick={() => setSelectedId(admin.id)}
                    className={`w-full text-left p-3 rounded-[12px] border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#EAF6FC] border-[#65B9E8]'
                        : 'bg-white border-[#E7ECF2] hover:bg-[#F7F9FC]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-[#0B1930]">{admin.name}</p>
                      <StatusBadge status={admin.status} className="text-[10px] px-2 py-0.5" />
                    </div>
                    <p className="text-xs text-[#8492A6] mt-0.5">{admin.department}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Expandable Permission Matrix */}
        <div className="xl:col-span-8 bg-white rounded-[16px] border border-[#E7ECF2] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7ECF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0B1930]">
                Permission Matrix — {selectedMember?.name || 'Select Admin'}
              </h3>
              <p className="text-xs text-[#8492A6]">
                Changes immediately update sidebar navigation and available actions for this Admin.
              </p>
            </div>
            {canEdit && (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={selectAll}>
                  Select All
                </Button>
                <Button variant="outline" size="sm" onClick={deselectAll}>
                  Deselect All
                </Button>
              </div>
            )}
          </div>

          {!isSuperAdmin && (
            <div className="mx-6 mt-4 p-3 rounded-[10px] bg-[#FEF7E6] border border-[#F2B84B]/40 text-xs text-[#B47E14] flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0" />
              <span>Security policy: Admins cannot modify role permissions or grant themselves Super Admin privileges.</span>
            </div>
          )}

          <div className="p-6 space-y-3">
            {PERMISSION_GROUPS.map((group) => {
              const isOpen = Boolean(expanded[group.key]);
              const enabledInGroup = group.permissions.filter((p) => draft[p.key]).length;
              return (
                <div key={group.key} className="border border-[#E7ECF2] rounded-[14px] overflow-hidden">
                  <div className="px-4 py-3 bg-[#F7F9FC] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpanded((e) => ({ ...e, [group.key]: !e[group.key] }))}
                      className="flex items-center gap-2.5 text-sm font-semibold text-[#0B1930] cursor-pointer flex-1 text-left"
                    >
                      <ChevronDown
                        className={`h-4 w-4 text-[#8492A6] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                      <span>{group.group}</span>
                      <span className="text-xs font-medium text-[#65B9E8] bg-[#EAF6FC] px-2 py-0.5 rounded-full">
                        {enabledInGroup}/{group.permissions.length}
                      </span>
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => toggleGroupAll(group)}
                        className="text-xs font-medium text-[#142B4A] hover:text-[#65B9E8] cursor-pointer"
                      >
                        {enabledInGroup === group.permissions.length ? 'Clear Group' : 'Enable Group'}
                      </button>
                    )}
                  </div>

                  {isOpen && (
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white">
                      {group.permissions.map((perm) => (
                        <div
                          key={perm.key}
                          className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[10px] border border-[#E7ECF2]"
                        >
                          <span className="text-[13px] font-medium text-[#172B4D]">{perm.label}</span>
                          <ToggleSwitch
                            checked={Boolean(draft[perm.key])}
                            disabled={!canEdit}
                            ariaLabel={perm.label}
                            onChange={(val) => setDraft((prev) => ({ ...prev, [perm.key]: val }))}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {canEdit && (
            <div className="px-6 py-4 bg-[#F7F9FC] border-t border-[#E7ECF2] flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                onClick={() => setDraft({ ...(selectedMember?.permissions || {}) })}
              >
                Cancel
              </Button>
              <Button variant="primary" onClick={() => setConfirmOpen(true)}>
                Save Changes
              </Button>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          updateMemberPermissions(selectedMember.id, draft, user?.name);
          setConfirmOpen(false);
        }}
        title="Save Permission Changes?"
        message={`This will immediately update access rights and visible navigation items for "${selectedMember?.name}".`}
        confirmLabel="Save Permissions"
        variant="success"
      />
    </DashboardLayout>
  );
}
