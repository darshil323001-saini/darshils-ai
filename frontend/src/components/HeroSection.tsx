import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, Mic, Wind, Waves, Swords } from 'lucide-react';
import { ROTATING_SUBTITLES } from '../data/aureviaContent';
import type { WellnessTab } from '../types';

interface HeroSectionProps {
  onNavigate: (sectionId: string, tab?: WellnessTab) => void;
  onOpenVoice: () => void;
  onOpenArena: () => void;
}

export function HeroSection({ onNavigate, onOpenVoice, onOpenArena }: HeroSectionProps) {
  const [subIdx, setSubIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSubIdx((i) => (i + 1) % ROTATING_SUBTITLES.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, []);

  const quickDock = [
    { label: 'Voice', icon: Mic, color: '#FB923C', onClick: onOpenVoice },
    { label: 'Breathe', icon: Wind, color: '#34D399', onClick: () => onNavigate('showcase', 'breathe') },
    { label: 'Beats', icon: Waves, color: '#60A5FA', onClick: () => onNavigate('showcase', 'frequency') },
    { label: 'Manhoos', icon: Swords, color: '#FB7185', onClick: onOpenArena },
  ];

  return (
    <section
      id="hero"
      className="relative flex min-h-[100svh] sm:min-h-screen w-full flex-col items-center justify-center px-4 sm:px-8 pt-[72px] pb-[calc(5.2rem+env(safe-area-inset-bottom))] sm:pt-24 sm:pb-16"
    >
      {/* WebGL Swarm Anchor: Luminous Circular Emblem + Top-Down Insect */}
      <div
        data-swarm-anchor="hero"
        className="relative h-[160px] w-[160px] sm:h-[260px] sm:w-[260px] md:h-[330px] md:w-[330px] shrink-0"
        aria-hidden="true"
      />

      <div className="relative z-10 mt-2.5 sm:mt-6 flex max-w-3xl flex-col items-center text-center">
        <span className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-[#F5C451]/30 bg-[#0E1626]/85 px-3 sm:px-4 py-1 text-[9.5px] sm:text-[11px] font-bold tracking-[0.16em] sm:tracking-[0.2em] text-[#F5C451] uppercase backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451] shadow-[0_0_8px_#F5C451]" />
          AUREVIA — WORLD OF MIND
        </span>

        <h1 className="mt-3 sm:mt-5 font-display text-[29px] sm:text-5xl md:text-6xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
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

        <p className="mt-2.5 sm:mt-5 max-w-xl text-[12.5px] sm:text-base leading-relaxed text-slate-300">
          A calm, privacy-first AI emotional wellness companion for overthinking, 4-step clarity flow, guided breathing, mood tracking, and Tesla frequency beats.
        </p>

        {/* Quick Feature Strip */}
        <div className="mt-3 sm:mt-6 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-[9.5px] sm:text-[11px] font-semibold">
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

        <div className="mt-4 sm:mt-8 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-3.5 w-full sm:w-auto max-w-md sm:max-w-none">
          <button
            type="button"
            onClick={() => onNavigate('showcase', 'mood')}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#A78BFA] px-4 sm:px-7 py-2.5 sm:py-3.5 text-xs sm:text-sm font-bold text-[#070C17] shadow-lg shadow-[#A78BFA]/30 hover:bg-[#C4B5FD] active:scale-[0.97] transition-all cursor-pointer"
          >
            Check Mood
            <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('workflow')}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#F5C451] px-4 sm:px-6 py-2.5 sm:py-3.5 text-xs sm:text-sm font-bold text-[#070C17] shadow-lg shadow-[#F5C451]/25 hover:bg-[#FDE047] active:scale-[0.97] transition-all cursor-pointer"
          >
            Open Chat
          </button>

          <button
            type="button"
            onClick={() => onNavigate('features')}
            className="col-span-2 inline-flex min-h-[38px] items-center justify-center gap-2 rounded-full border border-white/18 bg-[#0E1626]/82 px-5 sm:px-6 py-2 sm:py-3.5 text-xs sm:text-sm font-semibold text-white hover:border-[#F5C451]/70 hover:text-[#F5C451] transition-all cursor-pointer"
          >
            See All 10 Features
          </button>
        </div>

        {/* Mobile-Only Quick Sanctuary App Dock (1-tap access right from the hero screen!) */}
        <div
          className="mt-4 grid w-full max-w-md grid-cols-4 gap-2 sm:hidden"
          aria-label="Quick mobile sanctuary shortcuts"
        >
          {quickDock.map(({ label, icon: Icon, color, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-white/12 bg-[#0E1626]/88 py-2.5 px-1 backdrop-blur-md shadow-lg active:scale-[0.95] transition-transform cursor-pointer"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: `${color}1F`,
                  borderColor: `${color}48`,
                  color,
                  boxShadow: `0 0 14px -4px ${color}75`,
                }}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="text-[10px] font-bold text-slate-200 leading-none">{label}</span>
            </button>
          ))}
        </div>

        <p className="mt-3.5 sm:mt-6 max-w-lg rounded-xl sm:rounded-2xl border border-white/10 bg-[#0E1626]/80 px-3 sm:px-4 py-1.5 sm:py-2 text-[10px] sm:text-[11px] leading-relaxed text-slate-300">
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
