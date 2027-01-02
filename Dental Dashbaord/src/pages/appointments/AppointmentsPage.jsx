import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import {
  Plus,
  Minus,
  Calendar as CalendarIcon,
  List,
  Eye,
  Edit3,
  XCircle,
  MessageCircle,
  Stethoscope,
  ChevronLeft,
  ChevronRight,
  Clock,
  CalendarCheck,
  CalendarX2,
  ArrowLeft,
  FileText,
  Save,
  CheckCircle2,
  Trash2,
  Upload,
  Image as ImageIcon,
  Ban,
  FlaskConical,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PageHeader,
  Button,
  Badge,
  Modal,
  Input,
  Select,
  Textarea,
  SearchBar,
  ConfirmDialog,
  Avatar,
  EmptyState,
} from '../../components/ui';
import { ShareModal } from '../../components/modals/ShareModal';
import { ReportExportMenu } from '../../components/ui/ReportExportMenu';
import { APPOINTMENT_STATUSES, APPOINTMENT_TYPES } from '../../data/mockData';
import { formatDate, formatTime12h, todayISO } from '../../utils/formatters';

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30',
];

const OTHER_VISIT_TYPES = ['General Visit', 'Medical'];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const DURATIONS = [15, 30, 45, 60];
const YES_NO_OPTIONS = ['No', 'Yes'];

const COMMON_SURGERIES = [
  'Appendectomy',
  'Cesarean Section',
  'Gallbladder Removal',
  'Cardiac Surgery',
  'Orthopedic / Fracture Surgery',
  'Wisdom Tooth Extraction',
  'Tonsillectomy',
];

export const CHIEF_COMPLAINTS = [
  'Toothache / Severe Pain',
  'Bleeding / Sensitive Gums',
  'Broken / Chipped Tooth',
  'Cleaning & Polishing (Scaling)',
  'Cavity / Food Lodgement',
  'Root Canal Consultation',
  'Missing Teeth / Dental Implants',
  'Teeth Alignment / Braces / Aligners',
  'Wisdom Tooth Pain / Swelling',
  'Cosmetic / Smile Makeover',
  'Routine Dental Health Checkup',
  'Other',
];

const TOOTH_CONDITIONS = [
  { key: 'Healthy', label: 'Healthy', color: '#24A47F', status: 'Completed', treatment: 'Routine Checkup & Polishing', estCost: 0 },
  { key: 'Caries', label: 'Caries (Decay)', color: '#E56B70', status: 'In Progress', treatment: 'Composite Restoration', estCost: 2200 },
  { key: 'Filling', label: 'Filling', color: '#3B82F6', status: 'Completed', treatment: 'Composite Filling Review', estCost: 1500 },
  { key: 'Root Canal', label: 'Root Canal', color: '#F59E0B', status: 'In Progress', treatment: 'Root Canal Treatment (RCT)', estCost: 6500 },
  { key: 'Crown', label: 'Crown', color: '#142B4A', status: 'Completed', treatment: 'Crown Cementation', estCost: 5500 },
  { key: 'Missing', label: 'Missing', color: '#94A3B8', status: 'Completed', treatment: 'Dental Implant Stage-1', estCost: 25000 },
  { key: 'Impacted', label: 'Impacted', color: '#8B5CF6', status: 'In Progress', treatment: 'Tooth Extraction', estCost: 3000 },
  { key: 'Fractured', label: 'Fractured', color: '#EC4899', status: 'In Progress', treatment: 'Composite Restoration', estCost: 2800 },
  { key: 'Root Stump', label: 'Root Stump', color: '#78716C', status: 'In Progress', treatment: 'Tooth Extraction', estCost: 2000 },
  { key: 'Mobility', label: 'Mobility', color: '#06B6D4', status: 'In Progress', treatment: 'Scaling & Polishing', estCost: 1800 },
];

const TREATMENT_OPTIONS = [
  'Root Canal Treatment',
  'Root Canal Follow-Up / Obturation',
  'Composite Restoration',
  'Root Canal Treatment (RCT)',
  'Crown Cementation',
  'Scaling & Polishing',
  'Dental Implant Stage-1',
  'Dental Implant Stage-2',
  'Tooth Extraction',
  'Add Treatment',
];

const XRAY_TYPES = [
  'IOPA (Intraoral Periapical)',
  'OPG (Orthopantomogram)',
  'CBCT',
  'Bitewing X-Ray',
  'Occlusal X-Ray',
  'Other',
];

const EXTRA_ORAL_OPTIONS = {
  facialSymmetry: ['Normal', 'Abnormal'],
  tmj: ['Normal', 'Pain / Clicking', 'Restricted Movement'],
  lymphNodes: ['Normal', 'Tender / Enlarged'],
  facialSwelling: ['Present', 'Absent'],
};

const INTRA_ORAL_OPTIONS = {
  teethCondition: ['Normal', 'Caries', 'Broken / Missing', 'Tender'],
  gumCondition: ['Healthy', 'Gingivitis', 'Bleeding'],
  toothMobility: ['Normal', 'Grade I', 'Grade II', 'Grade III'],
  softTissue: ['Normal', 'Abnormal'],
  oralHygiene: ['Good', 'Fair', 'Poor'],
};

const MIN_ARCH_TEETH = 1;
const MAX_ARCH_TEETH = 48;

function clampArchCount(val, fallback = 20) {
  const num = Number(val);
  if (Number.isNaN(num)) return fallback;
  return Math.min(MAX_ARCH_TEETH, Math.max(MIN_ARCH_TEETH, Math.round(num)));
}

function getDentitionBadge(upperCount, lowerCount) {
  const total = clampArchCount(upperCount, 20) + clampArchCount(lowerCount, 20);
  if (total <= 20) return { label: 'Child', variant: 'warning' };
  if (total <= 32) return { label: 'Adult', variant: 'info' };
  return { label: 'Adult (Extended)', variant: 'success' };
}

function normalizePlannedSchedules(count, existing = [], defaultTime = '10:30') {
  const safeCount = Math.max(1, Math.min(20, Number(count) || 1));
  return Array.from({ length: safeCount }, (_, i) => {
    const prev = existing[i];
    return {
      id: prev?.id || `SCH-${i + 1}`,
      visitNumber: i + 1,
      date: prev?.date || '',
      time: prev?.time || defaultTime,
      purpose: prev?.purpose || '',
      status: prev?.status || 'Scheduled',
      recorded: Boolean(prev?.recorded),
    };
  });
}

