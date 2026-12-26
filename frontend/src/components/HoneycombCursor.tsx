import { useEffect, useRef } from 'react';
import type { InsectType } from '../types';

interface HoneycombCursorProps {
  mode?: InsectType;
}

/**
 * Mode-aware hardware-accelerated cursor lure (desktop fine-pointer only):
 * - Insect modes (ants, beetles, fireflies, bees, mixed): exact original 7-cell
 *   Golden Honeycomb cursor lure so the marching insect column chases & feeds on it.
 * - Plants mode: photorealistic 3D refractive water drop with Fresnel rim lighting,
 *   internal caustic bounce, glossy specular highlights, velocity-based liquid
 *   stretch/tilt, surface-tension wobble, and expanding click ripples.
 *
 * Driven via direct DOM transforms at 60fps with zero React re-renders.
 */
export function HoneycombCursor({ mode = 'ants' }: HoneycombCursorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLSpanElement>(null);
  const isPlants = mode === 'plants';
  const isPlantsRef = useRef(isPlants);
  isPlantsRef.current = isPlants;

  useEffect(() => {
    const root = rootRef.current;
    const inner = innerRef.current;
    if (!root || !inner) return;
    if (window.matchMedia?.('(pointer: coarse)')?.matches) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let visible = false;
    let hovering = false;
    let pressed = false;

    let targetX = -200;
    let targetY = -200;
    let lastX = -200;
    let lastY = -200;
    let smoothVX = 0;
    let smoothVY = 0;
    let scaleCurr = 1;
    let rafId = 0;
    let lastMs = performance.now();
    let elapsed = 0;

    const applyHoneycombTransform = () => {
      if (pressed) {
        inner.style.transform = 'translate(-50%, -50%) scale(0.88) rotate(-8deg)';
      } else if (hovering) {
        inner.style.transform = 'translate(-50%, -50%) scale(1.18) rotate(12deg)';
      } else {
        inner.style.transform = 'translate(-50%, -50%) scale(1) rotate(0deg)';
      }
      if (dropRef.current) dropRef.current.style.transform = 'none';
    };

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.04, (now - lastMs) * 0.001);
      lastMs = now;
      elapsed += dt;

      if (!visible || !isPlantsRef.current) return;

      const instVX = (targetX - lastX) / Math.max(0.008, dt);
      const instVY = (targetY - lastY) / Math.max(0.008, dt);
      lastX = targetX;
      lastY = targetY;

      const velEase = 1 - Math.exp(-14 * dt);
      smoothVX += (Math.max(-900, Math.min(900, instVX)) - smoothVX) * velEase;
      smoothVY += (Math.max(-900, Math.min(900, instVY)) - smoothVY) * velEase;

      const speed = Math.hypot(smoothVX, smoothVY);
      const targetScale = pressed ? 0.84 : hovering ? 1.24 : 1.0;
      scaleCurr += (targetScale - scaleCurr) * (1 - Math.exp(-18 * dt));

      if (reducedMotion) {
        inner.style.transform = `translate(-50%, -50%) scale(${scaleCurr.toFixed(3)})`;
        if (dropRef.current) dropRef.current.style.transform = 'none';
        return;
      }

      const stretch = Math.min(0.16, speed * 0.00019);
      const angleRad = speed > 18 ? Math.atan2(smoothVY, smoothVX) : 0;
      const tiltX = Math.max(-22, Math.min(22, -smoothVY * 0.032));
      const tiltY = Math.max(-22, Math.min(22, smoothVX * 0.032));
      const wobble = 1 + Math.sin(elapsed * 3.1) * 0.025;
      const wobbleY = 1 - Math.sin(elapsed * 3.1) * 0.022;

      const sx = scaleCurr * (1 + stretch) * wobble;
      const sy = scaleCurr * (1 - stretch * 0.65) * wobbleY;

      inner.style.transform = `translate(-50%, -50%) perspective(220px) rotateX(${tiltX.toFixed(
        2,
      )}deg) rotateY(${tiltY.toFixed(2)}deg) rotate(${angleRad.toFixed(3)}rad) scale(${sx.toFixed(
        3,
      )}, ${sy.toFixed(3)}) rotate(${(-angleRad).toFixed(3)}rad)`;

      if (dropRef.current) {
        const specShiftX = Math.max(-2.5, Math.min(2.5, -smoothVX * 0.004));
        const specShiftY = Math.max(-2.5, Math.min(2.5, -smoothVY * 0.004));
        dropRef.current.style.transform = `translate3d(${specShiftX.toFixed(2)}px, ${specShiftY.toFixed(2)}px, 0)`;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        lastX = e.clientX;
        lastY = e.clientY;
        root.style.opacity = '1';
      }
      root.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;

      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest('button, a, input, textarea, select, [role="button"], .cursor-pointer'),
      );
      if (isInteractive !== hovering) {
        hovering = isInteractive;
        if (!isPlantsRef.current) applyHoneycombTransform();
      }
    };

    const onLeave = () => {
      visible = false;
      root.style.opacity = '0';
    };

    const onDown = () => {
      pressed = true;
      if (!isPlantsRef.current) {
        applyHoneycombTransform();
        return;
      }
      const ripple = rippleRef.current;
      if (ripple) {
        ripple.style.transition = 'none';
        ripple.style.opacity = '0.78';
        ripple.style.transform = 'translate(-50%, -50%) scale(0.35)';
        void ripple.offsetWidth;
        ripple.style.transition =
          'transform 460ms cubic-bezier(0.18, 0.72, 0.25, 1), opacity 460ms ease-out';
        ripple.style.transform = 'translate(-50%, -50%) scale(2.35)';
        ripple.style.opacity = '0';
      }
    };

    const onUp = () => {
      pressed = false;
      if (!isPlantsRef.current) applyHoneycombTransform();
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Reset inline transform immediately when switching between Honeycomb and 3D Water Drop
  useEffect(() => {
    if (!isPlants && innerRef.current) {
      innerRef.current.style.transform = 'translate(-50%, -50%) scale(1) rotate(0deg)';
    }
  }, [isPlants]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[999] hidden md:block transition-opacity duration-200 will-change-transform"
      style={{ opacity: 0 }}
    >
      {/* Expanding water-ripple ring (Plants mode only) */}
      {isPlants && (
        <span
          ref={rippleRef}
          className="absolute left-0 top-0 h-11 w-11 rounded-full border border-sky-200/80"
          style={{
            opacity: 0,
            transform: 'translate(-50%, -50%) scale(0.35)',
            boxShadow:
              '0 0 10px rgba(110, 231, 183, 0.45), inset 0 0 8px rgba(186, 230, 253, 0.35)',
          }}
        />
      )}

      {isPlants ? (
        /* Plants Mode: Photorealistic 3D Refractive Water Drop */
        <div
          ref={innerRef}
          className="relative h-[34px] w-[30px] will-change-transform"
          style={{ transform: 'translate(-50%, -50%) scale(1)' }}
        >
          {/* Ambient aquatic-emerald caustic halo */}
          <span
            className="absolute left-1/2 top-[56%] h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[6px]"
            style={{
              background:
                'radial-gradient(circle, rgba(125,211,252,0.52) 0%, rgba(52,211,153,0.24) 48%, transparent 76%)',
            }}
          />

          {/* Subtle magnifying lens backdrop refraction */}
          <span
            className="absolute left-1/2 top-1/2 h-[22px] w-[22px] -translate-x-1/2 -translate-y-[42%] rounded-full"
            style={{
              backdropFilter: 'blur(1.5px) brightness(1.18) saturate(1.25)',
              WebkitBackdropFilter: 'blur(1.5px) brightness(1.18) saturate(1.25)',
            }}
          />

          <div
            ref={dropRef}
            className="relative h-full w-full will-change-transform"
            style={{
              filter:
                'drop-shadow(0 6px 10px rgba(4, 30, 44, 0.55)) drop-shadow(0 0 8px rgba(125, 211, 252, 0.48))',
            }}
          >
            <svg
              width="30"
              height="34"
              viewBox="0 0 40 46"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-full w-full"
            >
              <defs>
                <radialGradient id="dropVolume3D" cx="38%" cy="58%" r="62%" fx="32%" fy="44%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
                  <stop offset="22%" stopColor="#E0F2FE" stopOpacity="0.48" />
                  <stop offset="52%" stopColor="#38BDF8" stopOpacity="0.58" />
                  <stop offset="78%" stopColor="#0284C7" stopOpacity="0.82" />
                  <stop offset="94%" stopColor="#075985" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#0C4A6E" stopOpacity="0.98" />
                </radialGradient>

                <radialGradient id="dropCaustic" cx="62%" cy="80%" r="44%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <stop offset="35%" stopColor="#BAE6FD" stopOpacity="0.72" />
                  <stop offset="72%" stopColor="#38BDF8" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                </radialGradient>

                <linearGradient id="dropFresnel" x1="6" y1="6" x2="34" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <stop offset="28%" stopColor="#BAE6FD" stopOpacity="0.75" />
                  <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.88" />
                </linearGradient>

                <linearGradient id="dropSpec" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                  <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.25" />
                </linearGradient>

                <radialGradient id="dropApexDepth" cx="50%" cy="18%" r="40%">
                  <stop offset="0%" stopColor="#082F49" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#082F49" stopOpacity="0" />
                </radialGradient>

                <clipPath id="dropClip3D">
                  <path d="M20 2.5C20 2.5 5.2 19.6 5.2 29.2C5.2 37.3 11.8 43.5 20 43.5C28.2 43.5 34.8 37.3 34.8 29.2C34.8 19.6 20 2.5 20 2.5Z" />
                </clipPath>
              </defs>

              <path
                d="M20 2.5C20 2.5 5.2 19.6 5.2 29.2C5.2 37.3 11.8 43.5 20 43.5C28.2 43.5 34.8 37.3 34.8 29.2C34.8 19.6 20 2.5 20 2.5Z"
                fill="url(#dropVolume3D)"
              />

              <g clipPath="url(#dropClip3D)">
                <rect x="0" y="0" width="40" height="46" fill="url(#dropApexDepth)" />
                <ellipse cx="23.5" cy="36.2" rx="11.5" ry="6.8" transform="rotate(-12 23.5 36.2)" fill="url(#dropCaustic)" />
                <path
                  d="M10.5 34.5C13.2 39.8 20.6 42.2 27.2 39.2C30.4 37.8 32.3 35.1 33 32C30.8 36.5 26.1 38.8 20.5 38.8C15.9 38.8 12.6 37.1 10.5 34.5Z"
                  fill="#E0F2FE"
                  opacity="0.72"
                />
                <path
                  d="M16.8 10.5C13.2 16.4 8.6 23.4 9.2 29.6C9.5 32.6 10.8 34.4 11.6 33.8C12.3 33.3 11.8 30.8 12.4 27.5C13.3 22.8 16.1 17 18.2 12.2C18.8 10.8 17.6 9.3 16.8 10.5Z"
                  fill="url(#dropSpec)"
                  opacity="0.95"
                />
                <ellipse
                  cx="14.3"
                  cy="24.2"
                  rx="2.6"
                  ry="5.4"
                  transform="rotate(24 14.3 24.2)"
                  fill="#FFFFFF"
                  opacity="0.92"
                />
                <circle cx="24.8" cy="21.5" r="1.45" fill="#FFFFFF" opacity="0.75" />
                <circle cx="17.8" cy="39.4" r="1.1" fill="#FFFFFF" opacity="0.88" />
              </g>

              <path
                d="M20 2.5C20 2.5 5.2 19.6 5.2 29.2C5.2 37.3 11.8 43.5 20 43.5C28.2 43.5 34.8 37.3 34.8 29.2C34.8 19.6 20 2.5 20 2.5Z"
                stroke="url(#dropFresnel)"
                strokeWidth="1.25"
              />
            </svg>
          </div>
        </div>
      ) : (
        /* Insect Modes: Exact original 7-cell Golden Honeycomb cursor lure */
        <div
          ref={innerRef}
          className="transition-transform duration-150 ease-out"
          style={{ transform: 'translate(-50%, -50%) scale(1)' }}
        >
          <span
            className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(245,196,81,0.58) 0%, rgba(245,196,81,0.18) 52%, transparent 78%)',
            }}
          />
          <svg
            width="32"
            height="32"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ filter: 'drop-shadow(0 0 8px rgba(245,196,81,0.65))' }}
          >
            <polygon points="18,4 23,7 23,12.5 18,15.5 13,12.5 13,7" fill="#E3A420" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
            <polygon points="23,12.5 28,9.5 32.5,12.5 32.5,18 28,21 23,18" fill="#F5C451" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
            <polygon points="23,18 28,21 28,26.5 23,29.5 18,26.5 18,21" fill="#C98614" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
            <polygon points="13,18 18,21 18,26.5 13,29.5 8,26.5 8,21" fill="#E3A420" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
            <polygon points="8,12.5 13,9.5 13,15.5 8,18.5 3.5,15.5 3.5,12.5" fill="#C98614" stroke="#0B1221" strokeWidth="1.25" strokeLinejoin="round" />
            <polygon points="18,12 23,15 23,21 18,24 13,21 13,15" fill="#F5C451" stroke="#0B1221" strokeWidth="1.35" strokeLinejoin="round" />
            <ellipse cx="16.8" cy="16.2" rx="2.4" ry="1.3" transform="rotate(-24 16.8 16.2)" fill="#FFF7D6" opacity="0.92" />
            <circle cx="20.4" cy="19.8" r="1.0" fill="#FFF7D6" opacity="0.7" />
          </svg>
        </div>
      )}
    </div>
  );
}
