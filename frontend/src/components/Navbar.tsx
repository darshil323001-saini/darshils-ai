import { useEffect, useState } from 'react';
import { Menu, X, Mic, Music2, VolumeX, ArrowUpRight, Swords, BarChart3 } from 'lucide-react';
import { GeminiSparkIcon } from './MoodPopupModal';
import type { WellnessTab } from '../types';
import type { AiStatusInfo } from '../utils/aiClient';

interface NavbarProps {
  visible: boolean;
  aiStatus: AiStatusInfo;
  bgmEnabled: boolean;
  bgmVolume: number;
  onToggleBgm: () => void;
  onBgmVolumeChange: (val: number) => void;
  onOpenVoice: () => void;
  onOpenApiSettings: () => void;
  onOpenAnalytics: () => void;
  onOpenArena: () => void;
  onNavigate: (sectionId: string, tab?: WellnessTab) => void;
}

export function Navbar({
  visible,
  aiStatus,
  bgmEnabled,
  bgmVolume,
  onToggleBgm,
  onBgmVolumeChange,
  onOpenVoice,
  onOpenApiSettings,
  onOpenAnalytics,
  onOpenArena,
  onNavigate,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const dotClass =
    aiStatus.state === 'online'
      ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]'
      : aiStatus.state === 'offline'
        ? 'bg-rose-400'
        : 'bg-[#F5C451] animate-pulse';

  const statusText = aiStatus.label;

  const menuLinks: { label: string; section: string; tab?: WellnessTab; action?: () => void }[] = [
    { label: 'World Overview', section: 'hero' },
    { label: 'All 10 Features', section: 'features' },
    { label: 'Chat Sanctuary', section: 'workflow' },
    { label: 'Frequency Lake', section: 'showcase', tab: 'frequency' },
    { label: 'Breathe Garden', section: 'showcase', tab: 'breathe' },
    { label: 'Mood Check-In', section: 'showcase', tab: 'mood' },
    { label: 'Daily Habits', section: 'showcase', tab: 'habits' },
    { label: 'Fight with Enemy (Manhoos)', section: 'arena', action: onOpenArena },
    { label: 'Privacy & Safety', section: 'closing' },
    { label: 'Unfiltered Voice Mode', section: 'workflow', action: onOpenVoice },
  ];

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-30 transition-all duration-500 ${
          visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'
        } ${
          scrolled
            ? 'bg-[#070C17]/90 backdrop-blur-md border-b border-white/10 py-2.5 sm:py-3'
            : 'bg-transparent py-3 sm:py-4'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-8 pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={() => onNavigate('hero')}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group focus:outline-none shrink-0"
          >
            <span className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[#F5C451]/45 bg-[#0E1626] shadow-md group-hover:border-[#F5C451] transition-colors">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" stroke="#F5C451" strokeWidth="1.5" strokeDasharray="3 2" />
                <ellipse cx="12" cy="15.2" rx="2.3" ry="3.2" fill="#CBD5E1" />
                <ellipse cx="12" cy="10.2" rx="1.5" ry="2" fill="#F5C451" />
                <circle cx="12" cy="7.2" r="1.4" fill="#CBD5E1" />
                <path
                  d="M10.5 10L6.5 8.5M13.5 10L17.5 8.5M10.5 12L6 13M13.5 12L18 13M10.5 14L7 17M13.5 14L17 17"
                  stroke="#CBD5E1"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="font-display text-sm sm:text-base font-extrabold tracking-[0.14em] text-white">
              AUREVIA
            </span>
            <span
              className={`h-1.5 w-1.5 rounded-full md:hidden ${dotClass}`}
              title={statusText}
              aria-label={`AI status: ${statusText}`}
            />
          </button>

          <nav className="hidden lg:flex items-center gap-5 text-xs font-semibold text-slate-300" aria-label="Main Navigation">
            <button type="button" onClick={() => onNavigate('features')} className="hover:text-[#F5C451] transition-colors cursor-pointer">
              All Features
            </button>
            <button type="button" onClick={() => onNavigate('workflow')} className="hover:text-[#F5C451] transition-colors cursor-pointer">
              Chat & Clarity
            </button>
            <button type="button" onClick={() => onNavigate('showcase', 'frequency')} className="hover:text-[#F5C451] transition-colors cursor-pointer">
              Frequency
            </button>
            <button type="button" onClick={() => onNavigate('showcase', 'breathe')} className="hover:text-[#F5C451] transition-colors cursor-pointer">
              Breathe
            </button>
            <button type="button" onClick={() => onNavigate('showcase', 'mood')} className="hover:text-[#F5C451] transition-colors cursor-pointer">
              Mood
            </button>
            <button
              type="button"
              onClick={onOpenArena}
              title="Fight with Enemy (Manhoos)"
              className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/12 px-2.5 py-1 text-rose-200 hover:bg-rose-500/22 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Swords className="h-3 w-3 shrink-0" />
              <span>Fight</span>
              <span className="hidden 2xl:inline">(Manhoos)</span>
            </button>
            <button type="button" onClick={() => onNavigate('closing')} className="hover:text-[#F5C451] transition-colors cursor-pointer">
              Safety
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenApiSettings}
              title="Configure Gemini Flash API / Backend"
              className="hidden md:flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0E1626]/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-[#F5C451]/70 transition-colors cursor-pointer"
              aria-live="polite"
            >
              <GeminiSparkIcon className="h-3.5 w-3.5 shrink-0" />
              <span className={`h-2 w-2 rounded-full ${dotClass}`} />
              <span>{statusText}</span>
            </button>

            <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0E1626]/90 px-2.5 py-1.5 text-[11px]">
              <button
                type="button"
                onClick={onToggleBgm}
                aria-pressed={bgmEnabled}
                aria-label="Toggle ambient background music"
                className={`flex items-center gap-1 font-semibold transition-colors cursor-pointer ${
                  bgmEnabled ? 'text-[#F5C451]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {bgmEnabled ? <Music2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span className="hidden xl:inline">{bgmEnabled ? 'Music On' : 'Music Off'}</span>
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={bgmVolume}
                onChange={(e) => onBgmVolumeChange(Number(e.target.value))}
                aria-label="Ambient music volume"
                className="hidden xl:block w-12 h-1 accent-[#F5C451] cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={onToggleBgm}
              aria-pressed={bgmEnabled}
              title={bgmEnabled ? 'Mute ambient music' : 'Play ambient music'}
              aria-label={bgmEnabled ? 'Mute ambient music' : 'Play ambient music'}
              className={`inline-flex sm:hidden h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm transition-colors cursor-pointer ${
                bgmEnabled
                  ? 'border-[#F5C451]/45 bg-[#F5C451]/15 text-[#F5C451]'
                  : 'border-white/12 bg-[#0E1626]/90 text-slate-300'
              }`}
            >
              {bgmEnabled ? <Music2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={onOpenVoice}
              title="Unfiltered Voice Mode"
              aria-label="Open Unfiltered Voice Mode"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-[#0E1626]/90 text-slate-200 hover:border-[#F5C451]/70 hover:text-[#F5C451] transition-colors cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('workflow')}
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#F5C451] px-4 py-2 text-[11px] font-bold tracking-[0.08em] text-[#070C17] shadow-md shadow-[#F5C451]/20 hover:bg-[#FDE047] active:scale-[0.98] transition-all cursor-pointer"
            >
              START REFLECTING
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-white/12 bg-[#0E1626]/90 px-3 text-[11px] font-bold tracking-[0.12em] text-slate-100 hover:border-[#F5C451]/70 hover:text-[#F5C451] transition-colors cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">MENU</span>
            </button>
          </div>
        </div>
      </header>

      {/* Dark slide-over navigation menu */}
      {menuOpen && (
        <div data-lenis-prevent className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            data-lenis-prevent
            className="relative z-10 flex h-full w-full max-w-[320px] sm:max-w-sm flex-col justify-between bg-[#0E1626] px-5 sm:px-8 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl border-l border-white/10 overflow-y-auto overscroll-contain"
          >
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-white/10">
                <span className="font-display text-sm font-bold tracking-[0.14em] uppercase text-[#F5C451]">
                  AUREVIA Features
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#131D31] text-white hover:border-[#F5C451] cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="mt-5 flex flex-col gap-1">
                {menuLinks.map((link, idx) => (
                  <button
                    key={link.label}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      if (link.action) link.action();
                      else onNavigate(link.section, link.tab);
                    }}
                    className="group flex items-baseline justify-between py-2.5 text-left border-b border-white/6 cursor-pointer"
                  >
                    <span className="font-display text-lg font-bold tracking-[-0.02em] text-slate-100 group-hover:text-[#F5C451] transition-colors">
                      {link.label}
                    </span>
                    <span className="text-xs font-medium tabular-nums text-slate-500 group-hover:text-[#F5C451]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </button>
                ))}
              </nav>

              <div className="mt-6 flex items-center justify-between rounded-2xl border border-white/10 bg-[#131D31] p-3.5 text-xs">
                <button
                  type="button"
                  onClick={onToggleBgm}
                  className="flex items-center gap-2 font-semibold text-white cursor-pointer"
                >
                  {bgmEnabled ? <Music2 className="h-4 w-4 text-[#F5C451]" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
                  <span>Ambient Music: {bgmEnabled ? 'On' : 'Off'}</span>
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={bgmVolume}
                  onChange={(e) => onBgmVolumeChange(Number(e.target.value))}
                  aria-label="Ambient music volume mobile"
                  className="w-20 accent-[#F5C451]"
                />
              </div>
            </div>

            <div className="pt-5 border-t border-white/10 space-y-2.5 text-[11px] text-slate-400">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenApiSettings();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#F5C451]/35 bg-[#F5C451]/10 px-3.5 py-2 text-xs font-semibold text-[#F5C451] cursor-pointer"
              >
                <span>API Settings (Gemini Flash)</span>
                <span className="flex items-center gap-1.5 text-[11px]">
                  <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                  {statusText}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenAnalytics();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-white/12 bg-[#131D31] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/50 hover:text-sky-300 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <BarChart3 className="h-3.5 w-3.5 text-sky-300" />
                  Owner Stats (Devices & Time)
                </span>
                <span className="text-[10px] text-slate-400">LOCKED</span>
              </button>
              <p>Emergency (India): <strong className="text-white">112</strong> • Tele-MANAS: <strong className="text-white">14416</strong></p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
