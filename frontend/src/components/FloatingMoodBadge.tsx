import { GeminiSparkIcon } from './MoodPopupModal';
import type { MoodEntry } from '../types';

interface FloatingMoodBadgeProps {
  visible: boolean;
  currentMood: MoodEntry | null;
  nudgeMessage: string | null;
  isSpinning: boolean;
  accentHex?: string;
  onClick: () => void;
}

/**
 * Always-visible bottom-left AUREVIA + Gemini icon with an elevated 3D glossy
 * Mood Sphere floating slightly ABOVE it (outside the icon circle).
 * - Pops/scales up gently on mode entry/exit with a Hinglish nudge (never interrupts!).
 * - When clicked, the 3D Mood Sphere continuously rotates smoothly in 3D space!
 * - Uses z-index: 85 so it stays clearly visible even OVER the Mood Check-In modal!
 */
export function FloatingMoodBadge({
  visible,
  currentMood,
  nudgeMessage,
  isSpinning,
  accentHex = '#A78BFA',
  onClick,
}: FloatingMoodBadgeProps) {
  if (!visible) return null;

  const isPopped = Boolean(nudgeMessage);

  return (
    <div
      className="fixed bottom-[calc(4.15rem+env(safe-area-inset-bottom))] left-3 md:bottom-4 md:left-4 flex flex-col items-start gap-1.5 md:gap-2 select-none"
      style={{ zIndex: 85 }}
    >
      {/* Elevated Floating 3D Mood Sphere (separate & ABOVE the Gemini icon!) */}
      <button
        type="button"
        onClick={onClick}
        aria-label="Open mood selector"
        className={`relative ml-1.5 md:ml-3 flex flex-col items-center cursor-pointer focus:outline-none transition-transform duration-300 ${
          isPopped ? 'scale-110 md:scale-118 -translate-y-1' : 'hover:scale-110'
        }`}
      >
        {/* Outer atmospheric halo when nudging or spinning */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1.5 md:-inset-2 rounded-full blur-md transition-opacity duration-500 ${
            isPopped || isSpinning ? 'opacity-85' : 'opacity-35'
          }`}
          style={{ background: `radial-gradient(circle, ${accentHex}90, transparent 72%)` }}
        />

        {/* True 3D glossy glass sphere (compact on phones, full on laptop!) */}
        <span
          className={`relative flex items-center justify-center rounded-full ${
            isPopped ? 'h-11 w-11 md:h-14 md:w-14' : 'h-10 w-10 md:h-12 md:w-12'
          } ${isSpinning ? 'animate-mood-sphere-spin' : ''}`}
          style={{
            background: `radial-gradient(circle at 30% 24%, rgba(255,255,255,0.68) 0%, ${accentHex}40 24%, rgba(20, 32, 58, 0.92) 64%, rgba(6, 10, 22, 0.98) 100%)`,
            boxShadow: `
              inset -6px -8px 14px rgba(0, 0, 0, 0.65),
              inset 4px 4px 10px rgba(255, 255, 255, 0.35),
              0 10px 26px -4px ${accentHex}85,
              0 2px 6px rgba(0, 0, 0, 0.6)
            `,
            border: `1px solid rgba(255,255,255,0.28)`,
          }}
        >
          {/* Specular lens highlight arc */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1.5 top-1 md:left-2 md:top-1.5 h-2.5 w-3.5 md:h-3 md:w-4 rounded-full bg-white/45 blur-[2px] -rotate-25"
          />
          <span
            className={`relative leading-none ${isPopped ? 'text-[22px] md:text-[27px]' : 'text-[19px] md:text-[23px]'}`}
            role="img"
            aria-label={currentMood?.label || 'Current mood'}
          >
            {currentMood?.emoji || '🙂'}
          </span>
        </span>
      </button>

      {/* Main Gemini + AUREVIA Mood Pill (compact on mobile so screen stays open!) */}
      <button
        type="button"
        onClick={onClick}
        aria-label="Check or update your current mood"
        className={`group flex items-center gap-2 md:gap-2.5 rounded-2xl border backdrop-blur-xl text-left cursor-pointer transition-all duration-300 ${
          isPopped
            ? 'animate-nudge-pop max-w-[calc(100vw-2rem)] border-[#F5C451] bg-[#0E1626]/98 px-3 py-2 md:px-4 md:py-2.5 shadow-[0_18px_46px_-8px_rgba(245,196,81,0.45)]'
            : 'border-white/18 bg-[#0E1626]/92 px-2 py-1.5 md:px-3.5 md:py-2 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.72)] hover:border-[#F5C451]/65 hover:-translate-y-0.5'
        }`}
      >
        <span className="flex h-6 w-6 md:h-8 md:w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#070C17] shadow-inner">
          <GeminiSparkIcon className="h-3.5 w-3.5 md:h-4.5 md:w-4.5" />
        </span>

        <span className={`${isPopped ? 'flex' : 'hidden md:flex'} flex-col leading-tight pr-1`}>
          <span className="flex items-center gap-1.5 text-[9.5px] md:text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#F5C451]">
            <span>AUREVIA</span>
            {currentMood && (
              <span className="text-purple-200 font-semibold normal-case tracking-normal">
                • {currentMood.label}
              </span>
            )}
          </span>
          <span
            className={`mt-0.5 font-medium transition-colors ${
              isPopped ? 'text-[11px] md:text-[12.5px] font-semibold text-white' : 'text-[11px] text-slate-200 group-hover:text-white'
            }`}
          >
            {nudgeMessage || 'Ab tumhara mood kaisa hai?'}
          </span>
        </span>
      </button>
    </div>
  );
}
