import { useEffect, useState } from 'react';
import type { InsectType } from '../types';

interface TapRipple {
  id: number;
  x: number;
  y: number;
}

interface MobileInsectDecorProps {
  mode: InsectType;
  visible: boolean;
}

/**
 * Lightweight mobile & tablet decorative insect layer (CSS/SVG, zero heavy canvas overhead).
 * Ensures Android & iPhone users ALWAYS experience living insects, glowing flight paths,
 * and subtle tap ripples weaving alongside every scrolled section — never feeling empty!
 */
export function MobileInsectDecor({ mode, visible }: MobileInsectDecorProps) {
  const [ripples, setRipples] = useState<TapRipple[]>([]);
  const isPlants = mode === 'plants';
  const accent = isPlants ? '#34D399' : '#F5C451';
  const secondary = isPlants ? '#BAE6FD' : '#7DD3FC';

  useEffect(() => {
    if (!visible) return;
    let nextId = 1;
    const onTouch = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const id = nextId++;
      setRipples((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 650);
    };
    window.addEventListener('pointerdown', onTouch, { passive: true });
    return () => window.removeEventListener('pointerdown', onTouch);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[15] overflow-hidden lg:hidden"
    >
      {/* Delicate vertical pheromone / flight path traces framing phone margins */}
      <svg
        className="absolute inset-y-0 left-0 h-full w-10 opacity-30"
        viewBox="0 0 40 800"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M14 0 Q 28 120, 10 240 T 20 500 T 12 800"
          stroke={accent}
          strokeWidth="1"
          strokeDasharray="4 7"
        />
      </svg>
      <svg
        className="absolute inset-y-0 right-0 h-full w-10 opacity-30"
        viewBox="0 0 40 800"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M26 0 Q 10 150, 28 310 T 18 580 T 28 800"
          stroke={secondary}
          strokeWidth="1"
          strokeDasharray="4 7"
        />
      </svg>

      {/* Ambient tiny crawling / fluttering edge companions always present on small screens */}
      <div className="mobile-insect-drift-a absolute left-2 top-[22%] opacity-75">
        {isPlants ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M5 19C7 10 13 5 19 5C19 11 14 17 5 19Z" fill="#34D399" fillOpacity="0.85" />
            <path d="M5 19L16 8" stroke="#D1FAE5" strokeWidth="1.2" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <ellipse cx="12" cy="15" rx="3.2" ry="4.4" fill="#F5C451" />
            <circle cx="12" cy="8.5" r="2.2" fill="#E2E8F0" />
            <path d="M9 11L4 8M15 11L20 8M8.8 14L3.5 14M15.2 14L20.5 14M9.5 17L5 20M14.5 17L19 20" stroke="#F5C451" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        )}
      </div>

      <div className="mobile-insect-drift-b absolute right-2.5 top-[48%] opacity-70">
        {isPlants ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M12 3C12 3 18 10.5 18 15C18 18.3 15.3 21 12 21C8.7 21 6 18.3 6 15C6 10.5 12 3 12 3Z" fill="#BAE6FD" fillOpacity="0.85" />
            <circle cx="10" cy="13.5" r="1.4" fill="#FFFFFF" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="4" fill="#F5C451" opacity="0.4" />
            <circle cx="12" cy="12" r="2.2" fill="#FEF08A" />
            <path d="M12 12L6 8M12 12L18 8" stroke="#93C5FD" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        )}
      </div>

      <div className="mobile-insect-drift-c absolute left-3 top-[74%] opacity-65">
        {isPlants ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M6 18C9 10 13 6 19 6C17 12 12 16 6 18Z" fill="#D97706" fillOpacity="0.85" />
          </svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
            <ellipse cx="12" cy="13" rx="3.8" ry="5" fill="#93B4E8" />
            <path d="M12 8V18M8 10L4 7M16 10L20 7M8 14L4 15M16 14L20 15" stroke="#F5C451" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        )}
      </div>

      {/* Soft twinkling firefly / spore motes along phone margins */}
      <span
        className="mobile-mote-twinkle absolute left-5 top-[34%] h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
      />
      <span
        className="mobile-mote-twinkle-delay absolute right-5 top-[63%] h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: secondary, boxShadow: `0 0 10px ${secondary}` }}
      />
      <span
        className="mobile-mote-twinkle absolute right-4 top-[14%] h-1 w-1 rounded-full"
        style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
      />

      {/* Crisp tactile touch ripples when tapping anywhere on Android / iPhone */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="mobile-tap-ripple absolute rounded-full border"
          style={{
            left: r.x,
            top: r.y,
            borderColor: isPlants ? 'rgba(186,230,253,0.75)' : 'rgba(245,196,81,0.72)',
            boxShadow: isPlants
              ? '0 0 12px rgba(52,211,153,0.45)'
              : '0 0 12px rgba(245,196,81,0.42)',
          }}
        />
      ))}
    </div>
  );
}
