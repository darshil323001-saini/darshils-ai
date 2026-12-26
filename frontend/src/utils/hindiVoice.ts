import { getActiveBackendUrl, type AiSettings } from './aiClient';
import { safeGetItem, safeSetItem } from './safeStorage';

export type AureviaVoiceName = 'Sulafat' | 'Orus' | 'Kore';

export const VOICE_OPTIONS: Array<{ id: AureviaVoiceName; label: string; desc: string }> = [
  { id: 'Sulafat', label: 'Aarohi (Warm)', desc: 'Natural Indian Female (hi-IN)' },
  { id: 'Orus', label: 'Rohan (Calm)', desc: 'Natural Indian Male (hi-IN)' },
  { id: 'Kore', label: 'Meera (Clear)', desc: 'Soft Indian Female (hi-IN)' },
];

const VOICE_STORAGE_KEY = 'aurevia-tts-voice';

export function loadSavedVoice(): AureviaVoiceName {
  const raw = safeGetItem(VOICE_STORAGE_KEY);
  if (raw === 'Orus' || raw === 'Kore' || raw === 'Sulafat') return raw;
  return 'Sulafat';
}

export function savePreferredVoice(voice: AureviaVoiceName): void {
  safeSetItem(VOICE_STORAGE_KEY, voice);
}

const HINGLISH_RE =
  /\b(aap|aapka|aapki|aapko|main|mera|meri|mere|kya|kyun|kaise|hai|hain|hoon|ho|nahi|nhi|karo|karna|raha|rahi|rahe|bahut|thoda|samajh|dil|mann|baat|sun|suno|accha|achha|theek|thik|yaar|bhai|chalo|saans|soch|lagta|pareshan|tanaav|dar|sath|saath|zindagi|aaj|kal|abhi|phir|bhi|aur|lekin|agar|bilkul|aaram|shant)\b/i;

