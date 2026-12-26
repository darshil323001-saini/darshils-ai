import { API_BASE } from '../data/aureviaContent';
import { fetchWithTimeout, safeGetItem, safeRemoveItem, safeSetItem } from './safeStorage';
import type { ChatLanguage, ChatMessage } from '../types';

export type BackendMode = 'local' | 'hosted';

export interface AiSettings {
  mode: BackendMode;
  customBackendUrl: string;
}

const STORAGE_KEY = 'aurevia-backend-settings';
const ENV_API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '');
const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname);

// Auto-detect environment:
// - On localhost -> route through Vite's /api proxy -> http://localhost:3001
// - On any live/deployed domain (Vercel, etc.) -> auto-connect to Render cloud backend!
export const DEFAULT_AI_SETTINGS: AiSettings = {
  mode: ENV_API_URL || IS_LOCAL_HOST ? 'local' : 'hosted',
  customBackendUrl: ENV_API_URL || '',
};

export function loadAiSettings(): AiSettings {
  try {
    const raw = safeGetItem(STORAGE_KEY);
    // Clean up any legacy browser-stored API key keys from older versions
    safeRemoveItem('aurevia-ai-settings');
    if (!raw) return DEFAULT_AI_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    const customBackendUrl =
      typeof parsed.customBackendUrl === 'string'
        ? parsed.customBackendUrl.trim().replace(/\/+$/, '')
        : ENV_API_URL || '';
    // On a live deployed site, auto-heal stale saved 'local' mode with no custom URL -> 'hosted'
    const rawMode: BackendMode = parsed.mode === 'hosted' ? 'hosted' : 'local';
    const mode: BackendMode =
      !IS_LOCAL_HOST && rawMode === 'local' && !customBackendUrl ? 'hosted' : rawMode;
    return {
      mode,
      customBackendUrl,
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAiSettings(settings: AiSettings): void {
  safeSetItem(STORAGE_KEY, JSON.stringify(settings));
}

export function getActiveBackendUrl(settings: AiSettings): string {
  if (settings.mode === 'hosted') return API_BASE;
  return settings.customBackendUrl || '';
}

export interface AiStatusInfo {
  state: 'online' | 'offline' | 'waking' | 'needs-key';
  label: string;
  model?: string;
}

export async function checkAiHealth(settings: AiSettings): Promise<AiStatusInfo> {
  const baseUrl = getActiveBackendUrl(settings);
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/ai/status`, {}, 12000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.online) {
      return {
        state: 'online',
        label: data.model || 'Gemini Flash',
        model: data.model,
      };
    }
    return { state: 'offline', label: 'No API Key' };
  } catch {
    return {
      state: 'waking',
      label: settings.mode === 'local' ? 'Backend Off' : 'Waking up…',
    };
  }
}

export interface TestConnectionResult {
  ok: boolean;
  provider?: string;
  model?: string | null;
  latencyMs?: number;
  code?: string;
  message: string;
}

/**
 * Calls our secure backend GET /api/ai/test endpoint — never exposes API keys to the browser.
 */
export async function testBackendConnection(settings: AiSettings): Promise<TestConnectionResult> {
  const baseUrl = getActiveBackendUrl(settings);
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/ai/test`, {}, 22000);
    const data = await res.json().catch(() => ({}));
    return {
      ok: Boolean(data.ok),
      provider: data.provider,
      model: data.model,
      latencyMs: data.latencyMs,
      code: data.code,
      message: data.message || (data.ok ? 'Connected to Gemini Flash!' : 'Backend connection failed.'),
    };
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: `Cannot reach backend at ${baseUrl || 'http://localhost:3001'}. Start it with: node backend/server.js`,
    };
  }
}

export interface AskAiParams {
  message: string;
  sessionId: string;
  language: ChatLanguage;
  history?: ChatMessage[];
  settings: AiSettings;
  voiceMode?: boolean;
  signal?: AbortSignal;
}

export interface AskAiResult {
  reply: string;
  isCrisis?: boolean;
  model?: string;
}

/**
 * Secure backend-only AI client.
 * Browser NEVER holds or transmits any Google Gemini API key.
 */
export async function askAureviaAI({
  message,
  sessionId,
  language,
  settings,
  voiceMode = false,
  signal,
}: AskAiParams): Promise<AskAiResult> {
  const baseUrl = getActiveBackendUrl(settings);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, sessionId, language, voiceMode }),
      signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    throw new Error(
      `Could not reach the AUREVIA backend (${baseUrl || 'http://localhost:3001'}). Make sure node backend/server.js is running.`,
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.offline || data.error || !data.reply) {
    throw new Error(
      data.offlineMessage || data.error || 'AUREVIA could not respond right now. Please tap Retry.',
    );
  }

  return {
    reply: data.reply,
    isCrisis: Boolean(data.isCrisis),
    model: data.model,
  };
}
