import { useState, useContext, useEffect, useMemo } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Check,
  Power,
  ArrowLeft,
  Save,
  AlertTriangle,
  Sparkles,
  Star,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { hasActiveSubscriptionsForPlan } from '../../services/subscriptionService';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/dateUtils';

const PRIORITY_STORAGE_KEY = 'dentflow_priority_plan_id';

const DURATION_OPTIONS = [
  { label: '1 Month (30 Days)', months: 1 },
  { label: '1 Month', months: 1 },
  { label: '6 Months', months: 6 },
  { label: '1 Year (12 Months)', months: 12 },
];

const EMPTY_PLAN_FORM = {
  name: '',
  durationLabel: '1 Month',
  durationMonths: 1,
  price: '',
  status: 'Active',
  description: '',
  features: [],
};

export function SubscriptionPlans() {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const {
    plans = [],
    subscriptions = [],
    createPlan,
    updatePlan,
    deletePlan,
  } = useContext(AppDataContext);

  // 'list' | 'create' | 'edit'
  const [viewMode, setViewMode] = useState('list');
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM);
  const [newFeature, setNewFeature] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Local fallback tracking in case context deletePlan is no-op or guarded
  const [localPlans, setLocalPlans] = useState([]);
  const [deletedPlanIds, setDeletedPlanIds] = useState([]);
  const [priorityPlanId, setPriorityPlanId] = useState(() => {
    try {
      return localStorage.getItem(PRIORITY_STORAGE_KEY) || 'PLAN-YEARLY';
    } catch {
      return 'PLAN-YEARLY';
    }
  });

  const mergedPlans = useMemo(() => {
    const map = new Map();
    plans.forEach((p) => {
      if (p?.id && !deletedPlanIds.includes(p.id)) {
        map.set(p.id, p);
      }
    });
    localPlans.forEach((p) => {
      if (p?.id && !deletedPlanIds.includes(p.id)) {
        map.set(p.id, p);
      }
    });

    const list = Array.from(map.values());
    if (!priorityPlanId) return list;

    return [...list].sort((a, b) => {
      if (a.id === priorityPlanId) return -1;
      if (b.id === priorityPlanId) return 1;
      return 0;
    });
  }, [plans, localPlans, deletedPlanIds, priorityPlanId]);

  const handleSetPriority = (planId) => {
    setPriorityPlanId(planId);
    try {
      localStorage.setItem(PRIORITY_STORAGE_KEY, planId);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (viewMode === 'edit' && editingPlan) {
      setPlanForm({
        name: editingPlan.name || '',
        durationLabel:
          editingPlan.durationLabel || `${editingPlan.durationMonths || 1} Month(s)`,
        durationMonths: editingPlan.durationMonths || 1,
        price: editingPlan.price ?? 0,
        status: editingPlan.status || 'Active',
        description: editingPlan.description || '',
        features: Array.isArray(editingPlan.features) ? [...editingPlan.features] : [],
      });
      setNewFeature('');
    }
  }, [viewMode, editingPlan]);

  useEffect(() => {
    if (!deleteTarget) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !deleting) {
        setDeleteTarget(null);
        setDeleteError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deleting]);

  const openCreatePage = () => {
    setEditingPlan(null);
    setPlanForm(EMPTY_PLAN_FORM);
    setNewFeature('');
    setViewMode('create');
  };

  const openEditPage = (plan) => {
    setEditingPlan(plan);
    setViewMode('edit');
  };

  const backToList = () => {
    setEditingPlan(null);
    setNewFeature('');
    setViewMode('list');
  };

  const handleAddFeature = () => {
    const trimmed = newFeature.trim();
    if (!trimmed) return;
    setPlanForm((prev) => ({ ...prev, features: [...prev.features, trimmed] }));
    setNewFeature('');
  };

  const handleRemoveFeature = (idx) => {
    setPlanForm((prev) => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveForm = (e) => {
    e.preventDefault();
    if (!planForm.name.trim()) return;

    const payload = {
      name: planForm.name.trim(),
      durationLabel: planForm.durationLabel,
      durationMonths: Number(planForm.durationMonths) || 1,
      price: Number(planForm.price) || 0,
      status: planForm.status,
      description: planForm.description.trim(),
      features: planForm.features,
      updatedAt: new Date().toISOString(),
    };

    if (viewMode === 'create') {
      const newPlan = { id: `PLAN-${Date.now()}`, ...payload };
      if (typeof createPlan === 'function') {
        createPlan(newPlan, user?.name);
      } else if (typeof updatePlan === 'function') {
        updatePlan(newPlan.id, payload, user?.name);
      }
      setLocalPlans((prev) => [...prev, newPlan]);
    } else if (viewMode === 'edit' && editingPlan) {
      if (typeof updatePlan === 'function') {
        updatePlan(editingPlan.id, payload, user?.name);
      }
      setLocalPlans((prev) =>
        prev.map((p) => (p.id === editingPlan.id ? { ...p, ...payload } : p))
      );
    }

    backToList();
  };

  const openDeleteModal = (plan) => {
    setDeleteError('');
    setDeleting(false);
    setDeleteTarget(plan);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError('');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    const targetId = deleteTarget.id;

    try {
      setDeleting(true);
      setDeleteError('');
      if (typeof deletePlan === 'function') {
        await Promise.resolve(deletePlan(targetId, user?.name));
      }
      setDeletedPlanIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
      setLocalPlans((prev) => prev.filter((p) => p.id !== targetId));

      if (priorityPlanId === targetId) {
        const remaining = mergedPlans.find((p) => p.id !== targetId);
        handleSetPriority(remaining ? remaining.id : '');
      }
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || 'Unable to delete plan. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const deleteHasActiveSubs = deleteTarget
    ? hasActiveSubscriptionsForPlan(subscriptions, deleteTarget.id)
    : false;

  const isPreviewHighlight =
    viewMode === 'edit' ? editingPlan?.id === priorityPlanId : false;

  // Next Page View: Create Plan or Edit Plan (with Side Live Card Preview)
  if (viewMode === 'create' || viewMode === 'edit') {
    const isCreate = viewMode === 'create';

    return (
      <DashboardLayout
        title={
          isCreate
            ? 'Create Subscription Plan'
            : `Edit Plan — ${planForm.name || editingPlan?.name || ''}`
        }
        breadcrumbs={[
          { label: 'Subscription Management', to: '/subscriptions' },
          { label: 'Subscription Plans', onClick: backToList },
          { label: isCreate ? 'Create Plan' : 'Edit Plan' },
        ]}
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            icon={ArrowLeft}
            onClick={backToList}
            className="rounded-[14px]"
          >
            Back to Plans
          </Button>
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={backToList}
              className="rounded-[14px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="plan-builder-form"
              variant="primary"
              icon={Save}
              className="rounded-[14px]"
            >
              {isCreate ? 'Create Plan' : 'Save Changes'}
            </Button>
          </div>
        </div>

        <form
          id="plan-builder-form"
          onSubmit={handleSaveForm}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
        >
          {/* Left: Form Card */}
          <div className="space-y-5 rounded-[24px] border border-[#E7ECF2] bg-white p-6 sm:p-7 shadow-[0_10px_30px_rgba(11,25,48,0.04)] lg:col-span-8">
            <div className="rounded-[16px] border border-[#CAE6F6] bg-gradient-to-r from-[#EAF6FC] to-[#F4FAFD] px-4 py-3.5 text-xs text-[#145880]">
              {isCreate
                ? 'Configure pricing, duration, and features. A live preview of your new plan card is shown on the right.'
                : 'Existing clinic subscriptions retain their original billing amount and historical pricing. Price updates apply to future renewals and new signups.'}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
                  Plan Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={planForm.name}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Quarterly Pro"
                  className="w-full rounded-[14px] border border-[#DCE3EC] bg-[#F9FBFD] px-3.5 py-2.5 text-sm text-[#0B1930] transition-all focus:border-[#142B4A] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#EAF6FC]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">Duration</label>
                <select
                  value={planForm.durationLabel}
                  onChange={(e) => {
                    const selected = DURATION_OPTIONS.find((d) => d.label === e.target.value);
                    setPlanForm((prev) => ({
                      ...prev,
                      durationLabel: e.target.value,
                      durationMonths: selected ? selected.months : prev.durationMonths,
                    }));
                  }}
                  className="w-full rounded-[14px] border border-[#DCE3EC] bg-[#F9FBFD] px-3.5 py-2.5 text-sm text-[#0B1930] transition-all focus:border-[#142B4A] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#EAF6FC]"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.label}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
                  Price (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={planForm.price}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="e.g., 2999"
                  className="w-full rounded-[14px] border border-[#DCE3EC] bg-[#F9FBFD] px-3.5 py-2.5 text-sm text-[#0B1930] transition-all focus:border-[#142B4A] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#EAF6FC]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">Status</label>
                <select
                  value={planForm.status}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="w-full rounded-[14px] border border-[#DCE3EC] bg-[#F9FBFD] px-3.5 py-2.5 text-sm text-[#0B1930] transition-all focus:border-[#142B4A] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#EAF6FC]"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">Description</label>
              <textarea
                rows={3}
                value={planForm.description}
                onChange={(e) => setPlanForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Describe who this plan is best suited for..."
                className="w-full rounded-[14px] border border-[#DCE3EC] bg-[#F9FBFD] px-3.5 py-2.5 text-sm text-[#0B1930] transition-all focus:border-[#142B4A] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#EAF6FC]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">Features</label>
              <div className="flex gap-2.5">
                <input
                  type="text"
                  value={newFeature}
                  onChange={(e) => setNewFeature(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddFeature();
                    }
                  }}
                  placeholder="Add new feature..."
                  className="flex-1 rounded-[14px] border border-[#DCE3EC] bg-[#F9FBFD] px-3.5 py-2.5 text-sm text-[#0B1930] transition-all focus:border-[#142B4A] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#EAF6FC]"
                />
                <Button
                  type="button"
                  variant="outline"
                  icon={Plus}
                  onClick={handleAddFeature}
                  className="rounded-[14px]"
                >
                  Add
                </Button>
              </div>

              <div className="mt-3.5 space-y-2">
                {planForm.features.map((feat, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-[14px] border border-[#E7ECF2] bg-[#F9FBFD] px-3.5 py-2.5 text-xs text-[#172B4D]"
                  >
                    <span className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#24A47F]" />
                      {feat}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFeature(idx)}
                      className="rounded-lg p-1 text-[#8492A6] transition-colors hover:bg-red-50 hover:text-red-500"
                      aria-label="Remove feature"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Side: Live Plan Card Preview */}
          <div className="space-y-3 lg:col-span-4 lg:sticky lg:top-6">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8492A6]">
              <Sparkles className="h-3.5 w-3.5 text-[#65B9E8]" />
              {isCreate ? 'New Plan Preview' : 'Live Plan Card Preview'}
            </div>
            <div
              className={`rounded-[24px] border p-6 transition-all ${
                isPreviewHighlight
                  ? 'bg-gradient-to-b from-[#0F2342] to-[#0B1930] text-white border-[#1E3A66] shadow-[0_18px_40px_rgba(11,25,48,0.22)]'
                  : 'bg-white text-[#172B4D] border-[#E7ECF2] shadow-[0_10px_30px_rgba(11,25,48,0.05)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3
                    className={`text-[18px] font-bold ${
                      isPreviewHighlight ? 'text-white' : 'text-[#0B1930]'
                    }`}
                  >
                    {planForm.name || (isCreate ? 'New Subscription Plan' : 'Untitled Plan')}
                  </h3>
                  <p
                    className={`text-xs mt-0.5 ${
                      isPreviewHighlight ? 'text-[#65B9E8]' : 'text-[#8492A6]'
                    }`}
                  >
                    {planForm.durationLabel}
                  </p>
                </div>
                <StatusBadge status={planForm.status} />
              </div>

              <div className="mt-4 pb-4 border-b border-current/10">
                <span
                  className={`text-3xl font-bold tracking-tight ${
                    isPreviewHighlight ? 'text-white' : 'text-[#0B1930]'
                  }`}
                >
                  {formatCurrency(Number(planForm.price) || 0)}
                </span>
                <span className="text-xs ml-1.5 text-[#8492A6]">
                  /{' '}
                  {planForm.durationMonths === 12
                    ? 'year'
                    : planForm.durationMonths === 6
                    ? '6 months'
                    : 'month'}
                </span>
              </div>

              <p
                className={`text-xs mt-3.5 leading-relaxed ${
                  isPreviewHighlight ? 'text-white/80' : 'text-[#8492A6]'
                }`}
              >
                {planForm.description || 'Plan description preview will appear here.'}
              </p>

              <ul className="mt-4 space-y-2.5">
                {planForm.features.length > 0 ? (
                  planForm.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-[12.5px]">
                      <Check
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          isPreviewHighlight ? 'text-[#65B9E8]' : 'text-[#24A47F]'
                        }`}
                      />
                      <span className={isPreviewHighlight ? 'text-white/90' : 'text-[#172B4D]'}>
                        {feat}
                      </span>
                    </li>
                  ))
                ) : (
                  <li className="text-xs italic text-[#94A3B8]">
                    Add features to preview them on this card.
                  </li>
                )}
              </ul>

              {!isCreate && editingPlan && (
                <div className="mt-5 pt-3.5 border-t border-current/10 text-[11px] text-[#8492A6] space-y-1.5">
                  <div className="flex justify-between">
                    <span>Plan ID</span>
                    <span className="font-mono">{editingPlan.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Last Updated</span>
                    <span>{formatDate(editingPlan.updatedAt)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </form>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Subscription Plans"
      breadcrumbs={[
        { label: 'Subscription Management', to: '/subscriptions' },
        { label: 'Subscription Plans' },
      ]}
    >
      <div className="mb-7 flex flex-col gap-3 rounded-[22px] border border-[#E7ECF2] bg-white/85 px-5 py-4 shadow-[0_4px_18px_rgba(11,25,48,0.03)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-[#64748B]">
          Configure platform pricing tiers, features, and click the star icon to set any plan as first priority.
        </p>
        {hasPermission('subscriptions.createPlan') && (
          <Button
            variant="primary"
            icon={Plus}
            onClick={openCreatePage}
            className="rounded-[14px] shrink-0"
          >
            Create Plan
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {mergedPlans.map((plan) => {
          const activeCount = subscriptions.filter(
            (s) => s.planId === plan.id && (s.status === 'Active' || s.status === 'Free Trial')
          ).length;
          const isHighlight = plan.id === priorityPlanId;

          return (
            <div
              key={plan.id}
              className={`group flex flex-col justify-between rounded-[24px] border p-6 transition-all duration-300 hover:-translate-y-1 ${
                isHighlight
                  ? 'bg-gradient-to-b from-[#134E9E] to-[#0B1930] text-white border-[#3B82F6] shadow-[0_18px_40px_rgba(19,78,158,0.28)] hover:shadow-[0_24px_48px_rgba(19,78,158,0.36)]'
                  : 'bg-white text-[#172B4D] border-[#E7ECF2] shadow-[0_6px_24px_rgba(11,25,48,0.04)] hover:border-[#65B9E8]/70 hover:shadow-[0_14px_32px_rgba(20,43,74,0.08)]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3
                        className={`text-[18px] font-bold tracking-tight ${
                          isHighlight ? 'text-white' : 'text-[#0B1930]'
                        }`}
                      >
                        {plan.name}
                      </h3>
                      {isHighlight && (
                        <span className="rounded-full bg-[#3B82F6]/30 px-2 py-0.5 text-[10px] font-semibold text-[#BAE6FD]">
                          Priority #1
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs mt-0.5 ${
                        isHighlight ? 'text-[#93C5FD]' : 'text-[#8492A6]'
                      }`}
                    >
                      {plan.durationLabel || `${plan.durationMonths} Month(s)`}
                    </p>
                  </div>
                  <StatusBadge status={plan.status} />
                </div>

                <div className="mt-4 pb-4 border-b border-current/10">
                  <span
                    className={`text-3xl font-bold tracking-tight ${
                      isHighlight ? 'text-white' : 'text-[#0B1930]'
                    }`}
                  >
                    {formatCurrency(plan.price)}
                  </span>
                  <span className="text-xs ml-1.5 text-[#8492A6]">
                    /{' '}
                    {plan.durationMonths === 12
                      ? 'year'
                      : plan.durationMonths === 6
                      ? '6 months'
                      : 'month'}
                  </span>
                </div>

                <p
                  className={`text-xs mt-3.5 leading-relaxed ${
                    isHighlight ? 'text-white/85' : 'text-[#8492A6]'
                  }`}
                >
                  {plan.description}
                </p>

                <ul className="mt-4 space-y-2.5">
                  {(plan.features || []).map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-[12.5px]">
                      <Check
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          isHighlight ? 'text-[#60A5FA]' : 'text-[#24A47F]'
                        }`}
                      />
                      <span className={isHighlight ? 'text-white/95' : 'text-[#172B4D]'}>
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-current/10">
                <div className="flex items-center justify-between text-[11px] mb-3.5 text-[#8492A6]">
                  <span>{activeCount} active clinic(s)</span>
                  <span>Updated {formatDate(plan.updatedAt)}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant={isHighlight ? 'secondary' : 'outline'}
                    size="sm"
                    icon={Star}
                    title={isHighlight ? 'Current first priority' : 'Set as first priority'}
                    onClick={() => handleSetPriority(plan.id)}
                    className={`rounded-[12px] ${
                      isHighlight ? 'ring-2 ring-[#60A5FA]' : ''
                    }`}
                  />
                  {hasPermission('subscriptions.editPlan') && (
                    <Button
                      variant={isHighlight ? 'secondary' : 'outline'}
                      size="sm"
                      icon={Edit3}
                      onClick={() => openEditPage(plan)}
                      className="flex-1 rounded-[12px]"
                    >
                      Edit
                    </Button>
                  )}
                  {hasPermission('subscriptions.editPlan') && (
                    <Button
                      variant={isHighlight ? 'secondary' : 'outline'}
                      size="sm"
                      icon={Power}
                      title={plan.status === 'Active' ? 'Deactivate plan' : 'Activate plan'}
                      onClick={() => {
                        if (typeof updatePlan === 'function') {
                          updatePlan(
                            plan.id,
                            { status: plan.status === 'Active' ? 'Inactive' : 'Active' },
                            user?.name
                          );
                        }
                        setLocalPlans((prev) =>
                          prev.map((p) =>
                            p.id === plan.id
                              ? { ...p, status: p.status === 'Active' ? 'Inactive' : 'Active' }
                              : p
                          )
                        );
                      }}
                      className="rounded-[12px]"
                    />
                  )}
                  {hasPermission('subscriptions.deletePlan') && (
                    <Button
                      variant="dangerOutline"
                      size="sm"
                      icon={Trash2}
                      title="Delete plan"
                      onClick={() => openDeleteModal(plan)}
                      className="rounded-[12px]"
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Popup (Cancel / Delete) */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={closeDeleteModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1930]/55 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[24px] border border-[#E7ECF2] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FDEEEF] text-[#C64B50]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0B1930]">
                  Do you want to delete this plan?
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                  {deleteHasActiveSubs
                    ? `Note: "${deleteTarget.name}" currently has active or trial clinics assigned. Deleting will remove it from this view.`
                    : `Plan "${deleteTarget.name}" will be permanently removed.`}
                </p>
                {deleteError && (
                  <p className="mt-2 rounded-lg bg-[#FDEEEF] px-2.5 py-1.5 text-xs font-medium text-[#C64B50]">
                    {deleteError}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                disabled={deleting}
                onClick={closeDeleteModal}
                className="rounded-[12px]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={deleting}
                loading={deleting}
                onClick={handleConfirmDelete}
                className="rounded-[12px]"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
