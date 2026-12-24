import { X, ArrowRight } from 'lucide-react';
import { MOOD_OPTIONS, type MoodOption } from '../data/aureviaContent';
import type { MoodEntry } from '../types';

export type MoodPopupContext = 'welcome' | 'before-mode' | 'after-mode' | 'manual';

interface MoodPopupModalProps {
  open: boolean;
  context: MoodPopupContext;
  modeName: string;
  beforeMood?: MoodEntry | null;
  onSelect: (mood: MoodOption) => void;
  onSkip: () => void;
}

/** Crisp 4-point Gemini-inspired sparkle logo */
export function GeminiSparkIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="gemSparkGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#F5C451" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C12.7 7.6 16.4 11.3 22 12C16.4 12.7 12.7 16.4 12 22C11.3 16.4 7.6 12.7 2 12C7.6 11.3 11.3 7.6 12 2Z"
        fill="url(#gemSparkGrad)"
      />
    </svg>
  );
}

/**
 * Reusable 10-Emoji Mood Check-In Popup shown on:
 *  - Website open (after ENTER crack)
 *  - Entering any mode (Chat, Clarity, Voice, etc.)
 *  - Exiting any mode (shows Before -> After mood sequence!)
 *  - Clicking the persistent floating Mood Badge anytime
 */
export function MoodPopupModal({
  open,
  context,
  modeName,
  beforeMood,
  onSelect,
  onSkip,
}: MoodPopupModalProps) {
  if (!open) return null;

  const title =
    context === 'welcome'
      ? 'Abhi tumhara mood kaisa hai?'
      : context === 'before-mode'
        ? `${modeName} se pehle — mood kaisa hai?`
        : context === 'after-mode'
          ? `${modeName} ke baad ab tumhara mood kaisa hua?`
          : 'Ab tumhara mood kaisa hai?';

  const subtitle =
    context === 'welcome'
      ? 'Start karne se pehle ek emoji select karo — taaki hum baad mein fark dekh sakein.'
      : context === 'before-mode'
        ? 'Select your current mood expression before starting this session.'
        : context === 'after-mode'
          ? 'Notice if anything shifted — even a small change matters.'
          : 'Apna current expression choose karo — yeh sirf aapke device par save hota hai.';

  const badge =
    context === 'after-mode'
      ? 'POST-MODE MOOD CHECK'
      : context === 'before-mode'
        ? 'BEFORE STARTING'
        : 'INSTANT MOOD CHECK-IN';

  return (
    <div
      data-lenis-prevent
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5"
    >
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onSkip} />

      <div
        data-lenis-prevent
        className="relative z-10 flex w-full max-w-2xl max-h-[90vh] flex-col overflow-hidden rounded-3xl border border-[#A78BFA]/35 bg-[#0E1626] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.85)]"
      >
        {/* Fixed Header */}
        <div className="relative shrink-0 border-b border-white/10 px-5 sm:px-7 pt-5 pb-4 text-center">
          <button
            type="button"
            onClick={onSkip}
            aria-label="Skip mood check-in"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#131D31] text-slate-300 hover:border-[#F5C451] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C451]/30 bg-white/6 px-3.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.16em] text-[#F5C451] uppercase shadow-sm">
            <GeminiSparkIcon className="h-4 w-4" />
            <span>AUREVIA • {badge}</span>
          </div>

          <h2 className="mt-2.5 font-display text-xl sm:text-2xl font-extrabold text-white pr-6 sm:pr-0">
            {title}
          </h2>
          <p className="mt-1 text-xs text-slate-300">{subtitle}</p>

          {/* Before -> After visual comparison strip on closing a mode */}
          {context === 'after-mode' && beforeMood && (
            <div className="mt-3 inline-flex items-center gap-2.5 rounded-full border border-[#A78BFA]/35 bg-[#A78BFA]/12 px-4 py-1.5 text-xs text-purple-100">
              <span>
                Pehle: <strong>{beforeMood.emoji} {beforeMood.label}</strong>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#F5C451]" />
              <span className="text-[#F5C451] font-semibold">Ab? Select below</span>
            </div>
          )}
        </div>

        {/* Scrollable 10-Emoji Grid with Names & Meanings */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-5"
        >
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => onSelect(m)}
                className="group flex flex-col items-center justify-center rounded-2xl border border-white/12 bg-[#131D31]/90 p-3 text-center transition-all duration-200 hover:-translate-y-1 hover:bg-[#192640] cursor-pointer"
                style={{
                  boxShadow: '0 6px 20px -12px rgba(0,0,0,0.65)',
                }}
              >
                <span
                  className="text-3xl sm:text-[34px] leading-none transition-transform duration-200 group-hover:scale-115"
                  role="img"
                  aria-label={m.label}
                >
                  {m.emoji}
                </span>
                <span
                  className="mt-2 text-xs font-extrabold tracking-tight text-white group-hover:text-[#F5C451] transition-colors"
                  style={{ color: undefined }}
                >
                  {m.label}
                </span>
                <span className="mt-0.5 text-[10px] leading-tight text-slate-400 group-hover:text-slate-200">
                  {m.meaning}
                </span>
                <span
                  className="mt-2 h-0.5 w-6 rounded-full opacity-55 group-hover:w-10 group-hover:opacity-100 transition-all"
                  style={{ backgroundColor: m.color }}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Sticky subtle Skip Footer */}
        <div className="shrink-0 flex items-center justify-between border-t border-white/10 bg-[#0B1221] px-5 sm:px-7 py-3 text-[11px] text-slate-400">
          <span>Saved privately on your device only</span>
          <button
            type="button"
            onClick={onSkip}
            className="font-semibold text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
          >
            {context === 'before-mode' ? 'Skip & Open' : 'Skip for now'}
          </button>
        </div>
      </div>
    </div>
  );
}
