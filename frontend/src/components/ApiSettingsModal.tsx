import { useEffect, useState } from 'react';
import { X, Server, Globe, ShieldCheck, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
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
 * Secure Backend Connection & Gemini API Test Modal.
 * Intentionally holds NO API key input in the browser — GEMINI_API_KEY lives strictly inside backend/.env.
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

  const modes: { id: BackendMode; label: string; desc: string; icon: typeof Server }[] = [
    { id: 'local', label: 'Local Backend', desc: '/api → localhost:3001', icon: Server },
    { id: 'hosted', label: 'Hosted Server', desc: 'Render cloud API', icon: Globe },
  ];

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testBackendConnection(draft);
    setTestResult(res);
    setTesting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-[#F5C451]/25 bg-[#0E1626] p-6 sm:p-7 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close API settings"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#131D31] text-slate-300 hover:border-[#F5C451] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pr-8">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.2em] text-[#F5C451] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
            SECURE BACKEND PROXY
          </span>
          <h3 className="mt-1.5 font-display text-2xl font-extrabold text-white">
            Gemini Flash Status
          </h3>
          <p className="mt-1 text-xs text-slate-400 leading-relaxed">
            All requests go securely through the AUREVIA backend. Your Gemini API key is never exposed in frontend code or browser requests.
          </p>
        </div>

        {/* Mode Selector */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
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
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#F5C451] bg-[#F5C451]/12 text-white'
                    : 'border-white/10 bg-[#131D31] text-slate-300 hover:border-white/25'
                }`}
              >
                <Icon className={`h-4 w-4 mb-1.5 ${active ? 'text-[#F5C451]' : 'text-slate-400'}`} />
                <span className="text-xs font-bold">{m.label}</span>
                <span className="text-[10px] text-slate-400 mt-0.5">{m.desc}</span>
              </button>
            );
          })}
        </div>

        {draft.mode === 'local' && (
          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                Custom Backend URL <span className="text-slate-500 font-normal">(blank uses /api Vite proxy)</span>
              </label>
              <input
                type="url"
                value={draft.customBackendUrl}
                onChange={(e) => setDraft((d) => ({ ...d, customBackendUrl: e.target.value }))}
                placeholder="http://localhost:3001 (optional)"
                className="w-full rounded-xl border border-white/15 bg-[#070C17] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-[#F5C451]"
              />
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-400/25 bg-emerald-500/8 p-3 text-[11px] leading-relaxed text-emerald-100/90">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              <div>
                Key stored securely in <code className="text-[#F5C451]">backend/.env</code> as{' '}
                <code className="text-white">GEMINI_API_KEY</code> (gitignored). Start backend with{' '}
                <code className="text-white">node backend/server.js</code>.
              </div>
            </div>
          </div>
        )}

        {draft.mode === 'hosted' && (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#131D31] p-4 text-xs leading-relaxed text-slate-300">
            Routes to <code className="text-sky-300">https://darshils-ai.onrender.com</code>. Set{' '}
            <code className="text-[#F5C451]">GEMINI_API_KEY</code> inside your Render service environment variables.
          </div>
        )}

        {/* Live test output */}
        {testResult && (
          <div
            className={`mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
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

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#131D31] px-4 py-2 text-xs font-semibold text-white hover:border-[#F5C451] disabled:opacity-50 cursor-pointer"
          >
            {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Test Gemini Connection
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
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
