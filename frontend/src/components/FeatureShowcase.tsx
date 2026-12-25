import { useEffect, useRef, useState } from 'react';
import {
  MessageSquare,
  Sparkles,
  Wind,
  Waves,
  Smile,
  Sprout,
  Mic,
  ShieldCheck,
  Music2,
  Swords,
  ArrowRight,
  ArrowUpRight,
} from 'lucide-react';
import { ALL_FEATURES, SANCTUARIES, type FeatureHighlight } from '../data/aureviaContent';
import type { SanctuaryItem, WellnessTab } from '../types';

interface FeatureShowcaseProps {
  activeSanctuary: SanctuaryItem;
  onSelectSanctuary: (item: SanctuaryItem) => void;
  onOpenSanctuary: (item: SanctuaryItem) => void;
  onOpenFeature: (feat: FeatureHighlight) => void;
  onFeatureAccent?: (hex: string) => void;
  onNavigate: (sectionId: string, tab?: WellnessTab) => void;
}

const ICON_MAP = {
  message: MessageSquare,
  sparkles: Sparkles,
  wind: Wind,
  waves: Waves,
  smile: Smile,
  sprout: Sprout,
  mic: Mic,
  shield: ShieldCheck,
  swords: Swords,
};

const FEATURE_ICONS = [
  Smile,         // 01 Mood Check-In & Trends (TOP!)
  MessageSquare, // 02 AI Chat Sanctuary
  Sparkles,      // 03 4-Step Clarity Cave
  Waves,         // 04 Frequency Lake
  Wind,          // 05 Breathe & 3-2-1 Ground
  Sprout,        // 06 Zero-Guilt Daily Habits
  Mic,           // 07 Unfiltered Voice Mode
  Music2,        // 08 Ambient Music Engine
  Swords,        // 09 Fight with Enemy (Manhoos)
  ShieldCheck,   // 10 Privacy & 24/7 Safety
];

const FEATURE_HIGHLIGHTS: string[][] = [
  ['Check Before & After Chat', 'Live Swarm Color Shift', '100% Private Local Log'],
  ['Hindi • Hinglish • English', 'Natural Indian Neural Voice', 'Local Private History'],
  ['Situation → Thought → Step', 'CBT-Inspired Reframing', 'Sends Directly to Chat'],
  ['12 Tesla Binaural Beats', 'Rain • Ocean • Brown Noise', 'Offline Web Audio Synth'],
  ['4-6 / 4-4-6 / Box Pacing', '3-2-1 Sensory Grounding', 'Works 100% Offline'],
  ['Gentle Daily Intentions', 'Zero Streak Pressure', 'Animated Progress Ring'],
  ['Live Mic Reflection', 'Ocean Ripple Visualizer', 'Natural Spoken Replies'],
  ['Lydian Pad & Felt Piano', '6 Hz Theta • Ocean Waves', 'Auto-Ducks During Speech'],
  ['Hamari Musibat Custom Name', '4 Weapons • 2 Parallax Arenas', 'Safe Playful Anger Release'],
  ['No Login Required', 'One-Click JSON Export', '112 • Tele-MANAS 14416'],
];

