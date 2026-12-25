// AUREVIA — Official Google Gemini SDK Provider (Secure Server-Side Only)
// Priority: Google Gemini Flash (default) → Fallback Flash-Lite → optional Groq

const { GoogleGenerativeAI } = require('@google/generative-ai');

class AiProviderError extends Error {
  constructor(code, userMessage, status = 502, retryable = true, detail = '') {
    super(userMessage);
    this.name = 'AiProviderError';
    this.code = code;
    this.userMessage = userMessage;
    this.status = status;
    this.retryable = retryable;
    this.detail = detail;
  }
}

function getEnvKey(name) {
  return (process.env[name] || '').trim();
}

function detectProvider(geminiKey, groqKey) {
  if (geminiKey) return 'gemini';
  if (groqKey) return 'groq';
  return 'offline';
}

const currentConfig = {
  provider: detectProvider(getEnvKey('GEMINI_API_KEY'), getEnvKey('GROQ_API_KEY')),
  geminiModel: getEnvKey('GEMINI_MODEL') || 'gemini-3.5-flash-lite',
  geminiFallbackModel: getEnvKey('GEMINI_FALLBACK_MODEL') || 'gemini-3.1-flash-lite',
  geminiApiKey: getEnvKey('GEMINI_API_KEY'),
  groqModel: getEnvKey('GROQ_MODEL') || '',
  groqApiKey: getEnvKey('GROQ_API_KEY'),
};

let cachedGroqModel = currentConfig.groqModel || '';

function redactSecret(text) {
  let out = String(text || '');
  if (currentConfig.geminiApiKey) {
    out = out.split(currentConfig.geminiApiKey).join('[REDACTED]');
  }
  if (currentConfig.groqApiKey) {
    out = out.split(currentConfig.groqApiKey).join('[REDACTED]');
  }
  return out;
}

function classifyGeminiError(err) {
  if (err instanceof AiProviderError) return err;
  const raw = redactSecret(err?.message || String(err));
  const status = err?.status || err?.response?.status || 0;

  if (/timeout|timed out|abort|etimedout/i.test(raw)) {
    return new AiProviderError(
      'TIMEOUT',
      'Gemini took too long to respond. Please tap Retry in a moment.',
      504,
      true,
      raw,
    );
  }
  if (
    status === 401 ||
    status === 403 ||
    /api[_\s]?key|invalid.*key|unauth|permission[_\s]?denied|credentials/i.test(raw)
  ) {
    return new AiProviderError(
      'INVALID_API_KEY',
      'The Gemini API key in backend/.env appears invalid or unauthorized. Please verify it at Google AI Studio.',
      401,
      false,
      raw,
    );
  }
  if (status === 429 || /quota|rate[_\s]?limit|resource[_\s]?exhausted|too many requests/i.test(raw)) {
    return new AiProviderError(
      'QUOTA_EXCEEDED',
      'Gemini free-tier quota limit reached. Please wait a minute and try again.',
      429,
      true,
      raw,
    );
  }
  if (status === 404 || /not found|unsupported model|is not supported/i.test(raw)) {
    return new AiProviderError(
      'MODEL_NOT_FOUND',
      `The configured Gemini model (${currentConfig.geminiModel}) was not found or is unavailable for this key.`,
      404,
      false,
      raw,
    );
  }
  if (/enotfound|econnrefused|econnreset|fetch failed|network/i.test(raw)) {
    return new AiProviderError(
      'NETWORK_ERROR',
      'Could not reach Google Gemini servers. Please check your internet connection and retry.',
      502,
      true,
      raw,
    );
  }
  if (/empty response|blocked|safety/i.test(raw)) {
    return new AiProviderError(
      'EMPTY_RESPONSE',
      'Gemini returned an empty response. Try rephrasing gently and send again.',
      502,
      true,
      raw,
    );
  }

  return new AiProviderError(
    'PROVIDER_ERROR',
    'AUREVIA could not generate a reply right now. Please tap Retry.',
    502,
    true,
    raw,
  );
}

function configure(overrides = {}) {
  Object.assign(currentConfig, overrides);
  if (overrides.groqModel) cachedGroqModel = overrides.groqModel;
  if (!overrides.provider && currentConfig.provider === 'offline') {
    currentConfig.provider = detectProvider(currentConfig.geminiApiKey, currentConfig.groqApiKey);
  }
}

function getConfig() {
  return {
    provider: currentConfig.provider,
    model: currentConfig.provider === 'groq' ? cachedGroqModel || 'auto' : currentConfig.geminiModel,
    fallbackModel: currentConfig.geminiFallbackModel,
    online: currentConfig.provider !== 'offline',
  };
}

async function checkProviderHealth() {
  const p = currentConfig.provider;
  if (p === 'gemini' && currentConfig.geminiApiKey) {
    return { online: true, provider: 'gemini', model: currentConfig.geminiModel };
  }
  if (p === 'groq' && currentConfig.groqApiKey) {
    return { online: true, provider: 'groq', model: cachedGroqModel || 'auto' };
  }
  return { online: false, provider: 'offline', model: null };
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

// ── Official @google/generative-ai SDK Call ─────────────────────────────────
async function invokeGeminiModel(modelName, systemInstruction, contents, maxOutputTokens = 550) {
  const genAI = new GoogleGenerativeAI(currentConfig.geminiApiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    ...(systemInstruction ? { systemInstruction } : {}),
    generationConfig: {
      temperature: 0.72,
      topP: 0.9,
      maxOutputTokens,
    },
  });

  const result = await withTimeout(
    model.generateContent({ contents }),
    20000,
    `Gemini (${modelName})`,
  );

  const response = result?.response;
  const text = typeof response?.text === 'function' ? response.text() : '';
  if (!text || !text.trim()) {
    throw new Error('Gemini returned empty response.');
  }
  return text.trim();
}

