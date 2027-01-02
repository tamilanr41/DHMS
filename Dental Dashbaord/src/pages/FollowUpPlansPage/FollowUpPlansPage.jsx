import { useState, useMemo, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Plus,
  Stethoscope,
  Eye,
  Trash2,
  Edit3,
  ClipboardList,
  Clock,
  CheckCircle2,
  IndianRupee,
  ArrowLeft,
  FilePlus2,
  Syringe,
  FileText,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PageHeader,
  Button,
  Badge,
  Modal,
  ConfirmDialog,
  Input,
  Select,
  SearchBar,
  Textarea,
  Avatar,
  EmptyState,
} from '../../components/ui';
import { formatDate, formatTime12h, todayISO } from '../../utils/formatters';

const TREATMENT_PLAN_OPTIONS = [
  'Root Canal Treatment',
  'Root Canal Follow-Up / Obturation',
  'Crown Cementation',
  'Composite Filling Review',
  'Composite Restoration',
  'Scaling & Polishing Sitting 2',
  'Implant Stage-2 / Healing Cap',
  'Ortho Adjustment',
];

const QUANTITY_UNITS = ['ml', 'mg', 'gram'];

const INJECTION_TYPES = [
  'Local Infiltration',
  'Inferior Alveolar Nerve Block',
  'Mental Nerve Block',
  'Intraligamentary',
  'Topical Spray / Gel',
  'Other',
];

const ANAESTHESIA_OPTIONS = [
  '2% Lidocaine with Epinephrine (1:80,000)',
  '2% Lignocaine Plain',
  '4% Articaine with Epinephrine',
  '0.5% Bupivacaine',
  'Benzocaine Topical',
];
const CONSULTATION_OPTIONS = [
  'General Visit',
  'Treatment',
  'Follow-up',
  'Root Canal',
  'Cleaning / Scaling',
  'Extraction',
];

function cleanText(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\bundefined\b/gi, '')
    .replace(/\bnull\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isUnnamedPlaceholder(val) {
  const s = cleanText(val).toLowerCase();
  return !s || s === 'unnamed' || s === 'unnamed patient' || s === 'undefined undefined';
}

function digitsOnly(val) {
  return String(val || '').replace(/\D/g, '');
}

function normalizeStatus(status) {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'follow-up' || s === 'followup' || s === 'follow up') return 'Follow-Up';
  return status || 'Scheduled';
}

function getPatientIdValue(apt, patient) {
  return (
    patient?.patientId ||
    patient?.code ||
    apt?.patientCode ||
    apt?.patientId ||
    apt?.id ||
    '—'
  );
}

function resolvePatientName(apt, patient, patients = [], appointments = []) {
  const directCandidates = [
    apt?.patientName,
    apt?.fullName,
    patient?.name,
    patient?.fullName,
    patient?.patientName,
    patient ? `${patient.firstName || ''} ${patient.lastName || ''}` : '',
  ];

  for (const cand of directCandidates) {
    const cleaned = cleanText(cand);
    if (cleaned && !isUnnamedPlaceholder(cleaned)) return cleaned;
  }

  const pid = cleanText(apt?.patientId || patient?.id || patient?.patientId);
  const pcode = cleanText(apt?.patientCode || patient?.code).toLowerCase();
  const phoneDigits = digitsOnly(
    apt?.phone || apt?.contact || patient?.phone || patient?.contact
  );

  const matchedPatient =
    patient ||
    patients.find((p) => {
      const idMatch = pid && (String(p.id) === pid || String(p.patientId || '') === pid);
      const codeMatch =
        pcode && String(p.code || p.patientId || '').toLowerCase() === pcode;
      return idMatch || codeMatch;
    }) ||
    (phoneDigits
      ? patients.find((p) => digitsOnly(p.phone || p.contact) === phoneDigits)
      : null);

  if (matchedPatient) {
    const regName =
      cleanText(
        matchedPatient.name || matchedPatient.fullName || matchedPatient.patientName
      ) || cleanText(`${matchedPatient.firstName || ''} ${matchedPatient.lastName || ''}`);
    if (regName && !isUnnamedPlaceholder(regName)) return regName;
  }

  const aptId = cleanText(apt?.appointmentId || apt?.aptId);
  const matchedApt =
    (aptId ? appointments.find((a) => String(a.id) === aptId) : null) ||
    (pid ? appointments.find((a) => String(a.patientId) === pid) : null);

  if (matchedApt && matchedApt !== apt) {
    const aptName = cleanText(matchedApt.patientName);
    if (aptName && !isUnnamedPlaceholder(aptName)) return aptName;
  }

  return pid || apt?.patientCode || 'Patient';
}

function isPlanCompleted(plan, apt) {
  if (typeof plan?.completed === 'boolean') return plan.completed;
  const s = String(plan?.status || '').trim().toLowerCase();
  if (['completed', 'done', 'closed'].includes(s)) return true;
  if (['incomplete', 'pending', 'in-progress', 'follow-up', 'followup'].includes(s)) {
    return false;
  }
  return String(apt?.status || '').trim().toLowerCase() === 'completed';
}

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function normalizePlannedSchedules(count, existing = [], defaultTime = '11:30') {
  const safeCount = Math.max(0, Math.min(20, Number(count) || 0));
  return Array.from({ length: safeCount }, (_, i) => {
    const prev = existing[i];
    return {
      id: prev?.id || `SCH-${i + 1}`,
      visitNumber: i + 1,
      date: prev?.date || '',
      time: prev?.time || defaultTime,
      purpose: prev?.purpose || '',
      procedure: prev?.procedure || TREATMENT_PLAN_OPTIONS[0],
      notes: prev?.notes || '',
      status: prev?.status || 'Scheduled',
      recorded: Boolean(prev?.recorded),
    };
  });
}

function getPlanVisitStats(plan) {
  const totalCount = Math.max(0, Number(plan?.plannedVisitsCount ?? 0));
  const schedules = normalizePlannedSchedules(
    totalCount,
    plan?.scheduledVisits ||
      (plan?.plannedDates || []).map((d, i) => ({ date: d, visitNumber: i + 1 })),
    plan?.followUpTime || '11:30'
  );
  const completedCount = schedules.filter(
    (s) => s.recorded || s.status === 'Completed'
  ).length;
  return { schedules, completedCount, totalCount: schedules.length };
}

function isTabletMedicineName(name) {
  const cleaned = cleanText(name);
  if (!cleaned) return false;
  const lower = cleaned.toLowerCase();

  const isAnaesthesiaPreset = ANAESTHESIA_OPTIONS.some(
    (a) => a.toLowerCase() === lower
  );
  if (isAnaesthesiaPreset) return false;

  const nonTabletKeywords = [
    'lidocaine',
    'lignocaine',
    'articaine',
    'bupivacaine',
    'benzocaine',
    'epinephrine',
    'adrenaline',
    'injection',
    'injectable',
    'anaesthesia',
    'anesthesia',
    'spray',
    'gel',
    'syrup',
    'drops',
    'mouthwash',
    'rinse',
    'irrigant',
  ];
  if (nonTabletKeywords.some((k) => lower.includes(k))) return false;

  return true;
}

