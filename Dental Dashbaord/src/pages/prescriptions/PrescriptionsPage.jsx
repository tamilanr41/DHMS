import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import {
  Plus,
  Eye,
  Printer,
  Download,
  MessageCircle,
  Mail,
  Trash2,
  FileText,
  Edit3,
  Clock,
  CalendarCheck,
  Receipt,
  MoreVertical,
  Pill,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  Pencil,
} from 'lucide-react';
import { ReportExportMenu } from '../../components/ui/ReportExportMenu';
import { DoctorPrescriptionPadModal } from '../../components/modals/DoctorPrescriptionPadModal';
import {
  DENTAL_MEDICINES_CATALOG,
  DOSAGE_OPTIONS,
  FREQUENCY_OPTIONS,
  DURATION_OPTIONS,
  QUICK_RX_TEMPLATES,
  checkMedicationSafety,
} from '../../utils/medicationSafety';
import { useApp } from '../../context/AppContext';
import {
  PageHeader,
  Button,
  SearchBar,
  Modal,
  Input,
  Select,
  Textarea,
  EmptyState,
  Badge,
  ConfirmDialog,
} from '../../components/ui';
import { ShareModal } from '../../components/modals/ShareModal';
import { formatDate, todayISO } from '../../utils/formatters';

const RX_SETTINGS_STORAGE_KEY = 'dentaflow_rx_settings_v1';
const TOOTH_WATERMARK_SRC = '/assets/tooth-line-watermark.png';
const DEFAULT_WHATSAPP_NUMBER = '9360584304';

const STANDARD_TREATMENT_OPTIONS = [
  'Root Canal Treatment (Tooth #14)',
  'Root Canal Treatment',
  'Root Canal Obturation',
  'Crown Cementation',
  'Composite Filling',
  'Scaling & Polishing',
  'Tooth Extraction',
  'Dental Implant',
  'Orthodontic Adjustment',
];

