import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, RefreshCw, Download, Search } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button } from '../../components/common/Button';
import { adminApi } from '../../services/api';
import { exportToCSV } from '../../utils/exportUtils';
import { formatDateTime } from '../../utils/dateUtils';

export function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('');
  const [search, setSearch] = useState('');

  const loadLogs = async (nextScope = scope, nextMod = moduleFilter) => {
    setLoading(true);
    try {
      const params = { scope: nextScope, limit: 300 };
      if (nextMod) params.module = nextMod;
      const res = await adminApi.getAuditLogs(params);
      setLogs(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(scope, moduleFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, moduleFilter]);

  const modules = useMemo(
    () => [...new Set(logs.map((l) => l.module).filter(Boolean))].sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        String(l.actor || '').toLowerCase().includes(q) ||
        String(l.action || '').toLowerCase().includes(q) ||
        String(l.module || '').toLowerCase().includes(q) ||
        String(l.clinicId || '').toLowerCase().includes(q)
    );
  }, [logs, search]);

  const handleExport = () => {
    exportToCSV(
      filtered,
      [
        { key: 'id', label: 'Audit ID' },
        { key: 'date', label: 'Timestamp' },
        { key: 'scope', label: 'Scope' },
        { key: 'clinicId', label: 'Clinic ID' },
        { key: 'actor', label: 'Actor' },
        { key: 'module', label: 'Module' },
        { key: 'action', label: 'Action' },
      ],
      'zns-platform-audit-logs.csv'
    );
  };

  return (
    <DashboardLayout
      title="Audit Logs"
      breadcrumbs={[{ label: 'Settings', to: '/settings/account' }, { label: 'Audit Logs' }]}
    >
      <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(11,25,48,0.025)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E7ECF2]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#EAF6FC] text-[#142B4A]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-[#0B1930]">Immutable Platform Audit Trail</h2>
              <p className="text-xs text-[#64748B]">
                Tamper-proof PostgreSQL log of all Super Admin and Clinic operations.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => loadLogs()}>
              Refresh
            </Button>
            <Button variant="primary" size="sm" icon={Download} onClick={handleExport}>
              Export CSV
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 py-4">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, action, module, clinic ID..."
              className="h-9 w-full rounded-[10px] border border-[#E7ECF2] pl-9 pr-3 text-sm text-[#0B1930] focus:border-[#65B9E8] focus:outline-none"
            />
          </div>

          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="h-9 rounded-[10px] border border-[#E7ECF2] bg-white px-3 text-xs font-semibold text-[#172B4D]"
          >
            <option value="all">All Scopes</option>
            <option value="admin">Super Admin Only</option>
            <option value="clinic">Clinics Only</option>
          </select>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-[#E7ECF2] bg-white px-3 text-xs font-semibold text-[#172B4D]"
          >
            <option value="">All Modules</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <span className="ml-auto text-xs font-semibold text-[#64748B]">
            {filtered.length} events
          </span>
        </div>

        <div className="overflow-x-auto rounded-[12px] border border-[#E7ECF2]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F9FC] border-b border-[#E7ECF2] text-[11px] uppercase tracking-wide text-[#64748B]">
                <th className="px-4 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold">Scope</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Module</th>
                <th className="px-4 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECF2] text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                    Loading live audit logs…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                    No audit events found for the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-[#64748B]">
                      {formatDateTime(log.date)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          log.scope === 'admin'
                            ? 'bg-[#EAF6FC] text-[#142B4A]'
                            : 'bg-[#E9F7F2] text-[#24A47F]'
                        }`}
                      >
                        {log.scope === 'admin' ? 'Admin' : log.clinicId || 'Clinic'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0B1930]">{log.actor}</td>
                    <td className="px-4 py-3 text-[#475569]">{log.module}</td>
                    <td className="px-4 py-3 text-[#172B4D]">{log.action}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
