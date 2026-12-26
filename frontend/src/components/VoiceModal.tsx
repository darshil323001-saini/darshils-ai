import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, RotateCcw, Smile, Volume2, X, MessageSquareHeart } from 'lucide-react';
import { isCrisisMessage } from '../data/aureviaContent';
import { askAureviaAI, type AiSettings } from '../utils/aiClient';
import { safeGetItem, safeSetItem } from '../utils/safeStorage';
import {
  VOICE_OPTIONS,
  loadSavedVoice,
  savePreferredVoice,
  speakNaturalIndian,
  stopNaturalSpeech,
  type AureviaVoiceName,
} from '../utils/hindiVoice';
import type { ChatMessage } from '../types';

interface VoiceModalProps {
  open: boolean;
  aiSettings: AiSettings;
  onOpenMoodCheckIn?: () => void;
  onClose: () => void;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<SpeechRecognitionResultItem> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type VoiceLang = 'hi-IN' | 'en-IN';
type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'paused';

const VOICE_STARTERS = [
  'Tum meri kis tarah madad kar sakte ho?',
  'Tum aur AI agents se alag kyun ho?',
  'Aaj mann thoda bhaari aur confused lag raha hai.',
  'Mera dimaag ruk nahi raha, overthinking ho rahi hai.',
  'Bas kisi se dil ki baat share karni thi bina judge hue.',
];

const FAREWELL_RE =
  /\b(bye|goodbye|good night|gn|chalta|chalti|ja raha|ja rahi|so raha|so rahi|bas ab|shukriya|alvida|thanks|thank you|later|tc)\b/i;

/**
 * Upgraded Unfiltered Voice Mode:
 *  - Fixed header + scrollable middle zone (data-lenis-prevent) + ALWAYS visible bottom Speak/Pause bar
 *  - All 3 Indian neural voice choices (Aarohi, Rohan, Meera) selectable live
 *  - 5 welcoming starter sentences so users can begin comfortably with 1 tap
 *  - Hindi (hi-IN) & Hinglish (en-IN) mic recognition switcher + 1.15s silence auto-commit
 *  - Suggests checking Before -> After mood difference ONLY when the user appears ready to leave
 */
export function VoiceModal({ open, aiSettings, onOpenMoodCheckIn, onClose }: VoiceModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollZoneRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const pendingTextRef = useRef('');
  const submittedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<ChatMessage[]>([]);
  const sessionIdRef = useRef(`voice-session-${Date.now()}`);
  const aiSettingsRef = useRef(aiSettings);
  aiSettingsRef.current = aiSettings;
  const voiceStateRef = useRef<VoiceState>('idle');
  const openRef = useRef(open);
  openRef.current = open;

  const [voiceLang, setVoiceLang] = useState<VoiceLang>('hi-IN');
  const voiceLangRef = useRef<VoiceLang>('hi-IN');
  voiceLangRef.current = voiceLang;

  const [selectedVoice, setSelectedVoice] = useState<AureviaVoiceName>(() => loadSavedVoice());
  const selectedVoiceRef = useRef<AureviaVoiceName>(selectedVoice);
  selectedVoiceRef.current = selectedVoice;

  const [instantSpeed, setInstantSpeed] = useState(() => safeGetItem('aurevia-voice-instant') === 'true');
  const instantSpeedRef = useRef(instantSpeed);
  instantSpeedRef.current = instantSpeed;

  const [status, setStatus] = useState('Ready — Tap Speak ya koi starter choose karein');
  const [replyLatencyMs, setReplyLatencyMs] = useState<number | null>(null);
  const [stateView, setStateView] = useState<VoiceState>('idle');
  const [liveCaption, setLiveCaption] = useState('');
  const [turns, setTurns] = useState<ChatMessage[]>([]);
  const [showExitMood, setShowExitMood] = useState(false);

  const clearSilenceTimer = () => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  };

  const setState = (s: VoiceState, label: string) => {
    voiceStateRef.current = s;
    setStateView(s);
    setStatus(label);
  };

