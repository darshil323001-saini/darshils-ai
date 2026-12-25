import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Clock,
  Lock,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Trash2,
  Users,
  X,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { getActiveBackendUrl, type AiSettings } from '../utils/aiClient';
import {
  fetchAdminAnalytics,
  formatDuration,
  resetAdminAnalytics,
  type AnalyticsSummary,
} from '../utils/usageTracker';

interface AnalyticsModalProps {
  open: boolean;
  aiSettings: AiSettings;
  onSwitchToLocal?: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const SESSION_SECRET_KEY = 'aurevia-owner-stats-secret';

function DeviceIcon({ type }: { type: string }) {
  if (type === 'Mobile') return <Smartphone className="h-4 w-4 text-sky-300" />;
  if (type === 'Tablet') return <Tablet className="h-4 w-4 text-purple-300" />;
  return <Monitor className="h-4 w-4 text-[#F5C451]" />;
}

function formatTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString([], {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function AnalyticsModal({ open, aiSettings, onSwitchToLocal, onClose, onToast }: AnalyticsModalProps) {
  const activeUrl = getActiveBackendUrl(aiSettings);
  const isLocalHost =
    typeof window !== 'undefined' &&
    /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname);
  const isUsingHosted = aiSettings.mode === 'hosted';
  const [secretInput, setSecretInput] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_SECRET_KEY) || '';
    } catch {
      return '';
    }
  });
  const [unlockedSecret, setUnlockedSecret] = useState('');
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loadData = useCallback(
    async (secret: string, quiet = false) => {
      if (!secret.trim()) {
        setError('Enter your ADMIN_SECRET password to view owner analytics.');
        return;
      }
      if (!quiet) setLoading(true);
      setError('');
      try {
        const summary = await fetchAdminAnalytics(aiSettings, secret.trim());
        setData(summary);
        setUnlockedSecret(secret.trim());
        try {
          sessionStorage.setItem(SESSION_SECRET_KEY, secret.trim());
        } catch {
          // ignore
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load analytics';
        setError(msg);
        if (/invalid admin password/i.test(msg)) {
          setUnlockedSecret('');
          setData(null);
        }
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [aiSettings],
  );

  // Auto-load if session already unlocked during this browser tab
  useEffect(() => {
    if (!open) return;
    if (unlockedSecret) {
      void loadData(unlockedSecret, true);
    } else if (secretInput.trim()) {
      void loadData(secretInput, false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Optional live 15s auto-refresh while unlocked and open
  useEffect(() => {
    if (!open || !unlockedSecret || !autoRefresh) return;
    const id = window.setInterval(() => {
      void loadData(unlockedSecret, true);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [open, unlockedSecret, autoRefresh, loadData]);

  const handleLock = () => {
    setUnlockedSecret('');
    setData(null);
    setSecretInput('');
    setError('');
    try {
      sessionStorage.removeItem(SESSION_SECRET_KEY);
    } catch {
      // ignore
    }
  };

  const handleReset = async () => {
    if (!unlockedSecret) return;
    if (!window.confirm('Clear all stored device & session analytics counters?')) return;
    try {
      await resetAdminAnalytics(aiSettings, unlockedSecret);
      onToast('Analytics stats reset.');
      await loadData(unlockedSecret, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset stats');
    }
  };

  if (!open) return null;

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/72 backdrop-blur-md p-2.5 sm:p-6"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AUREVIA Owner Usage Analytics"
        className="flex max-h-[92svh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#F5C451]/30 bg-[#0B1221] shadow-2xl"
      >
        {/* Fixed Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0E1626] px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F5C451]/40 bg-[#F5C451]/15 text-[#F5C451]">
              <BarChart3 className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-extrabold text-white">
                Owner Stats — Devices & Usage
              </h2>
              <p className="text-[10.5px] sm:text-xs text-slate-400">
                Source:{' '}
                <strong className={isUsingHosted ? 'text-sky-300' : 'text-emerald-300'}>
                  {isUsingHosted ? `Hosted Render (${activeUrl})` : 'Local Backend (/api → localhost:3001)'}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {unlockedSecret && (
              <>
                <button
                  type="button"
                  onClick={() => setAutoRefresh((v) => !v)}
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    autoRefresh
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/12 bg-[#131D31] text-slate-300'
                  }`}
                >
                  <Activity className={`h-3 w-3 ${autoRefresh ? 'animate-pulse' : ''}`} />
                  {autoRefresh ? 'Live 15s' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => void loadData(unlockedSecret, false)}
                  aria-label="Refresh analytics"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-[#131D31] text-slate-200 hover:border-[#F5C451] cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleLock}
                  title="Lock stats"
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-white/12 bg-[#131D31] px-2.5 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  <Lock className="h-3 w-3" />
                  <span className="hidden sm:inline">Lock</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close analytics"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#131D31] text-white hover:border-[#F5C451] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5"
        >
          {!unlockedSecret || !data ? (
            <div className="mx-auto max-w-md py-6 space-y-4">
              <div className="flex flex-col items-center text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5C451]/35 bg-[#F5C451]/12 text-[#F5C451]">
                  <Lock className="h-5 w-5" />
                </span>
                <h3 className="mt-3 font-display text-lg font-extrabold text-white">
                  Unlock Owner Dashboard
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Apna <code className="text-[#F5C451]">ADMIN_SECRET</code> enter karo (jo <code className="text-sky-300">backend/.env</code> ya Render Environment Variables mein set hai). Yeh password browser mein permanently save nahi hota.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadData(secretInput, false);
                }}
                className="space-y-3"
              >
                <input
                  type="password"
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder="Enter ADMIN_SECRET…"
                  className="w-full rounded-2xl border border-white/15 bg-[#0E1626] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-[#F5C451] focus:outline-none"
                />

                {error && (
                  <div className="space-y-2.5 rounded-xl border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-200">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                      <span>
                        {/not found/i.test(error) && isUsingHosted
                          ? 'Hosted Render backend par naya analytics route abhi deploy nahi hua hai (GitHub push + Render redeploy + ADMIN_SECRET zaroori hai).'
                          : error}
                      </span>
                    </div>
                    {/not found/i.test(error) && isUsingHosted && isLocalHost && onSwitchToLocal && (
                      <button
                        type="button"
                        onClick={() => {
                          onSwitchToLocal();
                          setError('');
                        }}
                        className="w-full rounded-full bg-emerald-400 py-2 text-xs font-bold text-[#052018] hover:bg-emerald-300 cursor-pointer"
                      >
                        Switch to Local Backend & Retry
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full bg-[#F5C451] py-3 text-sm font-bold text-[#070C17] shadow-lg shadow-[#F5C451]/25 hover:bg-[#FDE047] disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Checking…' : 'View Live Device & Usage Stats'}
                </button>
              </form>

              <div className="rounded-2xl border border-sky-400/20 bg-sky-500/8 p-3.5 text-[11px] text-slate-300 leading-relaxed space-y-1.5">
                <div className="font-bold text-sky-300">Tip — Permanent Totals</div>
                <p>
                  Free Render servers restart/sleep par local file reset kar dete hain. Long-term daily visitors & devices dekhne ke liye{' '}
                  <a
                    href="https://vercel.com/dashboard"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-[#F5C451] hover:underline"
                  >
                    Vercel Web Analytics <ExternalLink className="h-3 w-3" />
                  </a>{' '}
                  bhi active rakhein.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                <div className="rounded-2xl border border-white/10 bg-[#0E1626] p-3.5 sm:p-4">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    <Users className="h-3.5 w-3.5 text-[#F5C451]" />
                    Unique Users
                  </div>
                  <div className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                    {data.totals.uniqueUsers}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-slate-400">
                    Today: <strong className="text-slate-200">{data.totals.todayUniqueUsers}</strong>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0E1626] p-3.5 sm:p-4">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    <Smartphone className="h-3.5 w-3.5 text-sky-300" />
                    Total Opens
                  </div>
                  <div className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                    {data.totals.totalSessions}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-slate-400">
                    Today: <strong className="text-slate-200">{data.totals.todaySessions}</strong>
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/8 p-3.5 sm:p-4">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-emerald-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    Active Now
                  </div>
                  <div className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-emerald-200 tabular-nums">
                    {data.totals.activeNow}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-emerald-300/80">Last 90 seconds</div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0E1626] p-3.5 sm:p-4">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-purple-300" />
                    Avg Duration
                  </div>
                  <div className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                    {formatDuration(data.totals.avgDurationSec)}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-slate-400">
                    Total: <strong className="text-slate-200">{formatDuration(data.totals.totalDurationSec)}</strong>
                  </div>
                </div>
              </div>

              {/* Device & Browser Breakdown + Popular Modes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="rounded-2xl border border-white/10 bg-[#0E1626] p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#F5C451]">
                    Devices Used
                  </h3>
                  {data.devices.length === 0 ? (
                    <p className="text-xs text-slate-400">No device visits recorded yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {data.devices.map((d) => (
                        <div key={d.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-white">{d.label}</span>
                            <span className="tabular-nums text-slate-300">
                              {d.count} ({d.sharePct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#F5C451]"
                              style={{ width: `${Math.max(6, d.sharePct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0E1626] p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-sky-300">
                    Browsers & Modes
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {data.browsers.map((b) => (
                      <span
                        key={b.label}
                        className="rounded-full border border-white/12 bg-[#131D31] px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                      >
                        {b.label}: <span className="text-sky-300 tabular-nums">{b.count}</span>
                      </span>
                    ))}
                  </div>
                  {data.modes.length > 0 && (
                    <div className="pt-2 border-t border-white/8">
                      <div className="text-[10.5px] font-semibold text-slate-400 mb-1.5">Most Opened Modes</div>
                      <div className="flex flex-wrap gap-1.5">
                        {data.modes.map((m) => (
                          <span
                            key={m.label}
                            className="rounded-full border border-[#F5C451]/25 bg-[#F5C451]/10 px-2.5 py-1 text-[10.5px] font-semibold text-[#F5C451]"
                          >
                            {m.label} • <span className="tabular-nums">{m.count}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Sessions (Mobile cards + Desktop table) */}
              <div className="rounded-2xl border border-white/10 bg-[#0E1626] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white">
                    Recent Devices & Session Duration
                  </h3>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[10.5px] font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Reset Stats
                  </button>
                </div>

                {data.recentSessions.length === 0 ? (
                  <p className="text-xs text-slate-400">Open AUREVIA on your phone or laptop to see sessions appear here.</p>
                ) : (
                  <div className="space-y-2">
                    {data.recentSessions.map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#131D31]/80 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                          <span className="mt-0.5 sm:mt-0 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0E1626] border border-white/10">
                            <DeviceIcon type={s.deviceType} />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-white">{s.deviceLabel}</span>
                              <span className="text-slate-400">• {s.browser}</span>
                              {s.screen && <span className="text-[10.5px] text-slate-400 tabular-nums">({s.screen})</span>}
                              {s.active && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[9.5px] font-bold text-emerald-300">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  LIVE
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-400">
                              <span className="font-mono text-sky-300">{s.visitorTag}</span>
                              <span>• {formatTime(s.startedAt)}</span>
                              {s.modes.length > 0 && (
                                <span className="text-slate-300">• {s.modes.join(', ')}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 pl-10 sm:pl-0 shrink-0">
                          <span className="sm:hidden text-[10.5px] text-slate-400">Time spent</span>
                          <span className="rounded-lg border border-[#F5C451]/30 bg-[#F5C451]/10 px-2.5 py-1 font-mono text-xs font-bold text-[#F5C451] tabular-nums">
                            {formatDuration(s.durationSec)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#131D31]/60 p-3 text-[10.5px] leading-relaxed text-slate-400">
                <strong className="text-slate-200">Note:</strong> {data.persistence.note}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
