import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { ToggleSwitch } from '../../components/common/ToggleSwitch';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { validateRequired, validatePositiveNumber } from '../../utils/validation';

export function CreatePlan() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { createPlan } = useContext(AppDataContext);

  const [form, setForm] = useState({
    name: '',
    durationMonths: '3',
    price: '',
    description: '',
    status: 'Active',
  });
  const [features, setFeatures] = useState([
    'Up to 15 Doctors & 30 Staff Members',
    'Appointments & GST Invoicing',
  ]);
  const [featureInput, setFeatureInput] = useState('');
  const [perms, setPerms] = useState({
    analyticsModule: true,
    multiBranchSync: false,
    prioritySupport: false,
  });
  const [errors, setErrors] = useState({});

  const addFeature = () => {
    if (!featureInput.trim()) return;
    setFeatures((f) => [...f, featureInput.trim()]);
    setFeatureInput('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {
      name: validateRequired(form.name, 'Plan Name'),
      price: validatePositiveNumber(form.price, 'Plan Price'),
      description: validateRequired(form.description, 'Plan Description'),
    };
    if (Object.values(errs).some(Boolean)) {
      setErrors(errs);
      return;
    }
    const months = Number(form.durationMonths) || 1;
    createPlan(
      {
        ...form,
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
      title="Create Subscription Plan"
      breadcrumbs={[
        { label: 'Subscription Management', to: '/subscriptions' },
        { label: 'Subscription Plans', to: '/subscriptions/plans' },
        { label: 'Create Plan' },
      ]}
    >
      <div className="max-w-3xl">
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate('/subscriptions/plans')}
          className="mb-4"
        >
          Back to Plans
        </Button>

        <form onSubmit={handleSubmit} className="bg-white rounded-[16px] border border-[#E7ECF2] p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Plan Name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g., Quarterly Pro"
              error={errors.name}
            />
            <Select
              label="Plan Duration"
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
              label="Plan Price (₹)"
              type="number"
              required
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              placeholder="7999"
              error={errors.price}
            />
            <Select
              label="Plan Status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              placeholder=""
              options={['Active', 'Inactive']}
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#172B4D] mb-1.5">
              Plan Description <span className="text-[#E56B70]">*</span>
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Describe the ideal dental practice size and benefits..."
              className="w-full rounded-[10px] border border-[#E7ECF2] p-3 text-sm focus:outline-none focus:border-[#65B9E8]"
            />
            {errors.description && <p className="text-xs text-[#E56B70] mt-1">{errors.description}</p>}
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#172B4D] mb-1.5">Feature List</label>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={featureInput}
                onChange={(e) => setFeatureInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addFeature();
                  }
                }}
                placeholder="Add a feature and click Add..."
                className="flex-1 h-10 rounded-[10px] border border-[#E7ECF2] px-3.5 text-sm focus:outline-none focus:border-[#65B9E8]"
              />
              <Button type="button" variant="secondary" icon={Plus} onClick={addFeature}>
                Add
              </Button>
            </div>
            <div className="space-y-2">
              {features.map((feat, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3.5 py-2 rounded-[10px] bg-[#F7F9FC] border border-[#E7ECF2] text-sm"
                >
                  <span>{feat}</span>
                  <button
                    type="button"
                    onClick={() => setFeatures((f) => f.filter((_, i) => i !== idx))}
                    className="text-[#E56B70] hover:bg-[#FDEEEF] p-1 rounded-[6px] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#E7ECF2] pt-4">
            <h4 className="text-sm font-semibold text-[#0B1930] mb-3">Access Permissions</h4>
            <div className="space-y-3">
              {[
                { key: 'analyticsModule', label: 'Advanced Revenue & Clinic Analytics' },
                { key: 'multiBranchSync', label: 'Multi-Branch Synchronization' },
                { key: 'prioritySupport', label: 'Priority SLA Support' },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between">
                  <span className="text-sm text-[#172B4D]">{item.label}</span>
                  <ToggleSwitch
                    checked={perms[item.key]}
                    onChange={(val) => setPerms((p) => ({ ...p, [item.key]: val }))}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E7ECF2]">
            <Button variant="outline" onClick={() => navigate('/subscriptions/plans')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Plan
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
