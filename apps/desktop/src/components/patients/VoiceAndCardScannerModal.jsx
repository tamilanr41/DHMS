import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Camera, Upload, CheckCircle2, Sparkles, FileImage, AlertCircle } from 'lucide-react';
import { Modal } from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { Input, Select, Textarea } from '../ui/Input.jsx';

/**
 * Smart local parser for Tamil, English & Tanglish speech/OCR text:
 * Example: "Patient name Ravi Kumar, age 55, mobile number 9876543210, tooth pain"
 */
export function parsePatientIntakeText(rawText) {
  const text = String(rawText || '').trim();
  const result = { fullName: '', age: '', mobile: '', gender: '', chiefComplaint: '' };
  if (!text) return result;

  // 1. Mobile number (10 digits)
  const phoneMatch = text.match(/(?:(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5}))/);
  if (phoneMatch) {
    result.mobile = phoneMatch[1].replace(/\D/g, '');
  } else {
    const any10 = text.replace(/\s+/g, '').match(/([6-9]\d{9})/);
    if (any10) result.mobile = any10[1];
  }

  // 2. Age ("age 55", "55 years", "vayasu 55", "வயது 55")
  const ageMatch = text.match(/(?:age|yrs|years|vayasu|vayathu|வயது)\s*(?:is|:)?\s*(\d{1,3})/i)
    || text.match(/\b(\d{1,2})\s*(?:years?|yrs|vayasu)\b/i);
  if (ageMatch) {
    const n = Number(ageMatch[1]);
    if (n > 0 && n <= 120) result.age = String(n);
  }

  // 3. Gender
  if (/\b(female|woman|lady|girl|pen|பெண்)\b/i.test(text)) result.gender = 'female';
  else if (/\b(male|man|boy|gent|aan|ஆண்)\b/i.test(text)) result.gender = 'male';

  // 4. Name ("patient name X", "name X", "peyar X")
  const nameMatch = text.match(/(?:patient\s*name|name|peyar|பெயர்)\s*(?:is|:)?\s*([A-Za-z.\s]{2,40}?)(?=,|\bage\b|\bvayasu\b|\bmobile\b|\bphone\b|\bnumber\b|\d|$)/i);
  if (nameMatch) {
    result.fullName = nameMatch[1].trim().replace(/\s+/g, ' ');
  } else {
    // Fallback: strip mobile/age keywords
    const cleaned = text
      .replace(/(?:\+?91)?[\s-]?[6-9]\d{4}[\s-]?\d{5}/g, '')
      .replace(/(?:age|vayasu|years?)\s*\d+/gi, '')
      .replace(/(?:mobile|phone|number|call|gender|sex|male|female|other)/gi, '')
      .split(/[,\n]/)[0]
      .trim();
    if (cleaned.length >= 2 && cleaned.length <= 40 && /^[A-Za-z.\s]+$/.test(cleaned)) {
      result.fullName = cleaned;
    }
  }

  // 5. Chief Complaint keywords
  const complaints = [];
  if (/pain|ache|vali|வலி/i.test(text)) complaints.push('Toothache / Pain');
  if (/clean|scaling|suttham|சுத்தம்/i.test(text)) complaints.push('Cleaning & Polishing');
  if (/decay|cavity|sotthai|சொத்தை|hole/i.test(text)) complaints.push('Cavity / Decay');
  if (/gum|bleed|rathapo|ஈறு/i.test(text)) complaints.push('Bleeding Gums');
  if (/swelling|veekkam|வீக்கம்|wisdom/i.test(text)) complaints.push('Swelling / Wisdom Tooth');
  if (/root\s*canal|rct|cap|crown/i.test(text)) complaints.push('Root Canal / Cap');
  if (/broken|chip|udaindha/i.test(text)) complaints.push('Broken Tooth');
  if (complaints.length) result.chiefComplaint = complaints.join(', ');

  return result;
}

