import { useEffect, useRef } from 'react';

/**
 * Hardware-accelerated Golden Honeycomb cursor lure (desktop fine-pointer only).
 * Tracks the mouse 1:1 via direct DOM transform (zero React re-renders, zero lag)
 * so the dense single-file column of insects has a tangible target to chase & feed on.
 */
export function HoneycombCursor() {
  const rootRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    const inner = innerRef.current;
    if (!el || !inner) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    let visible = false;
    let hovering = false;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (!visible) {
        visible = true;
        el.style.opacity = '1';
      }
      el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;

      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest('button, a, input, textarea, select, [role="button"], .cursor-pointer'),
      );
      if (isInteractive !== hovering) {
        hovering = isInteractive;
        inner.style.transform = hovering ? 'translate(-50%, -50%) scale(1.18) rotate(12deg)' : 'translate(-50%, -50%) scale(1) rotate(0deg)';
      }
    };

    const onLeave = () => {
      visible = false;
      el.style.opacity = '0';
    };

    const onDown = () => {
      inner.style.transform = 'translate(-50%, -50%) scale(0.88) rotate(-8deg)';
    };

    const onUp = () => {
      inner.style.transform = hovering
        ? 'translate(-50%, -50%) scale(1.18) rotate(12deg)'
        : 'translate(-50%, -50%) scale(1) rotate(0deg)';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-50 hidden md:block transition-opacity duration-200 will-change-transform"
      style={{ opacity: 0 }}
    >
      <div
        ref={innerRef}
        className="transition-transform duration-150 ease-out"
        style={{ transform: 'translate(-50%, -50%) scale(1)' }}
      >
        {/* Warm glowing honey aura visible on dark obsidian background */}
        <span
          className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(245,196,81,0.58) 0%, rgba(245,196,81,0.18) 52%, transparent 78%)',
          }}
        />
        {/* Crisp 7-cell Golden Honeycomb cluster outlined in Deep Obsidian (#0B1221) */}
        <svg
          width="32"
          height="32"
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ filter: 'drop-shadow(0 0 8px rgba(245,196,81,0.65))' }}
        >
          {/* Outer 6 honeycomb cells */}
          <polygon points="18,4 23,7 23,12.5 18,15.5 13,12.5 13,7" fill="#E3A420" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
          <polygon points="23,12.5 28,9.5 32.5,12.5 32.5,18 28,21 23,18" fill="#F5C451" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
          <polygon points="23,18 28,21 28,26.5 23,29.5 18,26.5 18,21" fill="#C98614" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
          <polygon points="13,18 18,21 18,26.5 13,29.5 8,26.5 8,21" fill="#E3A420" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
          <polygon points="8,12.5 13,9.5 13,15.5 8,18.5 3.5,15.5 3.5,12.5" fill="#C98614" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
          {/* Center glowing honey-filled cell */}
          <polygon points="18,12 23,15 23,21 18,24 13,21 13,15" fill="#F5C451" stroke="#0B1221" strokeWidth="1.35" strokeLinejoin="round" />
          {/* Specular honey droplet highlight */}
          <ellipse cx="16.8" cy="16.2" rx="2.4" ry="1.3" transform="rotate(-24 16.8 16.2)" fill="#FFF7D6" opacity="0.92" />
          <circle cx="20.4" cy="19.8" r="1.0" fill="#FFF7D6" opacity="0.7" />
        </svg>
      </div>
    </div>
  );
}
