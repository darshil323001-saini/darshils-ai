// AUREVIA — Flagship Natural Indian Hindi/Hinglish Neural TTS via Google Gemini TTS
// Converts Roman Hinglish -> pure Devanagari Hindi automatically before synthesis so
// Hindi pronunciation sounds genuinely native, warm, and crystal-clear.
// Server-side only: GEMINI_API_KEY never leaves the backend.

const { AiProviderError, redactSecret } = require('./aiProvider');

const FAST_TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts',
  'gemini-2.5-flash-preview-tts',
];

const TTS_MODELS = [
  process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
  'gemini-2.5-flash-preview-tts',
];

const TRANSLIT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ALLOWED_VOICES = new Set(['Sulafat', 'Orus', 'Kore', 'Aoede', 'Charon']);
const MAX_TTS_CHARS = 1500;
const TTS_TIMEOUT_MS = 24000;

const audioCache = new Map();
const MAX_CACHE_ENTRIES = 40;

const HINGLISH_HINT_RE =
  /\b(aap|aapka|aapki|aapko|tum|tumhara|tumhari|main|mera|meri|mere|mujhe|mujhko|kya|kyun|kaise|kaisa|kaisi|hai|hain|hoon|hu|ho|hota|hoti|hote|tha|thi|the|nahi|nhi|na|karo|karna|karke|kar|raha|rahi|rahe|bahut|bohot|thoda|samajh|dil|mann|man|baat|sun|suno|accha|achha|theek|thik|yaar|bhai|dost|chalo|saans|soch|socho|lagta|lagti|pareshan|bechaini|tanaav|dar|sath|saath|zindagi|aaj|kal|abhi|phir|bhi|aur|lekin|agar|kyunki|bilkul|aaram|shant|shaant|wajah|zyada|kam|matlab|kabhi|yahan|wahan|aisa|aisi|iska|iski|unke|unka|ghar|padhai|kaam|akela|akele|dimag|dimaag)\b/i;

function cleanTextForSpeech(raw) {
  return String(raw || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[*_~#>]+/g, '')
    .replace(/^\s*[-•·]\s+/gm, '. ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TTS_CHARS);
}

function detectLanguageCode(text) {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasHinglish = !hasDevanagari && HINGLISH_HINT_RE.test(text);
  return {
    languageCode: hasDevanagari || hasHinglish ? 'hi-IN' : 'en-IN',
    needsTranslit: hasHinglish,
  };
}

/**
 * Converts Roman Hinglish -> pure Devanagari Hindi using Gemini Flash Lite
 * so the TTS model reads Hindi words with authentic Indian phonetics instead of an English accent.
 */
async function transliterateHinglishToDevanagari(apiKey, text) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      TRANSLIT_MODEL,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Convert the following Hinglish text into natural, pure, easy-to-speak Hindi written in Devanagari script so an Indian Hindi narrator can read it clearly. Keep numbers (like 112, 14416) as digits and brand names like AUREVIA as "ऑरेविया". Keep the exact same meaning and warm conversational tone. Return ONLY the Devanagari text with no quotes or explanation:\n\n${text}`,
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.2, maxOutputTokens: 900 },
      }),
    });
    if (!res.ok) return text;
    const data = await res.json().catch(() => ({}));
    const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return out && /[\u0900-\u097F]/.test(out) ? cleanTextForSpeech(out) : text;
  } catch {
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function pcmToWavBuffer(pcmBuffer, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

function getCachedClip(key) {
  if (!audioCache.has(key)) return null;
  const val = audioCache.get(key);
  audioCache.delete(key);
  audioCache.set(key, val);
  return val;
}

function setCachedClip(key, val) {
  if (audioCache.has(key)) audioCache.delete(key);
  audioCache.set(key, val);
  if (audioCache.size > MAX_CACHE_ENTRIES) {
    const oldest = audioCache.keys().next().value;
    audioCache.delete(oldest);
  }
}

async function callGeminiTtsModel(apiKey, modelName, spokenText, voiceName, languageCode) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: spokenText }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            languageCode,
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg = redactSecret(data?.error?.message || `HTTP ${res.status}`);
      const retryable = res.status === 404 || res.status === 429 || res.status >= 500;
      throw new AiProviderError('TTS_PROVIDER_ERROR', errMsg, res.status, retryable, errMsg);
    }

    const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) {
      throw new AiProviderError('TTS_EMPTY', 'TTS returned no audio data.', 502, true);
    }

    let buffer = Buffer.from(inline.data, 'base64');
    let mimeType = inline.mimeType || 'audio/wav';

    if (/audio\/L16|pcm/i.test(mimeType)) {
      const rateMatch = mimeType.match(/rate=(\d+)/i);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      buffer = pcmToWavBuffer(buffer, sampleRate);
      mimeType = 'audio/wav';
    }

    return { buffer, mimeType, model: modelName };
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeSpeech({ text, voice = 'Sulafat', fast = false }) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new AiProviderError(
      'MISSING_API_KEY',
      'GEMINI_API_KEY missing in backend/.env for neural Hindi voice.',
      503,
      false,
    );
  }

  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) {
    throw new AiProviderError('EMPTY_TEXT', 'Nothing to speak.', 400, false);
  }

  const safeVoice = ALLOWED_VOICES.has(voice) ? voice : 'Sulafat';
  const cacheKey = `${safeVoice}::${cleaned}`;
  const cached = getCachedClip(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const { languageCode, needsTranslit } = detectLanguageCode(cleaned);
  // Transliterate Roman Hinglish -> pure Devanagari Hindi for crystal-clear authentic Indian accent!
  const spokenText = needsTranslit
    ? await transliterateHinglishToDevanagari(apiKey, cleaned)
    : cleaned;

  const modelList = fast ? FAST_TTS_MODELS : TTS_MODELS;
  let lastErr = null;
  for (const modelName of modelList) {
    try {
      const clip = await callGeminiTtsModel(apiKey, modelName, spokenText, safeVoice, languageCode);
      setCachedClip(cacheKey, clip);
      return { ...clip, cached: false };
    } catch (err) {
      lastErr = err;
      if (err instanceof AiProviderError && !err.retryable) break;
    }
  }

  throw lastErr || new AiProviderError('TTS_FAILED', 'Neural voice unavailable right now.', 502, true);
}

module.exports = { synthesizeSpeech, cleanTextForSpeech, ALLOWED_VOICES };
