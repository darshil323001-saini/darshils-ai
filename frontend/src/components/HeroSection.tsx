import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { ROTATING_SUBTITLES } from '../data/aureviaContent';
import type { WellnessTab } from '../types';

interface HeroSectionProps {
  onNavigate: (sectionId: string, tab?: WellnessTab) => void;
}

export function HeroSection({ onNavigate }: HeroSectionProps) {
  const [subIdx, setSubIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSubIdx((i) => (i + 1) % ROTATING_SUBTITLES.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section
      id="hero"
      className="relative flex min-h-[100svh] sm:min-h-screen w-full flex-col items-center justify-center px-4 sm:px-8 pt-[76px] pb-8 sm:pt-24 sm:pb-16"
    >
      {/* WebGL Swarm Anchor: Luminous Circular Emblem + Top-Down Insect */}
      <div
        data-swarm-anchor="hero"
        className="relative h-[168px] w-[168px] sm:h-[260px] sm:w-[260px] md:h-[330px] md:w-[330px] shrink-0"
        aria-hidden="true"
      />

      <div className="relative z-10 mt-3 sm:mt-6 flex max-w-3xl flex-col items-center text-center">
        <span className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-[#F5C451]/30 bg-[#0E1626]/85 px-3 sm:px-4 py-1 text-[9.5px] sm:text-[11px] font-bold tracking-[0.16em] sm:tracking-[0.2em] text-[#F5C451] uppercase">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451] shadow-[0_0_8px_#F5C451]" />
          AUREVIA — WORLD OF MIND
        </span>

        <h1 className="mt-3 sm:mt-5 font-display text-[30px] sm:text-5xl md:text-6xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
          Untangle Your Mind,{' '}
          <span className="text-[#F5C451]">One Calm Step at a Time.</span>
        </h1>

        <div className="mt-2.5 sm:mt-4 h-6 sm:h-7 flex items-center justify-center" aria-live="polite">
          <span
            key={subIdx}
            className="inline-flex items-center rounded-full border border-sky-400/30 bg-[#0E1626]/85 px-3 sm:px-4 py-0.5 sm:py-1 text-[10.5px] sm:text-xs font-semibold tracking-[0.06em] sm:tracking-[0.08em] text-sky-300"
          >
            {ROTATING_SUBTITLES[subIdx]}
          </span>
        </div>

        <p className="mt-3 sm:mt-5 max-w-xl text-xs sm:text-base leading-relaxed text-slate-300">
          A calm, privacy-first AI emotional wellness companion for overthinking, 4-step clarity flow, guided breathing, mood tracking, and Tesla frequency beats.
        </p>

        {/* Quick Feature Strip so visitors immediately know what is inside */}
        <div className="mt-3.5 sm:mt-6 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-[9.5px] sm:text-[11px] font-semibold">
          <span className="rounded-full border border-white/10 bg-[#131D31]/90 px-2.5 sm:px-3 py-0.5 sm:py-1 text-[#F5C451]">
            10 Built-In Features
          </span>
          <span className="rounded-full border border-white/10 bg-[#131D31]/90 px-2.5 sm:px-3 py-0.5 sm:py-1 text-rose-300">
            Fight with Enemy (Manhoos)
          </span>
          <span className="rounded-full border border-white/10 bg-[#131D31]/90 px-2.5 sm:px-3 py-0.5 sm:py-1 text-sky-300">
            100% Anonymous
          </span>
          <span className="hidden sm:inline-block rounded-full border border-white/10 bg-[#131D31]/90 px-3 py-1 text-emerald-300">
            Offline Audio & Breathing
          </span>
        </div>

        <div className="mt-5 sm:mt-8 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-3.5 w-full sm:w-auto max-w-md sm:max-w-none">
          <button
            type="button"
            onClick={() => onNavigate('showcase', 'mood')}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#A78BFA] px-4 sm:px-7 py-2.5 sm:py-3.5 text-xs sm:text-sm font-bold text-[#070C17] shadow-lg shadow-[#A78BFA]/30 hover:bg-[#C4B5FD] active:scale-[0.98] transition-all cursor-pointer"
          >
            Check Mood
            <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('workflow')}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F5C451] px-4 sm:px-6 py-2.5 sm:py-3.5 text-xs sm:text-sm font-bold text-[#070C17] shadow-lg shadow-[#F5C451]/25 hover:bg-[#FDE047] active:scale-[0.98] transition-all cursor-pointer"
          >
            Open Chat
          </button>

          <button
            type="button"
            onClick={() => onNavigate('features')}
            className="col-span-2 inline-flex items-center justify-center gap-2 rounded-full border border-white/18 bg-[#0E1626]/80 px-5 sm:px-6 py-2 sm:py-3.5 text-xs sm:text-sm font-semibold text-white hover:border-[#F5C451]/70 hover:text-[#F5C451] transition-all cursor-pointer"
          >
            See All 10 Features
          </button>
        </div>

        <p className="mt-4 sm:mt-6 max-w-lg rounded-xl sm:rounded-2xl border border-white/10 bg-[#0E1626]/80 px-3 sm:px-4 py-1.5 sm:py-2 text-[10px] sm:text-[11px] leading-relaxed text-slate-300">
          Not a doctor or emergency service (India: <strong className="text-white">112</strong> / Tele-MANAS <strong className="text-white">14416</strong>).
        </p>
      </div>

      <button
        type="button"
        onClick={() => onNavigate('features')}
        className="mt-8 hidden sm:inline-flex flex-col items-center gap-1.5 text-[10px] font-bold tracking-[0.24em] text-slate-400 hover:text-[#F5C451] transition-colors uppercase cursor-pointer"
      >
        <span>EXPLORE FEATURES</span>
        <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
      </button>
    </section>
  );
}
