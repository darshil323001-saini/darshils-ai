import {
  MessageSquare,
  Sparkles,
  Wind,
  Waves,
  Smile,
  Sprout,
  Mic,
  ShieldCheck,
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
};

export function FeatureShowcase({
  activeSanctuary,
  onSelectSanctuary,
  onOpenSanctuary,
  onOpenFeature,
  onNavigate,
}: FeatureShowcaseProps) {
  return (
    <section
      id="features"
      className="relative flex min-h-screen w-full flex-col justify-center px-5 sm:px-8 py-28"
    >
      <div className="mx-auto w-full max-w-7xl space-y-16">
        {/* Top Split: Side-View WebGL Insect + Selected Sanctuary Spotlight */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
          <div className="lg:col-span-7 flex flex-col items-center">
            <div
              data-swarm-anchor="features"
              className="relative h-[240px] sm:h-[300px] md:h-[340px] w-full max-w-[560px]"
              aria-hidden="true"
            />

            <div
              className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 max-w-xl"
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
                    className={`group flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-2.5 sm:w-[64px] transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[#131D31] -translate-y-0.5'
                        : 'bg-[#0E1626]/80 border-white/10 hover:bg-[#131D31] hover:border-white/25'
                    }`}
                    style={{
                      borderColor: isActive ? item.accentHex : undefined,
                      boxShadow: isActive ? `0 8px 24px -8px ${item.accentHex}70` : undefined,
                    }}
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full transition-colors"
                      style={{
                        backgroundColor: isActive ? `${item.accentHex}24` : 'rgba(255,255,255,0.06)',
                        color: isActive ? item.accentHex : '#CBD5E1',
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span
                      className={`text-[10px] font-semibold tracking-[-0.01em] leading-none ${
                        isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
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
                className="h-1.5 w-1.5 rounded-full transition-colors duration-300"
                style={{ backgroundColor: activeSanctuary.accentHex }}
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

        {/* ALL 9 FEATURES — Crystal-Clear Highlighted Dark Bento Grid */}
        <div className="relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <span className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.22em] text-[#F5C451] uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
                COMPLETE FEATURE MAP
              </span>
              <h3 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] text-white">
                Everything inside <span className="text-[#F5C451]">AUREVIA</span> — at a glance
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 max-w-sm">
              Tap any card to jump directly into that tool. Every offline tool works without internet or login.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ALL_FEATURES.map((feat) => (
              <button
                key={feat.num}
                type="button"
                onClick={() => onOpenFeature(feat)}
                className="group relative flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0E1626]/92 p-5 text-left transition-all duration-250 hover:-translate-y-0.5 hover:bg-[#131D31] cursor-pointer"
                style={{
                  boxShadow: '0 8px 30px -16px rgba(0,0,0,0.65)',
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-500 tabular-nums">
                        {feat.num}
                      </span>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em]"
                        style={{
                          backgroundColor: `${feat.badgeColor}1F`,
                          color: feat.badgeColor,
                          border: `1px solid ${feat.badgeColor}45`,
                        }}
                      >
                        {feat.badge}
                      </span>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 group-hover:text-[#F5C451] transition-colors" />
                  </div>

                  <h4 className="mt-3.5 font-display text-base sm:text-lg font-bold text-white group-hover:text-[#F5C451] transition-colors">
                    {feat.title}
                  </h4>
                  <p className="mt-1.5 text-xs sm:text-[13px] font-medium text-slate-200/90 leading-relaxed">
                    {feat.summary}
                  </p>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    {feat.detail}
                  </p>
                </div>

                {/* Bottom subtle colored accent rule */}
                <span
                  className="mt-4 block h-[2px] w-10 rounded-full opacity-70 group-hover:w-full transition-all duration-300"
                  style={{ backgroundColor: feat.badgeColor }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
