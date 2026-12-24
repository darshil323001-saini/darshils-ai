import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Smile, X } from 'lucide-react';
import { isCrisisMessage } from '../data/aureviaContent';
import { askAureviaAI, type AiSettings } from '../utils/aiClient';
import { speakNaturalIndian, stopNaturalSpeech } from '../utils/hindiVoice';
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

/**
 * Upgraded Unfiltered Voice Mode:
 *  - Hindi (hi-IN) & Hinglish/English (en-IN) mic recognition switcher
 *  - Live interim transcript preview while speaking
 *  - Automatic 1.15s silence commit -> instant AI reply (never stuck on "Listening...")
 *  - AbortController + clean Pause/Exit cancellation
 *  - Speaks reply via upgraded flagship natural Indian Hindi Gemini Neural TTS
 */
export function VoiceModal({ open, aiSettings, onOpenMoodCheckIn, onClose }: VoiceModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const pendingTextRef = useRef('');
  const submittedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<ChatMessage[]>([]);
  const aiSettingsRef = useRef(aiSettings);
  aiSettingsRef.current = aiSettings;
  const voiceStateRef = useRef<VoiceState>('idle');
  const openRef = useRef(open);
  openRef.current = open;

  const [voiceLang, setVoiceLang] = useState<VoiceLang>('hi-IN');
  const voiceLangRef = useRef<VoiceLang>('hi-IN');
  voiceLangRef.current = voiceLang;

  const [status, setStatus] = useState('Ready — Tap Speak');
  const [stateView, setStateView] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const [hasReplied, setHasReplied] = useState(false);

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

    setTranscript(`“${userText}”`);

    if (isCrisisMessage(userText)) {
      const msg =
        'Aapki jaan aur safety bahut zaroori hai. Please abhi 112 ya Tele-MANAS 14416 par call karein.';
      setTranscript(msg);
      speakReply(msg);
      return;
    }

    setState('thinking', 'Soch raha hoon… (Processing)');
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const prev = historyRef.current.slice(-6);
      historyRef.current.push({ role: 'user', text: userText });
      const d = await askAureviaAI({
        message: userText,
        sessionId: 'voice-session',
        language: voiceLangRef.current === 'hi-IN' ? 'hindi' : 'hinglish',
        history: prev,
        settings: aiSettingsRef.current,
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      if (!openRef.current || voiceStateRef.current === 'paused') return;

      const reply = d.reply || 'Main sun raha hoon, thoda aur bata sakte ho?';
      historyRef.current.push({ role: 'assistant', text: reply });
      setHasReplied(true);
      setTranscript(reply);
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
    setState('thinking', 'Preparing natural Indian voice…');
    void speakNaturalIndian(text, {
      settings: aiSettingsRef.current,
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
      setState('idle', 'Please use Chrome or Edge for live voice mode.');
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
      setTranscript(`“${cleaned}”`);

      clearSilenceTimer();
      if (isFinal) {
        // Finalized chunk -> process swiftly after short natural pause
        silenceTimerRef.current = window.setTimeout(() => {
          if (!submittedRef.current) void processUserSpeech(pendingTextRef.current);
        }, 420);
      } else {
        // Interim speech -> wait 1.15s of silence to auto-process!
        silenceTimerRef.current = window.setTimeout(() => {
          if (!submittedRef.current) void processUserSpeech(pendingTextRef.current);
        }, 1150);
      }
    };

    rec.onerror = (e) => {
      clearSilenceTimer();
      if (!openRef.current || submittedRef.current) return;
      if (e.error === 'no-speech') {
        setState('idle', 'Awaaz nahi aayi — Tap Speak & try again');
      } else if (e.error === 'not-allowed') {
        setState('idle', 'Mic permission denied — allow mic in browser');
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
        setState('idle', 'Paused — Tap Speak whenever ready');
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
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 520;
    const height = 260;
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
          max: 225,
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
      className="fixed inset-0 z-50 flex flex-col items-center justify-between p-5 sm:p-8 text-center"
      style={{
        background: 'radial-gradient(circle at 50% 45%, #0F254A 0%, #0A162E 58%, #060D1C 100%)',
      }}
    >
      <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 rounded-full border border-[#38BDF8]/30 bg-[#0F172A]/80 px-3.5 py-1.5">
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

      <div className="my-auto flex w-full flex-col items-center justify-center gap-4">
        <canvas ref={canvasRef} className="w-full max-w-[520px] h-[240px]" />
        <div className="max-w-lg px-3">
          <p className="text-base font-semibold text-sky-300">{status}</p>
          <p className="mt-2.5 min-h-[54px] text-sm sm:text-[15px] leading-relaxed text-slate-200">
            {transcript}
          </p>

          {hasReplied && onOpenMoodCheckIn && (
            <button
              type="button"
              onClick={() => {
                stopAll();
                onClose();
                onOpenMoodCheckIn();
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#A78BFA]/45 bg-[#A78BFA]/15 px-4 py-1.5 text-xs font-semibold text-purple-200 hover:bg-[#A78BFA]/25 cursor-pointer"
            >
              <Smile className="h-3.5 w-3.5" />
              Ab aapka mood kaisa hai? Check Mood →
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 pb-2">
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
      </div>
    </div>
  );
}