export function VoiceIntakeModal({ open, onClose, onApply }) {
  const [lang, setLang] = useState('en-IN'); // 'en-IN' | 'ta-IN'
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [parsed, setParsed] = useState({ fullName: '', age: '', mobile: '', gender: '', chiefComplaint: '' });
  const [speechError, setSpeechError] = useState(null);
  const recRef = useRef(null);

  useEffect(() => {
    if (!open) {
      recRef.current?.stop?.();
      setListening(false);
      setSpeechError(null);
    }
  }, [open]);

  const handleTranscriptChange = (val) => {
    setTranscript(val);
    const p = parsePatientIntakeText(val);
    setParsed((prev) => ({
      fullName: p.fullName || prev.fullName,
      age: p.age || prev.age,
      mobile: p.mobile || prev.mobile,
      gender: p.gender || prev.gender,
      chiefComplaint: p.chiefComplaint || prev.chiefComplaint
    }));
  };

  const toggleMic = () => {
    setSpeechError(null);
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechError('Voice dictation is not supported in this browser window. Type or use Quick Presets below.');
      return;
    }

    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (event) => {
      let full = '';
      for (let i = 0; i < event.results.length; i++) {
        full += event.results[i][0].transcript + ' ';
      }
      handleTranscriptChange(full.trim());
    };
    rec.onerror = (e) => {
      setSpeechError(`Microphone issue (${e.error}). Please allow mic permission or type/edit below.`);
      setListening(false);
    };
    rec.onend = () => setListening(false);

    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch (err) {
      setSpeechError(err.message);
    }
  };

  const confirmAndApply = () => {
    onApply(parsed);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Voice-Assisted Patient Registration (Tamil / English / Tanglish)"
      subtitle="Audio is processed live for transcription only and is never stored. Review and confirm fields below."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={confirmAndApply} icon={CheckCircle2}>
            Confirm &amp; Fill Form
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/40">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleMic}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg transition cursor-pointer ${
                listening ? 'bg-rose-600 animate-pulse' : 'bg-[#2563eb] hover:bg-[#086770]'
              }`}
            >
              {listening ? <MicOff size={22} /> : <Mic size={22} />}
            </button>
            <div>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {listening ? 'Listening now… speak clearly' : 'Tap Microphone & Speak'}
              </p>
              <p className="text-xs text-slate-500">
                Example: &quot;Patient name Ravi Kumar, age 55, mobile number 9876543210, tooth pain&quot;
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-white p-1 border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setLang('en-IN')}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${lang === 'en-IN' ? 'bg-[#2563eb] text-white' : 'text-slate-600 dark:text-slate-300'}`}
            >
              English / Tanglish
            </button>
            <button
              type="button"
              onClick={() => setLang('ta-IN')}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${lang === 'ta-IN' ? 'bg-[#2563eb] text-white' : 'text-slate-600 dark:text-slate-300'}`}
            >
              தமிழ் (Tamil)
            </button>
          </div>
        </div>

        {speechError && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800 border border-amber-200">
            <AlertCircle size={15} /> {speechError}
          </div>
        )}

        <Textarea
          label="Editable Transcription (Correct any mistakes before confirming)"
          rows={2}
          value={transcript}
          onChange={(e) => handleTranscriptChange(e.target.value)}
          placeholder="Spoken words will appear here… You can also paste or edit text directly."
        />

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950 space-y-3">
          <p className="text-[11px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400">
            Extracted Details — Receptionist Verification Required
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Patient Name"
              value={parsed.fullName}
              onChange={(e) => setParsed((p) => ({ ...p, fullName: e.target.value }))}
            />
            <Input
              label="Mobile Number"
              value={parsed.mobile}
              onChange={(e) => setParsed((p) => ({ ...p, mobile: e.target.value }))}
            />
            <Input
              label="Age (Years)"
              type="number"
              value={parsed.age}
              onChange={(e) => setParsed((p) => ({ ...p, age: e.target.value }))}
            />
            <Select
              label="Gender"
              value={parsed.gender}
              onChange={(e) => setParsed((p) => ({ ...p, gender: e.target.value }))}
            >
              <option value="">Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
            <Input
              label="Chief Complaint"
              wrapperClass="sm:col-span-2"
              value={parsed.chiefComplaint}
              onChange={(e) => setParsed((p) => ({ ...p, chiefComplaint: e.target.value }))}
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function CardScannerModal({ open, onClose, onApply }) {
  const fileRef = useRef(null);
  const videoRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [ocrStatus, setOcrStatus] = useState('');
  const [extracted, setExtracted] = useState({ fullName: '', age: '', mobile: '', gender: '', chiefComplaint: '', cardNotes: '' });

  useEffect(() => {
    return () => {
      stopCamera();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  };

  const startCamera = async () => {
    setOcrStatus('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setCameraOn(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch (err) {
      setOcrStatus(`Camera unavailable (${err.message}). Please upload a photo of the patient card.`);
    }
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1280;
    canvas.height = videoRef.current.videoHeight || 720;
    canvas.getContext('2d').drawImage(videoRef.current, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `patient-card-${Date.now()}.jpg`, { type: 'image/jpeg' });
      processCardFile(file);
      stopCamera();
    }, 'image/jpeg', 0.9);
  };

  const processCardFile = async (file) => {
    if (!file) return;
    setImageFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setOcrStatus('Analyzing patient card image…');

    // Attempt native Chromium Shape/TextDetector if enabled, fallback gracefully for side-by-side verification
    try {
      if ('TextDetector' in window) {
        const detector = new window.TextDetector();
        const bitmap = await createImageBitmap(file);
        const texts = await detector.detect(bitmap);
        const combined = texts.map((t) => t.rawValue).join(' ');
        if (combined.trim()) {
          const parsed = parsePatientIntakeText(combined);
          setExtracted((prev) => ({ ...prev, ...parsed, cardNotes: combined.slice(0, 400) }));
          setOcrStatus('Text detected from card! Please verify every field against the card photo.');
          return;
        }
      }
      setOcrStatus('Card photo captured. Verify / enter printed details side-by-side before saving.');
    } catch {
      setOcrStatus('Card photo ready side-by-side. Enter or verify patient details on the right.');
    }
  };

  const confirmAndApply = () => {
    onApply({ ...extracted, cardFile: imageFile });
    stopCamera();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => { stopCamera(); onClose(); }}
      title="Scan Physical Patient Card (OCR & Side-by-Side Verification)"
      subtitle="Original card image is displayed beside extracted details so nothing is saved without verification."
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={() => { stopCamera(); onClose(); }}>Cancel</Button>
          <Button onClick={confirmAndApply} icon={CheckCircle2}>
            Verify &amp; Populate Registration
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Original Card Image / Camera Capture (Rule 11.2) */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
              1. Original Patient Card
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" icon={Camera} onClick={cameraOn ? captureSnapshot : startCamera}>
                {cameraOn ? 'Capture Frame' : 'Use Webcam'}
              </Button>
              <Button size="sm" variant="secondary" icon={Upload} onClick={() => fileRef.current?.click()}>
                Upload Image
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) processCardFile(f);
                }}
              />
            </div>
          </div>

          <div className="flex min-h-[240px] items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
            {cameraOn ? (
              <video ref={videoRef} autoPlay playsInline className="max-h-72 w-full object-contain" />
            ) : previewUrl ? (
              <img src={previewUrl} alt="Scanned Patient Card" className="max-h-72 w-full object-contain" />
            ) : (
              <div className="p-6 text-center text-slate-400">
                <FileImage size={36} className="mx-auto mb-2 text-slate-300" />
                <p className="text-xs font-semibold">Capture with Webcam or Upload existing physical card photo</p>
              </div>
            )}
          </div>
          {ocrStatus && <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">{ocrStatus}</p>}
        </div>

        {/* Right: Extracted Fields Verification */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-black uppercase tracking-wider text-blue-700 dark:text-blue-400">
            2. Verify Extracted Details
          </span>
          <Input
            label="Patient Name"
            value={extracted.fullName}
            onChange={(e) => setExtracted((x) => ({ ...x, fullName: e.target.value }))}
            placeholder="Type/verify name from card"
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Mobile Number"
              value={extracted.mobile}
              onChange={(e) => setExtracted((x) => ({ ...x, mobile: e.target.value }))}
              placeholder="10-digit mobile"
            />
            <Input
              label="Age (Direct Entry)"
              type="number"
              value={extracted.age}
              onChange={(e) => setExtracted((x) => ({ ...x, age: e.target.value }))}
              placeholder="e.g. 55"
            />
          </div>
          <Select
            label="Gender"
            value={extracted.gender}
            onChange={(e) => setExtracted((x) => ({ ...x, gender: e.target.value }))}
          >
            <option value="">Select gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </Select>
          <Input
            label="Chief Complaint / Reason"
            value={extracted.chiefComplaint}
            onChange={(e) => setExtracted((x) => ({ ...x, chiefComplaint: e.target.value }))}
            placeholder="Reason written on card"
          />
          <Textarea
            label="Card Notes / Old Reference"
            rows={2}
            value={extracted.cardNotes}
            onChange={(e) => setExtracted((x) => ({ ...x, cardNotes: e.target.value }))}
            placeholder="Old card number or handwritten notes (image will also be attached automatically)"
          />
        </div>
      </div>
    </Modal>
  );
}