function formatProcedureWithTooth(plan) {
  const procedureName = cleanText(plan?.treatmentName) || 'Root Canal Treatment';
  const tooth = cleanText(plan?.tooth).replace(/^#/, '');
  if (!tooth || procedureName.toLowerCase().includes(`tooth #${tooth.toLowerCase()}`)) {
    return procedureName;
  }
  return `${procedureName} (Tooth #${tooth})`;
}

function buildPrescriptionPayload(apt, patient, plan, patients = [], appointments = []) {
  const patientName = resolvePatientName(apt, patient, patients, appointments);
  const patientCode = getPatientIdValue(apt, patient);
  const records = Array.isArray(plan?.medicalRecords) ? plan.medicalRecords : [];

  const treatmentGiven = formatProcedureWithTooth(plan);
  const diagnosisText = cleanText(plan?.diagnosis) || '—';

  const seenMeds = new Set();
  const tabletEntries = records
    .map((rec) => {
      const medName = cleanText(rec?.medicine);
      if (!isTabletMedicineName(medName)) return null;
      const key = medName.toLowerCase();
      if (seenMeds.has(key)) return null;
      seenMeds.add(key);

      const qty = [cleanText(rec?.quantityValue), cleanText(rec?.quantityUnit)]
        .filter(Boolean)
        .join(' ');
      return {
        id: rec.id || `TAB-${Date.now()}`,
        name: medName,
        medicine: medName,
        dosage: qty || 'As directed',
        frequency: 'As directed',
        duration: cleanText(rec?.visitLabel) || 'Post-treatment',
        notes: cleanText(rec?.notes) || '',
      };
    })
    .filter(Boolean);

  const medications =
    tabletEntries.length > 0
      ? tabletEntries.map((entry, idx) => ({
          ...entry,
          diagnosis: idx === 0 ? diagnosisText : '—',
        }))
      : [
          {
            id: `RX-ROW-${plan.id}`,
            diagnosis: diagnosisText,
            name: 'No tablets listed.',
            medicine: 'No tablets listed.',
            dosage: '',
            duration: '',
            notes: '',
          },
        ];

  const extraNotes = records
    .map((r) => cleanText(r?.notes))
    .filter(Boolean)
    .join(' ');
  const doctorNotes = [cleanText(plan?.notes), extraNotes].filter(Boolean).join(' ');

  const schedules = Array.isArray(plan?.scheduledVisits) ? plan.scheduledVisits : [];
  const nextVisit = schedules.find(
    (s) => s.status !== 'Completed' && !s.recorded && s.date
  );

  return {
    id: `RX-${plan.id}`,
    sourcePlanId: plan.id,
    appointmentId: apt.id,
    patientId: apt.patientId || patient?.id || '',
    patientCode,
    patientName,
    contact: apt?.phone || apt?.contact || patient?.phone || patient?.contact || '',
    age: apt.age || patient?.age || '',
    patientAge: apt.age || patient?.age || '',
    doctorName: apt.doctorName || 'Doctor',
    date: todayISO(),
    nextAppointmentDate: nextVisit?.date || '',
    nextTreatmentDate: nextVisit?.date || '',
    tooth: plan.tooth || '',
    treatmentGiven,
    treatmentName: treatmentGiven,
    treatmentSelect: treatmentGiven,
    diagnosis: diagnosisText,
    medicines: tabletEntries,
    medications,
    notes: doctorNotes,
    doctorNotes,
    status: isPlanCompleted(plan, apt) ? 'Completed' : 'Pending',
  };
}

export function FollowUpPlansPage() {
  const {
    appointments = [],
    patients = [],
    invoices = [],
    inventory = [],
    updateAppointment,
    updatePatient,
    deleteAppointment,
    addPrescription,
    addInvoice,
    pushToast,
    can,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedAptId, setSelectedAptId] = useState('');
  const [search, setSearch] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [periodMode, setPeriodMode] = useState('all'); // 'all' | 'month' | 'year' | 'range'
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteScheduleTarget, setDeleteScheduleTarget] = useState(null);

  const [activeProfile, setActiveProfile] = useState(null);

  const [editPlanModalOpen, setEditPlanModalOpen] = useState(false);
  const [editPlanForm, setEditPlanForm] = useState({
    tooth: '',
    treatmentName: TREATMENT_PLAN_OPTIONS[0],
    diagnosis: '',
    estCost: '0',
    completedVisitsCount: '0',
    plannedVisitsCount: '1',
    followUpTime: '11:30',
    status: 'Pending',
    notes: '',
    schedules: [],
  });

  const [editVisitModalOpen, setEditVisitModalOpen] = useState(false);
  const [editingVisitIndex, setEditingVisitIndex] = useState(null);
  const [editVisitForm, setEditVisitForm] = useState({
    date: todayISO(),
    time: '11:30',
    purpose: '',
    procedure: TREATMENT_PLAN_OPTIONS[0],
    status: 'Scheduled',
    notes: '',
  });

  const [medicalRecordOpen, setMedicalRecordOpen] = useState(false);
  const [editingMedId, setEditingMedId] = useState(null);

  const [form, setForm] = useState({
    tooth: '14',
    treatmentName: TREATMENT_PLAN_OPTIONS[0],
    diagnosis: '',
    followUpDate: todayISO(),
    followUpTime: '11:30',
    estCost: '7000',
    plannedVisitsSelect: '2',
    customPlannedVisitsCount: '2',
    plannedSchedules: normalizePlannedSchedules(2, [], '11:30'),
    notes: '',
  });

  const [medForm, setMedForm] = useState({
    visitId: '',
    medicine: '',
    anaesthesia: ANAESTHESIA_OPTIONS[0],
    quantityValue: '1.8',
    quantityUnit: 'ml',
    injectionType: INJECTION_TYPES[0],
    customInjectionType: '',
    notes: '',
  });

  useEffect(() => {
    const state = location.state;
    if (!state) return;
    const targetAptId = state.openFollowUpAptId || state.aptId || state.openConsultAptId;
    if (!targetAptId) return;

    const apt = appointments.find((a) => String(a.id) === String(targetAptId));
    if (!apt) return;

    const plans = Array.isArray(apt.treatmentPlans) ? apt.treatmentPlans : [];
    const targetPlan = plans.find((p) => String(p.id) === String(state.planId)) || plans[0];

    if (targetPlan) {
      setActiveProfile({ aptId: apt.id, planId: targetPlan.id });
    } else if (state.openAddPlanModal) {
      setSelectedAptId(apt.id);
      setModalOpen(true);
    }
  }, [location.state, appointments]);

  const medicineSuggestions = useMemo(() => {
    const names = (Array.isArray(inventory) ? inventory : [])
      .map((item) => cleanText(item?.name || item?.itemName || item?.medicineName || item?.title))
      .filter((n) => isTabletMedicineName(n));
    return Array.from(new Set(names));
  }, [inventory]);

  const effectivePlannedCount = useMemo(() => {
    if (form.plannedVisitsSelect === 'Other') {
      return Math.max(1, Math.min(20, Number(form.customPlannedVisitsCount) || 1));
    }
    return Math.max(1, Math.min(20, Number(form.plannedVisitsSelect) || 1));
  }, [form.plannedVisitsSelect, form.customPlannedVisitsCount]);

  const followUpAppointments = useMemo(
    () => appointments.filter((apt) => normalizeStatus(apt.status) === 'Follow-Up'),
    [appointments]
  );

  const followUpDoctors = useMemo(
    () =>
      Array.from(
        new Set(
          followUpAppointments
            .map((a) => a.doctorName)
            .filter(Boolean)
        )
      ),
    [followUpAppointments]
  );

  const filteredFollowUps = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const yearPrefix = String(now.getFullYear());

    return followUpAppointments.filter((apt) => {
      if (doctorFilter && apt.doctorName !== doctorFilter) return false;
      const plans = Array.isArray(apt.treatmentPlans) ? apt.treatmentPlans : [];
      if (statusFilter) {
        const matchesStatus = plans.some(
          (p) => String(p.status || 'Pending').toLowerCase() === statusFilter.toLowerCase()
        ) || String(apt.status || '').toLowerCase() === statusFilter.toLowerCase();
        if (!matchesStatus) return false;
      }
      const d = String(apt.date || '');
      if (periodMode === 'month' && !d.startsWith(monthPrefix)) return false;
      if (periodMode === 'year' && !d.startsWith(yearPrefix)) return false;
      if (periodMode === 'range') {
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
      }
      if (q) {
        const patient = patients.find((p) => String(p.id) === String(apt.patientId));
        const pCode = getPatientIdValue(apt, patient);
        const pName = resolvePatientName(apt, patient, patients, appointments);
        const planNames = plans.map((p) => p.treatmentName || '').join(' ');
        const hay = `${pCode} ${pName} ${apt.doctorName || ''} ${planNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [followUpAppointments, search, doctorFilter, statusFilter, periodMode, fromDate, toDate, patients, appointments]);

  const eligibleAppointments = useMemo(
    () => appointments.filter((apt) => apt.status !== 'Cancelled'),
    [appointments]
  );

  const profileContext = useMemo(() => {
    if (!activeProfile) return null;
    const apt = appointments.find((a) => String(a.id) === String(activeProfile.aptId));
    if (!apt) return null;
    const plans = Array.isArray(apt.treatmentPlans) ? apt.treatmentPlans : [];
    const plan = plans.find((p) => String(p.id) === String(activeProfile.planId)) || plans[0];
    if (!plan) return null;
    const patient = patients.find((p) => String(p.id) === String(apt.patientId));
    return { apt, plan, plans, patient };
  }, [activeProfile, appointments, patients]);

  useEffect(() => {
    if (!profileContext) return;
    const schedules = Array.isArray(profileContext.plan.scheduledVisits)
      ? profileContext.plan.scheduledVisits
      : [];
    setMedForm((prev) => ({
      ...prev,
      visitId: prev.visitId || schedules[0]?.id || '',
    }));
  }, [profileContext]);

  const kpis = useMemo(() => {
    let totalPlans = 0;
    let completedPlans = 0;
    let incompletePlans = 0;
    let planPendingAmount = 0;
    const followUpPatientIds = new Set();

    followUpAppointments.forEach((apt) => {
      if (apt.patientId) followUpPatientIds.add(apt.patientId);
      const plans = Array.isArray(apt.treatmentPlans) ? apt.treatmentPlans : [];
      plans.forEach((plan) => {
        totalPlans += 1;
        const done = isPlanCompleted(plan, apt);
        if (done) completedPlans += 1;
        else incompletePlans += 1;

        const estCost = Number(plan?.estCost ?? plan?.cost ?? 0);
        const paidCost = Number(plan?.paidAmount ?? 0);
        if (String(plan?.paymentStatus || '').toLowerCase() === 'paid') return;
        if (typeof plan?.balanceDue === 'number') {
          planPendingAmount += Math.max(0, plan.balanceDue);
        } else if (!done && estCost > 0) {
          planPendingAmount += Math.max(0, estCost - paidCost);
        }
      });
    });

    const invoicePendingAmount = Array.isArray(invoices)
      ? invoices.reduce((sum, inv) => {
          if (!inv?.patientId || !followUpPatientIds.has(inv.patientId)) return sum;
          const status = String(inv?.status || '').toLowerCase();
          if (status === 'paid' || status === 'cancelled') return sum;
          if (typeof inv?.balanceDue === 'number') return sum + Math.max(0, inv.balanceDue);
          return (
            sum +
            Math.max(
              0,
              Number(inv?.total ?? inv?.amount ?? 0) - Number(inv?.paidAmount ?? inv?.paid ?? 0)
            )
          );
        }, 0)
      : 0;

    return {
      totalPlans,
      incompletePlans,
      completedPlans,
      pendingPayments: invoicePendingAmount > 0 ? invoicePendingAmount : planPendingAmount,
    };
  }, [followUpAppointments, invoices]);

  const kpiCards = [
    {
      label: 'Total Treatment Plans',
      value: kpis.totalPlans,
      hint: `Across ${followUpAppointments.length} follow-up${followUpAppointments.length === 1 ? '' : 's'}`,
      icon: ClipboardList,
      iconBg: 'bg-[#142B4A]/10 text-[#142B4A]',
    },
    {
      label: 'Incomplete Plans',
      value: kpis.incompletePlans,
      hint: 'Pending sitting / review',
      icon: Clock,
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Completed Plans',
      value: kpis.completedPlans,
      hint: 'Finished treatments',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Pending Payments',
      value: formatINR(kpis.pendingPayments),
      hint: 'Unpaid / balance due',
      icon: IndianRupee,
      iconBg: 'bg-rose-50 text-rose-700',
    },
  ];

  const syncPlansToPatient = (apt, updatedPlans) => {
    updateAppointment?.(apt.id, { treatmentPlans: updatedPlans });
    if (apt.patientId) {
      const patient = patients.find((p) => String(p.id) === String(apt.patientId));
      const existing = Array.isArray(patient?.treatmentPlans) ? patient.treatmentPlans : [];
      const map = new Map();
      existing.forEach((p) => map.set(p.id, p));
      updatedPlans.forEach((p) =>
        map.set(p.id, {
          ...p,
          appointmentId: apt.id,
          patientId: apt.patientId,
          updatedAt: new Date().toISOString(),
        })
      );
      updatePatient?.(apt.patientId, { treatmentPlans: Array.from(map.values()) });
    }
  };

  const pushCompletedPlanToPrescription = (apt, patient, plan, openPage = false) => {
    const rx = buildPrescriptionPayload(apt, patient, plan, patients, appointments);

    if (typeof addPrescription === 'function') {
      addPrescription(rx);
    }

    try {
      const raw = localStorage.getItem('dentaflow_prescriptions');
      const list = raw ? JSON.parse(raw) : [];
      const filtered = Array.isArray(list)
        ? list.filter((item) => item?.sourcePlanId !== plan.id && item?.id !== rx.id)
        : [];
      localStorage.setItem('dentaflow_prescriptions', JSON.stringify([rx, ...filtered]));
    } catch {
      // ignore storage errors
    }

    if (apt.patientId) {
      const existingRx = Array.isArray(patient?.prescriptions) ? patient.prescriptions : [];
      const filteredRx = existingRx.filter(
        (item) => item?.sourcePlanId !== plan.id && item?.id !== rx.id
      );
      updatePatient?.(apt.patientId, { prescriptions: [rx, ...filteredRx] });
    }

    if (openPage) {
      navigate('/prescriptions', {
        state: {
          newPrescription: rx,
          prescriptionDetails: rx,
          openPrescriptionModal: true,
          treatmentGiven: rx.treatmentGiven,
          treatmentName: rx.treatmentName,
          sourcePlanId: plan.id,
          patientId: apt.patientId,
        },
      });
    }
  };

  const openEditPlanModal = (plan, apt) => {
    const { schedules, completedCount, totalCount } = getPlanVisitStats(plan);
    setEditPlanForm({
      tooth: String(plan.tooth || '').replace(/^#/, ''),
      treatmentName: plan.treatmentName || TREATMENT_PLAN_OPTIONS[0],
      diagnosis: plan.diagnosis || '',
      estCost: String(plan.estCost ?? 0),
      completedVisitsCount: String(completedCount),
      plannedVisitsCount: String(totalCount),
      followUpTime: plan.followUpTime || '11:30',
      status: isPlanCompleted(plan, apt) ? 'Completed' : 'Pending',
      notes: plan.notes || '',
      schedules,
    });
    setEditPlanModalOpen(true);
  };

  const handleEditPlanVisitCountChange = (val) => {
    const nextCount = Math.max(0, Math.min(20, Number(val) || 0));
    setEditPlanForm((prev) => ({
      ...prev,
      plannedVisitsCount: val,
      schedules: normalizePlannedSchedules(
        nextCount,
        prev.schedules,
        prev.followUpTime || '11:30'
      ),
    }));
  };

  const handleSavePlanEdit = (e) => {
    e.preventDefault();
    if (!profileContext) return;
    const { apt, plan, patient } = profileContext;
    const totalCount = Math.max(0, Math.min(20, Number(editPlanForm.plannedVisitsCount) || 0));
    const completedCount = Math.max(
      0,
      Math.min(totalCount, Number(editPlanForm.completedVisitsCount) || 0)
    );
    const isCompleted = editPlanForm.status === 'Completed';

    const baseSchedules = normalizePlannedSchedules(
      totalCount,
      editPlanForm.schedules || plan.scheduledVisits || [],
      editPlanForm.followUpTime || '11:30'
    );
    const nextSchedules = baseSchedules.map((sv, idx) => {
      const done = isCompleted || idx < completedCount;
      return {
        ...sv,
        visitNumber: idx + 1,
        purpose: cleanText(sv.purpose) || `Planned Sitting ${idx + 1}`,
        procedure: editPlanForm.treatmentName,
        recorded: done,
        status: done ? 'Completed' : 'Scheduled',
      };
    });

    const updatedPlan = {
      ...plan,
      tooth: editPlanForm.tooth.trim() || plan.tooth,
      treatmentName: editPlanForm.treatmentName,
      diagnosis: editPlanForm.diagnosis.trim(),
      estCost: Number(editPlanForm.estCost || 0),
      plannedVisitsCount: totalCount,
      followUpTime: editPlanForm.followUpTime,
      scheduledVisits: nextSchedules,
      plannedDates: nextSchedules.map((s) => s.date),
      status: isCompleted ? 'Completed' : 'Pending',
      completed: isCompleted,
      notes: editPlanForm.notes.trim(),
    };

    const nextPlans = (apt.treatmentPlans || []).map((p) =>
      p.id === plan.id ? updatedPlan : p
    );

    syncPlansToPatient(apt, nextPlans);
    if (isCompleted) {
      pushCompletedPlanToPrescription(apt, patient, updatedPlan, false);
    }
    setEditPlanModalOpen(false);
    pushToast?.('Treatment plan updated.', 'success');
  };

  const openEditScheduledVisitModal = (plan, sv, idx) => {
    setEditingVisitIndex(idx);
    setEditVisitForm({
      date: sv.date || todayISO(),
      time: sv.time || plan.followUpTime || '11:30',
      purpose: sv.purpose || '',
      procedure: sv.procedure || plan.treatmentName || TREATMENT_PLAN_OPTIONS[0],
      status: sv.recorded || sv.status === 'Completed' ? 'Completed' : 'Scheduled',
      notes: sv.notes || '',
    });
    setEditVisitModalOpen(true);
  };

  const handleSaveScheduledVisitEdit = (e) => {
    e.preventDefault();
    if (!profileContext || editingVisitIndex === null) return;
    const { apt, plan } = profileContext;

    const { schedules: currentSchedules } = getPlanVisitStats(plan);
    const isDone = editVisitForm.status === 'Completed';
    const nextSchedules = currentSchedules.map((item, i) =>
      i === editingVisitIndex
        ? {
            ...item,
            date: editVisitForm.date,
            time: editVisitForm.time,
            purpose: editVisitForm.purpose.trim() || `Planned Sitting ${i + 1}`,
            procedure: editVisitForm.procedure,
            status: isDone ? 'Completed' : 'Scheduled',
            recorded: isDone,
            notes: editVisitForm.notes.trim(),
          }
        : item
    );

    const nextPlans = (apt.treatmentPlans || []).map((p) =>
      p.id === plan.id
        ? {
            ...p,
            plannedVisitsCount: nextSchedules.length,
            scheduledVisits: nextSchedules,
            plannedDates: nextSchedules.map((s) => s.date),
          }
        : p
    );

    syncPlansToPatient(apt, nextPlans);
    setEditingVisitIndex(null);
    setEditVisitModalOpen(false);
    pushToast?.('Scheduled visit updated.', 'success');
  };

  const handleConsultClick = (apt) => {
    navigate('/appointments', { state: { openConsultAptId: apt.id } });
  };

  const openPlanModal = (apt) => {
    const target = apt || eligibleAppointments[0];
    setSelectedAptId(target?.id || '');
    setForm({
      tooth: '14',
      treatmentName: TREATMENT_PLAN_OPTIONS[0],
      diagnosis: target?.diagnosis || target?.chiefComplaint || '',
      followUpDate: target?.followUpDate || target?.date || todayISO(),
      followUpTime: target?.time || '11:30',
      estCost: '7000',
      plannedVisitsSelect: '2',
      customPlannedVisitsCount: '2',
      plannedSchedules: normalizePlannedSchedules(2, [], target?.time || '11:30'),
      notes: '',
    });
    setModalOpen(true);
  };

  const handlePlannedSelectChange = (val) => {
    const nextCount =
      val === 'Other'
        ? Math.max(1, Math.min(20, Number(form.customPlannedVisitsCount) || 2))
        : Math.max(1, Math.min(20, Number(val) || 1));

    setForm((prev) => ({
      ...prev,
      plannedVisitsSelect: val,
      plannedSchedules: normalizePlannedSchedules(
        nextCount,
        prev.plannedSchedules,
        prev.followUpTime
      ),
    }));
  };

  const handleCustomPlannedCountChange = (val) => {
    const nextCount = Math.max(1, Math.min(20, Number(val) || 1));
    setForm((prev) => ({
      ...prev,
      customPlannedVisitsCount: val,
      plannedSchedules: normalizePlannedSchedules(
        nextCount,
        prev.plannedSchedules,
        prev.followUpTime
      ),
    }));
  };

  const handleSaveFollowUpPlan = (e) => {
    e.preventDefault();
    const target = appointments.find((a) => a.id === selectedAptId);
    if (!target) return;

    const matchedPatient = patients.find((p) => String(p.id) === String(target.patientId));
    const resolvedName = resolvePatientName(target, matchedPatient, patients, appointments);
    const count = effectivePlannedCount;
    const schedules = normalizePlannedSchedules(
      count,
      form.plannedSchedules,
      form.followUpTime || '11:30'
    ).map((s, idx) => ({
      ...s,
      id: `SCH-${Date.now()}-${idx + 1}`,
      visitNumber: idx + 1,
      purpose: s.purpose.trim() || `Planned Sitting ${idx + 1}`,
      procedure: form.treatmentName,
    }));

    const newPlan = {
      id: `TP-${Date.now()}`,
      tooth: form.tooth.trim() || '14',
      treatmentName: form.treatmentName,
      diagnosis: form.diagnosis.trim() || 'General Evaluation',
      plannedDate: todayISO(),
      followUpDate: schedules[0]?.date || form.followUpDate,
      followUpTime: form.followUpTime,
      estCost: Number(form.estCost || 0),
      plannedVisitsCount: count,
      plannedDates: schedules.map((s) => s.date),
      scheduledVisits: schedules,
      visits: [],
      medicalRecords: [],
      notes: form.notes.trim(),
      status: 'Pending',
      completed: false,
    };

    const existingPlans = Array.isArray(target.treatmentPlans) ? target.treatmentPlans : [];
    const nextPlans = [...existingPlans, newPlan];

    updateAppointment?.(target.id, {
      patientName: resolvedName,
      status: 'Follow-Up',
      followUpDate: schedules[0]?.date || form.followUpDate,
      date: schedules[0]?.date || form.followUpDate,
      time: form.followUpTime,
      treatmentPlans: nextPlans,
    });

    if (target.patientId) {
      const existingPatientPlans = Array.isArray(matchedPatient?.treatmentPlans)
        ? matchedPatient.treatmentPlans
        : [];
      updatePatient?.(target.patientId, {
        treatmentPlans: [...existingPatientPlans, newPlan],
      });
    }

    // Automatically add Treatment Estimate Cost to Invoices & Billing
    if (addInvoice && Number(newPlan.estCost || 0) > 0) {
      addInvoice({
        patientId: target.patientId || '',
        patientName: resolvedName,
        doctorId: target.doctorId || '',
        doctorName: target.doctorName || 'Doctor',
        date: todayISO(),
        items: [
          {
            name: `${newPlan.treatmentName} (Tooth #${newPlan.tooth})`,
            type: 'Treatment',
            qty: 1,
            price: Number(newPlan.estCost),
          },
        ],
        total: Number(newPlan.estCost),
        paid: 0,
        status: 'Pending',
        notes: `Auto-added from Follow-Up Treatment Plan (${newPlan.id})`,
      });
    }

    pushToast?.('Follow-Up treatment plan saved.', 'success');
    setModalOpen(false);
    setActiveProfile({ aptId: target.id, planId: newPlan.id });
  };

  const confirmDeleteScheduledVisit = () => {
    if (!profileContext || !deleteScheduleTarget) return;
    const { apt, plan } = profileContext;
    const idx = deleteScheduleTarget.index;

    const { schedules: currentSchedules } = getPlanVisitStats(plan);
    const nextSchedules = currentSchedules
      .filter((_, i) => i !== idx)
      .map((item, i) => ({ ...item, visitNumber: i + 1 }));

    const nextPlans = (apt.treatmentPlans || []).map((p) =>
      p.id === plan.id
        ? {
            ...p,
            plannedVisitsCount: nextSchedules.length,
            scheduledVisits: nextSchedules,
            plannedDates: nextSchedules.map((s) => s.date),
          }
        : p
    );

    syncPlansToPatient(apt, nextPlans);
    setDeleteScheduleTarget(null);
    pushToast?.('Scheduled visit deleted.', 'success');
  };

  const openNewMedicalRecord = (schedules = []) => {
    setEditingMedId(null);
    setMedForm({
      visitId: schedules[0]?.id || '',
      medicine: '',
      anaesthesia: ANAESTHESIA_OPTIONS[0],
      quantityValue: '1.8',
      quantityUnit: 'ml',
      injectionType: INJECTION_TYPES[0],
      customInjectionType: '',
      notes: '',
    });
    setMedicalRecordOpen(true);
  };

  const openEditMedicalRecord = (rec) => {
    const isStandardInjection = INJECTION_TYPES.includes(rec.injectionType);
    setEditingMedId(rec.id);
    setMedForm({
      visitId: rec.visitId || '',
      medicine: rec.medicine || '',
      anaesthesia: rec.anaesthesia || ANAESTHESIA_OPTIONS[0],
      quantityValue: rec.quantityValue || '1.8',
      quantityUnit: rec.quantityUnit || 'ml',
      injectionType: isStandardInjection ? rec.injectionType : 'Other',
      customInjectionType: isStandardInjection ? '' : rec.injectionType || '',
      notes: rec.notes || '',
    });
    setMedicalRecordOpen(true);
  };

  const handleSaveMedicalRecord = (e) => {
    e.preventDefault();
    if (!profileContext) return;
    const { apt, plan } = profileContext;
    const schedules = Array.isArray(plan.scheduledVisits) ? plan.scheduledVisits : [];
    const selectedSch = schedules.find((s) => s.id === medForm.visitId);
    const resolvedInjectionType =
      medForm.injectionType === 'Other'
        ? medForm.customInjectionType.trim() || 'Other'
        : medForm.injectionType;
    const isGeneralVisit = String(medForm.consultation || 'General Visit') === 'General Visit';
    const chargeAmt = Number(medForm.chargeAmount || 0);

    const existingRecords = Array.isArray(plan.medicalRecords) ? plan.medicalRecords : [];

    const payload = {
      visitId: medForm.visitId || '',
      visitLabel: selectedSch
        ? `Visit #${selectedSch.visitNumber} — ${selectedSch.purpose}`
        : 'General Plan Record',
      consultation: medForm.consultation || 'General Visit',
      medicine: isGeneralVisit ? '' : medForm.medicine.trim(),
      anaesthesia: isGeneralVisit ? '' : medForm.anaesthesia,
      quantityValue: isGeneralVisit ? '' : medForm.quantityValue.trim(),
      quantityUnit: isGeneralVisit ? '' : medForm.quantityUnit,
      injectionType: isGeneralVisit ? '' : resolvedInjectionType,
      chargeAmount: chargeAmt,
      notes: medForm.notes.trim(),
    };

    const nextRecords = editingMedId
      ? existingRecords.map((r) => (r.id === editingMedId ? { ...r, ...payload } : r))
      : [{ id: `MED-${Date.now()}`, createdAt: todayISO(), ...payload }, ...existingRecords];

    const nextPlans = (apt.treatmentPlans || []).map((p) =>
      p.id === plan.id ? { ...p, medicalRecords: nextRecords } : p
    );

    syncPlansToPatient(apt, nextPlans);

    // Automatically add Consultation / Medical Record charge to Invoices & Billing
    if (!editingMedId && addInvoice && chargeAmt > 0) {
      const matchedPat = patients.find((p) => String(p.id) === String(apt.patientId));
      const pName = resolvePatientName(apt, matchedPat, patients, appointments);
      addInvoice({
        patientId: apt.patientId || '',
        patientName: pName,
        doctorId: apt.doctorId || '',
        doctorName: apt.doctorName || 'Doctor',
        date: todayISO(),
        items: [
          {
            name: isGeneralVisit
              ? 'Consultation Fee (General Visit)'
              : `${payload.consultation}${payload.medicine ? ` — ${payload.medicine}` : ''}`,
            type: isGeneralVisit ? 'Consultation' : 'Procedure',
            qty: 1,
            price: chargeAmt,
          },
        ],
        total: chargeAmt,
        paid: 0,
        status: 'Pending',
        notes: `Auto-added from Medical Record (${payload.visitLabel})`,
      });
    }

    setEditingMedId(null);
    setMedicalRecordOpen(false);
    pushToast?.(
      editingMedId
        ? 'Medical record updated.'
        : chargeAmt > 0
        ? `Medical record saved & ₹${chargeAmt} added to Billing.`
        : 'Medical record saved.',
      'success'
    );
  };

  const handleDeleteMedicalRecord = (recId) => {
    if (!profileContext) return;
    const { apt, plan } = profileContext;
    const nextRecords = (plan.medicalRecords || []).filter((r) => r.id !== recId);
    const nextPlans = (apt.treatmentPlans || []).map((p) =>
      p.id === plan.id ? { ...p, medicalRecords: nextRecords } : p
    );
    syncPlansToPatient(apt, nextPlans);
    pushToast?.('Medical record deleted.', 'success');
  };

  const handleMarkPlanCompleted = () => {
    if (!profileContext) return;
    const { apt, plan, patient } = profileContext;
    const completedPlan = { ...plan, completed: true, status: 'Completed' };
    const nextPlans = (apt.treatmentPlans || []).map((p) =>
      p.id === plan.id ? completedPlan : p
    );
    syncPlansToPatient(apt, nextPlans);
    pushCompletedPlanToPrescription(apt, patient, completedPlan, false);
    pushToast?.('Treatment plan completed & synced to Prescription.', 'success');
  };

  const handleSendToPrescription = () => {
    if (!profileContext) return;
    const { apt, plan, patient } = profileContext;
    const completedPlan = { ...plan, completed: true, status: 'Completed' };
    const nextPlans = (apt.treatmentPlans || []).map((p) =>
      p.id === plan.id ? completedPlan : p
    );
    syncPlansToPatient(apt, nextPlans);
    pushCompletedPlanToPrescription(apt, patient, completedPlan, true);
    pushToast?.('Sent to Prescriptions.', 'success');
  };

  const handleDeleteFollowUp = () => {
    if (!deleteTarget) return;
    deleteAppointment?.(deleteTarget.id);
    if (activeProfile?.aptId === deleteTarget.id) {
      setActiveProfile(null);
    }
    setDeleteTarget(null);
    pushToast?.('Follow-up removed.', 'success');
  };

  if (profileContext) {
    const { apt, plan, plans, patient } = profileContext;
    const isCompleted = isPlanCompleted(plan, apt);
    const patientName = resolvePatientName(apt, patient, patients, appointments);
    const patientCode = getPatientIdValue(apt, patient);
    const { schedules, completedCount: completedVisitsCount } = getPlanVisitStats(plan);
    const medicalRecords = Array.isArray(plan.medicalRecords) ? plan.medicalRecords : [];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveProfile(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0B1930]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Follow-Up Table
            </button>
            <h1 className="text-2xl font-bold text-[#0B1930]">
              {patientName} — Treatment Profile
            </h1>
            <p className="text-xs text-[#64748B]">
              {patientCode}
              {patient?.age || apt?.age ? ` · Age: ${patient?.age || apt?.age}` : ''}
              {patient?.bloodGroup ? ` · Blood: ${patient.bloodGroup}` : ''}
              {patient?.phone || apt?.phone ? ` · Phone: ${patient?.phone || apt?.phone}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {plans.length > 1 && (
              <Select
                value={plan.id}
                onChange={(e) => setActiveProfile({ aptId: apt.id, planId: e.target.value })}
                aria-label="Switch Treatment Plan"
              >
                {plans.map((p, i) => (
                  <option key={p.id} value={p.id}>
                    Plan {i + 1}: #{p.tooth} · {p.treatmentName}
                  </option>
                ))}
              </Select>
            )}
            <Button variant="primary" onClick={() => openEditPlanModal(plan, apt)}>
              <Edit3 className="h-4 w-4" /> Edit Plan
            </Button>
            <Button variant="secondary" onClick={() => openNewMedicalRecord(schedules)}>
              <FilePlus2 className="h-4 w-4" /> Medical Record
            </Button>
            <Button
              variant={isCompleted ? 'secondary' : 'soft'}
              onClick={handleMarkPlanCompleted}
              disabled={isCompleted}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isCompleted ? 'Completed' : 'Mark Completed'}
            </Button>
            <Button variant="secondary" onClick={handleSendToPrescription}>
              <FileText className="h-4 w-4" /> Prescription
            </Button>
          </div>
        </div>

        <div className="card-surface grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <p className="text-[11px] font-medium text-[#8492A6]">Tooth Number</p>
            <p className="mt-1 text-base font-bold text-[#0B1930]">#{plan.tooth}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#8492A6]">Procedure Name</p>
            <p className="mt-1 text-sm font-semibold text-[#0B1930]">{plan.treatmentName}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#8492A6]">Diagnosis</p>
            <p className="mt-1 text-sm font-semibold text-[#0B1930]">
              {plan.diagnosis || '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#8492A6]">Estimated Cost</p>
            <p className="mt-1 text-base font-bold text-[#0B1930]">
              {formatINR(plan.estCost)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#8492A6]">Total Visits</p>
            <p className="mt-1 text-sm font-bold text-[#0B1930]">
              {completedVisitsCount} / {schedules.length} visits
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#8492A6]">Status</p>
            <div className="mt-1">
              <Badge variant={isCompleted ? 'success' : 'warning'}>
                {isCompleted ? 'Completed' : 'Pending'}
              </Badge>
            </div>
          </div>
        </div>

        <div className="card-surface space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1930]">
              Scheduled Visits ({schedules.length})
            </h2>
          </div>

          {schedules.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {schedules.map((sv, idx) => {
                const done = sv.recorded || sv.status === 'Completed';
                return (
                  <div
                    key={sv.id || idx}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-4 ${
                      done
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-[#E7ECF2] bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-[#0B1930]">
                        {done && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        )}
                        <span className="truncate">
                          Visit {sv.visitNumber} — {sv.purpose || `Planned Sitting ${sv.visitNumber}`}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#64748B]">
                        Date: {sv.date ? formatDate(sv.date) : 'Not set'} · Time:{' '}
                        {sv.time ? formatTime12h(sv.time) : 'Not set'} ·{' '}
                        <span className={done ? 'font-semibold text-emerald-700' : ''}>
                          {done ? 'Completed' : 'Scheduled'}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditScheduledVisitModal(plan, sv, idx)}
                        className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                        title="Edit Visit"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteScheduleTarget({ index: idx, visit: sv })}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete Visit"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[#8492A6]">
              No scheduled visits yet. Click Edit Plan to set total visits.
            </p>
          )}
        </div>

        <div className="card-surface space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0B1930]">
              <Syringe className="h-4 w-4 text-[#142B4A]" />
              Medical Records ({medicalRecords.length})
            </h2>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openNewMedicalRecord(schedules)}
            >
              <Plus className="h-4 w-4" /> Add Medical Record
            </Button>
          </div>

          {medicalRecords.length > 0 ? (
            <div className="space-y-3">
              {medicalRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-4"
                >
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-[#0B1930]">
                      {rec.visitLabel || 'Medical Record'}
                    </p>
                    <p className="text-xs text-[#475569]">
                      Medicine: <strong>{rec.medicine || '—'}</strong> · Anaesthesia:{' '}
                      <strong>{rec.anaesthesia || '—'}</strong> · Qty:{' '}
                      <strong>
                        {rec.quantityValue || '—'} {rec.quantityUnit || ''}
                      </strong>{' '}
                      · Type: <strong>{rec.injectionType || '—'}</strong>
                    </p>
                    {rec.notes && <p className="text-xs text-[#64748B]">{rec.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditMedicalRecord(rec)}
                      className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-100"
                      title="Edit Medical Record"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMedicalRecord(rec.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-100"
                      title="Delete Medical Record"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#8492A6]">No medical records added yet.</p>
          )}
        </div>

        <Modal
          open={editPlanModalOpen}
          onClose={() => setEditPlanModalOpen(false)}
          title="Edit Treatment Plan"
          size="lg"
        >
          <form onSubmit={handleSavePlanEdit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Tooth Number *"
                value={editPlanForm.tooth}
                onChange={(e) => setEditPlanForm((p) => ({ ...p, tooth: e.target.value }))}
                required
              />
              <Select
                label="Procedure Name"
                value={editPlanForm.treatmentName}
                onChange={(e) =>
                  setEditPlanForm((p) => ({ ...p, treatmentName: e.target.value }))
                }
              >
                {TREATMENT_PLAN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                label="Estimated Cost (INR)"
                value={editPlanForm.estCost}
                onChange={(e) => setEditPlanForm((p) => ({ ...p, estCost: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

            <Input
              label="Diagnosis"
              value={editPlanForm.diagnosis}
              onChange={(e) => setEditPlanForm((p) => ({ ...p, diagnosis: e.target.value }))}
            />

           
             
             <Input
                type="number"
                min="0"
                max="20"
                label="Total Planned Visits"
                value={editPlanForm.plannedVisitsCount}
                onChange={(e) => handleEditPlanVisitCountChange(e.target.value)}
              />
             
              <Select
                label="Status"
                value={editPlanForm.status}
                onChange={(e) => setEditPlanForm((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="Pending">Pending</option>
                <option value="Completed">Completed</option>
              </Select>
            </div>

            {editPlanForm.schedules.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3">
                <p className="text-xs font-semibold text-[#0B1930]">
                  Scheduled Visits ({editPlanForm.schedules.length})
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {editPlanForm.schedules.map((sv, idx) => (
                    <div
                      key={sv.id || idx}
                      className="grid grid-cols-1 gap-2 rounded-lg border border-[#E7ECF2] bg-white p-2.5 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4">
                        <Input
                          type="date"
                          value={sv.date || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditPlanForm((p) => ({
                              ...p,
                              schedules: p.schedules.map((item, i) =>
                                i === idx ? { ...item, date: val } : item
                              ),
                            }));
                          }}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          type="time"
                          value={sv.time || editPlanForm.followUpTime || '11:30'}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditPlanForm((p) => ({
                              ...p,
                              schedules: p.schedules.map((item, i) =>
                                i === idx ? { ...item, time: val } : item
                              ),
                            }));
                          }}
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <Input
                          placeholder={`Planned Sitting ${idx + 1}`}
                          value={sv.purpose || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditPlanForm((p) => ({
                              ...p,
                              schedules: p.schedules.map((item, i) =>
                                i === idx ? { ...item, purpose: val } : item
                              ),
                            }));
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Textarea
              label="Notes"
              rows={2}
              value={editPlanForm.notes}
              onChange={(e) => setEditPlanForm((p) => ({ ...p, notes: e.target.value }))}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditPlanModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={editVisitModalOpen}
          onClose={() => setEditVisitModalOpen(false)}
          title={`Edit Visit ${editingVisitIndex !== null ? editingVisitIndex + 1 : ''}`}
          size="md"
        >
          <form onSubmit={handleSaveScheduledVisitEdit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                type="date"
                label="Visit Date"
                value={editVisitForm.date}
                onChange={(e) => setEditVisitForm((p) => ({ ...p, date: e.target.value }))}
              />
              <Input
                type="time"
                label="Visit Time"
                value={editVisitForm.time}
                onChange={(e) => setEditVisitForm((p) => ({ ...p, time: e.target.value }))}
              />
            </div>

            <Input
              label="Purpose / Sitting Label"
              placeholder="e.g. Planned Sitting 1"
              value={editVisitForm.purpose}
              onChange={(e) => setEditVisitForm((p) => ({ ...p, purpose: e.target.value }))}
              required
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Procedure"
                value={editVisitForm.procedure}
                onChange={(e) => setEditVisitForm((p) => ({ ...p, procedure: e.target.value }))}
              >
                {TREATMENT_PLAN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                
              </Select>
              <Select
                label="Status"
                value={editVisitForm.status}
                onChange={(e) => setEditVisitForm((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="Scheduled">Scheduled</option>
                <option value="Completed">Completed</option>
              </Select>
            </div>

            <Textarea
              label="Visit Notes"
              rows={2}
              value={editVisitForm.notes}
              onChange={(e) => setEditVisitForm((p) => ({ ...p, notes: e.target.value }))}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditVisitModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Visit
              </Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={medicalRecordOpen}
          onClose={() => setMedicalRecordOpen(false)}
          title={editingMedId ? 'Edit Medical Record' : 'Add Medical Record'}
          size="md"
        >
          <form onSubmit={handleSaveMedicalRecord} className="space-y-4">
            <Select
              label="Scheduled Visit"
              value={medForm.visitId}
              onChange={(e) => setMedForm((p) => ({ ...p, visitId: e.target.value }))}
            >
              <option value="">General Plan Record</option>
              {schedules.map((sv) => (
                <option key={sv.id} value={sv.id}>
                  Visit #{sv.visitNumber} — {sv.purpose || `Planned Sitting ${sv.visitNumber}`}
                </option>
              ))}
            </Select>

            <Select
              label="Consultation"
              value={medForm.consultation || 'General Visit'}
              onChange={(e) => {
                const val = e.target.value;
                setMedForm((p) => ({
                  ...p,
                  consultation: val,
                  chargeAmount: p.chargeAmount || (val === 'General Visit' ? '500' : ''),
                }));
              }}
            >
              {CONSULTATION_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>

            {String(medForm.consultation || 'General Visit') !== 'General Visit' && (
              <>
                <Input
                  label="Medicine / Tablet"
                  list="followup-medicine-options"
                  placeholder="e.g. Amoxicillin 500mg"
                  value={medForm.medicine}
                  onChange={(e) => setMedForm((p) => ({ ...p, medicine: e.target.value }))}
                />
                <datalist id="followup-medicine-options">
                  {medicineSuggestions.map((med) => (
                    <option key={med} value={med} />
                  ))}
                </datalist>

                <Select
                  label="Anaesthesia"
                  value={medForm.anaesthesia}
                  onChange={(e) => setMedForm((p) => ({ ...p, anaesthesia: e.target.value }))}
                >
                  {ANAESTHESIA_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </Select>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Quantity"
                    value={medForm.quantityValue}
                    onChange={(e) => setMedForm((p) => ({ ...p, quantityValue: e.target.value }))}
                  />
                  <Select
                    label="Unit"
                    value={medForm.quantityUnit}
                    onChange={(e) => setMedForm((p) => ({ ...p, quantityUnit: e.target.value }))}
                  >
                    {QUANTITY_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </Select>
                </div>

                <Select
                  label="Injection Type"
                  value={medForm.injectionType}
                  onChange={(e) => setMedForm((p) => ({ ...p, injectionType: e.target.value }))}
                >
                  {INJECTION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>

                {medForm.injectionType === 'Other' && (
                  <Input
                    label="Custom Injection Type"
                    placeholder="Enter injection type..."
                    value={medForm.customInjectionType}
                    onChange={(e) =>
                      setMedForm((p) => ({ ...p, customInjectionType: e.target.value }))
                    }
                    required
                  />
                )}
              </>
            )}

            <Input
              label="Consultation / Procedure Fee (₹) — Auto-added to Billing"
              type="number"
              min="0"
              placeholder={String(medForm.consultation || 'General Visit') === 'General Visit' ? '500' : '1500'}
              value={medForm.chargeAmount ?? (String(medForm.consultation || 'General Visit') === 'General Visit' ? '500' : '')}
              onChange={(e) => setMedForm((p) => ({ ...p, chargeAmount: e.target.value }))}
            />

            <Textarea
              label="Notes"
              rows={2}
              value={medForm.notes}
              onChange={(e) => setMedForm((p) => ({ ...p, notes: e.target.value }))}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setMedicalRecordOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                {editingMedId ? 'Update Record' : 'Save Record'}
              </Button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          open={Boolean(deleteScheduleTarget)}
          onClose={() => setDeleteScheduleTarget(null)}
          title="Delete Scheduled Visit?"
          description={`Remove Visit ${
            (deleteScheduleTarget?.index ?? 0) + 1
          } from this treatment plan?`}
          confirmLabel="Delete Visit"
          onCancel={() => setDeleteScheduleTarget(null)}
          onConfirm={confirmDeleteScheduledVisit}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Follow-Up Plans"
        subtitle="Multi-sitting dental treatment plans and scheduled follow-up appointments"
        actions={
          can('appointments', 'add') && (
            <Button variant="primary" onClick={() => openPlanModal(eligibleAppointments[0])}>
              <Plus className="h-4 w-4" /> Add Treatment Plan
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="card-surface flex items-start justify-between p-4"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8492A6]">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[#0B1930]">{card.value}</p>
                <p className="mt-1 text-xs text-[#64748B]">{card.hint}</p>
              </div>
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.iconBg}`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="card-surface flex flex-wrap items-center gap-3 p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search patient, ID, doctor, treatment..."
          className="min-w-[220px] flex-1"
        />
        <Select value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)} containerClassName="w-[180px]">
          <option value="">All Doctors</option>
          {followUpDoctors.map((doc) => (
            <option key={doc} value={doc}>
              {doc}
            </option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} containerClassName="w-[160px]">
          <option value="">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </Select>
        <Select value={periodMode} onChange={(e) => setPeriodMode(e.target.value)} containerClassName="w-[170px]">
          <option value="all">All Time</option>
          <option value="month">This Month</option>
          <option value="year">This Year</option>
          <option value="range">Custom Range</option>
        </Select>
        {periodMode === 'range' && (
          <>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-36" />
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-36" />
          </>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSearch('');
            setDoctorFilter('');
            setStatusFilter('');
            setPeriodMode('all');
            setFromDate('');
            setToDate('');
          }}
        >
          Reset
        </Button>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase tracking-wider text-[#8492A6]">
                <th className="px-4 py-3.5">Patient ID</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Doctor</th>
                <th className="px-4 py-3.5">Treatment Plans</th>
                <th className="px-4 py-3.5">Total Visits</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-sm">
              {filteredFollowUps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-xs text-[#8492A6]">
                    No follow-up plans match your selected filters.
                  </td>
                </tr>
              ) : null}
              {filteredFollowUps.map((apt) => {
                const patient = patients.find((p) => String(p.id) === String(apt.patientId));
                const patientCode = getPatientIdValue(apt, patient);
                const patientName = resolvePatientName(apt, patient, patients, appointments);
                const plans = Array.isArray(apt.treatmentPlans) ? apt.treatmentPlans : [];

                const visitTotals = plans.reduce(
                  (acc, p) => {
                    const stats = getPlanVisitStats(p);
                    acc.completed += stats.completedCount;
                    acc.total += stats.totalCount;
                    return acc;
                  },
                  { completed: 0, total: 0 }
                );

                return (
                  <tr
                    key={apt.id}
                    onClick={() =>
                      plans.length > 0
                        ? setActiveProfile({ aptId: apt.id, planId: plans[0].id })
                        : openPlanModal(apt)
                    }
                    className="cursor-pointer hover:bg-[#F7F9FC]"
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#0B1930]">
                      {patientCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={patientName} size="sm" />
                        <span className="font-semibold text-[#0B1930]">{patientName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {apt.doctorName || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-bold text-[#0B1930]">
                      {plans.length}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#0B1930]">
                      {visitTotals.total > 0
                        ? `${visitTotals.completed} / ${visitTotals.total} visits`
                        : '0 visits'}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="info">Follow-Up</Badge>
                    </td>
                    <td
                      className="px-4 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="xs"
                          variant="soft"
                          onClick={() => handleConsultClick(apt)}
                        >
                          <Stethoscope className="h-3.5 w-3.5" /> Consult
                        </Button>
                        <button
                          type="button"
                          onClick={() =>
                            plans.length > 0
                              ? setActiveProfile({ aptId: apt.id, planId: plans[0].id })
                              : openPlanModal(apt)
                          }
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="View Follow-Up Plan"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {can('appointments', 'delete') && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(apt)}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Delete Follow-Up"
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

        {followUpAppointments.length === 0 && (
          <div className="p-8">
            <EmptyState
              icon={ClipboardList}
              title="No follow-up plans yet"
              description="Mark an appointment as Follow-Up or add a treatment plan."
            />
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Follow-Up Treatment Plan"
        size="lg"
      >
        <form onSubmit={handleSaveFollowUpPlan} className="space-y-4">
          <div className="space-y-3">
            <Select
              label="Select Patient"
              value={selectedAptId}
              onChange={(e) => setSelectedAptId(e.target.value)}
              required
            >
              {eligibleAppointments.map((apt) => {
                const patient = patients.find((p) => String(p.id) === String(apt.patientId));
                const name = resolvePatientName(apt, patient, patients, appointments);
                return (
                  <option key={apt.id} value={apt.id}>
                    {name}
                  </option>
                );
              })}
            </Select>
            {(() => {
              const selApt = eligibleAppointments.find((a) => a.id === selectedAptId);
              const selPat = selApt ? patients.find((p) => String(p.id) === String(selApt.patientId)) : null;
              const selName = selApt ? resolvePatientName(selApt, selPat, patients, appointments) : '—';
              const selCode = selApt ? getPatientIdValue(selApt, selPat) : '—';
              const selDate = selApt?.date ? formatDate(selApt.date) : '—';
              return (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input label="Patient ID" value={selCode} readOnly className="bg-slate-50 font-mono font-bold" />
                  <Input label="Patient Name" value={selName} readOnly className="bg-slate-50 font-semibold" />
                  <Input label="Appointment Date" value={selDate} readOnly className="bg-slate-50" />
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Tooth Number"
              value={form.tooth}
              onChange={(e) => setForm((p) => ({ ...p, tooth: e.target.value }))}
              required
            />
            <Select
              label="Procedure Name"
              value={form.treatmentName}
              onChange={(e) => setForm((p) => ({ ...p, treatmentName: e.target.value }))}
            >
              {TREATMENT_PLAN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
            <Input
              type="number"
              label="Estimated Cost (INR)"
              value={form.estCost}
              onChange={(e) => setForm((p) => ({ ...p, estCost: e.target.value }))}
            />
          </div>

          <Input
            label="Diagnosis"
            placeholder="e.g. Irreversible pulpitis #14"
            value={form.diagnosis}
            onChange={(e) => setForm((p) => ({ ...p, diagnosis: e.target.value }))}
          />

          
            
           
     <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                type="number"
                min="0"
                max="20"
                label="Total Planned Visits"
                value={editPlanForm.plannedVisitsCount}
                onChange={(e) => handleEditPlanVisitCountChange(e.target.value)}
              />
              
              <Select
                label="Status"
                value={editPlanForm.status}
                onChange={(e) => setEditPlanForm((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="Pending">Pending</option>
                <option value="Completed">Completed</option>
              </Select>
            </div>

            {editPlanForm.schedules.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3">
                <p className="text-xs font-semibold text-[#0B1930]">
                  Scheduled Visits ({editPlanForm.schedules.length})
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {editPlanForm.schedules.map((sv, idx) => (
                    <div
                      key={sv.id || idx}
                      className="grid grid-cols-1 gap-2 rounded-lg border border-[#E7ECF2] bg-white p-2.5 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4">
                        <Input
                          type="date"
                          value={sv.date || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditPlanForm((p) => ({
                              ...p,
                              schedules: p.schedules.map((item, i) =>
                                i === idx ? { ...item, date: val } : item
                              ),
                            }));
                          }}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          type="time"
                          value={sv.time || editPlanForm.followUpTime || '11:30'}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditPlanForm((p) => ({
                              ...p,
                              schedules: p.schedules.map((item, i) =>
                                i === idx ? { ...item, time: val } : item
                              ),
                            }));
                          }}
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <Input
                          placeholder={`Planned Sitting ${idx + 1}`}
                          value={sv.purpose || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditPlanForm((p) => ({
                              ...p,
                              schedules: p.schedules.map((item, i) =>
                                i === idx ? { ...item, purpose: val } : item
                              ),
                            }));
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          


          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Treatment Plan
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Follow-Up?"
        description={`Remove follow-up appointment for ${
          deleteTarget
            ? resolvePatientName(deleteTarget, null, patients, appointments)
            : 'this patient'
        }?`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteFollowUp}
      />
    </div>
  );
}

export default FollowUpPlansPage;
