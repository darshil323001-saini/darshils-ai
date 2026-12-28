import { useEffect, useRef, useState } from 'react';
import { SwarmEngine } from '../engine/SwarmEngine';
import { isWebGLAvailable } from '../utils/safeStorage';
import { FallbackSwarm2D } from './FallbackSwarm2D';
import type { InsectType, SwarmEngineHandle } from '../types';

interface SwarmCanvasProps {
  entered: boolean;
  insectType: InsectType;
  onEngineReady: (handle: SwarmEngineHandle | null) => void;
}

/**
 * Full-screen fixed WebGL overlay (1:1 DOM viewport pixel mapping).
 * Automatically falls back to pure HTML5 Canvas 2D living swarm (FallbackSwarm2D)
 * on devices where WebGL is unavailable, lacks instancing, throws, or loses context —
 * so "AUREVIA" and animated insects are ALWAYS visible on every phone and browser!
 */
export function SwarmCanvas({ entered, insectType, onEngineReady }: SwarmCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [useFallback2D, setUseFallback2D] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || useFallback2D) return;
    if (!isWebGLAvailable()) {
      onEngineReady(null);
      setUseFallback2D(true);
      return;
    }

    let engine: SwarmEngine | null = null;
    try {
      engine = new SwarmEngine(el, () => {
        onEngineReady(null);
        setUseFallback2D(true);
      });
      onEngineReady(engine);
    } catch (err) {
      try {
        console.warn('SwarmCanvas WebGL switching to 2D fallback:', err instanceof Error ? err.message : err);
      } catch {
        // ignore
      }
      onEngineReady(null);
      setUseFallback2D(true);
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
  }, [onEngineReady, useFallback2D]);

  if (useFallback2D) {
    return <FallbackSwarm2D entered={entered} insectType={insectType} />;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 20,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    />
  );
}
