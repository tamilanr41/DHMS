import { useState, useEffect } from 'react';
import { Database, Download, RefreshCw, ShieldCheck, HardDrive, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { backupApi } from '../../services/api';
import { PageHeader, Button, Badge } from '../../components/ui';

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BackupsPage() {
  const { pushToast } = useApp();
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const loadBackups = async () => {
    setLoading(true);
    try {
      const res = await backupApi.list();
      if (res?.ok) setBackups(res.data || []);
    } catch (err) {
      pushToast?.(err.message || 'Unable to fetch backups (check backend login).', 'error', 'Backup');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBackups();
  }, []);

  const handleCreate = async (backupType = 'daily') => {
    setCreating(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const label =
        backupType === 'daily'
          ? `Daily Backup — ${today}`
          : `Manual Snapshot — ${new Date().toLocaleString()}`;
      const res = await backupApi.create({ label, backupType });
      if (res?.data) {
        setBackups((prev) => [res.data, ...prev]);
        pushToast?.('Full PostgreSQL backup created safely!', 'success', 'Daily Backup');
      }
    } catch (err) {
      pushToast?.(err.message || 'Backup creation failed.', 'error', 'Backup');
    } finally {
      setCreating(false);
    }
  };

  const handleDownload = async (b) => {
    setDownloadingId(b.id);
    try {
      const safeDate = new Date(b.created_at).toISOString().slice(0, 10);
      await backupApi.download(b.id, `zhanx-clinic-backup-${safeDate}-${b.id}.json`);
      pushToast?.(`Downloaded backup #${b.id}.`, 'info', 'Backup Download');
    } catch (err) {
      pushToast?.(err.message || 'Download failed.', 'error', 'Backup');
    } finally {
      setDownloadingId(null);
    }
  };

  const latest = backups[0] || null;
  const totalBytes = backups.reduce((sum, b) => sum + Number(b.size_bytes || 0), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily Backups & Data Safety"
        subtitle="Full PostgreSQL snapshots of patients, appointments, dental charts, prescriptions (with stylus), billing, inventory & WhatsApp logs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={loadBackups}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <Button variant="primary" size="sm" loading={creating} onClick={() => handleCreate('daily')}>
              <Plus className="h-4 w-4" /> Take Daily Backup Now
            </Button>
          </div>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Total Snapshots</p>
            <p className="mt-1 text-3xl font-extrabold text-[#061229]">{backups.length}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)]">
            <Database className="h-5 w-5" />
          </span>
        </div>

        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Latest Backup</p>
            <p className="mt-1 text-sm font-extrabold text-[#061229]">
              {latest ? new Date(latest.created_at).toLocaleString() : 'None yet'}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#10b981] to-[#059669] text-white shadow-[0_6px_16px_-4px_rgba(5,150,105,0.45)]">
            <ShieldCheck className="h-5 w-5" />
          </span>
        </div>

        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Total Archive Size</p>
            <p className="mt-1 text-3xl font-extrabold text-[#061229]">{formatBytes(totalBytes)}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f172a] to-[#1e3a8a] text-white shadow-[0_6px_16px_-4px_rgba(30,58,138,0.45)]">
            <HardDrive className="h-5 w-5" />
          </span>
        </div>
      </div>

      {/* Backup History Table */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-blue-100 px-5 py-4">
          <h3 className="text-[16px] font-bold text-[#061229]">PostgreSQL Backup History</h3>
          <p className="text-xs font-medium text-slate-600">
            Click Download to save a complete local copy (.json) on your computer daily.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-bold uppercase tracking-wider">
                <th className="px-5 py-3">Backup Label</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Records Included</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Created By</th>
                <th className="px-5 py-3 text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-50 text-xs">
              {backups.map((b) => {
                const rc = b.record_counts || {};
                return (
                  <tr key={b.id} className="hover:bg-blue-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-[#061229]">{b.label}</p>
                      <p className="text-[11px] text-slate-600">
                        {new Date(b.created_at).toLocaleString()}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={b.backup_type === 'daily' ? 'info' : 'neutral'} dot>
                        {b.backup_type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700">
                      P:{rc.patients || 0} · A:{rc.appointments || 0} · Rx:{rc.prescriptions || 0} · Inv:{rc.invoices || 0} · Stock:{rc.inventory || 0}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-slate-800">
                      {formatBytes(b.size_bytes)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700">{b.created_by}</td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        size="xs"
                        variant="soft"
                        loading={downloadingId === b.id}
                        onClick={() => handleDownload(b)}
                      >
                        <Download className="h-3.5 w-3.5" /> Download JSON
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {backups.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm font-medium text-slate-600">
                    No backups created yet. Click &ldquo;Take Daily Backup Now&rdquo; to save your first PostgreSQL snapshot!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