async function chatWithGemini(messages, maxOutputTokens = 650) {
  if (!currentConfig.geminiApiKey) {
    throw new AiProviderError(
      'MISSING_API_KEY',
      'GEMINI_API_KEY is missing in backend/.env.',
      503,
      false,
    );
  }

  const systemMsg = messages.find((m) => m.role === 'system');
  const chatMsgs = messages.filter((m) => m.role !== 'system');

  const contents = chatMsgs.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }],
  }));

  try {
    const reply = await invokeGeminiModel(
      currentConfig.geminiModel,
      systemMsg?.content,
      contents,
      maxOutputTokens,
    );
    return { reply, model: currentConfig.geminiModel, provider: 'gemini' };
  } catch (primaryErr) {
    const classified = classifyGeminiError(primaryErr);
    // Try fallback Flash model only on model-not-found or transient provider error
    if (
      currentConfig.geminiFallbackModel &&
      currentConfig.geminiFallbackModel !== currentConfig.geminiModel &&
      (classified.code === 'MODEL_NOT_FOUND' || classified.code === 'PROVIDER_ERROR' || classified.code === 'TIMEOUT')
    ) {
      try {
        const reply = await invokeGeminiModel(
          currentConfig.geminiFallbackModel,
          systemMsg?.content,
          contents,
          maxOutputTokens,
        );
        return { reply, model: currentConfig.geminiFallbackModel, provider: 'gemini' };
      } catch (fallbackErr) {
        throw classifyGeminiError(fallbackErr);
      }
    }
    throw classified;
  }
}

// ── Optional Groq Fallback ──────────────────────────────────────────────────
async function getActiveGroqModel() {
  if (cachedGroqModel) return cachedGroqModel;
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${currentConfig.groqApiKey}` },
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!res.ok || !Array.isArray(data.data)) {
    throw new Error('Could not fetch active Groq models.');
  }
  const chatModels = data.data
    .map((m) => m.id)
    .filter((id) => !/whisper|tts|guard|playai|orpheus|embed/i.test(id));
  const preferred =
    chatModels.find((id) => /llama.*instant|llama.*versatile|llama-4|llama-3/i.test(id)) ||
    chatModels.find((id) => /qwen|gemma|gpt|deepseek|mixtral/i.test(id)) ||
    chatModels[0];
  if (!preferred) throw new Error('No active chat models found on Groq account.');
  cachedGroqModel = preferred;
  return preferred;
}

async function chatWithGroq(messages) {
  const model = await getActiveGroqModel();
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${currentConfig.groqApiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.72,
      max_tokens: 700,
      top_p: 0.9,
    }),
    signal: AbortSignal.timeout(20000),
  });

  const data = await res.json();
  if (!res.ok) {
    cachedGroqModel = '';
    throw new Error(`Groq (${model} ${res.status}): ${data?.error?.message || 'Error'}`);
  }
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('Groq returned an empty response.');
  return { reply: text.trim(), model, provider: 'groq' };
}

// ── Unified Chat Function (preserves systemPrompt.js!) ──────────────────────
async function chat(messages, options = {}) {
  const maxOutputTokens = Number(options?.maxOutputTokens) || 650;
  const p = currentConfig.provider;
  if (p === 'gemini') {
    try {
      return await chatWithGemini(messages, maxOutputTokens);
    } catch (err) {
      if (currentConfig.groqApiKey && err.code !== 'INVALID_API_KEY') {
        return await chatWithGroq(messages);
      }
      throw err;
    }
  }
  if (p === 'groq') return chatWithGroq(messages);
  throw new AiProviderError(
    'MISSING_API_KEY',
    'No AI API key configured in backend/.env. Set GEMINI_API_KEY and restart the server.',
    503,
    false,
  );
}

// ── Live Connection Test ────────────────────────────────────────────────────
async function testConnection() {
  const started = Date.now();
  try {
    if (currentConfig.provider === 'offline') {
      return {
        ok: false,
        provider: 'offline',
        model: null,
        latencyMs: Date.now() - started,
        code: 'MISSING_API_KEY',
        message: 'GEMINI_API_KEY is not set in backend/.env.',
      };
    }

    const res = await chat([
      { role: 'system', content: 'You are a health check. Reply with exactly: OK' },
      { role: 'user', content: 'ping' },
    ]);

    return {
      ok: true,
      provider: res.provider,
      model: res.model,
      latencyMs: Date.now() - started,
      sample: res.reply.slice(0, 40),
      message: `Connected to ${res.provider} (${res.model}) in ${Date.now() - started}ms`,
    };
  } catch (err) {
    const classified = classifyGeminiError(err);
    return {
      ok: false,
      provider: currentConfig.provider,
      model: currentConfig.geminiModel,
      latencyMs: Date.now() - started,
      code: classified.code,
      message: classified.userMessage,
      detail: classified.detail || undefined,
    };
  }
}

module.exports = {
  AiProviderError,
  configure,
  getConfig,
  checkProviderHealth,
  chat,
  testConnection,
  redactSecret,
};
