import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Stethoscope, Users, Wallet, CalendarDays, ClipboardList, ArrowRight, UserCheck, AlertCircle
} from 'lucide-react';
import { api } from '../../services/api.js';
import { formatDate, formatMoney, monthStartISO, todayISO } from '../../utils/format.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import DateRangeFilter from '../../components/ui/DateRangeFilter.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { PageLoader, ErrorState } from '../../components/ui/States.jsx';

export default function DoctorsPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState({ start: monthStartISO(), end: todayISO() });
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);

  const summaryQuery = useQuery({
    queryKey: ['doctors-summary', range.start, range.end],
    queryFn: async () => (await api.get(`/doctors/summary?startDate=${range.start}&endDate=${range.end}`)).data
  });

  const selectedRecordsQuery = useQuery({
    queryKey: ['doctor-records', selectedDoctorId, range.start, range.end],
    queryFn: async () => (await api.get(`/doctors/${selectedDoctorId}/records?startDate=${range.start}&endDate=${range.end}`)).data,
    enabled: Boolean(selectedDoctorId)
  });

  if (summaryQuery.isLoading) return <PageLoader label="Loading doctor-wise consultation & billing records…" />;
  if (summaryQuery.error) return <ErrorState error={summaryQuery.error} onRetry={summaryQuery.refetch} />;

  const { doctors = [], canSeeFinancials } = summaryQuery.data || {};
  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId) || null;

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <PageHeader
        eyebrow="Section 06 · Doctor-Wise Tracking"
        title="Doctor Management & Financials"
        subtitle="Track Consultant Doctor vs Treating Dentist separately: consultations, treatments performed, fees, collected & pending amounts."
        actions={
          <DateRangeFilter value={range} onChange={setRange} />
        }
      />

      {/* Doctor Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {doctors.map((d) => {
          const isSelected = d.id === selectedDoctorId;
          return (
            <div
              key={d.id}
              onClick={() => setSelectedDoctorId(isSelected ? null : d.id)}
              className={`cursor-pointer rounded-2xl border p-5 transition shadow-sm ${
                isSelected
                  ? 'border-[#2563eb] bg-blue-50/40 ring-2 ring-[#2563eb]/20 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563eb] to-[#0ea5e9] text-white font-black shadow-sm">
                    <Stethoscope size={20} />
                  </span>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">Dr. {d.fullName}</h3>
                    <p className="text-[11px] font-mono text-slate-400">@{d.username} · {d.phone || 'Clinic Dentist'}</p>
                  </div>
                </div>
                <Badge tone={d.isActive ? 'success' : 'neutral'}>{d.isActive ? 'Active' : 'Inactive'}</Badge>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-950">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Consulted</p>
                  <p className="text-sm font-black text-slate-900 dark:text-white">{d.consultationsAsConsultant}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Treated</p>
                  <p className="text-sm font-black text-[#2563eb]">{d.consultationsAsTreating}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Patients</p>
                  <p className="text-sm font-black text-slate-900 dark:text-white">{d.uniquePatients}</p>
                </div>
              </div>

              {canSeeFinancials && (
                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Consultation Fees:</span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{formatMoney(d.consultationFees || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Treatment Charges:</span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{formatMoney(d.treatmentCharges || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Amount Collected:</span>
                    <span className="font-mono font-bold text-emerald-600">{formatMoney(d.amountCollected || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Outstanding Amount:</span>
                    <span className="font-mono font-bold text-amber-600">{formatMoney(d.outstandingAmount || 0)}</span>
                  </div>
                </div>
              )}

              <p className="mt-3 flex items-center justify-end gap-1 text-[11px] font-bold text-[#2563eb]">
                {isSelected ? 'Hide Consultation List' : 'View Consultations & Treatments'} <ArrowRight size={12} />
              </p>
            </div>
          );
        })}
      </div>

      {/* Selected Doctor Drill-down Table */}
      {selectedDoctor && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50 px-5 py-3.5 flex items-center justify-between dark:border-slate-800 dark:bg-slate-950">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Dr. {selectedDoctor.fullName} — Consultation &amp; Treatment Log
              </h3>
              <p className="text-xs text-slate-500">Shows Consultant Doctor vs Treating Dentist role per visit</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            {selectedRecordsQuery.isLoading ? (
              <p className="p-6 text-center text-xs text-slate-400">Loading visits…</p>
            ) : (selectedRecordsQuery.data || []).length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No consultations recorded in this date range.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-2.5">Date &amp; No</th>
                    <th className="px-4 py-2.5">Patient</th>
                    <th className="px-4 py-2.5">Role in Visit</th>
                    <th className="px-4 py-2.5">Diagnosis / Treatment</th>
                    <th className="px-4 py-2.5">Consultant Doctor</th>
                    <th className="px-4 py-2.5">Treating Dentist</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(selectedRecordsQuery.data || []).map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => navigate(`/consultations/${r.id}`)}
                      className="cursor-pointer hover:bg-blue-50/40 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5">
                        <span className="font-mono font-bold text-[#2563eb]">{r.consultationNo}</span>
                        <span className="block text-[10.5px] text-slate-400">{formatDate(r.visitAt)}</span>
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">
                        {r.patientName} <span className="font-mono text-[10.5px] text-slate-400">({r.patientNo})</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10.5px] font-bold text-[#2563eb]">
                          {r.roleInVisit}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        {r.treatmentSummary || r.diagnosis || r.chiefComplaint || '—'}
                      </td>
                      <td className="px-4 py-2.5">Dr. {r.consultantDoctorName}</td>
                      <td className="px-4 py-2.5">Dr. {r.treatingDentistName}</td>
                      <td className="px-4 py-2.5"><Badge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
