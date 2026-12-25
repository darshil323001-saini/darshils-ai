// AUREVIA — Privacy-First Device & Usage Analytics Store
// Tracks anonymous visitor counts, friendly device/OS/browser types, and session durations.
// Zero chat content, zero mood entries, zero raw IP addresses stored.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'analytics.json');
const MAX_SESSIONS = 500;
const MAX_VISITORS = 5000;
const MAX_SESSION_DURATION_SEC = 6 * 60 * 60; // 6 hours cap per single session
const ACTIVE_WINDOW_MS = 90 * 1000; // Active if pinged within last 90 seconds
const ALLOWED_MODES = new Set([
  'Home',
  'Chat',
  'Clarity',
  'Voice',
  'Mood',
  'Frequency',
  'Breathe',
  'Habits',
  'Manhoos',
  'Safety',
]);

function createEmptyState() {
  return {
    totalSessionsEver: 0,
    totalDurationSecEver: 0,
    uniqueVisitors: {}, // visitorId -> firstSeenMs
    sessions: {}, // sessionId -> session record
  };
}

let state = createEmptyState();
let dirty = false;
let flushTimer = null;

function loadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) return;
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      state = {
        totalSessionsEver: Number(parsed.totalSessionsEver) || 0,
        totalDurationSecEver: Number(parsed.totalDurationSecEver) || 0,
        uniqueVisitors: parsed.uniqueVisitors && typeof parsed.uniqueVisitors === 'object' ? parsed.uniqueVisitors : {},
        sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
      };
    }
  } catch {
    state = createEmptyState();
  }
}

function flushNow() {
  if (!dirty) return;
  dirty = false;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  } catch {
    // Non-fatal on read-only or ephemeral filesystems
  }
}

function scheduleFlush(immediate = false) {
  dirty = true;
  if (immediate) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    flushNow();
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushNow();
    }, 5000);
    if (typeof flushTimer.unref === 'function') flushTimer.unref();
  }
}

function parseUserAgent(uaRaw) {
  const ua = String(uaRaw || '');

  // OS & friendly device label
  let os = 'Other';
  let deviceType = 'Desktop';
  let deviceLabel = 'Desktop PC';

  if (/iPhone/i.test(ua)) {
    os = 'iOS';
    deviceType = 'Mobile';
    deviceLabel = 'iPhone';
  } else if (/iPad/i.test(ua)) {
    os = 'iOS';
    deviceType = 'Tablet';
    deviceLabel = 'iPad';
  } else if (/Android/i.test(ua)) {
    os = 'Android';
    if (/Mobile/i.test(ua)) {
      deviceType = 'Mobile';
      deviceLabel = 'Android Phone';
    } else {
      deviceType = 'Tablet';
      deviceLabel = 'Android Tablet';
    }
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
    deviceType = 'Desktop';
    deviceLabel = 'Chromebook';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
    deviceType = 'Desktop';
    deviceLabel = 'Windows PC';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = 'macOS';
    deviceType = 'Desktop';
    deviceLabel = 'Mac';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
    deviceType = 'Desktop';
    deviceLabel = 'Linux PC';
  }

  // Browser
  let browser = 'Other';
  if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/EdgA?|Edge/i.test(ua)) browser = 'Edge';
  else if (/OPR|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Chrome|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  return { deviceType, os, deviceLabel, browser };
}

