import { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Eye, Edit3, Trash2, Users, ArrowUpDown, MessageCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PageHeader,
  Button,
  Badge,
  SearchBar,
  Select,
  Modal,
  Input,
  Textarea,
  ConfirmDialog,
  Avatar,
  EmptyState,
  Pagination,
} from '../../components/ui';
import { BLOOD_GROUPS } from '../../data/mockData';
import { formatDate } from '../../utils/formatters';
import { ReportExportMenu } from '../../components/ui/ReportExportMenu';

function cleanText(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\bundefined\b/gi, '')
    .replace(/\bnull\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getPatientName(p) {
  if (!p) return 'Unnamed Patient';
  const direct = cleanText(p.name || p.patientName || p.fullName);
  if (direct) return direct;
  const combined = cleanText(`${p.firstName || ''} ${p.lastName || ''}`);
  return combined || 'Unnamed Patient';
}

function splitName(fullName) {
  const parts = cleanText(fullName).split(' ').filter(Boolean);
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' ') || '',
  };
}

export function PatientsPage() {
  const { patients, globalSearch, addPatient, updatePatient, deletePatient, can } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [filterGender, setFilterGender] = useState('');
  const [filterBlood, setFilterBlood] = useState('');
  const [filterAge, setFilterAge] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    age: '',
    gender: 'Male',
    bloodGroup: 'O+',
    allergies: 'None',
    medicalHistory: '',
    address: '',
  });

  const openAdd = () => {
    setEditing(null);
    setForm({
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      age: '',
      gender: 'Male',
      bloodGroup: 'O+',
      allergies: 'None',
      medicalHistory: '',
      address: '',
    });
    setError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1' && can('patients', 'add')) {
      openAdd();
      setSearchParams({});
    }
  }, [searchParams]);

  const openEdit = (p) => {
    const resolvedName = getPatientName(p);
    const parsed = splitName(resolvedName);
    setEditing(p);
    setForm({
      firstName: cleanText(p.firstName) || parsed.firstName,
      lastName: cleanText(p.lastName) || parsed.lastName,
      phone: cleanText(p.phone || p.contact),
      email: cleanText(p.email),
      age: p.age !== undefined && p.age !== null ? String(p.age) : '',
      gender: cleanText(p.gender) || 'Male',
      bloodGroup: cleanText(p.bloodGroup) || 'O+',
      allergies: cleanText(p.allergies) || 'None',
      medicalHistory:
        typeof p.medicalHistory === 'string' ? p.medicalHistory : '',
      address: cleanText(p.address),
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.phone.trim() || !form.age) {
      setError('First Name, Contact Number, and Age are required.');
      return;
    }
    const fullName = cleanText(`${form.firstName} ${form.lastName}`);
    const payload = {
      ...form,
      name: fullName,
    };
    if (editing) {
      updatePatient(editing.id, payload);
    } else {
      addPatient(payload);
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = (search || globalSearch || '').trim().toLowerCase();
    const list = (patients || []).filter((p) => {
      const name = getPatientName(p);
      const ageNum = Number(p.age) || 0;
      if (filterGender && p.gender !== filterGender) return false;
      if (filterBlood && p.bloodGroup !== filterBlood) return false;
      if (filterAge === '0-18' && ageNum > 18) return false;
      if (filterAge === '19-40' && (ageNum < 19 || ageNum > 40)) return false;
      if (filterAge === '41+' && ageNum < 41) return false;
      if (q) {
        const hay = `${p.id || ''} ${name} ${p.phone || ''} ${p.email || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name') {
      list.sort((a, b) => getPatientName(a).localeCompare(getPatientName(b)));
    } else if (sortBy === 'visits') {
      list.sort((a, b) => (Number(b.totalVisits) || 0) - (Number(a.totalVisits) || 0));
    } else if (sortBy === 'age') {
      list.sort((a, b) => (Number(a.age) || 0) - (Number(b.age) || 0));
    } else {
      // Default: newest registered patient FIRST in the table
      list.sort((a, b) => {
        const na = Number(String(a.id || '').match(/(\d+)$/)?.[1] || 0);
        const nb = Number(String(b.id || '').match(/(\d+)$/)?.[1] || 0);
        return nb - na;
      });
    }
    return list;
  }, [patients, search, globalSearch, filterGender, filterBlood, filterAge, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Patient Management"
        subtitle="Search patients, review histories, and register new patients."
        actions={
          <div className="flex items-center gap-2">
            <ReportExportMenu
              title="Patients Directory Report"
              filename="patients-report"
              columns={[
                { key: 'id', label: 'Patient ID' },
                { key: 'name', label: 'Patient Name' },
                { key: 'phone', label: 'Phone' },
                { key: 'email', label: 'Email' },
                { key: 'gender', label: 'Gender' },
                { key: 'bloodGroup', label: 'Blood Group' },
                { key: 'status', label: 'Status' },
              ]}
              rows={filtered}
              label="Export Report"
            />
            {can('patients', 'add') && (
              <Button variant="primary" onClick={openAdd}>
                <Plus className="h-4 w-4" /> Add New Patient
              </Button>
            )}
          </div>
        }
      />

      {/* Search & Filters */}
      <div className="card-surface p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <SearchBar
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search by patient name, ID, or contact number..."
            />
          </div>
          <Select
            value={filterGender}
            onChange={(e) => {
              setFilterGender(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </Select>
          <Select
            value={filterBlood}
            onChange={(e) => {
              setFilterBlood(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Blood Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </Select>
          <div className="flex gap-2">
            <Select
              containerClassName="flex-1"
              value={filterAge}
              onChange={(e) => setFilterAge(e.target.value)}
            >
              <option value="">All Ages</option>
              <option value="0-18">0 – 18 yrs</option>
              <option value="19-40">19 – 40 yrs</option>
              <option value="41+">41+ yrs</option>
            </Select>
            <button
              type="button"
              onClick={() =>
                setSortBy((s) => (s === 'newest' ? 'name' : s === 'name' ? 'visits' : 'newest'))
              }
              title={`Sort: ${sortBy}`}
              className="flex h-[42px] shrink-0 items-center gap-1 rounded-[11px] border border-[#E7ECF2] bg-white px-3 text-xs font-medium text-[#172B4D] hover:bg-[#F7F9FC]"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Patient Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase tracking-wide text-[#8492A6]">
                <th className="px-5 py-3.5">Patient ID</th>
                <th className="px-4 py-3.5">Patient Name</th>
                <th className="px-4 py-3.5">Contact Number</th>
                <th className="px-4 py-3.5">Age / Gender</th>
                <th className="px-4 py-3.5">Blood Group</th>
                <th className="px-4 py-3.5">Total Visits</th>
                <th className="px-4 py-3.5">Last Visit</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-sm">
              {paginated.map((p) => {
                const displayName = getPatientName(p);
                const genderText = cleanText(p.gender) || '—';
                const ageText = p.age ? `${cleanText(p.age)} yrs` : '—';
                return (
                  <tr key={p.id} className="hover:bg-[#F7F9FC] transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#142B4A]">
                      {cleanText(p.id)}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${p.id}`)}
                        className="flex items-center gap-2.5 text-left group"
                      >
                        <Avatar name={displayName} color="#142B4A" size="sm" />
                        <div>
                          <p className="font-semibold text-[#0B1930] group-hover:text-[#65B9E8]">
                            {displayName}
                          </p>
                          <p className="text-xs text-[#8492A6]">{cleanText(p.branch)}</p>
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-[#172B4D]">
                      {cleanText(p.phone || p.contact) || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-[#5B6B82]">
                      {ageText} · {genderText}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="info">{cleanText(p.bloodGroup) || '—'}</Badge>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#0B1930]">
                      {Number(p.totalVisits) || 0}
                    </td>
                    <td className="px-4 py-3.5 text-[#5B6B82]">
                      {p.lastVisit ? formatDate(p.lastVisit) : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        {(() => {
                          const rawDigits = String(p.phone || p.contact || '').replace(/\D/g, '');
                          const waDigits = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
                          if (waDigits.length < 10) return null;
                          return (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Send WhatsApp Message"
                              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </a>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${p.id}`)}
                          title="View Profile"
                          className="rounded-lg p-1.5 text-[#5B6B82] hover:bg-[#EAF6FC] hover:text-[#142B4A]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {can('patients', 'edit') && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            title="Edit Patient"
                            className="rounded-lg p-1.5 text-[#5B6B82] hover:bg-[#EAF6FC] hover:text-[#142B4A]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                        {can('patients', 'delete') && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            title="Delete Patient"
                            className="rounded-lg p-1.5 text-[#E56B70] hover:bg-[#FDEEEF]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="p-8">
            <EmptyState
              icon={Users}
              title="No patients found"
              description="Adjust your search or register a new patient."
            />
          </div>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit Patient Modal (DHMS Structured Registration) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Patient — ${editing.id}` : 'Register New Patient'}
        subtitle="Create a clean, unique patient record (PAT-ID) with duplicate safety check."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {editing ? 'Save Changes' : 'Register Patient'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {/* Section 1: Personal & Contact */}
          <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-900">
              1. Personal &amp; Contact Information
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="First Name"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                placeholder="Enter first name"
              />
              <Input
                label="Last Name"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                placeholder="Enter last name"
              />
              <Input
                label="Contact Number"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98XXXXXXXX"
              />
              <Input
                label="Email (Optional)"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="patient@example.com"
              />
            </div>

            {/* Live DHMS Duplicate Check (same-name safe!) */}
            {!editing &&
              (() => {
                const nameQ = `${form.firstName || ''} ${form.lastName || ''}`.trim().toLowerCase();
                const phoneDigits = String(form.phone || '').replace(/\D/g, '');
                if (nameQ.length < 2 && phoneDigits.length < 5) return null;
                const dupes = patients.filter((p) => {
                  const pName = getPatientName(p).toLowerCase();
                  const pPhone = String(p.phone || '').replace(/\D/g, '');
                  return (
                    (nameQ.length >= 2 && pName.includes(nameQ)) ||
                    (phoneDigits.length >= 5 && pPhone.includes(phoneDigits))
                  );
                });
                if (!dupes.length) return null;
                return (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wide text-amber-900">
                        ⚠️ Matching Patient(s) Found ({dupes.length}) — Verify Before Registering
                      </p>
                      <Badge variant="warning">Check ID &amp; Phone</Badge>
                    </div>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {dupes.slice(0, 4).map((dp) => (
                        <div
                          key={dp.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs"
                        >
                          <div>
                            <strong className="text-[#061229]">{getPatientName(dp)}</strong>{' '}
                            <span className="font-mono text-[10px] font-bold text-blue-700">
                              ({dp.id})
                            </span>
                            <span className="ml-2 text-slate-600">
                              {dp.phone || '—'} · Age {dp.age || '—'} · {dp.bloodGroup || '—'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setModalOpen(false);
                              navigate(`/patients/${dp.id}`);
                            }}
                            className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                          >
                            Open Profile
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
          </div>

          {/* Section 2: Demographics */}
          <div className="space-y-3 rounded-2xl border border-blue-200 bg-white p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-900">
              2. Demographics
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Age"
                type="number"
                min="1"
                max="120"
                required
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
              />
              <Select
                label="Gender"
                required
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                options={['Male', 'Female', 'Other']}
              />
              <Select
                label="Blood Group"
                required
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                options={BLOOD_GROUPS}
              />
            </div>
          </div>

          {/* Section 3: Medical Safety & Address */}
          <div className="space-y-3 rounded-2xl border border-blue-200 bg-white p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-900">
              3. Medical Safety &amp; Address
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Known Allergies (Important for Rx Safety)"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="None / Penicillin / Latex / NSAID"
              />
              <Input
                label="Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Street, City, Pincode"
              />
              <Textarea
                label="Medical History Summary"
                containerClassName="sm:col-span-2"
                rows={3}
                value={form.medicalHistory}
                onChange={(e) => setForm({ ...form, medicalHistory: e.target.value })}
                placeholder="Diabetes, hypertension, heart conditions, ongoing medications..."
              />
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deletePatient(deleteTarget.id)}
        title="Delete Patient Record?"
        description={`Remove ${deleteTarget ? getPatientName(deleteTarget) : ''} (${deleteTarget?.id || ''}) from the active patient registry?`}
        confirmLabel="Delete Patient"
      />
    </div>
  );
}
