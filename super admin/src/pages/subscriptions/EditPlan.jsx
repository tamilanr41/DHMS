import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { ToggleSwitch } from '../../components/common/ToggleSwitch';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';

const DEFAULT_PERMS = {
  analyticsModule: false,
  multiBranchSync: false,
  prioritySupport: false,
};

export function EditPlan() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { plans = [], updatePlan } = useContext(AppDataContext);

  const existing = plans.find((p) => String(p.id) === String(id));

  const [form, setForm] = useState({
    name: '',
    durationMonths: '1',
    price: '0',
    description: '',
    status: 'Active',
  });
  const [features, setFeatures] = useState([]);
  const [featureInput, setFeatureInput] = useState('');
  const [perms, setPerms] = useState(DEFAULT_PERMS);

  useEffect(() => {
    if (!existing) return;
    setForm({
      name: existing.name || '',
      durationMonths: String(existing.durationMonths || 1),
      price: String(existing.price ?? 0),
      description: existing.description || '',
      status: existing.status || 'Active',
    });
    setFeatures(existing.features || []);
    setPerms({ ...DEFAULT_PERMS, ...(existing.accessPermissions || {}) });
  }, [existing]);

  if (!existing) {
    return (
      <DashboardLayout title="Plan Not Found" breadcrumbs={[{ label: 'Subscription Plans', to: '/subscriptions/plans' }]}>
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-10 text-center">
          <p className="font-semibold text-[#0B1930]">Plan {id} not found.</p>
        </div>
      </DashboardLayout>
    );
  }

  const handleAddFeature = () => {
    const trimmed = featureInput.trim();
    if (!trimmed) return;
    setFeatures((f) => [...f, trimmed]);
    setFeatureInput('');
  };

  const handleSave = (e) => {
    e.preventDefault();
    const months = Number(form.durationMonths) || 1;
    updatePlan(
      existing.id,
      {
        ...form,
        price: Math.max(0, Number(form.price) || 0),
        durationLabel: months === 12 ? '1 Year' : `${months} Month${months > 1 ? 's' : ''}`,
        features,
        accessPermissions: perms,
      },
      user?.name
    );
    navigate('/subscriptions/plans');
  };

  return (
    <DashboardLayout
      title={`Edit Plan — ${existing.name}`}
      breadcrumbs={[
        { label: 'Subscription Management', to: '/subscriptions' },
        { label: 'Subscription Plans', to: '/subscriptions/plans' },
        { label: 'Edit Plan' },
      ]}
    >
      <div className="max-w-3xl">
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate('/subscriptions/plans')}
          className="mb-4"
        >
          Back to Plans
        </Button>

        <form onSubmit={handleSave} className="bg-white rounded-[16px] border border-[#E7ECF2] p-6 space-y-5">
          <div className="p-3 rounded-[10px] bg-[#EAF6FC]/70 text-xs text-[#142B4A]">
            Existing clinic subscriptions retain their original billing amount and historical pricing. Price updates apply to future renewals and new signups.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Plan Name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <Select
              label="Duration"
              value={form.durationMonths}
              onChange={(e) => setForm((f) => ({ ...f, durationMonths: e.target.value }))}
              placeholder=""
              options={[
                { value: '1', label: '1 Month' },
                { value: '3', label: '3 Months' },
                { value: '6', label: '6 Months' },
                { value: '12', label: '1 Year (12 Months)' },
              ]}
            />
            <Input
              label="Price (₹)"
              type="number"
              min="0"
              required
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              placeholder=""
              options={['Active', 'Inactive']}
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#172B4D] mb-1.5">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-[10px] border border-[#E7ECF2] p-3 text-sm focus:outline-none focus:border-[#65B9E8]"
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#172B4D] mb-1.5">Features</label>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={featureInput}
                onChange={(e) => setFeatureInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddFeature();
                  }
                }}
                placeholder="Add new feature..."
                className="flex-1 h-10 rounded-[10px] border border-[#E7ECF2] px-3.5 text-sm focus:outline-none focus:border-[#65B9E8]"
              />
              <Button type="button" variant="secondary" icon={Plus} onClick={handleAddFeature}>
                Add
              </Button>
            </div>
            <div className="space-y-2">
              {features.map((feat, idx) => (
                <div
                  key={`${feat}-${idx}`}
                  className="flex items-center justify-between px-3.5 py-2 rounded-[10px] bg-[#F7F9FC] border border-[#E7ECF2] text-sm"
                >
                  <span>{feat}</span>
                  <button
                    type="button"
                    onClick={() => setFeatures((f) => f.filter((_, i) => i !== idx))}
                    className="text-[#E56B70] p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#E7ECF2] pt-4 space-y-3">
            <h4 className="text-sm font-semibold text-[#0B1930]">Access Permissions</h4>
            {[
              { key: 'analyticsModule', label: 'Advanced Revenue & Clinic Analytics' },
              { key: 'multiBranchSync', label: 'Multi-Branch Synchronization' },
              { key: 'prioritySupport', label: 'Priority SLA Support' },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between">
                <span className="text-sm text-[#172B4D]">{item.label}</span>
                <ToggleSwitch
                  checked={Boolean(perms[item.key])}
                  onChange={(val) => setPerms((p) => ({ ...p, [item.key]: val }))}
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E7ECF2]">
            <Button type="button" variant="outline" onClick={() => navigate('/subscriptions/plans')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
