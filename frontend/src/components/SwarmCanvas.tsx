import { useEffect, useRef } from 'react';
import { SwarmEngine } from '../engine/SwarmEngine';
import { isWebGLAvailable } from '../utils/safeStorage';
import type { SwarmEngineHandle } from '../types';

interface SwarmCanvasProps {
  onEngineReady: (handle: SwarmEngineHandle | null) => void;
}

/**
 * Full-screen fixed WebGL overlay (1:1 DOM viewport pixel mapping).
 * Gracefully degrades to no-op on devices where WebGL is disabled/unsupported
 * so the rest of AUREVIA remains 100% usable.
 */
export function SwarmCanvas({ onEngineReady }: SwarmCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!isWebGLAvailable()) {
      onEngineReady(null);
      return;
    }

    let engine: SwarmEngine | null = null;
    try {
      engine = new SwarmEngine(el);
      onEngineReady(engine);
    } catch (err) {
      try {
        console.warn('SwarmCanvas WebGL disabled safely:', err instanceof Error ? err.message : err);
      } catch {
        // ignore
      }
      onEngineReady(null);
      return;
    }

    return () => {
      onEngineReady(null);
      try {
        engine?.dispose();
      } catch {
        // ignore dispose errors on context-lost devices
      }
    };
  }, [onEngineReady]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden"
    />
  );
}
