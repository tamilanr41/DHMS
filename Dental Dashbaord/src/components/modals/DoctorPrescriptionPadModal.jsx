import { useEffect, useRef, useState } from 'react';
import {
  Pencil, Eraser, RotateCcw, Trash2, Printer, Save, X, Sparkles,
} from 'lucide-react';
import { Button } from '../ui';
import { formatDate, todayISO } from '../../utils/formatters';
import { useApp } from '../../context/AppContext';

const INK_COLORS = [
  { id: 'blue', label: 'Medical Blue', value: '#1d4ed8', ring: 'ring-blue-600' },
  { id: 'black', label: 'Midnight Black', value: '#0f172a', ring: 'ring-slate-900' },
  { id: 'red', label: 'Alert Red', value: '#dc2626', ring: 'ring-red-600' },
  { id: 'green', label: 'Clinical Green', value: '#15803d', ring: 'ring-emerald-600' },
];

const PEN_WIDTHS = [
  { id: 'fine', label: 'Fine', value: 1.8 },
  { id: 'normal', label: 'Normal', value: 3.0 },
  { id: 'bold', label: 'Bold', value: 5.0 },
];

const QUICK_RX_TEMPLATES = [
  {
    name: 'Extraction / Post-Op Pain',
    text: '1. Tab. Zerodol-P (Aceclofenac + Paracetamol) 1 tab BID x 3 days (after food)\n2. Cap. Amoxicillin 500mg 1 cap TID x 5 days\n3. Tab. Pan-40 1 tab OD before breakfast x 5 days\n4. Warm salt water rinse after 24 hours.',
  },
  {
    name: 'Acute Dental Abscess',
    text: '1. Tab. Augmentin 625mg 1 tab BID x 5 days (after food)\n2. Tab. Metrogyl 400mg 1 tab TID x 5 days\n3. Tab. Zerodol-SP 1 tab BID x 3 days\n4. Tab. Pan-40 1 tab OD x 5 days',
  },
  {
    name: 'Gingivitis & Scaling Care',
    text: '1. Hexidine 0.2% mouthwash 10ml rinse BID x 14 days\n2. Tab. Limcee 500mg chewable 1 tab OD x 15 days\n3. Gentle soft brushing technique instructed.',
  },
  {
    name: 'Oral Ulcer Relief',
    text: '1. Kenalog / Dologel CT paste apply TID on ulcers before meals x 5 days\n2. Cap. Becosules-Z 1 cap OD x 15 days',
  },
];

