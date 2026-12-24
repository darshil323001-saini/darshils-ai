import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, X } from 'lucide-react';
import { isCrisisMessage } from '../data/aureviaContent';
import { askAureviaAI, type AiSettings } from '../utils/aiClient';
import type { ChatMessage } from '../types';

interface VoiceModalProps {
  open: boolean;
  aiSettings: AiSettings;
  onClose: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  onresult: ((event: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  abort: () => void;
}

/**
 * AUREVIA Unfiltered Voice Mode — ocean ripple canvas + SpeechRecognition
 * + SpeechSynthesis + crisis guardrails.
 */
export function VoiceModal({ open, aiSettings, onClose }: VoiceModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const historyRef = useRef<ChatMessage[]>([]);
  const aiSettingsRef = useRef(aiSettings);
  aiSettingsRef.current = aiSettings;
  const voiceStateRef = useRef<'idle' | 'listening' | 'thinking' | 'speaking' | 'paused'>('idle');
  const openRef = useRef(open);
  openRef.current = open;

  const [status, setStatus] = useState('Idle — Ready when you are');
  const [transcript, setTranscript] = useState('');

  const setState = (s: typeof voiceStateRef.current, label: string) => {
    voiceStateRef.current = s;
    setStatus(label);
  };

  const speakReply = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*#_`~]/g, ''));
    u.lang = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-IN';
    u.rate = 0.94;
    u.onstart = () => setState('speaking', 'AUREVIA Speaking...');
    u.onend = () => {
      if (openRef.current && voiceStateRef.current !== 'paused') {
        startListening();
      }
    };
    window.speechSynthesis.speak(u);
  };

  const startListening = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setState('idle', 'Use Chrome browser for live voice recognition');
      return;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    recognitionRef.current = rec;
    setState('listening', 'Listening... aaram se baat bolo');

    rec.onresult = async (e) => {
      const userText = e.results[0][0].transcript;
      setTranscript(`"${userText}"`);
      if (isCrisisMessage(userText)) {
        const msg = 'Your safety matters. Please call 112 or Tele-MANAS 14416 right now.';
        setTranscript(msg);
        speakReply(msg);
        return;
      }
      setState('thinking', 'Reflecting...');
      try {
        const prev = historyRef.current.slice(-6);
        historyRef.current.push({ role: 'user', text: userText });
        const d = await askAureviaAI({
          message: userText,
          sessionId: 'voice-session',
          language: 'hinglish',
          history: prev,
          settings: aiSettingsRef.current,
        });
        const reply = d.reply || 'Main sun raha hoon, ek baar phir bolo.';
        historyRef.current.push({ role: 'assistant', text: reply });
        setTranscript(reply);
        if (openRef.current) speakReply(reply);
      } catch (err) {
        if (openRef.current) {
          setState('idle', err instanceof Error ? err.message : 'Network issue — Tap Speak');
        }
      }
    };

    rec.onerror = (e) => {
      if (openRef.current) setState('idle', `Mic error (${e.error}) — Tap Speak`);
    };

    try {
      rec.start();
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!open) {
      window.speechSynthesis?.cancel();
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 520;
    const height = 280;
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
      if (spawnTimer >= 0.55 && rings.length < 9) {
        spawnTimer = 0;
        rings.push({
          r: 12,
          max: 220,
          spd: voiceStateRef.current === 'speaking' ? 68 : voiceStateRef.current === 'thinking' ? 52 : 34,
        });
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.r += ring.spd * dt;
        if (ring.r >= ring.max) {
          rings.splice(i, 1);
          continue;
        }
        const a = Math.sin((ring.r / ring.max) * Math.PI) * 0.85;
        ctx.beginPath();
        ctx.ellipse(width / 2, height * 0.52, ring.r, ring.r * 0.34, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${a.toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    startListening();

    return () => {
      cancelAnimationFrame(rafId);
      window.speechSynthesis?.cancel();
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between p-5 sm:p-8 text-center"
      style={{
        background: 'radial-gradient(circle at 50% 45%, #0F254A 0%, #0A162E 58%, #060D1C 100%)',
      }}
    >
      <div className="w-full max-w-xl flex items-center justify-between">
        <div className="flex items-center gap-2 rounded-full border border-[#38BDF8]/30 bg-[#0F172A]/80 px-3.5 py-1.5">
          <span className="h-2 w-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
          <span className="text-xs font-semibold text-sky-200">AUREVIA • Unfiltered Voice Mode</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
          Exit
        </button>
      </div>

      <div className="my-auto flex w-full flex-col items-center justify-center gap-4">
        <canvas ref={canvasRef} className="w-full max-w-[520px] h-[260px]" />
        <div className="max-w-md px-2">
          <p className="text-base font-semibold text-sky-300">{status}</p>
          <p className="mt-2 min-h-[48px] text-sm leading-relaxed text-slate-300">{transcript}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 pb-2">
        <button
          type="button"
          onClick={() => {
            window.speechSynthesis?.cancel();
            startListening();
          }}
          className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/30 hover:bg-[#1D4ED8] cursor-pointer"
        >
          <Mic className="h-4 w-4" />
          Speak
        </button>
        <button
          type="button"
          onClick={() => {
            window.speechSynthesis?.cancel();
            try {
              recognitionRef.current?.abort();
            } catch {
              // ignore
            }
            setState('paused', 'Paused');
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