function parseSurgeries(val) {
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  if (
    typeof val === 'string' &&
    val.trim() &&
    val.trim().toLowerCase() !== 'no' &&
    val.trim().toLowerCase() !== 'yes'
  ) {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function cleanText(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\bundefined\b/gi, '')
    .replace(/\bnull\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatAmPm(val) {
  const raw = cleanText(val);
  if (!raw) return '—';
  if (/\b(am|pm)\b/i.test(raw)) return raw.toUpperCase();
  const formatted = cleanText(formatTime12h?.(raw));
  if (formatted && /\b(am|pm)\b/i.test(formatted)) return formatted.toUpperCase();
  const match = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return formatted || raw;
  const hour24 = Number(match[1]);
  const mins = match[2];
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${mins} ${period}`;
}

function isUnnamedPlaceholder(val) {
  const s = cleanText(val).toLowerCase();
  return !s || s === 'unnamed' || s === 'unnamed patient' || s === 'undefined undefined';
}

function getPatientName(patient) {
  if (!patient) return '';
  const direct = cleanText(patient.name || patient.fullName || patient.patientName);
  if (direct && !isUnnamedPlaceholder(direct)) return direct;
  const combined = cleanText(`${patient.firstName || ''} ${patient.lastName || ''}`);
  return isUnnamedPlaceholder(combined) ? '' : combined;
}

function getPatientIdLabel(patient) {
  return cleanText(patient?.patientId || patient?.code || patient?.id);
}

function getPatientPhoneLabel(patient) {
  return cleanText(patient?.phone || patient?.contact);
}

function digitsOnly(val) {
  return String(val || '').replace(/\D/g, '');
}

function normalizeYesNo(val, fallback = 'No') {
  if (val === true || val === 'Yes' || val === 'yes') return 'Yes';
  if (val === false || val === 'No' || val === 'no') return 'No';
  if (typeof val === 'string' && val.trim().length > 0 && val.trim().toLowerCase() !== 'no') {
    return 'Yes';
  }
  return fallback;
}

function getToothKind(index, total) {
  if (!total) return 'molar';
  const center = (total - 1) / 2;
  const dist = Math.abs(index - center);
  if (dist <= 1.5) return 'incisor';
  if (dist <= 2.6) return 'canine';
  if (dist <= 4.6) return 'premolar';
  return 'molar';
}

function ToothSvg({ color = '#94A3B8', filled = false, flip = false, kind = 'molar', condition = '' }) {
  const isMissing = condition === 'Missing';
  const isRCT = condition === 'Root Canal';
  const isCrown = condition === 'Crown';
  const isCaries = condition === 'Caries';
  const isFractured = condition === 'Fractured';
  const gradId = `enamel-${kind}-${filled ? 'f' : 'n'}-${flip ? 'l' : 'u'}`;

  // Crown + Root anatomical paths (oriented as Upper tooth; lower arch flips vertically)
  const paths = {
    molar:
      'M8 3 C4 3 2.5 6.8 2.8 11.8 C3.1 16.2 5.2 19.2 6 23.5 C6.7 27.6 6.2 38.5 9.2 39 C11.4 39.3 12.2 31.2 13.8 28.4 C14.6 27 15.2 37.5 16.2 37.5 C17.2 37.5 17.8 27 18.6 28.4 C20.2 31.2 21 39.3 23.2 39 C26.2 38.5 25.7 27.6 26.4 23.5 C27.2 19.2 29.3 16.2 29.6 11.8 C29.9 6.8 28.4 3 24.4 3 C21.2 3 19.2 5.8 16.2 5.8 C13.2 5.8 11.2 3 8 3 Z',
    premolar:
      'M9.5 3.5 C5.8 3.5 4.2 7.2 4.6 12.2 C5 16.6 7.4 19.5 8.6 23.8 C10 28.8 10.6 38.8 13.3 38.8 C15 38.8 15.6 32.5 16.2 32.5 C16.8 32.5 17.4 38.8 19.1 38.8 C21.8 38.8 22.4 28.8 23.8 23.8 C25 19.5 27.4 16.6 27.8 12.2 C28.2 7.2 26.6 3.5 22.9 3.5 C19.8 3.5 18.4 6 16.2 6 C14 6 12.6 3.5 9.5 3.5 Z',
    canine:
      'M16.2 2.2 C11.8 3.2 7.8 7.5 7.6 13.2 C7.4 17.4 9.5 20.6 10.8 25.2 C12.3 30.8 13.6 39.5 16.2 39.5 C18.8 39.5 20.1 30.8 21.6 25.2 C22.9 20.6 25 17.4 24.8 13.2 C24.6 7.5 20.6 3.2 16.2 2.2 Z',
    incisor:
      'M9.8 4 C7.2 4 6.2 6.8 6.4 11.8 C6.6 16.8 8.4 20.2 9.8 25.2 C11.4 30.8 13 38.8 16.2 38.8 C19.4 38.8 21 30.8 22.6 25.2 C24 20.2 25.8 16.8 26 11.8 C26.2 6.8 25.2 4 22.6 4 C19.6 4 18 4.8 16.2 4.8 C14.4 4.8 12.8 4 9.8 4 Z',
  };

  const shape = paths[kind] || paths.molar;
  const stroke = filled ? color : '#64748b';

  return (
    <svg
      viewBox="0 0 32 42"
      className={`h-11 w-8 sm:h-12 sm:w-9 drop-shadow-[0_2px_3px_rgba(15,23,42,0.14)] transition-transform duration-150 group-hover:scale-110 ${
        flip ? 'rotate-180' : ''
      } ${isMissing ? 'opacity-40' : ''}`}
      fill="none"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={filled ? `${color}45` : '#ffffff'} />
          <stop offset="55%" stopColor={filled ? `${color}28` : '#f8fafc'} />
          <stop offset="100%" stopColor={filled ? `${color}55` : '#e2e8f0'} />
        </linearGradient>
      </defs>

      {/* Main anatomical tooth */}
      <path
        d={shape}
        fill={`url(#${gradId})`}
        stroke={stroke}
        strokeWidth={filled ? '1.9' : '1.35'}
        strokeLinejoin="round"
        strokeDasharray={isMissing ? '2.5 2' : undefined}
      />

      {/* Enamel glossy specular highlight on crown */}
      {!isMissing && (
        <ellipse cx="12.2" cy="9.5" rx="2.4" ry="3.4" fill="#ffffff" fillOpacity={filled ? '0.45' : '0.85'} />
      )}

      {/* Condition-specific clinical overlays */}
      {isCaries && !isMissing && (
        <circle cx="16.2" cy="10.2" r="3.2" fill="#dc2626" fillOpacity="0.85" />
      )}

      {isRCT && !isMissing && (
        <g stroke="#f59e0b" strokeWidth="1.7" strokeLinecap="round">
          <path d="M16.2 12 L16.2 21" />
          <path d="M13 20 L10.5 34" />
          <path d="M19.4 20 L21.9 34" />
        </g>
      )}

      {isCrown && !isMissing && (
        <path
          d="M5.5 14 Q16.2 17.2 27 14"
          stroke="#d97706"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {isFractured && !isMissing && (
        <path
          d="M11 4 L15 11 L13 14 L18 19"
          stroke="#be185d"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}

      {isMissing && (
        <g stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round">
          <line x1="7" y1="7" x2="25" y2="33" />
          <line x1="25" y1="7" x2="7" y2="33" />
        </g>
      )}
    </svg>
  );
}

export function AppointmentsPage() {
  const {
    appointments = [],
    patients = [],
    staff = [],
    invoices = [],
    currentUser,
    currentClinic,
    globalSearch = '',
    addAppointment,
    updateAppointment,
    addPatient,
    updatePatient,
    addInvoice,
    pushToast,
    can,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const branches = currentClinic?.branches || [];

  const doctors = useMemo(
    () => staff.filter((s) => s.role === 'doctor' && s.status === 'Active'),
    [staff]
  );

  const [viewMode, setViewMode] = useState('list');
  const [calView, setCalView] = useState('week');
  const [anchorDate, setAnchorDate] = useState(todayISO());

  const [search, setSearch] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [periodMode, setPeriodMode] = useState('all'); // 'all' | 'month' | 'year' | 'range'
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [filterDoctor, setFilterDoctor] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterBranch, setFilterBranch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [onlyThisMonthScheduled, setOnlyThisMonthScheduled] = useState(false);

  const [snackbarMessage, setSnackbarMessage] = useState('');
  const snackbarTimerRef = useRef(null);

  // Route alerts into the Top Navbar Notification Bell (no bottom snackbar popup!)
  const showSnackbar = useCallback(
    (msg) => {
      pushToast?.(msg, 'success', 'Appointments');
    },
    [pushToast]
  );

  useEffect(() => {
    return () => {
      if (snackbarTimerRef.current) clearTimeout(snackbarTimerRef.current);
    };
  }, []);

  const [formOpen, setFormOpen] = useState(false);
  const [editingApt, setEditingApt] = useState(null);
  const [detailApt, setDetailApt] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('Patient rescheduled');
  const [cancelCustomNote, setCancelCustomNote] = useState('');
  const [shareState, setShareState] = useState({ open: false, apt: null });
  const [newNote, setNewNote] = useState('');

  const [consultAptId, setConsultAptId] = useState(null);
  const [openToothPopover, setOpenToothPopover] = useState(null);
  const odontogramRef = useRef(null);

  const [editingPlanId, setEditingPlanId] = useState(null);

  const [consultState, setConsultState] = useState({
    medicalRecord: {
      previousDentalVisit: 'No',
      takingMedications: 'No',
      majorSurgery: 'No',
      surgeries: [],
      chiefComplaint: '',
      complaintDetails: '',
    },
    chiefComplaint: CHIEF_COMPLAINTS[0],
    customChiefComplaint: '',
    clinicalExam: '',
    diagnosis: '',
    doctorNotes: '',
    upperCount: 20,
    lowerCount: 20,
    activeCondition: 'Caries (Decay)',
    toothMap: {},
    treatmentPlans: [],
    hasXray: 'No',
    xrayType: XRAY_TYPES[0],
    customXrayType: '',
    xrayFiles: [],
    extraOral: {
      facialSymmetry: 'Normal',
      tmj: 'Normal',
      lymphNodes: 'Normal',
      facialSwelling: 'Absent',
      notes: '',
    },
    intraOral: {
      teethCondition: 'Normal',
      gumCondition: 'Healthy',
      toothMobility: 'Normal',
      softTissue: 'Normal',
      oralHygiene: 'Good',
      notes: '',
    },
  });

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planForm, setPlanForm] = useState({
    appointmentId: '',
    tooth: '14',
    treatmentName: TREATMENT_OPTIONS[0],
    customTreatmentName: '',
    diagnosis: '',
    estCost: '7000',
    status: 'Follow-Up',
    plannedVisitsSelect: '2',
    customPlannedVisitsCount: '2',
    followUpTime: '10:30',
    plannedSchedules: normalizePlannedSchedules(2, [], '10:30'),
    notes: '',
  });

  const [, setSlotDropdownOpen] = useState(false);
  const slotBoxRef = useRef(null);

  const [form, setForm] = useState({
    category: 'Patient',
    patientId: '',
    patientCode: '',
    patientName: '',
    contact: '',
    age: '',
    bloodGroup: '',
    doctorId: '',
    branch: '',
    date: todayISO(),
    time: '11:30',
    duration: 30,
    type: APPOINTMENT_TYPES[0],
    status: 'Scheduled',
    previousDentalVisit: 'No',
    majorSurgery: 'No',
    surgeries: [],
    takingMedications: 'No',
    chiefComplaint: CHIEF_COMPLAINTS[0],
    customChiefComplaint: '',
    complaintDetails: '',
  });
  const [formCustomSurgery, setFormCustomSurgery] = useState('');
  const [formError, setFormError] = useState('');

  const today = todayISO();
  const currentMonthPrefix = today.slice(0, 7);

  const resolveRowPatient = useCallback(
    (apt) => {
      if (!apt) return null;
      if (apt.patientId) {
        const byId = patients.find((p) => p.id === apt.patientId);
        if (byId) return byId;
      }
      const aptDigits = digitsOnly(apt.contact);
      if (aptDigits) {
        return patients.find((p) => digitsOnly(getPatientPhoneLabel(p)) === aptDigits) || null;
      }
      return null;
    },
    [patients]
  );

  const resolveRowPatientName = useCallback(
    (apt) => {
      const aptName = cleanText(apt?.patientName);
      if (aptName && !isUnnamedPlaceholder(aptName)) return aptName;
      const matched = resolveRowPatient(apt);
      const matchedName = getPatientName(matched);
      if (matchedName) return matchedName;
      return 'Unnamed Patient';
    },
    [resolveRowPatient]
  );

  const consultApt = useMemo(
    () => (consultAptId ? appointments.find((a) => a.id === consultAptId) || null : null),
    [appointments, consultAptId]
  );

  const consultPatient = useMemo(
    () => (consultApt ? resolveRowPatient(consultApt) : null),
    [consultApt, resolveRowPatient]
  );

  const upperTeeth = useMemo(
    () => Array.from({ length: clampArchCount(consultState.upperCount) }, (_, i) => i + 1),
    [consultState.upperCount]
  );

  const lowerTeeth = useMemo(() => {
    const up = clampArchCount(consultState.upperCount);
    const low = clampArchCount(consultState.lowerCount);
    return Array.from({ length: low }, (_, i) => up + i + 1);
  }, [consultState.upperCount, consultState.lowerCount]);

  const dentitionBadge = useMemo(
    () => getDentitionBadge(consultState.upperCount, consultState.lowerCount),
    [consultState.upperCount, consultState.lowerCount]
  );

  const effectivePlannedVisitsCount = useMemo(() => {
    if (planForm.plannedVisitsSelect === 'Other') {
      return Math.max(1, Math.min(20, Number(planForm.customPlannedVisitsCount) || 1));
    }
    return Math.max(1, Math.min(20, Number(planForm.plannedVisitsSelect) || 1));
  }, [planForm.plannedVisitsSelect, planForm.customPlannedVisitsCount]);

  const kpiStats = useMemo(() => {
    const total = appointments.length;
    const todayCount = appointments.filter((a) => a.date === today).length;
    const cancelledCount = appointments.filter((a) => a.status === 'Cancelled').length;
    const scheduledThisMonthCount = appointments.filter(
      (a) => a.status === 'Scheduled' && String(a.date || '').startsWith(currentMonthPrefix)
    ).length;

    return { total, todayCount, cancelledCount, scheduledThisMonthCount };
  }, [appointments, today, currentMonthPrefix]);

  const bookedSlotsMap = useMemo(() => {
    const map = new Map();
    appointments.forEach((apt) => {
      if (editingApt && apt.id === editingApt.id) return;
      if (apt.status === 'Cancelled') return;
      if (apt.date !== form.date) return;
      if (form.doctorId && apt.doctorId && apt.doctorId !== form.doctorId) return;
      map.set(apt.time, apt);
    });
    return map;
  }, [appointments, editingApt, form.date, form.doctorId]);

  const [xrayPreview, setXrayPreview] = useState(null);
  const [forceNewPatient, setForceNewPatient] = useState(false);

  const isPastTimeSlot = useCallback((dateVal, slotHHMM) => {
    const todayStr = todayISO();
    if (!dateVal) return false;
    if (dateVal < todayStr) return true;
    if (dateVal > todayStr) return false;
    const [h, m] = String(slotHHMM || '00:00').split(':').map(Number);
    const now = new Date();
    return h * 60 + (m || 0) <= now.getHours() * 60 + now.getMinutes();
  }, []);

  const pickFirstAvailableSlot = useCallback(
    (dateVal, doctorVal, preferred = '11:30') => {
      const taken = new Set(
        appointments
          .filter(
            (a) =>
              a.status !== 'Cancelled' &&
              a.date === dateVal &&
              (!doctorVal || a.doctorId === doctorVal)
          )
          .map((a) => a.time)
      );
      if (!taken.has(preferred) && !isPastTimeSlot(dateVal, preferred)) return preferred;
      return (
        TIME_SLOTS.find((s) => !taken.has(s) && !isPastTimeSlot(dateVal, s)) ||
        TIME_SLOTS.find((s) => !taken.has(s)) ||
        preferred
      );
    },
    [appointments, isPastTimeSlot]
  );

  const openNewModal = useCallback(
    (presetDate) => {
      const targetDate = presetDate || todayISO();
      const firstDoctor = doctors[0]?.id || '';
      setEditingApt(null);
      setFormCustomSurgery('');
      setForm({
        category: 'Patient',
        patientId: '',
        patientCode: '',
        patientName: '',
        contact: '',
        age: '',
        bloodGroup: 'B+',
        doctorId: firstDoctor,
        branch: branches[0]?.name || '',
        date: targetDate,
        time: pickFirstAvailableSlot(targetDate, firstDoctor, '11:30'),
        duration: 30,
        type: APPOINTMENT_TYPES[0],
        status: 'Scheduled',
        previousDentalVisit: 'No',
        majorSurgery: 'No',
        surgeries: [],
        takingMedications: 'No',
        chiefComplaint: CHIEF_COMPLAINTS[0],
        customChiefComplaint: '',
        complaintDetails: '',
      });
      setSlotDropdownOpen(false);
      setFormError('');
      setFormOpen(true);
    },
    [doctors, branches, pickFirstAvailableSlot]
  );

  // Patient-scoped medical record (read-only inside consultation; diagnosis & clinical exam stay manual)
  const openConsultationView = useCallback(
    (apt) => {
      const matched = resolveRowPatient(apt);
      const med = {
        ...(apt.patientId && matched?.id === apt.patientId ? matched?.medicalHistory || {} : {}),
        ...(apt.medicalHistory || {}),
      };

      const prevDental = normalizeYesNo(apt.previousDentalVisit ?? med.previousDentalVisit, 'No');
      const meds = normalizeYesNo(apt.takingMedications ?? med.takingMedications, 'No');
      const surgeries = parseSurgeries(
        apt.surgeries ?? med.surgeries ?? apt.majorSurgery ?? med.majorSurgery
      );
      const majorSurg =
        surgeries.length > 0
          ? 'Yes'
          : normalizeYesNo(apt.majorSurgery ?? med.majorSurgery, 'No');

      const storedComplaint = apt.chiefComplaint || med.chiefComplaint || CHIEF_COMPLAINTS[0];
      const isStdComplaint = CHIEF_COMPLAINTS.includes(storedComplaint);
      const storedXrayType = apt.xrayType || XRAY_TYPES[0];
      const isStandardXray = XRAY_TYPES.includes(storedXrayType);

      setConsultAptId(apt.id);
      setOpenToothPopover(null);
      setConsultState({
        medicalRecord: {
          previousDentalVisit: prevDental,
          takingMedications: meds,
          majorSurgery: majorSurg,
          surgeries,
          chiefComplaint: storedComplaint,
          complaintDetails: apt.complaintDetails ?? med.complaintDetails ?? '',
        },
        chiefComplaint: isStdComplaint ? storedComplaint : 'Other',
        customChiefComplaint: isStdComplaint ? '' : storedComplaint,
        clinicalExam: apt.clinicalExam || '',
        diagnosis: apt.diagnosis || '',
        doctorNotes: apt.doctorNotes || '',
        upperCount: clampArchCount(apt.upperToothCount, 20),
        lowerCount: clampArchCount(apt.lowerToothCount, 20),
        activeCondition: 'Caries (Decay)',
        toothMap: apt.toothConditions || {},
        treatmentPlans: Array.isArray(apt.treatmentPlans) ? apt.treatmentPlans : [],
        hasXray: normalizeYesNo(apt.hasXray, 'No'),
        xrayType: isStandardXray ? storedXrayType : 'Other',
        customXrayType: isStandardXray ? '' : storedXrayType,
        xrayFiles: Array.isArray(apt.xrayFiles) ? apt.xrayFiles : [],
        extraOral: {
          facialSymmetry: apt.extraOral?.facialSymmetry || 'Normal',
          tmj: apt.extraOral?.tmj || 'Normal',
          lymphNodes: apt.extraOral?.lymphNodes || 'Normal',
          facialSwelling: apt.extraOral?.facialSwelling || 'Absent',
          notes: apt.extraOral?.notes || '',
        },
        intraOral: {
          teethCondition: apt.intraOral?.teethCondition || 'Normal',
          gumCondition: apt.intraOral?.gumCondition || 'Healthy',
          toothMobility: apt.intraOral?.toothMobility || 'Normal',
          softTissue: apt.intraOral?.softTissue || 'Normal',
          oralHygiene: apt.intraOral?.oralHygiene || 'Good',
          notes: apt.intraOral?.notes || '',
        },
      });
    },
    [resolveRowPatient]
  );

  useEffect(() => {
    const targetId = location.state?.openConsultAptId;
    if (!targetId || !appointments.length) return;
    const found = appointments.find((a) => a.id === targetId);
    if (found) {
      openConsultationView(found);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, appointments, navigate, openConsultationView]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && can?.('appointments', 'add')) {
      openNewModal();
      setSearchParams({});
    }
  }, [searchParams, can, openNewModal, setSearchParams]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (slotBoxRef.current && !slotBoxRef.current.contains(e.target)) {
        setSlotDropdownOpen(false);
      }
      if (odontogramRef.current && !odontogramRef.current.contains(e.target)) {
        setOpenToothPopover(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const openEditModal = (apt) => {
    const matched = resolveRowPatient(apt);
    const matchedName = getPatientName(matched);
    const cat = apt.category || apt.patientCategory || (matched ? 'Patient' : 'Others');
    const resolvedName = !isUnnamedPlaceholder(apt.patientName)
      ? cleanText(apt.patientName)
      : matchedName;
    const medHist = {
      ...(apt.patientId && matched?.id === apt.patientId ? matched?.medicalHistory || {} : {}),
      ...(apt.medicalHistory || {}),
    };
    const surgeries = parseSurgeries(
      apt.surgeries ?? medHist.surgeries ?? apt.majorSurgery ?? medHist.majorSurgery
    );
    const storedComplaint = apt.chiefComplaint || medHist.chiefComplaint || CHIEF_COMPLAINTS[0];
    const isStdComplaint = CHIEF_COMPLAINTS.includes(storedComplaint);

    setEditingApt(apt);
    setFormCustomSurgery('');
    setForm({
      category: cat,
      patientId: apt.patientId || matched?.id || '',
      patientCode: matched ? getPatientIdLabel(matched) : cleanText(apt.patientCode),
      patientName: resolvedName,
      contact: cleanText(apt.contact) || (matched ? getPatientPhoneLabel(matched) : ''),
      age: apt.age || matched?.age ? String(apt.age || matched?.age) : '',
      bloodGroup: apt.bloodGroup || matched?.bloodGroup || '',
      doctorId: apt.doctorId || doctors[0]?.id || '',
      branch: apt.branch || branches[0]?.name || '',
      date: apt.date || todayISO(),
      time: apt.time || '11:30',
      duration: apt.duration || 30,
      type:
        cat === 'Others'
          ? OTHER_VISIT_TYPES.includes(apt.type)
            ? apt.type
            : OTHER_VISIT_TYPES[0]
          : apt.type || APPOINTMENT_TYPES[0],
      status: apt.status || 'Scheduled',
      previousDentalVisit: normalizeYesNo(apt.previousDentalVisit ?? medHist.previousDentalVisit, 'No'),
      majorSurgery:
        surgeries.length > 0
          ? 'Yes'
          : normalizeYesNo(apt.majorSurgery ?? medHist.majorSurgery, 'No'),
      surgeries,
      takingMedications: normalizeYesNo(apt.takingMedications ?? medHist.takingMedications, 'No'),
      chiefComplaint: isStdComplaint ? storedComplaint : 'Other',
      customChiefComplaint: isStdComplaint ? '' : storedComplaint,
      complaintDetails: apt.complaintDetails || medHist.complaintDetails || '',
    });
    setSlotDropdownOpen(false);
    setFormError('');
    setForceNewPatient(false);
    setFormOpen(true);
  };

  const handleIdentifierChange = (val) => {
    const cleaned = val.trim().toLowerCase();
    const valDigits = digitsOnly(val);
    // Only auto-link by EXACT Patient ID (PAT-xxx) or exact 10+ digit phone number.
    // NEVER auto-link purely by name — two different patients can share the same name!
    const matched =
      form.category === 'Patient' && !forceNewPatient
        ? patients.find((p) => {
            const code = getPatientIdLabel(p).toLowerCase();
            const phoneDigits = digitsOnly(getPatientPhoneLabel(p));
            return (
              (code && code === cleaned) ||
              (valDigits.length >= 10 && phoneDigits && phoneDigits === valDigits)
            );
          })
        : null;

    if (matched) {
      const medHist = matched.medicalHistory || {};
      const matchedName = getPatientName(matched);
      const surgeries = parseSurgeries(medHist.surgeries ?? medHist.majorSurgery);
      setForm((prev) => ({
        ...prev,
        patientId: matched.id,
        patientCode: getPatientIdLabel(matched),
        patientName: matchedName || prev.patientName,
        contact: getPatientPhoneLabel(matched) || prev.contact,
        age: matched.age ? String(matched.age) : prev.age,
        bloodGroup: matched.bloodGroup || prev.bloodGroup,
        previousDentalVisit: normalizeYesNo(medHist.previousDentalVisit, prev.previousDentalVisit),
        majorSurgery:
          surgeries.length > 0 ? 'Yes' : normalizeYesNo(medHist.majorSurgery, prev.majorSurgery),
        surgeries,
        takingMedications: normalizeYesNo(medHist.takingMedications, prev.takingMedications),
        chiefComplaint: medHist.chiefComplaint || prev.chiefComplaint,
        complaintDetails: medHist.complaintDetails || prev.complaintDetails,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        patientId: '',
        patientCode: /^pat[-_ ]?\d+/i.test(val.trim()) ? val.trim() : '',
        patientName: val,
      }));
    }
  };

  const toggleFormSurgery = (item) => {
    setForm((prev) => {
      const exists = prev.surgeries.includes(item);
      const next = exists ? prev.surgeries.filter((s) => s !== item) : [...prev.surgeries, item];
      return { ...prev, surgeries: next };
    });
  };

  const addFormCustomSurgery = () => {
    const val = formCustomSurgery.trim();
    if (!val) return;
    setForm((prev) => ({
      ...prev,
      surgeries: prev.surgeries.includes(val) ? prev.surgeries : [...prev.surgeries, val],
    }));
    setFormCustomSurgery('');
  };

  const handleSave = (e) => {
    e.preventDefault();
    const resolvedName = cleanText(form.patientName);
    if (isUnnamedPlaceholder(resolvedName) || !form.doctorId || !form.date || !form.time) {
      setFormError('Patient Name, Consulting Doctor, Date, and Time are required.');
      return;
    }

    if (bookedSlotsMap.has(form.time)) {
      const bookedApt = bookedSlotsMap.get(form.time);
      const bookedBy = resolveRowPatientName(bookedApt);
      setFormError(
        `${formatAmPm(form.time)} is already booked for ${bookedBy}. Please choose another slot.`
      );
      return;
    }

    if (!editingApt && isPastTimeSlot(form.date, form.time)) {
      setFormError(
        `${formatAmPm(form.time)} is in the past. Please choose an upcoming time slot after current time.`
      );
      return;
    }

    const resolvedChiefComplaint =
      form.chiefComplaint === 'Other'
        ? form.customChiefComplaint.trim() || 'Other'
        : form.chiefComplaint;

    const surgeries = form.majorSurgery === 'Yes' ? form.surgeries : [];
    const numericAge = form.age !== '' ? Number(form.age) : undefined;
    const isChild = numericAge !== undefined && !Number.isNaN(numericAge) && numericAge <= 12;

    const medicalHistoryPayload = {
      previousDentalVisit: form.previousDentalVisit,
      majorSurgery: form.majorSurgery,
      surgeries,
      takingMedications: form.takingMedications,
      chiefComplaint: resolvedChiefComplaint,
      complaintDetails: form.complaintDetails.trim(),
    };

    let resolvedPatientId = form.patientId;
    let resolvedPatientCode = form.patientCode;
    let resolvedPatientRecord = patients.find((p) => p.id === form.patientId) || null;
    const normalizedPhone = cleanText(form.contact);
    const doctorObj = doctors.find((d) => d.id === form.doctorId);

    if (form.category === 'Patient') {
      // NEVER merge two different people purely by matching name!
      // Match only via explicit selection (Use Existing), exact Patient ID, or exact 10+ digit phone.
      const existingPatient = forceNewPatient
        ? null
        : resolvedPatientRecord ||
          patients.find((p) => {
            const code = getPatientIdLabel(p).toLowerCase();
            const phoneDigits = digitsOnly(getPatientPhoneLabel(p));
            const formDigits = digitsOnly(normalizedPhone);
            return (
              (resolvedPatientCode && code === resolvedPatientCode.toLowerCase()) ||
              (formDigits.length >= 10 && phoneDigits === formDigits)
            );
          });

      const patientData = {
        name: resolvedName,
        patientName: resolvedName,
        phone: normalizedPhone,
        contact: normalizedPhone,
        age: numericAge,
        bloodGroup: form.bloodGroup || undefined,
        medicalHistory: medicalHistoryPayload,
        source: 'Appointment',
      };

      if (existingPatient) {
        resolvedPatientId = existingPatient.id;
        resolvedPatientCode = getPatientIdLabel(existingPatient);
        resolvedPatientRecord = {
          ...existingPatient,
          ...patientData,
          name: resolvedName,
          age: numericAge ?? existingPatient.age,
          bloodGroup: form.bloodGroup || existingPatient.bloodGroup,
          medicalHistory: {
            ...(existingPatient.medicalHistory || {}),
            ...medicalHistoryPayload,
          },
        };
        updatePatient?.(existingPatient.id, resolvedPatientRecord);
      } else if (typeof addPatient === 'function') {
        const created = addPatient(patientData);
        if (created?.id) {
          resolvedPatientId = created.id;
          resolvedPatientCode = getPatientIdLabel(created);
          resolvedPatientRecord = created;
        }
      }
    }

    const summaryNote = [
      `Chief Complaint: ${resolvedChiefComplaint}`,
      form.complaintDetails.trim() ? `Details: ${form.complaintDetails.trim()}` : '',
      `Prev Dental Visit: ${form.previousDentalVisit} | Major Surgery: ${form.majorSurgery}${
        surgeries.length ? ` (${surgeries.join(', ')})` : ''
      } | Medications: ${form.takingMedications}`,
    ]
      .filter(Boolean)
      .join(' • ');

    const payload = {
      ...form,
      doctorName: doctorObj?.name || editingApt?.doctorName || '',
      patientId: form.category === 'Patient' ? resolvedPatientId : '',
      patientCode: form.category === 'Patient' ? resolvedPatientCode : '',
      patientName: resolvedName,
      contact: normalizedPhone,
      age: numericAge ?? '',
      dentitionType: numericAge !== undefined ? (isChild ? 'child' : 'adult') : 'adult',
      bloodGroup: form.bloodGroup || '',
      duration: Number(form.duration) || 30,
      previousDentalVisit: form.previousDentalVisit,
      majorSurgery: form.majorSurgery,
      surgeries,
      takingMedications: form.takingMedications,
      chiefComplaint: resolvedChiefComplaint,
      complaintDetails: form.complaintDetails.trim(),
      medicalHistory: medicalHistoryPayload,
      notes: summaryNote,
      category: form.category,
      patientCategory: form.category,
      syncToPatientRecords: form.category === 'Patient',
    };

    if (editingApt) {
      updateAppointment?.(editingApt.id, payload);
      if (consultAptId === editingApt.id) {
        setConsultState((prev) => ({
          ...prev,
          medicalRecord: medicalHistoryPayload,
          chiefComplaint: CHIEF_COMPLAINTS.includes(resolvedChiefComplaint)
            ? resolvedChiefComplaint
            : 'Other',
          customChiefComplaint: CHIEF_COMPLAINTS.includes(resolvedChiefComplaint)
            ? ''
            : resolvedChiefComplaint,
        }));
      }
      setFormOpen(false);
      showSnackbar('Updated appointment');
      return;
    }

    const createdApt = addAppointment?.(payload);
    if (form.status === 'Follow-Up' && createdApt?.id) {
      updateAppointment?.(createdApt.id, {
        status: 'Follow-Up',
        treatmentPlans: [],
        medicalHistory: resolvedPatientRecord?.medicalHistory ?? medicalHistoryPayload,
      });
      setFormOpen(false);
      navigate('/follow-ups', {
        state: {
          openFollowUpAptId: createdApt.id,
          patientId: resolvedPatientId,
          openAddPlanModal: true,
        },
      });
      return;
    }
    setFormOpen(false);
    showSnackbar('Appointment saved');
  };

  const resolvedConsultComplaint =
    consultState.chiefComplaint === 'Other'
      ? consultState.customChiefComplaint.trim() || 'Other'
      : consultState.chiefComplaint;

  const resolvedXrayType =
    consultState.hasXray === 'Yes'
      ? consultState.xrayType === 'Other'
        ? consultState.customXrayType.trim() || 'Other'
        : consultState.xrayType
      : '';

  const persistConsult = (statusOverride) => {
    if (!consultApt) return;
    const medPayload = {
      ...(consultApt.patientId && consultPatient?.id === consultApt.patientId
        ? consultPatient?.medicalHistory || {}
        : {}),
      ...consultState.medicalRecord,
      chiefComplaint: resolvedConsultComplaint,
    };

    updateAppointment?.(consultApt.id, {
      status: statusOverride || consultApt.status,
      chiefComplaint: resolvedConsultComplaint,
      clinicalExam: consultState.clinicalExam,
      diagnosis: consultState.diagnosis,
      doctorNotes: consultState.doctorNotes,
      upperToothCount: consultState.upperCount,
      lowerToothCount: consultState.lowerCount,
      toothConditions: consultState.toothMap,
      treatmentPlans: consultState.treatmentPlans,
      hasXray: consultState.hasXray,
      xrayType: resolvedXrayType,
      xrayFiles: consultState.xrayFiles || [],
      extraOral: consultState.extraOral,
      intraOral: consultState.intraOral,
      medicalHistory: medPayload,
    });

    if (consultPatient?.id && consultApt.patientId === consultPatient.id) {
      updatePatient?.(consultPatient.id, { medicalHistory: medPayload });
    }
  };

  const handleSaveConsultation = () => {
    persistConsult(consultApt?.status || 'Scheduled');
    showSnackbar('Consultation saved');
  };

  const handleCompleteAppointment = () => {
    const hasScheduledPlan = consultState.treatmentPlans.some(
      (p) => p.status === 'Follow-Up' || p.status === 'Scheduled'
    );
    const finalStatus = hasScheduledPlan ? 'Follow-Up' : 'Completed';
    persistConsult(finalStatus);

    // Auto-create a Billing Invoice with Doctor Consultation Fee + Treatment Plans (editable in Billing!)
    const alreadyInvoiced = invoices.some(
      (inv) =>
        inv.status !== 'Cancelled' &&
        (inv.appointmentId === consultApt?.id ||
          (inv.patientId === consultApt?.patientId && inv.date === todayISO()))
    );
    if (!alreadyInvoiced && addInvoice && consultApt) {
      const autoItems = [
        {
          id: `ITM-CON-${Date.now()}`,
          description: `Doctor Consultation Fee (${consultApt.doctorName || 'Dentist'})`,
          category: 'Consultation',
          qty: 1,
          unitPrice: 300,
        },
        ...consultState.treatmentPlans.map((tp, idx) => ({
          id: `ITM-TP-${Date.now()}-${idx}`,
          description: `${tp.treatmentName || tp.treatment || 'Dental Treatment'}${tp.tooth ? ` (Tooth #${tp.tooth})` : ''}`,
          category: 'Treatment',
          qty: 1,
          unitPrice: Number(tp.estCost || tp.cost || 0),
        })),
      ];
      addInvoice({
        patientId: consultApt.patientId,
        patientName: resolveRowPatientName(consultApt),
        contact: consultApt.contact || '',
        doctorId: consultApt.doctorId,
        doctorName: consultApt.doctorName,
        appointmentId: consultApt.id,
        date: todayISO(),
        items: autoItems,
        discount: 0,
        paidAmount: 0,
        paymentMethod: 'Cash',
        notes: 'Auto-generated from Consultation (Consultation fee, treatments & medicines editable in Billing).',
      });
    }

    if (finalStatus === 'Follow-Up') {
      const targetPlan = consultState.treatmentPlans.find(
        (p) => p.status === 'Follow-Up' || p.status === 'Scheduled'
      );
      navigate('/follow-ups', {
        state: {
          openFollowUpAptId: consultApt.id,
          patientId: consultApt.patientId,
          planId: targetPlan?.id,
        },
      });
    } else {
      showSnackbar('Appointment completed & Consultation Fee invoice added to Billing!');
      setConsultAptId(null);
    }
  };

  const syncPlanToSamePatientFollowUp = (targetApt, planObj, isEdit = false) => {
    const existingPlans = Array.isArray(targetApt.treatmentPlans) ? targetApt.treatmentPlans : [];
    const nextPlans = isEdit
      ? existingPlans.map((p) => (p.id === planObj.id ? planObj : p))
      : [...existingPlans, planObj];

    updateAppointment?.(targetApt.id, {
      status: planObj.status === 'Completed' ? targetApt.status : 'Follow-Up',
      followUpDate: planObj.followUpDate || targetApt.date,
      time: planObj.followUpTime || targetApt.time,
      treatmentPlans: nextPlans,
      medicalHistory: consultPatient?.medicalHistory,
      chiefComplaint: resolvedConsultComplaint,
      clinicalExam: consultState.clinicalExam,
      diagnosis: consultState.diagnosis,
      doctorNotes: consultState.doctorNotes,
      upperToothCount: consultState.upperCount,
      lowerToothCount: consultState.lowerCount,
      toothConditions: consultState.toothMap,
      hasXray: consultState.hasXray,
      xrayType: resolvedXrayType,
      xrayFiles: consultState.xrayFiles || [],
      extraOral: consultState.extraOral,
      intraOral: consultState.intraOral,
    });

    const patientId = targetApt.patientId;
    if (patientId) {
      const matchedPatient = patients.find((p) => String(p.id) === String(patientId));
      const existingPatientPlans = Array.isArray(matchedPatient?.treatmentPlans)
        ? matchedPatient.treatmentPlans
        : [];
      const planMap = new Map();
      existingPatientPlans.forEach((p) => planMap.set(p.id, p));
      nextPlans.forEach((p) =>
        planMap.set(p.id, {
          ...p,
          appointmentId: targetApt.id,
          patientId,
        })
      );
      updatePatient?.(patientId, { treatmentPlans: Array.from(planMap.values()) });

      const samePatientFollowUps = appointments.filter(
        (a) =>
          String(a.id) !== String(targetApt.id) &&
          String(a.patientId) === String(patientId) &&
          String(a.status || '').toLowerCase() === 'follow-up'
      );
      samePatientFollowUps.forEach((fuApt) => {
        const fuPlans = Array.isArray(fuApt.treatmentPlans) ? fuApt.treatmentPlans : [];
        const updatedFuPlans = fuPlans.some((p) => p.id === planObj.id)
          ? fuPlans.map((p) => (p.id === planObj.id ? { ...p, ...planObj } : p))
          : [...fuPlans, { ...planObj, sourceAppointmentId: targetApt.id }];
        updateAppointment?.(fuApt.id, { treatmentPlans: updatedFuPlans });
      });
    }

    return nextPlans;
  };

  const openAddPlanModal = (presetTooth, presetTreatment, presetCost) => {
    const defaultTime = consultApt?.time || '10:30';
    const isStdTreatment = presetTreatment ? TREATMENT_OPTIONS.includes(presetTreatment) : true;
    setEditingPlanId(null);
    setPlanForm({
      appointmentId: consultApt?.id || '',
      tooth: String(presetTooth || '14').replace(/^#/, ''),
      treatmentName: presetTreatment
        ? isStdTreatment
          ? presetTreatment
          : 'Add Treatment'
        : TREATMENT_OPTIONS[0],
      customTreatmentName: presetTreatment && !isStdTreatment ? presetTreatment : '',
      diagnosis: consultState.diagnosis || '',
      estCost: presetCost !== undefined ? String(presetCost) : '7000',
      status: 'Follow-Up',
      plannedVisitsSelect: '2',
      customPlannedVisitsCount: '2',
      followUpTime: defaultTime,
      plannedSchedules: normalizePlannedSchedules(2, [], defaultTime),
      notes: '',
    });
    setPlanModalOpen(true);
  };

  const openEditPlanModal = (plan) => {
    const isStdTreatment = TREATMENT_OPTIONS.includes(plan.treatmentName);
    const count = Math.max(1, Math.min(20, Number(plan.plannedVisitsCount) || 1));
    const isStdCount = [1, 2, 3, 4, 5, 6].includes(count);
    setEditingPlanId(plan.id);
    setPlanForm({
      appointmentId: consultApt?.id || '',
      tooth: String(plan.tooth || '14').replace(/^#/, ''),
      treatmentName: isStdTreatment ? plan.treatmentName : 'Add Treatment',
      customTreatmentName: isStdTreatment ? '' : plan.treatmentName,
      diagnosis: plan.diagnosis || '',
      estCost: String(plan.estCost || 0),
      status: plan.status || 'Follow-Up',
      plannedVisitsSelect: isStdCount ? String(count) : 'Other',
      customPlannedVisitsCount: String(count),
      followUpTime: plan.followUpTime || consultApt?.time || '10:30',
      plannedSchedules: normalizePlannedSchedules(
        count,
        plan.scheduledVisits || [],
        plan.followUpTime || consultApt?.time || '10:30'
      ),
      notes: plan.notes || '',
    });
    setPlanModalOpen(true);
  };

  const handlePlannedVisitsSelectChange = (val) => {
    const count =
      val === 'Other'
        ? Math.max(1, Math.min(20, Number(planForm.customPlannedVisitsCount) || 2))
        : Math.max(1, Math.min(20, Number(val) || 1));

    setPlanForm((prev) => ({
      ...prev,
      plannedVisitsSelect: val,
      plannedSchedules: normalizePlannedSchedules(
        count,
        prev.plannedSchedules,
        prev.followUpTime
      ),
    }));
  };

  const handleCustomPlannedVisitsChange = (val) => {
    const count = Math.max(1, Math.min(20, Number(val) || 1));
    setPlanForm((prev) => ({
      ...prev,
      customPlannedVisitsCount: val,
      plannedSchedules: normalizePlannedSchedules(
        count,
        prev.plannedSchedules,
        prev.followUpTime
      ),
    }));
  };

  const handleSaveTreatmentPlanSubmit = (e) => {
    e.preventDefault();
    const targetApt =
      appointments.find((a) => String(a.id) === String(planForm.appointmentId)) || consultApt;
    if (!targetApt) return;

    const finalTreatmentName =
      planForm.treatmentName === 'Add Treatment'
        ? planForm.customTreatmentName.trim() || 'Custom Treatment'
        : planForm.treatmentName;

    const schedules = normalizePlannedSchedules(
      effectivePlannedVisitsCount,
      planForm.plannedSchedules,
      planForm.followUpTime
    ).map((s, idx) => ({
      ...s,
      id: s.id || `SCH-${Date.now()}-${idx + 1}`,
      visitNumber: idx + 1,
      purpose: s.purpose.trim() || `Planned Sitting ${idx + 1}`,
    }));

    const existingPlan = editingPlanId
      ? (targetApt.treatmentPlans || []).find((p) => p.id === editingPlanId)
      : null;

    const planObj = {
      id: editingPlanId || `TP-${Date.now()}`,
      tooth: String(planForm.tooth || '14').replace(/^#/, ''),
      treatmentName: finalTreatmentName,
      diagnosis: planForm.diagnosis.trim() || consultState.diagnosis || '',
      plannedDate: schedules[0]?.date || existingPlan?.plannedDate || todayISO(),
      followUpDate: schedules[0]?.date || existingPlan?.followUpDate || todayISO(),
      followUpTime: planForm.followUpTime,
      estCost: Number(planForm.estCost || 0),
      plannedVisitsCount: effectivePlannedVisitsCount,
      plannedDates: schedules.map((s) => s.date),
      scheduledVisits: schedules,
      visits: existingPlan?.visits || [],
      medicalRecords: existingPlan?.medicalRecords || [],
      status: planForm.status || 'Follow-Up',
      completed: planForm.status === 'Completed',
      notes: planForm.notes.trim(),
    };

    const nextPlans = syncPlanToSamePatientFollowUp(targetApt, planObj, Boolean(editingPlanId));

    if (consultApt && String(targetApt.id) === String(consultApt.id)) {
      setConsultState((p) => ({ ...p, treatmentPlans: nextPlans }));
    }
    setPlanModalOpen(false);
    setEditingPlanId(null);

    showSnackbar(editingPlanId ? 'Treatment plan updated' : 'Follow-Up treatment plan created');
    navigate('/follow-ups', {
      state: {
        openFollowUpAptId: targetApt.id,
        patientId: targetApt.patientId,
        planId: planObj.id,
      },
    });
  };

  const handleOpenPlanInFollowUp = (plan) => {
    if (!consultApt) return;
    persistConsult('Follow-Up');
    navigate('/follow-ups', {
      state: {
        openFollowUpAptId: consultApt.id,
        patientId: consultApt.patientId,
        planId: plan.id,
      },
    });
  };

  const handlePlanStatusChange = (planId, nextStatus) => {
    if (!consultApt) return;
    const nextPlans = consultState.treatmentPlans.map((p) =>
      p.id === planId ? { ...p, status: nextStatus } : p
    );
    setConsultState((p) => ({ ...p, treatmentPlans: nextPlans }));

    const isScheduledFollowUp = nextStatus === 'Follow-Up' || nextStatus === 'Scheduled';

    updateAppointment?.(consultApt.id, {
      status: isScheduledFollowUp ? 'Follow-Up' : 'Completed',
      treatmentPlans: nextPlans,
      medicalHistory: consultPatient?.medicalHistory,
    });

    if (isScheduledFollowUp) {
      navigate('/follow-ups', {
        state: {
          openFollowUpAptId: consultApt.id,
          patientId: consultApt.patientId,
          planId,
        },
      });
    }
  };

  const handleRemovePlan = (planId) => {
    if (!consultApt) return;
    const nextPlans = consultState.treatmentPlans.filter((p) => p.id !== planId);
    setConsultState((p) => ({ ...p, treatmentPlans: nextPlans }));
    updateAppointment?.(consultApt.id, {
      treatmentPlans: nextPlans,
      status: nextPlans.length === 0 ? 'Completed' : consultApt.status,
    });
  };

  const getAptCategory = (apt) => {
    if (apt.category === 'Others' || apt.patientCategory === 'Others') return 'Others';
    if (apt.category === 'Patient' || apt.patientCategory === 'Patient') return 'Patient';
    return apt.patientId ? 'Patient' : 'Others';
  };

  const filtered = useMemo(() => {
    const q = (search || globalSearch).trim().toLowerCase();
    return appointments
      .filter((a) => {
        const cat = getAptCategory(a);
        if (filterCategory === 'Patient' && cat !== 'Patient') return false;
        if (filterCategory === 'Others' && cat !== 'Others') return false;
        if (filterDate && a.date !== filterDate) return false;
        if (periodMode === 'month' && !String(a.date || '').startsWith(currentMonthPrefix)) return false;
        if (periodMode === 'year' && !String(a.date || '').startsWith(String(new Date().getFullYear()))) return false;
        if (periodMode === 'range') {
          if (fromDate && a.date < fromDate) return false;
          if (toDate && a.date > toDate) return false;
        }
        if (filterDoctor && a.doctorId !== filterDoctor) return false;
        if (filterStatus && a.status !== filterStatus) return false;
        if (filterBranch && a.branch !== filterBranch) return false;
        if (
          onlyThisMonthScheduled &&
          !(a.status === 'Scheduled' && String(a.date || '').startsWith(currentMonthPrefix))
        ) {
          return false;
        }
        if (q) {
          const pName = resolveRowPatientName(a);
          const hay = `${a.id} ${pName} ${a.contact} ${a.doctorName} ${a.type} ${
            a.chiefComplaint || ''
          }`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        `${b.date || ''} ${b.time || ''}`.localeCompare(`${a.date || ''} ${a.time || ''}`)
      );
  }, [
    appointments,
    search,
    globalSearch,
    filterDate,
    periodMode,
    fromDate,
    toDate,
    filterDoctor,
    filterStatus,
    filterBranch,
    filterCategory,
    onlyThisMonthScheduled,
    currentMonthPrefix,
    resolveRowPatientName,
  ]);

  const shiftAnchor = (days) => {
    const d = new Date(anchorDate);
    d.setDate(d.getDate() + days);
    setAnchorDate(d.toISOString().split('T')[0]);
  };

  const weekDates = useMemo(() => {
    const base = new Date(anchorDate);
    const day = base.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    const monday = new Date(base);
    monday.setDate(base.getDate() + diff);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d.toISOString().split('T')[0];
    });
  }, [anchorDate]);

  const monthGrid = useMemo(() => {
    const base = new Date(anchorDate);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [anchorDate]);

  const detailPatientRecord = useMemo(() => {
    if (!detailApt) return null;
    return resolveRowPatient(detailApt);
  }, [detailApt, resolveRowPatient]);

  const detailMedHistory = useMemo(() => {
    if (!detailApt) return {};
    return {
      ...(detailApt.patientId && detailPatientRecord?.id === detailApt.patientId
        ? detailPatientRecord?.medicalHistory || {}
        : {}),
      ...(detailApt.medicalHistory || {}),
    };
  }, [detailApt, detailPatientRecord]);

  const detailAge =
    detailApt?.age !== undefined && detailApt?.age !== ''
      ? detailApt.age
      : detailPatientRecord?.age || '—';

  const detailBloodGroup =
    cleanText(detailApt?.bloodGroup) || cleanText(detailPatientRecord?.bloodGroup) || '—';

  const detailPatientHistory = useMemo(() => {
    if (!detailApt || !detailApt.patientId) return [];
    return appointments.filter((a) => a.patientId === detailApt.patientId && a.id !== detailApt.id);
  }, [detailApt, appointments]);

  const handleAddNote = () => {
    if (!detailApt || !newNote.trim()) return;
    const combined = detailApt.notes ? `${detailApt.notes}\n• ${newNote.trim()}` : `• ${newNote.trim()}`;
    updateAppointment?.(detailApt.id, { notes: combined });
    setDetailApt({ ...detailApt, notes: combined });
    setNewNote('');
  };

  const clearFilters = () => {
    setSearch('');
    setFilterDate('');
    setPeriodMode('all');
    setFromDate('');
    setToDate('');
    setPage(1);
    setFilterDoctor('');
    setFilterStatus('');
    setFilterBranch('');
    setFilterCategory('');
    setOnlyThisMonthScheduled(false);
  };

  const handleToothSelectCondition = (toothNum, condObj) => {
    const key = String(toothNum);
    setConsultState((prev) => {
      const nextMap = { ...prev.toothMap };
      nextMap[key] = {
        condition: condObj.key,
        status: condObj.status,
        treatment: condObj.treatment,
        estCost: condObj.estCost,
        updatedAt: todayISO(),
      };
      return {
        ...prev,
        activeCondition: condObj.label,
        toothMap: nextMap,
      };
    });
    setOpenToothPopover(null);
    if (condObj.key !== 'Healthy') {
      persistConsult('Follow-Up');
      openAddPlanModal(toothNum, condObj.treatment, condObj.estCost);
    }
  };

  const handleClearTooth = (toothNum) => {
    const key = String(toothNum);
    setConsultState((prev) => {
      const nextMap = { ...prev.toothMap };
      delete nextMap[key];
      return { ...prev, toothMap: nextMap };
    });
    setOpenToothPopover(null);
  };

  const renderToothButton = (num, isUpper, idx = 0, total = 16) => {
    const info = consultState.toothMap[String(num)];
    const condObj = TOOTH_CONDITIONS.find((c) => c.key === info?.condition);
    const isPopOpen = openToothPopover === num;
    const strokeColor = condObj ? condObj.color : '#64748b';
    const kind = getToothKind(idx, total);

    return (
      <div key={num} className="relative flex flex-col items-center">
        <button
          type="button"
          onClick={() => setOpenToothPopover(isPopOpen ? null : num)}
          className={`group flex flex-col items-center rounded-xl px-1 py-1.5 transition cursor-pointer ${
            isPopOpen
              ? 'bg-blue-100/80 ring-2 ring-blue-600 shadow-sm'
              : condObj
              ? 'bg-white/90 shadow-xs ring-1 ring-slate-200/80 hover:bg-white'
              : 'hover:bg-white/80'
          }`}
          title={condObj ? `Tooth #${num} — ${condObj.label}` : `Tooth #${num} (Click to mark)`}
        >
          {isUpper && (
            <span className="mb-1 rounded-md bg-slate-900/5 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-800">
              {num}
            </span>
          )}
          <ToothSvg
            color={strokeColor}
            filled={Boolean(condObj)}
            flip={!isUpper}
            kind={kind}
            condition={info?.condition || ''}
          />
          {!isUpper && (
            <span className="mt-1 rounded-md bg-slate-900/5 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-800">
              {num}
            </span>
          )}
          <span
            className="mt-0.5 h-1.5 w-3.5 rounded-full"
            style={{ backgroundColor: condObj ? condObj.color : 'transparent' }}
          />
        </button>

        {isPopOpen && (
          <div
            className={`absolute z-30 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl ${
              isUpper ? 'top-full mt-1' : 'bottom-full mb-1'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 pb-1">
              <span className="text-[11px] font-bold text-slate-800">Tooth #{num}</span>
              {info && (
                <button
                  type="button"
                  onClick={() => handleClearTooth(num)}
                  className="text-[10px] font-medium text-rose-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="max-h-56 space-y-0.5 overflow-y-auto">
              {TOOTH_CONDITIONS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => handleToothSelectCondition(num, c)}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[11px] hover:bg-slate-50 ${
                    info?.condition === c.key ? 'bg-slate-100 font-semibold' : ''
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: c.color }}
                    />
                    {c.label}
                  </span>
                  {c.estCost > 0 && (
                    <span className="text-[10px] text-slate-400">₹{c.estCost}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const snackbarEl = null;

  // ==================== CONSULTATION VIEW ====================
  if (consultApt) {
    const consultName = resolveRowPatientName(consultApt);
    const consultIdLabel = consultPatient ? getPatientIdLabel(consultPatient) : consultApt.id;
    const consultAge = consultApt.age || consultPatient?.age || '—';
    const consultBlood = consultApt.bloodGroup || consultPatient?.bloodGroup || '—';
    const consultPhone = consultApt.contact || getPatientPhoneLabel(consultPatient) || '—';
    const med = consultState.medicalRecord;

    return (
      <div className="space-y-6">
        {/* DHMS Sapphire Hero Patient Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#07142b] via-[#0b1c3d] to-[#1e3a8a] p-5 text-white shadow-[0_18px_40px_-16px_rgba(7,20,43,0.55)]">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setConsultAptId(null)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 transition cursor-pointer"
              title="Back to Appointments"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <Avatar name={consultName} color="#0ea5e9" size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold tracking-tight text-white">{consultName}</h1>
                <span className="rounded-full border border-sky-300/40 bg-sky-400/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-sky-100">
                  {consultIdLabel}
                </span>
                <Badge dot variant={consultApt.status === 'Completed' ? 'success' : 'warning'}>
                  {consultApt.status}
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sky-100">
                  Age: <strong className="text-white">{consultAge}</strong>
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sky-100">
                  Blood: <strong className="text-white">{consultBlood}</strong>
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sky-100">
                  Phone: <strong className="text-white">{consultPhone}</strong>
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sky-100">
                  Dr: <strong className="text-white">{consultApt.doctorName}</strong>
                </span>
                <span className="rounded-full bg-sky-400/25 px-2.5 py-0.5 text-white">
                  {formatDate(consultApt.date)} · {formatAmPm(consultApt.time)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveConsultation}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/20 transition cursor-pointer"
            >
              <Save className="h-4 w-4" /> Save Consultation
            </button>
            <button
              type="button"
              onClick={handleCompleteAppointment}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-950/30 hover:from-[#059669] hover:to-[#047857] transition cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" /> Complete Appointment
            </button>
          </div>
        </div>

        {/* 1. Patient Examine Details Container */}
        <div className="card-surface space-y-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-100 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]">
                <Stethoscope className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[17px] font-bold text-[#061229]">Patient Examine Details</h2>
                <p className="text-xs font-medium text-slate-600">
                  Booking medical alerts, chief complaint, X-ray attachments, and clinical notes.
                </p>
              </div>
            </div>
          </div>

          {/* Highlighted Read-Only Medical Record (warns immediately on YES!) */}
          <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/45 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-900">
                Medical History Alerts
              </p>
              <Badge variant="info">From Booking</Badge>
            </div>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div
                className={`rounded-xl border px-3.5 py-2.5 ${
                  med.previousDentalVisit === 'Yes'
                    ? 'border-blue-300 bg-white'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Previous Dental Visit
                </span>
                <strong className="mt-0.5 block text-sm font-extrabold text-[#061229]">
                  {med.previousDentalVisit || 'No'}
                </strong>
              </div>
              <div
                className={`rounded-xl border px-3.5 py-2.5 ${
                  med.takingMedications === 'Yes'
                    ? 'border-amber-300 bg-amber-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Taking Medications
                </span>
                <strong
                  className={`mt-0.5 block text-sm font-extrabold ${
                    med.takingMedications === 'Yes' ? 'text-amber-800' : 'text-[#061229]'
                  }`}
                >
                  {med.takingMedications || 'No'}
                </strong>
              </div>
              <div
                className={`rounded-xl border px-3.5 py-2.5 ${
                  med.majorSurgery === 'Yes'
                    ? 'border-rose-300 bg-rose-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Major Surgery
                </span>
                <strong
                  className={`mt-0.5 block text-sm font-extrabold ${
                    med.majorSurgery === 'Yes' ? 'text-rose-800' : 'text-[#061229]'
                  }`}
                >
                  {med.majorSurgery || 'No'}
                  {med.surgeries?.length ? ` (${med.surgeries.join(', ')})` : ''}
                </strong>
              </div>
            </div>
            {med.complaintDetails && (
              <div className="rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800">
                <strong className="text-blue-900">Booking Complaint Details: </strong>
                {med.complaintDetails}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Select
                label="Chief Complaint"
                value={consultState.chiefComplaint}
                onChange={(e) =>
                  setConsultState((p) => ({
                    ...p,
                    chiefComplaint: e.target.value,
                    customChiefComplaint: e.target.value === 'Other' ? p.customChiefComplaint : '',
                  }))
                }
              >
                {CHIEF_COMPLAINTS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              {consultState.chiefComplaint === 'Other' && (
                <Input
                  placeholder="Type custom chief complaint..."
                  value={consultState.customChiefComplaint}
                  onChange={(e) =>
                    setConsultState((p) => ({ ...p, customChiefComplaint: e.target.value }))
                  }
                />
              )}
            </div>

            <Input
              label="Diagnosis"
              placeholder="Enter diagnosis manually..."
              value={consultState.diagnosis}
              onChange={(e) => setConsultState((p) => ({ ...p, diagnosis: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <Select
              label="X-Ray"
              value={consultState.hasXray}
              onChange={(e) =>
                setConsultState((p) => ({
                  ...p,
                  hasXray: e.target.value,
                  customXrayType: e.target.value === 'No' ? '' : p.customXrayType,
                }))
              }
            >
              <option value="No">No</option>
              <option value="Yes">Yes</option>
            </Select>

            {consultState.hasXray === 'Yes' && (
              <Select
                label="X-Ray Types"
                value={consultState.xrayType}
                onChange={(e) => setConsultState((p) => ({ ...p, xrayType: e.target.value }))}
              >
                {XRAY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            )}

            {consultState.hasXray === 'Yes' && consultState.xrayType === 'Other' && (
              <Input
                label="Other X-Ray Type *"
                placeholder="Type X-ray name..."
                value={consultState.customXrayType}
                onChange={(e) =>
                  setConsultState((p) => ({ ...p, customXrayType: e.target.value }))
                }
                required
              />
            )}
          </div>

          {consultState.hasXray === 'Yes' && (
            <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-blue-700" />
                  <p className="text-xs font-bold uppercase tracking-wide text-blue-900">
                    X-Ray Attachments (IOPA / OPG / CBCT / PDF)
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:from-[#0284c7] hover:to-[#1d4ed8] transition">
                  <Upload className="h-3.5 w-3.5" /> Attach X-Ray Files
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      files.forEach((file) => {
                        const reader = new FileReader();
                        reader.onload = () => {
                          setConsultState((prev) => ({
                            ...prev,
                            xrayFiles: [
                              ...(prev.xrayFiles || []),
                              {
                                id: `XRAY-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                name: file.name,
                                type: file.type,
                                size: file.size,
                                dataUrl: reader.result,
                                uploadedAt: new Date().toLocaleString(),
                              },
                            ],
                          }));
                        };
                        reader.readAsDataURL(file);
                      });
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {(consultState.xrayFiles || []).length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {(consultState.xrayFiles || []).map((xf) => (
                    <div
                      key={xf.id}
                      className="group relative overflow-hidden rounded-xl border border-blue-200 bg-white p-2 shadow-sm"
                    >
                      {String(xf.type || '').startsWith('image/') ? (
                        <img
                          src={xf.dataUrl}
                          alt={xf.name}
                          onClick={() => setXrayPreview(xf)}
                          className="h-28 w-full cursor-pointer rounded-lg object-cover bg-slate-900"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setXrayPreview(xf)}
                          className="flex h-28 w-full flex-col items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-blue-50 cursor-pointer"
                        >
                          <FileText className="h-8 w-8 text-blue-600" />
                          <span className="mt-1 text-[10px] font-bold uppercase">PDF</span>
                        </button>
                      )}
                      <div className="mt-1.5 flex items-center justify-between gap-1">
                        <p className="truncate text-[11px] font-semibold text-slate-800" title={xf.name}>
                          {xf.name}
                        </p>
                        <button
                          type="button"
                          title="Remove X-Ray"
                          onClick={() =>
                            setConsultState((prev) => ({
                              ...prev,
                              xrayFiles: (prev.xrayFiles || []).filter((item) => item.id !== xf.id),
                            }))
                          }
                          className="rounded p-1 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-blue-200 bg-white/70 py-4 text-center text-xs font-medium text-slate-600">
                  No X-Ray images or PDFs attached yet. Click &ldquo;Attach X-Ray Files&rdquo; to upload.
                </p>
              )}
            </div>
          )}

          <Modal
            open={Boolean(xrayPreview)}
            onClose={() => setXrayPreview(null)}
            title={xrayPreview?.name || 'X-Ray Preview'}
            size="lg"
          >
            {xrayPreview &&
              (String(xrayPreview.type || '').startsWith('image/') ? (
                <div className="overflow-hidden rounded-xl bg-slate-950 p-2">
                  <img
                    src={xrayPreview.dataUrl}
                    alt={xrayPreview.name}
                    className="mx-auto max-h-[70vh] w-auto rounded-lg object-contain"
                  />
                </div>
              ) : (
                <iframe
                  title={xrayPreview.name}
                  src={xrayPreview.dataUrl}
                  className="h-[70vh] w-full rounded-xl border border-slate-200"
                />
              ))}
          </Modal>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Textarea
              label="Clinical Examination"
              rows={4}
              placeholder="Enter clinical examination findings manually..."
              value={consultState.clinicalExam}
              onChange={(e) => setConsultState((p) => ({ ...p, clinicalExam: e.target.value }))}
            />
            <Textarea
              label="Doctor Notes"
              rows={4}
              placeholder="Enter doctor notes..."
              value={consultState.doctorNotes}
              onChange={(e) => setConsultState((p) => ({ ...p, doctorNotes: e.target.value }))}
            />
          </div>

          {/* Extra Oral & Intra Oral Examination */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-[#E7ECF2] bg-[#FAFBFD] p-5">
              <h3 className="text-sm font-bold text-[#0B1930]">Extra Oral Examination</h3>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">Facial Symmetry</p>
                <div className="flex flex-wrap gap-2">
                  {EXTRA_ORAL_OPTIONS.facialSymmetry.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          extraOral: { ...p.extraOral, facialSymmetry: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.extraOral.facialSymmetry === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">TMJ</p>
                <div className="flex flex-wrap gap-2">
                  {EXTRA_ORAL_OPTIONS.tmj.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          extraOral: { ...p.extraOral, tmj: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.extraOral.tmj === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">Lymph Nodes</p>
                <div className="flex flex-wrap gap-2">
                  {EXTRA_ORAL_OPTIONS.lymphNodes.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          extraOral: { ...p.extraOral, lymphNodes: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.extraOral.lymphNodes === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">Facial Swelling</p>
                <div className="flex flex-wrap gap-2">
                  {EXTRA_ORAL_OPTIONS.facialSwelling.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          extraOral: { ...p.extraOral, facialSwelling: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.extraOral.facialSwelling === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <Textarea
                label="Extra Oral Notes"
                rows={2}
                value={consultState.extraOral.notes}
                onChange={(e) =>
                  setConsultState((p) => ({
                    ...p,
                    extraOral: { ...p.extraOral, notes: e.target.value },
                  }))
                }
              />
            </div>

            <div className="space-y-3 rounded-xl border border-[#E7ECF2] bg-[#FAFBFD] p-5">
              <h3 className="text-sm font-bold text-[#0B1930]">Intra Oral Examination</h3>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">Teeth Condition</p>
                <div className="flex flex-wrap gap-2">
                  {INTRA_ORAL_OPTIONS.teethCondition.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          intraOral: { ...p.intraOral, teethCondition: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.intraOral.teethCondition === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">Gum Condition</p>
                <div className="flex flex-wrap gap-2">
                  {INTRA_ORAL_OPTIONS.gumCondition.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          intraOral: { ...p.intraOral, gumCondition: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.intraOral.gumCondition === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">Tooth Mobility</p>
                <div className="flex flex-wrap gap-2">
                  {INTRA_ORAL_OPTIONS.toothMobility.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          intraOral: { ...p.intraOral, toothMobility: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.intraOral.toothMobility === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">Soft Tissue</p>
                <div className="flex flex-wrap gap-2">
                  {INTRA_ORAL_OPTIONS.softTissue.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          intraOral: { ...p.intraOral, softTissue: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.intraOral.softTissue === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-slate-600">Oral Hygiene</p>
                <div className="flex flex-wrap gap-2">
                  {INTRA_ORAL_OPTIONS.oralHygiene.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setConsultState((p) => ({
                          ...p,
                          intraOral: { ...p.intraOral, oralHygiene: opt },
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        consultState.intraOral.oralHygiene === opt
                          ? 'border-[#142B4A] bg-[#142B4A] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <Textarea
                label="Intra Oral Notes"
                rows={2}
                value={consultState.intraOral.notes}
                onChange={(e) =>
                  setConsultState((p) => ({
                    ...p,
                    intraOral: { ...p.intraOral, notes: e.target.value },
                  }))
                }
              />
            </div>
          </div>
        </div>

        {/* 2. Center: Interactive Dental Chart */}
        <div ref={odontogramRef} className="card-surface space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#0B1930]">Interactive Dental Chart (FDI)</h2>
                <Badge variant={dentitionBadge.variant}>{dentitionBadge.label}</Badge>
              </div>
              <p className="text-xs text-[#8492A6]">
                Range: {upperTeeth[0]}–{upperTeeth[upperTeeth.length - 1]} / {lowerTeeth[0]}–
                {lowerTeeth[lowerTeeth.length - 1]} (Max 48 per arch)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1">
                <span className="font-semibold text-slate-700">Upper:</span>
                <button
                  type="button"
                  onClick={() =>
                    setConsultState((p) => ({
                      ...p,
                      upperCount: clampArchCount(p.upperCount - 1),
                    }))
                  }
                  className="rounded p-0.5 hover:bg-slate-200"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center font-bold">{consultState.upperCount}</span>
                <button
                  type="button"
                  onClick={() =>
                    setConsultState((p) => ({
                      ...p,
                      upperCount: clampArchCount(p.upperCount + 1),
                    }))
                  }
                  className="rounded p-0.5 hover:bg-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1">
                <span className="font-semibold text-slate-700">Lower:</span>
                <button
                  type="button"
                  onClick={() =>
                    setConsultState((p) => ({
                      ...p,
                      lowerCount: clampArchCount(p.lowerCount - 1),
                    }))
                  }
                  className="rounded p-0.5 hover:bg-slate-200"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center font-bold">{consultState.lowerCount}</span>
                <button
                  type="button"
                  onClick={() =>
                    setConsultState((p) => ({
                      ...p,
                      lowerCount: clampArchCount(p.lowerCount + 1),
                    }))
                  }
                  className="rounded p-0.5 hover:bg-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {TOOTH_CONDITIONS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setConsultState((p) => ({ ...p, activeCondition: c.label }))}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  consultState.activeCondition === c.label
                    ? 'border-[#142B4A] bg-[#142B4A] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                {c.label}
              </button>
            ))}
          </div>

          <div className="space-y-5 rounded-2xl border border-blue-200 bg-gradient-to-b from-rose-50/55 via-white to-rose-50/55 p-4 sm:p-5 shadow-inner">
            {/* Upper Arch (Maxillary) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="rounded-full bg-rose-100/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-800">
                  Upper Arch · Maxillary
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Right ⇄ Left
                </span>
              </div>
              <div className="flex flex-wrap items-end justify-center gap-1 rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-100/65 to-white px-2 py-3">
                {upperTeeth.map((num, idx) => renderToothButton(num, true, idx, upperTeeth.length))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 border-t border-dashed border-slate-300" />
              <span className="rounded-full border border-slate-200 bg-white px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-slate-600">
                Occlusal Plane
              </span>
              <div className="h-px flex-1 border-t border-dashed border-slate-300" />
            </div>

            {/* Lower Arch (Mandibular) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-start justify-center gap-1 rounded-2xl border border-rose-200/70 bg-gradient-to-t from-rose-100/65 to-white px-2 py-3">
                {lowerTeeth.map((num, idx) => renderToothButton(num, false, idx, lowerTeeth.length))}
              </div>
              <div className="flex items-center justify-between px-1">
                <span className="rounded-full bg-rose-100/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-800">
                  Lower Arch · Mandibular
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Click any tooth to mark condition
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Last: Treatment Plans */}
        <div className="card-surface space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1930]">
              Treatment Plans ({consultState.treatmentPlans.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const currentApt = appointments.find((a) => a.id === consultAptId);
                  const pid = encodeURIComponent(currentApt?.patientId || '');
                  const did = encodeURIComponent(currentApt?.doctorId || '');
                  navigate(`/lab?patientId=${pid}&doctorId=${did}`);
                }}
              >
                <FlaskConical className="h-4 w-4" /> Lab Request
              </Button>
              <Button variant="primary" size="sm" onClick={() => openAddPlanModal()}>
                <Plus className="h-4 w-4" /> Add Treatment Plan
              </Button>
            </div>
          </div>

          {consultState.treatmentPlans.length === 0 ? (
            <p className="text-xs text-[#8492A6]">No treatment plans added yet.</p>
          ) : (
            <div className="space-y-2.5">
              {consultState.treatmentPlans.map((plan) => (
                <div
                  key={plan.id}
                  onClick={() => handleOpenPlanInFollowUp(plan)}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-4 transition hover:border-[#142B4A]/40 hover:bg-white"
                >
                  <div>
                    <p className="font-semibold text-[#0B1930] hover:underline">
                      Tooth #{plan.tooth} — {plan.treatmentName}
                    </p>
                    <p className="text-xs text-[#8492A6]">
                      {plan.diagnosis} · Est. ₹{Number(plan.estCost || 0).toLocaleString('en-IN')} ·{' '}
                      {plan.plannedVisitsCount || 1} Planned Visits ·{' '}
                      {formatDate(plan.plannedDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => openEditPlanModal(plan)}
                      className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                      title="Edit Treatment Plan"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <Select
                      value={plan.status || 'Follow-Up'}
                      onChange={(e) => handlePlanStatusChange(plan.id, e.target.value)}
                    >
                      <option value="Follow-Up">Follow-Up</option>
                      <option value="Scheduled">Scheduled</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </Select>
                    <button
                      type="button"
                      onClick={() => handleRemovePlan(plan.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Delete Treatment Plan"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add / Edit Follow-Up Treatment Plan Modal */}
        <Modal
          open={planModalOpen}
          onClose={() => {
            setPlanModalOpen(false);
            setEditingPlanId(null);
          }}
          title={editingPlanId ? 'Edit Treatment Plan' : 'Add Follow-Up Treatment Plan'}
          size="xl"
        >
          <form onSubmit={handleSaveTreatmentPlanSubmit} className="space-y-4">
            <div className="space-y-3">
              <Select
                label="Select Patient *"
                value={planForm.appointmentId}
                onChange={(e) => setPlanForm((p) => ({ ...p, appointmentId: e.target.value }))}
              >
                {appointments
                  .filter((a) => a.status !== 'Cancelled')
                  .map((a) => {
                    const name = resolveRowPatientName(a);
                    return (
                      <option key={a.id} value={a.id}>
                        {name}
                      </option>
                    );
                  })}
              </Select>
              {(() => {
                const selApt = appointments.find((a) => a.id === planForm.appointmentId);
                const selPat = selApt ? resolveRowPatient(selApt) : null;
                const selCode = selPat ? getPatientIdLabel(selPat) : selApt?.id || '—';
                const selName = selApt ? resolveRowPatientName(selApt) : '—';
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Tooth #"
                value={planForm.tooth}
                onChange={(e) => setPlanForm((p) => ({ ...p, tooth: e.target.value }))}
              />
              <div className="space-y-2">
                <Select
                  label="Treatment Name"
                  value={planForm.treatmentName}
                  onChange={(e) => setPlanForm((p) => ({ ...p, treatmentName: e.target.value }))}
                >
                  {TREATMENT_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
                {planForm.treatmentName === 'Add Treatment' && (
                  <Input
                    placeholder="Type custom treatment name..."
                    value={planForm.customTreatmentName}
                    onChange={(e) =>
                      setPlanForm((p) => ({ ...p, customTreatmentName: e.target.value }))
                    }
                    required
                  />
                )}
              </div>
              <Input
                label="Diagnosis"
                value={planForm.diagnosis}
                onChange={(e) => setPlanForm((p) => ({ ...p, diagnosis: e.target.value }))}
              />
              <Input
                label="Estimated Cost (₹)"
                type="number"
                value={planForm.estCost}
                onChange={(e) => setPlanForm((p) => ({ ...p, estCost: e.target.value }))}
              />
              <Select
                label="Planned Visits Count"
                value={planForm.plannedVisitsSelect}
                onChange={(e) => handlePlannedVisitsSelectChange(e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} Planned {n === 1 ? 'Visit' : 'Visits'}
                  </option>
                ))}
                <option value="Other">Other</option>
              </Select>
              <Input
                label="Follow-Up Time *"
                type="time"
                value={planForm.followUpTime}
                onChange={(e) => setPlanForm((p) => ({ ...p, followUpTime: e.target.value }))}
                required
              />
            </div>

            {planForm.plannedVisitsSelect === 'Other' && (
              <Input
                type="number"
                min={1}
                max={20}
                label="Custom Planned Visits Count *"
                value={planForm.customPlannedVisitsCount}
                onChange={(e) => handleCustomPlannedVisitsChange(e.target.value)}
                required
              />
            )}

            <div className="space-y-3 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-4">
              <p className="text-xs font-semibold text-[#0B1930]">
                Planned Visits Schedule ({effectivePlannedVisitsCount})
              </p>
              <div className="space-y-2.5">
                {normalizePlannedSchedules(
                  effectivePlannedVisitsCount,
                  planForm.plannedSchedules,
                  planForm.followUpTime
                ).map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-3 rounded-lg border border-[#E7ECF2] bg-white p-3 sm:grid-cols-2"
                  >
                    <Input
                      type="date"
                      label={`Visit ${idx + 1} Date`}
                      value={item.date}
                      onChange={(e) => {
                        const next = normalizePlannedSchedules(
                          effectivePlannedVisitsCount,
                          planForm.plannedSchedules,
                          planForm.followUpTime
                        );
                        next[idx] = { ...next[idx], date: e.target.value };
                        setPlanForm((p) => ({ ...p, plannedSchedules: next }));
                      }}
                    />
                    <Input
                      label={`Visit ${idx + 1} Purpose`}
                      placeholder="e.g. Access opening, Obturation..."
                      value={item.purpose}
                      onChange={(e) => {
                        const next = normalizePlannedSchedules(
                          effectivePlannedVisitsCount,
                          planForm.plannedSchedules,
                          planForm.followUpTime
                        );
                        next[idx] = { ...next[idx], purpose: e.target.value };
                        setPlanForm((p) => ({ ...p, plannedSchedules: next }));
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <Textarea
              label="Notes"
              rows={2}
              value={planForm.notes}
              onChange={(e) => setPlanForm((p) => ({ ...p, notes: e.target.value }))}
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setPlanModalOpen(false);
                  setEditingPlanId(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                {editingPlanId ? 'Update Plan' : 'Schedule Plan'}
              </Button>
            </div>
          </form>
        </Modal>

        {snackbarEl}
      </div>
    );
  }

  // ==================== APPOINTMENTS LIST / CALENDAR ====================
  return (
    <div className="space-y-5">
      <PageHeader
        title="Appointments"
        subtitle="Manage bookings, consultations, and follow-up treatment plans."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full border border-blue-200 bg-white/95 p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] text-white shadow-sm'
                    : 'text-slate-700 hover:text-blue-700'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] text-white shadow-sm'
                    : 'text-slate-700 hover:text-blue-700'
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" /> Calendar
              </button>
            </div>
            <ReportExportMenu
              title="Appointments Report"
              filename="appointments-report"
              columns={[
                { key: 'id', label: 'Apt ID' },
                { key: 'patientName', label: 'Patient' },
                { key: 'doctorName', label: 'Doctor' },
                { key: 'date', label: 'Date' },
                { key: 'time', label: 'Time' },
                { key: 'type', label: 'Type' },
                { key: 'status', label: 'Status' },
              ]}
              rows={filtered}
              label="Export"
            />
            {can?.('appointments', 'add') && (
              <Button variant="primary" onClick={() => openNewModal()}>
                <Plus className="h-4 w-4" /> New Appointment
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Row (DHMS Sapphire Glass Cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Total Appointments
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#061229]">
              {kpiStats.total}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f172a] to-[#1e3a8a] text-white shadow-[0_6px_16px_-4px_rgba(30,58,138,0.45)]">
            <CalendarIcon className="h-5 w-5" />
          </span>
        </div>

        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Today</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#061229]">
              {kpiStats.todayCount}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)]">
            <Clock className="h-5 w-5" />
          </span>
        </div>

        <div
          onClick={() => setOnlyThisMonthScheduled((v) => !v)}
          className={`card-surface card-surface-hover flex cursor-pointer items-center justify-between p-5 ${
            onlyThisMonthScheduled ? 'ring-2 ring-emerald-500 border-emerald-400' : ''
          }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Scheduled This Month
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#061229]">
              {kpiStats.scheduledThisMonthCount}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#10b981] to-[#059669] text-white shadow-[0_6px_16px_-4px_rgba(5,150,105,0.4)]">
            <CalendarCheck className="h-5 w-5" />
          </span>
        </div>

        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Cancelled
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#061229]">
              {kpiStats.cancelledCount}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#ef4444] to-[#dc2626] text-white shadow-[0_6px_16px_-4px_rgba(220,38,38,0.4)]">
            <CalendarX2 className="h-5 w-5" />
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface flex flex-wrap items-center gap-3 p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search patient, ID, doctor..."
          className="min-w-[220px] flex-1"
        />
        <Select
          value={periodMode}
          onChange={(e) => {
            setPeriodMode(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Time</option>
          <option value="month">This Month</option>
          <option value="year">This Year</option>
          <option value="range">Custom Date Range</option>
        </Select>
        {periodMode === 'range' ? (
          <>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="w-36"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="w-36"
            />
          </>
        ) : (
          <Input
            type="date"
            value={filterDate}
            onChange={(e) => {
              setFilterDate(e.target.value);
              setPage(1);
            }}
            className="w-40"
          />
        )}
        <Select value={filterDoctor} onChange={(e) => setFilterDoctor(e.target.value)}>
          <option value="">All Doctors</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
        <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {APPOINTMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
          <option value="">All Categories</option>
          <option value="Patient">Patient</option>
          <option value="Others">Others</option>
        </Select>
        {branches.length > 0 && (
          <Select value={filterBranch} onChange={(e) => setFilterBranch(e.target.value)}>
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.id || b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </Select>
        )}
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          Reset
        </Button>
      </div>

      {viewMode === 'list' ? (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-blue-100 bg-blue-50/75 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  <th className="px-4 py-3.5">Apt ID</th>
                  <th className="px-5 py-3.5">Patient</th>
                  <th className="px-3 py-3.5">Age</th>
                  <th className="px-4 py-3.5">Doctor</th>
                  <th className="px-4 py-3.5">Date & Time</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50 text-sm">
                {(() => {
                  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(filtered.length / Number(pageSize)));
                  const safePage = Math.min(page, totalPages);
                  const visibleRows =
                    pageSize === 'all'
                      ? filtered
                      : filtered.slice((safePage - 1) * Number(pageSize), safePage * Number(pageSize));
                  return visibleRows;
                })().map((apt) => {
                  const pName = resolveRowPatientName(apt);
                  const matchedPatient = (patients || []).find((p) => p.id === apt.patientId);
                  const patientAge = apt.age ?? matchedPatient?.age ?? '';
                  return (
                    <tr
                      key={apt.id}
                      onClick={() =>
                        String(currentUser?.role || '').toLowerCase() === 'receptionist'
                          ? setDetailApt(apt)
                          : openConsultationView(apt)
                      }
                      className="cursor-pointer transition-colors hover:bg-blue-50/75"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11.5px] font-bold text-[#1e3a8a]">
                          {apt.id}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 bg-blue-50/30">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={pName} color="#2563eb" size="sm" />
                          <div>
                            <p className="font-extrabold text-[#061229]">{pName}</p>
                            <p className="text-xs font-semibold text-slate-600">{apt.contact || '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap text-xs font-bold text-slate-700">
                        {patientAge !== '' && Number(patientAge) > 0 ? `${patientAge} yrs` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-bold text-slate-800">{apt.doctorName}</td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-extrabold text-blue-900">
                          <Clock className="h-3 w-3 text-blue-600" />
                          {formatDate(apt.date)} · {formatAmPm(apt.time)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-800">{apt.type}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-0.5">
                          <Badge
                            dot
                            variant={
                              apt.status === 'Completed'
                                ? 'success'
                                : apt.status === 'Cancelled'
                                ? 'danger'
                                : 'warning'
                            }
                          >
                            {apt.status}
                          </Badge>
                          {apt.status === 'Cancelled' && apt.cancelReason && (
                            <span className="max-w-[160px] truncate text-[10.5px] font-medium text-rose-600" title={apt.cancelReason}>
                              {apt.cancelReason}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div
                          className="inline-flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {String(currentUser?.role || '').toLowerCase() !== 'receptionist' && (
                            <Button
                              size="xs"
                              variant="soft"
                              onClick={() => openConsultationView(apt)}
                            >
                              <Stethoscope className="h-3.5 w-3.5" /> Consult
                            </Button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailApt(apt)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(apt)}
                            className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                            title="Edit"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setShareState({ open: true, apt })}
                            className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                            title="Share"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </button>
                          {apt.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(apt)}
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                              title="Cancel"
                            >
                              <XCircle className="h-4 w-4" />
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
          {/* Pagination Bar (Default 10 per page) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7ECF2] bg-[#FAFBFD] px-5 py-3 text-xs text-[#5B6B82]">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(e.target.value === 'all' ? 'all' : Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-[#0B1930]"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value="all">All</option>
              </select>
              <span className="ml-2 font-medium text-[#0B1930]">
                {filtered.length} total appointment{filtered.length === 1 ? '' : 's'}
              </span>
            </div>
            {pageSize !== 'all' && (() => {
              const totalPages = Math.max(1, Math.ceil(filtered.length / Number(pageSize)));
              const safePage = Math.min(page, totalPages);
              return (
                <div className="flex items-center gap-2">
                  <Button
                    size="xs"
                    variant="secondary"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Prev
                  </Button>
                  <span className="font-semibold text-[#0B1930]">
                    Page {safePage} / {totalPages}
                  </span>
                  <Button
                    size="xs"
                    variant="secondary"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              );
            })()}
          </div>
          {filtered.length === 0 && (
            <div className="p-8">
              <EmptyState
                icon={CalendarIcon}
                title="No appointments found"
                description="Try adjusting your filters or create a new appointment."
              />
            </div>
          )}
        </div>
      ) : (
        <div className="card-surface space-y-4 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftAnchor(calView === 'week' ? -7 : -30)}
                className="rounded-lg border p-1.5 hover:bg-slate-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-[#0B1930]">{formatDate(anchorDate)}</span>
              <button
                type="button"
                onClick={() => shiftAnchor(calView === 'week' ? 7 : 30)}
                className="rounded-lg border p-1.5 hover:bg-slate-50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="inline-flex rounded-lg border p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setCalView('week')}
                className={`rounded-md px-2.5 py-1 ${
                  calView === 'week' ? 'bg-[#142B4A] text-white' : ''
                }`}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setCalView('month')}
                className={`rounded-md px-2.5 py-1 ${
                  calView === 'month' ? 'bg-[#142B4A] text-white' : ''
                }`}
              >
                Month
              </button>
            </div>
          </div>

          {calView === 'week' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-7">
              {weekDates.map((d) => {
                const dayApts = filtered.filter((a) => a.date === d);
                return (
                  <div key={d} className="rounded-xl border border-[#E7ECF2] p-2.5">
                    <p className="mb-2 text-xs font-bold text-[#0B1930]">{formatDate(d)}</p>
                    <div className="space-y-1.5">
                      {dayApts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => openConsultationView(a)}
                          className="w-full rounded-lg bg-[#F7F9FC] p-2 text-left text-[11px] hover:bg-slate-100"
                        >
                          <p className="font-semibold text-[#0B1930]">
                            {formatAmPm(a.time)} · {resolveRowPatientName(a)}
                          </p>
                          <p className="text-[#8492A6]">{a.type}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-2">
              {monthGrid.map((cell, idx) => (
                <div
                  key={idx}
                  className="min-h-[88px] rounded-xl border border-[#E7ECF2] p-2 text-xs"
                >
                  {cell && (
                    <>
                      <p className="font-semibold text-slate-600">{cell.slice(-2)}</p>
                      <div className="mt-1 space-y-1">
                        {filtered
                          .filter((a) => a.date === cell)
                          .slice(0, 2)
                          .map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => openConsultationView(a)}
                              className="block w-full truncate rounded bg-[#142B4A]/10 px-1.5 py-0.5 text-left text-[10px] font-medium text-[#142B4A]"
                            >
                              {resolveRowPatientName(a)}
                            </button>
                          ))}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* New / Edit Appointment Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingApt ? 'Edit Appointment' : 'New Appointment'}
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          {/* 1. Patient Details */}
          <div className="space-y-3 rounded-xl border border-[#E7ECF2] bg-[#FAFBFD] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#142B4A]">
              1. Patient Details
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Select
                label="Category"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="Patient">Patient</option>
                <option value="Others">Others</option>
              </Select>
              <Input
                label="Patient Name / ID *"
                value={form.patientName}
                onChange={(e) => handleIdentifierChange(e.target.value)}
                required
              />
              <Input
                label="Contact Phone"
                value={form.contact}
                onChange={(e) => setForm((p) => ({ ...p, contact: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Age"
                type="number"
                value={form.age}
                onChange={(e) => setForm((p) => ({ ...p, age: e.target.value }))}
              />
              <Select
                label="Visit Type"
                value={form.type}
                onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              >
                {(form.category === 'Others' ? OTHER_VISIT_TYPES : APPOINTMENT_TYPES).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
              <Select
                label="Blood Group"
                value={form.bloodGroup}
                onChange={(e) => setForm((p) => ({ ...p, bloodGroup: e.target.value }))}
              >
                <option value="">—</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </Select>
            </div>

            {/* DHMS-Style Live Duplicate / Existing Patient Warning */}
            {!editingApt &&
              form.category === 'Patient' &&
              (() => {
                const nameQ = cleanText(form.patientName).toLowerCase();
                const phoneQ = digitsOnly(form.contact);
                if (nameQ.length < 2 && phoneQ.length < 5) return null;
                const matches = patients.filter((p) => {
                  const pName = getPatientName(p).toLowerCase();
                  const pPhone = digitsOnly(getPatientPhoneLabel(p));
                  const pCode = getPatientIdLabel(p).toLowerCase();
                  return (
                    (nameQ.length >= 2 && (pName.includes(nameQ) || pCode.includes(nameQ))) ||
                    (phoneQ.length >= 5 && pPhone.includes(phoneQ))
                  );
                });
                if (!matches.length) return null;
                return (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3 shadow-xs">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wide text-amber-900">
                        ⚠️ Existing Patient Found ({matches.length}) — Check ID &amp; Phone Before Saving
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setForceNewPatient(true);
                          setForm((prev) => ({
                            ...prev,
                            patientId: '',
                            patientCode: '',
                          }));
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                          forceNewPatient
                            ? 'bg-emerald-600 text-white'
                            : 'border border-amber-400 bg-white text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {forceNewPatient ? 'Booking as NEW Patient ✓' : '+ Different Person (New ID)'}
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {matches.slice(0, 5).map((mp) => {
                        const isLinked = form.patientId === mp.id && !forceNewPatient;
                        return (
                          <div
                            key={mp.id}
                            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                              isLinked
                                ? 'border-emerald-300 bg-emerald-50'
                                : 'border-amber-200 bg-white'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#061229]">
                                {getPatientName(mp)}{' '}
                                <span className="font-mono text-[10px] font-bold text-blue-700">
                                  ({getPatientIdLabel(mp)})
                                </span>
                              </p>
                              <p className="text-[11px] font-medium text-slate-600">
                                Phone: <strong className="text-slate-900">{getPatientPhoneLabel(mp) || '—'}</strong> · Age: {mp.age || '—'} · Blood:{' '}
                                {mp.bloodGroup || '—'} · Branch: {mp.branch || 'Main'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setForceNewPatient(false);
                                setForm((prev) => ({
                                  ...prev,
                                  patientId: mp.id,
                                  patientCode: getPatientIdLabel(mp),
                                  patientName: getPatientName(mp),
                                  contact: getPatientPhoneLabel(mp) || prev.contact,
                                  age: mp.age ?? prev.age,
                                  bloodGroup: mp.bloodGroup || prev.bloodGroup,
                                }));
                              }}
                              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                                isLinked
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] text-white hover:from-[#0284c7] hover:to-[#1d4ed8]'
                              }`}
                            >
                              {isLinked ? 'Selected ✓' : 'Use Existing'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
          </div>

          {/* Medical History & Complaint */}
          <div className="space-y-3 rounded-xl border border-[#E7ECF2] bg-[#FAFBFD] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#142B4A]">
              Medical History & Complaint
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select
                label="Previous Dental Visit"
                value={form.previousDentalVisit}
                onChange={(e) => setForm((p) => ({ ...p, previousDentalVisit: e.target.value }))}
              >
                {YES_NO_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
              <Select
                label="Taking Medications"
                value={form.takingMedications}
                onChange={(e) => setForm((p) => ({ ...p, takingMedications: e.target.value }))}
              >
                {YES_NO_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
              <Select
                label="Any Major Surgery"
                value={form.majorSurgery}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    majorSurgery: e.target.value,
                    surgeries: e.target.value === 'No' ? [] : p.surgeries,
                  }))
                }
              >
                {YES_NO_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
            </div>

            {form.majorSurgery === 'Yes' && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-semibold text-slate-700">What Surgery? (Multi-select)</p>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_SURGERIES.map((surg) => {
                    const active = form.surgeries.includes(surg);
                    return (
                      <button
                        key={surg}
                        type="button"
                        onClick={() => toggleFormSurgery(surg)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium ${
                          active
                            ? 'border-[#142B4A] bg-[#142B4A] text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {surg}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add another surgery..."
                    value={formCustomSurgery}
                    onChange={(e) => setFormCustomSurgery(e.target.value)}
                  />
                  <Button type="button" size="sm" variant="secondary" onClick={addFormCustomSurgery}>
                    Add
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Select
                  label="Chief Complaint"
                  value={form.chiefComplaint}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      chiefComplaint: e.target.value,
                      customChiefComplaint: e.target.value === 'Other' ? p.customChiefComplaint : '',
                    }))
                  }
                >
                  {CHIEF_COMPLAINTS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                {form.chiefComplaint === 'Other' && (
                  <Input
                    placeholder="Type custom chief complaint..."
                    value={form.customChiefComplaint}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, customChiefComplaint: e.target.value }))
                    }
                    required
                  />
                )}
              </div>

              <Textarea
                label="Complaint Details"
                rows={1}
                value={form.complaintDetails}
                onChange={(e) => setForm((p) => ({ ...p, complaintDetails: e.target.value }))}
              />
            </div>
          </div>

          {/* 2. Schedule & Consulting Doctor */}
          <div ref={slotBoxRef} className="space-y-3 rounded-xl border border-[#E7ECF2] bg-[#FAFBFD] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#142B4A]">
              2. Schedule & Consulting Doctor{' '}
              <span className="text-blue-600">(*Should Be Filled By Receptionist)</span>
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Doctor *"
                value={form.doctorId}
                onChange={(e) => setForm((p) => ({ ...p, doctorId: e.target.value }))}
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
              <Select
                label="Status"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              >
                {APPOINTMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                type="date"
                label="Date *"
                min={editingApt ? undefined : todayISO()}
                value={form.date}
                onChange={(e) => {
                  const newDate = e.target.value;
                  setForm((p) => ({
                    ...p,
                    date: newDate,
                    time: pickFirstAvailableSlot(newDate, p.doctorId, p.time),
                  }));
                }}
                required
              />
              <Select
                label="Duration"
                value={String(form.duration)}
                onChange={(e) => {
                  const nextDur = Number(e.target.value) || 30;
                  setForm((p) => ({ ...p, duration: nextDur, time: '' }));
                }}
              >
                {DURATIONS.map((d) => (
                  <option key={d} value={String(d)}>
                    {d} min
                  </option>
                ))}
              </Select>
            </div>

            {/* Compact Available-Only Time Slot Picker (Synced dynamically to selected Duration) */}
            <div className="space-y-2 rounded-xl border border-blue-200 bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#061229]">
                  Available Time Slots *{' '}
                  <span className="font-medium text-slate-600">
                    ({form.date ? formatDate(form.date) : 'Pick date'} · {Number(form.duration) || 30} min interval)
                  </span>
                </p>
                <span className="text-[10px] font-semibold text-emerald-700">
                  Only open slots shown
                </span>
              </div>

              {(() => {
                const step = Math.max(15, Number(form.duration) || 30);
                const dynamicSlots = [];
                for (let mins = 9 * 60; mins <= 19 * 60; mins += step) {
                  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
                  const mm = String(mins % 60).padStart(2, '0');
                  dynamicSlots.push(`${hh}:${mm}`);
                }
                const openSlots = dynamicSlots.filter((s) => {
                  const isBooked = bookedSlotsMap.has(s);
                  const isPast = !editingApt && isPastTimeSlot(form.date, s);
                  return !isBooked && !isPast;
                });

                if (openSlots.length === 0) {
                  return (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center text-xs font-semibold text-slate-500">
                      No available slots left for this date. Please pick another date or doctor.
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {openSlots.map((s) => {
                      const isSelected = form.time === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setFormError('');
                            setForm((p) => ({ ...p, time: s }));
                          }}
                          className={`flex items-center justify-center rounded-lg border px-2 py-1.5 text-[11.5px] font-bold transition cursor-pointer ${
                            isSelected
                              ? 'border-[#2563eb] bg-[#2563eb] text-white'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-blue-400 hover:bg-blue-50'
                          }`}
                        >
                          {formatAmPm(s)}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingApt ? 'Update Appointment' : 'Save Appointment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailApt)}
        onClose={() => setDetailApt(null)}
        title="Appointment Details"
        size="lg"
      >
        {detailApt && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border p-3.5 sm:grid-cols-4">
              <div>
                <p className="text-[#8492A6]">Patient</p>
                <p className="font-semibold text-[#0B1930]">{resolveRowPatientName(detailApt)}</p>
              </div>
              <div>
                <p className="text-[#8492A6]">Age / Blood</p>
                <p className="font-semibold text-[#0B1930]">
                  {detailAge} · {detailBloodGroup}
                </p>
              </div>
              <div>
                <p className="text-[#8492A6]">Date & Time</p>
                <p className="font-semibold text-[#0B1930]">
                  {formatDate(detailApt.date)} · {formatAmPm(detailApt.time)}
                </p>
              </div>
              <div>
                <p className="text-[#8492A6]">Doctor</p>
                <p className="font-semibold text-[#0B1930]">{detailApt.doctorName}</p>
              </div>
            </div>

            {detailMedHistory.chiefComplaint && (
              <p className="rounded-xl bg-[#F7F9FC] p-3">
                <strong>Chief Complaint:</strong> {detailMedHistory.chiefComplaint}
              </p>
            )}

            {detailApt.notes && (
              <div className="whitespace-pre-line rounded-xl border p-3 text-slate-700">
                {detailApt.notes}
              </div>
            )}

            <div className="flex gap-2">
              <Input
                placeholder="Add quick note..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
              />
              <Button size="sm" variant="secondary" onClick={handleAddNote}>
                <FileText className="h-3.5 w-3.5" /> Add
              </Button>
            </div>

            {detailPatientHistory.length > 0 && (
              <div>
                <p className="mb-1.5 font-semibold text-[#0B1930]">Previous Visits</p>
                <div className="space-y-1">
                  {detailPatientHistory.map((h) => (
                    <div key={h.id} className="rounded-lg border px-3 py-1.5">
                      {formatDate(h.date)} · {h.type} · {h.status}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => {
          setCancelTarget(null);
          setCancelCustomNote('');
        }}
        title="Cancel Appointment"
        subtitle={
          cancelTarget
            ? `${cancelTarget.id} · ${resolveRowPatientName(cancelTarget)}`
            : ''
        }
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setCancelTarget(null);
                setCancelCustomNote('');
              }}
            >
              Keep Appointment
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (cancelTarget) {
                  const finalReason = [cancelReason, cancelCustomNote.trim()]
                    .filter(Boolean)
                    .join(' — ');
                  updateAppointment?.(cancelTarget.id, {
                    status: 'Cancelled',
                    cancelReason: finalReason || 'Cancelled by clinic staff',
                  });
                  showSnackbar(`Appointment ${cancelTarget.id} cancelled`);
                }
                setCancelTarget(null);
                setCancelReason('Patient rescheduled');
                setCancelCustomNote('');
              }}
            >
              Confirm Cancel
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-600">
            Please select the reason for cancelling this appointment (saved in audit trail):
          </p>
          <Select
            label="Cancellation Reason *"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            options={[
              'Patient rescheduled',
              'Patient no-show',
              'Doctor unavailable',
              'Emergency / Clinic holiday',
              'Duplicate booking',
              'Other',
            ]}
          />
          <Textarea
            label="Additional Note (Optional)"
            placeholder="Type details about why the appointment is being cancelled..."
            value={cancelCustomNote}
            onChange={(e) => setCancelCustomNote(e.target.value)}
          />
        </div>
      </Modal>

      <ShareModal
        open={shareState.open}
        onClose={() => setShareState({ open: false, apt: null })}
        appointment={shareState.apt}
      />

      {snackbarEl}
    </div>
  );
}

export default AppointmentsPage;
