import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  Stethoscope,
  Sparkles,
  Wrench,
  UserCheck,
  Phone,
  MessageCircle,
  CheckCircle2,
  X,
  Smile,
  Check,
  Clock3
} from 'lucide-react';
import { api, ApiError } from '../../services/api.js';
import { useDentists } from '../../hooks/useClinic.js';
import { useToast } from '../../components/ui/Toast.jsx';
import PatientPicker from '../../components/PatientPicker.jsx';
import { formatDate, formatTime, todayISO, addDaysISO } from '../../utils/format.js';
import heroTooth from '../../assets/dental/hero-tooth.svg';
import cleaningTooth from '../../assets/dental/cleaning-tooth.svg';
import whiteningTooth from '../../assets/dental/whitening-tooth.svg';
import implantTooth from '../../assets/dental/implant-tooth.svg';
import orthoTooth from '../../assets/dental/ortho-tooth.svg';

const PROCEDURE_PRESETS = [
  { value: 'consultation', label: 'Oral Checkup', desc: 'Exam & triage', iconImg: null, icon: Stethoscope },
  { value: 'cleaning', label: 'Teeth Cleaning', desc: 'Scaling & polish', iconImg: cleaningTooth, icon: Sparkles },
  { value: 'whitening', label: 'Whitening', desc: 'Laser brightening', iconImg: whiteningTooth, icon: Sparkles },
  { value: 'procedure', label: 'RCT / Fillings', desc: 'Restoration & crowns', iconImg: null, icon: Wrench },
  { value: 'implant', label: 'Implants', desc: 'Surgical implant', iconImg: implantTooth, icon: Sparkles },
  { value: 'ortho', label: 'Orthodontics', desc: 'Braces & aligners', iconImg: orthoTooth, icon: Smile }
];

const QUICK_DENTAL_CHIPS = [
  'Toothache',
  'Scaling & Cleaning',
  'Cavity & Filling',
  'Root Canal (RCT)',
  'Crown / Bridge',
  'Bleeding Gums',
  'Wisdom Tooth'
];

const DURATION_PRESETS = [
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 45, label: '45m' },
  { value: 60, label: '60m' },
  { value: 90, label: '90m' }
];

const SOURCES = [
  ['reception', 'Walk-in', UserCheck],
  ['phone', 'Phone', Phone],
  ['online', 'WhatsApp', MessageCircle],
  ['follow_up', 'Follow-up', CalendarClock]
];

