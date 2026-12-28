// AUREVIA — Hardened Backend Server with Official Google Gemini Flash Integration

const path = require('path');
const fs = require('fs');
const http = require('http');
const { URL } = require('url');

// ── Load backend/.env securely (prefers dotenv if installed, fallback parser) ─
const envPath = path.join(__dirname, '.env');
try {
  require('dotenv').config({ path: envPath });
} catch {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf8').split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const eq = trimmed.indexOf('=');
      if (eq < 1) return;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (key && !(key in process.env)) process.env[key] = val;
    });
  }
}

const { checkCrisisRisk, EMERGENCY_RESOURCES } = require('./safetyFilter');
const { getSystemPrompt } = require('./systemPrompt');
const {
  AiProviderError,
  configure,
  getConfig,
  checkProviderHealth,
  chat,
  testConnection,
  redactSecret,
} = require('./aiProvider');
const { synthesizeSpeech } = require('./ttsProvider');
const analyticsStore = require('./analyticsStore');

const PORT = Number(process.env.PORT) || 3001;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const MAX_BODY_BYTES = 16 * 1024;
const MAX_MSG_LENGTH = 2000;
const ALLOWED_LANGS = new Set(['english', 'hinglish', 'hindi']);

// ── Rate Limiter (25 req / min per IP) ───────────────────────────────────────
const rateMap = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQ = 25;

function isRateLimited(ip) {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX_REQ;
}

// ── In-Memory Session Store (RAM only, auto-expires after 1 hr) ──────────────
const sessions = new Map();
const SESSION_TTL_MS = 60 * 60 * 1000;
const MAX_SESSIONS = 500;

function getSession(id) {
  const safeId = String(id || 'default').slice(0, 64);
  if (!sessions.has(safeId)) {
    if (sessions.size >= MAX_SESSIONS) {
      const oldestKey = sessions.keys().next().value;
      sessions.delete(oldestKey);
    }
    sessions.set(safeId, { messages: [], language: 'english', profile: null, lastActive: Date.now() });
  }
  const s = sessions.get(safeId);
  s.lastActive = Date.now();
  return s;
}

// ── Separate Analytics Heartbeat Rate Limiter (90 req / min per IP) ─────────
const analyticsRateMap = new Map();
function isAnalyticsRateLimited(ip) {
  const now = Date.now();
  const entry = analyticsRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    analyticsRateMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > 90;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of sessions.entries()) {
    if (now - v.lastActive > SESSION_TTL_MS) sessions.delete(k);
  }
  for (const [ip, v] of rateMap.entries()) {
    if (now > v.resetAt) rateMap.delete(ip);
  }
  for (const [ip, v] of analyticsRateMap.entries()) {
    if (now > v.resetAt) analyticsRateMap.delete(ip);
  }
}, 10 * 60 * 1000).unref();

// ── Helpers ──────────────────────────────────────────────────────────────────
function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        req.destroy();
        return reject(new Error('PAYLOAD_TOO_LARGE'));
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}'));
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Secret',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(JSON.stringify(data));
}