export function FeatureShowcase({
  activeSanctuary,
  onSelectSanctuary,
  onOpenSanctuary,
  onOpenFeature,
  onFeatureAccent,
  onNavigate,
}: FeatureShowcaseProps) {
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [showTracker, setShowTracker] = useState(false);

  const chaptersWrapRef = useRef<HTMLDivElement | null>(null);
  const chapterRefs = useRef<Array<HTMLDivElement | null>>([]);
  const onFeatureAccentRef = useRef(onFeatureAccent);
  onFeatureAccentRef.current = onFeatureAccent;

  // Track which feature chapter page (1..10) is active as the user scrolls down
  useEffect(() => {
    const wrap = chaptersWrapRef.current;
    if (!wrap) return;

    const onScroll = () => {
      const r = wrap.getBoundingClientRect();
      const inView = r.top < window.innerHeight * 0.55 && r.bottom > window.innerHeight * 0.28;
      setShowTracker(inView);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.featureIdx);
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestIdx = idx;
          }
        }
        if (bestIdx >= 0) {
          setActiveChapterIdx(bestIdx);
          const hex = ALL_FEATURES[bestIdx]?.badgeColor;
          if (hex) onFeatureAccentRef.current?.(hex);
        }
      },
      { threshold: [0.25, 0.45, 0.65], rootMargin: '-12% 0px -18% 0px' },
    );

    chapterRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  const currentFeat = ALL_FEATURES[activeChapterIdx] || ALL_FEATURES[0];
  const CurrentIcon = FEATURE_ICONS[activeChapterIdx] || Sparkles;

  const scrollToChapter = (idx: number) => {
    chapterRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <section
      id="features"
      className="relative flex min-h-screen w-full flex-col justify-center px-3.5 sm:px-8 py-14 sm:py-28"
    >
      {/* STICKY FLOATING TOP FEATURE COUNTER PILL (Counts 1 → 10 automatically while scrolling!) */}
      <div
        aria-live="polite"
        className={`fixed top-[60px] sm:top-[74px] left-1/2 -translate-x-1/2 flex max-w-[calc(100vw-1.5rem)] items-center gap-2 sm:gap-3 rounded-full border bg-[#0B1221]/92 px-3 sm:px-4 py-1.5 sm:py-2 backdrop-blur-xl shadow-2xl transition-all duration-400 ${
          showTracker
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-4 pointer-events-none'
        }`}
        style={{
          zIndex: 28,
          borderColor: `${currentFeat.badgeColor}65`,
          boxShadow: `0 12px 34px -10px ${currentFeat.badgeColor}55`,
        }}
      >
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: `${currentFeat.badgeColor}28`,
            color: currentFeat.badgeColor,
            boxShadow: `0 0 14px ${currentFeat.badgeColor}55`,
          }}
        >
          <CurrentIcon className="h-3.5 w-3.5" />
        </span>

        <div className="flex items-center gap-2 whitespace-nowrap">
          <span
            className="font-mono text-[11px] font-extrabold tracking-[0.14em] tabular-nums"
            style={{ color: currentFeat.badgeColor }}
          >
            FEATURE {activeChapterIdx + 1} / {ALL_FEATURES.length}
          </span>
          <span className="h-3 w-[1px] bg-white/15" />
          <span className="text-xs sm:text-[13px] font-bold text-white max-w-[160px] sm:max-w-none truncate">
            {currentFeat.title}
          </span>
        </div>

        {/* Mini live 1→10 dot strip */}
        <div className="hidden md:flex items-center gap-1 pl-1">
          {ALL_FEATURES.map((f, i) => (
            <button
              key={f.num}
              type="button"
              onClick={() => scrollToChapter(i)}
              aria-label={`Jump to Feature ${i + 1}: ${f.title}`}
              className="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
              style={{
                width: i === activeChapterIdx ? 18 : 6,
                backgroundColor:
                  i === activeChapterIdx
                    ? f.badgeColor
                    : i < activeChapterIdx
                      ? `${f.badgeColor}88`
                      : 'rgba(255,255,255,0.2)',
              }}
            />
          ))}
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl space-y-12 sm:space-y-20">
        {/* Top Split: Side-View WebGL Insect + Selected Sanctuary Spotlight */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 sm:gap-10">
          <div className="lg:col-span-7 flex flex-col items-center">
            <div
              data-swarm-anchor="features"
              className="relative h-[165px] sm:h-[280px] md:h-[340px] w-full max-w-[560px]"
              aria-hidden="true"
            />

            <div
              className="relative z-10 mt-3 sm:mt-5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 max-w-xl"
              role="tablist"
              aria-label="AUREVIA sanctuaries and tools"
            >
              {SANCTUARIES.map((item) => {
                const Icon = ICON_MAP[item.icon];
                const isActive = item.id === activeSanctuary.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectSanctuary(item)}
                    className={`group flex flex-col items-center gap-1 sm:gap-1.5 rounded-xl sm:rounded-2xl border px-2 py-1.5 sm:px-3 sm:py-2.5 w-[60px] sm:w-[68px] transition-all duration-250 cursor-pointer ${
                      isActive
                        ? 'bg-[#131D31] -translate-y-0.5 sm:-translate-y-1 scale-105'
                        : 'bg-[#0E1626]/85 border-white/12 hover:bg-[#131D31] hover:border-white/30'
                    }`}
                    style={{
                      borderColor: isActive ? item.accentHex : undefined,
                      boxShadow: isActive ? `0 10px 28px -6px ${item.accentHex}85` : undefined,
                    }}
                  >
                    <span
                      className="flex h-6.5 w-6.5 sm:h-8 sm:w-8 items-center justify-center rounded-lg sm:rounded-xl transition-all"
                      style={{
                        backgroundColor: `${item.accentHex}${isActive ? '33' : '1A'}`,
                        color: item.accentHex,
                        boxShadow: isActive ? `0 0 18px ${item.accentHex}55` : undefined,
                      }}
                    >
                      <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </span>
                    <span
                      className={`text-[9px] sm:text-[10px] font-bold tracking-[-0.01em] leading-none truncate max-w-full ${
                        isActive ? 'text-white' : 'text-slate-300 group-hover:text-white'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 relative z-10 flex flex-col items-start">
            <span
              className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] uppercase transition-colors duration-300"
              style={{ color: activeSanctuary.accentHex }}
            >
              <span
                className="h-2 w-2 rounded-full transition-colors duration-300"
                style={{
                  backgroundColor: activeSanctuary.accentHex,
                  boxShadow: `0 0 12px ${activeSanctuary.accentHex}`,
                }}
              />
              {activeSanctuary.zone}
            </span>

            <h2 className="mt-3 font-display text-3xl sm:text-4xl md:text-5xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
              {activeSanctuary.title}
            </h2>

            <div className="mt-5 w-full rounded-2xl border border-white/10 bg-[#0E1626]/90 p-5 sm:p-6 shadow-xl">
              <p className="text-sm sm:text-[15px] leading-relaxed text-slate-300">
                {activeSanctuary.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full border border-white/10 bg-[#131D31] px-2.5 py-1 text-slate-200">
                  Anonymous
                </span>
                <span className="rounded-full border border-white/10 bg-[#131D31] px-2.5 py-1 text-sky-300">
                  Local-First Privacy
                </span>
                <span className="rounded-full border border-white/10 bg-[#131D31] px-2.5 py-1 text-[#F5C451]">
                  EN • Hinglish • हिंदी
                </span>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenSanctuary(activeSanctuary)}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-[#070C17] shadow-lg transition-all active:scale-[0.98] cursor-pointer"
                style={{
                  backgroundColor: activeSanctuary.accentHex,
                  boxShadow: `0 10px 26px -10px ${activeSanctuary.accentHex}90`,
                }}
              >
                {activeSanctuary.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('showcase', 'frequency')}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0E1626]/85 px-6 py-3 text-sm font-semibold text-white hover:border-[#F5C451]/60 hover:text-[#F5C451] transition-colors cursor-pointer"
              >
                Offline Calm Tools
              </button>
            </div>
          </div>
        </div>

        {/* ALL 10 FEATURES — Upgraded Luminous Icon Bento Grid (still clickable!) */}
        <div className="relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.22em] text-[#F5C451] uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451] shadow-[0_0_8px_#F5C451]" />
                COMPLETE FEATURE MAP
              </span>
              <h3 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] text-white">
                Everything inside <span className="text-[#F5C451]">AUREVIA</span> — {ALL_FEATURES.length} live experiences
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 max-w-sm">
              Click any card to launch it instantly — or scroll below to walk through Feature 1 → {ALL_FEATURES.length} automatically.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {ALL_FEATURES.map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx] || Sparkles;
              return (
                <button
                  key={feat.num}
                  type="button"
                  onClick={() => onOpenFeature(feat)}
                  className="group relative flex flex-col justify-between rounded-2xl border border-white/12 bg-[#0E1626]/92 p-3 sm:p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:bg-[#131D31] cursor-pointer overflow-hidden"
                  style={{
                    boxShadow: `0 10px 30px -16px rgba(0,0,0,0.7)`,
                  }}
                >
                  {/* Soft ambient glow corner */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 sm:h-28 sm:w-28 rounded-full opacity-15 group-hover:opacity-35 blur-2xl transition-opacity duration-300"
                    style={{ backgroundColor: feat.badgeColor }}
                  />

                  <div className="relative z-10">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        {/* Highlighted Luminous Icon Medallion */}
                        <span
                          className="flex h-8 w-8 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-lg sm:rounded-xl border transition-transform duration-300 group-hover:scale-110"
                          style={{
                            backgroundColor: `${feat.badgeColor}22`,
                            borderColor: `${feat.badgeColor}55`,
                            color: feat.badgeColor,
                            boxShadow: `0 0 22px -4px ${feat.badgeColor}65`,
                          }}
                        >
                          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                        </span>

                        <div className="min-w-0">
                          <div className="font-mono text-[9px] sm:text-[10px] font-bold text-slate-400 tracking-[0.12em] tabular-nums">
                            #{feat.num}
                          </div>
                          <span
                            className="hidden sm:inline-block mt-0.5 rounded-full px-2 py-0.5 text-[9.5px] font-bold tracking-[0.12em]"
                            style={{
                              backgroundColor: `${feat.badgeColor}20`,
                              color: feat.badgeColor,
                              border: `1px solid ${feat.badgeColor}45`,
                            }}
                          >
                            {feat.badge}
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-500 group-hover:text-[#F5C451] transition-colors shrink-0" />
                    </div>

                    <h4 className="mt-2.5 sm:mt-4 font-display text-xs sm:text-lg font-bold leading-snug text-white group-hover:text-[#F5C451] transition-colors">
                      {feat.title}
                    </h4>
                    <p className="mt-1 sm:mt-1.5 text-[10px] sm:text-[13px] font-medium text-slate-200/90 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
                      {feat.summary}
                    </p>
                    <p className="hidden sm:block mt-1 text-xs text-slate-400 leading-relaxed">{feat.detail}</p>
                  </div>

                  <span
                    className="relative z-10 mt-3 sm:mt-4 block h-[2px] sm:h-[2.5px] w-8 sm:w-12 rounded-full opacity-80 group-hover:w-full transition-all duration-300"
                    style={{ backgroundColor: feat.badgeColor }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* SCROLL-ACTIVATED FULL FEATURE PAGES (Compact cards on phones, cinematic chapters on laptop!) */}
        <div ref={chaptersWrapRef} className="relative z-10 space-y-4 sm:space-y-8 lg:space-y-12 pt-4 sm:pt-10">
          {ALL_FEATURES.map((feat, idx) => {
            const Icon = FEATURE_ICONS[idx] || Sparkles;
            const isCurrent = idx === activeChapterIdx;
            const reverse = idx % 2 === 1;
            const bullets = FEATURE_HIGHLIGHTS[idx] || [];

            return (
              <article
                key={`chapter-${feat.num}`}
                data-feature-idx={idx}
                ref={(el: HTMLDivElement | null) => {
                  chapterRefs.current[idx] = el;
                }}
                className={`relative overflow-hidden rounded-2xl sm:rounded-[2rem] border p-4 sm:p-10 lg:p-14 transition-all duration-500 lg:min-h-[54vh] flex items-center ${
                  isCurrent
                    ? 'opacity-100 scale-100 bg-[#0E1626]/95'
                    : 'opacity-80 lg:opacity-72 lg:scale-[0.985] bg-[#0B1221]/82'
                }`}
                style={{
                  borderColor: isCurrent ? `${feat.badgeColor}75` : 'rgba(255,255,255,0.1)',
                  boxShadow: isCurrent
                    ? `0 28px 80px -24px ${feat.badgeColor}48, inset 0 1px 0 ${feat.badgeColor}35`
                    : '0 20px 50px -24px rgba(0,0,0,0.6)',
                }}
              >
                {/* Giant watermark feature number */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-4 bottom-0 font-display text-[76px] sm:text-[140px] lg:text-[190px] font-black leading-none select-none opacity-[0.06] tabular-nums"
                  style={{ color: feat.badgeColor }}
                >
                  {feat.num}
                </span>

                {/* Soft radial aura */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-24 h-52 w-52 sm:h-72 sm:w-72 rounded-full blur-3xl transition-opacity duration-500 ${
                    reverse ? '-left-16' : '-right-16'
                  } ${isCurrent ? 'opacity-28' : 'opacity-10'}`}
                  style={{ backgroundColor: feat.badgeColor }}
                />

                <div
                  className={`relative z-10 grid w-full grid-cols-1 lg:grid-cols-12 items-center gap-4 sm:gap-8 lg:gap-12 ${
                    reverse ? 'lg:flex-row-reverse' : ''
                  }`}
                >
                  {/* Luminous Icon Medallion (sleek & compact on mobile, oversized on laptop!) */}
                  <div
                    className={`lg:col-span-5 flex items-center justify-start lg:justify-center ${
                      reverse ? 'lg:order-2' : 'lg:order-1'
                    }`}
                  >
                    <div className="relative flex h-16 w-16 sm:h-40 sm:w-40 lg:h-56 lg:w-56 items-center justify-center shrink-0">
                      <span
                        className={`hidden sm:block absolute inset-0 rounded-full border border-dashed ${
                          isCurrent ? 'animate-spin-slow' : ''
                        }`}
                        style={{ borderColor: `${feat.badgeColor}55` }}
                      />
                      <span
                        className="absolute inset-0 sm:inset-5 rounded-2xl sm:rounded-full border"
                        style={{
                          borderColor: `${feat.badgeColor}45`,
                          background: `radial-gradient(circle, ${feat.badgeColor}28 0%, transparent 72%)`,
                        }}
                      />
                      <span
                        className={`relative flex h-12 w-12 sm:h-20 sm:w-20 lg:h-28 lg:w-28 items-center justify-center rounded-2xl sm:rounded-3xl border-2 transition-transform duration-500 ${
                          isCurrent ? 'scale-105' : 'scale-95'
                        }`}
                        style={{
                          backgroundColor: `${feat.badgeColor}24`,
                          borderColor: feat.badgeColor,
                          color: feat.badgeColor,
                          boxShadow: isCurrent
                            ? `0 0 36px ${feat.badgeColor}65`
                            : `0 0 18px ${feat.badgeColor}30`,
                        }}
                      >
                        <Icon className="h-6 w-6 sm:h-10 sm:w-10 lg:h-14 lg:w-14" />
                      </span>
                      <span
                        className="hidden sm:inline-block absolute -bottom-1 rounded-full px-3 py-1 font-mono text-[11px] font-extrabold tracking-[0.16em] text-[#070C17]"
                        style={{ backgroundColor: feat.badgeColor }}
                      >
                        {feat.num} / {String(ALL_FEATURES.length).padStart(2, '0')}
                      </span>
                    </div>
                  </div>

                  {/* Feature Chapter Content */}
                  <div
                    className={`lg:col-span-7 flex flex-col items-start ${
                      reverse ? 'lg:order-1' : 'lg:order-2'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full px-2.5 sm:px-3.5 py-0.5 sm:py-1 font-mono text-[9.5px] sm:text-[11px] font-extrabold tracking-[0.14em] uppercase"
                        style={{
                          backgroundColor: `${feat.badgeColor}22`,
                          color: feat.badgeColor,
                          border: `1px solid ${feat.badgeColor}55`,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: feat.badgeColor,
                            boxShadow: `0 0 8px ${feat.badgeColor}`,
                          }}
                        />
                        FEATURE {idx + 1} / {ALL_FEATURES.length} • {feat.badge}
                      </span>
                    </div>

                    <h3 className="mt-2.5 sm:mt-4 font-display text-xl sm:text-4xl md:text-5xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
                      {feat.title}
                    </h3>

                    <p className="mt-2 sm:mt-4 text-xs sm:text-lg font-medium text-slate-200 leading-relaxed max-w-xl">
                      {feat.summary}
                    </p>
                    <p className="hidden sm:block mt-2 text-sm text-slate-400 leading-relaxed max-w-xl">
                      {feat.detail}
                    </p>

                    <div className="mt-3 sm:mt-6 flex flex-wrap gap-1.5 sm:gap-2">
                      {bullets.map((b) => (
                        <span
                          key={b}
                          className="rounded-full border border-white/12 bg-white/5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium text-slate-200"
                        >
                          {b}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenFeature(feat)}
                      className="mt-4 sm:mt-8 inline-flex items-center gap-2 rounded-full px-5 sm:px-7 py-2.5 sm:py-3.5 text-xs sm:text-sm font-bold text-[#070C17] transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: feat.badgeColor,
                        boxShadow: `0 12px 28px -8px ${feat.badgeColor}85`,
                      }}
                    >
                      Open {feat.title}
                      <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
