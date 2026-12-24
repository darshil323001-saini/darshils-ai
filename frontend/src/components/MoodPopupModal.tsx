import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  MessageSquare,
  Mic,
  Sparkles,
  Sprout,
  Swords,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { MOOD_OPTIONS, type MoodOption } from '../data/aureviaContent';
import {
  MOOD_PLAYBOOKS,
  type MoodAction,
  type MoodStepIcon,
} from '../data/moodPlaybooks';
import type { MoodEntry } from '../types';

export type MoodPopupContext = 'welcome' | 'before-mode' | 'after-mode' | 'manual';

interface MoodPopupModalProps {
  open: boolean;
  context: MoodPopupContext;
  modeName: string;
  beforeMood?: MoodEntry | null;
  onSelect: (mood: MoodOption) => void;
  onLaunchAction: (action: MoodAction) => void;
  onSkip: () => void;
}

const STEP_ICONS: Record<MoodStepIcon, typeof Wind> = {
  wind: Wind,
  swords: Swords,
  waves: Waves,
  sparkles: Sparkles,
  message: MessageSquare,
  mic: Mic,
  sprout: Sprout,
};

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
 * 10-Emoji Mood Check-In Modal with Science-Backed Adaptive Feature Suggestions.
 * Selecting a mood logs it privately AND reveals a tailored Step 1 -> Step 2 -> Step 3
 * reset sequence so the user gets the exact right AUREVIA feature order for their state
 * (e.g. Angry -> Step 1 Breathe Garden calm-down -> Step 2 Fight with Enemy (Manhoos) -> Step 3 396 Hz).
 */
