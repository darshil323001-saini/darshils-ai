import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Menu,
  Mic,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  CLARITY_STEPS,
  CRISIS_RESPONSE_TEXT,
  MOOD_OPTIONS,
  SUGGESTED_PROMPTS,
  isCrisisMessage,
} from '../data/aureviaContent';
import { askAureviaAI, type AiSettings, type AiStatusInfo } from '../utils/aiClient';
import {
  VOICE_OPTIONS,
  loadSavedVoice,
  savePreferredVoice,
  speakNaturalIndian,
  stopNaturalSpeech,
  type AureviaVoiceName,
} from '../utils/hindiVoice';
import type { ChatLanguage, ChatMessage, Conversation } from '../types';

interface FullPageChatProps {
  open: boolean;
  panelMode: 'chat' | 'clarity';
  aiSettings: AiSettings;
  aiStatus: AiStatusInfo;
  initialPrompt?: string | null;
  onConsumeInitialPrompt: () => void;
  onChangePanelMode: (mode: 'chat' | 'clarity') => void;
  onClose: () => void;
  onOpenVoice: () => void;
  onOpenApiSettings: () => void;
  onOpenMoodCheckIn: () => void;
  onQuickLogMood: (emoji: string, label: string) => void;
  onToast: (msg: string) => void;
  conversations: Conversation[];
  activeConvId: string;
  saveChats: boolean;
  onToggleSaveChats: (enabled: boolean) => void;
  onNewConv: () => void;
  onSelectConv: (id: string) => void;
  onDeleteConv: () => void;
  onUpdateConversations: (next: Conversation[]) => void;
}

