import { useState, useMemo, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Stethoscope,
  CalendarDays,
  FileText,
  Receipt,
  AlertCircle,
  ClipboardList,
  ScanLine,
  Images,
  Upload,
  FolderPlus,
  Eye,
  Trash2,
  MoveHorizontal,
  Printer,
  Download,
  MessageCircle,
  Clock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Avatar,
  Badge,
  Button,
  Tabs,
  EmptyState,
  Modal,
  Input,
  Select,
} from '../../components/ui';
import { formatCurrency, formatDate, formatTime12h, todayISO } from '../../utils/formatters';

const STORAGE_PREFIX = 'dentaflow_patient_media_v1_';
const RX_SETTINGS_STORAGE_KEY = 'dentaflow_rx_settings_v1';
const TOOTH_WATERMARK_SRC = '/assets/tooth-line-watermark.png';
const PRINT_STYLE_ID = 'dentaflow-isolated-print-style';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCleanPrintHtml(elementId, title = 'DentaFlow Document') {
  const target = document.getElementById(elementId);
  if (!target) return '';

  const clone = target.cloneNode(true);

  clone.querySelectorAll('.no-print').forEach((el) => el.remove());
  clone.querySelectorAll('img').forEach((img) => {
    const src = (img.getAttribute('src') || '').trim();
    const isBroken = !src || (img.complete && img.naturalWidth === 0);
    if (isBroken) {
      img.remove();
    }
  });

  const styleNodes = Array.from(
    document.querySelectorAll('style, link[rel="stylesheet"]')
  )
    .filter((node) => node.id !== PRINT_STYLE_ID)
    .map((node) => node.outerHTML)
    .join('\n');

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    ${styleNodes}
    <style>
      html, body {
        margin: 0 !important;
        padding: 16px !important;
        background: #ffffff !important;
        color: #0B1930 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .print-sheet {
        max-width: 820px;
        margin: 0 auto;
        background: #ffffff;
      }
      .no-print {
        display: none !important;
      }
      @page {
        size: A4 portrait;
        margin: 12mm;
      }
    </style>
  </head>
  <body>
    <div class="print-sheet">${clone.innerHTML}</div>
  </body>
</html>`;
}

function printOnlyElement(elementId, docTitle = 'DentaFlow Document') {
  const target = document.getElementById(elementId);
  if (!target) {
    window.print();
    return;
  }

  let styleEl = document.getElementById(PRINT_STYLE_ID);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = PRINT_STYLE_ID;
    document.head.appendChild(styleEl);
  }

  styleEl.textContent = `
    @media print {
      body * {
        visibility: hidden !important;
      }
      #${elementId}, #${elementId} * {
        visibility: visible !important;
      }
      #${elementId} {
        position: fixed !important;
        left: 0 !important;
        top: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 16px !important;
        background: #ffffff !important;
        box-shadow: none !important;
        border: none !important;
        z-index: 99999 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      #${elementId} .no-print,
      #${elementId} img[src=""],
      #${elementId} img:not([src]) {
        display: none !important;
      }
      @page {
        size: A4 portrait;
        margin: 12mm;
      }
    }
  `;

  const prevTitle = document.title;
  document.title = docTitle;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.title = prevTitle;
    if (styleEl && styleEl.parentNode) {
      styleEl.parentNode.removeChild(styleEl);
    }
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup);
  window.print();
  window.setTimeout(cleanup, 1500);
}

function downloadPrintableHtmlPdf(elementId, fileName = 'document') {
  const html = buildCleanPrintHtml(elementId, fileName);
  if (!html) {
    printOnlyElement(elementId, fileName);
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const cleanupIframe = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  };

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    cleanupIframe();
    printOnlyElement(elementId, fileName);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      win.focus();
      win.print();
    } catch {
      printOnlyElement(elementId, fileName);
    } finally {
      cleanupIframe();
    }
  };

  iframe.onload = () => {
    window.setTimeout(triggerPrint, 250);
  };
  window.setTimeout(() => {
    if (iframe.parentNode) triggerPrint();
  }, 900);
}

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function toLabel(key) {
  return String(key || '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

function renderSafeText(val, fallback = '—') {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (Array.isArray(val)) {
    const items = val.map((v) => renderSafeText(v, '')).filter(Boolean);
    return items.length ? items.join(', ') : fallback;
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val)
      .map(([k, v]) => {
        const text = renderSafeText(v, '');
        if (!text) return null;
        return `${toLabel(k)}: ${text}`;
      })
      .filter(Boolean);
    return entries.length ? entries.join(' · ') : fallback;
  }
  return fallback;
}

function sanitizeWhatsAppPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function PrescriptionWatermark() {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <div
      className="no-print pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <img
        src={TOOTH_WATERMARK_SRC}
        alt=""
        onLoad={(e) => {
          if (!e.currentTarget.naturalWidth) setHidden(true);
        }}
        onError={() => setHidden(true)}
        className="h-72 w-72 object-contain opacity-[0.06] grayscale contrast-125"
      />
    </div>
  );
}

function BeforeAfterSlider({ beforeSrc, afterSrc, title, tooth, notes }) {
  const containerRef = useRef(null);
  const [split, setSplit] = useState(50);
  const [isDragging, setIsDragging] = useState(false);

  const updateSplitFromClientX = (clientX) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(0, Math.min(100, raw)));
  };

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setIsDragging(true);
    updateSplitFromClientX(e.clientX);
  };

  useEffect(() => {
    if (!isDragging) return;
    const onMouseMove = (e) => updateSplitFromClientX(e.clientX);
    const onMouseUp = () => setIsDragging(false);

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging]);

  const handleTouchMove = (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    updateSplitFromClientX(touch.clientX);
  };

  const activeSideLabel =
    split <= 48 ? 'Showing: AFTER' : split >= 52 ? 'Showing: BEFORE' : 'Compare: 50/50';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <span className="text-sm font-semibold text-[#0B1930]">
            {renderSafeText(title, 'Treatment')}
          </span>
          {tooth && <span className="ml-2 text-[#8492A6]">Tooth #{renderSafeText(tooth)}</span>}
        </div>
        <span className="rounded-full bg-[#142B4A]/10 px-3 py-1 font-semibold text-[#142B4A]">
          {activeSideLabel} · Hold left mouse & drag
        </span>
      </div>

      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onTouchStart={(e) => {
          const t = e.touches?.[0];
          if (t) updateSplitFromClientX(t.clientX);
        }}
        onTouchMove={handleTouchMove}
        className="relative h-[460px] w-full select-none overflow-hidden rounded-[14px] border border-[#E7ECF2] bg-[#0B1930] cursor-ew-resize"
      >
        {afterSrc ? (
          <img
            src={afterSrc}
            alt={`${renderSafeText(title)} After`}
            draggable={false}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-slate-300">
            No After image uploaded
          </div>
        )}

        <div
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: `${split}%` }}
        >
          {beforeSrc ? (
            <img
              src={beforeSrc}
              alt={`${renderSafeText(title)} Before`}
              draggable={false}
              className="h-full w-full max-w-none object-cover"
              style={{
                width: containerRef.current?.clientWidth
                  ? `${containerRef.current.clientWidth}px`
                  : '100%',
              }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-800 text-sm text-slate-300">
              No Before image uploaded
            </div>
          )}
        </div>

        <div
          className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white shadow"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-2 text-[#0B1930] shadow-lg">
            <MoveHorizontal className="h-5 w-5" />
          </div>
        </div>

        <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-md bg-[#0B1930]/85 px-2.5 py-1 text-xs font-semibold text-white">
          Before (Left)
        </span>
        <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-md bg-[#142B4A]/90 px-2.5 py-1 text-xs font-semibold text-white">
          After (Right)
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(split)}
        onChange={(e) => setSplit(Number(e.target.value))}
        className="w-full accent-[#142B4A]"
        aria-label="Before and after comparison slider"
      />
      {notes && <p className="text-xs text-[#5B6B82]">{renderSafeText(notes)}</p>}
    </div>
  );
}

export function PatientProfilePage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const app = useApp() || {};
  const {
    patients = [],
    appointments = [],
    dentalRecords = {},
    prescriptions = [],
    invoices = [],
    clinicSettings = {},
    currentClinic = {},
    currentUser = {},
    updateDentalRecord,
    pushToast,
    can,
    isLoading = false,
  } = app;

  const [activeTab, setActiveTab] = useState('overview');

  const [rxSettings, setRxSettings] = useState(() =>
    readJsonStorage(RX_SETTINGS_STORAGE_KEY, {})
  );

  useEffect(() => {
    const syncRx = (e) => {
      if (e?.detail && typeof e.detail === 'object') {
        setRxSettings(e.detail);
      } else {
        setRxSettings(readJsonStorage(RX_SETTINGS_STORAGE_KEY, {}));
      }
    };
    window.addEventListener('dentaflow:rx-settings-updated', syncRx);
    window.addEventListener('storage', syncRx);
    return () => {
      window.removeEventListener('dentaflow:rx-settings-updated', syncRx);
      window.removeEventListener('storage', syncRx);
    };
  }, []);

  const [selectedRx, setSelectedRx] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [selectedXray, setSelectedXray] = useState(null);

  const [xrayModalOpen, setXrayModalOpen] = useState(false);
  const [xrayForm, setXrayForm] = useState({
    title: 'RVG / Dental X-Ray',
    tooth: '',
    date: todayISO(),
    notes: '',
    imageData: '',
  });

  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState('');
  const [newFolderName, setNewFolderName] = useState('Root Canal');
  const [galleryForm, setGalleryForm] = useState({
    folderName: 'Root Canal',
    tooth: '',
    notes: '',
    beforeImage: '',
    afterImage: '',
  });

  const patient = useMemo(
    () => patients.find((p) => String(p.id) === String(patientId)),
    [patients, patientId]
  );

  const record =
    dentalRecords && typeof dentalRecords === 'object' && !Array.isArray(dentalRecords)
      ? dentalRecords[patientId] || {}
      : {};

  const [localMedia, setLocalMedia] = useState(() => {
    const parsed = readJsonStorage(`${STORAGE_PREFIX}${patientId}`, {});
    return {
      xrays: Array.isArray(parsed.xrays) ? parsed.xrays : [],
      galleryFolders: Array.isArray(parsed.galleryFolders) ? parsed.galleryFolders : [],
      customRecords: Array.isArray(parsed.customRecords) ? parsed.customRecords : [],
    };
  });

  useEffect(() => {
    const parsed = readJsonStorage(`${STORAGE_PREFIX}${patientId}`, {});
    setLocalMedia({
      xrays: Array.isArray(parsed.xrays) ? parsed.xrays : [],
      galleryFolders: Array.isArray(parsed.galleryFolders) ? parsed.galleryFolders : [],
      customRecords: Array.isArray(parsed.customRecords) ? parsed.customRecords : [],
    });
  }, [patientId]);

  const xrays = useMemo(
    () =>
      Array.isArray(record.xrays) && record.xrays.length
        ? record.xrays
        : localMedia.xrays || [],
    [record.xrays, localMedia.xrays]
  );

  const galleryFolders = useMemo(
    () =>
      Array.isArray(record.galleryFolders) && record.galleryFolders.length
        ? record.galleryFolders
        : localMedia.galleryFolders || [],
    [record.galleryFolders, localMedia.galleryFolders]
  );

  const customRecords = useMemo(
    () =>
      Array.isArray(record.customRecords) && record.customRecords.length
        ? record.customRecords
        : localMedia.customRecords || [],
    [record.customRecords, localMedia.customRecords]
  );

  useEffect(() => {
    if (!selectedFolderId && galleryFolders.length > 0) {
      setSelectedFolderId(galleryFolders[0].id);
    }
  }, [galleryFolders, selectedFolderId]);

  const persistState = (nextXrays, nextFolders, nextCustomRecords = customRecords) => {
    const payload = {
      xrays: nextXrays,
      galleryFolders: nextFolders,
      customRecords: nextCustomRecords,
    };
    setLocalMedia(payload);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${patientId}`, JSON.stringify(payload));
    } catch {
      pushToast?.('Storage quota reached; changes kept for current session.', 'info');
    }
    if (typeof updateDentalRecord === 'function') {
      updateDentalRecord(patientId, payload);
    }
  };

  const patAppointments = useMemo(
    () =>
      (appointments || [])
        .filter((a) => String(a.patientId) === String(patientId))
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))),
    [appointments, patientId]
  );

  const patPrescriptions = useMemo(
    () => (prescriptions || []).filter((r) => String(r.patientId) === String(patientId)),
    [prescriptions, patientId]
  );

  const patInvoices = useMemo(
    () => (invoices || []).filter((i) => String(i.patientId) === String(patientId)),
    [invoices, patientId]
  );

  const overviewTreatmentPlans = useMemo(() => {
    const fromRecord = Array.isArray(record.treatmentPlans) ? record.treatmentPlans : [];
    const fromApts = patAppointments.flatMap((apt) =>
      Array.isArray(apt.treatmentPlans)
        ? apt.treatmentPlans.map((tp) => ({ ...tp, appointmentId: tp.appointmentId || apt.id }))
        : []
    );
    const merged = [...fromRecord, ...fromApts];
    const seen = new Set();
    return merged.filter((tp, i) => {
      const key = tp.id || `${tp.tooth || ''}-${tp.treatmentName || tp.treatment || i}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [record.treatmentPlans, patAppointments]);

  const historyScreeningRows = useMemo(() => {
    const rows = [];
    patAppointments.forEach((apt) => {
      const mh = apt.medicalHistory || apt.medicalRecords || apt.screening;
      if (mh && typeof mh === 'object') {
        rows.push({
          id: `SCR-${apt.id}`,
          patientId: patient?.id || patientId,
          patientName: apt.patientName || patient?.name || '—',
          date: apt.date,
          previousDentalVisit: mh.previousDentalVisit ?? mh.previousVisit ?? 'No',
          majorSurgery: mh.majorSurgery ?? mh.surgery ?? 'No',
          takingMedications: mh.takingMedications ?? mh.medications ?? 'No',
          chiefComplaint: mh.chiefComplaint ?? apt.chiefComplaint ?? '—',
          complaintDetails: mh.complaintDetails ?? mh.details ?? '—',
        });
      }
    });

    if (rows.length === 0 && patient?.medicalHistory && typeof patient.medicalHistory === 'object') {
      const mh = patient.medicalHistory;
      rows.push({
        id: `SCR-${patient.id}`,
        patientId: patient.id,
        patientName: patient.name || '—',
        date: patAppointments[0]?.date || '',
        previousDentalVisit: mh.previousDentalVisit ?? 'No',
        majorSurgery: mh.majorSurgery ?? 'No',
        takingMedications: mh.takingMedications ?? 'No',
        chiefComplaint: mh.chiefComplaint ?? '—',
        complaintDetails: mh.complaintDetails ?? '—',
      });
    }

    return rows;
  }, [patAppointments, patient, patientId]);

  const medicalRecordsRows = useMemo(() => {
    const rows = [];

    customRecords.forEach((rec, i) => {
      rows.push({
        id: rec.id || `MR-${i}`,
        patientId: patient?.id || patientId,
        patientName: rec.patientName || patient?.name || '—',
        treatment: rec.treatment || 'Treatment',
        appointmentTime: rec.appointmentTime || '—',
        date: rec.date || '',
        status: rec.status || 'Completed',
      });
    });

    patAppointments.forEach((apt) => {
      const aptPlans = Array.isArray(apt.treatmentPlans) ? apt.treatmentPlans : [];
      const treatmentDone =
        apt.treatmentDone ||
        apt.treatment ||
        apt.procedure ||
        (aptPlans.length ? aptPlans.map((p) => p.treatmentName || p.treatment).join(', ') : '');

      rows.push({
        id: apt.id,
        patientId: patient?.id || patientId,
        patientName: apt.patientName || patient?.name || '—',
        treatment:
          treatmentDone || apt.type || apt.diagnosis || apt.chiefComplaint || 'General Visit',
        appointmentTime: apt.time ? formatTime12h(apt.time) : '—',
        date: apt.date,
        status: apt.status || 'Scheduled',
      });
    });

    return rows;
  }, [customRecords, patAppointments, patient, patientId]);

  const rxMedRows = useMemo(() => {
    if (!selectedRx) return [];
    const meds = Array.isArray(selectedRx.medications) ? selectedRx.medications : [];
    if (meds.length > 0) {
      return meds.map((m, idx) => ({
        diagnosis:
          idx === 0
            ? renderSafeText(m.diagnosis || selectedRx.diagnosis, '—')
            : renderSafeText(m.diagnosis, '—'),
        medicine: [m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' · '),
      }));
    }
    if (selectedRx.diagnosis || selectedRx.medicine) {
      return [
        {
          diagnosis: renderSafeText(selectedRx.diagnosis, '—'),
          medicine: renderSafeText(selectedRx.medicine, '—'),
        },
      ];
    }
    return [];
  }, [selectedRx]);

  if (isLoading && !patient) {
    return (
      <div className="card-surface p-8 text-center text-sm text-[#5B6B82]">
        Loading patient profile...
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="card-surface p-8">
        <EmptyState
          icon={AlertCircle}
          title="Patient not found"
          description="This patient ID does not exist in the active registry."
          action={<Button onClick={() => navigate('/patients')}>Back to Patients</Button>}
        />
      </div>
    );
  }

  const activeInvoices = patInvoices.filter((i) => i.status !== 'Cancelled');
  const totalBilled = activeInvoices.reduce(
    (s, i) => s + Number(i.totalAmount ?? i.total ?? 0),
    0
  );
  const totalPaid = activeInvoices.reduce(
    (s, i) => s + Number(i.paidAmount ?? i.paid ?? 0),
    0
  );
  const pendingBalance = Math.max(0, totalBilled - totalPaid);

  const rxBrandName =
    rxSettings.clinicName || clinicSettings?.name || currentClinic?.name || 'SmileCraft Dental Care';
  const rxTagline =
    rxSettings.tagline || currentClinic?.tagline || 'Multi-Specialty Dental & Implant Studio';
  const rxPhone =
    rxSettings.phone || clinicSettings?.phone || currentClinic?.phone || '+91 98401 22440';
  const rxEmail = rxSettings.email || clinicSettings?.email || currentClinic?.email || '';
  const rxAddress =
    rxSettings.address ||
    clinicSettings?.address ||
    currentClinic?.address ||
    '42 Indiranagar 100 Feet Rd, Bengaluru, KA 560038';
  const rxAccentColor = /^#[0-9a-fA-F]{3,8}$/.test(rxSettings.accentColor || '')
    ? rxSettings.accentColor
    : '#E11D74';
  const rxLogoUrl = rxSettings.logoUrl || '';
  const rxSignatureUrl = rxSettings.signatureUrl || currentUser?.signatureUrl || '';

  const waPhone = sanitizeWhatsAppPhone(patient.phone);
  const whatsappUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
        `Hello ${patient.name || ''}, greetings from ${rxBrandName}.`
      )}`
    : '';

  const handleGoToAppointmentConsultation = (extra = {}) => {
    const latestApt = patAppointments[0];
    const appointmentId = extra.appointmentId || latestApt?.id || '';
    const payload = {
      openConsultation: true,
      openConsultAptId: appointmentId,
      patientId: patient.id,
      patientName: patient.name,
      appointmentId,
      ...extra,
    };

    try {
      sessionStorage.setItem('dentaflow_pending_consultation', JSON.stringify(payload));
    } catch {
      // ignore
    }

    const params = new URLSearchParams({
      consultation: '1',
      patientId: String(patient.id),
      ...(appointmentId ? { appointmentId: String(appointmentId) } : {}),
      ...(extra.treatmentPlan?.id ? { planId: String(extra.treatmentPlan.id) } : {}),
    });

    navigate(`/appointments?${params.toString()}`, { state: payload });
  };

  const handleGoToInvoice = () => {
    const params = new URLSearchParams({
      new: '1',
      patientId: String(patient.id),
      patientName: String(patient.name || ''),
    });
    navigate(`/billing?${params.toString()}`, {
      state: {
        newInvoice: true,
        patientId: patient.id,
        patientName: patient.name,
        patientPhone: patient.phone || '',
      },
    });
  };

  const handleCreateFolder = (e) => {
    e.preventDefault();
    const cleanName = newFolderName.trim();
    if (!cleanName) return;

    const existing = galleryFolders.find(
      (f) => String(f.name || '').toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      setSelectedFolderId(existing.id);
      pushToast?.(`Opened existing folder "${existing.name}".`, 'info');
      return;
    }

    const folder = {
      id: `FLD-${Date.now()}`,
      name: cleanName,
      createdAt: todayISO(),
      items: [],
    };
    const nextFolders = [...galleryFolders, folder];
    persistState(xrays, nextFolders);
    setSelectedFolderId(folder.id);
    setGalleryForm((prev) => ({ ...prev, folderName: cleanName }));
    pushToast?.(`Created treatment folder "${cleanName}".`, 'success');
  };

  const handleSaveGalleryItem = (e) => {
    e.preventDefault();
    const folderName = (galleryForm.folderName || newFolderName || 'Root Canal').trim();
    if (!galleryForm.beforeImage && !galleryForm.afterImage) {
      pushToast?.('Please upload at least Before or After image.', 'error');
      return;
    }

    const newItem = {
      id: `BA-${Date.now()}`,
      tooth: galleryForm.tooth.trim(),
      notes: galleryForm.notes.trim(),
      beforeImage: galleryForm.beforeImage,
      afterImage: galleryForm.afterImage,
      createdAt: todayISO(),
    };

    let nextFolders = [...galleryFolders];
    const idx = nextFolders.findIndex(
      (f) => String(f.name || '').toLowerCase() === folderName.toLowerCase()
    );

    if (idx >= 0) {
      nextFolders[idx] = {
        ...nextFolders[idx],
        items: [newItem, ...(nextFolders[idx].items || [])],
      };
      setSelectedFolderId(nextFolders[idx].id);
    } else {
      const created = {
        id: `FLD-${Date.now()}`,
        name: folderName,
        createdAt: todayISO(),
        items: [newItem],
      };
      nextFolders = [created, ...nextFolders];
      setSelectedFolderId(created.id);
    }

    persistState(xrays, nextFolders);
    pushToast?.(`Saved Before/After in "${folderName}".`, 'success');
    setGalleryModalOpen(false);
    setGalleryForm({
      folderName,
      tooth: '',
      notes: '',
      beforeImage: '',
      afterImage: '',
    });
  };

  const handleDeleteGalleryItem = (folderId, itemId) => {
    const nextFolders = galleryFolders.map((f) =>
      f.id === folderId
        ? { ...f, items: (f.items || []).filter((it) => it.id !== itemId) }
        : f
    );
    persistState(xrays, nextFolders);
    pushToast?.('Comparison removed.', 'success');
  };

  const handleSaveXray = (e) => {
    e.preventDefault();
    if (!xrayForm.imageData) {
      pushToast?.('Please choose an X-Ray image.', 'error');
      return;
    }
    const item = {
      id: `XRAY-${Date.now()}`,
      title: xrayForm.title.trim() || 'Dental X-Ray',
      tooth: xrayForm.tooth.trim(),
      date: xrayForm.date || todayISO(),
      notes: xrayForm.notes.trim(),
      imageData: xrayForm.imageData,
    };
    const nextXrays = [item, ...xrays];
    persistState(nextXrays, galleryFolders);
    pushToast?.('X-Ray uploaded.', 'success');
    setXrayModalOpen(false);
    setXrayForm({
      title: 'RVG / Dental X-Ray',
      tooth: '',
      date: todayISO(),
      notes: '',
      imageData: '',
    });
  };

  const handleDeleteXray = (id) => {
    const nextXrays = xrays.filter((x) => x.id !== id);
    persistState(nextXrays, galleryFolders);
    if (selectedXray?.id === id) setSelectedXray(null);
    pushToast?.('X-Ray deleted.', 'success');
  };

  const activeFolder =
    galleryFolders.find((f) => f.id === selectedFolderId) || galleryFolders[0] || null;

  const invoiceSubtotal = selectedInvoice
    ? Number(
        selectedInvoice.subtotal ??
          selectedInvoice.totalAmount ??
          selectedInvoice.total ??
          0
      )
    : 0;
  const invoiceDiscount = selectedInvoice ? Number(selectedInvoice.discount ?? 0) : 0;
  const invoiceTotal = selectedInvoice
    ? Number(
        selectedInvoice.totalAmount ??
          selectedInvoice.total ??
          Math.max(0, invoiceSubtotal - invoiceDiscount)
      )
    : 0;
  const invoicePaid = selectedInvoice
    ? Number(selectedInvoice.paidAmount ?? selectedInvoice.paid ?? 0)
    : 0;
  const invoiceBalance = Math.max(0, invoiceTotal - invoicePaid);
  const invoiceItems =
    Array.isArray(selectedInvoice?.items) && selectedInvoice.items.length
      ? selectedInvoice.items
      : [
          {
            description: selectedInvoice?.service || 'Dental Consultation',
            qty: 1,
            amount: invoiceTotal,
            total: invoiceTotal,
          },
        ];

  const rxAge = selectedRx?.patientAge || patient.age;
  const rxNextDate = selectedRx?.nextAppointmentDate || selectedRx?.followUpDate || '';
  const rxTreatmentGiven =
    selectedRx?.treatmentGiven ||
    selectedRx?.treatmentToBeDone ||
    selectedRx?.treatment ||
    selectedRx?.diagnosis ||
    '';

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate('/patients')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B6B82] hover:text-[#142B4A]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Patients
      </button>

      {/* Hero Profile Banner */}
      <div className="overflow-hidden rounded-[20px] bg-gradient-to-r from-[#0B1930] via-[#142B4A] to-[#1D3E68] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <Avatar name={renderSafeText(patient.name, 'Patient')} color="#65B9E8" size="xl" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-white">
                  {renderSafeText(patient.name, 'Unnamed Patient')}
                </h1>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                  ● Active Care
                </span>
                <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs text-slate-100">
                  {renderSafeText(patient.id)}
                </span>
                {patient.bloodGroup && (
                  <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs text-slate-100">
                    {renderSafeText(patient.bloodGroup)}
                  </span>
                )}
              </div>

              <p className="mt-1 text-sm text-slate-200">
                {patient.age ? `${renderSafeText(patient.age)} yrs · ` : ''}
                {renderSafeText(patient.gender, 'N/A')}
                {patient.branch ? ` · ${renderSafeText(patient.branch)}` : ''}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-200">
                {patient.phone && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1">
                    <Phone className="h-3.5 w-3.5 text-[#65B9E8]" />
                    {renderSafeText(patient.phone)}
                  </span>
                )}
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/90 px-2.5 py-1 font-semibold text-white hover:bg-emerald-600"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                )}
                {patient.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#65B9E8]" />
                    {renderSafeText(patient.email)}
                  </span>
                )}
                {patient.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#65B9E8]" />
                    {renderSafeText(patient.address)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {can?.('appointments', 'add') && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/appointments?new=1')}
              >
                <CalendarDays className="h-4 w-4" /> Appointment
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleGoToAppointmentConsultation()}
            >
              <Stethoscope className="h-4 w-4" /> Consultation
            </Button>
            <Button variant="primary" size="sm" onClick={handleGoToInvoice}>
              <Receipt className="h-4 w-4" /> Create Invoice
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-4 backdrop-blur-sm sm:grid-cols-5">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-300">
              Total Appointments
            </p>
            <p className="text-xl font-bold text-white">{patAppointments.length}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-300">Total Visits</p>
            <p className="text-xl font-bold text-white">
              {Number(patient.totalVisits ?? patAppointments.length)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-300">
              Prescriptions
            </p>
            <p className="text-xl font-bold text-white">{patPrescriptions.length}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-300">Total Paid</p>
            <p className="text-xl font-bold text-emerald-300">{formatCurrency(totalPaid)}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-300">
              Pending Balance
            </p>
            <p className="text-xl font-bold text-rose-300">{formatCurrency(pendingBalance)}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { key: 'overview', label: 'Overview' },
          { key: 'appointments', label: 'Appointments', count: patAppointments.length },
          { key: 'records', label: 'Medical Records', count: medicalRecordsRows.length },
          { key: 'prescriptions', label: 'Prescriptions', count: patPrescriptions.length },
          { key: 'billing', label: 'Invoices & Billing', count: patInvoices.length },
          { key: 'xrays', label: 'X-Rays', count: xrays.length },
          { key: 'gallery', label: 'Before / After Gallery', count: galleryFolders.length },
        ]}
      />

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="card-surface p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#0B1930]">Treatment Plans</h3>
              <p className="text-xs text-[#8492A6]">
                Opens the Consultation view inside Appointments.
              </p>
            </div>
            <Button
              size="xs"
              variant="primary"
              onClick={() => handleGoToAppointmentConsultation({ addTreatmentPlan: true })}
            >
              <Stethoscope className="h-3.5 w-3.5" /> Add / Edit Treatment Plan
            </Button>
          </div>

          {overviewTreatmentPlans.length === 0 ? (
            <p className="text-sm text-[#8492A6]">
              No treatment plans created yet. Click Add / Edit Treatment Plan to open Consultation.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {overviewTreatmentPlans.map((tp, idx) => (
                <div
                  key={tp.id || idx}
                  onClick={() =>
                    handleGoToAppointmentConsultation({
                      treatmentPlan: tp,
                      tooth: tp.tooth,
                      appointmentId: tp.appointmentId,
                    })
                  }
                  className="flex cursor-pointer items-center justify-between rounded-[12px] border border-[#E7ECF2] bg-[#F7F9FC]/60 p-4 text-sm hover:border-[#142B4A]/40"
                >
                  <div>
                    <p className="font-semibold text-[#0B1930]">
                      Tooth #{renderSafeText(tp.tooth)} —{' '}
                      {renderSafeText(tp.treatment || tp.treatmentName)}
                    </p>
                    <p className="text-xs text-[#8492A6]">
                      {renderSafeText(tp.diagnosis, '')}
                      {tp.plannedDate ? ` · ${formatDate(tp.plannedDate)}` : ''}
                    </p>
                  </div>
                  <Badge dot>{renderSafeText(tp.status, 'Planned')}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Appointments Tab */}
      {activeTab === 'appointments' && (
        <div className="card-surface overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                <th className="px-5 py-3">ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {patAppointments.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => handleGoToAppointmentConsultation({ appointmentId: a.id })}
                  className="cursor-pointer hover:bg-[#F7F9FC]"
                >
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-[#142B4A]">
                    {a.id}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#0B1930]">
                    {renderSafeText(a.patientName || patient.name)}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-semibold text-[#0B1930]">{formatDate(a.date)}</p>
                    <p className="text-[#8492A6]">{a.time ? formatTime12h(a.time) : '—'}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#334155]">
                    {renderSafeText(a.doctorName)}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#334155]">
                    {renderSafeText(a.type)}
                  </td>
                  <td className="px-5 py-3">
                    <Badge dot>{renderSafeText(a.status, 'Scheduled')}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {patAppointments.length === 0 && (
            <div className="p-8">
              <EmptyState icon={CalendarDays} title="No appointments for this patient" />
            </div>
          )}
        </div>
      )}

      {/* Medical Records Tab */}
      {activeTab === 'records' && (
        <div className="space-y-4">
          <div className="card-surface overflow-x-auto">
            <div className="border-b border-[#E7ECF2] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#0B1930]">
                Appointment Medical Screening & History
              </h3>
              <p className="text-xs text-[#8492A6]">
                Captured from Book Appointment popup (hospital visits, surgery, medications).
              </p>
            </div>
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                  <th className="px-5 py-3">Patient ID</th>
                  <th className="px-4 py-3">Patient Name</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Previous Dental Visit</th>
                  <th className="px-4 py-3">Any Major Surgery?</th>
                  <th className="px-4 py-3">Taking Medications?</th>
                  <th className="px-4 py-3">Chief Complaint</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {historyScreeningRows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-[#142B4A]">
                      {row.patientId}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#0B1930]">
                      {renderSafeText(row.patientName)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#334155]">
                      {row.date ? formatDate(row.date) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs">{renderSafeText(row.previousDentalVisit)}</td>
                    <td className="px-4 py-3 text-xs">{renderSafeText(row.majorSurgery)}</td>
                    <td className="px-4 py-3 text-xs">{renderSafeText(row.takingMedications)}</td>
                    <td className="px-4 py-3 text-xs">{renderSafeText(row.chiefComplaint)}</td>
                    <td className="px-5 py-3 text-xs">{renderSafeText(row.complaintDetails)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {historyScreeningRows.length === 0 && (
              <div className="p-6 text-center text-xs text-[#8492A6]">
                No screening history recorded yet.
              </div>
            )}
          </div>

          <div className="card-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E7ECF2] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-[#0B1930]">Medical Records Table</h3>
                <p className="text-xs text-[#8492A6]">
                  Patient ID, patient name, treatment, appointment time, date, and status.
                </p>
              </div>
              <Button
                size="xs"
                variant="soft"
                onClick={() => handleGoToAppointmentConsultation({ openChart: true })}
              >
                Edit Chart & Notes
              </Button>
            </div>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                  <th className="px-5 py-3">Patient ID</th>
                  <th className="px-4 py-3">Patient Name</th>
                  <th className="px-4 py-3">Treatment</th>
                  <th className="px-4 py-3">Appointment Time</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {medicalRecordsRows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-[#142B4A]">
                      {r.patientId}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#0B1930]">
                      {renderSafeText(r.patientName || patient.name)}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#0B1930]">
                      {renderSafeText(r.treatment)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#8492A6]">{r.appointmentTime}</td>
                    <td className="px-4 py-3 text-xs text-[#334155]">
                      {r.date ? formatDate(r.date) : '—'}
                    </td>
                    <td className="px-5 py-3">
                      <Badge dot>{renderSafeText(r.status)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {medicalRecordsRows.length === 0 && (
              <div className="p-8">
                <EmptyState icon={ClipboardList} title="No medical records yet" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Prescriptions Tab */}
      {activeTab === 'prescriptions' && (
        <div className="space-y-4">
          {patPrescriptions.map((rx) => (
            <div
              key={rx.id}
              className="card-surface flex flex-wrap items-center justify-between gap-6 p-5"
            >
              <div className="flex flex-wrap items-center gap-4">
                <span className="font-mono text-xs font-semibold text-[#142B4A]">{rx.id}</span>
                <span className="text-sm font-bold text-[#0B1930]">
                  {renderSafeText(rx.patientName || patient.name)}
                </span>
                <span className="text-xs text-[#64748B]">
                  {renderSafeText(rx.diagnosis || 'Prescription')}
                </span>
                <span className="text-xs text-[#8492A6]">
                  {rx.date ? formatDate(rx.date) : '—'}
                </span>
              </div>
              <Button size="sm" variant="primary" onClick={() => setSelectedRx(rx)}>
                <Eye className="h-4 w-4" /> Open Prescription
              </Button>
            </div>
          ))}
          {patPrescriptions.length === 0 && (
            <div className="card-surface p-8">
              <EmptyState icon={FileText} title="No prescriptions yet" />
            </div>
          )}
        </div>
      )}

      {/* Billing Tab */}
      {activeTab === 'billing' && (
        <div className="card-surface overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[11px] font-semibold uppercase text-[#8492A6]">
                <th className="px-5 py-3">Invoice</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {patInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#F7F9FC]">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-[#142B4A]">
                    {inv.id}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#0B1930]">
                    {renderSafeText(inv.patientName || patient.name)}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {inv.date ? formatDate(inv.date) : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    {formatCurrency(inv.totalAmount ?? inv.total ?? 0)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge dot>{renderSafeText(inv.status, 'Pending')}</Badge>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      size="xs"
                      variant="soft"
                      onClick={() => setSelectedInvoice(inv)}
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {patInvoices.length === 0 && (
            <div className="p-8">
              <EmptyState icon={Receipt} title="No invoices for this patient" />
            </div>
          )}
        </div>
      )}

      {/* X-Rays Tab */}
      {activeTab === 'xrays' && (
        <div className="card-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#0B1930]">X-Rays & Scans</h3>
            <Button size="sm" variant="primary" onClick={() => setXrayModalOpen(true)}>
              <Upload className="h-4 w-4" /> Upload X-Ray
            </Button>
          </div>
          {xrays.length === 0 ? (
            <EmptyState icon={ScanLine} title="No X-Rays uploaded yet" />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {xrays.map((x) => (
                <div
                  key={x.id}
                  className="overflow-hidden rounded-xl border border-[#E7ECF2] bg-[#F8FAFC]"
                >
                  <img
                    src={x.imageData}
                    alt={x.title}
                    className="h-44 w-full object-cover cursor-pointer"
                    onClick={() => setSelectedXray(x)}
                  />
                  <div className="flex items-center justify-between p-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#0B1930]">{x.title}</p>
                      <p className="text-[#8492A6]">{formatDate(x.date)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteXray(x.id)}
                      className="rounded p-1 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Gallery Tab */}
      {activeTab === 'gallery' && (
        <div className="card-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <form onSubmit={handleCreateFolder} className="flex items-center gap-2">
              <Input
                placeholder="New treatment folder..."
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                className="w-48"
              />
              <Button type="submit" size="sm" variant="secondary">
                <FolderPlus className="h-4 w-4" /> Create Folder
              </Button>
            </form>
            <Button size="sm" variant="primary" onClick={() => setGalleryModalOpen(true)}>
              <Upload className="h-4 w-4" /> Add Before / After
            </Button>
          </div>

          {galleryFolders.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {galleryFolders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFolderId(f.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    activeFolder?.id === f.id
                      ? 'bg-[#142B4A] text-white'
                      : 'bg-[#F1F5F9] text-[#334155]'
                  }`}
                >
                  {f.name} ({(f.items || []).length})
                </button>
              ))}
            </div>
          )}

          {!activeFolder || !(activeFolder.items || []).length ? (
            <EmptyState icon={Images} title="No Before / After comparisons yet" />
          ) : (
            <div className="space-y-6">
              {activeFolder.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#E7ECF2] bg-white p-4 space-y-3"
                >
                  <BeforeAfterSlider
                    beforeSrc={item.beforeImage}
                    afterSrc={item.afterImage}
                    title={activeFolder.name}
                    tooth={item.tooth}
                    notes={item.notes}
                  />
                  <div className="flex justify-end">
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => handleDeleteGalleryItem(activeFolder.id, item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Upload X-Ray Modal */}
      <Modal
        open={xrayModalOpen}
        onClose={() => setXrayModalOpen(false)}
        title="Upload X-Ray"
        size="md"
      >
        <form onSubmit={handleSaveXray} className="space-y-3">
          <Input
            label="Title"
            value={xrayForm.title}
            onChange={(e) => setXrayForm((p) => ({ ...p, title: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Tooth #"
              value={xrayForm.tooth}
              onChange={(e) => setXrayForm((p) => ({ ...p, tooth: e.target.value }))}
            />
            <Input
              label="Date"
              type="date"
              value={xrayForm.date}
              onChange={(e) => setXrayForm((p) => ({ ...p, date: e.target.value }))}
            />
          </div>
          <Input
            type="file"
            accept="image/*"
            label="X-Ray Image *"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const dataUrl = await readFileAsDataUrl(file);
              setXrayForm((p) => ({ ...p, imageData: dataUrl }));
            }}
          />
          <Input
            label="Notes"
            value={xrayForm.notes}
            onChange={(e) => setXrayForm((p) => ({ ...p, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setXrayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save X-Ray
            </Button>
          </div>
        </form>
      </Modal>

      {/* Gallery Modal */}
      <Modal
        open={galleryModalOpen}
        onClose={() => setGalleryModalOpen(false)}
        title="Add Before / After Comparison"
        size="md"
      >
        <form onSubmit={handleSaveGalleryItem} className="space-y-3">
          <Select
            label="Folder"
            value={galleryForm.folderName}
            onChange={(e) => setGalleryForm((p) => ({ ...p, folderName: e.target.value }))}
          >
            {['Root Canal', 'Crowns', 'Aligners', 'Implants', 'Whitening'].map((fn) => (
              <option key={fn} value={fn}>
                {fn}
              </option>
            ))}
          </Select>
          <Input
            label="Tooth #"
            value={galleryForm.tooth}
            onChange={(e) => setGalleryForm((p) => ({ ...p, tooth: e.target.value }))}
          />
          <Input
            type="file"
            accept="image/*"
            label="Before Image"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const dataUrl = await readFileAsDataUrl(file);
              setGalleryForm((p) => ({ ...p, beforeImage: dataUrl }));
            }}
          />
          <Input
            type="file"
            accept="image/*"
            label="After Image"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const dataUrl = await readFileAsDataUrl(file);
              setGalleryForm((p) => ({ ...p, afterImage: dataUrl }));
            }}
          />
          <Input
            label="Notes"
            value={galleryForm.notes}
            onChange={(e) => setGalleryForm((p) => ({ ...p, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setGalleryModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Comparison
            </Button>
          </div>
        </form>
      </Modal>

      {/* X-Ray Preview */}
      <Modal
        open={Boolean(selectedXray)}
        onClose={() => setSelectedXray(null)}
        title={selectedXray?.title || 'X-Ray'}
        size="lg"
      >
        {selectedXray && (
          <img
            src={selectedXray.imageData}
            alt={selectedXray.title}
            className="max-h-[70vh] w-full rounded-xl object-contain"
          />
        )}
      </Modal>

      {/* 1. Prescription Details Modal */}
      <Modal
        open={Boolean(selectedRx)}
        onClose={() => setSelectedRx(null)}
        title="Prescription Details"
        size="lg"
      >
        {selectedRx && (
          <div className="space-y-4">
            <div
              id="dentaflow-print-prescription"
              className="relative space-y-5 overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white p-6"
            >
              <PrescriptionWatermark />

              <div
                className="flex flex-wrap items-start justify-between gap-4 border-b-2 pb-4"
                style={{ borderColor: rxAccentColor }}
              >
                <div className="flex items-start gap-3">
                  {rxLogoUrl && (
                    <img
                      src={rxLogoUrl}
                      alt={rxBrandName}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="h-12 w-12 rounded-xl object-cover"
                    />
                  )}
                  <div>
                    <h4 className="text-xl font-bold" style={{ color: rxAccentColor }}>
                      {rxBrandName}
                    </h4>
                    <p className="text-xs text-[#64748B]">{rxTagline}</p>
                    <p className="text-xs text-[#64748B]">
                      {[rxAddress, rxPhone].filter(Boolean).join(' · ')}
                    </p>
                    {rxEmail && <p className="text-xs text-[#64748B]">{rxEmail}</p>}
                  </div>
                </div>

                <div className="text-right text-xs">
                  <p className="text-sm font-bold" style={{ color: rxAccentColor }}>
                    {renderSafeText(selectedRx.doctorName || currentUser?.name || 'Dr. Aarav Sharma')}
                  </p>
                  <p className="text-[#64748B]">ID: {renderSafeText(patient.id)}</p>
                  <p className="text-[#64748B]">
                    Issued: {selectedRx.date ? formatDate(selectedRx.date) : '—'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E7ECF2] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8492A6]">
                    Patient & Age
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#0B1930]">{patient.name}</p>
                  <p className="text-[#5B6B82]">Age: {rxAge ? `${rxAge} yrs` : '—'}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8492A6]">
                    Treatment Given
                  </p>
                  <p className="mt-1 font-semibold text-[#0B1930]">
                    {renderSafeText(rxTreatmentGiven, '—')}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8492A6]">
                    Next Treatment Date
                  </p>
                  <p
                    className="mt-1 inline-flex items-center gap-1 font-semibold"
                    style={{ color: rxNextDate ? '#0B1930' : rxAccentColor }}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {rxNextDate ? formatDate(rxNextDate) : 'Not scheduled'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-bold" style={{ color: rxAccentColor }}>
                  ℞ Medications
                </p>
                <div className="overflow-hidden rounded-xl border border-[#E7ECF2]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E7ECF2] bg-[#F8FAFC] text-[10px] font-semibold uppercase text-[#8492A6]">
                        <th className="px-4 py-2.5">Diagnosis</th>
                        <th className="px-4 py-2.5">Medicine</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {rxMedRows.length > 0 ? (
                        rxMedRows.map((row, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2.5 text-[#334155]">{row.diagnosis}</td>
                            <td className="px-4 py-2.5 font-semibold text-[#0B1930]">
                              {row.medicine}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="px-4 py-2.5 text-[#334155]">
                            {renderSafeText(selectedRx.diagnosis, '—')}
                          </td>
                          <td className="px-4 py-2.5 text-[#8492A6]">No medicines listed</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedRx.notes && (
                <div className="rounded-xl border border-[#E7ECF2] bg-[#F8FAFC] px-4 py-3 text-xs text-[#334155]">
                  <strong className="text-[#0B1930]">Doctor Notes: </strong>
                  {renderSafeText(selectedRx.notes)}
                </div>
              )}

              <div className="flex justify-end pt-3">
                <div className="w-48 border-t border-[#334155] pt-1 text-center">
                  {rxSignatureUrl && (
                    <img
                      src={rxSignatureUrl}
                      alt="Signature"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="mx-auto mb-1 h-10 object-contain"
                    />
                  )}
                  <p className="text-[11px] font-semibold text-[#0B1930]">
                    {renderSafeText(selectedRx.doctorName || currentUser?.name || 'Dr. Aarav Sharma')}
                  </p>
                </div>
              </div>
            </div>

            <div className="no-print flex flex-wrap justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setSelectedRx(null)}>
                Close
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  printOnlyElement(
                    'dentaflow-print-prescription',
                    `Prescription_${patient.name}_${selectedRx.id}`
                  )
                }
              >
                <Printer className="h-4 w-4" /> Print
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  downloadPrintableHtmlPdf(
                    'dentaflow-print-prescription',
                    `Prescription_${patient.name}_${selectedRx.id}`
                  )
                }
              >
                <Download className="h-4 w-4" /> Download PDF
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* 2. Invoice Details Modal */}
      <Modal
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={`Invoice Details — ${selectedInvoice?.id || ''}`}
        size="lg"
      >
        {selectedInvoice && (
          <div className="space-y-4">
            <div
              id="dentaflow-print-invoice"
              className="space-y-5 rounded-2xl border border-[#E7ECF2] bg-white p-6 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7ECF2] pb-4">
                <div>
                  <h4 className="text-lg font-bold text-[#0B1930]">{rxBrandName}</h4>
                  <p className="text-xs text-[#64748B]">{rxAddress}</p>
                  <p className="text-xs text-[#64748B]">{rxPhone}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-bold text-[#0B1930]">
                    {selectedInvoice.id}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Date: {selectedInvoice.date ? formatDate(selectedInvoice.date) : '—'}
                  </p>
                  <div className="mt-1">
                    <Badge dot>{renderSafeText(selectedInvoice.status, 'Pending')}</Badge>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7ECF2] pb-4 text-xs">
                <div>
                  <p className="text-[11px] text-[#8492A6]">Billed To</p>
                  <p className="mt-0.5 text-sm font-bold text-[#0B1930]">
                    {renderSafeText(selectedInvoice.patientName || patient.name)}
                  </p>
                  {patient.phone && (
                    <p className="text-[#64748B]">{renderSafeText(patient.phone)}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#8492A6]">Consulting Doctor</p>
                  <p className="mt-0.5 text-sm font-bold text-[#0B1930]">
                    {renderSafeText(selectedInvoice.doctorName || currentUser?.name || 'Dr. Rohan Kulkarni')}
                  </p>
                  {patient.branch && (
                    <p className="text-[#64748B]">{renderSafeText(patient.branch)}</p>
                  )}
                </div>
              </div>

              <div className="overflow-hidden border-b border-[#E7ECF2]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E7ECF2] text-[10px] font-semibold uppercase text-[#8492A6]">
                      <th className="py-2.5">Service / Medicine Description</th>
                      <th className="py-2.5 text-right">Quantity</th>
                      <th className="py-2.5 text-right">Amount</th>
                      <th className="py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {invoiceItems.map((it, idx) => {
                      const qty = Number(it.qty ?? it.quantity ?? 1);
                      const amt = Number(it.amount ?? it.rate ?? it.price ?? 0);
                      const lineTotal = Number(it.total ?? qty * amt);
                      return (
                        <tr key={idx}>
                          <td className="py-3 font-medium text-[#0B1930]">
                            {renderSafeText(it.description || it.name, 'Dental Consultation')}
                          </td>
                          <td className="py-3 text-right text-[#334155]">{qty}</td>
                          <td className="py-3 text-right text-[#334155]">
                            {formatCurrency(amt)}
                          </td>
                          <td className="py-3 text-right font-semibold text-[#0B1930]">
                            {formatCurrency(lineTotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <div className="w-60 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#64748B]">
                    <span>Subtotal</span>
                    <span>{formatCurrency(invoiceSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Discount</span>
                    <span>-{formatCurrency(invoiceDiscount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E7ECF2] pt-1.5 text-sm font-bold text-[#0B1930]">
                    <span>Total</span>
                    <span>{formatCurrency(invoiceTotal)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-emerald-600">
                    <span>Paid</span>
                    <span>{formatCurrency(invoicePaid)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-rose-600">
                    <span>Balance Due</span>
                    <span>{formatCurrency(invoiceBalance)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="no-print flex flex-wrap justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setSelectedInvoice(null)}>
                Close
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  printOnlyElement(
                    'dentaflow-print-invoice',
                    `Invoice_${patient.name}_${selectedInvoice.id}`
                  )
                }
              >
                <Printer className="h-4 w-4" /> Print
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  downloadPrintableHtmlPdf(
                    'dentaflow-print-invoice',
                    `Invoice_${patient.name}_${selectedInvoice.id}`
                  )
                }
              >
                <Download className="h-4 w-4" /> Download PDF
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default PatientProfilePage;