export function cleanSpeechText(raw: string): string {
  return (raw || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[*_~#>]+/g, '')
    .replace(/^\s*[-•·]\s+/gm, '. ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoChunks(text: string, maxLen = 190): string[] {
  // ES5-safe sentence splitter (NO regex lookbehind — fixes parse-time SyntaxError on iOS < 16.4!)
  const rawParts = (text.match(/[^।.!?;\n]+[।.!?;\n]*/g) || [text])
    .map((part) => part.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let buf = '';
  for (const part of rawParts) {
    if ((buf + ' ' + part).trim().length <= maxLen) {
      buf = (buf + ' ' + part).trim();
    } else {
      if (buf) chunks.push(buf);
      buf = part;
    }
  }
  if (buf) chunks.push(buf);
  return chunks.length ? chunks : [text];
}

function scoreIndianVoice(v: SpeechSynthesisVoice, preferHindi: boolean): number {
  const lang = (v.lang || '').toLowerCase();
  const name = (v.name || '').toLowerCase();
  let score = 0;

  if (preferHindi) {
    if (lang === 'hi-in') score += 100;
    else if (lang.startsWith('hi')) score += 80;
    else if (lang === 'en-in') score += 30;
  } else {
    if (lang === 'en-in') score += 100;
    else if (lang === 'hi-in') score += 65;
    else if (lang.startsWith('en')) score += 20;
  }

  // Strongly prefer natural/neural Indian voices installed on OS/browser
  if (/swara|madhur|neerja|prabhat|kavya|ananya/.test(name)) score += 60;
  if (/natural|neural|online/.test(name)) score += 45;
  if (/google.*(हिन्दी|hindi|india)/.test(name)) score += 40;
  if (/lekha|rishi|heera|ravi|veena|kalpana|hemant/.test(name)) score += 32;

  return score;
}

function waitForVoices(timeoutMs = 700): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const existing = window.speechSynthesis.getVoices();
    if (existing.length > 0) return resolve(existing);
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', finish, { once: true });
    window.setTimeout(finish, timeoutMs);
  });
}

// Active playback controller so only one voice clip plays at a time
let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeAbort: AbortController | null = null;
let playbackToken = 0;

export function isNaturalSpeechActive(): boolean {
  return Boolean(
    (activeAudio && !activeAudio.paused) ||
      (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking),
  );
}

export function stopNaturalSpeech(): void {
  playbackToken++;
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface SpeakOptions {
  settings: AiSettings;
  voice?: AureviaVoiceName;
  fast?: boolean;
  preferInstantBrowser?: boolean;
  onLoading?: () => void;
  onStart?: (source: 'neural' | 'browser') => void;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}

async function speakBrowserFallback(
  text: string,
  token: number,
  onStart?: (source: 'neural' | 'browser') => void,
  onEnd?: () => void,
): Promise<void> {
  if (!('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const preferHindi = /[\u0900-\u097F]/.test(text) || HINGLISH_RE.test(text);
  const voices = await waitForVoices();
  if (token !== playbackToken) return;

  const ranked = [...voices].sort((a, b) => scoreIndianVoice(b, preferHindi) - scoreIndianVoice(a, preferHindi));
  const bestVoice = ranked[0] && scoreIndianVoice(ranked[0], preferHindi) > 0 ? ranked[0] : null;
  const chunks = splitIntoChunks(text);

  let started = false;
  for (let i = 0; i < chunks.length; i++) {
    if (token !== playbackToken) return;
    await new Promise<void>((resolve) => {
      const utter = new SpeechSynthesisUtterance(chunks[i]);
      if (bestVoice) {
        utter.voice = bestVoice;
        utter.lang = bestVoice.lang;
      } else {
        utter.lang = preferHindi ? 'hi-IN' : 'en-IN';
      }
      utter.rate = preferHindi ? 0.92 : 0.95;
      utter.pitch = 1.0;
      utter.onstart = () => {
        if (!started && token === playbackToken) {
          started = true;
          onStart?.('browser');
        }
      };
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    });
  }
  if (token === playbackToken) onEnd?.();
}

/**
 * Plays natural Indian Hindi/Hinglish/English speech:
 *  1. Primary: Secure backend /api/tts (Google Gemini Neural TTS, natural Indian accent)
 *  2. Automatic fallback: Highest-ranked natural Indian hi-IN/en-IN Web Speech voice
 */
export async function speakNaturalIndian(rawText: string, options: SpeakOptions): Promise<void> {
  stopNaturalSpeech();
  const token = playbackToken;
  const cleaned = cleanSpeechText(rawText);
  if (!cleaned) {
    options.onEnd?.();
    return;
  }

  options.onLoading?.();
  if (options.preferInstantBrowser) {
    await speakBrowserFallback(cleaned, token, options.onStart, options.onEnd);
    return;
  }

  const baseUrl = getActiveBackendUrl(options.settings);
  const voice = options.voice || loadSavedVoice();

  const controller = new AbortController();
  activeAbort = controller;

  try {
    const res = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleaned, voice, fast: Boolean(options.fast) }),
      signal: controller.signal,
    });

    if (token !== playbackToken) return;
    if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);

    const blob = await res.blob();
    if (token !== playbackToken) return;
    if (blob.size < 200) throw new Error('Empty audio clip');

    const objectUrl = URL.createObjectURL(blob);
    activeObjectUrl = objectUrl;
    const audio = new Audio(objectUrl);
    activeAudio = audio;
    audio.preload = 'auto';

    audio.onplaying = () => {
      if (token === playbackToken) options.onStart?.('neural');
    };
    audio.onended = () => {
      if (token === playbackToken) {
        stopNaturalSpeech();
        options.onEnd?.();
      }
    };
    audio.onerror = () => {
      if (token === playbackToken) {
        stopNaturalSpeech();
        options.onError?.('Could not play neural audio.');
        options.onEnd?.();
      }
    };

    await audio.play();
    activeAbort = null;
  } catch (err) {
    if (token !== playbackToken) return;
    if (err instanceof Error && err.name === 'AbortError') return;
    // Graceful fallback to best installed Indian browser voice
    await speakBrowserFallback(cleaned, token, options.onStart, options.onEnd);
  }
}
