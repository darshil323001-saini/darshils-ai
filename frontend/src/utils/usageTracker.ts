import { getActiveBackendUrl, type AiSettings } from './aiClient';

export type UsageModeLabel =
  | 'Home'
  | 'Chat'
  | 'Clarity'
  | 'Voice'
  | 'Mood'
  | 'Frequency'
  | 'Breathe'
  | 'Habits'
  | 'Manhoos'
  | 'Safety';

export interface ShareItem {
  label: string;
  count: number;
  sharePct: number;
}

export interface SessionRecord {
  id: string;
  visitorTag: string;
  deviceLabel: string;
  deviceType: string;
  os: string;
  browser: string;
  screen: string;
  startedAt: number;
  lastSeenAt: number;
  durationSec: number;
  active: boolean;
  modes: string[];
}

export interface AnalyticsSummary {
  generatedAt: number;
  totals: {
    uniqueUsers: number;
    totalSessions: number;
    activeNow: number;
    totalDurationSec: number;
    avgDurationSec: number;
    todaySessions: number;
    todayUniqueUsers: number;
  };
  devices: ShareItem[];
  deviceTypes: ShareItem[];
  browsers: ShareItem[];
  modes: { label: string; count: number }[];
  recentSessions: SessionRecord[];
  persistence: {
    storage: string;
    storedSessions: number;
    cap: number;
    note: string;
  };
}

const VISITOR_KEY = 'aurevia-visitor-id';
const SESSION_KEY = 'aurevia-session-id';
const HEARTBEAT_MS = 30_000;

let activeSec = 0;
let lastMode: UsageModeLabel = 'Home';
let activeSettingsGetter: (() => AiSettings) | null = null;
let started = false;
let timerId: number | null = null;
let secTimerId: number | null = null;

function makeId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    }
  } catch {
    // ignore
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing && existing.length >= 6) return existing;
    const next = makeId('v');
    localStorage.setItem(VISITOR_KEY, next);
    return next;
  } catch {
    return makeId('v');
  }
}

function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing && existing.length >= 6) return existing;
    const next = makeId('s');
    sessionStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return makeId('s');
  }
}

function getScreenLabel(): string {
  if (typeof window === 'undefined') return '';
  return `${Math.round(window.screen.width || window.innerWidth)}×${Math.round(window.screen.height || window.innerHeight)}`;
}

function isTouchTabletHint(): boolean {
  if (typeof navigator === 'undefined') return false;
  return navigator.maxTouchPoints > 1 && /Macintosh/i.test(navigator.userAgent);
}

function sendPing(mode?: UsageModeLabel, ended = false): void {
  if (!activeSettingsGetter) return;
  try {
    const baseUrl = getActiveBackendUrl(activeSettingsGetter());
    const url = `${baseUrl}/api/analytics/ping`;
    const payload = JSON.stringify({
      visitorId: getOrCreateVisitorId(),
      sessionId: getOrCreateSessionId(),
      screen: getScreenLabel(),
      touch: isTouchTabletHint(),
      activeSec,
      mode: mode || lastMode,
      ended,
    });

    if (ended && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'text/plain' });
      if (navigator.sendBeacon(url, blob)) return;
    }

    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: ended,
    }).catch(() => {
      // Silent — analytics never disrupts user experience
    });
  } catch {
    // Silent fallback
  }
}

export function startUsageTracker(getSettings: () => AiSettings): () => void {
  activeSettingsGetter = getSettings;
  if (started || typeof window === 'undefined') return () => {};
  started = true;

  // Immediate session start ping
  sendPing('Home', false);

  // Count active foreground seconds only (minimized phone screen doesn't inflate duration!)
  secTimerId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      activeSec += 1;
    }
  }, 1000);

  // Periodic heartbeat every 30s while visible
  timerId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      sendPing(lastMode, false);
    }
  }, HEARTBEAT_MS);

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      sendPing(lastMode, true);
    } else if (document.visibilityState === 'visible') {
      sendPing(lastMode, false);
    }
  };
  const onPageHide = () => sendPing(lastMode, true);

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);

  return () => {
    if (timerId !== null) window.clearInterval(timerId);
    if (secTimerId !== null) window.clearInterval(secTimerId);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    started = false;
    timerId = null;
    secTimerId = null;
  };
}

export function trackUsageMode(mode: UsageModeLabel): void {
  lastMode = mode;
  sendPing(mode, false);
}

export async function fetchAdminAnalytics(
  settings: AiSettings,
  adminSecret: string,
): Promise<AnalyticsSummary> {
  const baseUrl = getActiveBackendUrl(settings);
  const res = await fetch(`${baseUrl}/api/admin/analytics`, {
    method: 'GET',
    headers: { 'X-Admin-Secret': adminSecret },
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as AnalyticsSummary;
}

export async function resetAdminAnalytics(
  settings: AiSettings,
  adminSecret: string,
): Promise<void> {
  const baseUrl = getActiveBackendUrl(settings);
  const res = await fetch(`${baseUrl}/api/admin/analytics`, {
    method: 'DELETE',
    headers: { 'X-Admin-Secret': adminSecret },
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Could not reset stats (${res.status})`);
  }
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}
