import { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  CheckCircle2,
  Plus,
  Trash2,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Button,
  Badge,
  Avatar,
  Input,
  Select,
  Textarea,
  Modal,
} from '../../components/ui';
import {
  FDI_UPPER_TEETH,
  FDI_LOWER_TEETH,
  TOOTH_CONDITIONS,
} from '../../data/mockData';
import { formatCurrency, formatDate, todayISO } from '../../utils/formatters';

function ToothButton({ number, isUpper, info, selected, onClick }) {
  const condObj = TOOTH_CONDITIONS.find((c) => c.key === info?.condition);
  const fill = condObj ? condObj.bg : '#FFFFFF';
  const stroke = selected ? '#142B4A' : condObj ? condObj.color : '#CFD9E5';
  const badgeColor = condObj?.color || '#CBD5E1';

  return (
    <button
      type="button"
      onClick={() => onClick(number)}
      title={`Tooth #${number}${info?.condition ? ` — ${info.condition}` : ' — Healthy'}`}
      className={`group flex flex-col items-center gap-1 rounded-[12px] p-1.5 transition-all btn-transition ${
        selected ? 'bg-[#EAF6FC] ring-2 ring-[#65B9E8]' : 'hover:bg-[#F7F9FC]'
      }`}
    >
      {isUpper && (
        <span className={`text-[11px] font-bold ${selected ? 'text-[#142B4A]' : 'text-[#5B6B82]'}`}>
          {number}
        </span>
      )}
      <div className="relative">
        <svg viewBox="0 0 36 44" className="h-11 w-9">
          {isUpper ? (
            <path
              d="M9 19c0-5 2.5-15 5-15 2.2 0 2.5 5 4 5s1.8-5 4-5c2.5 0 5 10 5 15 0 4.5 2 7 2 12 0 5.5-4.5 9-7.5 9-2.2 0-2.5-2.5-3.5-2.5S16.7 40 14.5 40C11.5 40 7 36.5 7 31c0-5 2-7.5 2-12Z"
              fill={fill}
              stroke={stroke}
              strokeWidth={selected ? 2.4 : 1.8}
            />
          ) : (
            <path
              d="M9 25c0 5 2.5 15 5 15 2.2 0 2.5-5 4-5s1.8 5 4 5c2.5 0 5-10 5-15 0-4.5 2-7 2-12 0-5.5-4.5-9-7.5-9-2.2 0-2.5 2.5-3.5 2.5S16.7 4 14.5 4C11.5 4 7 7.5 7 13c0 5 2 7.5 2 12Z"
              fill={fill}
              stroke={stroke}
              strokeWidth={selected ? 2.4 : 1.8}
            />
          )}
        </svg>
        {info?.condition && info.condition !== 'Healthy' && (
          <span
            className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full ring-2 ring-white"
            style={{ backgroundColor: badgeColor }}
          />
        )}
      </div>
      {!isUpper && (
        <span className={`text-[11px] font-bold ${selected ? 'text-[#142B4A]' : 'text-[#5B6B82]'}`}>
          {number}
        </span>
      )}
    </button>
  );
}