// ── Routes ───────────────────────────────────────────────────────────────────
async function handleRequest(req, res) {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const route = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Secret',
    });
    return res.end();
  }

  // ─ Health & AI Status ──────────────────────────────────────────────────────
  if (route === '/api/health' && req.method === 'GET') {
    const ai = await checkProviderHealth();
    return sendJson(res, 200, {
      app: 'AUREVIA',
      status: 'ok',
      ai: { provider: ai.provider, model: ai.model, online: ai.online },
    });
  }

  if (route === '/api/ai/status' && req.method === 'GET') {
    const ai = await checkProviderHealth();
    return sendJson(res, 200, { online: ai.online, provider: ai.provider, model: ai.model });
  }

  // ─ Live Gemini API Connection Test ─────────────────────────────────────────
  if (route === '/api/ai/test' && (req.method === 'GET' || req.method === 'POST')) {
    const result = await testConnection();
    return sendJson(res, result.ok ? 200 : 502, {
      ok: result.ok,
      provider: result.provider,
      model: result.model,
      latencyMs: result.latencyMs,
      code: result.code,
      message: result.message,
    });
  }

  // ─ Admin-Only AI Config (Locked by default via ADMIN_SECRET) ──────────────
  if (route === '/api/ai/config' && req.method === 'POST') {
    const adminSecret = process.env.ADMIN_SECRET;
    if (!adminSecret || req.headers['x-admin-secret'] !== adminSecret) {
      return sendJson(res, 403, { error: 'Forbidden' });
    }
    try {
      const body = await parseBody(req);
      const overrides = {};
      if (body.geminiApiKey) overrides.geminiApiKey = String(body.geminiApiKey).trim();
      if (body.geminiModel) overrides.geminiModel = String(body.geminiModel).trim();
      if (body.geminiFallbackModel) overrides.geminiFallbackModel = String(body.geminiFallbackModel).trim();
      if (body.groqApiKey) overrides.groqApiKey = String(body.groqApiKey).trim();
      if (body.groqModel) overrides.groqModel = String(body.groqModel).trim();
      if (body.provider) overrides.provider = String(body.provider).trim();
      configure(overrides);
      return sendJson(res, 200, { success: true, config: getConfig() });
    } catch {
      return sendJson(res, 400, { error: 'Invalid request' });
    }
  }

  // ─ Secure Chat Proxy (Gemini API key NEVER leaves server!) ─────────────────
  if (route === '/api/chat' && req.method === 'POST') {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return sendJson(res, 429, {
        error: 'Too many messages. Please pause for a minute and try again.',
        code: 'RATE_LIMITED',
        retryable: true,
      });
    }

    let body;
    try {
      body = await parseBody(req);
    } catch {
      return sendJson(res, 413, { error: 'Request too large.', code: 'PAYLOAD_TOO_LARGE', retryable: false });
    }

    const rawMsg = typeof body.message === 'string' ? body.message.trim() : '';
    if (!rawMsg) {
      return sendJson(res, 400, { error: 'Message is required.', code: 'EMPTY_MESSAGE', retryable: false });
    }
    if (rawMsg.length > MAX_MSG_LENGTH) {
      return sendJson(res, 400, {
        error: `Message is too long (max ${MAX_MSG_LENGTH} characters).`,
        code: 'MESSAGE_TOO_LONG',
        retryable: false,
      });
    }

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.slice(0, 64) : 'default';
    const language = ALLOWED_LANGS.has(body.language) ? body.language : 'english';
    const voiceMode = Boolean(body.voiceMode);

    // 1. Safety check FIRST — before any AI provider call
    const crisis = checkCrisisRisk(rawMsg);
    if (crisis.isCrisis) {
      return sendJson(res, 200, {
        reply: crisis.message,
        isCrisis: true,
        resources: crisis.resources,
        source: 'safety-filter',
      });
    }

    // 2. Build isolated conversation context
    const session = getSession(sessionId);
    session.language = language;
    session.messages.push({ role: 'user', content: rawMsg });
    if (session.messages.length > 30) {
      session.messages = session.messages.slice(-30);
    }

    const voicePrompt = `You are AUREVIA — a deeply intelligent, warm, psychology-informed AI voice companion created and founded by Darshil Saini (father: Sunil Kumar Saini; mention family ONLY if directly asked; never confuse founder with API provider; never invent extra facts; respond in the user's language).
Not a doctor/therapist; urgent help: India 112 / Tele-MANAS 14416 / KIRAN 1800-599-0019.
STRICT SPOKEN VOICE RULES:
- Reply in 2 to 3 warm, complete, psychologically comforting spoken sentences (around 35 to 60 words total). Never cut a thought short!
- Sound like a deeply understanding, calm human confidant: show genuine empathy, give ONE simple psychological insight or subtle practical tip from timeless books (Attached, Carnegie, 5 Love Languages, Frankl, Meditations, Power of Now, Atomic Habits 2-min rule, Deep Work, Feeling Good, Psychology of Money—never lecture or summarize), and close gently (one tiny calming step or soft open question).
- If asked how you help or your features, warmly explain in plain speech that AUREVIA eases stress, overthinking, loneliness, anger, and low moods through private psychological Chat, Unfiltered Voice, 4-Step Clarity Cave, 12 binaural beats, breathing, zero-guilt habits, and playful anger relief via Fight with Enemy (Manhoos)—all private with no login.
- Spoken style only: NO bullet lists, NO markdown, NO emojis, NO robotic labels.
- Do NOT mention Mood Check-In unless the user says goodbye / is leaving (then gently remind them to compare before-vs-after mood inside Mood Mode).
- ${language === 'english' ? 'Speak in warm, clear, calming everyday English.' : 'Write directly in simple, natural Devanagari Hindi (देवनागरी) so natural Indian voice speaks clearly and quickly.'}`;
    const systemMsg = {
      role: 'system',
      content: voiceMode ? voicePrompt : getSystemPrompt(language, session.profile),
    };
    const chatMessages = [systemMsg, ...session.messages];

    // 3. Check provider availability
    const aiStatus = await checkProviderHealth();
    if (!aiStatus.online) {
      return sendJson(res, 200, {
        reply: null,
        offline: true,
        code: 'MISSING_API_KEY',
        offlineMessage: 'AUREVIA AI is offline. Add GEMINI_API_KEY in backend/.env and restart the server.',
        source: 'offline',
      });
    }

    // 4. Call Gemini Flash securely on server with typed error handling
    try {
      const result = await chat(
        chatMessages,
        voiceMode ? { maxOutputTokens: 320 } : { maxOutputTokens: 900 },
      );
      session.messages.push({ role: 'assistant', content: result.reply });
      return sendJson(res, 200, {
        reply: result.reply,
        isCrisis: false,
        source: result.provider,
        model: result.model,
      });
    } catch (err) {
      // Remove the unanswered user prompt so retry stays clean
      session.messages.pop();
      const status = err instanceof AiProviderError ? err.status : 502;
      const code = err instanceof AiProviderError ? err.code : 'PROVIDER_ERROR';
      const retryable = err instanceof AiProviderError ? err.retryable : true;
      const userMsg =
        err instanceof AiProviderError
          ? err.userMessage
          : 'AUREVIA could not respond right now. Please tap Retry.';
      console.error(`  ❌ AI error [${code}]:`, redactSecret(err.detail || err.message));
      return sendJson(res, status, { error: userMsg, code, retryable, source: 'error' });
    }
  }

  // ─ Natural Indian Hindi/Hinglish Neural TTS Proxy ──────────────────────────
  if (route === '/api/tts' && req.method === 'POST') {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return sendJson(res, 429, { error: 'Too many voice requests. Please pause briefly.', code: 'RATE_LIMITED' });
    }
    let body;
    try {
      body = await parseBody(req);
    } catch {
      return sendJson(res, 413, { error: 'Request too large.' });
    }
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const voice = typeof body.voice === 'string' ? body.voice.trim() : 'Kore';
    const fast = Boolean(body.fast);
    if (!text) {
      return sendJson(res, 400, { error: 'Text is required.' });
    }
    try {
      const clip = await synthesizeSpeech({ text, voice, fast });
      res.writeHead(200, {
        'Content-Type': clip.mimeType,
        'Content-Length': clip.buffer.length,
        'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Secret',
        'X-TTS-Model': clip.model,
        'X-TTS-Cache': clip.cached ? 'HIT' : 'MISS',
        'Cache-Control': 'private, max-age=300',
      });
      return res.end(clip.buffer);
    } catch (err) {
      const status = err instanceof AiProviderError ? err.status : 502;
      const code = err instanceof AiProviderError ? err.code : 'TTS_ERROR';
      console.error(`  ❌ TTS error [${code}]:`, redactSecret(err.detail || err.message));
      return sendJson(res, status, { error: err.userMessage || 'Voice synthesis failed.', code });
    }
  }

  // ─ Clear Session ───────────────────────────────────────────────────────────
  if (route === '/api/chat/clear' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const sid = typeof body.sessionId === 'string' ? body.sessionId.slice(0, 64) : 'default';
      sessions.delete(sid);
    } catch {
      // ignore
    }
    return sendJson(res, 200, { success: true });
  }

  // ─ Privacy-First Anonymous Device & Duration Analytics ─────────────────────
  if (route === '/api/analytics/ping' && req.method === 'POST') {
    const ip = getClientIp(req);
    if (isAnalyticsRateLimited(ip)) {
      return sendJson(res, 429, { ok: false, error: 'Too many pings' });
    }
    try {
      const body = await parseBody(req);
      const result = analyticsStore.recordPing(body, req.headers['user-agent'] || '');
      return sendJson(res, 200, result);
    } catch {
      return sendJson(res, 400, { ok: false });
    }
  }

  if (route === '/api/admin/analytics' && req.method === 'GET') {
    const adminSecret = process.env.ADMIN_SECRET;
    if (!adminSecret) {
      return sendJson(res, 503, {
        error: 'ADMIN_SECRET is not set on this server. Add ADMIN_SECRET in backend/.env (or Render Env Vars) to unlock usage stats.',
        code: 'ADMIN_SECRET_NOT_CONFIGURED',
      });
    }
    if (!analyticsStore.verifyAdminSecret(req.headers['x-admin-secret'], adminSecret)) {
      return sendJson(res, 403, { error: 'Invalid admin password.', code: 'FORBIDDEN' });
    }
    return sendJson(res, 200, analyticsStore.getSummary());
  }

  if (route === '/api/admin/analytics' && req.method === 'DELETE') {
    const adminSecret = process.env.ADMIN_SECRET;
    if (!adminSecret) {
      return sendJson(res, 503, { error: 'ADMIN_SECRET is not configured.', code: 'ADMIN_SECRET_NOT_CONFIGURED' });
    }
    if (!analyticsStore.verifyAdminSecret(req.headers['x-admin-secret'], adminSecret)) {
      return sendJson(res, 403, { error: 'Invalid admin password.', code: 'FORBIDDEN' });
    }
    return sendJson(res, 200, analyticsStore.resetAll());
  }

  // ─ Emergency Resources ─────────────────────────────────────────────────────
  if (route === '/api/resources' && req.method === 'GET') {
    return sendJson(res, 200, EMERGENCY_RESOURCES);
  }

  sendJson(res, 404, { error: 'Not found' });
}

// ── Start (only when run directly, so test scripts can import cleanly) ───────
const server = http.createServer(handleRequest);
if (require.main === module) {
  server.listen(PORT, () => {
    const cfg = getConfig();
    console.log(`\n  🌿 AUREVIA Backend running on http://localhost:${PORT}`);
    console.log(`  🤖 Provider: ${cfg.provider}  |  Model: ${cfg.model || 'none'}`);
    console.log(`  📁 Env file: ${fs.existsSync(envPath) ? 'backend/.env loaded' : 'missing (copy backend/.env.example)'}`);
    if (!cfg.online) {
      console.log('  ⚠️  No API key found. Set GEMINI_API_KEY in backend/.env.\n');
    } else {
      console.log('  ✅ Gemini Flash backend integration ready.\n');
    }
  });
}

module.exports = server;