function sanitizeId(raw, prefix) {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  if (cleaned.length >= 6) return cleaned;
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function sanitizeScreen(raw) {
  const m = String(raw || '').match(/(\d{2,5})\s*[x×X]\s*(\d{2,5})/);
  return m ? `${m[1]}×${m[2]}` : '';
}

function shortVisitorTag(visitorId) {
  const hash = crypto.createHash('sha256').update(visitorId).digest('hex').slice(0, 4).toUpperCase();
  return `User #${hash}`;
}

function pruneIfNeeded() {
  const keys = Object.keys(state.sessions);
  if (keys.length > MAX_SESSIONS) {
    keys.sort((a, b) => (state.sessions[a].lastSeenAt || 0) - (state.sessions[b].lastSeenAt || 0));
    const removeCount = keys.length - MAX_SESSIONS;
    for (let i = 0; i < removeCount; i++) {
      delete state.sessions[keys[i]];
    }
  }

  const vKeys = Object.keys(state.uniqueVisitors);
  if (vKeys.length > MAX_VISITORS) {
    vKeys.sort((a, b) => (state.uniqueVisitors[a] || 0) - (state.uniqueVisitors[b] || 0));
    const removeCount = vKeys.length - MAX_VISITORS;
    for (let i = 0; i < removeCount; i++) {
      delete state.uniqueVisitors[vKeys[i]];
    }
  }
}

function recordPing(payload, userAgent) {
  const now = Date.now();
  const visitorId = sanitizeId(payload?.visitorId, 'v');
  const sessionId = sanitizeId(payload?.sessionId, 's');
  const screen = sanitizeScreen(payload?.screen);
  const activeSecInput = Math.max(0, Math.min(MAX_SESSION_DURATION_SEC, Math.floor(Number(payload?.activeSec) || 0)));
  const ended = Boolean(payload?.ended);
  const modeRaw = typeof payload?.mode === 'string' ? payload.mode.trim() : '';
  const mode = ALLOWED_MODES.has(modeRaw) ? modeRaw : '';

  if (!(visitorId in state.uniqueVisitors)) {
    state.uniqueVisitors[visitorId] = now;
  }

  let session = state.sessions[sessionId];
  if (!session) {
    const parsed = parseUserAgent(userAgent);
    // Refine iPadOS desktop-class UA hint via screen size if available
    let { deviceType, deviceLabel, os, browser } = parsed;
    if (os === 'macOS' && payload?.touch === true) {
      os = 'iOS';
      deviceType = 'Tablet';
      deviceLabel = 'iPad';
    }
    session = {
      id: sessionId,
      visitorId,
      visitorTag: shortVisitorTag(visitorId),
      deviceType,
      deviceLabel,
      os,
      browser,
      screen,
      startedAt: now,
      lastSeenAt: now,
      durationSec: 0,
      modes: mode ? [mode] : ['Home'],
    };
    state.sessions[sessionId] = session;
    state.totalSessionsEver += 1;
  } else {
    session.lastSeenAt = now;
    if (screen && !session.screen) session.screen = screen;
    if (mode && !session.modes.includes(mode) && session.modes.length < 12) {
      session.modes.push(mode);
    }
  }

  // Anti-inflation bound: never accept client activeSec much larger than real wall clock elapsed
  const wallElapsedSec = Math.max(0, Math.floor((now - session.startedAt) / 1000)) + 15;
  const boundedSec = Math.min(activeSecInput, wallElapsedSec, MAX_SESSION_DURATION_SEC);
  const prevSec = session.durationSec || 0;
  if (boundedSec > prevSec) {
    session.durationSec = boundedSec;
    state.totalDurationSecEver += boundedSec - prevSec;
  }

  pruneIfNeeded();
  scheduleFlush(ended);
  return { ok: true };
}

function toShareList(countMap, total) {
  return Object.entries(countMap)
    .map(([label, count]) => ({
      label,
      count,
      sharePct: total > 0 ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

function getSummary() {
  const now = Date.now();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayMs = todayStart.getTime();

  const allSessions = Object.values(state.sessions).sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0));
  const deviceCounts = {};
  const deviceTypeCounts = {};
  const browserCounts = {};
  const modeCounts = {};
  const todayVisitorSet = new Set();

  let activeNow = 0;
  let todaySessions = 0;
  let recentTotalDur = 0;

  for (const s of allSessions) {
    const isActive = now - (s.lastSeenAt || 0) <= ACTIVE_WINDOW_MS;
    if (isActive) activeNow += 1;
    if ((s.startedAt || 0) >= todayMs) {
      todaySessions += 1;
      todayVisitorSet.add(s.visitorId);
    }
    recentTotalDur += s.durationSec || 0;

    deviceCounts[s.deviceLabel] = (deviceCounts[s.deviceLabel] || 0) + 1;
    deviceTypeCounts[s.deviceType] = (deviceTypeCounts[s.deviceType] || 0) + 1;
    browserCounts[s.browser] = (browserCounts[s.browser] || 0) + 1;
    for (const m of s.modes || []) {
      modeCounts[m] = (modeCounts[m] || 0) + 1;
    }
  }

  const totalSessions = Math.max(state.totalSessionsEver, allSessions.length);
  const uniqueUsers = Object.keys(state.uniqueVisitors).length;
  const totalDurationSec = Math.max(state.totalDurationSecEver, recentTotalDur);
  const avgDurationSec = totalSessions > 0 ? Math.round(totalDurationSec / totalSessions) : 0;

  return {
    generatedAt: now,
    totals: {
      uniqueUsers,
      totalSessions,
      activeNow,
      totalDurationSec,
      avgDurationSec,
      todaySessions,
      todayUniqueUsers: todayVisitorSet.size,
    },
    devices: toShareList(deviceCounts, allSessions.length),
    deviceTypes: toShareList(deviceTypeCounts, allSessions.length),
    browsers: toShareList(browserCounts, allSessions.length),
    modes: Object.entries(modeCounts)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    recentSessions: allSessions.slice(0, 100).map((s) => ({
      id: s.id,
      visitorTag: s.visitorTag || shortVisitorTag(s.visitorId),
      deviceLabel: s.deviceLabel,
      deviceType: s.deviceType,
      os: s.os,
      browser: s.browser,
      screen: s.screen || '',
      startedAt: s.startedAt,
      lastSeenAt: s.lastSeenAt,
      durationSec: s.durationSec || 0,
      active: now - (s.lastSeenAt || 0) <= ACTIVE_WINDOW_MS,
      modes: s.modes || [],
    })),
    persistence: {
      storage: 'local-file',
      storedSessions: allSessions.length,
      cap: MAX_SESSIONS,
      note: 'Persisted in backend/data/analytics.json locally. On free-tier ephemeral cloud hosts (like Render free), restarts/redeploys reset this file—use Vercel Web Analytics for permanent visitor totals.',
    },
  };
}

function resetAll() {
  state = createEmptyState();
  scheduleFlush(true);
  return { ok: true };
}

function verifyAdminSecret(provided, expected) {
  if (!expected || !provided) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

loadStore();

module.exports = {
  recordPing,
  getSummary,
  resetAll,
  verifyAdminSecret,
};