export function MoodPopupModal({
  open,
  context,
  modeName,
  beforeMood,
  onSelect,
  onLaunchAction,
  onSkip,
}: MoodPopupModalProps) {
  const [pickedMood, setPickedMood] = useState<MoodOption | null>(null);

  useEffect(() => {
    if (!open) setPickedMood(null);
  }, [open]);

  if (!open) return null;

  const playbook = pickedMood ? MOOD_PLAYBOOKS[pickedMood.label] : null;

  const title = pickedMood
    ? `${pickedMood.emoji} ${pickedMood.label} — Best Reset Plan`
    : context === 'welcome'
      ? 'Abhi tumhara mood kaisa hai?'
      : context === 'before-mode'
        ? `${modeName} se pehle — mood kaisa hai?`
        : context === 'after-mode'
          ? `${modeName} ke baad ab tumhara mood kaisa hua?`
          : 'Ab tumhara mood kaisa hai?';

  const subtitle = pickedMood && playbook
    ? playbook.headline
    : context === 'welcome'
      ? 'Apna mood choose karo — hum exact best feature sequence suggest karenge.'
      : context === 'before-mode'
        ? 'Select your current mood expression before starting this session.'
        : context === 'after-mode'
          ? 'Notice if anything shifted — even a small change matters.'
          : 'Apna mood choose karo — hum uske hisaab se best feature suggest karenge.';

  const badge = pickedMood
    ? 'SMART MOOD GUIDANCE'
    : context === 'after-mode'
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
          {pickedMood && (
            <button
              type="button"
              onClick={() => setPickedMood(null)}
              aria-label="Choose another mood"
              className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#131D31] px-2.5 py-1.5 text-[10.5px] font-semibold text-slate-300 hover:border-[#F5C451] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3 w-3" />
              Moods
            </button>
          )}

          <button
            type="button"
            onClick={onSkip}
            aria-label="Close mood check-in"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#131D31] text-slate-300 hover:border-[#F5C451] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div
            className="inline-flex items-center gap-2 rounded-full border bg-white/6 px-3.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.16em] uppercase shadow-sm"
            style={{
              borderColor: pickedMood ? `${pickedMood.color}65` : 'rgba(245,196,81,0.3)',
              color: pickedMood ? pickedMood.color : '#F5C451',
            }}
          >
            <GeminiSparkIcon className="h-4 w-4" />
            <span>AUREVIA • {badge}</span>
          </div>

          <h2 className="mt-2.5 font-display text-xl sm:text-2xl font-extrabold text-white px-6 sm:px-8">
            {title}
          </h2>
          <p className="mt-1 text-xs text-slate-300 max-w-lg mx-auto">{subtitle}</p>

          {!pickedMood && context === 'after-mode' && beforeMood && (
            <div className="mt-3 inline-flex items-center gap-2.5 rounded-full border border-[#A78BFA]/35 bg-[#A78BFA]/12 px-4 py-1.5 text-xs text-purple-100">
              <span>
                Pehle: <strong>{beforeMood.emoji} {beforeMood.label}</strong>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#F5C451]" />
              <span className="text-[#F5C451] font-semibold">Ab? Select below</span>
            </div>
          )}
        </div>

        {/* Scrollable Body: either 10-Emoji Grid OR Tailored 3-Step Feature Sequence */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-5"
        >
          {!pickedMood || !playbook ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => {
                    onSelect(m);
                    setPickedMood(m);
                  }}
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
                  <span className="mt-2 text-xs font-extrabold tracking-tight text-white group-hover:text-[#F5C451] transition-colors">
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
          ) : (
            <div className="space-y-3.5">
              {/* Brief psychology note */}
              <div
                className="rounded-2xl border px-4 py-3 text-[11.5px] leading-relaxed text-slate-200"
                style={{
                  borderColor: `${pickedMood.color}40`,
                  background: `linear-gradient(120deg, ${pickedMood.color}16, rgba(15,23,42,0.75))`,
                }}
              >
                <span className="font-bold text-white">Kyun yeh sequence best hai: </span>
                {playbook.scienceNote}
              </div>

              {/* Ordered Step 1 -> Step 2 -> Step 3 Suggestions */}
              <div className="space-y-2.5">
                {playbook.steps.map((step, idx) => {
                  const Icon = STEP_ICONS[step.icon];
                  const isFirst = idx === 0;
                  return (
                    <div
                      key={step.stage}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 transition-all ${
                        isFirst ? 'bg-[#131D31]' : 'bg-[#10192C]/90'
                      }`}
                      style={{
                        borderColor: isFirst ? `${step.accentHex}75` : 'rgba(255,255,255,0.12)',
                        boxShadow: isFirst ? `0 12px 30px -16px ${step.accentHex}75` : undefined,
                      }}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                          style={{
                            backgroundColor: `${step.accentHex}22`,
                            borderColor: `${step.accentHex}60`,
                            color: step.accentHex,
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <div
                            className="font-mono text-[9.5px] font-extrabold tracking-[0.14em] uppercase"
                            style={{ color: step.accentHex }}
                          >
                            {step.stage}
                          </div>
                          <div className="mt-0.5 font-display text-sm sm:text-[15px] font-extrabold text-white">
                            {step.featureName}
                          </div>
                          <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-300">
                            {step.hint}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onLaunchAction(step.action);
                          onSkip();
                        }}
                        className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-extrabold text-[#070C17] transition-transform hover:scale-[1.03] active:scale-95 cursor-pointer"
                        style={{ backgroundColor: step.accentHex }}
                      >
                        <span>{step.cta}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky subtle Footer */}
        <div className="shrink-0 flex items-center justify-between border-t border-white/10 bg-[#0B1221] px-5 sm:px-7 py-3 text-[11px] text-slate-400">
          <span>
            {pickedMood
              ? `✅ ${pickedMood.emoji} ${pickedMood.label} saved privately`
              : 'Saved privately on your device only'}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="font-semibold text-slate-200 hover:text-[#F5C451] underline underline-offset-4 cursor-pointer"
          >
            {pickedMood ? 'Done (Bas Save Kar Do)' : context === 'before-mode' ? 'Skip & Open' : 'Skip for now'}
          </button>
        </div>
      </div>
    </div>
  );
}
