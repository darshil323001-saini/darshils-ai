// Safe storage & AbortController timeout helpers for older Android WebView,
// iOS Safari Private Mode, and restricted embedded browsers.

const memoryLocal = new Map<string, string>();
const memorySession = new Map<string, string>();

function getStore(kind: 'local' | 'session'): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    const store = kind === 'local' ? window.localStorage : window.sessionStorage;
    // Probe access in case browser exposes property getter that throws SecurityError
    return store || null;
  } catch {
    return null;
  }
}

export function safeGetItem(key: string, kind: 'local' | 'session' = 'local'): string | null {
  const mem = kind === 'local' ? memoryLocal : memorySession;
  try {
    const store = getStore(kind);
    if (store) return store.getItem(key);
  } catch {
    // Fallback to in-memory map when storage is blocked
  }
  return mem.has(key) ? (mem.get(key) as string) : null;
}

export function safeSetItem(key: string, value: string, kind: 'local' | 'session' = 'local'): void {
  const mem = kind === 'local' ? memoryLocal : memorySession;
  mem.set(key, value);
  try {
    const store = getStore(kind);
    if (store) store.setItem(key, value);
  } catch {
    // Ignore SecurityError / QuotaExceededError in WebView or Private Mode
  }
}

export function safeRemoveItem(key: string, kind: 'local' | 'session' = 'local'): void {
  const mem = kind === 'local' ? memoryLocal : memorySession;
  mem.delete(key);
  try {
    const store = getStore(kind);
    if (store) store.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

/**
 * Fetches with a timeout using standard AbortController instead of AbortSignal.timeout(),
 * which throws TypeError on iOS Safari < 16.0 and Android WebView < 103.
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 12000,
): Promise<Response> {
  if (typeof AbortController === 'undefined') {
    return fetch(url, init);
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => {
    try {
      controller.abort();
    } catch {
      // ignore
    }
  }, timeoutMs);

  const externalSignal = init.signal;
  const onExternalAbort = () => {
    try {
      controller.abort();
    } catch {
      // ignore
    }
  };
  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else if (typeof externalSignal.addEventListener === 'function') {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
    if (externalSignal && typeof externalSignal.removeEventListener === 'function') {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/** Checks if WebGL + instanced rendering can run safely without leaking a context */
export function isWebGLAvailable(): boolean {
  try {
    if (typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', { alpha: true, failIfMajorPerformanceCaveat: false });
    if (gl2) {
      try {
        (gl2 as WebGL2RenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // ignore
      }
      return true;
    }
    const gl1 = (canvas.getContext('webgl', { alpha: true, failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl1) return false;
    const hasInstancing = Boolean(gl1.getExtension('ANGLE_instanced_arrays'));
    try {
      gl1.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // ignore
    }
    return hasInstancing;
  } catch {
    return false;
  }
}