  const stopAll = () => {
    clearSilenceTimer();
    submittedRef.current = true;
    abortRef.current?.abort();
    abortRef.current = null;
    stopNaturalSpeech();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
  };

  // Auto-scroll middle transcript smoothly when new messages arrive
  useEffect(() => {
    const el = scrollZoneRef.current;
    if (el && turns.length > 0) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [turns, liveCaption]);

  const handleVoicePick = (id: AureviaVoiceName) => {
    setSelectedVoice(id);
    selectedVoiceRef.current = id;
    savePreferredVoice(id);
  };

  const handleRestart = () => {
    stopAll();
    historyRef.current = [];
    sessionIdRef.current = `voice-session-${Date.now()}`;
    pendingTextRef.current = '';
    setTurns([]);
    setLiveCaption('');
    setShowExitMood(false);
    scrollZoneRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setState('idle', 'Fresh start! Nayi baat shuru karein — Tap Speak ya starter chuno');
    window.setTimeout(() => {
      if (openRef.current) startListening();
    }, 180);
  };

  const processUserSpeech = async (rawText: string) => {
    const userText = rawText.trim();
    if (!userText || !openRef.current) {
      if (openRef.current && voiceStateRef.current !== 'paused') {
        setState('idle', 'Kuch sunai nahi diya — Tap Speak');
      }
      return;
    }

    submittedRef.current = true;
    clearSilenceTimer();
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    recognitionRef.current = null;

    setLiveCaption(`“${userText}”`);
    setTurns((prev) => [...prev, { role: 'user', text: userText }]);

    if (FAREWELL_RE.test(userText)) {
      setShowExitMood(true);
    }

    if (isCrisisMessage(userText)) {
      const msg =
        'Aapki jaan aur safety bahut zaroori hai. Please abhi 112 ya Tele-MANAS 14416 par call karein.';
      setLiveCaption('');
      setTurns((prev) => [...prev, { role: 'assistant', text: msg, isCrisis: true }]);
      speakReply(msg);
      return;
    }

    setState('thinking', 'Soch raha hoon…');
    const startedAt = performance.now();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 18000);

    try {
      const prev = historyRef.current.slice(-6);
      historyRef.current.push({ role: 'user', text: userText });
      const d = await askAureviaAI({
        message: userText,
        sessionId: sessionIdRef.current,
        language: voiceLangRef.current === 'hi-IN' ? 'hindi' : 'hinglish',
        history: prev,
        settings: aiSettingsRef.current,
        voiceMode: true,
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      if (!openRef.current || voiceStateRef.current === 'paused') return;

      setReplyLatencyMs(Math.round(performance.now() - startedAt));
      const reply =
        d.reply || 'मैं सुन रहा हूँ — अभी तुम्हारे मन में क्या चल रहा है?';
      historyRef.current.push({ role: 'assistant', text: reply });
      setLiveCaption('');
      setTurns((prevTurns) => [...prevTurns, { role: 'assistant', text: reply }]);
      speakReply(reply);
    } catch (err) {
      window.clearTimeout(timeoutId);
      if (!openRef.current || voiceStateRef.current === 'paused') return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setState('idle', err instanceof Error ? err.message : 'Connection issue — Tap Speak');
    } finally {
      abortRef.current = null;
    }
  };

  const speakReply = (text: string) => {
    stopNaturalSpeech();
    setState('thinking', instantSpeedRef.current ? 'Speaking…' : 'Starting voice…');
    void speakNaturalIndian(text, {
      settings: aiSettingsRef.current,
      voice: selectedVoiceRef.current,
      fast: true,
      preferInstantBrowser: instantSpeedRef.current,
      onStart: () => {
        if (openRef.current && voiceStateRef.current !== 'paused') {
          setState('speaking', 'AUREVIA Speaking…');
        }
      },
      onEnd: () => {
        if (openRef.current && voiceStateRef.current !== 'paused') {
          startListening();
        }
      },
      onError: () => {
        if (openRef.current && voiceStateRef.current !== 'paused') {
          startListening();
        }
      },
    });
  };

  const startListening = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setState('idle', 'Please use Chrome or Edge for live voice — ya neeche starter tap karein.');
      return;
    }

    stopAll();
    submittedRef.current = false;
    pendingTextRef.current = '';

    const rec = new SR();
    rec.lang = voiceLangRef.current;
    rec.interimResults = true;
    rec.continuous = false;
    recognitionRef.current = rec;
    setState('listening', 'Listening… aaram se boliye');

    rec.onresult = (e) => {
      if (submittedRef.current) return;
      let combined = '';
      let isFinal = false;
      for (let i = 0; i < e.results.length; i++) {
        combined += e.results[i][0].transcript + ' ';
        if (e.results[i].isFinal) isFinal = true;
      }
      const cleaned = combined.trim();
      if (!cleaned) return;

      pendingTextRef.current = cleaned;
      setLiveCaption(`“${cleaned}”`);

      clearSilenceTimer();
      if (isFinal) {
        // Balanced commit once speech finalizes (avoids clipping mid-thought on mobile mics)
        silenceTimerRef.current = window.setTimeout(() => {
          if (!submittedRef.current) void processUserSpeech(pendingTextRef.current);
        }, 320);
      } else {
        // Natural breathing-pause interim silence commit (~1.0s)
        silenceTimerRef.current = window.setTimeout(() => {
          if (!submittedRef.current) void processUserSpeech(pendingTextRef.current);
        }, 1000);
      }
    };

    rec.onerror = (e) => {
      clearSilenceTimer();
      if (!openRef.current || submittedRef.current) return;
      if (e.error === 'no-speech') {
        setState('idle', 'Awaaz nahi aayi — Tap Speak ya starter option chuno');
      } else if (e.error === 'not-allowed') {
        setState('idle', 'Mic permission off — starter tap karein ya mic allow karein');
      } else {
        setState('idle', `Mic stopped (${e.error}) — Tap Speak`);
      }
    };

    rec.onend = () => {
      clearSilenceTimer();
      if (!openRef.current || submittedRef.current || voiceStateRef.current === 'paused') return;
      if (pendingTextRef.current.trim()) {
        void processUserSpeech(pendingTextRef.current);
      } else if (voiceStateRef.current === 'listening') {
        setState('idle', 'Ready — Tap Speak ya starter option chuno');
      }
    };

    try {
      rec.start();
    } catch {
      setState('idle', 'Could not access microphone — Tap Speak');
    }
  };

