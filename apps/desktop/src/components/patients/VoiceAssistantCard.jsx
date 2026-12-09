import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AudioLines, Mic, MicOff, Volume2, VolumeX, CheckCircle2 } from 'lucide-react';
import nurseAvatarImg from '../../assets/dental/voice-assistant-nurse.jpg';
import { parsePatientIntakeText } from './VoiceAndCardScannerModal.jsx';

/**
 * VoiceAssistantCard
 * Non-scrolling side-by-side Voice Assistant for New Patient Registration:
 * - Left: Large lifelike animated 3D dental receptionist (breathing, listening radar, speaking pulse)
 * - Right: Speech bubble showing live user input + text reply, plus continuous ON/OFF mic button
 * - Returns both text in the speech bubble AND spoken voice response (Web SpeechSynthesis)
 */
export default function VoiceAssistantCard({ onApply, values = {}, scannedCardFile = null }) {
  const navigate = useNavigate();
  const [lang, setLang] = useState('en-IN'); // 'en-IN' | 'ta-IN'
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [isActive, setIsActive] = useState(false); // stays ON until user explicitly clicks OFF
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [assistantReply, setAssistantReply] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const recRef = useRef(null);
  const isActiveRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const langRef = useRef(lang);
  const voiceReplyRef = useRef(voiceReplyEnabled);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    voiceReplyRef.current = voiceReplyEnabled;
  }, [voiceReplyEnabled]);

  const startRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg('Voice mic requires Chrome/Edge.');
      setIsActive(false);
      isActiveRef.current = false;
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = langRef.current;
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let interim = '';
        let finalPiece = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finalPiece += `${piece} `;
          else interim += piece;
        }
        const preview = (finalPiece || interim).trim();
        if (preview) setTranscript(preview);
        if (finalPiece.trim()) {
          handleSpokenInput(finalPiece.trim());
        }
      };

      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          isActiveRef.current = false;
          setIsActive(false);
          setErrorMsg('Microphone permission denied in browser.');
        } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
          setErrorMsg(`Mic notice: ${e.error}`);
        }
      };

      rec.onend = () => {
        if (isActiveRef.current && !isSpeakingRef.current) {
          setTimeout(() => {
            if (isActiveRef.current && !isSpeakingRef.current) {
              startRecognition();
            }
          }, 220);
        }
      };

      recRef.current = rec;
      rec.start();
    } catch (err) {
      if (isActiveRef.current) {
        setErrorMsg(err?.message || 'Unable to start voice mic.');
      }
    }
  }, []);

  const speakReply = useCallback((text) => {
    setAssistantReply(text);
    if (!voiceReplyRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
      isSpeakingRef.current = true;
      setIsSpeaking(true);

      try {
        recRef.current?.stop?.();
      } catch {
        // ignore
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langRef.current;
      utter.rate = 1.02;
      utter.pitch = 1.05;

      const resumeAfterSpeak = () => {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        if (isActiveRef.current) {
          setTimeout(() => {
            if (isActiveRef.current && !isSpeakingRef.current) {
              startRecognition();
            }
          }, 250);
        }
      };

      utter.onend = resumeAfterSpeak;
      utter.onerror = resumeAfterSpeak;
      window.speechSynthesis.speak(utter);
    } catch {
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    }
  }, [startRecognition]);

  const handleSpokenInput = useCallback((text) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    setTranscript(clean);
    setErrorMsg('');

    const lower = clean.toLowerCase();
    if (lower.includes('book appointment') || lower.includes('appointment book')) {
      speakReply('Sure! Opening the appointment booking screen now.');
      setTimeout(() => navigate('/appointments?new=1'), 650);
      return;
    }
    if (lower.includes('generate bill') || lower.includes('create bill') || lower.includes('new invoice')) {
      speakReply('Opening billing to generate a new invoice.');
      setTimeout(() => navigate('/invoices/new'), 650);
      return;
    }

    const parsed = parsePatientIntakeText(clean);
    const summaryParts = [];
    if (parsed.fullName) summaryParts.push(`name ${parsed.fullName}`);
    if (parsed.age) summaryParts.push(`age ${parsed.age}`);
    if (parsed.gender) summaryParts.push(parsed.gender);
    if (parsed.mobile) summaryParts.push(`mobile ${parsed.mobile}`);
    if (parsed.chiefComplaint) summaryParts.push(`complaint ${parsed.chiefComplaint}`);

    if (summaryParts.length > 0) {
      onApply?.(parsed);
      speakReply(`Got it! Updated ${summaryParts.join(', ')}. What else would you like to add?`);
    } else {
      speakReply(`I heard "${clean}". Please say patient name, age, mobile number, or complaint.`);
    }
  }, [navigate, onApply, speakReply]);

  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      try {
        recRef.current?.stop?.();
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleAssistant = () => {
    if (isActiveRef.current) {
      isActiveRef.current = false;
      setIsActive(false);
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      try {
        recRef.current?.stop?.();
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setAssistantReply('Voice assistant turned off. Tap mic anytime to start again.');
      return;
    }

    setErrorMsg('');
    isActiveRef.current = true;
    setIsActive(true);
    startRecognition();
    speakReply('Hi! I am listening. Tell me patient name, age, mobile number, or command.');
  };

  const hasPatientPreview = Boolean(values.fullName || values.mobile);

  return (
    <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm">
      <style>{`
        @keyframes nurseIdleBreath {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-4px) scale(1.015); }
        }
        @keyframes nurseListenTilt {
          0%, 100% { transform: translateY(-2px) rotate(-1deg) scale(1.03); }
          50% { transform: translateY(-6px) rotate(1deg) scale(1.045); }
        }
        @keyframes nurseSpeakPulse {
          0%, 100% { transform: translateY(0px) scale(1.03); }
          25% { transform: translateY(-4px) scale(1.055); }
          50% { transform: translateY(-1px) scale(1.035); }
          75% { transform: translateY(-5px) scale(1.06); }
        }
        @keyframes eqDance {
          0%, 100% { transform: scaleY(0.35); }
          50% { transform: scaleY(1); }
        }
        .animate-nurse-idle { animation: nurseIdleBreath 3.6s ease-in-out infinite; }
        .animate-nurse-listen { animation: nurseListenTilt 1.8s ease-in-out infinite; }
        .animate-nurse-speak { animation: nurseSpeakPulse 0.65s ease-in-out infinite; }
        .animate-eq-bar { animation: eqDance 0.65s ease-in-out infinite; transform-origin: bottom; }
      `}</style>

      {/* Compact Header: Soundwave + Voice Assistant + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563eb]">
            <AudioLines size={17} strokeWidth={2.4} />
          </span>
          <h3 className="text-sm font-black text-slate-900">Voice Assistant</h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setVoiceReplyEnabled((v) => !v)}
            title={voiceReplyEnabled ? 'Mute Assistant Voice' : 'Enable Assistant Voice'}
            className={`rounded-full border px-2 py-0.5 text-xs font-bold transition cursor-pointer ${
              voiceReplyEnabled
                ? 'border-blue-200 bg-blue-50 text-[#2563eb]'
                : 'border-slate-200 bg-slate-50 text-slate-500'
            }`}
          >
            {voiceReplyEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>
          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'en-IN' ? 'ta-IN' : 'en-IN'))}
            className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 hover:border-blue-300 hover:text-[#2563eb] cursor-pointer"
          >
            {lang === 'en-IN' ? 'EN / Tanglish' : 'தமிழ்'}
          </button>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
            <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-500 animate-ping' : 'bg-emerald-500'}`} />
            Online
          </span>
        </div>
      </div>

      {/* Side-by-Side Layout: Large Nurse Character (Left) + Speech Bubble & Mic (Right) */}
      <div className="mt-2 grid grid-cols-12 items-center gap-2">
        {/* LEFT: Large Animated 3D Dental Receptionist */}
        <div className="col-span-5 sm:col-span-6 relative flex h-64 sm:h-72 items-end justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50/70 to-blue-50/30">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-4 h-48 w-48 rounded-full transition-all duration-500 ${
              isSpeaking
                ? 'bg-cyan-400/25 blur-2xl scale-110'
                : isActive
                ? 'bg-blue-500/20 blur-2xl animate-pulse'
                : 'bg-sky-400/10 blur-xl'
            }`}
          />
          {isActive && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-6 h-44 w-44 rounded-full border-2 border-dashed border-sky-400/45 animate-spin"
              style={{ animationDuration: '14s' }}
            />
          )}
          <img
            src={nurseAvatarImg}
            alt="ZhanX Animated Voice Assistant"
            className={`relative z-10 h-full w-full object-contain object-bottom scale-[1.32] origin-bottom mix-blend-multiply select-none transition-transform duration-300 ${
              isSpeaking
                ? 'animate-nurse-speak'
                : isActive
                ? 'animate-nurse-listen'
                : 'animate-nurse-idle'
            }`}
          />
        </div>

        {/* RIGHT: Speech Bubble (Live Text + Voice Reply) & Continuous Mic Button */}
        <div className="col-span-7 sm:col-span-6 flex flex-col items-center">
          <div className="relative w-full rounded-2xl border border-blue-200/80 bg-white p-3 text-left shadow-[0_6px_18px_-8px_rgba(37,99,235,0.18)]">
            <span
              aria-hidden="true"
              className="absolute -left-2 top-8 h-3.5 w-3.5 rotate-45 border-b border-l border-blue-200/80 bg-white"
            />
            {transcript || assistantReply ? (
              <div className="space-y-1">
                {transcript && (
                  <p className="text-[11.5px] font-bold text-slate-700 leading-snug">
                    <span className="text-[#2563eb]">You:</span> &ldquo;{transcript}&rdquo;
                  </p>
                )}
                {assistantReply && (
                  <p className="text-[12px] font-extrabold leading-snug text-slate-900">
                    <span className="text-emerald-700">Assistant:</span> {assistantReply}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <p className="text-[12.5px] font-extrabold leading-snug text-slate-900">
                  Hi! How can I help you today?
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-slate-700">
                  You can say like:
                </p>
                <ul className="mt-1 space-y-1 text-[11.5px] font-bold text-slate-800">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isActiveRef.current) toggleAssistant();
                      }}
                      className="flex items-center gap-1.5 text-left hover:text-[#2563eb] cursor-pointer"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-800" />
                      Add new patient
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleSpokenInput('Book appointment')}
                      className="flex items-center gap-1.5 text-left hover:text-[#2563eb] cursor-pointer"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-800" />
                      Book appointment
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleSpokenInput('Generate bill')}
                      className="flex items-center gap-1.5 text-left hover:text-[#2563eb] cursor-pointer"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-800" />
                      Generate bill
                    </button>
                  </li>
                </ul>
              </div>
            )}
          </div>

          {/* Equalizer Bars + Continuous ON/OFF Mic Button */}
          <div className="mt-3.5 flex items-center gap-3">
            <div className="flex items-end gap-1 h-4">
              {[0, 0.15, 0.3].map((delay, i) => (
                <span
                  key={i}
                  style={{ animationDelay: `${delay}s` }}
                  className={`w-1 rounded-full ${
                    isActive || isSpeaking ? 'h-4 bg-[#2563eb] animate-eq-bar' : 'h-1.5 bg-slate-300'
                  }`}
                />
              ))}
            </div>

            <div className="relative flex items-center justify-center">
              {isActive && <span className="absolute h-16 w-16 rounded-full bg-blue-500/25 animate-ping" />}
              <button
                type="button"
                onClick={toggleAssistant}
                aria-label={isActive ? 'Turn off voice assistant' : 'Tap to speak'}
                className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full text-white shadow-[0_8px_22px_rgba(37,99,235,0.45)] transition hover:scale-105 active:scale-95 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-br from-rose-500 to-rose-600 shadow-[0_8px_22px_rgba(225,29,72,0.5)]'
                    : 'bg-gradient-to-br from-[#2563eb] to-[#0284c7]'
                }`}
              >
                {isActive ? <MicOff size={20} /> : <Mic size={22} />}
              </button>
            </div>

            <div className="flex items-end gap-1 h-4">
              {[0.25, 0.1, 0.35].map((delay, i) => (
                <span
                  key={i}
                  style={{ animationDelay: `${delay}s` }}
                  className={`w-1 rounded-full ${
                    isActive || isSpeaking ? 'h-4 bg-[#2563eb] animate-eq-bar' : 'h-1.5 bg-slate-300'
                  }`}
                />
              ))}
            </div>
          </div>

          <p className="mt-1.5 text-[11.5px] font-black text-slate-900">
            {isActive ? 'ON · Tap Mic to Turn OFF' : 'Tap to speak…'}
          </p>
        </div>
      </div>

      {errorMsg && (
        <p className="mt-2 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700">
          {errorMsg}
        </p>
      )}

      {/* Compact Live Patient Summary */}
      {(hasPatientPreview || scannedCardFile) && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs">
          <div className="min-w-0">
            <p className="truncate font-black text-slate-900">
              <CheckCircle2 size={12} className="inline mr-1 text-emerald-700" />
              {values.fullName || 'New Patient'}
            </p>
            <p className="font-mono text-[11px] font-semibold text-slate-700">
              {values.mobile || 'Mobile pending'}
              {values.age ? ` · ${values.age} yrs` : ''}
              {values.gender ? ` · ${values.gender}` : ''}
            </p>
          </div>
          {scannedCardFile && (
            <span className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
              Card attached
            </span>
          )}
        </div>
      )}
    </div>
  );
}
