import { useEffect, useState } from 'react';
import {
  X,
  Server,
  Globe,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import {
  testBackendConnection,
  type AiSettings,
  type BackendMode,
  type TestConnectionResult,
} from '../utils/aiClient';

interface ApiSettingsModalProps {
  open: boolean;
  settings: AiSettings;
  onSave: (next: AiSettings) => void;
  onClose: () => void;
}

/**
 * Scrollable modal with pinned bottom footer + data-lenis-prevent so Lenis never blocks wheel scrolling.
 */
export function ApiSettingsModal({ open, settings, onSave, onClose }: ApiSettingsModalProps) {
  const [draft, setDraft] = useState<AiSettings>(settings);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setTestResult(null);
    }
  }, [open, settings]);

  if (!open) return null;

  const modes: {
    id: BackendMode;
    label: string;
    tag: string;
    bestFor: string;
    whatItDoes: string;
    hinglishTip: string;
    icon: typeof Server;
  }[] = [
    {
      id: 'local',
      label: 'Local AI Mode',
      tag: 'BEST ON COMPUTER',
      bestFor: 'When using AUREVIA on your own laptop or PC',
      whatItDoes:
        'Connects directly on your computer for instant chat replies, 4-Step Clarity reflections, and natural Indian Hindi voice playback.',
      hinglishTip:
        'Jab aap apne laptop/PC par AUREVIA use kar rahe ho, tab yeh best hai — sabse fast reply aur clear Hindi voice milti hai.',
      icon: Server,
    },
    {
      id: 'hosted',
      label: 'Cloud AI Mode',
      tag: 'BEST ON PHONE / ONLINE',
      bestFor: 'When opening AUREVIA on a phone or live web link',
      whatItDoes:
        'Connects securely through the 24/7 cloud server so chat, reflections, and voice keep working even when your computer is turned off.',
      hinglishTip:
        'Mobile par ya kisi live link par use karna ho jab laptop band ho — tab Cloud mode choose karo (pehla message thoda slow ho sakta hai).',
      icon: Globe,
    },
  ];

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testBackendConnection(draft);
    setTestResult(res);
    setTesting(false);
  };

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
    >
      <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={onClose} />

      {/* Flex column constrained to 88vh: fixed header + scrollable body + ALWAYS-VISIBLE footer! */}
      <div
        data-lenis-prevent
        className="relative z-10 flex w-full max-w-2xl max-h-[88vh] flex-col overflow-hidden rounded-3xl border border-[#F5C451]/30 bg-[#0E1626] shadow-2xl"
      >
        {/* Fixed Header */}
        <div className="relative shrink-0 border-b border-white/10 px-5 sm:px-7 pt-5 pb-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close API settings"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#131D31] text-slate-300 hover:border-[#F5C451] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.2em] text-[#F5C451] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
            CHOOSE HOW AUREVIA CONNECTS
          </span>
          <h3 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-white pr-8">
            Which AI mode should I use?
          </h3>
          <p className="mt-1 text-xs text-slate-300 leading-relaxed pr-6">
            AUREVIA uses two secure modes for <strong className="text-white">AI Chat</strong> and{' '}
            <strong className="text-white">Natural Hindi Voice</strong>. Your moods, habits, and saved chats always stay privately on your device.
          </p>
        </div>

        {/* Independently Scrollable Body (Lenis-isolated!) */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-7 py-4 space-y-4"
        >
          {/* Two clear user-facing mode cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {modes.map((m) => {
              const Icon = m.icon;
              const active = draft.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setDraft((d) => ({ ...d, mode: m.id }));
                    setTestResult(null);
                  }}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#F5C451] bg-[#F5C451]/12 text-white shadow-[0_0_24px_-10px_rgba(245,196,81,0.5)]'
                      : 'border-white/12 bg-[#131D31] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2 mb-2">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        active ? 'bg-[#F5C451] text-[#070C17]' : 'bg-white/8 text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold tracking-[0.08em] ${
                        active ? 'bg-[#F5C451]/25 text-[#F5C451]' : 'bg-white/8 text-slate-400'
                      }`}
                    >
                      {m.tag}
                    </span>
                  </div>

                  <span className="text-sm font-extrabold text-white">{m.label}</span>
                  <span className="text-[11px] font-semibold text-sky-300 mt-0.5">{m.bestFor}</span>

                  <p className="mt-2 text-[11px] leading-relaxed text-slate-200">{m.whatItDoes}</p>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-amber-100/85">
                    <strong className="text-[#F5C451]">Hinglish:</strong> {m.hinglishTip}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Simple User Comparison Table */}
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B1221] text-[11px]">
            <div className="grid grid-cols-3 border-b border-white/10 bg-white/4 px-3.5 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span>What you need</span>
              <span>Local AI</span>
              <span>Cloud AI</span>
            </div>
            {[
              ['Speed & Voice', 'Fastest (instant)', 'Smooth (first reply wakes)'],
              ['Works on Phone', 'Only on same Wi-Fi/PC', 'Yes, anywhere 24/7'],
              ['Breathe / Audio / Mood', '100% Offline (always)', '100% Offline (always)'],
            ].map(([label, loc, cld]) => (
              <div key={label} className="grid grid-cols-3 border-b last:border-b-0 border-white/6 px-3.5 py-2 text-slate-300">
                <span className="font-semibold text-white">{label}</span>
                <span className="text-emerald-300">{loc}</span>
                <span className="text-sky-300">{cld}</span>
              </div>
            ))}
          </div>

          {/* Privacy reassurance */}
          <div className="flex items-start gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/8 px-3.5 py-2.5 text-[11px] text-emerald-100/90">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
            <span>
              Your API key is never stored in your browser. Offline tools (Breathe Garden, Frequency Lake, Mood Tracker, Daily Habits) work without any API at all.
            </span>
          </div>

          {/* Optional collapsed developer setup */}
          <details className="rounded-xl border border-white/10 bg-[#070C17]/70 px-3.5 py-2 text-[11px] text-slate-400">
            <summary className="flex items-center justify-between cursor-pointer font-medium text-slate-300 select-none">
              <span>Advanced / Developer Setup</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </summary>
            <div className="mt-2.5 space-y-2 pt-2 border-t border-white/8">
              <p>
                <strong>Local mode:</strong> Set <code className="text-[#F5C451]">GEMINI_API_KEY</code> in{' '}
                <code className="text-white">backend/.env</code> and run <code className="text-white">node backend/server.js</code>.
              </p>
              <p>
                <strong>Cloud mode:</strong> Uses <code className="text-sky-300">https://darshils-ai.onrender.com</code>.
              </p>
              {draft.mode === 'local' && (
                <input
                  type="url"
                  value={draft.customBackendUrl}
                  onChange={(e) => setDraft((d) => ({ ...d, customBackendUrl: e.target.value }))}
                  placeholder="Optional custom URL (default: /api proxy)"
                  className="w-full rounded-lg border border-white/15 bg-[#0E1626] px-3 py-1.5 text-[11px] text-white placeholder:text-slate-500 outline-none focus:border-[#F5C451]"
                />
              )}
            </div>
          </details>

          {/* Live test output */}
          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                testResult.ok
                  ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                  : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div>{testResult.message}</div>
                {testResult.code && !testResult.ok && (
                  <div className="text-[10px] opacity-80 font-mono">code: {testResult.code}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Always-Visible Footer with Check Connection Button */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 bg-[#0B1221] px-5 sm:px-7 py-3.5">
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#131D31] px-4 py-2 text-xs font-semibold text-white hover:border-[#F5C451] disabled:opacity-50 cursor-pointer"
          >
            {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Check Connection
          </button>

          <button
            type="button"
            onClick={() => {
              onSave({
                ...draft,
                customBackendUrl: draft.customBackendUrl.trim().replace(/\/+$/, ''),
              });
              onClose();
            }}
            className="rounded-full bg-[#F5C451] px-6 py-2.5 text-xs font-bold text-[#070C17] hover:bg-[#FDE047] cursor-pointer"
          >
            Save & Use Mode
          </button>
        </div>
      </div>
    </div>
  );
}