export function ConsultationPage() {
  const { patientId } = useParams();
  const [searchParams] = useSearchParams();
  const aptId = searchParams.get('apt');
  const navigate = useNavigate();

  const {
    patients,
    appointments,
    dentalRecords,
    saveDentalRecord,
    updateAppointment,
    addPrescription,
    currentUser,
    can,
  } = useApp();

  const patient = patients.find((p) => p.id === patientId) || patients[0];
  const activeApt = appointments.find((a) => a.id === aptId);
  const existing = dentalRecords[patient?.id] || {};

  const [chiefComplaint, setChiefComplaint] = useState(existing.chiefComplaint || '');
  const [clinicalExam, setClinicalExam] = useState(existing.clinicalExam || '');
  const [diagnosis, setDiagnosis] = useState(existing.diagnosis || '');
  const [doctorNotes, setDoctorNotes] = useState(existing.doctorNotes || '');
  const [teeth, setTeeth] = useState(existing.teeth || {});
  const [treatmentPlans, setTreatmentPlans] = useState(existing.treatmentPlans || []);
  const [selectedTooth, setSelectedTooth] = useState(null);

  useEffect(() => {
    const rec = dentalRecords[patient?.id] || {};
    setChiefComplaint(rec.chiefComplaint || '');
    setClinicalExam(rec.clinicalExam || '');
    setDiagnosis(rec.diagnosis || '');
    setDoctorNotes(rec.doctorNotes || '');
    setTeeth(rec.teeth || {});
    setTreatmentPlans(rec.treatmentPlans || []);
    setSelectedTooth(null);
  }, [patient?.id, dentalRecords]);

  const [toothForm, setToothForm] = useState({ condition: 'Healthy', status: 'Planned', notes: '' });

  const [planOpen, setPlanOpen] = useState(false);
  const [planForm, setPlanForm] = useState({
    tooth: '',
    treatment: '',
    diagnosis: '',
    plannedDate: todayISO(),
    status: 'Planned',
    cost: '',
    notes: '',
  });

  const [rxOpen, setRxOpen] = useState(false);
  const [visitMode, setVisitMode] = useState('general'); // 'general' | 'treatment'
  const [showGeneralMeds, setShowGeneralMeds] = useState(false);
  const [rxMeds, setRxMeds] = useState([
    { name: 'Tab. Ibuprofen 400mg', dosage: '1 tab', frequency: 'Twice daily after food', duration: '3 days' },
  ]);
  const [rxNotes, setRxNotes] = useState('');

  const previousVisits = useMemo(
    () => appointments.filter((a) => a.patientId === patient?.id && a.id !== aptId).slice(0, 4),
    [appointments, patient, aptId]
  );

  if (!patient) {
    return (
      <div className="card-surface p-10 text-center">
        <p className="text-sm text-[#8492A6]">No patients available for consultation.</p>
        <Button className="mt-4" onClick={() => navigate('/patients')}>Go to Patients</Button>
      </div>
    );
  }

  const openToothEditor = (num) => {
    const info = teeth[num] || { condition: 'Healthy', status: 'Planned', notes: '' };
    setSelectedTooth(num);
    setToothForm(info);
  };

  const applyToothSave = () => {
    if (!selectedTooth) return;
    setTeeth((prev) => ({
      ...prev,
      [selectedTooth]: { ...toothForm },
    }));
    setSelectedTooth(null);
  };

  const handleAddPlan = (e) => {
    e.preventDefault();
    if (!planForm.treatment.trim()) return;
    setTreatmentPlans((prev) => [
      ...prev,
      {
        id: `TP-${Date.now().toString().slice(-4)}`,
        ...planForm,
        cost: Number(planForm.cost) || 0,
      },
    ]);
    setPlanForm({ tooth: '', treatment: '', diagnosis: '', plannedDate: todayISO(), status: 'Planned', cost: '', notes: '' });
    setPlanOpen(false);
  };

  const updatePlanStatus = (id, status) => {
    setTreatmentPlans((prev) => prev.map((tp) => (tp.id === id ? { ...tp, status } : tp)));
  };

  const handleSaveConsultation = (completeApt = false) => {
    saveDentalRecord(patient.id, {
      chiefComplaint,
      clinicalExam,
      diagnosis,
      doctorNotes,
      teeth,
      treatmentPlans,
    });
    if (completeApt && activeApt) {
      updateAppointment(activeApt.id, { status: 'Completed' });
      navigate('/appointments');
    }
  };

  const handleSaveRx = () => {
    addPrescription({
      patientId: patient.id,
      doctorId: currentUser?.id,
      appointmentId: activeApt?.id || '',
      diagnosis: diagnosis || 'Dental Consultation',
      treatmentDetails: treatmentPlans.map((t) => t.treatment).join(', '),
      medicines: rxMeds.filter((m) => m.name.trim()),
      notes: rxNotes,
    });
    setRxOpen(false);
  };

  const totalEstimate = treatmentPlans.reduce((s, tp) => s + Number(tp.cost || 0), 0);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B6B82] hover:text-[#142B4A]"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {can('prescriptions', 'add') && (
            <Button variant="secondary" size="sm" onClick={() => setRxOpen(true)}>
              <FileText className="h-4 w-4" /> Create Prescription
            </Button>
          )}
          <Button variant="soft" size="sm" onClick={() => handleSaveConsultation(false)}>
            <Save className="h-4 w-4" /> Save Consultation
          </Button>
          {activeApt && (
            <Button variant="success" size="sm" onClick={() => handleSaveConsultation(true)}>
              <CheckCircle2 className="h-4 w-4" /> Complete Appointment
            </Button>
          )}
        </div>
      </div>

      {/* Patient Banner */}
      <div className="card-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar name={patient.name} color="#142B4A" size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#0B1930]">{patient.name}</h1>
                <Badge variant="info">{patient.id}</Badge>
                <Badge variant="neutral">{patient.bloodGroup}</Badge>
              </div>
              <p className="text-xs text-[#8492A6]">
                {patient.age} yrs · {patient.gender} · {patient.phone}
                {activeApt && ` · Appointment: ${activeApt.id} (${activeApt.type})`}
              </p>
            </div>
          </div>
          {patient.allergies && patient.allergies !== 'None' && (
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F7CFD2] bg-[#FDEEEF] px-3.5 py-1.5 text-xs font-semibold text-[#C84349]">
              <AlertTriangle className="h-4 w-4" /> Allergy Alert: {patient.allergies}
            </div>
          )}
        </div>
      </div>

      {/* Interactive 32-Tooth FDI Dental Chart */}
      <div className="card-surface p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-[#0B1930]">Interactive Dental Chart (FDI)</h2>
            <p className="text-xs text-[#8492A6]">Click any tooth to record condition, treatment status, and clinical notes.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {TOOTH_CONDITIONS.map((c) => (
              <span
                key={c.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E7ECF2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5B6B82]"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                {c.key}
              </span>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[780px] rounded-[16px] border border-[#E7ECF2] bg-[#F7F9FC]/70 p-5 space-y-5">
            <div>
              <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#8492A6]">
                Upper Arch (Maxillary)
              </p>
              <div className="flex items-center justify-center gap-1">
                {FDI_UPPER_TEETH.slice(0, 8).map((n) => (
                  <ToothButton key={n} number={n} isUpper info={teeth[n]} selected={selectedTooth === n} onClick={openToothEditor} />
                ))}
                <div className="mx-1.5 h-16 w-[2px] rounded-full bg-[#D5DFE9]" />
                {FDI_UPPER_TEETH.slice(8).map((n) => (
                  <ToothButton key={n} number={n} isUpper info={teeth[n]} selected={selectedTooth === n} onClick={openToothEditor} />
                ))}
              </div>
            </div>

            <div className="border-t border-dashed border-[#D5DFE9]" />

            <div>
              <div className="flex items-center justify-center gap-1">
                {FDI_LOWER_TEETH.slice(0, 8).map((n) => (
                  <ToothButton key={n} number={n} isUpper={false} info={teeth[n]} selected={selectedTooth === n} onClick={openToothEditor} />
                ))}
                <div className="mx-1.5 h-16 w-[2px] rounded-full bg-[#D5DFE9]" />
                {FDI_LOWER_TEETH.slice(8).map((n) => (
                  <ToothButton key={n} number={n} isUpper={false} info={teeth[n]} selected={selectedTooth === n} onClick={openToothEditor} />
                ))}
              </div>
              <p className="mt-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#8492A6]">
                Lower Arch (Mandibular)
              </p>
            </div>
          </div>
        </div>

        {/* Charted Teeth Summary */}
        {Object.keys(teeth).length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {Object.entries(teeth).map(([num, info]) => {
              const cond = TOOTH_CONDITIONS.find((c) => c.key === info.condition);
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => openToothEditor(Number(num))}
                  className="inline-flex items-center gap-2 rounded-[10px] border border-[#E7ECF2] bg-white px-3 py-1.5 text-xs hover:border-[#65B9E8]"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cond?.color || '#8492A6' }} />
                  <strong className="text-[#0B1930]">#{num}</strong>
                  <span className="text-[#5B6B82]">{info.condition}</span>
                  <Badge variant="neutral">{info.status}</Badge>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Clinical Notes + Previous Visits */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="card-surface p-5 space-y-4 lg:col-span-8">
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Clinical Examination & Diagnosis</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Textarea label="Chief Complaint" value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} placeholder="Patient's main dental concern..." />
            <Textarea label="Clinical Examination" value={clinicalExam} onChange={(e) => setClinicalExam(e.target.value)} placeholder="Intraoral findings, percussion, mobility..." />
            <Input label="Diagnosis" containerClassName="sm:col-span-2" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="Primary dental diagnosis..." />
            <Textarea label="Doctor Notes" containerClassName="sm:col-span-2" rows={3} value={doctorNotes} onChange={(e) => setDoctorNotes(e.target.value)} placeholder="Post-op instructions, precautions, next sitting plan..." />
          </div>
        </div>

        <div className="card-surface p-5 space-y-4 lg:col-span-4">
          <h3 className="text-[16px] font-semibold text-[#0B1930]">Medical History & Visits</h3>
          <div className="rounded-[12px] bg-[#F7F9FC] p-3 text-xs text-[#172B4D]">
            <p className="font-semibold text-[#8492A6] uppercase mb-1">Medical History</p>
            {patient.medicalHistory || 'None recorded'}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase text-[#8492A6]">Previous Dental Visits</p>
            {previousVisits.map((v) => (
              <div key={v.id} className="rounded-[11px] border border-[#E7ECF2] p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0B1930]">{v.type}</span>
                  <Badge variant="neutral">{v.status}</Badge>
                </div>
                <p className="mt-0.5 text-[#8492A6]">{formatDate(v.date)} · {v.doctorName}</p>
              </div>
            ))}
            {previousVisits.length === 0 && <p className="text-xs text-[#8492A6]">First recorded visit.</p>}
          </div>
        </div>
      </div>

      {/* Treatment Plan Table */}
      <div className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7ECF2] px-5 py-4">
          <div>
            <h3 className="text-[16px] font-semibold text-[#0B1930]">Treatment Plan</h3>
            <p className="text-xs text-[#8492A6]">Estimated Total: <strong className="text-[#142B4A]">{formatCurrency(totalEstimate)}</strong></p>
          </div>
          <Button variant="primary" size="sm" onClick={() => setPlanOpen(true)}>
            <Plus className="h-4 w-4" /> Add Treatment
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                <th className="px-5 py-3">Tooth #</th>
                <th className="px-4 py-3">Treatment Name</th>
                <th className="px-4 py-3">Diagnosis</th>
                <th className="px-4 py-3">Planned Date</th>
                <th className="px-4 py-3">Est. Cost</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Notes / Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {treatmentPlans.map((tp) => (
                <tr key={tp.id} className="hover:bg-[#F7F9FC]">
                  <td className="px-5 py-3 font-bold text-[#142B4A]">#{tp.tooth || '—'}</td>
                  <td className="px-4 py-3 font-semibold text-[#0B1930]">{tp.treatment}</td>
                  <td className="px-4 py-3 text-[#5B6B82]">{tp.diagnosis || '—'}</td>
                  <td className="px-4 py-3 text-[#5B6B82]">{formatDate(tp.plannedDate)}</td>
                  <td className="px-4 py-3 font-medium">{formatCurrency(tp.cost)}</td>
                  <td className="px-4 py-3">
                    <select
                      value={tp.status}
                      onChange={(e) => updatePlanStatus(tp.id, e.target.value)}
                      className="rounded-full border border-[#E7ECF2] bg-white px-2.5 py-1 text-xs font-medium text-[#172B4D]"
                    >
                      <option>Planned</option>
                      <option>In Progress</option>
                      <option>Completed</option>
                      <option>Cancelled</option>
                    </select>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <span className="max-w-[140px] truncate text-xs text-[#8492A6]">{tp.notes}</span>
                      <button
                        type="button"
                        onClick={() => setTreatmentPlans((prev) => prev.filter((item) => item.id !== tp.id))}
                        className="rounded-lg p-1 text-[#E56B70] hover:bg-[#FDEEEF]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {treatmentPlans.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-[#8492A6]">
                    No treatments planned yet. Click &ldquo;Add Treatment&rdquo; to create a plan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tooth Editor Modal */}
      <Modal
        open={Boolean(selectedTooth)}
        onClose={() => setSelectedTooth(null)}
        title={`Tooth #${selectedTooth} — Record Condition`}
        subtitle="Select clinical condition, status, and tooth-specific notes."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelectedTooth(null)}>Cancel</Button>
            <Button variant="primary" onClick={applyToothSave}>Update Tooth</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Condition"
            value={toothForm.condition}
            onChange={(e) => setToothForm({ ...toothForm, condition: e.target.value })}
            options={TOOTH_CONDITIONS.map((c) => c.key)}
          />
          <Select
            label="Treatment Status"
            value={toothForm.status}
            onChange={(e) => setToothForm({ ...toothForm, status: e.target.value })}
            options={['Planned', 'In Progress', 'Completed', 'Cancelled']}
          />
          <Textarea
            label="Tooth Notes"
            value={toothForm.notes}
            onChange={(e) => setToothForm({ ...toothForm, notes: e.target.value })}
            placeholder="e.g., Mesial caries extending to dentin..."
          />
        </div>
      </Modal>

      {/* Add Treatment Plan Modal */}
      <Modal
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        title="Add Treatment Plan Item"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPlanOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleAddPlan}>Add to Plan</Button>
          </>
        }
      >
        <form onSubmit={handleAddPlan} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Tooth Number" placeholder="e.g., 16" value={planForm.tooth} onChange={(e) => setPlanForm({ ...planForm, tooth: e.target.value })} />
          <Input label="Treatment Name" required placeholder="e.g., Zirconia Crown" value={planForm.treatment} onChange={(e) => setPlanForm({ ...planForm, treatment: e.target.value })} />
          <Input label="Diagnosis" value={planForm.diagnosis} onChange={(e) => setPlanForm({ ...planForm, diagnosis: e.target.value })} />
          <Input label="Planned Date" type="date" value={planForm.plannedDate} onChange={(e) => setPlanForm({ ...planForm, plannedDate: e.target.value })} />
          <Select label="Status" value={planForm.status} onChange={(e) => setPlanForm({ ...planForm, status: e.target.value })} options={['Planned', 'In Progress', 'Completed', 'Cancelled']} />
          <Input label="Estimated Cost (₹)" type="number" value={planForm.cost} onChange={(e) => setPlanForm({ ...planForm, cost: e.target.value })} />
          <Textarea label="Notes" containerClassName="sm:col-span-2" value={planForm.notes} onChange={(e) => setPlanForm({ ...planForm, notes: e.target.value })} />
        </form>
      </Modal>

      {/* Quick Consultation / Prescription Modal */}
      <Modal
        open={rxOpen}
        onClose={() => setRxOpen(false)}
        title={visitMode === 'general' ? 'General Visit Notes' : 'Quick Prescription & Treatment'}
        subtitle={`For ${patient.name} (${patient.id})`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRxOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveRx}>
              {visitMode === 'general' && !showGeneralMeds ? 'Save Visit Notes' : 'Save Prescription'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Visit Type Switcher: General Visit hides medicine/quantity/unit/injection by default */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setVisitMode('general');
                setShowGeneralMeds(false);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                visitMode === 'general'
                  ? 'bg-white text-[#061229] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              General Visit (Notes Only)
            </button>
            <button
              type="button"
              onClick={() => {
                setVisitMode('treatment');
                setShowGeneralMeds(true);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                visitMode === 'treatment'
                  ? 'bg-white text-[#061229] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Treatment / Procedure
            </button>
          </div>

          <Textarea
            label="Clinical / Consultation Notes"
            placeholder="Write checkup observations, patient complaint, oral hygiene advice..."
            value={rxNotes}
            onChange={(e) => setRxNotes(e.target.value)}
          />

          {visitMode === 'general' && !showGeneralMeds ? (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
              <span className="text-xs font-medium text-slate-600">
                Medicine, anesthesia, quantity &amp; unit fields are hidden for General Visits.
              </span>
              <Button size="xs" variant="soft" onClick={() => setShowGeneralMeds(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Medicine (Optional)
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {rxMeds.map((m, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 rounded-[12px] border border-[#E7ECF2] p-3 sm:grid-cols-12">
                  <Input containerClassName="sm:col-span-4" placeholder="Medicine name" value={m.name} onChange={(e) => {
                    const next = [...rxMeds]; next[idx].name = e.target.value; setRxMeds(next);
                  }} />
                  <Input containerClassName="sm:col-span-2" placeholder="Qty / Dosage" value={m.dosage} onChange={(e) => {
                    const next = [...rxMeds]; next[idx].dosage = e.target.value; setRxMeds(next);
                  }} />
                  <Input containerClassName="sm:col-span-3" placeholder="Frequency" value={m.frequency} onChange={(e) => {
                    const next = [...rxMeds]; next[idx].frequency = e.target.value; setRxMeds(next);
                  }} />
                  <Input containerClassName="sm:col-span-2" placeholder="Duration" value={m.duration} onChange={(e) => {
                    const next = [...rxMeds]; next[idx].duration = e.target.value; setRxMeds(next);
                  }} />
                  <button
                    type="button"
                    onClick={() => setRxMeds((prev) => prev.filter((_, i) => i !== idx))}
                    className="flex items-center justify-center rounded-lg text-[#E56B70] hover:bg-[#FDEEEF]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Button size="xs" variant="soft" onClick={() => setRxMeds([...rxMeds, { name: '', dosage: '1 tab', frequency: 'Twice daily', duration: '5 days' }])}>
                  <Plus className="h-3.5 w-3.5" /> Add Medicine
                </Button>
                {visitMode === 'general' && (
                  <Button size="xs" variant="ghost" onClick={() => setShowGeneralMeds(false)}>
                    Hide Medicines
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
