import { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Eye, Edit3, Trash2, Users, ArrowUpDown } from 'lucide-react';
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

  useEffect(() => {
    if (searchParams.get('new') === '1' && can('patients', 'add')) {
      openAdd();
      setSearchParams({});
    }
  }, [searchParams]);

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
    }
    if (sortBy === 'visits') {
      list.sort((a, b) => (Number(b.totalVisits) || 0) - (Number(a.totalVisits) || 0));
    }
    if (sortBy === 'age') {
      list.sort((a, b) => (Number(a.age) || 0) - (Number(b.age) || 0));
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

      {/* Add / Edit Patient Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Patient — ${editing.id}` : 'Register New Patient'}
        subtitle="Historical clinical and billing records are always preserved."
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
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {error && (
            <div className="sm:col-span-2 rounded-[10px] bg-[#FDEEEF] p-2.5 text-xs text-[#C84349]">
              {error}
            </div>
          )}
          <Input
            label="First Name"
            required
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
          />
          <Input
            label="Last Name"
            value={form.lastName}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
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
          />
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
          <Input
            label="Known Allergies"
            value={form.allergies}
            onChange={(e) => setForm({ ...form, allergies: e.target.value })}
            placeholder="None / Penicillin / Latex"
          />
          <Input
            label="Address"
            containerClassName="sm:col-span-2"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <Textarea
            label="Medical History Summary"
            containerClassName="sm:col-span-2"
            value={form.medicalHistory}
            onChange={(e) => setForm({ ...form, medicalHistory: e.target.value })}
            placeholder="Diabetes, hypertension, ongoing medications..."
          />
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