function cleanText(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\bundefined\b/gi, '')
    .replace(/\bnull\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeMedicineKey(raw) {
  return String(raw || '')
    .replace(/\b(tab\.?|cap\.?|syr\.?|inj\.?|gel|ointment|mouthwash)\b/gi, '')
    .replace(/\d+\s*(mg|ml|mcg|g|%)\b/gi, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function getInventoryItemName(item) {
  return cleanText(item?.name || item?.itemName || item?.title || '');
}

function getInventoryItemPrice(item) {
  const raw =
    item?.unitPrice ??
    item?.price ??
    item?.rate ??
    item?.sellingPrice ??
    item?.mrp ??
    0;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function findInventoryMatch(inventory = [], medName = '') {
  const raw = cleanText(medName).toLowerCase();
  if (!raw) return null;
  const norm = normalizeMedicineKey(medName);

  return (
    inventory.find((item) => {
      const invRaw = getInventoryItemName(item).toLowerCase();
      const invNorm = normalizeMedicineKey(invRaw);
      if (!invRaw) return false;
      if (invRaw === raw || (norm && invNorm === norm)) return true;
      return invRaw.includes(raw) || raw.includes(invRaw);
    }) || null
  );
}

function getPatientDisplayName(patient, fallback = '') {
  if (!patient) return cleanText(fallback);
  const direct = cleanText(patient.name || patient.fullName);
  if (direct) return direct;
  return cleanText(`${patient.firstName || ''} ${patient.lastName || ''}`) || cleanText(fallback);
}

function getPatientCode(patient, fallbackId = '') {
  return cleanText(patient?.patientId || patient?.code || patient?.pid || fallbackId || '');
}

function findMatchedPatient(patients = [], rx = {}) {
  const rxPid = cleanText(rx.patientId || rx.patientCode).toLowerCase();
  const rxContact = cleanText(rx.contact).replace(/\D/g, '');
  return (
    patients.find((p) => {
      const idMatch = rxPid && cleanText(p.id).toLowerCase() === rxPid;
      const codeMatch = rxPid && getPatientCode(p).toLowerCase() === rxPid;
      const phoneMatch =
        rxContact && cleanText(p.phone || p.contact).replace(/\D/g, '') === rxContact;
      return idMatch || codeMatch || phoneMatch;
    }) || null
  );
}

function extractFollowUpTreatments(patient, appointments = []) {
  const entries = [];
  const seen = new Set();

  const pushLabel = (rawName, rawTooth = '') => {
    const name = cleanText(rawName);
    if (!name) return;
    const tooth = cleanText(rawTooth).replace(/^#/, '');
    const label =
      tooth && !name.toLowerCase().includes(`tooth #${tooth.toLowerCase()}`)
        ? `${name} (Tooth #${tooth})`
        : name;
    const key = label.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    entries.push(label);
  };

  const pushEntry = (toothNum, rawStatus) => {
    const status = cleanText(rawStatus);
    if (!status) return;
    const lower = status.toLowerCase();
    if (lower === 'healthy' || lower === 'normal') return;
    pushLabel(status, toothNum);
  };

  const sources = [
    patient?.teethChart,
    patient?.dentalChart,
    patient?.odontogram,
    patient?.teeth,
  ];

  sources.forEach((src) => {
    if (!src) return;
    if (Array.isArray(src)) {
      src.forEach((item, idx) => {
        if (typeof item === 'string') {
          pushEntry(idx + 1, item);
        } else if (item && typeof item === 'object') {
          pushEntry(
            item.tooth || item.toothNumber || item.number || item.id || idx + 1,
            item.condition || item.status || item.treatment || item.label
          );
        }
      });
    } else if (typeof src === 'object') {
      Object.entries(src).forEach(([tooth, val]) => {
        if (typeof val === 'string') pushEntry(tooth, val);
        else if (val && typeof val === 'object') {
          pushEntry(tooth, val.condition || val.status || val.treatment || val.label);
        }
      });
    }
  });

  if (Array.isArray(patient?.treatmentPlans)) {
    patient.treatmentPlans.forEach((plan) => {
      pushLabel(plan?.treatmentName || plan?.procedure, plan?.tooth);
    });
  }

  const aptList = Array.isArray(appointments) ? appointments : [];
  const matchingApts = patient?.id
    ? aptList.filter((a) => String(a.patientId) === String(patient.id))
    : aptList;

  matchingApts.forEach((apt) => {
    const plans = Array.isArray(apt.treatmentPlans) ? apt.treatmentPlans : [];
    plans.forEach((plan) => {
      pushLabel(plan?.treatmentName || plan?.procedure, plan?.tooth);
    });
  });

  return entries;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readRxSettings() {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(RX_SETTINGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readStoredPrescriptions() {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem('dentaflow_prescriptions');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizePhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function extractUnitsFromMedicine(med) {
  if (Number(med?.quantity) > 0) return Number(med.quantity);
  const daysMatch = String(med?.duration || '').match(/(\d+)/);
  const days = daysMatch ? Math.max(1, Number(daysMatch[1])) : 1;
  const freqStr = String(med?.frequency || '').toLowerCase();
  let perDay = 1;
  if (freqStr.includes('thrice') || freqStr.includes('3')) perDay = 3;
  else if (freqStr.includes('twice') || freqStr.includes('2')) perDay = 2;
  const doseMatch = String(med?.dosage || '').match(/(\d+(?:\.\d+)?)/);
  const dose = doseMatch ? Math.max(1, Math.ceil(Number(doseMatch[1]))) : 1;
  return Math.max(1, dose * perDay * (freqStr.includes('sos') ? 1 : days));
}

function getTreatmentGiven(rx = {}) {
  return (
    cleanText(
      rx.treatmentGiven ||
        rx.treatmentName ||
        rx.treatmentDetails ||
        rx.treatmentDone ||
        rx.treatment ||
        rx.procedureName ||
        rx.treatmentSelect ||
        rx.diagnosis
    ) || 'Root Canal Treatment'
  );
}

function getRxMedicines(rx = {}) {
  if (Array.isArray(rx.medicines) && rx.medicines.length > 0) return rx.medicines;
  if (Array.isArray(rx.medications) && rx.medications.length > 0) {
    return rx.medications
      .filter((m) => {
        const name = cleanText(m.medicine || m.name || '');
        return name && name.toLowerCase() !== 'no tablets listed.';
      })
      .map((m) => ({
        name: m.medicine || m.name || '',
        dosage: m.dosage || '1 tab',
        frequency: m.frequency || 'Twice daily after food',
        duration: m.duration || '5 days',
      }));
  }
  return [];
}

function PrescriptionWatermark() {
  return (
    <div
      className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <img
        src={TOOTH_WATERMARK_SRC}
        alt=""
        className="h-72 w-72 object-contain opacity-[0.07] grayscale contrast-125"
      />
    </div>
  );
}

function buildPrintableHtml(rx, clinic, rxSettings = {}, matchedPatient = null) {
  const accentColor = /^#[0-9a-fA-F]{3,8}$/.test(rxSettings.accentColor || '')
    ? rxSettings.accentColor
    : '#E11D74';
  const clinicName = escapeHtml(rxSettings.clinicName || clinic?.name || 'SmileCraft Dental Care');
  const tagline = escapeHtml(
    rxSettings.tagline || clinic?.tagline || 'Multi-Specialty Dental & Implant Studio'
  );
  const address = escapeHtml(rxSettings.address || clinic?.address || '');
  const phone = escapeHtml(rxSettings.phone || clinic?.phone || '');
  const email = escapeHtml(rxSettings.email || clinic?.email || '');
  const patientId = escapeHtml(
    getPatientCode(matchedPatient, rx.patientCode || rx.patientId) || '—'
  );
  const patientName = escapeHtml(getPatientDisplayName(matchedPatient, rx.patientName));
  const rawAge = rx.patientAge || rx.age || matchedPatient?.age || '';
  const patientAge = rawAge ? `${escapeHtml(rawAge)} yrs` : '—';
  const treatmentGiven = escapeHtml(getTreatmentGiven(rx));
  const nextTreatmentDate = rx.nextAppointmentDate || rx.nextTreatmentDate
    ? escapeHtml(formatDate(rx.nextAppointmentDate || rx.nextTreatmentDate))
    : 'Not scheduled';
  const doctorName = escapeHtml(
    cleanText(rx.doctorName || rxSettings.signatoryName || 'Authorized Doctor')
  );
  const signatoryName = escapeHtml(
    cleanText(rxSettings.signatoryName || rx.doctorName || 'Authorized Doctor')
  );
  const diagnosis = escapeHtml(cleanText(rx.diagnosis || '—'));
  const notes = escapeHtml(cleanText(rx.doctorNotes || rx.notes || ''));

  const logoHtml = rxSettings.logoUrl
    ? `<img src="${escapeHtml(rxSettings.logoUrl)}" alt="Logo" style="height:56px;width:56px;object-fit:cover;border-radius:12px;border:1px solid #e2e8f0;" />`
    : '';
  const signatureHtml = rxSettings.signatureUrl
    ? `<img src="${escapeHtml(rxSettings.signatureUrl)}" alt="Signature" style="height:52px;object-fit:contain;margin:0 0 6px auto;display:block;" />`
    : '';

  const meds = getRxMedicines(rx);
  const rows = meds
    .map(
      (m, idx) => `
        <tr>
          <td style="width:50%;padding:12px 16px;border-bottom:1px solid #eef2f6;color:#0b1930;font-weight:500;">${
            idx === 0 ? diagnosis : '—'
          }</td>
          <td style="width:50%;padding:12px 16px;border-bottom:1px solid #eef2f6;font-weight:600;color:#0b1930;">${escapeHtml(
            m.name || '—'
          )}</td>
        </tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${patientId} - Prescription</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body { position: relative; font-family: Inter, Arial, sans-serif; color: #0f172a; margin: 0; min-height: 265mm; display: flex; flex-direction: column; }
    .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); opacity: 0.07; filter: grayscale(100%); pointer-events: none; z-index: 0; }
    .watermark img { width: 300px; height: 300px; object-fit: contain; }
    .content { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid ${accentColor}; padding-bottom: 16px; gap: 16px; }
    .brand { display: flex; align-items: flex-start; gap: 14px; }
    .meta { background: #f8fafc; border-radius: 14px; padding: 16px 20px; margin: 18px 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; font-size: 13px; border: 1px solid #e7ecf2; align-items: center; }
    table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 13px; margin-top: 8px; border: 1px solid #e7ecf2; border-radius: 12px; overflow: hidden; }
    th { width: 50%; text-align: left; background: #f8fafc; padding: 11px 16px; font-size: 11px; text-transform: uppercase; color: #64748b; border-bottom: 1px solid #e7ecf2; }
    .notes { margin-top: 16px; border: 1px solid #e7ecf2; border-radius: 12px; padding: 14px 16px; font-size: 13px; background: #f8fafc; }
    .sig { margin-top: auto; padding-top: 40px; display: flex; justify-content: flex-end; }
    .sig-box { border-top: 1.5px solid #172b4d; padding-top: 6px; text-align: right; min-width: 190px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="watermark"><img src="${TOOTH_WATERMARK_SRC}" alt="" /></div>
  <div class="content">
    <div class="header">
      <div class="brand">
        ${logoHtml}
        <div>
          <h2 style="margin:0;font-size:20px;color:${accentColor};">${clinicName}</h2>
          <div style="font-size:12px;color:#475569;margin-top:2px;">${tagline}</div>
          <div style="font-size:11px;color:#64748b;margin-top:4px;">${address}${address && phone ? ' · ' : ''}${phone}${email ? ` · ${email}` : ''}</div>
        </div>
      </div>
      <div style="text-align:right;font-size:12px;">
        <div style="font-weight:700;font-size:14px;color:${accentColor};">${doctorName}</div>
        <div style="font-family:monospace;color:#64748b;">ID: ${patientId}</div>
        <div style="color:#64748b;">Issued: ${escapeHtml(formatDate(rx.date))}</div>
      </div>
    </div>
    <div class="meta">
      <div>
        <div style="color:#64748b;font-size:11px;font-weight:600;">PATIENT & AGE</div>
        <div style="font-weight:700;font-size:14px;color:#0b1930;margin-top:4px;">${patientName}</div>
        <div style="color:#334155;margin-top:2px;">Age: <strong>${patientAge}</strong></div>
      </div>
      <div style="text-align:center;">
        <div style="color:#64748b;font-size:11px;font-weight:600;">TREATMENT GIVEN</div>
        <div style="font-weight:700;font-size:14px;color:#0b1930;margin-top:4px;">${treatmentGiven}</div>
      </div>
      <div style="text-align:right;">
        <div style="color:#64748b;font-size:11px;font-weight:600;">NEXT TREATMENT DATE</div>
        <div style="font-weight:700;font-size:14px;color:${accentColor};margin-top:4px;">${nextTreatmentDate}</div>
      </div>
    </div>
    <h3 style="font-family:Georgia,serif;color:${accentColor};margin:0 0 8px;">&#8478; Medications</h3>
    <table>
      <thead>
        <tr><th>Diagnosis</th><th>Medicine</th></tr>
      </thead>
      <tbody>${
        rows ||
        `<tr><td style="width:50%;padding:12px 16px;">${diagnosis}</td><td style="width:50%;padding:12px 16px;color:#64748b;">No medications listed</td></tr>`
      }</tbody>
    </table>
    ${notes ? `<div class="notes"><strong>Doctor Notes:</strong> ${notes}</div>` : ''}
    <div class="sig">
      <div class="sig-box">
        ${signatureHtml}
        <div style="font-weight:700;color:#0b1930;">${signatoryName}</div>
        <div style="color:#64748b;font-size:11px;">Authorized Signature</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function PrescriptionsPage() {
  const app = useApp() || {};
  const {
    prescriptions = [],
    patients = [],
    appointments = [],
    staff = [],
    inventory = [],
    currentUser,
    currentClinic,
    globalSearch = '',
    addPrescription,
    updatePrescription,
    deletePrescription,
    updateProduct,
    updateInventoryItem,
    deductInventoryStock,
    addInvoice,
    pushToast,
    can = () => true,
  } = app;

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [rxSettings, setRxSettings] = useState(() => readRxSettings());
  const [storedPrescriptions, setStoredPrescriptions] = useState(() => readStoredPrescriptions());
  const [deductedByRxId, setDeductedByRxId] = useState({});
  const [menuState, setMenuState] = useState(null);

  useEffect(() => {
    const syncSettings = (event) => {
      if (event?.detail && typeof event.detail === 'object') {
        setRxSettings(event.detail);
      } else {
        setRxSettings(readRxSettings());
      }
    };
    window.addEventListener('dentaflow:rx-settings-updated', syncSettings);
    window.addEventListener('storage', syncSettings);
    return () => {
      window.removeEventListener('dentaflow:rx-settings-updated', syncSettings);
      window.removeEventListener('storage', syncSettings);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (
        !e.target?.closest?.('[data-rx-menu-portal="true"]') &&
        !e.target?.closest?.('[data-rx-menu-trigger="true"]')
      ) {
        setMenuState(null);
      }
    };
    const onScrollOrResize = () => setMenuState(null);
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  const accentColor = useMemo(
    () =>
      /^#[0-9a-fA-F]{3,8}$/.test(rxSettings.accentColor || '')
        ? rxSettings.accentColor
        : '#E11D74',
    [rxSettings.accentColor]
  );

  const activeClinic = useMemo(
    () => ({
      ...(currentClinic || {}),
      name: rxSettings.clinicName || currentClinic?.name || 'SmileCraft Dental Care',
      tagline:
        rxSettings.tagline ||
        currentClinic?.tagline ||
        'Multi-Specialty Dental & Implant Studio',
      address: rxSettings.address || currentClinic?.address || '',
      phone: rxSettings.phone || currentClinic?.phone || '',
      email: rxSettings.email || currentClinic?.email || '',
    }),
    [currentClinic, rxSettings]
  );

  const doctors = useMemo(() => staff.filter((s) => s.role === 'doctor'), [staff]);

  const [search, setSearch] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const patientBoxRef = useRef(null);
  const medRowRefs = useRef([]);
  const handledNavStateKeyRef = useRef('');

  const [formOpen, setFormOpen] = useState(false);
  const [stylusPadOpen, setStylusPadOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [previewRx, setPreviewRx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [localDeletedIds, setLocalDeletedIds] = useState([]);
  const [shareState, setShareState] = useState({ open: false, channel: 'email', rx: null });

  const [patientInput, setPatientInput] = useState('');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeMedIndex, setActiveMedIndex] = useState(null);
  const [activeMedHighlight, setActiveMedHighlight] = useState(0);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    patientId: '',
    patientCode: '',
    patientName: '',
    patientContact: '',
    patientAge: '',
    doctorId: currentUser?.role === 'doctor' ? currentUser.id : doctors[0]?.id || '',
    date: todayISO(),
    nextAppointmentDate: '',
    status: 'Issued',
    diagnosis: '',
    treatmentSelect: STANDARD_TREATMENT_OPTIONS[0],
    customTreatmentGiven: '',
    treatmentDetails: STANDARD_TREATMENT_OPTIONS[0],
    notes: '',
    medicines: [
      { name: '', dosage: '1 tab', frequency: 'Twice daily after food', duration: '5 days' },
    ],
  });

  const selectedPatientForForm = useMemo(
    () => patients.find((p) => String(p.id) === String(form.patientId)) || null,
    [patients, form.patientId]
  );

  const treatmentDropdownOptions = useMemo(() => {
    const followUpTreatments = extractFollowUpTreatments(selectedPatientForForm, appointments);
    const incomingTreatment = cleanText(
      location.state?.treatmentGiven ||
        location.state?.treatmentName ||
        location.state?.prescriptionDetails?.treatmentGiven ||
        location.state?.newPrescription?.treatmentGiven ||
        form.treatmentDetails
    );
    const extra =
      incomingTreatment && incomingTreatment !== 'Other' ? [incomingTreatment] : [];
    return Array.from(
      new Set([...extra, ...followUpTreatments, ...STANDARD_TREATMENT_OPTIONS])
    );
  }, [selectedPatientForForm, appointments, location.state, form.treatmentDetails]);

  useEffect(() => {
    const state = location.state;
    if (!state) return;
    const navKey = `${location.key || ''}:${state.sourcePlanId || ''}:${
      state.newPrescription?.id || ''
    }`;
    if (handledNavStateKeyRef.current === navKey) return;

    const incomingRx = state.newPrescription || state.prescriptionDetails || null;
    const incomingTreatment = cleanText(
      incomingRx?.treatmentGiven ||
        incomingRx?.treatmentName ||
        state.treatmentGiven ||
        state.treatmentName
    );

    if (!incomingRx && !incomingTreatment) return;
    handledNavStateKeyRef.current = navKey;

    setStoredPrescriptions(readStoredPrescriptions());

    if (incomingRx) {
      const matchedPatient = findMatchedPatient(patients, incomingRx);
      const displayName = getPatientDisplayName(matchedPatient, incomingRx.patientName);
      const code = getPatientCode(
        matchedPatient,
        incomingRx.patientCode || incomingRx.patientId
      );
      const meds = getRxMedicines(incomingRx);
      const resolvedTreatment = incomingTreatment || getTreatmentGiven(incomingRx);
      const allOptions = Array.from(
        new Set([
          resolvedTreatment,
          ...extractFollowUpTreatments(matchedPatient, appointments),
          ...STANDARD_TREATMENT_OPTIONS,
        ])
      );
      const isKnown = allOptions.includes(resolvedTreatment);

      setEditing(incomingRx);
      setForm({
        patientId: matchedPatient?.id || incomingRx.patientId || '',
        patientCode: code,
        patientName: displayName,
        patientContact:
          incomingRx.contact || matchedPatient?.phone || matchedPatient?.contact || '',
        patientAge:
          incomingRx.patientAge || incomingRx.age
            ? String(incomingRx.patientAge || incomingRx.age)
            : matchedPatient?.age
            ? String(matchedPatient.age)
            : '',
        doctorId: doctors[0]?.id || '',
        date: incomingRx.date || todayISO(),
        nextAppointmentDate:
          incomingRx.nextAppointmentDate || incomingRx.nextTreatmentDate || '',
        status: incomingRx.status || 'Issued',
        diagnosis: incomingRx.diagnosis || '',
        treatmentSelect: isKnown ? resolvedTreatment : 'Other',
        customTreatmentGiven: isKnown ? '' : resolvedTreatment,
        treatmentDetails: resolvedTreatment,
        notes: incomingRx.notes || incomingRx.doctorNotes || '',
        medicines: meds.length
          ? meds
          : [{ name: '', dosage: '1 tab', frequency: 'Twice daily after food', duration: '5 days' }],
      });
      setPatientInput(displayName && code ? `${displayName} (${code})` : displayName);

      if (state.openPrescriptionModal) {
        setPreviewRx(incomingRx);
      } else {
        setFormOpen(true);
      }
    } else if (incomingTreatment) {
      setForm((prev) => ({
        ...prev,
        treatmentSelect: incomingTreatment,
        customTreatmentGiven: '',
        treatmentDetails: incomingTreatment,
      }));
      setFormOpen(true);
    }
  }, [location.key, location.state, patients, appointments, doctors]);

  useEffect(() => {
    const onOutside = (e) => {
      if (patientBoxRef.current && !patientBoxRef.current.contains(e.target)) {
        setSuggestionsOpen(false);
      }
      const clickedInsideAnyMedRow = medRowRefs.current.some(
        (el) => el && el.contains(e.target)
      );
      if (!clickedInsideAnyMedRow) {
        setActiveMedIndex(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm({
      patientId: '',
      patientCode: '',
      patientName: '',
      patientContact: '',
      patientAge: '',
      doctorId: currentUser?.role === 'doctor' ? currentUser.id : doctors[0]?.id || '',
      date: todayISO(),
      nextAppointmentDate: '',
      status: 'Issued',
      diagnosis: '',
      treatmentSelect: STANDARD_TREATMENT_OPTIONS[0],
      customTreatmentGiven: '',
      treatmentDetails: STANDARD_TREATMENT_OPTIONS[0],
      notes: rxSettings.defaultNotes || '',
      medicines: [
        { name: '', dosage: '1 tab', frequency: 'Twice daily after food', duration: '5 days' },
      ],
    });
    setPatientInput('');
    setSuggestionsOpen(false);
    setActiveMedIndex(null);
    setActiveMedHighlight(0);
    setFormError('');
    setFormOpen(true);
  }, [currentUser, doctors, rxSettings.defaultNotes]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && can('prescriptions', 'add')) {
      openCreate();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, can, openCreate]);

  const openEdit = (rx) => {
    const matchedPatient = findMatchedPatient(patients, rx);
    const displayName = getPatientDisplayName(matchedPatient, rx.patientName);
    const code = getPatientCode(matchedPatient, rx.patientCode || rx.patientId);
    const meds = getRxMedicines(rx);
    const currentTreatment = getTreatmentGiven(rx);
    const followUpTreatments = extractFollowUpTreatments(matchedPatient, appointments);
    const allOptions = Array.from(
      new Set([...followUpTreatments, ...STANDARD_TREATMENT_OPTIONS])
    );
    const isKnownOption = allOptions.includes(currentTreatment);

    setEditing(rx);
    setForm({
      patientId: matchedPatient?.id || rx.patientId || '',
      patientCode: code,
      patientName: displayName,
      patientContact: rx.contact || matchedPatient?.phone || matchedPatient?.contact || '',
      patientAge:
        rx.patientAge || rx.age
          ? String(rx.patientAge || rx.age)
          : matchedPatient?.age
          ? String(matchedPatient.age)
          : '',
      doctorId: rx.doctorId || doctors[0]?.id || '',
      date: rx.date || todayISO(),
      nextAppointmentDate: rx.nextAppointmentDate || rx.nextTreatmentDate || '',
      status: rx.status || 'Issued',
      diagnosis: rx.diagnosis || '',
      treatmentSelect: isKnownOption ? currentTreatment : 'Other',
      customTreatmentGiven: isKnownOption ? '' : currentTreatment,
      treatmentDetails: currentTreatment,
      notes: rx.notes || rx.doctorNotes || '',
      medicines: meds.length
        ? meds.map((m) => ({ ...m }))
        : [{ name: '', dosage: '1 tab', frequency: 'Twice daily after food', duration: '5 days' }],
    });
    setPatientInput(displayName && code ? `${displayName} (${code})` : displayName);
    setSuggestionsOpen(false);
    setActiveMedIndex(null);
    setActiveMedHighlight(0);
    setFormError('');
    setFormOpen(true);
  };

  const patientSuggestions = useMemo(() => {
    const q = patientInput.trim().toLowerCase();
    if (!q) return [];
    return patients
      .filter((p) => {
        const name = getPatientDisplayName(p).toLowerCase();
        const code = getPatientCode(p).toLowerCase();
        const phone = cleanText(p.phone || p.contact).toLowerCase();
        return name.includes(q) || code.includes(q) || phone.includes(q);
      })
      .slice(0, 7);
  }, [patients, patientInput]);

  const getMedicineSuggestions = useCallback(
    (queryText) => {
      const q = cleanText(queryText).toLowerCase();
      const list = Array.isArray(inventory) ? inventory : [];
      if (!q) return list.slice(0, 8);
      return list
        .filter((item) => {
          const name = getInventoryItemName(item).toLowerCase();
          const cat = cleanText(item?.category || item?.type).toLowerCase();
          const sku = cleanText(item?.sku || item?.code).toLowerCase();
          return name.includes(q) || cat.includes(q) || sku.includes(q);
        })
        .slice(0, 8);
    },
    [inventory]
  );

  const handleSelectPatient = (patient) => {
    const name = getPatientDisplayName(patient);
    const code = getPatientCode(patient);
    const followUpTreatments = extractFollowUpTreatments(patient, appointments);
    const topTreatment = followUpTreatments[0] || STANDARD_TREATMENT_OPTIONS[0];

    setForm((prev) => ({
      ...prev,
      patientId: patient.id,
      patientCode: code,
      patientName: name,
      patientContact: patient.phone || patient.contact || prev.patientContact,
      patientAge: patient.age ? String(patient.age) : prev.patientAge,
      treatmentSelect: topTreatment,
      customTreatmentGiven: '',
      treatmentDetails: topTreatment,
    }));
    setPatientInput(name && code ? `${name} (${code})` : name);
    setSuggestionsOpen(false);
    setFormError('');
  };

  const handlePatientTypeChange = (value) => {
    setPatientInput(value);
    setSuggestionsOpen(Boolean(value.trim()));

    const q = value.trim().toLowerCase();
    const exactMatch = patients.find((p) => {
      const name = getPatientDisplayName(p).toLowerCase();
      const code = getPatientCode(p).toLowerCase();
      const phone = cleanText(p.phone || p.contact).toLowerCase();
      return (code && code === q) || (name && name === q) || (phone && phone === q);
    });

    if (exactMatch) {
      const followUpTreatments = extractFollowUpTreatments(exactMatch, appointments);
      const topTreatment = followUpTreatments[0] || STANDARD_TREATMENT_OPTIONS[0];
      setForm((prev) => ({
        ...prev,
        patientId: exactMatch.id,
        patientCode: getPatientCode(exactMatch),
        patientName: getPatientDisplayName(exactMatch),
        patientContact: exactMatch.phone || exactMatch.contact || prev.patientContact,
        patientAge: exactMatch.age ? String(exactMatch.age) : prev.patientAge,
        treatmentSelect: topTreatment,
        customTreatmentGiven: '',
        treatmentDetails: topTreatment,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        patientId: '',
        patientCode: '',
        patientName: value,
      }));
    }
  };

  const updateMedicineField = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      medicines: prev.medicines.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
    if (field === 'name') {
      setActiveMedIndex(index);
      setActiveMedHighlight(0);
    }
  };

  const handleSelectMedicineSuggestion = (index, item) => {
    const medName = getInventoryItemName(item);
    setForm((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m, idx) =>
        idx === index
          ? {
              ...m,
              name: medName,
              dosage: item?.dosage || m.dosage || '1 tab',
              frequency: item?.frequency || m.frequency || 'Twice daily after food',
              duration: item?.duration || m.duration || '5 days',
            }
          : m
      ),
    }));
    setActiveMedIndex(null);
    setActiveMedHighlight(0);
  };

  const handleMedicineKeyDown = (index, e, suggestions) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveMedIndex(index);
      setActiveMedHighlight((prev) =>
        suggestions.length ? (prev + 1) % suggestions.length : 0
      );
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveMedIndex(index);
      setActiveMedHighlight((prev) =>
        suggestions.length ? (prev - 1 + suggestions.length) % suggestions.length : 0
      );
      return;
    }

    if (e.key === 'Enter' && activeMedIndex === index && suggestions.length > 0) {
      e.preventDefault();
      const chosen = suggestions[activeMedHighlight] || suggestions[0];
      if (chosen) {
        handleSelectMedicineSuggestion(index, chosen);
      }
      return;
    }

    if (e.key === 'Escape') {
      setActiveMedIndex(null);
    }
  };

  const syncInventoryForMedicines = useCallback(
    (rxKey, nextMeds, previousMeds = []) => {
      if (!nextMeds.length) return;

      const sumByName = (list) => {
        const map = new Map();
        (list || []).forEach((m) => {
          const clean = cleanText(m.name);
          if (!clean) return;
          const match = findInventoryMatch(inventory, clean);
          const key = cleanText(getInventoryItemName(match) || clean).toLowerCase();
          const units = extractUnitsFromMedicine(m);
          map.set(key, (map.get(key) || 0) + units);
        });
        return map;
      };

      const nextMap = sumByName(nextMeds);
      const prevMap = sumByName(previousMeds);
      const deltas = [];

      nextMap.forEach((nextQty, key) => {
        const prevQty = prevMap.get(key) || 0;
        const diff = nextQty - prevQty;
        if (diff > 0) deltas.push({ key, diff });
      });

      if (!deltas.length) return;

      const matchedUpdates = [];

      if (typeof deductInventoryStock === 'function') {
        deductInventoryStock(deltas, { source: 'prescription', rxId: rxKey });
      } else if (Array.isArray(inventory)) {
        const applyFn = updateProduct || updateInventoryItem;
        if (typeof applyFn === 'function') {
          deltas.forEach(({ key, diff }) => {
            const item = findInventoryMatch(inventory, key);
            if (!item) return;
            const currentStock = Number(item.stock ?? item.quantity ?? 0);
            const nextStock = Math.max(0, currentStock - diff);
            applyFn(item.id, { ...item, stock: nextStock, quantity: nextStock });
            matchedUpdates.push({ id: item.id, name: item.name, deducted: diff, nextStock });
          });
        }
      }

      window.dispatchEvent(
        new CustomEvent('dentaflow:prescription-inventory-deduct', {
          detail: { deltas, matchedUpdates, rxId: rxKey },
        })
      );

      setDeductedByRxId((prev) => ({ ...prev, [rxKey]: nextMeds }));
      pushToast?.('Inventory stock deducted for prescribed medicines.', 'success');
    },
    [deductInventoryStock, inventory, updateProduct, updateInventoryItem, pushToast]
  );

  const buildMedicineInvoiceItems = useCallback(
    (rx) => {
      const meds = getRxMedicines(rx).filter((m) => cleanText(m.name));
      return meds.map((m) => {
        const medName = cleanText(m.name);
        const match = findInventoryMatch(inventory, medName);
        const qty = extractUnitsFromMedicine(m);
        const unitPrice = match ? getInventoryItemPrice(match) : 0;
        return {
          description: medName,
          name: medName,
          qty,
          unitPrice,
          rate: unitPrice,
          amount: qty * unitPrice,
          isMedicine: true,
        };
      });
    },
    [inventory]
  );

  const handleCreateInvoiceFromRx = useCallback(
    (rx) => {
      const matchedPatient = findMatchedPatient(patients, rx);
      const patientCode = getPatientCode(matchedPatient, rx.patientCode || rx.patientId);
      const patientName = getPatientDisplayName(matchedPatient, rx.patientName) || 'Patient';
      const items = buildMedicineInvoiceItems(rx);
      const totalAmount = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);

      const createdInvoice = addInvoice?.({
        patientId: matchedPatient?.id || rx.patientId || '',
        patientCode,
        patientName,
        contact: cleanText(rx.contact || matchedPatient?.phone || matchedPatient?.contact),
        doctorId: rx.doctorId || '',
        doctorName: rx.doctorName || 'Doctor',
        prescriptionId: rx.id,
        date: todayISO(),
        items,
        totalAmount,
        paidAmount: 0,
        status: 'Pending',
      });

      const params = new URLSearchParams();
      if (createdInvoice?.id) params.set('invoiceId', createdInvoice.id);
      params.set('prescriptionId', rx.id);
      if (patientCode || matchedPatient?.id) {
        params.set('patientId', patientCode || matchedPatient.id);
      }
      params.set('medicinesOnly', '1');

      navigate(`/billing?${params.toString()}`, {
        state: {
          prescriptionId: rx.id,
          medicinesOnly: true,
          invoiceItems: items,
          patientId: matchedPatient?.id || rx.patientId || '',
          patientCode,
          patientName,
        },
      });
    },
    [patients, buildMedicineInvoiceItems, addInvoice, navigate]
  );

  const handleSave = (e) => {
    e?.preventDefault?.();

    const matchedPatient =
      patients.find((p) => p.id === form.patientId) ||
      patients.find((p) => {
        const q = patientInput.trim().toLowerCase();
        if (!q) return false;
        const name = getPatientDisplayName(p).toLowerCase();
        const code = getPatientCode(p).toLowerCase();
        return q === code || q === name || q.includes(`(${code})`);
      });

    if (!matchedPatient) {
      setFormError('Select an existing patient from the type-ahead suggestions.');
      return;
    }

    if (!cleanText(form.diagnosis)) {
      setFormError('Diagnosis is required.');
      return;
    }

    const treatmentGiven =
      form.treatmentSelect === 'Other'
        ? cleanText(form.customTreatmentGiven)
        : cleanText(form.treatmentSelect);

    if (!treatmentGiven) {
      setFormError('Select or enter Treatment Given.');
      return;
    }

    const cleanMeds = form.medicines.filter((m) => cleanText(m.name));
    const doctorObj = doctors.find((d) => d.id === form.doctorId);
    const patientCode = getPatientCode(matchedPatient);
    const patientName = getPatientDisplayName(matchedPatient);

    const payload = {
      ...form,
      patientId: matchedPatient.id,
      patientCode,
      patientName,
      doctorName: doctorObj?.name || form.doctorName || currentUser?.name || 'Doctor',
      contact: cleanText(form.patientContact || matchedPatient.phone || matchedPatient.contact),
      patientAge: cleanText(form.patientAge || matchedPatient.age),
      treatmentGiven,
      treatmentName: treatmentGiven,
      treatmentDetails: treatmentGiven,
      medicines: cleanMeds,
      inventoryDeducted: true,
    };

    if (editing) {
      const rxId = editing.id;
      updatePrescription?.(rxId, payload);
      setStoredPrescriptions((prev) => {
        const merged = [{ ...editing, ...payload, id: rxId }, ...prev.filter((r) => r.id !== rxId)];
        try {
          window.localStorage.setItem('dentaflow_prescriptions', JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });
      if (previewRx?.id === rxId) {
        setPreviewRx((prev) => ({ ...prev, ...payload }));
      }
      const priorMeds = deductedByRxId[rxId] || editing.medicines || [];
      syncInventoryForMedicines(rxId, cleanMeds, priorMeds);
      pushToast?.('Prescription updated.', 'success');
    } else {
      const created = addPrescription?.(payload);
      const rxKey = created?.id || `rx-${Date.now()}`;
      setStoredPrescriptions((prev) => {
        const merged = [{ ...payload, id: rxKey }, ...prev.filter((r) => r.id !== rxKey)];
        try {
          window.localStorage.setItem('dentaflow_prescriptions', JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });
      syncInventoryForMedicines(rxKey, cleanMeds, []);
      pushToast?.('Prescription saved.', 'success');
    }

    setFormOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (typeof deletePrescription === 'function') {
      deletePrescription(deleteTarget.id);
    }
    setStoredPrescriptions((prev) => {
      const next = prev.filter((r) => r.id !== deleteTarget.id);
      try {
        window.localStorage.setItem('dentaflow_prescriptions', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setLocalDeletedIds((prev) => [...prev, deleteTarget.id]);
    if (previewRx?.id === deleteTarget.id) setPreviewRx(null);
    setDeleteTarget(null);
    pushToast?.('Prescription deleted.', 'success');
  };

  const generatePdfBlobIfAvailable = (rx, matchedPatient) => {
    const JsPDF = window?.jspdf?.jsPDF;
    if (!JsPDF) return null;

    const doc = new JsPDF({ unit: 'pt', format: 'a4' });
    const pid = getPatientCode(matchedPatient, rx.patientCode || rx.patientId) || rx.id;
    const pname = getPatientDisplayName(matchedPatient, rx.patientName);
    const age = rx.patientAge || rx.age || matchedPatient?.age || '—';

    doc.setFontSize(18);
    doc.text(activeClinic.name, 40, 56);
    doc.setFontSize(10);
    doc.text(activeClinic.tagline || '', 40, 72);
    doc.text(`${activeClinic.address || ''} | ${activeClinic.phone || ''}`, 40, 86);

    doc.text(`Patient: ${pname} (${pid}) · Age: ${age}`, 40, 120);
    doc.text(`Doctor: ${rx.doctorName || ''}`, 40, 136);
    doc.text(`Date: ${formatDate(rx.date)}`, 360, 120);
    doc.text(`Treatment Given: ${getTreatmentGiven(rx)}`, 360, 136);
    const nextDate = rx.nextAppointmentDate || rx.nextTreatmentDate;
    if (nextDate) {
      doc.text(`Next Treatment: ${formatDate(nextDate)}`, 360, 152);
    }

    let y = 185;
    doc.setFontSize(11);
    doc.text('Rx Medications:', 40, y);
    y += 18;
    doc.setFontSize(10);
    getRxMedicines(rx).forEach((m, i) => {
      doc.text(
        `${i + 1}. ${m.name || ''} — ${m.dosage || ''} | ${m.frequency || ''} | ${m.duration || ''}`,
        48,
        y
      );
      y += 18;
    });

    if (rx.notes) {
      y += 10;
      doc.text(`Notes: ${rx.notes}`, 40, y);
    }

    const sigName = rxSettings.signatoryName || rx.doctorName || 'Authorized Signature';
    doc.text(sigName, 420, 740);

    return {
      blob: doc.output('blob'),
      fileName: `${pid}-Prescription.pdf`,
    };
  };

  const handleDownloadPdf = (rx) => {
    const matchedPatient = findMatchedPatient(patients, rx);
    const pdf = generatePdfBlobIfAvailable(rx, matchedPatient);
    if (pdf) {
      const url = URL.createObjectURL(pdf.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = pdf.fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      pushToast?.('Prescription PDF downloaded.', 'success');
      return;
    }

    const html = buildPrintableHtml(rx, activeClinic, rxSettings, matchedPatient);
    const win = window.open('', '_blank', 'width=900,height=700');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    }
  };

  const handlePrintRx = (rx) => {
    const matchedPatient = findMatchedPatient(patients, rx);
    const html = buildPrintableHtml(rx, activeClinic, rxSettings, matchedPatient);
    const win = window.open('', '_blank', 'width=900,height=700');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    }
  };

  const handleShareWhatsapp = (rx) => {
    const matchedPatient = findMatchedPatient(patients, rx);
    const phone =
      normalizePhone(rx.contact || matchedPatient?.phone || matchedPatient?.contact) ||
      DEFAULT_WHATSAPP_NUMBER;
    const pname = getPatientDisplayName(matchedPatient, rx.patientName);
    const medsText = getRxMedicines(rx)
      .map((m) => `• ${m.name}`)
      .join('\n');
    const text = encodeURIComponent(
      `Prescription for ${pname}\nTreatment: ${getTreatmentGiven(rx)}\nDate: ${formatDate(rx.date)}\n${medsText}`
    );
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  // Strict clinic + branch isolation: NEVER leak prescriptions from another clinic's localStorage
  const visiblePrescriptions = useMemo(() => {
    const deletedSet = new Set(localDeletedIds);
    const map = new Map();
    const primaryList = Array.isArray(prescriptions) ? prescriptions : [];
    const primaryIds = new Set(primaryList.map((rx) => rx?.id).filter(Boolean));
    const secondaryList = Array.isArray(storedPrescriptions) ? storedPrescriptions : [];

    [...primaryList, ...secondaryList].forEach((rx) => {
      if (!rx || !rx.id || deletedSet.has(rx.id)) return;
      if (rx.clinicId && currentClinic?.id && rx.clinicId !== currentClinic.id) return;
      // Ignore unscoped legacy localStorage entries that don't belong to this clinic's DB records
      if (!primaryIds.has(rx.id) && (!rx.clinicId || rx.clinicId !== currentClinic?.id)) return;
      const existing = map.get(rx.id);
      map.set(rx.id, existing ? { ...rx, ...existing } : rx);
    });

    return Array.from(map.values());
  }, [prescriptions, storedPrescriptions, localDeletedIds, currentClinic?.id]);

  const filtered = useMemo(() => {
    const q = (search || globalSearch || '').trim().toLowerCase();
    return visiblePrescriptions.filter((rx) => {
      if (doctorFilter && rx.doctorId !== doctorFilter && rx.doctorName !== doctorFilter) {
        return false;
      }
      if (dateFrom && String(rx.date || '') < dateFrom) return false;
      if (dateTo && String(rx.date || '') > dateTo) return false;
      if (!q) return true;
      const matchedPatient = findMatchedPatient(patients, rx);
      const pname = getPatientDisplayName(matchedPatient, rx.patientName).toLowerCase();
      const pid = getPatientCode(matchedPatient, rx.patientCode || rx.patientId).toLowerCase();
      const treatment = getTreatmentGiven(rx).toLowerCase();
      const diag = cleanText(rx.diagnosis).toLowerCase();
      const doc = cleanText(rx.doctorName).toLowerCase();
      return (
        pname.includes(q) ||
        pid.includes(q) ||
        treatment.includes(q) ||
        diag.includes(q) ||
        doc.includes(q)
      );
    });
  }, [visiblePrescriptions, search, globalSearch, doctorFilter, dateFrom, dateTo, patients]);

  const kpis = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const pendingPrescriptions = visiblePrescriptions.filter((r) => {
      const s = String(r?.status || '').trim().toLowerCase();
      return s === 'pending' || s === 'draft';
    }).length;

    return {
      total: visiblePrescriptions.length,
      thisMonth: visiblePrescriptions.filter((r) => String(r.date || '').startsWith(ym)).length,
      pending: pendingPrescriptions,
    };
  }, [visiblePrescriptions]);

  const previewPatient = previewRx ? findMatchedPatient(patients, previewRx) : null;
  const previewMeds = previewRx ? getRxMedicines(previewRx) : [];
  const activeMenuRx = menuState
    ? filtered.find((r) => r.id === menuState.rxId) || null
    : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Prescriptions"
        subtitle="DHMS Digital Rx Pad with Quick Templates, AI Drug Safety checks, Print & WhatsApp sharing."
        actions={
          <div className="flex items-center gap-2">
            <ReportExportMenu
              title="Prescriptions Report"
              filename="prescriptions-report"
              columns={[
                { key: 'id', label: 'Rx ID' },
                { key: 'patientName', label: 'Patient' },
                { key: 'doctorName', label: 'Doctor' },
                { key: 'date', label: 'Date' },
                { key: 'treatment', label: 'Treatment' },
                { key: 'status', label: 'Status' },
              ]}
              rows={prescriptions}
              label="Export"
            />
            {can('prescriptions', 'add') && (
              <>
                <Button variant="secondary" onClick={() => setStylusPadOpen(true)}>
                  <Pencil className="h-4 w-4 text-blue-600" /> Stylus Rx Pad
                </Button>
                <Button variant="primary" onClick={openCreate}>
                  <Plus className="h-4 w-4" /> Create Prescription
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Total Prescriptions
            </p>
            <p className="mt-1 text-3xl font-extrabold text-[#061229]">{kpis.total}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f172a] to-[#1e3a8a] text-white shadow-[0_6px_16px_-4px_rgba(30,58,138,0.45)]">
            <FileText className="h-5 w-5" />
          </span>
        </div>
        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Issued This Month
            </p>
            <p className="mt-1 text-3xl font-extrabold text-[#061229]">{kpis.thisMonth}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#10b981] to-[#059669] text-white shadow-[0_6px_16px_-4px_rgba(5,150,105,0.45)]">
            <CalendarCheck className="h-5 w-5" />
          </span>
        </div>
        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Pending Prescriptions
            </p>
            <p className="mt-1 text-2xl font-bold text-[#0B1930]">{kpis.pending}</p>
          </div>
          <Clock className="h-5 w-5 text-amber-600" />
        </div>
      </div>

      <div className="card-surface flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-[220px] flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search patient, ID, treatment given..."
          />
        </div>
        <Select value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)}>
          <option value="">Filter by doctor</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
      </div>

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase tracking-wider text-[#8492A6]">
                <th className="px-4 py-3.5">Patient ID</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Age</th>
                <th className="px-4 py-3.5">Treatment Given</th>
                <th className="px-4 py-3.5">Doctor</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5">Next Visit</th>
                <th className="px-4 py-3.5">Meds</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-sm">
              {filtered.map((rx) => {
                const matchedPatient = findMatchedPatient(patients, rx);
                const pid = getPatientCode(matchedPatient, rx.patientCode || rx.patientId) || '—';
                const pname = getPatientDisplayName(matchedPatient, rx.patientName) || 'Patient';
                const age = rx.patientAge || rx.age || matchedPatient?.age || '—';
                const meds = getRxMedicines(rx);
                const nextVisitDate = rx.nextAppointmentDate || rx.nextTreatmentDate;

                return (
                  <tr key={rx.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#0B1930]">
                      {pid}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#0B1930]">{pname}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {age !== '—' ? `${age} yrs` : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#0B1930]">
                      {getTreatmentGiven(rx)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">{rx.doctorName || '—'}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {rx.date ? formatDate(rx.date) : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {nextVisitDate ? formatDate(nextVisitDate) : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="default">
                        <Pill className="mr-1 h-3 w-3" />
                        {meds.length} meds
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewRx(rx)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="View Prescription"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {can('prescriptions', 'edit') && (
                          <button
                            type="button"
                            onClick={() => openEdit(rx)}
                            className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                            title="Edit Prescription"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          data-rx-menu-trigger="true"
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setMenuState((prev) =>
                              prev?.rxId === rx.id
                                ? null
                                : { rxId: rx.id, top: rect.bottom + 6, left: rect.right - 200 }
                            );
                          }}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="More actions"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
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
              icon={FileText}
              title="No prescriptions found"
              description="Create a prescription or complete a follow-up treatment plan."
            />
          </div>
        )}
      </div>

      {menuState &&
        activeMenuRx &&
        createPortal(
          <div
            data-rx-menu-portal="true"
            style={{ top: menuState.top, left: Math.max(12, menuState.left) }}
            className="fixed z-50 w-52 rounded-xl border border-[#E7ECF2] bg-white py-1.5 shadow-xl"
          >
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                handleCreateInvoiceFromRx(activeMenuRx);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
            >
              <Receipt className="h-3.5 w-3.5" /> Invoice (Medicines)
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                handlePrintRx(activeMenuRx);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" /> Print Prescription
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                handleDownloadPdf(activeMenuRx);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Download PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                handleShareWhatsapp(activeMenuRx);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Share via WhatsApp
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                setShareState({ open: true, channel: 'email', rx: activeMenuRx });
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"
            >
              <Mail className="h-3.5 w-3.5" /> Share via Email
            </button>
            {can('prescriptions', 'delete') && (
              <button
                type="button"
                onClick={() => {
                  setMenuState(null);
                  setDeleteTarget(activeMenuRx);
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Prescription
              </button>
            )}
          </div>,
          document.body
        )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Prescription' : 'Create Prescription'}
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div ref={patientBoxRef} className="relative sm:col-span-2">
              <Input
                label="Patient *"
                placeholder="Type patient name, ID, or phone..."
                value={patientInput}
                onChange={(e) => handlePatientTypeChange(e.target.value)}
                onFocus={() => setSuggestionsOpen(Boolean(patientInput.trim()))}
              />
              {suggestionsOpen && patientSuggestions.length > 0 && (
                <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-[#E7ECF2] bg-white shadow-lg">
                  {patientSuggestions.map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => handleSelectPatient(pt)}
                      className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-slate-50"
                    >
                      <span className="font-semibold text-[#0B1930]">
                        {getPatientDisplayName(pt)}
                      </span>
                      <span className="font-mono text-[#8492A6]">
                        {getPatientCode(pt)} · {pt.phone || pt.contact || ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Input
              label="Age (yrs)"
              placeholder="e.g. 34"
              value={form.patientAge}
              onChange={(e) => setForm((p) => ({ ...p, patientAge: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Doctor"
              value={form.doctorId}
              onChange={(e) => setForm((p) => ({ ...p, doctorId: e.target.value }))}
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              label="Issued Date"
              value={form.date}
              onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
            />
            <Input
              type="date"
              label="Next Treatment Date"
              value={form.nextAppointmentDate}
              onChange={(e) => setForm((p) => ({ ...p, nextAppointmentDate: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Diagnosis *"
              placeholder="e.g. Post-RCT Pain Management (#16)"
              value={form.diagnosis}
              onChange={(e) => setForm((p) => ({ ...p, diagnosis: e.target.value }))}
            />
            <Select
              label="Treatment Given"
              value={form.treatmentSelect}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  treatmentSelect: e.target.value,
                  treatmentDetails:
                    e.target.value === 'Other' ? p.customTreatmentGiven : e.target.value,
                }))
              }
            >
              {treatmentDropdownOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
              <option value="Other">Other</option>
            </Select>
          </div>

          {form.treatmentSelect === 'Other' && (
            <Input
              label="Add Treatment Given *"
              placeholder="Type custom treatment given..."
              value={form.customTreatmentGiven}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  customTreatmentGiven: e.target.value,
                  treatmentDetails: e.target.value,
                }))
              }
              required
            />
          )}

          <div className="space-y-2.5 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#0B1930]">Medications</p>
              <Button
                type="button"
                size="xs"
                variant="soft"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    medicines: [
                      ...p.medicines,
                      {
                        name: '',
                        dosage: '1 tab',
                        frequency: 'Twice daily after food',
                        duration: '5 days',
                      },
                    ],
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Medicine
              </Button>
            </div>

            {/* DHMS Quick Rx Templates (1-Click Fill) */}
            <div className="mb-3 rounded-xl border border-blue-200 bg-blue-50/55 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-900">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" /> Quick Rx Templates (1-Click)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_RX_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        medicines: tpl.medicines.map((m) => ({ ...m })),
                      }))
                    }
                    className="rounded-full border border-blue-200 bg-white px-3 py-1 text-[11px] font-bold text-blue-800 shadow-xs transition hover:border-blue-500 hover:bg-blue-600 hover:text-white cursor-pointer"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live DHMS AI Drug Safety & Allergy Check Banner */}
            {(() => {
              const matched = patients.find((p) => p.id === form.patientId);
              const safetyFlags = checkMedicationSafety(form.medicines, matched?.allergies || '');
              if (safetyFlags.length === 0) {
                return form.medicines.some((m) => m.name?.trim()) ? (
                  <div className="mb-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                    AI Drug Safety Check: No allergy or interaction conflicts detected.
                  </div>
                ) : null;
              }
              return (
                <div className="mb-2 space-y-1.5">
                  {safetyFlags.map((flag, i) => (
                    <div
                      key={i}
                      className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                        flag.severity === 'major'
                          ? 'border-rose-300 bg-rose-50 text-rose-900'
                          : 'border-amber-300 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-bold">{flag.title}</p>
                        <p className="text-[11px] opacity-90">{flag.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {form.medicines.map((med, idx) => {
              // Strictly show medicines from this clinic's PostgreSQL Inventory (no fake static catalog)
              const catalogOptions = Array.from(
                new Set(
                  (Array.isArray(inventory) ? inventory : [])
                    .map((it) => getInventoryItemName(it))
                    .filter(Boolean)
                )
              );
              const q = String(med.name || '').trim().toLowerCase();
              const filteredOptions = q
                ? catalogOptions.filter((name) => name.toLowerCase().includes(q))
                : catalogOptions;
              return (
                <div
                  key={idx}
                  ref={(el) => {
                    medRowRefs.current[idx] = el;
                  }}
                  className="relative grid grid-cols-1 gap-2 rounded-xl border border-blue-200 bg-white p-2.5 shadow-xs sm:grid-cols-12"
                >
                  <div className="relative sm:col-span-5">
                    <Input
                      placeholder={
                        catalogOptions.length > 0
                          ? 'Type to select from Inventory...'
                          : 'No medicines in Inventory yet'
                      }
                      value={med.name || ''}
                      onChange={(e) => {
                        updateMedicineField(idx, 'name', e.target.value);
                        setActiveMedIndex(idx);
                      }}
                      onFocus={() => setActiveMedIndex(idx)}
                      onBlur={() => setTimeout(() => setActiveMedIndex((cur) => (cur === idx ? null : cur)), 160)}
                    />
                    {activeMedIndex === idx && filteredOptions.length > 0 && (
                      <div className="absolute z-40 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-blue-200 bg-white shadow-xl">
                        {filteredOptions.slice(0, 14).map((name) => (
                          <button
                            key={name}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              updateMedicineField(idx, 'name', name);
                              setActiveMedIndex(null);
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 hover:text-blue-800 cursor-pointer"
                          >
                            <span className="truncate">{name}</span>
                            <span className="ml-2 shrink-0 text-[10px] font-bold text-blue-600">Select</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <Select
                      value={med.dosage || '1 tab'}
                      onChange={(e) => updateMedicineField(idx, 'dosage', e.target.value)}
                    >
                      {Array.from(new Set([...DOSAGE_OPTIONS, ...(med.dosage ? [med.dosage] : [])])).map(
                        (d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        )
                      )}
                    </Select>
                  </div>
                  <div className="sm:col-span-3">
                    <Select
                      value={med.frequency || '1-0-1 (After food)'}
                      onChange={(e) => updateMedicineField(idx, 'frequency', e.target.value)}
                    >
                      {Array.from(
                        new Set([...FREQUENCY_OPTIONS, ...(med.frequency ? [med.frequency] : [])])
                      ).map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="flex items-center gap-1 sm:col-span-2">
                    <Select
                      value={med.duration || '5 days'}
                      onChange={(e) => updateMedicineField(idx, 'duration', e.target.value)}
                    >
                      {Array.from(
                        new Set([...DURATION_OPTIONS, ...(med.duration ? [med.duration] : [])])
                      ).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </Select>
                    {form.medicines.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            medicines: p.medicines.filter((_, i) => i !== idx),
                          }))
                        }
                        className="shrink-0 rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3">
            <div>
              <p className="text-xs font-bold text-blue-900">Need DHMS Full-Screen Stylus Rx Pad?</p>
              <p className="text-[11px] font-medium text-slate-600">
                Authentic letterhead, 4 ink colors, undo, eraser &amp; tablet pen handwriting.
              </p>
            </div>
            <Button type="button" size="sm" variant="primary" onClick={() => setStylusPadOpen(true)}>
              <Pencil className="h-3.5 w-3.5" /> Open Stylus Pad
            </Button>
          </div>

          <Textarea
            label="Doctor Notes"
            rows={3}
            placeholder="Post-treatment instructions..."
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Update Prescription' : 'Save Prescription'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(previewRx)}
        onClose={() => setPreviewRx(null)}
        title="Prescription Details"
        size="xl"
      >
        {previewRx && (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white p-6 space-y-5">
              <PrescriptionWatermark />

              <div
                className="relative z-10 flex flex-wrap items-start justify-between gap-4 border-b pb-4"
                style={{ borderColor: accentColor }}
              >
                <div className="flex items-start gap-3">
                  {rxSettings.logoUrl && (
                    <img
                      src={rxSettings.logoUrl}
                      alt="Logo"
                      className="h-14 w-14 rounded-xl border border-[#E7ECF2] object-cover"
                    />
                  )}
                  <div>
                    <h2 className="text-lg font-bold" style={{ color: accentColor }}>
                      {activeClinic.name}
                    </h2>
                    <p className="text-xs text-slate-600">{activeClinic.tagline}</p>
                    <p className="text-[11px] text-[#8492A6]">
                      {activeClinic.address}
                      {activeClinic.phone ? ` · ${activeClinic.phone}` : ''}
                      {activeClinic.email ? ` · ${activeClinic.email}` : ''}
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold" style={{ color: accentColor }}>
                    {previewRx.doctorName || rxSettings.signatoryName || 'Doctor'}
                  </p>
                  <p className="font-mono text-[#8492A6]">
                    ID: {getPatientCode(previewPatient, previewRx.patientCode || previewRx.patientId) || '—'}
                  </p>
                  <p className="text-[#8492A6]">
                    Issued: {previewRx.date ? formatDate(previewRx.date) : '—'}
                  </p>
                </div>
              </div>

              <div className="relative z-10 grid grid-cols-1 gap-4 rounded-xl border border-[#E7ECF2] bg-[#F8FAFC] p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[#8492A6]">
                    Patient &amp; Age
                  </p>
                  <p className="mt-1 font-bold text-[#0B1930]">
                    {getPatientDisplayName(previewPatient, previewRx.patientName)}
                  </p>
                  <p className="text-xs text-slate-600">
                    Age:{' '}
                    <strong>
                      {previewRx.patientAge || previewRx.age || previewPatient?.age
                        ? `${previewRx.patientAge || previewRx.age || previewPatient?.age} yrs`
                        : '—'}
                    </strong>
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-[11px] font-semibold uppercase text-[#8492A6]">
                    Treatment Given
                  </p>
                  <p className="mt-1 font-bold text-[#0B1930]">{getTreatmentGiven(previewRx)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold uppercase text-[#8492A6]">
                    Next Treatment Date
                  </p>
                  <p
                    className="mt-1 inline-flex items-center gap-1 text-xs font-semibold"
                    style={{ color: accentColor }}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {previewRx.nextAppointmentDate || previewRx.nextTreatmentDate
                      ? formatDate(previewRx.nextAppointmentDate || previewRx.nextTreatmentDate)
                      : 'Not scheduled'}
                  </p>
                </div>
              </div>

              <div className="relative z-10 space-y-2">
                <h3 className="font-serif text-base font-bold" style={{ color: accentColor }}>
                  ℞ Medications
                </h3>
                <div className="overflow-hidden rounded-xl border border-[#E7ECF2]">
                  <table className="w-full table-fixed text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E7ECF2] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#8492A6]">
                        <th className="w-1/2 px-4 py-3">Diagnosis</th>
                        <th className="w-1/2 px-4 py-3">Medicine</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F6]">
                      {previewMeds.length > 0 ? (
                        previewMeds.map((m, idx) => (
                          <tr key={idx}>
                            <td className="w-1/2 px-4 py-3 text-slate-700">
                              {idx === 0 ? previewRx.diagnosis || '—' : '—'}
                            </td>
                            <td className="w-1/2 px-4 py-3 font-semibold text-[#0B1930]">
                              {m.name || '—'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="w-1/2 px-4 py-3 text-slate-700">
                            {previewRx.diagnosis || '—'}
                          </td>
                          <td className="w-1/2 px-4 py-3 text-[#8492A6]">
                            No medications listed.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {(previewRx.notes || previewRx.doctorNotes) && (
                <div className="relative z-10 rounded-xl border border-[#E7ECF2] bg-[#F8FAFC] px-4 py-3 text-xs text-slate-700">
                  <span className="font-semibold text-[#0B1930]">Doctor Notes:</span>{' '}
                  {previewRx.notes || previewRx.doctorNotes}
                </div>
              )}

              <div className="relative z-10 flex justify-end pt-4">
                <div className="w-48 border-t border-[#172B4D] pt-1.5 text-right">
                  {rxSettings.signatureUrl && (
                    <img
                      src={rxSettings.signatureUrl}
                      alt="Signature"
                      className="ml-auto mb-1 h-12 object-contain"
                    />
                  )}
                  <p className="text-xs font-bold text-[#0B1930]">
                    {rxSettings.signatoryName || previewRx.doctorName || 'Authorized Signature'}
                  </p>
                  <p className="text-[11px] text-[#8492A6]">Authorized Signature</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setPreviewRx(null)}>
                Close
              </Button>
              <Button type="button" variant="secondary" onClick={() => handleDownloadPdf(previewRx)}>
                <Download className="h-4 w-4" /> PDF
              </Button>
              <Button type="button" variant="primary" onClick={() => handlePrintRx(previewRx)}>
                <Printer className="h-4 w-4" /> Print
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ShareModal
        open={shareState.open}
        onClose={() => setShareState((s) => ({ ...s, open: false }))}
        channel={shareState.channel}
        rx={shareState.rx}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Prescription?"
        description={`Delete prescription for ${deleteTarget?.patientName || 'this patient'}?`}
        confirmLabel="Delete Prescription"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
      <DoctorPrescriptionPadModal
        isOpen={stylusPadOpen}
        onClose={() => setStylusPadOpen(false)}
        patient={patients.find((p) => p.id === form.patientId) || null}
        dentistName={currentUser?.name || 'Dr. Aarav Sharma'}
        initialNotes={form.notes || ''}
        onSavePrescription={({ notes, handwritingData }) => {
          setForm((prev) => ({
            ...prev,
            notes: notes || prev.notes,
            stylusImage: handwritingData || prev.stylusImage,
          }));
          pushToast?.('Stylus handwriting & Rx notes attached!', 'success');
        }}
      />
    </div>
  );
}

export default PrescriptionsPage;