  useEffect(() => {
    if (!open) {
      stopAll();
      setShowExitMood(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 520;
    const height = 190;
    canvas.width = width;
    canvas.height = height;

    const rings: { r: number; max: number; spd: number }[] = [];
    let spawnTimer = 0;
    let lastTime = 0;
    let rafId = 0;

    const renderFrame = (ts: number) => {
      const dt = lastTime ? Math.min(0.05, (ts - lastTime) / 1000) : 0.016;
      lastTime = ts;
      ctx.clearRect(0, 0, width, height);
      spawnTimer += dt;
      const st = voiceStateRef.current;
      const cadence = st === 'speaking' ? 0.38 : st === 'thinking' ? 0.45 : st === 'listening' ? 0.52 : 0.85;
      if (spawnTimer >= cadence && rings.length < 10) {
        spawnTimer = 0;
        rings.push({
          r: 12,
          max: 215,
          spd: st === 'speaking' ? 86 : st === 'thinking' ? 72 : st === 'listening' ? 50 : 28,
        });
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.r += ring.spd * dt;
        if (ring.r >= ring.max) {
          rings.splice(i, 1);
          continue;
        }
        const a = Math.sin((ring.r / ring.max) * Math.PI) * 0.88;
        ctx.beginPath();
        ctx.ellipse(width / 2, height * 0.52, ring.r, ring.r * 0.34, 0, 0, Math.PI * 2);
        const col =
          st === 'speaking'
            ? `rgba(245, 196, 81, ${a.toFixed(2)})`
            : st === 'thinking'
              ? `rgba(167, 139, 250, ${a.toFixed(2)})`
              : `rgba(56, 189, 248, ${a.toFixed(2)})`;
        ctx.strokeStyle = col;
        ctx.lineWidth = st === 'speaking' ? 2.2 : 1.7;
        ctx.stroke();
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    startListening();

    return () => {
      cancelAnimationFrame(rafId);
      stopAll();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 flex h-screen w-screen flex-col overflow-hidden text-center"
      style={{
        background: 'radial-gradient(circle at 50% 38%, #0F254A 0%, #0A162E 58%, #060D1C 100%)',
      }}
    >
      {/* FIXED TOP HEADER */}
      <div className="shrink-0 w-full border-b border-white/10 bg-[#060D1C]/65 backdrop-blur-md px-4 sm:px-8 py-3">
        <div className="mx-auto w-full max-w-3xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-full border border-[#38BDF8]/30 bg-[#0F172A]/85 px-3.5 py-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                stateView === 'speaking'
                  ? 'bg-[#F5C451] shadow-[0_0_8px_#F5C451]'
                  : stateView === 'thinking'
                    ? 'bg-violet-400 animate-pulse'
                    : stateView === 'listening'
                      ? 'bg-[#38BDF8] shadow-[0_0_8px_#38BDF8] animate-pulse'
                      : 'bg-slate-400'
              }`}
            />
            <span className="text-xs font-semibold text-sky-200">AUREVIA • Unfiltered Voice</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Hindi vs Hinglish recognition switcher */}
            <div className="flex items-center rounded-full border border-white/15 bg-[#0F172A]/85 p-0.5 text-[11px]">
              {([
                ['hi-IN', 'हिंदी'],
                ['en-IN', 'Hinglish'],
              ] as const).map(([code, lbl]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setVoiceLang(code);
                    voiceLangRef.current = code;
                    if (stateView === 'listening') startListening();
                  }}
                  className={`rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer ${
                    voiceLang === code ? 'bg-[#F5C451] text-[#070C17]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                stopAll();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Exit
            </button>
          </div>
        </div>
      </div>

      {/* SCROLLABLE MIDDLE ZONE (NEVER pushes Speak / Pause off-screen!) */}
      <div
        ref={scrollZoneRef}
        data-lenis-prevent
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-8 py-5"
      >
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 pb-4">
          {/* 3 Natural Indian Voice Selection Pills */}
          <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#0B1428]/80 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-sky-300">
                <Volume2 className="h-3 w-3" />
                3 Natural Indian Voices
              </div>
              <div className="flex items-center rounded-full border border-white/15 bg-[#060D1C] p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    setInstantSpeed(false);
                    instantSpeedRef.current = false;
                    safeSetItem('aurevia-voice-instant', 'false');
                  }}
                  className={`rounded-full px-2.5 py-0.5 font-semibold cursor-pointer ${
                    !instantSpeed ? 'bg-[#38BDF8] text-[#070C17]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Natural Fast
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInstantSpeed(true);
                    instantSpeedRef.current = true;
                    safeSetItem('aurevia-voice-instant', 'true');
                  }}
                  className={`rounded-full px-2.5 py-0.5 font-semibold cursor-pointer ${
                    instantSpeed ? 'bg-[#F5C451] text-[#070C17]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Ultra-Fast (&lt;0.3s)
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {VOICE_OPTIONS.map((v) => {
                const active = selectedVoice === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleVoicePick(v.id)}
                    aria-pressed={active}
                    className={`rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#F5C451] bg-[#F5C451]/18 shadow-[0_0_16px_-6px_rgba(245,196,81,0.5)]'
                        : 'border-white/12 bg-white/[0.04] hover:border-white/30'
                    }`}
                  >
                    <div className={`text-xs font-bold ${active ? 'text-[#FDE047]' : 'text-white'}`}>
                      {v.label}
                    </div>
                    <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{v.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ocean Ripple Visualizer + Live Status */}
          <canvas ref={canvasRef} className="w-full max-w-[460px] h-[165px] shrink-0" />
          <div className="max-w-lg px-2">
            <div className="flex items-center justify-center gap-2">
              <p className="text-sm sm:text-base font-semibold text-sky-300">{status}</p>
              {replyLatencyMs !== null && (
                <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300 tabular-nums">
                  {(replyLatencyMs / 1000).toFixed(2)}s
                </span>
              )}
            </div>
            {liveCaption && (
              <p className="mt-1.5 text-sm italic text-slate-200/90">{liveCaption}</p>
            )}
          </div>

          {/* Welcoming Starter Prompts when chat hasn't started (or very short) */}
          {turns.length === 0 && (
            <div className="w-full max-w-xl rounded-2xl border border-[#38BDF8]/20 bg-[#0B1428]/75 p-4 text-left space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5C451]/15 text-[#F5C451]">
                  <MessageSquareHeart className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs sm:text-[13px] font-bold text-white">
                    Abhi tumhare mann mein kya chal raha hai? Kis cheez se pareshan ho?
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Bilkul comfortable space hai — seedha bolo ya neeche se koi starter sentence choose karke shuru karo:
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {VOICE_STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void processUserSpeech(s)}
                    className="rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-[#F5C451]/70 hover:bg-[#F5C451]/12 hover:text-white transition-colors cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Scrollable Conversation Transcript */}
          {turns.length > 0 && (
            <div className="w-full max-w-xl space-y-3 text-left">
              {turns.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-xs sm:text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#2563EB]/85 text-white rounded-br-sm'
                        : m.isCrisis
                          ? 'border border-rose-400/50 bg-rose-500/20 text-rose-100 rounded-bl-sm'
                          : 'border border-white/12 bg-[#0F1B33]/90 text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Show Mood Comparison suggestion ONLY when user signals wrapping up / leaving! */}
          {showExitMood && onOpenMoodCheckIn && (
            <button
              type="button"
              onClick={() => {
                stopAll();
                onClose();
                onOpenMoodCheckIn();
              }}
              className="mt-2 inline-flex items-center gap-2 rounded-full border border-[#A78BFA]/45 bg-[#A78BFA]/18 px-4 py-2 text-xs font-semibold text-purple-100 hover:bg-[#A78BFA]/30 cursor-pointer"
            >
              <Smile className="h-3.5 w-3.5" />
              Starting aur Unfiltered ke baad mood mein kya difference aaya? Mood Mode mein select karein →
            </button>
          )}
        </div>
      </div>

      {/* STICKY NON-CLIPPED BOTTOM CONTROLS (ALWAYS visible regardless of chat length!) */}
      <div className="shrink-0 w-full border-t border-white/10 bg-[#060D1C]/88 backdrop-blur-md px-4 py-3.5">
        <div className="mx-auto flex max-w-2xl items-center justify-center gap-3">
          <button
            type="button"
            onClick={startListening}
            className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/30 hover:bg-[#1D4ED8] cursor-pointer"
          >
            <Mic className="h-4 w-4" />
            Speak
          </button>
          <button
            type="button"
            onClick={() => {
              stopAll();
              setState('paused', 'Paused — Tap Speak to continue');
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-white/15 cursor-pointer"
          >
            <Pause className="h-4 w-4" />
            Pause
          </button>
          <button
            type="button"
            onClick={handleRestart}
            title="Start a brand-new conversation from scratch"
            aria-label="Restart conversation"
            className="inline-flex items-center gap-2 rounded-full border border-[#F5C451]/40 bg-[#F5C451]/12 px-5 py-3 text-sm font-semibold text-[#FDE047] hover:bg-[#F5C451]/22 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Restart
          </button>
        </div>
      </div>
    </div>
  );
}
