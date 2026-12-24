import { useEffect, useRef } from 'react';
import { SwarmEngine } from '../engine/SwarmEngine';
import type { SwarmEngineHandle } from '../types';

interface SwarmCanvasProps {
  onEngineReady: (handle: SwarmEngineHandle | null) => void;
}

/**
 * Full-screen fixed WebGL overlay (1:1 DOM viewport pixel mapping).
 * Uses pointer-events: none so all underlying UI remains fully interactive.
 */
export function SwarmCanvas({ onEngineReady }: SwarmCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new SwarmEngine(el);
    onEngineReady(engine);

    return () => {
      onEngineReady(null);
      engine.dispose();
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
