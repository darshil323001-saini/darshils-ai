import { useEffect, useRef, useState } from 'react';
import {
  Send,
  Plus,
  Trash2,
  Mic,
  Volume2,
  Copy,
  RotateCcw,
  Square,
  HeartHandshake,
  Sparkles,
  ShieldAlert,
  Brain,
  CheckCircle2,
  KeyRound,
  Maximize2,
  Loader2,
} from 'lucide-react';
import {
  CLARITY_STEPS,
  CRISIS_RESPONSE_TEXT,
  SUGGESTED_PROMPTS,
  isCrisisMessage,
} from '../data/aureviaContent';
import { askAureviaAI, type AiSettings } from '../utils/aiClient';
import { speakNaturalIndian, stopNaturalSpeech } from '../utils/hindiVoice';
import type { ChatLanguage, ChatMessage, Conversation } from '../types';

interface WorkflowDemoProps {
  panelMode: 'chat' | 'clarity';
  aiSettings: AiSettings;
  onChangePanelMode: (mode: 'chat' | 'clarity') => void;
  onOpenFullChat: (mode?: 'chat' | 'clarity', initialPrompt?: string) => void;
  onDispatchStream: (activeSources?: [boolean, boolean, boolean], lineCount?: number) => void;
  onSetStreaming: (active: boolean) => void;
  onCompletePulse: () => void;
  onOpenVoice: () => void;
  onOpenApiSettings: () => void;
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
    <div className="space-y-1">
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

export function WorkflowDemo({
  panelMode,
  aiSettings,
  onChangePanelMode,
  onOpenFullChat,
  onDispatchStream,
  onSetStreaming,
  onCompletePulse,
  onOpenVoice,
  onOpenApiSettings,
  onToast,
  conversations,
  activeConvId,
  saveChats,
  onToggleSaveChats,
  onNewConv,
  onSelectConv,
  onDeleteConv,
  onUpdateConversations,
}: WorkflowDemoProps) {
  const [language, setLanguage] = useState<ChatLanguage>('english');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusLabel, setStatusLabel] = useState('Here to listen and reflect with you');
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [voiceLoadingIdx, setVoiceLoadingIdx] = useState<number | null>(null);
  const [clarityStep, setClarityStep] = useState(0);
  const [clarityVals, setClarityVals] = useState(['', '', '', '']);
  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConvId) || conversations[0];

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeConv?.messages.length, loading]);

  // Keep WebGL insects continuously streaming from the spider core into chat while searching!
  useEffect(() => {
    onSetStreaming(loading);
    return () => {
      onSetStreaming(false);
    };
  }, [loading, onSetStreaming]);

  const sendMessage = async (customText?: string, isRetry = false) => {
    const msg = (customText ?? input).trim();
    if (!msg || loading || !activeConv) return;

    // Immediately expand into the dedicated Full-Page Chat the moment chatting starts!
    if (!isRetry) {
      setInput('');
      onOpenFullChat('chat', msg);
      return;
    }

    onChangePanelMode('chat');
    onDispatchStream([true, true, true], 4);

    let nextConvs = conversations.map((c) => ({ ...c, messages: [...c.messages] }));
    const target = nextConvs.find((c) => c.id === activeConv.id)!;
    if (target.messages.length === 0 && target.title === 'New Reflection') {
      target.title = msg.slice(0, 32) + (msg.length > 32 ? '…' : '');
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
              messages: [...c.messages, { role: 'assistant' as const, text: CRISIS_RESPONSE_TEXT, isCrisis: true }],
            }
          : c,
      );
      onUpdateConversations(withCrisis);
      return;
    }

    setLoading(true);
    setStatusLabel('AUREVIA is reflecting…');
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 55000);

    let replyMsg: ChatMessage;
    try {
      const data = await askAureviaAI({
        message: msg,
        sessionId: activeConv.id,
        language,
        history: activeConv.messages,
        settings: aiSettings,
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      replyMsg = { role: 'assistant', text: data.reply, isCrisis: Boolean(data.isCrisis) };
      onCompletePulse();
    } catch (err) {
      window.clearTimeout(timeoutId);
      const aborted = err instanceof Error && err.name === 'AbortError';
      const detail = err instanceof Error ? err.message : '';
      replyMsg = {
        role: 'assistant',
        text: aborted
          ? 'Response stopped or timed out. Tap Retry when ready.'
          : detail || 'Could not reach AI right now. Tap the API Key icon above to connect your free Gemini Flash key.',
        isError: true,
      };
    }

    nextConvs = nextConvs.map((c) =>
      c.id === activeConv.id ? { ...c, messages: [...c.messages, replyMsg] } : c,
    );
    onUpdateConversations(nextConvs);
    setLoading(false);
    abortRef.current = null;
    setStatusLabel('Here to listen and reflect with you');
  };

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
      onLoading: () => setVoiceLoadingIdx(idx),
      onStart: (source) => {
        setVoiceLoadingIdx(null);
        setSpeakingIdx(idx);
        if (source === 'browser') onToast('Using browser Indian voice fallback');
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

  const handleRetry = () => {
    const lastUser = [...(activeConv?.messages || [])].reverse().find((m) => m.role === 'user');
    if (lastUser && !loading) sendMessage(lastUser.text, true);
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
    sendMessage(prompt);
  };

  const sourceNodes = [
    { icon: HeartHandshake, title: 'Mood Context', sub: 'Emotional Check-In' },
    { icon: Brain, title: 'CBT & ACT', sub: 'Gentle Reframing' },
    { icon: ShieldAlert, title: 'Safety Guard', sub: '112 / 14416 Filter' },
  ];

  return (
    <section
      id="workflow"
      className="relative flex min-h-screen w-full flex-col justify-center px-3.5 sm:px-8 py-14 sm:py-28"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 text-[10.5px] sm:text-[11px] font-bold tracking-[0.2em] sm:tracking-[0.22em] text-[#F5C451] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
            FEATURES 01 & 02 • LIVE AI SANCTUARY
          </span>
          <h2 className="mt-3 sm:mt-4 font-display text-[28px] sm:text-4xl md:text-5xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
            How is your mind feeling{' '}
            <span className="text-[#F5C451]">right now?</span>
          </h2>
          <p className="mt-3 sm:mt-4 text-xs sm:text-base text-slate-300">
            Write freely in English, Hinglish, or Hindi — or tap a starter card below to watch golden courier insects stream into AUREVIA.
          </p>
        </div>

        {/* Mobile swipe cue */}
        <div className="mt-6 flex items-center justify-between px-0.5 md:hidden">
          <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Quick Starters
          </span>
          <span className="text-[10px] font-semibold text-[#F5C451]/85">Swipe prompts →</span>
        </div>

        {/* 3 Starter Suggestion Cards — horizontal snap-swipe deck on phones, 3-col grid on desktop */}
        <div className="no-scrollbar relative z-10 mt-2 md:mt-9 -mx-3.5 px-3.5 md:mx-0 md:px-0 flex md:grid md:grid-cols-3 gap-3 md:gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory scroll-smooth pb-1">
          {SUGGESTED_PROMPTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenFullChat('chat', item.text)}
              className="group flex w-[78vw] max-w-[290px] md:w-auto md:max-w-none shrink-0 snap-start flex-col items-start rounded-2xl border border-white/12 bg-[#0E1626]/92 p-4 sm:p-5 text-left transition-all hover:border-[#F5C451]/65 hover:bg-[#131D31] hover:-translate-y-0.5 cursor-pointer"
            >
              <span className="rounded-full bg-[#F5C451]/15 border border-[#F5C451]/35 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#F5C451]">
                {item.tag}
              </span>
              <h3 className="mt-2.5 font-display text-[15px] sm:text-base font-bold text-white group-hover:text-[#F5C451] transition-colors">
                “{item.text}”
              </h3>
              <p className="mt-1.5 text-[11.5px] sm:text-xs leading-relaxed text-slate-400">{item.summary}</p>
            </button>
          ))}
        </div>

        {/* 3-Column Dark Interactive Stage */}
        <div className="relative mt-6 sm:mt-9 grid grid-cols-1 lg:grid-cols-[190px_220px_1fr] items-center gap-4 sm:gap-6 rounded-3xl border border-white/10 bg-[#0E1626]/65 p-3 sm:p-6 backdrop-blur-sm">
          <svg
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute inset-0 h-full w-full opacity-30"
            viewBox="0 0 1000 420"
            preserveAspectRatio="none"
          >
            <path d="M180 110 C 260 110, 260 210, 325 210" stroke="#F5C451" strokeWidth="1.2" strokeDasharray="4 5" fill="none" />
            <path d="M180 210 L 325 210" stroke="#F5C451" strokeWidth="1.2" strokeDasharray="4 5" fill="none" />
            <path d="M180 310 C 260 310, 260 210, 325 210" stroke="#F5C451" strokeWidth="1.2" strokeDasharray="4 5" fill="none" />
            <path d="M405 210 L 455 210" stroke="#F5C451" strokeWidth="1.4" strokeDasharray="4 5" fill="none" />
          </svg>

          {/* Left: 3 Source Context Nodes */}
          <div className="relative z-10 flex flex-row lg:flex-col justify-center gap-3">
            {sourceNodes.map((node, idx) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.title}
                  data-source-anchor={idx}
                  className={`relative flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 rounded-2xl border bg-[#131D31] px-3 py-2.5 sm:p-3 shadow-md transition-all min-w-[76px] sm:min-w-0 ${
                    loading ? 'border-[#F5C451]/70 shadow-[#F5C451]/15' : 'border-white/10'
                  }`}
                >
                  {loading && (
                    <span className="pointer-events-none absolute -inset-0.5 rounded-2xl border border-[#F5C451]/55 animate-pulse-ring" />
                  )}
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      loading ? 'bg-[#F5C451] text-[#070C17]' : 'bg-white/8 text-[#F5C451]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-[9.5px] font-bold text-slate-200 sm:hidden leading-none">
                    {node.title.split(' ')[0]}
                  </span>
                  <div className="hidden sm:block min-w-0">
                    <div className="truncate text-[11px] font-bold text-white">{node.title}</div>
                    <div className="truncate text-[10px] text-slate-400">{node.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center: WebGL Swarm Hub Anchor */}
          <div className="relative flex flex-col items-center justify-center">
            <div
              data-swarm-anchor="workflow"
              className="h-[145px] w-[145px] sm:h-[215px] sm:w-[215px]"
              aria-hidden="true"
            />
          </div>

          {/* Right: Real Dark Chat Sanctuary & 4-Step Clarity Cave */}
          <div
            data-output-anchor
            className="relative z-10 flex flex-col rounded-2xl border border-white/12 bg-[#0B1221] shadow-2xl overflow-hidden min-h-[450px] max-h-[540px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#131D31] px-4 py-3">
              <div className="flex items-center gap-1 rounded-full bg-[#070C17] p-0.5 border border-white/10">
                <button
                  type="button"
                  onClick={() => onChangePanelMode('chat')}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                    panelMode === 'chat' ? 'bg-[#F5C451] text-[#070C17]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Chat Sanctuary
                </button>
                <button
                  type="button"
                  onClick={() => onChangePanelMode('clarity')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                    panelMode === 'clarity' ? 'bg-[#F5C451] text-[#070C17]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  Clarity Flow (4 Steps)
                </button>
              </div>

              {panelMode === 'chat' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenFullChat(panelMode)}
                    title="Open Full-Page Chat"
                    aria-label="Open Full-Page Chat"
                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#F5C451] px-2.5 text-[11px] font-bold text-[#070C17] hover:bg-[#FDE047] cursor-pointer"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span className="hidden sm:inline">Full Page</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenApiSettings}
                    title="API Settings (Gemini Flash Free Key)"
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#F5C451]/35 bg-[#F5C451]/10 px-2 text-[11px] font-semibold text-[#F5C451] hover:bg-[#F5C451]/20 cursor-pointer"
                  >
                    <KeyRound className="h-3 w-3" />
                    <span className="hidden sm:inline">API</span>
                  </button>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as ChatLanguage)}
                    aria-label="Language"
                    className="rounded-lg border border-white/15 bg-[#070C17] px-2 py-1 text-[11px] font-medium text-slate-200 outline-none"
                  >
                    <option value="english">English</option>
                    <option value="hinglish">Hinglish</option>
                    <option value="hindi">हिंदी</option>
                  </select>
                  <button
                    type="button"
                    onClick={onNewConv}
                    title="New Reflection"
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/15 bg-[#070C17] px-2 text-[11px] font-semibold text-white hover:border-[#F5C451] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span className="hidden sm:inline">New</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteConv}
                    title="Delete chat"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {panelMode === 'chat' ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-white/8 px-4 py-1.5 bg-[#0E1626] text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {conversations.slice(0, 4).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectConv(c.id)}
                        className={`shrink-0 rounded-full px-2.5 py-0.5 transition-colors cursor-pointer ${
                          c.id === activeConv?.id
                            ? 'bg-[#F5C451]/18 text-[#F5C451] font-semibold'
                            : 'hover:bg-white/8 text-slate-400'
                        }`}
                      >
                        {c.title}
                      </button>
                    ))}
                  </div>
                  <label className="flex shrink-0 items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveChats}
                      onChange={(e) => onToggleSaveChats(e.target.checked)}
                      className="accent-[#F5C451]"
                    />
                    <span>Save locally</span>
                  </label>
                </div>

                <div data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-3.5 bg-[#0B1221]" data-output-line="0">
                  {(!activeConv || activeConv.messages.length === 0) ? (
                    <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                      <p className="font-display text-base font-bold text-white">{statusLabel}</p>
                      <p className="mt-1.5 max-w-xs text-xs text-slate-400 leading-relaxed">
                        Start typing below or tap any starter card above. Conversations stay on your device when “Save locally” is checked.
                      </p>
                    </div>
                  ) : (
                    activeConv.messages.map((m, idx) => (
                      <div
                        key={idx}
                        data-output-line={idx % 4}
                        className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        {m.role === 'user' ? (
                          <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-[#F5C451] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#070C17] leading-relaxed shadow-sm">
                            {m.text}
                          </div>
                        ) : (
                          <div
                            className={`max-w-[92%] rounded-2xl rounded-tl-sm border px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                              m.isCrisis
                                ? 'border-rose-500/50 bg-rose-950/45 text-rose-100'
                                : m.isError
                                  ? 'border-amber-400/40 bg-amber-950/35 text-amber-100'
                                  : 'border-white/10 bg-[#131D31] text-slate-100'
                            }`}
                          >
                            <RichText text={m.text} />
                            <div className="mt-2.5 flex items-center gap-3 border-t border-white/10 pt-2 text-[11px] text-slate-400">
                              {!m.isError && (
                                <button
                                  type="button"
                                  onClick={() => handleSpeak(m.text, idx)}
                                  className={`inline-flex items-center gap-1 cursor-pointer ${
                                    speakingIdx === idx || voiceLoadingIdx === idx
                                      ? 'text-[#F5C451]'
                                      : 'hover:text-[#F5C451]'
                                  }`}
                                >
                                  {voiceLoadingIdx === idx ? (
                                    <>
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                      Voice…
                                    </>
                                  ) : speakingIdx === idx ? (
                                    <>
                                      <Square className="h-2.5 w-2.5 fill-current" />
                                      Stop
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="h-3 w-3" />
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
                                className="inline-flex items-center gap-1 hover:text-[#F5C451] cursor-pointer"
                              >
                                <Copy className="h-3 w-3" />
                                Copy
                              </button>
                              <button
                                type="button"
                                onClick={handleRetry}
                                className="inline-flex items-center gap-1 hover:text-[#F5C451] cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Retry
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}

                  {loading && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#F5C451]/35 bg-[#131D31] px-3.5 py-2.5 text-xs text-[#F5C451] w-fit">
                      <span className="font-medium">AUREVIA is reflecting</span>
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
                  )}
                  <div ref={scrollEndRef} />
                </div>

                <div className="border-t border-white/10 bg-[#0E1626] p-3">
                  <div className="flex items-end gap-2 rounded-xl border border-white/15 bg-[#070C17] px-2.5 py-2 focus-within:border-[#F5C451] transition-colors">
                    <button
                      type="button"
                      onClick={onOpenVoice}
                      title="Unfiltered Voice Mode"
                      aria-label="Open Voice Mode"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#F5C451] hover:bg-[#F5C451]/15 cursor-pointer"
                    >
                      <Mic className="h-4 w-4" />
                    </button>
                    <textarea
                      rows={1}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          sendMessage();
                        }
                      }}
                      placeholder="Start typing to open Full-Page Chat…"
                      className="flex-1 resize-none bg-transparent py-1 text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none max-h-28"
                    />
                    <button
                      type="button"
                      onClick={() => sendMessage()}
                      disabled={!input.trim() || loading}
                      aria-label="Send message"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5C451] text-[#070C17] hover:bg-[#FDE047] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-center text-[10px] text-slate-500">
                    AUREVIA is an AI reflection companion, not a therapist. Urgent help (India): 112 / Tele-MANAS 14416.
                  </p>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col justify-between p-6 bg-[#0B1221]">
                <div>
                  <p className="text-xs text-slate-400 mb-4">
                    A gentle, optional reflection exercise. Skip any step you don't want to answer.
                  </p>
                  <div className="flex items-center gap-2 mb-6">
                    {CLARITY_STEPS.map((s, i) => (
                      <div
                        key={s.step}
                        className={`h-1.5 flex-1 rounded-full transition-all ${
                          i <= clarityStep ? 'bg-[#F5C451]' : 'bg-white/12'
                        }`}
                      />
                    ))}
                  </div>

                  <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#F5C451]">
                    {CLARITY_STEPS[clarityStep].kicker}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-bold text-white">
                    {CLARITY_STEPS[clarityStep].question}
                  </h3>
                  <textarea
                    rows={5}
                    value={clarityVals[clarityStep]}
                    onChange={(e) => {
                      const next = [...clarityVals];
                      next[clarityStep] = e.target.value;
                      setClarityVals(next);
                    }}
                    placeholder={CLARITY_STEPS[clarityStep].placeholder}
                    className="mt-4 w-full resize-none rounded-xl border border-white/15 bg-[#131D31] p-3.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#F5C451]"
                  />
                </div>

                <div className="mt-6 flex items-center justify-between gap-2">
                  {clarityStep > 0 ? (
                    <button
                      type="button"
                      onClick={() => setClarityStep((s) => Math.max(0, s - 1))}
                      className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-white hover:border-[#F5C451] cursor-pointer"
                    >
                      ← Back
                    </button>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-2">
                    {clarityStep < 3 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setClarityStep((s) => Math.min(3, s + 1))}
                          className="px-3 py-2 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                        >
                          Skip
                        </button>
                        <button
                          type="button"
                          onClick={() => setClarityStep((s) => Math.min(3, s + 1))}
                          className="rounded-full bg-[#F5C451] px-5 py-2 text-xs font-bold text-[#070C17] shadow-sm hover:bg-[#FDE047] cursor-pointer"
                        >
                          Next →
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={handleClaritySubmit}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F5C451] px-5 py-2.5 text-xs font-bold text-[#070C17] shadow-md hover:bg-[#FDE047] cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Reflect with AUREVIA
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