function RichText({ text }: { text: string }) {
  const lines = (text || '').split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, li) => {
        const parts = line.split(/(\*\*.*?\*\*)/g);
        return (
          <p key={li} className={line.trim() === '' ? 'h-2' : ''}>
            {parts.map((part, pi) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={pi} className="font-semibold text-[#FDE68A]">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              return <span key={pi}>{part}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export function FullPageChat({
  open,
  panelMode,
  aiSettings,
  aiStatus,
  initialPrompt,
  onConsumeInitialPrompt,
  onChangePanelMode,
  onClose,
  onOpenVoice,
  onOpenApiSettings,
  onOpenMoodCheckIn,
  onQuickLogMood,
  onToast,
  conversations,
  activeConvId,
  saveChats,
  onToggleSaveChats,
  onNewConv,
  onSelectConv,
  onDeleteConv,
  onUpdateConversations,
}: FullPageChatProps) {
  const [language, setLanguage] = useState<ChatLanguage>('hinglish');
  const [voiceName, setVoiceName] = useState<AureviaVoiceName>(() => loadSavedVoice());
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [voiceLoadingIdx, setVoiceLoadingIdx] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clarityStep, setClarityStep] = useState(0);
  const [clarityVals, setClarityVals] = useState(['', '', '', '']);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const streamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgSpiderRef = useRef<HTMLDivElement | null>(null);
  const spiderHubRef = useRef<HTMLDivElement | null>(null);
  const thinkingSpiderRef = useRef<HTMLSpanElement | null>(null);
  const thinkingBubbleRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef(loading);
  loadingRef.current = loading;

  const activeConv = conversations.find((c) => c.id === activeConvId) || conversations[0];

  useEffect(() => {
    if (!open) {
      stopNaturalSpeech();
      setSpeakingIdx(null);
      setVoiceLoadingIdx(null);
      return;
    }
    const id = window.setTimeout(() => textareaRef.current?.focus(), 180);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, activeConv?.messages.length, loading]);

  // Always-mounted zero-race insect canvas!
  // - Idle: 10 gentle golden colony scouts softly orbit the centered background spider emblem.
  // - Thinking (loading === true): 64+ BIG vivid articulated insects continuously erupt out of the
  //   background spider emblem & composer spider hub straight into the thinking bubble!
  useEffect(() => {
    if (!open) return;
    const canvas = streamCanvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface StreamBug {
      x: number;
      y: number;
      sx: number;
      sy: number;
      cx: number;
      cy: number;
      ex: number;
      ey: number;
      t: number;
      dur: number;
      size: number;
      phase: number;
      golden: boolean;
      firefly: boolean;
    }

    let sw = 1;
    let sh = 1;
    const resize = () => {
      const r = stage.getBoundingClientRect();
      sw = Math.max(1, r.width);
      sh = Math.max(1, r.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(sw * dpr);
      canvas.height = Math.floor(sh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(stage);

    const bugs: StreamBug[] = [];
    const spawnBug = () => {
      const sr = stage.getBoundingClientRect();
      const roll = Math.random();
      const spEl =
        roll < 0.6 && bgSpiderRef.current
          ? bgSpiderRef.current
          : roll < 0.85 && spiderHubRef.current
            ? spiderHubRef.current
            : thinkingSpiderRef.current || bgSpiderRef.current;
      const fromBgSpider = spEl === bgSpiderRef.current;
      const sp = spEl?.getBoundingClientRect();
      const tb = thinkingBubbleRef.current?.getBoundingClientRect();

      const sx = sp
        ? sp.left - sr.left + sp.width * 0.5 + (fromBgSpider ? (Math.random() - 0.5) * 34 : 0)
        : sr.width * 0.5;
      const sy = sp
        ? sp.top - sr.top + sp.height * 0.5 + (fromBgSpider ? (Math.random() - 0.5) * 34 : 0)
        : sr.height * 0.45;
      const ex = tb
        ? tb.left - sr.left + tb.width * (0.1 + Math.random() * 0.82)
        : sr.width * (0.35 + Math.random() * 0.3);
      const ey = tb
        ? tb.top - sr.top + tb.height * (0.15 + Math.random() * 0.7)
        : sr.height * 0.68;

      const cx = (sx + ex) * 0.5 + (Math.random() - 0.5) * (fromBgSpider ? 220 : 140);
      const cy = (sy + ey) * 0.5 + (Math.random() - 0.5) * (fromBgSpider ? 140 : 100);

      bugs.push({
        x: sx,
        y: sy,
        sx,
        sy,
        cx,
        cy,
        ex,
        ey,
        t: 0,
        dur: fromBgSpider ? 0.9 + Math.random() * 0.6 : 0.62 + Math.random() * 0.38,
        size: 7.4 + Math.random() * 3.6,
        phase: Math.random() * Math.PI * 2,
        golden: Math.random() > 0.22,
        firefly: Math.random() > 0.45,
      });
    };

    const drawBug = (
      x: number,
      y: number,
      ang: number,
      size: number,
      phase: number,
      golden: boolean,
      firefly: boolean,
      alpha: number,
    ) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(x, y);
      ctx.rotate(ang);
      const col = golden ? '#F5C451' : '#93B4E8';
      const swing = Math.sin(phase) * size * 0.44;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.1, size * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.12);
      ctx.lineTo(size * 0.52 + swing, -size * 0.78);
      ctx.moveTo(0, size * 0.12);
      ctx.lineTo(size * 0.52 - swing, size * 0.78);
      ctx.moveTo(-size * 0.32, -size * 0.12);
      ctx.lineTo(-size * 0.72 - swing, -size * 0.74);
      ctx.moveTo(-size * 0.32, size * 0.12);
      ctx.lineTo(-size * 0.72 + swing, size * 0.74);
      ctx.stroke();

      const glint = ctx.createRadialGradient(-size * 0.5, 0, 0.5, -size * 0.5, 0, size * (firefly ? 1.55 : 0.95));
      glint.addColorStop(0, firefly ? 'rgba(254, 240, 138, 0.95)' : 'rgba(245, 196, 81, 0.42)');
      glint.addColorStop(1, 'rgba(245, 196, 81, 0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(-size * 0.5, 0, size * (firefly ? 1.55 : 0.95), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(-size * 0.42, 0, size * 0.42, size * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(size * 0.4, 0, size * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    let last = performance.now();
    let acc = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const tSec = now * 0.001;
      ctx.clearRect(0, 0, sw, sh);

      const sr = stage.getBoundingClientRect();
      const sp = bgSpiderRef.current?.getBoundingClientRect();
      const cx0 = sp ? sp.left - sr.left + sp.width * 0.5 : sw * 0.5;
      const cy0 = sp ? sp.top - sr.top + sp.height * 0.5 : sh * 0.5;

      // Ambient colony scouts softly orbiting the centered background spider emblem
      const orbitCount = loadingRef.current ? 16 : 8;
      for (let k = 0; k < orbitCount; k++) {
        const speed = loadingRef.current ? 1.35 : 0.42;
        const a = tSec * speed + (k / orbitCount) * Math.PI * 2;
        const rad = (loadingRef.current ? 112 : 126) + Math.sin(tSec * 2.2 + k) * 14;
        const ox = cx0 + Math.cos(a) * rad;
        const oy = cy0 + Math.sin(a) * rad;
        drawBug(
          ox,
          oy,
          a + Math.PI * 0.5,
          loadingRef.current ? 6.8 : 5.0,
          tSec * 12 + k,
          k % 2 === 0,
          k % 3 === 0,
          loadingRef.current ? 0.88 : 0.34,
        );
      }

      // Active thinking eruption stream from BOTH spider icons straight into chat!
      if (loadingRef.current) {
        acc += dt * 42;
        while (acc >= 1 && bugs.length < 72) {
          spawnBug();
          acc -= 1;
        }
      }

      for (let i = bugs.length - 1; i >= 0; i--) {
        const b = bugs[i];
        b.t += dt / b.dur;
        b.phase += dt * 20;
        if (b.t >= 1) {
          bugs.splice(i, 1);
          continue;
        }
        const u = b.t;
        const iu = 1 - u;
        const px = b.x;
        const py = b.y;
        const wiggle = Math.sin(b.phase * 0.45) * 3.5 * Math.sin(u * Math.PI);
        b.x = iu * iu * b.sx + 2 * iu * u * b.cx + u * u * b.ex + wiggle;
        b.y = iu * iu * b.sy + 2 * iu * u * b.cy + u * u * b.ey;
        const ang = u < 0.03 ? 0 : Math.atan2(b.y - py, b.x - px);
        const alpha = u < 0.08 ? u / 0.08 : u > 0.85 ? (1 - u) / 0.15 : 1;
        drawBug(b.x, b.y, ang, b.size, b.phase, b.golden, b.firefly, alpha);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ro?.disconnect();
    };
  }, [open]);

  const sendMessage = async (customText?: string, isRetry = false) => {
    const msg = (customText ?? input).trim();
    if (!msg || loading || !activeConv) return;

    onChangePanelMode('chat');
    if (!customText) {
      setInput('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    }

    let nextConvs = conversations.map((c) => ({ ...c, messages: [...c.messages] }));
    const target = nextConvs.find((c) => c.id === activeConv.id)!;
    if (target.messages.length === 0 && target.title === 'New Reflection') {
      target.title = msg.slice(0, 34) + (msg.length > 34 ? '…' : '');
    }
    if (!isRetry) {
      target.messages.push({ role: 'user', text: msg });
    }
    onUpdateConversations(nextConvs);

    if (isCrisisMessage(msg)) {
      const withCrisis = nextConvs.map((c) =>
        c.id === activeConv.id
          ? {
              ...c,
              messages: [
                ...c.messages,
                { role: 'assistant' as const, text: CRISIS_RESPONSE_TEXT, isCrisis: true },
              ],
            }
          : c,
      );
      onUpdateConversations(withCrisis);
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 55000);

    let replyMsg: ChatMessage;
    try {
      const data = await askAureviaAI({
        message: msg,
        sessionId: activeConv.id,
        language,
        history: target.messages,
        settings: aiSettings,
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      replyMsg = { role: 'assistant', text: data.reply, isCrisis: Boolean(data.isCrisis) };
    } catch (err) {
      window.clearTimeout(timeoutId);
      const aborted = err instanceof Error && err.name === 'AbortError';
      const detail = err instanceof Error ? err.message : '';
      replyMsg = {
        role: 'assistant',
        text: aborted
          ? 'Response stopped or timed out. Tap Retry when ready.'
          : detail || 'Could not reach AI right now. Open API settings to verify backend connection.',
        isError: true,
      };
    }

    nextConvs = nextConvs.map((c) =>
      c.id === activeConv.id ? { ...c, messages: [...c.messages, replyMsg] } : c,
    );
    onUpdateConversations(nextConvs);
    setLoading(false);
    abortRef.current = null;
  };

  // Auto-dispatch starter prompt if opened from a landing-page starter card
  useEffect(() => {
    if (open && initialPrompt) {
      const prompt = initialPrompt;
      onConsumeInitialPrompt();
      void sendMessage(prompt);
    }
  }, [open, initialPrompt]);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
  };

  const handleSpeak = (text: string, idx: number) => {
    if (speakingIdx === idx || voiceLoadingIdx === idx) {
      stopNaturalSpeech();
      setSpeakingIdx(null);
      setVoiceLoadingIdx(null);
      return;
    }

    setSpeakingIdx(null);
    setVoiceLoadingIdx(idx);

    void speakNaturalIndian(text, {
      settings: aiSettings,
      voice: voiceName,
      onLoading: () => {
        setVoiceLoadingIdx(idx);
      },
      onStart: (source) => {
        setVoiceLoadingIdx(null);
        setSpeakingIdx(idx);
        if (source === 'browser') {
          onToast('Using browser Indian voice fallback');
        }
      },
      onEnd: () => {
        setVoiceLoadingIdx(null);
        setSpeakingIdx(null);
      },
      onError: (msg) => {
        setVoiceLoadingIdx(null);
        setSpeakingIdx(null);
        onToast(msg);
      },
    });
  };

  const handleVoiceChange = (next: AureviaVoiceName) => {
    setVoiceName(next);
    savePreferredVoice(next);
    const info = VOICE_OPTIONS.find((v) => v.id === next);
    if (info) onToast(`Voice set to ${info.label}`);
  };

  const handleRetry = () => {
    const lastUser = [...(activeConv?.messages || [])].reverse().find((m) => m.role === 'user');
    if (lastUser && !loading) void sendMessage(lastUser.text, true);
  };

  const handleClaritySubmit = () => {
    if (clarityVals.every((v) => !v.trim())) {
      onToast('Write at least one note before reflecting.');
      return;
    }
    const prompt = `4-Step Clarity Reflection:\n1. Situation: ${clarityVals[0].trim() || '(skipped)'}\n2. Thoughts: ${clarityVals[1].trim() || '(skipped)'}\n3. Perspective: ${clarityVals[2].trim() || '(skipped)'}\n4. Next Step: ${clarityVals[3].trim() || '(skipped)'}`;
    setClarityVals(['', '', '', '']);
    setClarityStep(0);
    onChangePanelMode('chat');
    void sendMessage(prompt);
  };

  if (!open) return null;

  const statusDot =
    aiStatus.state === 'online'
      ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]'
      : aiStatus.state === 'offline'
        ? 'bg-rose-400'
        : 'bg-[#F5C451] animate-pulse';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4 bg-[#0B1221] border-r border-white/10">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Top brand & close/back */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 text-white hover:text-[#F5C451] transition-colors cursor-pointer"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F5C451]/50 bg-[#0E1626] text-[13px] font-extrabold text-[#F5C451]">
              A
            </span>
            <span className="font-display text-sm font-extrabold tracking-[0.14em]">AUREVIA</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewConv();
            onChangePanelMode('chat');
            setSidebarOpen(false);
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C451] px-4 py-2.5 text-xs font-bold text-[#070C17] hover:bg-[#FDE047] transition-colors cursor-pointer shadow-md shadow-[#F5C451]/15"
        >
          <Plus className="h-4 w-4" />
          New Reflection
        </button>

        <div className="mt-5 mb-2 px-1 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
          Conversations
        </div>

        <div data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain space-y-1 pr-1">
          {conversations.map((c) => {
            const active = c.id === activeConv?.id;
            return (
              <div
                key={c.id}
                className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition-colors ${
                  active
                    ? 'bg-[#F5C451]/15 text-[#F5C451] font-semibold'
                    : 'text-slate-300 hover:bg-white/6'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectConv(c.id);
                    onChangePanelMode('chat');
                    setSidebarOpen(false);
                  }}
                  className="flex-1 truncate text-left cursor-pointer"
                >
                  {c.title}
                </button>
                {active && (
                  <button
                    type="button"
                    onClick={onDeleteConv}
                    title="Delete chat"
                    aria-label="Delete conversation"
                    className="text-rose-300/80 hover:text-rose-300 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Controls (pb-32 keeps clear space for the elevated 3D Mood Sphere + Gemini Badge!) */}
      <div className="pt-4 mt-4 pb-32 border-t border-white/10 space-y-3">
        <div>
          <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
            Indian Voice (Listen)
          </label>
          <select
            value={voiceName}
            onChange={(e) => handleVoiceChange(e.target.value as AureviaVoiceName)}
            className="w-full rounded-xl border border-white/12 bg-[#070C17] px-2.5 py-2 text-[11px] font-medium text-slate-200 outline-none focus:border-[#F5C451]"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} — {v.desc}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center justify-between px-1 text-[11px] text-slate-400 cursor-pointer">
          <span>Save chats locally</span>
          <input
            type="checkbox"
            checked={saveChats}
            onChange={(e) => onToggleSaveChats(e.target.checked)}
            className="accent-[#F5C451]"
          />
        </label>

        <button
          type="button"
          onClick={onOpenApiSettings}
          className="flex w-full items-center justify-between rounded-xl border border-white/12 bg-[#070C17] px-3 py-2 text-[11px] font-medium text-slate-200 hover:border-[#F5C451]/60 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <KeyRound className="h-3 w-3 text-[#F5C451]" />
            API Status
          </span>
          <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-400">
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            {aiStatus.label}
          </span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-lenis-prevent
      role="dialog"
      aria-label="AUREVIA Full-Page Chat Sanctuary"
      className="fixed inset-0 flex h-screen w-screen overflow-hidden text-[#F1F5F9]"
      style={{
        zIndex: 48,
        background:
          'radial-gradient(ellipse 80% 60% at 55% 0%, rgba(245, 196, 81, 0.07), transparent 60%), #070C17',
      }}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 h-full">{SidebarContent}</aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Full-Page Open Chat Area */}
      <div ref={stageRef} className="relative flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        {/* SIGNATURE THEME BACKGROUND SPIDER / COLONY EMBLEM — always visible behind chat, glows & emits insects while thinking! */}
        <div
          ref={bgSpiderRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 flex items-center justify-center transition-all duration-500"
          style={{
            zIndex: 1,
            opacity: loading ? 0.52 : 0.14,
            transform: `translate(-50%, -50%) scale(${loading ? 1.08 : 1})`,
          }}
        >
          <span
            className={`absolute h-[300px] w-[300px] sm:h-[360px] sm:w-[360px] rounded-full blur-3xl transition-opacity duration-500 ${
              loading ? 'bg-[#F5C451]/35 opacity-100' : 'bg-[#F5C451]/15 opacity-60'
            }`}
          />
          <svg
            width="320"
            height="320"
            viewBox="0 0 240 240"
            fill="none"
            className={`w-[240px] h-[240px] sm:w-[320px] sm:h-[320px] ${loading ? 'animate-pulse' : ''}`}
          >
            {/* Outer delicate web/orbit rings */}
            <circle cx="120" cy="120" r="108" stroke="#F5C451" strokeWidth="1" strokeDasharray="5 8" opacity="0.7" />
            <circle cx="120" cy="120" r="82" stroke="#93B4E8" strokeWidth="0.9" strokeDasharray="3 6" opacity="0.55" />
            <circle cx="120" cy="120" r="56" stroke="#F5C451" strokeWidth="0.8" opacity="0.35" />
            {/* Iconic Spider / Colony Core Silhouette */}
            <ellipse cx="120" cy="148" rx="28" ry="36" fill="#6B82A8" stroke="#F5C451" strokeWidth="1.5" />
            <ellipse cx="120" cy="96" rx="18" ry="22" fill="#1E2D47" stroke="#F5C451" strokeWidth="1.5" />
            <circle cx="120" cy="66" r="12" fill="#F5C451" />
            {/* 8 articulated spider legs */}
            <g stroke="#F5C451" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M104 88 L64 56 L36 32" />
              <path d="M136 88 L176 56 L204 32" />
              <path d="M102 100 L52 86 L24 72" />
              <path d="M138 100 L188 86 L216 72" />
              <path d="M100 116 L48 128 L22 146" />
              <path d="M140 116 L192 128 L218 146" />
              <path d="M102 138 L60 174 L42 206" />
              <path d="M138 138 L180 174 L198 206" />
            </g>
            {/* Swept antennae */}
            <path d="M112 56 Q96 34 84 26 M128 56 Q144 34 156 26" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>

        {/* Always-mounted Spider -> Chat searching insects canvas overlay (zero race condition!) */}
        <canvas
          ref={streamCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
          style={{ zIndex: 25 }}
        />

        {/* Minimal Top Header */}
        <header className="relative z-10 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-6 bg-[#070C17]/80 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversations"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#F5C451]/60 hover:text-[#F5C451] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Home</span>
            </button>

            <div className="flex items-center gap-1 rounded-full bg-[#0E1626] p-0.5 border border-white/10">
              <button
                type="button"
                onClick={() => onChangePanelMode('chat')}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                  panelMode === 'chat' ? 'bg-[#F5C451] text-[#070C17]' : 'text-slate-400 hover:text-white'
                }`}
              >
                Chat
              </button>
              <button
                type="button"
                onClick={() => onChangePanelMode('clarity')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                  panelMode === 'clarity' ? 'bg-[#F5C451] text-[#070C17]' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                Clarity
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as ChatLanguage)}
              aria-label="Language"
              className="rounded-full border border-white/15 bg-[#0E1626] px-3 py-1.5 text-[11px] font-semibold text-slate-200 outline-none focus:border-[#F5C451] cursor-pointer"
            >
              <option value="english">English</option>
              <option value="hinglish">Hinglish</option>
              <option value="hindi">हिंदी</option>
            </select>

            <button
              type="button"
              onClick={onOpenVoice}
              title="Unfiltered Voice Mode"
              aria-label="Open Voice Mode"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#F5C451]/35 bg-[#F5C451]/10 px-3 text-[11px] font-semibold text-[#F5C451] hover:bg-[#F5C451]/20 cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Voice Mode</span>
            </button>
          </div>
        </header>

        {panelMode === 'chat' ? (
          <>
            {/* Open, Full-Page Scrolling Message Stream */}
            <div data-lenis-prevent className="relative z-10 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-8 py-6">
              <div className="mx-auto w-full max-w-3xl space-y-6">
                {!activeConv || activeConv.messages.length === 0 ? (
                  <div className="flex min-h-[60vh] flex-col items-center justify-center text-center py-8">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#F5C451]/40 bg-[#F5C451]/10 text-[#F5C451] mb-5">
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-white">
                      Aaj mann mein kya chal raha hai?
                    </h1>
                    <p className="mt-3 max-w-md text-sm text-slate-400 leading-relaxed">
                      Talk openly in Hindi, Hinglish, or English. Tap <strong className="text-[#F5C451]">Listen</strong> on any reply for a calm, natural Indian voice.
                    </p>

                    <div className="mt-8 grid w-full grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                      {SUGGESTED_PROMPTS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void sendMessage(item.text)}
                          className="group rounded-2xl border border-white/10 bg-[#0E1626]/85 p-4 hover:border-[#F5C451]/60 hover:bg-[#131D31] transition-all cursor-pointer"
                        >
                          <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#F5C451]">
                            {item.tag}
                          </span>
                          <p className="mt-1.5 text-xs sm:text-[13px] font-medium text-slate-100 leading-snug group-hover:text-[#F5C451] transition-colors">
                            “{item.text}”
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  activeConv.messages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start items-start gap-3.5'}`}
                    >
                      {m.role === 'assistant' && (
                        <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F5C451]/45 bg-[#0E1626] text-xs font-extrabold text-[#F5C451]">
                          A
                        </span>
                      )}

                      {m.role === 'user' ? (
                        <div className="max-w-[82%] sm:max-w-[74%] rounded-2xl rounded-tr-sm bg-[#F5C451] px-5 py-3 text-sm sm:text-[15px] font-medium text-[#070C17] leading-relaxed shadow-md">
                          {m.text}
                        </div>
                      ) : (
                        <div
                          className={`flex-1 min-w-0 text-sm sm:text-[15px] leading-[1.7] ${
                            m.isCrisis
                              ? 'rounded-2xl border border-rose-500/50 bg-rose-950/40 p-4 text-rose-100'
                              : m.isError
                                ? 'rounded-2xl border border-amber-400/40 bg-amber-950/30 p-4 text-amber-100'
                                : 'text-slate-100 py-0.5'
                          }`}
                        >
                          <RichText text={m.text} />

                          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                            {!m.isError && (
                              <button
                                type="button"
                                onClick={() => handleSpeak(m.text, idx)}
                                className={`inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                                  speakingIdx === idx || voiceLoadingIdx === idx
                                    ? 'text-[#F5C451]'
                                    : 'hover:text-[#F5C451]'
                                }`}
                              >
                                {voiceLoadingIdx === idx ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Preparing voice…
                                  </>
                                ) : speakingIdx === idx ? (
                                  <>
                                    <Square className="h-3 w-3 fill-current" />
                                    Stop
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-3.5 w-3.5" />
                                    Listen
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(m.text);
                                onToast('Copied to clipboard');
                              }}
                              className="inline-flex items-center gap-1.5 hover:text-[#F5C451] transition-colors cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Copy
                            </button>
                            <button
                              type="button"
                              onClick={handleRetry}
                              className="inline-flex items-center gap-1.5 hover:text-[#F5C451] transition-colors cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Retry
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}

                {loading && (
                  <div className="flex items-start gap-3.5">
                    <span
                      ref={thinkingSpiderRef}
                      className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F5C451] bg-[#0E1626] shadow-[0_0_22px_rgba(245,196,81,0.65)] animate-pulse"
                    >
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <ellipse cx="12" cy="14.8" rx="3" ry="3.8" fill="#F5C451" />
                        <circle cx="12" cy="8.8" r="2.2" fill="#FEF08A" />
                        <path
                          d="M9.5 8.5L4.5 5.5M14.5 8.5L19.5 5.5M9 12L3.5 11.5M15 12L20.5 11.5M9.5 15L4.5 18.5M14.5 15L19.5 18.5"
                          stroke="#F5C451"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                    <div
                      ref={thinkingBubbleRef}
                      className="flex items-center gap-2.5 rounded-2xl border border-[#F5C451]/45 bg-[#0E1626]/95 px-4 py-2.5 text-xs text-[#F5C451] shadow-[0_0_24px_-6px_rgba(245,196,81,0.35)]"
                    >
                      <span className="font-semibold">AUREVIA colony is searching</span>
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
                      <button
                        type="button"
                        onClick={handleStop}
                        className="ml-2 inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200 cursor-pointer"
                      >
                        <Square className="h-2.5 w-2.5 fill-current" />
                        Stop
                      </button>
                    </div>
                  </div>
                )}
                {activeConv &&
                  !loading &&
                  activeConv.messages.some((m) => m.role === 'assistant' && !m.isError) &&
                  activeConv.messages.some(
                    (m) =>
                      m.role === 'user' &&
                      /\b(bye|goodbye|good night|gn|chalta|chalti|ja raha|ja rahi|so raha|so rahi|bas ab|shukriya|alvida|thanks|thank you|later|tc)\b/i.test(
                        m.text,
                      ),
                  ) && (
                  <div className="rounded-2xl border border-[#A78BFA]/30 bg-[#0E1626]/85 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-purple-200">
                          Starting aur ab ke mood mein kya difference aaya?
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Jaane se pehle Mood Mode mein jaakar apna final mood note kar sakte ho.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenMoodCheckIn}
                        className="rounded-full bg-[#A78BFA] px-3.5 py-1.5 text-[11px] font-bold text-[#070C17] hover:bg-[#C4B5FD] cursor-pointer"
                      >
                        Mood Check-In →
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {MOOD_OPTIONS.map((m) => (
                        <button
                          key={m.label}
                          type="button"
                          onClick={() => onQuickLogMood(m.emoji, m.label)}
                          title={`${m.label} — ${m.meaning}`}
                          className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 hover:border-[#A78BFA] hover:bg-[#A78BFA]/18 px-2.5 py-1.5 text-left cursor-pointer transition-colors"
                        >
                          <span className="text-base leading-none">{m.emoji}</span>
                          <span className="min-w-0 leading-tight">
                            <span className="block text-[10.5px] font-bold text-white truncate">{m.label}</span>
                            <span className="block text-[9px] text-slate-400 truncate">{m.meaning}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>
            </div>

            {/* Bottom Open Composer with live Spider Colony emitter hub */}
            <div className="relative z-10 shrink-0 px-4 sm:px-8 pb-5 pt-2 bg-gradient-to-t from-[#070C17] via-[#070C17]/95 to-transparent">
              <div className="mx-auto w-full max-w-3xl flex items-end gap-3">
                {/* Persistent Spider Colony Hub beside chat composer — visible on ALL screens! */}
                <div
                  ref={spiderHubRef}
                  title="AUREVIA Colony Core — insects emerge here while AI is thinking"
                  className={`flex mb-5 h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-[#0E1626] transition-all duration-300 ${
                    loading
                      ? 'border-[#F5C451] shadow-[0_0_30px_rgba(245,196,81,0.8)] scale-110'
                      : 'border-[#F5C451]/40 shadow-md'
                  }`}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    className={loading ? 'animate-pulse' : ''}
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9.5" stroke="#F5C451" strokeWidth="1.2" strokeDasharray="3 2" opacity="0.7" />
                    <ellipse cx="12" cy="15" rx="2.7" ry="3.4" fill="#CBD5E1" />
                    <ellipse cx="12" cy="10.2" rx="1.7" ry="2" fill="#F5C451" />
                    <circle cx="12" cy="7.2" r="1.4" fill="#FEF08A" />
                    <path
                      d="M9.8 9.8L5.5 7.2M14.2 9.8L18.5 7.2M9.5 12.2L4.5 12.5M14.5 12.2L19.5 12.5M9.8 14.8L5.8 18M14.2 14.8L18.2 18"
                      stroke={loading ? '#F5C451' : '#CBD5E1'}
                      strokeWidth="1.35"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-end gap-2.5 rounded-2xl border border-white/15 bg-[#0E1626] px-3.5 py-2.5 shadow-2xl focus-within:border-[#F5C451]/80 transition-colors">
                  <button
                    type="button"
                    onClick={onOpenVoice}
                    title="Unfiltered Voice Mode"
                    aria-label="Open Voice Mode"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#F5C451] hover:bg-[#F5C451]/15 transition-colors cursor-pointer"
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                      }
                    }}
                    placeholder="Apne mann ki baat likhein… (Hindi, Hinglish, or English)"
                    className="flex-1 resize-none bg-transparent py-1.5 text-sm sm:text-[15px] text-white placeholder:text-slate-500 outline-none max-h-40"
                  />
                  <button
                    type="button"
                    onClick={() => void sendMessage()}
                    disabled={!input.trim() || loading}
                    aria-label="Send message"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5C451] text-[#070C17] hover:bg-[#FDE047] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
                  <p className="mt-2 text-center text-[10.5px] text-slate-500">
                    AUREVIA is an AI wellness companion, not a therapist • India urgent help: 112 / Tele-MANAS 14416
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Full-Page 4-Step Clarity Flow */
          <div data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-8 py-10 flex items-center justify-center">
            <div className="w-full max-w-2xl">
              <p className="text-xs text-slate-400 mb-4">
                A gentle, optional reflection exercise. Skip any step you do not want to answer.
              </p>
              <div className="flex items-center gap-2 mb-8">
                {CLARITY_STEPS.map((s, i) => (
                  <div
                    key={s.step}
                    className={`h-1.5 flex-1 rounded-full transition-all ${
                      i <= clarityStep ? 'bg-[#F5C451]' : 'bg-white/12'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-bold tracking-[0.16em] uppercase text-[#F5C451]">
                {CLARITY_STEPS[clarityStep].kicker}
              </span>
              <h2 className="mt-2.5 font-display text-2xl sm:text-3xl font-extrabold text-white">
                {CLARITY_STEPS[clarityStep].question}
              </h2>
              <textarea
                rows={6}
                value={clarityVals[clarityStep]}
                onChange={(e) => {
                  const next = [...clarityVals];
                  next[clarityStep] = e.target.value;
                  setClarityVals(next);
                }}
                placeholder={CLARITY_STEPS[clarityStep].placeholder}
                className="mt-5 w-full resize-none rounded-2xl border border-white/15 bg-[#0E1626] p-4 text-sm sm:text-base text-white placeholder:text-slate-500 outline-none focus:border-[#F5C451]"
              />
              <div className="mt-6 flex items-center justify-between gap-3">
                {clarityStep > 0 ? (
                  <button
                    type="button"
                    onClick={() => setClarityStep((s) => Math.max(0, s - 1))}
                    className="rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold text-white hover:border-[#F5C451] cursor-pointer"
                  >
                    ← Back
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2.5">
                  {clarityStep < 3 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setClarityStep((s) => Math.min(3, s + 1))}
                        className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                      >
                        Skip
                      </button>
                      <button
                        type="button"
                        onClick={() => setClarityStep((s) => Math.min(3, s + 1))}
                        className="rounded-full bg-[#F5C451] px-6 py-2.5 text-xs font-bold text-[#070C17] hover:bg-[#FDE047] cursor-pointer"
                      >
                        Next →
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleClaritySubmit}
                      className="inline-flex items-center gap-2 rounded-full bg-[#F5C451] px-6 py-2.5 text-xs font-bold text-[#070C17] shadow-lg hover:bg-[#FDE047] cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Reflect with AUREVIA
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
