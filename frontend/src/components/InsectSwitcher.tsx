import { useEffect, useRef, useState } from 'react';
import { Leaf, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { InsectType, SwarmSettings } from '../types';
import { INSECT_OPTIONS } from '../data/aureviaContent';

interface InsectSwitcherProps {
  value: InsectType;
  settings: SwarmSettings;
  compact?: boolean;
  onChange: (type: InsectType) => void;
  onSettingsChange: (next: SwarmSettings) => void;
}

const DEFAULT_SETTINGS: SwarmSettings = {
  density: 1,
  speed: 1,
  glow: 1,
};

export function InsectSwitcher({
  value,
  settings,
  compact = false,
  onChange,
  onSettingsChange,
}: InsectSwitcherProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const isPlants = value === 'plants';

  // Close popovers cleanly on outside click
  useEffect(() => {
    if (!settingsOpen && !expanded) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setSettingsOpen(false);
        if (compact) setExpanded(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [settingsOpen, expanded, compact]);

  // Reset compact expand state when toggling between Home and /chat
  useEffect(() => {
    if (!compact) setExpanded(false);
  }, [compact]);

  const activeLabel = INSECT_OPTIONS.find((o) => o.id === value)?.label ?? 'Ants';

  const SubSettingsPanel = settingsOpen && (
    <div
      data-lenis-prevent
      className={`mb-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-3.5 shadow-2xl shadow-black/60 backdrop-blur-xl ${
        isPlants
          ? 'border-emerald-400/30 bg-[#0A1714]/95'
          : 'border-[#F5C451]/25 bg-[#0E1626]/95'
      } ${compact ? 'mt-2 mb-0 absolute right-0 top-full' : 'absolute bottom-full right-0'}`}
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div>
          <div className="text-[11px] font-bold tracking-wide text-white">Sub Settings</div>
          <div className="text-[10px] text-slate-400">
            {isPlants ? 'Leaves, twigs & dew tuning' : 'Swarm density, pace & glow'}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSettingsChange(DEFAULT_SETTINGS)}
            title="Reset to defaults"
            aria-label="Reset sub settings"
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="Close sub settings"
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-3">
        <label className="block">
          <div className="mb-1 flex items-center justify-between text-[10.5px]">
            <span className="font-medium text-slate-200">Density</span>
            <span className={`font-mono tabular-nums ${isPlants ? 'text-emerald-300' : 'text-[#F5C451]'}`}>
              {Math.round(settings.density * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.3}
            max={1.4}
            step={0.05}
            value={settings.density}
            onChange={(e) => onSettingsChange({ ...settings, density: Number(e.target.value) })}
            className={`w-full h-1.5 rounded-full cursor-pointer ${
              isPlants ? 'accent-emerald-400' : 'accent-[#F5C451]'
            }`}
          />
        </label>

        <label className="block">
          <div className="mb-1 flex items-center justify-between text-[10.5px]">
            <span className="font-medium text-slate-200">Speed</span>
            <span className={`font-mono tabular-nums ${isPlants ? 'text-emerald-300' : 'text-[#F5C451]'}`}>
              {Math.round(settings.speed * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.4}
            max={1.8}
            step={0.05}
            value={settings.speed}
            onChange={(e) => onSettingsChange({ ...settings, speed: Number(e.target.value) })}
            className={`w-full h-1.5 rounded-full cursor-pointer ${
              isPlants ? 'accent-emerald-400' : 'accent-[#F5C451]'
            }`}
          />
        </label>

        <label className="block">
          <div className="mb-1 flex items-center justify-between text-[10.5px]">
            <span className="font-medium text-slate-200">Glow / Opacity</span>
            <span className={`font-mono tabular-nums ${isPlants ? 'text-emerald-300' : 'text-[#F5C451]'}`}>
              {Math.round(settings.glow * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.35}
            max={1.5}
            step={0.05}
            value={settings.glow}
            onChange={(e) => onSettingsChange({ ...settings, glow: Number(e.target.value) })}
            className={`w-full h-1.5 rounded-full cursor-pointer ${
              isPlants ? 'accent-emerald-400' : 'accent-[#F5C451]'
            }`}
          />
        </label>
      </div>
    </div>
  );

  // Compact mode for /chat so it stays sleek right below the chat header with zero overlap on Send button
  if (compact && !expanded) {
    return (
      <div
        ref={rootRef}
        className="fixed top-[74px] right-4 z-50"
        role="group"
        aria-label="Atmosphere mode selector"
      >
        <div
          className={`flex items-center gap-0.5 rounded-full border p-1 shadow-xl shadow-black/45 backdrop-blur-md ${
            isPlants
              ? 'border-emerald-400/35 bg-[#0A1714]/90'
              : 'border-[#F5C451]/30 bg-[#0E1626]/90'
          }`}
        >
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
              isPlants
                ? 'bg-emerald-400/20 text-emerald-200 hover:bg-emerald-400/30'
                : 'bg-[#F5C451]/15 text-[#F5C451] hover:bg-[#F5C451]/25'
            }`}
          >
            {isPlants && <Leaf className="h-3 w-3" />}
            <span>{activeLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            title="Sub Settings"
            aria-label="Open Sub Settings"
            aria-expanded={settingsOpen}
            className={`flex h-6.5 w-6.5 items-center justify-center rounded-full transition-colors cursor-pointer ${
              settingsOpen
                ? isPlants
                  ? 'bg-emerald-400 text-[#070C17]'
                  : 'bg-[#F5C451] text-[#070C17]'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
          </button>
        </div>
        {SubSettingsPanel}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={`fixed ${
        compact
          ? 'top-[70px] right-3 z-50 max-w-[calc(100vw-1.5rem)]'
          : 'bottom-[max(0.65rem,env(safe-area-inset-bottom))] inset-x-2.5 md:inset-x-auto md:bottom-5 md:right-5 z-40 flex flex-col items-center md:items-end'
      }`}
      role="group"
      aria-label="Swarm and botanical mode selector"
    >
      {SubSettingsPanel}

      <div
        className={`no-scrollbar flex max-w-full items-center gap-0.5 sm:gap-1 overflow-x-auto snap-x scroll-smooth rounded-full border p-1 shadow-xl shadow-black/55 backdrop-blur-xl transition-colors duration-300 ${
          isPlants
            ? 'border-emerald-400/35 bg-[#0A1714]/94'
            : 'border-[#F5C451]/28 bg-[#0E1626]/94'
        }`}
      >
        {INSECT_OPTIONS.map((opt) => {
          const active = value === opt.id;
          const plantOpt = opt.id === 'plants';
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onChange(opt.id);
              }}
              aria-pressed={active}
              className={`relative snap-start inline-flex min-h-[30px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 sm:px-3 md:px-3.5 py-1 sm:py-1.5 text-[10.5px] sm:text-[11px] md:text-xs font-semibold tracking-[-0.01em] transition-all duration-200 cursor-pointer shrink-0 ${
                active
                  ? plantOpt
                    ? 'bg-emerald-400 text-[#052018] shadow-sm shadow-emerald-400/40'
                    : 'bg-[#F5C451] text-[#070C17] shadow-sm shadow-[#F5C451]/35'
                  : plantOpt
                    ? 'text-emerald-200/85 hover:text-emerald-100 hover:bg-emerald-400/15'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {plantOpt && <Leaf className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />}
              {opt.label}
            </button>
          );
        })}

        <span className="mx-0.5 h-4 w-px bg-white/12 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setSettingsOpen((o) => !o)}
          title="Sub Settings (Density, Speed, Glow)"
          aria-label="Toggle Sub Settings"
          aria-expanded={settingsOpen}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-200 cursor-pointer ${
            settingsOpen
              ? isPlants
                ? 'bg-emerald-400 text-[#052018]'
                : 'bg-[#F5C451] text-[#070C17]'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>

        {compact && (
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              setSettingsOpen(false);
            }}
            aria-label="Collapse mode bar"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