export function DoctorPrescriptionPadModal({
  isOpen,
  onClose,
  patient,
  dentistName,
  dentistRegNo,
  dentistDegree,
  onSavePrescription,
  initialNotes = '',
}) {
  const { currentClinic, currentUser } = useApp() || {};
  const [rxSettings, setRxSettings] = useState(() => {
    try {
      const raw = window.localStorage.getItem('dentaflow_rx_settings_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const syncRx = (e) => {
      if (e?.detail) {
        setRxSettings(e.detail);
      } else {
        try {
          const raw = window.localStorage.getItem('dentaflow_rx_settings_v1');
          setRxSettings(raw ? JSON.parse(raw) : {});
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('dentaflow:rx-settings-updated', syncRx);
    if (isOpen) syncRx();
    return () => window.removeEventListener('dentaflow:rx-settings-updated', syncRx);
  }, [isOpen]);

  const accentColor = rxSettings.accentColor || '#142B4A';
  const resolvedClinicName = rxSettings.clinicName || currentClinic?.name || 'Dental Clinic';
  const resolvedTagline = rxSettings.tagline || currentClinic?.tagline || 'Multi-Specialty Dental Studio';
  const resolvedAddress = rxSettings.address || currentClinic?.address || currentClinic?.city || '';
  const resolvedPhone = rxSettings.phone || currentClinic?.phone || '';
  const resolvedEmail = rxSettings.email || currentClinic?.email || '';
  const resolvedLogoUrl = rxSettings.logoUrl || '';
  const resolvedSignatureUrl = rxSettings.signatureUrl || currentUser?.signatureUrl || '';
  const resolvedDefaultNotes = rxSettings.defaultNotes || '';
  const resolvedDoctorName = dentistName || currentUser?.name || 'Consulting Doctor';
  const resolvedStaffId = currentUser?.staffId || currentUser?.id || '';
  const resolvedRegNo = dentistRegNo || currentClinic?.regNumber || currentUser?.regNo || '';
  const rawDegree = dentistDegree || currentUser?.qualification || currentUser?.specialty || '';
  const resolvedDegree = rawDegree && rawDegree !== resolvedRegNo ? rawDegree : '';
  const canvasRef = useRef(null);
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState(INK_COLORS[0].value);
  const [width, setWidth] = useState(PEN_WIDTHS[1].value);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokeHistory, setStrokeHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [printedDate] = useState(todayISO());
  const [rxNotes, setRxNotes] = useState(initialNotes);
  const [followUpDays] = useState('5');
  const [showTemplates, setShowTemplates] = useState(false);

  useEffect(() => {
    setRxNotes(initialNotes || '');
  }, [initialNotes, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const blank = canvas.toDataURL('image/png');
      setStrokeHistory([blank]);
      setHistoryIndex(0);
    }, 30);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const saveState = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    setStrokeHistory((prev) => {
      const next = prev.slice(0, historyIndex + 1);
      return [...next, dataUrl];
    });
    setHistoryIndex((prev) => prev + 1);
  };

  const undo = () => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    const targetData = strokeHistory[nextIdx];
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.src = targetData;
    img.onload = () => {
      const dpr = window.devicePixelRatio || 1;
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.drawImage(img, 0, 0, canvas.width / dpr, canvas.height / dpr);
      setHistoryIndex(nextIdx);
    };
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    saveState();
  };

  const getCanvasCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const coords = getCanvasCoords(e);
    canvas.setPointerCapture?.(e.pointerId);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const coords = getCanvasCoords(e);
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = width * 4;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
    }
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const stopDrawing = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.closePath();
    setIsDrawing(false);
    saveState();
  };

  const handlePrintRxSheet = () => {
    const canvas = canvasRef.current;
    const handwritingPng = canvas ? canvas.toDataURL('image/png') : '';
    const esc = (v) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const allergyHtml =
      patient?.allergies && String(patient.allergies).toLowerCase() !== 'none'
        ? `<div style="padding:4px 10px;border-radius:6px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:11px;font-weight:700;">Allergy: ${esc(patient.allergies)}</div>`
        : '';

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Prescription-${esc(patient?.name || 'Patient')}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 20px; font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif; color: #0f172a; background: #f1f5f9; }
    .toolbar { max-width: 780px; margin: 0 auto 12px; display: flex; justify-content: flex-end; gap: 8px; }
    .btn { border: 0; border-radius: 9px; padding: 9px 16px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .btn-primary { background: linear-gradient(90deg,#0ea5e9,#2563eb); color: #fff; }
    .btn-close { background: #fff; color: #334155; border: 1px solid #cbd5e1; }
    .sheet { max-width: 780px; min-height: 980px; margin: 0 auto; background: #fff; border: 1px solid #dbeafe; border-radius: 14px; padding: 32px 36px; display: flex; flex-direction: column; justify-content: space-between; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { border: 0; border-radius: 0; padding: 0; max-width: 100%; min-height: 94vh; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-close" onclick="window.close()">Close</button>
    <button class="btn btn-primary" onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="sheet">
    <div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2.5px solid #0b1c3d;padding-bottom:14px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:48px;height:48px;border-radius:12px;background:linear-gradient(135deg,#1d4ed8,#3730a3);color:#fff;font-weight:900;font-size:19px;display:flex;align-items:center;justify-content:center;">ZX</div>
          <div>
            <h1 style="margin:0;font-size:19px;font-weight:900;color:#07142b;text-transform:uppercase;">ZhanX Dental Care &amp; Speciality Clinic</h1>
            <p style="margin:2px 0 0;font-size:11px;font-weight:600;color:#475569;">Center for Advanced Oral Surgery, Implantology &amp; Aesthetic Dentistry</p>
            <p style="margin:2px 0 0;font-size:10px;font-family:monospace;color:#64748b;">Reg. No: <strong style="color:#0f172a;">${esc(dentistRegNo)}</strong> · NABH Accredited Practice</p>
          </div>
        </div>
        <div style="text-align:right;font-size:11px;line-height:1.4;color:#475569;">
          <p style="margin:0;font-weight:800;color:#07142b;">${esc(dentistName)}</p>
          <p style="margin:0;font-size:10px;">${esc(dentistDegree)}</p>
          <p style="margin:4px 0 0;font-family:monospace;font-size:10px;">+91 98400 12345 / 044-28114400</p>
          <p style="margin:0;font-size:9.5px;color:#64748b;">124, Cathedral Road, Chennai - 600086</p>
        </div>
      </div>

      <div style="margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:12px;">
        <div style="display:flex;gap:22px;flex-wrap:wrap;">
          <div><div style="font-size:9.5px;font-weight:700;text-transform:uppercase;color:#64748b;">Patient Name</div><div style="font-weight:800;color:#0f172a;font-size:14px;">${esc(patient?.name || 'Walk-in Consultation')}</div></div>
          <div><div style="font-size:9.5px;font-weight:700;text-transform:uppercase;color:#64748b;">UHID / File</div><div style="font-family:monospace;font-weight:700;color:#334155;">${esc(patient?.id || 'P-NEW')}</div></div>
          <div><div style="font-size:9.5px;font-weight:700;text-transform:uppercase;color:#64748b;">Age / Gender</div><div style="font-weight:600;color:#334155;">${patient?.age ? `${esc(patient.age)} yrs` : '—'} · ${esc(patient?.gender || '—')}</div></div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          ${allergyHtml}
          <div style="text-align:right;"><div style="font-size:9.5px;font-weight:700;text-transform:uppercase;color:#64748b;">Date</div><div style="font-family:monospace;font-weight:700;color:#0f172a;">${esc(formatDate(printedDate))}</div></div>
        </div>
      </div>

      <div style="position:relative;margin-top:20px;min-height:540px;padding:18px;border:1px dashed #cbd5e1;border-radius:12px;">
        <div style="font-family:Georgia,serif;font-size:64px;font-weight:900;color:#cbd5e1;line-height:1;margin-bottom:8px;">℞</div>
        ${rxNotes ? `<div style="font-family:monospace;font-size:12.5px;line-height:1.7;white-space:pre-wrap;color:#0f172a;margin-bottom:12px;">${esc(rxNotes)}</div>` : ''}
        ${handwritingPng ? `<img src="${handwritingPng}" alt="Doctor Handwriting" style="width:100%;max-height:480px;object-fit:contain;display:block;" />` : ''}
      </div>
    </div>

    <div style="border-top:2px solid #e2e8f0;padding-top:12px;font-size:10.5px;color:#64748b;">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;">
        <div style="line-height:1.55;">
          <p style="margin:0;font-weight:700;color:#334155;">Clinical Advice &amp; Warnings:</p>
          <p style="margin:2px 0 0;">• Take full course of antibiotics as prescribed. Do not stop midway.</p>
          <p style="margin:0;">• Avoid hard, crunchy or very hot food for 24 hours following procedure.</p>
          <p style="margin:0;">• In case of severe pain, bleeding, or rash, contact clinic emergency immediately.</p>
          <p style="margin:4px 0 0;font-family:monospace;color:#64748b;">Next Review: Within ${esc(followUpDays)} days</p>
        </div>
        <div style="text-align:center;min-width:160px;">
          <div style="height:30px;font-family:Georgia,serif;font-style:italic;font-weight:700;color:#0f172a;font-size:15px;">${esc(dentistName.split(' ')[1] || dentistName)}</div>
          <div style="border-top:1px solid #94a3b8;padding-top:4px;">
            <p style="margin:0;font-weight:800;color:#07142b;font-size:12px;">${esc(dentistName)}</p>
            <p style="margin:0;font-size:9.5px;">Authorized Signature &amp; Stamp</p>
          </div>
        </div>
      </div>
      <div style="margin-top:12px;padding-top:6px;border-top:1px solid #f1f5f9;display:flex;justify-content:space-between;font-family:monospace;font-size:9px;color:#94a3b8;">
        <span>ZHANX-RX-DIGITAL-SIGN · AUTHENTIC ELECTRONIC DENTAL RECORD</span>
        <span>VALID FOR PHARMACY DISPENSING</span>
      </div>
    </div>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=900,height=780');
    if (!win) {
      window.print();
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    const handwritingPng = canvas ? canvas.toDataURL('image/png') : null;
    onSavePrescription?.({
      notes: rxNotes,
      handwritingData: handwritingPng,
      followUpDays,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#020617]/80 p-2 backdrop-blur-md overflow-y-auto">
      <div className="relative flex max-h-[96vh] w-full max-w-5xl flex-col rounded-3xl border border-slate-700/70 bg-slate-900 shadow-2xl">
        {/* Top Control Bar (Exact DHMS) */}
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-t-3xl border-b border-slate-700/80 bg-slate-950/90 px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-md">
              <Pencil size={18} />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">Doctor Stylus Prescription Pad</h2>
              <p className="text-[11px] text-slate-400">Authentic clinic letterhead with tablet pen handwriting</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Ink Colors */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-2 py-1">
              {INK_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => { setColor(c.value); setTool('pen'); }}
                  className={`h-6 w-6 rounded-full transition-transform hover:scale-110 cursor-pointer ${
                    color === c.value && tool === 'pen' ? `ring-2 ring-white scale-110 ${c.ring}` : 'opacity-80'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>

            {/* Stroke Width */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 p-0.5">
              {PEN_WIDTHS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWidth(w.value)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    width === w.value ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            {/* Tools */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 p-0.5">
              <button
                type="button"
                onClick={() => setTool('pen')}
                title="Pen Mode"
                className={`flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${
                  tool === 'pen' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                onClick={() => setTool('eraser')}
                title="Eraser"
                className={`flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${
                  tool === 'eraser' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Eraser size={14} />
              </button>
              <button
                type="button"
                onClick={undo}
                disabled={historyIndex <= 0}
                title="Undo last stroke"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                onClick={clearCanvas}
                title="Clear all handwriting"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-950 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowTemplates((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
            >
              <Sparkles size={13} /> Rx Chips
            </button>

            <button
              type="button"
              onClick={handlePrintRxSheet}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
            >
              <Printer size={13} /> Print
            </button>

            <Button size="sm" variant="primary" onClick={handleSave}>
              <Save size={13} /> Save Prescription
            </Button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Quick Dental Rx Templates Bar */}
        {showTemplates && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-700/60 bg-slate-950/60 px-4 py-2 text-xs">
            <span className="font-semibold text-slate-400">1-Click Prescriptions:</span>
            {QUICK_RX_TEMPLATES.map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => setRxNotes((prev) => (prev ? `${prev}\n\n${t.text}` : t.text))}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-blue-500 hover:text-white transition cursor-pointer"
              >
                + {t.name}
              </button>
            ))}
          </div>
        )}

        {/* Authentic Printable Medical Stationery Sheet */}
        <div className="flex flex-1 justify-center overflow-y-auto bg-slate-900/60 p-4 md:p-6">
          <div className="relative flex min-h-[700px] w-full max-w-3xl flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-xl md:p-8">
            <div>
              {/* Clinic Letterhead (Matches Profile & Settings → Prescription Setup 1:1) */}
              <div
                className="flex flex-wrap items-start justify-between gap-3 border-b-2 pb-3"
                style={{ borderColor: accentColor }}
              >
                <div className="flex items-start gap-3">
                  {resolvedLogoUrl ? (
                    <img
                      src={resolvedLogoUrl}
                      alt={resolvedClinicName}
                      className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-extrabold text-white"
                      style={{ backgroundColor: accentColor }}
                    >
                      Rx
                    </div>
                  )}
                  <div>
                    <h1
                      className="text-lg font-extrabold tracking-tight"
                      style={{ color: accentColor }}
                    >
                      {resolvedClinicName}
                    </h1>
                    <p className="text-[11.5px] font-medium text-slate-600">
                      {resolvedTagline}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {[resolvedAddress, resolvedPhone, resolvedEmail].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="text-right text-[11px] leading-tight text-slate-500">
                  <p className="font-bold text-slate-900">{resolvedDoctorName}</p>
                  {resolvedStaffId && <p className="text-[10px] font-mono">ID: {resolvedStaffId}</p>}
                  {resolvedDegree && <p className="text-[10px] text-slate-500">{resolvedDegree}</p>}
                  {resolvedRegNo && (
                    <p className="text-[10px] font-mono text-slate-400">Reg: {resolvedRegNo}</p>
                  )}
                </div>
              </div>

              {/* Patient Banner */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">Patient Name:</span>
                    <p className="text-[13px] font-bold text-[#0f172a]">{patient?.name || 'Walk-in Consultation'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">UHID / File:</span>
                    <p className="font-mono font-semibold text-slate-700">{patient?.id || 'P-NEW'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">Age / Gender:</span>
                    <p className="font-semibold text-slate-700">
                      {patient?.age ? `${patient.age} yrs` : '—'} · {patient?.gender || '—'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {patient?.allergies && String(patient.allergies).toLowerCase() !== 'none' && (
                    <div className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[10.5px] font-bold text-rose-700">
                      Allergy: {patient.allergies}
                    </div>
                  )}
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Date:</span>
                    <p className="font-mono font-semibold text-slate-800">{formatDate(printedDate)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Rx Watermark + Stylus Handwriting Canvas */}
            <div className="relative my-4 min-h-[380px] flex-1 overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50/30">
              <div className="pointer-events-none absolute left-6 top-4 select-none font-serif text-7xl font-black text-slate-200/60">
                ℞
              </div>

              {rxNotes && (
                <div className="select-none whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-slate-800">
                  {rxNotes}
                </div>
              )}

              <canvas
                ref={canvasRef}
                onPointerDown={startDrawing}
                onPointerMove={draw}
                onPointerUp={stopDrawing}
                onPointerCancel={stopDrawing}
                onPointerLeave={stopDrawing}
                className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
                style={{ touchAction: 'none' }}
              />

              {strokeHistory.length <= 1 && !rxNotes && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-xs text-slate-400">
                  <Pencil size={24} className="mb-2 animate-bounce text-slate-300" />
                  <p className="font-semibold text-slate-500">Stylus / Finger Handwriting Active</p>
                  <p className="text-[11px] text-slate-400">Write freely with your tablet stylus, Apple Pencil, or mouse</p>
                </div>
              )}
            </div>

            {/* Footer & Signature (Synced with Settings → Prescription Setup) */}
            <div className="border-t-2 pt-3 text-[11px]" style={{ borderColor: accentColor }}>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-md space-y-1 text-[10px] text-slate-500">
                  <p className="font-semibold text-slate-700">Clinical Advice &amp; Warnings:</p>
                  {resolvedDefaultNotes ? (
                    <p className="whitespace-pre-line text-slate-600">{resolvedDefaultNotes}</p>
                  ) : (
                    <>
                      <p>• Take full course of antibiotics as prescribed. Do not stop midway.</p>
                      <p>• Avoid hard, crunchy or very hot food for 24 hours following procedure.</p>
                      <p>• In case of severe pain, bleeding, or rash, contact clinic emergency immediately.</p>
                    </>
                  )}
                  <p className="font-mono text-slate-400">Next Review: Within {followUpDays} days</p>
                </div>

                <div className="min-w-[160px] text-center">
                  <div className="flex h-12 items-end justify-center">
                    {resolvedSignatureUrl ? (
                      <img
                        src={resolvedSignatureUrl}
                        alt="Doctor Signature"
                        className="max-h-11 max-w-[150px] object-contain"
                      />
                    ) : (
                      <span className="font-serif text-sm font-bold italic text-[#0f172a]">
                        {resolvedDoctorName.split(' ')[1] || resolvedDoctorName}
                      </span>
                    )}
                  </div>
                  <div className="border-t border-slate-400 pt-1">
                    <p className="text-xs font-bold text-[#07142b]">{resolvedDoctorName}</p>
                    <p className="text-[9.5px] text-slate-500">Authorized Signature &amp; Stamp</p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-1.5 font-mono text-[9px] text-slate-400">
                <span>ZHANX-RX-DIGITAL-SIGN · AUTHENTIC ELECTRONIC DENTAL RECORD</span>
                <span>VALID FOR PHARMACY DISPENSING</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
