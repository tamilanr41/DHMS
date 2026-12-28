import { useState, useContext } from 'react';
import { Save, RotateCcw, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Input } from '../../components/common/Input';
import { ToggleSwitch } from '../../components/common/ToggleSwitch';
import { Button } from '../../components/common/Button';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { AppDataContext } from '../../context/AppDataContext';

export function AccountSettings() {
  const { platformSettings, updatePlatformSettings, activityLogs = [], resetDemoData } =
    useContext(AppDataContext);

  const [form, setForm] = useState({ ...platformSettings });
  const [resetOpen, setResetOpen] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    updatePlatformSettings({
      ...form,
      defaultTrialDays: Number(form.defaultTrialDays) || 30,
      gracePeriodDays: Number(form.gracePeriodDays) || 3,
      gstPercentage: Number(form.gstPercentage) || 18,
    });
  };

  return (
    <DashboardLayout
      title="Account & Platform Settings"
      breadcrumbs={[
        { label: 'Settings', to: '/settings/profile' },
        { label: 'Account Settings' },
      ]}
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="xl:col-span-7 bg-white rounded-[16px] border border-[#E7ECF2] p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#E7ECF2]">
            <ShieldCheck className="h-5 w-5 text-[#65B9E8]" />
            <div>
              <h3 className="text-[16px] font-semibold text-[#0B1930]">Platform Configuration Rules</h3>
              <p className="text-xs text-[#8492A6]">Default trial durations, expiry grace period, and billing tax rules.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Platform Brand Name"
              value={form.platformName}
              onChange={(e) => setForm((f) => ({ ...f, platformName: e.target.value }))}
            />
            <Input
              label="Support Email"
              type="email"
              value={form.supportEmail}
              onChange={(e) => setForm((f) => ({ ...f, supportEmail: e.target.value }))}
            />
            <Input
              label="Default Free Trial (Days)"
              type="number"
              min="1"
              value={form.defaultTrialDays}
              onChange={(e) => setForm((f) => ({ ...f, defaultTrialDays: e.target.value }))}
            />
            <Input
              label="Expiry Grace Period (Days)"
              type="number"
              min="0"
              value={form.gracePeriodDays}
              onChange={(e) => setForm((f) => ({ ...f, gracePeriodDays: e.target.value }))}
            />
            <Input
              label="GST Percentage (%)"
              type="number"
              min="0"
              max="28"
              value={form.gstPercentage}
              onChange={(e) => setForm((f) => ({ ...f, gstPercentage: e.target.value }))}
            />
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between p-3 rounded-[12px] border border-[#E7ECF2]">
              <div>
                <p className="text-sm font-medium text-[#172B4D]">Auto-Expire Free Trials</p>
                <p className="text-xs text-[#8492A6]">Automatically transition trials to Expired once duration ends.</p>
              </div>
              <ToggleSwitch
                checked={Boolean(form.autoExpireTrials)}
                onChange={(v) => setForm((f) => ({ ...f, autoExpireTrials: v }))}
              />
            </div>
            <div className="flex items-center justify-between p-3 rounded-[12px] border border-[#E7ECF2]">
              <div>
                <p className="text-sm font-medium text-[#172B4D]">Auto-Suspend After Grace Period</p>
                <p className="text-xs text-[#8492A6]">Restrict clinic portal login after unpaid grace days elapse.</p>
              </div>
              <ToggleSwitch
                checked={Boolean(form.suspendAfterGrace)}
                onChange={(v) => setForm((f) => ({ ...f, suspendAfterGrace: v }))}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E7ECF2]">
            <Button
              type="button"
              variant="dangerOutline"
              size="sm"
              icon={RotateCcw}
              onClick={() => setResetOpen(true)}
            >
              Reset Demo Data
            </Button>
            <Button type="submit" variant="primary" icon={Save}>
              Save Configuration
            </Button>
          </div>
        </form>

        {/* Platform Activity Log */}
        <div className="xl:col-span-5 bg-white rounded-[16px] border border-[#E7ECF2] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7ECF2]">
            <h3 className="text-[16px] font-semibold text-[#0B1930]">Recent Admin Activity Log</h3>
            <p className="text-xs text-[#8492A6]">Key platform actions across clinics, billing &amp; RBAC</p>
          </div>
          <div className="p-5 space-y-3 max-h-[480px] overflow-y-auto">
            {activityLogs.slice(0, 15).map((log) => (
              <div key={log.id} className="flex items-start gap-3 text-sm pb-3 border-b border-[#F1F5F9] last:border-0">
                <span className="mt-1.5 h-2 w-2 rounded-full bg-[#65B9E8] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] text-[#172B4D] leading-snug">{log.action}</p>
                  <p className="text-[11px] text-[#8492A6] mt-0.5">
                    {log.module} • {log.actor} • {log.date}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
        }}
        title="Reset All Demo Data?"
        message="This will restore all sample clinics, requests, plans, transactions, members, and tickets to their initial defaults."
        confirmLabel="Reset Defaults"
        variant="danger"
      />
    </DashboardLayout>
  );
}