function addMinutes(time, minutes) {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + Number(minutes || 0);
  const hh = String(Math.floor((total % 1440) / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function minutesBetween(start, end) {
  const [h1, m1] = String(start).split(':').map(Number);
  const [h2, m2] = String(end).split(':').map(Number);
  return Math.max(15, h2 * 60 + m2 - (h1 * 60 + m1));
}

export default function AppointmentFormModal({ open, onClose, defaultDate, defaultPatient = null, appointment = null }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const dentists = useDentists();
  const [patient, setPatient] = useState(defaultPatient);
  const [dentistId, setDentistId] = useState('');
  const [date, setDate] = useState(defaultDate || todayISO());
  const [startTime, setStartTime] = useState('10:00');
  const [duration, setDuration] = useState(30);
  const [appointmentType, setAppointmentType] = useState('consultation');
  const [reason, setReason] = useState('');
  const [bookingSource, setBookingSource] = useState('reception');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('scheduled');
  const [saving, setSaving] = useState(false);
  const [conflicts, setConflicts] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setConflicts(null);
    if (appointment) {
      setPatient({
        id: appointment.patientId,
        fullName: appointment.patientName,
        patientNo: appointment.patientNo,
        mobile: appointment.mobile,
        allergies: appointment.allergies || null
      });
      setDentistId(appointment.dentistId);
      setDate(appointment.appointmentDate);
      setStartTime(String(appointment.startTime).slice(0, 5));
      setDuration(minutesBetween(appointment.startTime, appointment.endTime));
      setAppointmentType(appointment.appointmentType || 'consultation');
      setReason(appointment.reason || '');
      setBookingSource(appointment.bookingSource || 'reception');
      setNotes(appointment.notes || '');
      setStatus(['scheduled', 'confirmed'].includes(appointment.status) ? appointment.status : 'scheduled');
    } else {
      setPatient(defaultPatient);
      setDentistId('');
      setDate(defaultDate || todayISO());
      setStartTime('10:00');
      setDuration(30);
      setAppointmentType('consultation');
      setReason('');
      setBookingSource('reception');
      setNotes('');
      setStatus('scheduled');
    }
    setError(null);
  }, [open, appointment, defaultDate, defaultPatient]);

  useEffect(() => {
    if (open && !appointment && dentists.data?.length === 1) {
      setDentistId(dentists.data[0].id);
    }
  }, [open, appointment, dentists.data]);

  const endTime = useMemo(() => addMinutes(startTime, duration), [startTime, duration]);

  const handleChipClick = (chipText) => {
    if (!reason.trim()) {
      setReason(chipText);
    } else if (!reason.includes(chipText)) {
      setReason(`${reason}, ${chipText}`);
    }
  };

  const save = async () => {
    setError(null);
    if (!patient?.id) return setError('Please select a patient to book the appointment');
    if (!dentistId) return setError('Please select a treating dentist');
    if (!date) return setError('Please select an appointment date');
    if (!startTime || endTime <= startTime) return setError('Please choose a valid appointment time and duration');
    setSaving(true);
    try {
      const payload = {
        dentistId,
        appointmentDate: date,
        startTime,
        endTime,
        appointmentType,
        reason: reason || null,
        bookingSource,
        notes: notes || null,
        status: status === 'confirmed' ? 'confirmed' : 'scheduled'
      };
      if (appointment) {
        await api.patch(`/appointments/${appointment.id}`, payload);
        toast.success('Appointment rescheduled successfully');
      } else {
        await api.post('/appointments', { ...payload, patientId: patient.id });
        toast.success('Appointment booked successfully');
      }
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'APPOINTMENT_CONFLICT') {
        setConflicts(err.details?.conflicts || []);
      } else {
        setError(err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-5xl overflow-hidden rounded-[26px] border border-sky-200/90 bg-gradient-to-br from-white via-[#f3f9ff] to-[#e4f1ff] shadow-[0_24px_60px_-15px_rgba(37,99,235,0.35)]">
        {/* Glossy Sapphire Header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-[#1d4ed8] via-[#0284c7] to-[#0ea5e9] px-5 py-3.5 text-white">
          <div className="pointer-events-none absolute -right-4 -bottom-6 opacity-15">
            <img src={heroTooth} alt="" className="h-32 w-32 object-contain" />
          </div>
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 p-1.5 backdrop-blur-md shadow-inner">
                <img src={heroTooth} alt="" className="h-full w-full object-contain" />
              </div>
              <div>
                <h2 className="text-[17px] font-black tracking-tight !text-white leading-tight">
                  {appointment ? `Reschedule: ${appointment.appointmentNo}` : 'Book Dental Appointment'}
                </h2>
                <p className="text-[11.5px] font-medium text-sky-100">
                  {appointment ? 'Modify chair slot, dentist or procedure' : 'Schedule patient visit into clinical operatory chair'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Inline Slot Recap Pill */}
              <div className="hidden sm:flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md">
                <CalendarClock size={13} />
                <span>{formatDate(date)}</span>
                <span>·</span>
                <span className="font-mono">{formatTime(startTime)} – {formatTime(endTime)}</span>
                <span className="rounded-full bg-white/25 px-2 py-0.5 text-[10px]">{duration}m</span>
              </div>

              {/* Status Toggle */}
              <div className="flex items-center rounded-full border border-white/25 bg-white/15 p-0.5 backdrop-blur-md">
                {[
                  { id: 'scheduled', label: 'Scheduled' },
                  { id: 'confirmed', label: 'Confirmed' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatus(opt.id)}
                    className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${
                      status === opt.id
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-white/90 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30 transition"
                title="Close modal"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Zero-Scroll Single-Screen 12-Col Body */}
        <div className="p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
            {/* LEFT 6 COLS: Patient + Procedure + Chief Complaint */}
            <div className="lg:col-span-6 space-y-3">
              {/* 1. Patient Record */}
              <div className="rounded-2xl border border-white/90 bg-white/85 p-3.5 shadow-sm backdrop-blur-md">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                    1. Patient Record *
                  </span>
                  {patient?.allergies && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                      <AlertTriangle size={10} /> Allergy: {patient.allergies}
                    </span>
                  )}
                </div>
                <PatientPicker value={patient} onChange={setPatient} />
              </div>

              {/* 2. Dental Procedure Type */}
              <div className="rounded-2xl border border-white/90 bg-white/85 p-3.5 shadow-sm backdrop-blur-md">
                <span className="mb-2 block text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                  2. Dental Procedure Type
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PROCEDURE_PRESETS.map((proc) => {
                    const active = appointmentType === proc.value;
                    const Icon = proc.icon;
                    return (
                      <button
                        key={proc.value}
                        type="button"
                        onClick={() => setAppointmentType(proc.value)}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                          active
                            ? 'border-blue-500 bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)]'
                            : 'border-sky-100 bg-white/90 text-slate-800 hover:border-sky-300 hover:bg-sky-50/60'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            active ? 'bg-white/20 text-white' : 'bg-sky-50 text-blue-600'
                          }`}
                        >
                          {proc.iconImg ? (
                            <img src={proc.iconImg} alt="" className="h-4 w-4 object-contain" />
                          ) : (
                            <Icon size={14} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className={`truncate text-[11.5px] font-extrabold leading-tight ${active ? 'text-white' : 'text-slate-900'}`}>
                            {proc.label}
                          </p>
                          <p className={`truncate text-[9.5px] ${active ? 'text-sky-100' : 'text-slate-500'}`}>
                            {proc.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Chief Complaint & Quick Chips */}
              <div className="rounded-2xl border border-white/90 bg-white/85 p-3.5 shadow-sm backdrop-blur-md">
                <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                  3. Chief Complaint / Reason
                </span>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Type reason or tap a quick symptom chip below..."
                  className="w-full rounded-xl border border-sky-200/80 bg-white px-3 py-2 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_DENTAL_CHIPS.map((chip) => {
                    const selected = reason.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleChipClick(chip)}
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition ${
                          selected
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:border-sky-300 hover:text-blue-700'
                        }`}
                      >
                        + {chip}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT 6 COLS: Dentist, Source, Date/Time, Notes */}
            <div className="lg:col-span-6 space-y-3">
              {/* 4. Attending Dentist & Booking Source */}
              <div className="rounded-2xl border border-white/90 bg-white/85 p-3.5 shadow-sm backdrop-blur-md">
                <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                  4. Attending Dentist &amp; Booking Source *
                </span>
                <select
                  value={dentistId}
                  onChange={(e) => setDentistId(e.target.value)}
                  className="w-full rounded-xl border border-sky-200/80 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Select Attending Dentist...</option>
                  {(dentists.data || []).map((d) => (
                    <option key={d.id} value={d.id}>
                      Dr. {d.fullName} {d.specialty ? `· ${d.specialty}` : ''}
                    </option>
                  ))}
                </select>

                <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                  {SOURCES.map(([val, label, Icon]) => {
                    const active = bookingSource === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setBookingSource(val)}
                        className={`flex items-center justify-center gap-1 rounded-xl border py-1.5 text-[10.5px] font-bold transition ${
                          active
                            ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-2xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-sky-300'
                        }`}
                      >
                        <Icon size={12} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Schedule Date, Time & Duration */}
              <div className="rounded-2xl border border-white/90 bg-white/85 p-3.5 shadow-sm backdrop-blur-md">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                    5. Schedule Timing *
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDate(todayISO())}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition ${
                        date === todayISO()
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-sky-300'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setDate(addDaysISO(todayISO(), 1))}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition ${
                        date === addDaysISO(todayISO(), 1)
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-sky-300'
                      }`}
                    >
                      Tomorrow
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-slate-500">Date</label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-xl border border-sky-200/80 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-slate-500">Start Time</label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full rounded-xl border border-sky-200/80 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-slate-500">End (Auto)</label>
                    <div className="flex h-[32px] items-center gap-1 rounded-xl border border-sky-100 bg-sky-50/70 px-2.5 text-xs font-extrabold text-blue-700">
                      <Clock3 size={12} />
                      <span>{formatTime(endTime)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold text-slate-500">Chair Duration:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {DURATION_PRESETS.map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setDuration(d.value)}
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold border transition ${
                          duration === d.value
                            ? 'border-blue-500 bg-blue-600 text-white shadow-2xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-sky-300'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 6. Clinical Notes */}
              <div className="rounded-2xl border border-white/90 bg-white/85 p-3.5 shadow-sm backdrop-blur-md">
                <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                  6. Chair Prep / Clinical Notes (Optional)
                </span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional chair setup, X-ray prep, or patient preference notes..."
                  className="w-full resize-none rounded-xl border border-sky-200/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Conflict / Validation Alerts */}
          {conflicts && conflicts.length > 0 && (
            <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-extrabold">
                <AlertTriangle size={14} className="text-amber-600" />
                <span>Dentist already has {conflicts.length} overlapping appointment(s) in this slot.</span>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}
        </div>

        {/* Clean Frosted Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sky-200/80 bg-white/80 px-5 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Check size={14} className="text-emerald-500" />
            <span>
              {formatDate(date)} · {formatTime(startTime)} – {formatTime(endTime)} ({duration} mins)
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563eb] to-[#0ea5e9] px-5 py-2 text-xs font-extrabold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.55)] transition hover:opacity-95 disabled:opacity-60"
            >
              <CheckCircle2 size={14} />
              <span>{saving ? 'Saving...' : appointment ? 'Save Changes' : 'Confirm & Book Appointment'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
