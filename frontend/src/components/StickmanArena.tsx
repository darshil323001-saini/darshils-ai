import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Shield,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { StickmanFightEngine } from '../game/engine';
import {
  COLOR_SWATCHES,
  type ArenaHUDState,
  type ArenaId,
  type DifficultyId,
  type InputState,
  type MatchConfig,
  type WeaponId,
} from '../game/types';
import { WEAPON_LIST, WEAPONS } from '../game/weapons';

import type { WellnessTab } from '../types';

interface StickmanArenaProps {
  open: boolean;
  onClose: () => void;
  onOpenWellness?: (sectionId: string, tab?: WellnessTab) => void;
}

const DEFAULT_CONFIG: MatchConfig = {
  playerName: 'KAI',
  enemyName: 'MANHOOS',
  playerWeapon: 'katana',
  enemyWeapon: 'blades',
  playerColor: '#38BDF8',
  enemyColor: '#F43F5E',
  arena: 'dojo',
  difficulty: 'fierce',
  roundsToWin: 2,
};

function WeaponIcon({ id, color }: { id: WeaponId; color: string }) {
  if (id === 'fists') {
    return (
      <svg width="26" height="16" viewBox="0 0 26 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="5" fill="#1E293B" stroke={color} strokeWidth="1.6" />
        <circle cx="18" cy="8" r="5" fill="#1E293B" stroke={color} strokeWidth="1.6" />
      </svg>
    );
  }
  if (id === 'katana') {
    return (
      <svg width="32" height="16" viewBox="0 0 32 16" fill="none" aria-hidden="true">
        <line x1="2" y1="11" x2="9" y2="9" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
        <line x1="9" y1="6" x2="10" y2="12" stroke={color} strokeWidth="2.2" />
        <path d="M10 9Q21 5 30 4" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'staff') {
    return (
      <svg width="32" height="16" viewBox="0 0 32 16" fill="none" aria-hidden="true">
        <line x1="2" y1="8" x2="30" y2="8" stroke="#64748B" strokeWidth="3" strokeLinecap="round" />
        <rect x="2" y="6" width="5" height="4" rx="1" fill={color} />
        <rect x="25" y="6" width="5" height="4" rx="1" fill={color} />
      </svg>
    );
  }
  return (
    <svg width="32" height="16" viewBox="0 0 32 16" fill="none" aria-hidden="true">
      <path d="M3 13Q12 6 20 3" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12 13Q21 6 29 3" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function StatDots({ value, color }: { value: number; color: string }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className="h-1.5 w-2.5 rounded-full"
          style={{ backgroundColor: i <= value ? color : 'rgba(255,255,255,0.12)' }}
        />
      ))}
    </div>
  );
}

export function StickmanArena({ open, onClose, onOpenWellness }: StickmanArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<StickmanFightEngine | null>(null);
  const [config, setConfig] = useState<MatchConfig>(() => {
    try {
      const saved = localStorage.getItem('aurevia-arena-config');
      return saved ? { ...DEFAULT_CONFIG, ...JSON.parse(saved) } : DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });
  const [hud, setHud] = useState<ArenaHUDState | null>(null);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new StickmanFightEngine(canvas, config, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
    // Intentionally mount engine once per open session; live setup updates call updateSetupPreview
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Live preview fighters update as user changes names, weapons, colors, or arena
  const updateConfig = (patch: Partial<MatchConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem('aurevia-arena-config', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      engineRef.current?.updateSetupPreview(next);
      return next;
    });
  };

  if (!open) return null;

  const touchHold = (patch: Partial<InputState>) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchInput(patch);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      const off: Partial<InputState> = {};
      (Object.keys(patch) as (keyof InputState)[]).forEach((k) => {
        off[k] = false;
      });
      engineRef.current?.setTouchInput(off);
    },
    onPointerLeave: () => {
      const off: Partial<InputState> = {};
      (Object.keys(patch) as (keyof InputState)[]).forEach((k) => {
        off[k] = false;
      });
      engineRef.current?.setTouchInput(off);
    },
    onPointerCancel: () => {
      const off: Partial<InputState> = {};
      (Object.keys(patch) as (keyof InputState)[]).forEach((k) => {
        off[k] = false;
      });
      engineRef.current?.setTouchInput(off);
    },
  });

  const pHpPct = hud ? Math.max(0, (hud.player.hp / hud.player.maxHp) * 100) : 100;
  const pDispPct = hud ? Math.max(pHpPct, (hud.player.displayHp / hud.player.maxHp) * 100) : 100;
  const eHpPct = hud ? Math.max(0, (hud.enemy.hp / hud.enemy.maxHp) * 100) : 100;
  const eDispPct = hud ? Math.max(eHpPct, (hud.enemy.displayHp / hud.enemy.maxHp) * 100) : 100;

  return (
    <div
      data-lenis-prevent
      role="dialog"
      aria-label="Fight with Enemy (Manhoos) — AUREVIA"
      className="fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-[#050914] select-none"
      style={{ cursor: 'default' }}
    >
      {/* Full-viewport live 2.5D fighting canvas */}
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top-Right Compact Utility Controls (always reachable!) */}
      {hud && hud.phase !== 'setup' && (
        <div className="pointer-events-auto fixed top-3 right-3 z-30 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            title={hud.muted ? 'Unmute audio' : 'Mute audio'}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#070C17]/80 text-slate-200 backdrop-blur-md hover:border-[#F5C451] hover:text-[#F5C451] cursor-pointer"
          >
            {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.togglePause()}
            title="Pause (Esc)"
            aria-label="Pause match"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#070C17]/80 text-slate-200 backdrop-blur-md hover:border-[#F5C451] hover:text-[#F5C451] cursor-pointer"
          >
            {hud.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.returnToSetup()}
            title="Fighter setup"
            aria-label="Fighter setup"
            className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-[#070C17]/80 px-2.5 text-[11px] font-semibold text-slate-200 backdrop-blur-md hover:border-[#F5C451] hover:text-[#F5C451] cursor-pointer"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Setup</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-[#070C17]/80 px-2.5 text-[11px] font-semibold text-slate-200 backdrop-blur-md hover:border-rose-400 hover:text-rose-200 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">AUREVIA</span>
          </button>
        </div>
      )}

      {/* IN-MATCH AAA HUD */}
      {hud && hud.phase !== 'setup' && (
        <div className="pointer-events-none fixed inset-x-0 top-12 sm:top-4 z-20 mx-auto max-w-5xl px-3 sm:px-6">
          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-4">
            {/* PLAYER HUD */}
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: hud.player.accentColor, boxShadow: `0 0 10px ${hud.player.accentColor}` }}
                  />
                  <span className="truncate font-display text-xs sm:text-base font-black tracking-wider text-white uppercase">
                    {hud.player.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {Array.from({ length: hud.roundsToWin }).map((_, i) => (
                    <span
                      key={i}
                      className="h-2.5 w-2.5 rounded-full border border-white/35"
                      style={{
                        backgroundColor: i < hud.player.roundsWon ? '#F5C451' : 'rgba(15,23,42,0.7)',
                        boxShadow: i < hud.player.roundsWon ? '0 0 8px #F5C451' : 'none',
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className="relative h-4 sm:h-5 w-full overflow-hidden rounded-full border border-white/20 bg-black/75 shadow-inner">
                {/* Trailing damage ghost bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-rose-400/90 transition-[width] duration-150"
                  style={{ width: `${pDispPct}%` }}
                />
                {/* Live HP bar */}
                <div
                  className="absolute inset-y-0 left-0"
                  style={{
                    width: `${pHpPct}%`,
                    background: `linear-gradient(90deg, ${hud.player.accentColor}, #FFFFFF)`,
                  }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <div className="relative h-2 w-28 sm:w-44 overflow-hidden rounded-full border border-white/15 bg-black/70">
                  <div
                    className={`h-full transition-[width] duration-100 ${hud.player.meter >= 100 ? 'animate-pulse' : ''}`}
                    style={{
                      width: `${hud.player.meter}%`,
                      background:
                        hud.player.meter >= 100
                          ? 'linear-gradient(90deg, #F5C451, #FDE047, #FFFFFF)'
                          : hud.player.accentColor,
                    }}
                  />
                </div>
                {hud.player.meter >= 100 && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] sm:text-[10px] font-black tracking-wider text-[#FDE047] animate-pulse">
                    <Flame className="h-3 w-3" /> SUPER [U]
                  </span>
                )}
              </div>
              {hud.player.comboCount >= 2 && (
                <div className="mt-2 inline-flex rounded-lg border border-[#F5C451]/40 bg-[#070C17]/80 px-2.5 py-0.5 font-display text-sm sm:text-lg font-black text-[#FDE047] shadow-lg">
                  {hud.player.comboCount} HIT!
                </div>
              )}
            </div>

            {/* CENTER TIMER & ROUND */}
            <div className="flex flex-col items-center px-1 sm:px-3">
              <div className="flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-[#F5C451]/45 bg-[#070C17]/88 font-display text-lg sm:text-2xl font-black tabular-nums text-white shadow-xl backdrop-blur-md">
                {hud.timerSeconds}
              </div>
              <span className="mt-1 font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.16em] text-[#F5C451]">
                R{hud.roundNumber}
              </span>
            </div>

            {/* ENEMY HUD */}
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 shrink-0">
                  {Array.from({ length: hud.roundsToWin }).map((_, i) => (
                    <span
                      key={i}
                      className="h-2.5 w-2.5 rounded-full border border-white/35"
                      style={{
                        backgroundColor: i < hud.enemy.roundsWon ? '#F5C451' : 'rgba(15,23,42,0.7)',
                        boxShadow: i < hud.enemy.roundsWon ? '0 0 8px #F5C451' : 'none',
                      }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate font-display text-xs sm:text-base font-black tracking-wider text-white uppercase">
                    {hud.enemy.name}
                  </span>
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: hud.enemy.accentColor, boxShadow: `0 0 10px ${hud.enemy.accentColor}` }}
                  />
                </div>
              </div>
              <div className="relative h-4 sm:h-5 w-full overflow-hidden rounded-full border border-white/20 bg-black/75 shadow-inner">
                <div
                  className="absolute inset-y-0 right-0 bg-rose-400/90 transition-[width] duration-150"
                  style={{ width: `${eDispPct}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0"
                  style={{
                    width: `${eHpPct}%`,
                    background: `linear-gradient(270deg, ${hud.enemy.accentColor}, #FFFFFF)`,
                  }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-end gap-2">
                {hud.enemy.meter >= 100 && (
                  <span className="text-[9px] sm:text-[10px] font-black tracking-wider text-rose-300 animate-pulse">
                    RAGE FULL
                  </span>
                )}
                <div className="relative h-2 w-28 sm:w-44 overflow-hidden rounded-full border border-white/15 bg-black/70">
                  <div
                    className="ml-auto h-full transition-[width] duration-100"
                    style={{
                      width: `${hud.enemy.meter}%`,
                      background:
                        hud.enemy.meter >= 100
                          ? 'linear-gradient(270deg, #F5C451, #F43F5E)'
                          : hud.enemy.accentColor,
                    }}
                  />
                </div>
              </div>
              {hud.enemy.comboCount >= 2 && (
                <div className="mt-2 flex justify-end">
                  <span className="inline-flex rounded-lg border border-rose-400/40 bg-[#070C17]/80 px-2.5 py-0.5 font-display text-sm sm:text-lg font-black text-rose-300 shadow-lg">
                    {hud.enemy.comboCount} HIT!
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Center Dramatic Banner (ROUND 1 / FIGHT! / अब आया मज़ा! / कोई बात नहीं...) */}
      {hud && hud.bannerText && (hud.phase === 'intro' || hud.phase === 'roundEnd') && (
        <div className="pointer-events-none fixed inset-0 z-25 flex flex-col items-center justify-center px-4 text-center">
          <div className="max-w-3xl font-display text-3xl sm:text-5xl md:text-6xl font-black leading-tight tracking-[0.04em] text-white drop-shadow-[0_8px_32px_rgba(0,0,0,0.95)]">
            {hud.bannerText}
          </div>
          {hud.bannerSub && (
            <div className="mt-3 rounded-full border border-[#F5C451]/45 bg-[#070C17]/85 px-5 py-1 font-mono text-xs sm:text-sm font-bold tracking-[0.16em] text-[#F5C451] backdrop-blur-md">
              {hud.bannerSub}
            </div>
          )}
        </div>
      )}

      {/* Desktop Keybind Legend */}
      {hud && hud.phase === 'fight' && !hud.paused && (
        <div className="pointer-events-none fixed bottom-3 inset-x-0 z-20 hidden lg:flex justify-center">
          <div className="flex flex-wrap items-center gap-3 rounded-full border border-white/10 bg-[#070C17]/75 px-4 py-1.5 text-[10.5px] font-medium text-slate-300 backdrop-blur-md">
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">A/D</kbd> Move</span>
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">W</kbd> Jump</span>
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">H/B</kbd> Block</span>
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">Shift</kbd> Dodge</span>
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">J</kbd> Light (×3)</span>
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">K</kbd> Kick</span>
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">L</kbd> Heavy</span>
            <span><kbd className="rounded bg-[#F5C451]/25 px-1.5 py-0.5 font-mono text-[#FDE047]">U</kbd> Super</span>
          </div>
        </div>
      )}

      {/* Responsive Touch Controls (mobile / tablet) */}
      {hud && hud.phase === 'fight' && !hud.paused && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex items-end justify-between px-3 lg:hidden">
          <div className="pointer-events-auto flex flex-col gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                {...touchHold({ up: true })}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-[#070C17]/75 text-xs font-bold text-white active:bg-[#F5C451] active:text-[#070C17]"
              >
                ▲
              </button>
              <button
                type="button"
                {...touchHold({ dash: true })}
                className="flex h-11 px-3 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-500/20 text-[10px] font-bold text-sky-200 active:bg-sky-400 active:text-[#070C17]"
              >
                DASH
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                {...touchHold({ left: true })}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-[#070C17]/75 text-sm font-bold text-white active:bg-[#F5C451] active:text-[#070C17]"
              >
                ◄
              </button>
              <button
                type="button"
                {...touchHold({ block: true })}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-sky-400/30 bg-[#070C17]/75 text-sky-300 active:bg-sky-400 active:text-[#070C17]"
                aria-label="Block"
              >
                <Shield className="h-4 w-4" />
              </button>
              <button
                type="button"
                {...touchHold({ right: true })}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-[#070C17]/75 text-sm font-bold text-white active:bg-[#F5C451] active:text-[#070C17]"
              >
                ►
              </button>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <button
              type="button"
              {...touchHold({ super: true })}
              className={`flex h-10 px-3.5 items-center justify-center gap-1 rounded-full border text-[10px] font-black tracking-wider ${
                hud.player.meter >= 100
                  ? 'border-[#FDE047] bg-[#F5C451] text-[#070C17] animate-pulse'
                  : 'border-white/15 bg-[#070C17]/65 text-slate-400'
              }`}
            >
              <Flame className="h-3.5 w-3.5" /> SUPER
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                {...touchHold({ light: true })}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#0E1626]/85 text-[11px] font-black text-white active:bg-white active:text-[#070C17]"
              >
                LGT
              </button>
              <button
                type="button"
                {...touchHold({ kick: true })}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/25 text-[11px] font-black text-sky-200 active:bg-sky-400 active:text-[#070C17]"
              >
                KCK
              </button>
              <button
                type="button"
                {...touchHold({ heavy: true })}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[#F5C451]/50 bg-[#F5C451]/25 text-[11px] font-black text-[#FDE047] active:bg-[#F5C451] active:text-[#070C17]"
              >
                HVY
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRE-MATCH CUSTOMIZATION & SETUP SCREEN */}
      {(!hud || hud.phase === 'setup') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-black/45 backdrop-blur-[2px]">
          <div
            data-lenis-prevent
            className="w-full max-w-4xl max-h-[92vh] overflow-y-auto overscroll-contain rounded-3xl border border-[#F5C451]/30 bg-[#070C17]/92 p-5 sm:p-7 shadow-2xl backdrop-blur-xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#F5C451]/45 bg-[#F5C451]/15 text-[#F5C451]">
                  <Swords className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-black tracking-tight text-white">
                    Fight with Enemy <span className="text-rose-300">(Manhoos)</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Jis par gussa aa raha hai ya jisne din kharab kiya — use &ldquo;Hamari Musibat ka Naam&rdquo; dekar safely stress release karein.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-[#F5C451] hover:text-[#F5C451] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to AUREVIA
              </button>
            </div>

            {/* Player vs Enemy Customization Grid */}
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* PLAYER CARD */}
              <div className="rounded-2xl border border-white/10 bg-[#0E1626]/85 p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300">
                    Player 1 (You)
                  </span>
                  <div className="flex items-center gap-1">
                    {COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => updateConfig({ playerColor: sw.hex })}
                        title={sw.label}
                        className={`h-4.5 w-4.5 rounded-full cursor-pointer transition-transform ${
                          config.playerColor === sw.hex ? 'ring-2 ring-white scale-115' : 'opacity-65 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={14}
                  value={config.playerName}
                  onChange={(e) => updateConfig({ playerName: e.target.value })}
                  placeholder="Enter Player Name"
                  className="w-full rounded-xl border border-white/15 bg-[#070C17] px-3.5 py-2.5 font-display text-sm font-bold tracking-wider uppercase text-white outline-none focus:border-[#F5C451]"
                />
                <div className="grid grid-cols-2 gap-2">
                  {WEAPON_LIST.map((wid) => {
                    const spec = WEAPONS[wid];
                    const active = config.playerWeapon === wid;
                    return (
                      <button
                        key={wid}
                        type="button"
                        onClick={() => updateConfig({ playerWeapon: wid })}
                        className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#F5C451] bg-[#F5C451]/12'
                            : 'border-white/10 bg-[#070C17]/70 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-white truncate">{spec.name}</span>
                          <WeaponIcon id={wid} color={config.playerColor} />
                        </div>
                        <div className="mt-2 space-y-1 text-[9px] text-slate-400">
                          <div className="flex items-center justify-between"><span>RNG</span><StatDots value={spec.stats.range} color={config.playerColor} /></div>
                          <div className="flex items-center justify-between"><span>SPD</span><StatDots value={spec.stats.speed} color={config.playerColor} /></div>
                          <div className="flex items-center justify-between"><span>PWR</span><StatDots value={spec.stats.power} color={config.playerColor} /></div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ENEMY CARD */}
              <div className="rounded-2xl border border-white/10 bg-[#0E1626]/85 p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-rose-300">
                    Hamari Musibat ka Naam
                  </span>
                  <div className="flex items-center gap-1">
                    {COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => updateConfig({ enemyColor: sw.hex })}
                        title={sw.label}
                        className={`h-4.5 w-4.5 rounded-full cursor-pointer transition-transform ${
                          config.enemyColor === sw.hex ? 'ring-2 ring-white scale-115' : 'opacity-65 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={14}
                  value={config.enemyName}
                  onChange={(e) => updateConfig({ enemyName: e.target.value })}
                  placeholder="Hamari musibat ka naam likho"
                  className="w-full rounded-xl border border-white/15 bg-[#070C17] px-3.5 py-2.5 font-display text-sm font-bold tracking-wider uppercase text-white outline-none focus:border-rose-400"
                />
                <div className="grid grid-cols-2 gap-2">
                  {WEAPON_LIST.map((wid) => {
                    const spec = WEAPONS[wid];
                    const active = config.enemyWeapon === wid;
                    return (
                      <button
                        key={wid}
                        type="button"
                        onClick={() => updateConfig({ enemyWeapon: wid })}
                        className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-rose-400 bg-rose-400/12'
                            : 'border-white/10 bg-[#070C17]/70 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-white truncate">{spec.name}</span>
                          <WeaponIcon id={wid} color={config.enemyColor} />
                        </div>
                        <div className="mt-2 space-y-1 text-[9px] text-slate-400">
                          <div className="flex items-center justify-between"><span>RNG</span><StatDots value={spec.stats.range} color={config.enemyColor} /></div>
                          <div className="flex items-center justify-between"><span>SPD</span><StatDots value={spec.stats.speed} color={config.enemyColor} /></div>
                          <div className="flex items-center justify-between"><span>PWR</span><StatDots value={spec.stats.power} color={config.enemyColor} /></div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Arena, Difficulty & Format Bar */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl border border-white/10 bg-[#0E1626]/75 p-3">
                <div className="mb-2 text-[10px] font-mono uppercase tracking-[0.15em] text-slate-400">Arena</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'dojo', label: 'Obsidian Dojo' },
                    { id: 'rooftop', label: 'Ember Rooftop' },
                  ] as { id: ArenaId; label: string }[]).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => updateConfig({ arena: a.id })}
                      className={`rounded-lg py-1.5 px-2 text-[11px] font-bold cursor-pointer transition-colors ${
                        config.arena === a.id
                          ? 'bg-[#F5C451] text-[#070C17]'
                          : 'bg-white/6 text-slate-300 hover:bg-white/12'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0E1626]/75 p-3">
                <div className="mb-2 text-[10px] font-mono uppercase tracking-[0.15em] text-slate-400">AI Difficulty</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'calm', label: 'Calm' },
                    { id: 'fierce', label: 'Fierce' },
                    { id: 'relentless', label: 'Relentless' },
                  ] as { id: DifficultyId; label: string }[]).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => updateConfig({ difficulty: d.id })}
                      className={`rounded-lg py-1.5 px-1.5 text-[10.5px] font-bold cursor-pointer transition-colors ${
                        config.difficulty === d.id
                          ? 'bg-emerald-400 text-[#052018]'
                          : 'bg-white/6 text-slate-300 hover:bg-white/12'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0E1626]/75 p-3">
                <div className="mb-2 text-[10px] font-mono uppercase tracking-[0.15em] text-slate-400">Format</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { val: 1, label: '1 Round' },
                    { val: 2, label: 'Best of 3' },
                  ] as { val: 1 | 2; label: string }[]).map((f) => (
                    <button
                      key={f.val}
                      type="button"
                      onClick={() => updateConfig({ roundsToWin: f.val })}
                      className={`rounded-lg py-1.5 px-2 text-[11px] font-bold cursor-pointer transition-colors ${
                        config.roundsToWin === f.val
                          ? 'bg-sky-400 text-[#070C17]'
                          : 'bg-white/6 text-slate-300 hover:bg-white/12'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Start CTA */}
            <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-white/10">
              <div className="text-[11px] text-slate-400 text-center sm:text-left">
                Controls: <strong className="text-slate-200">A/D</strong> Move •{' '}
                <strong className="text-slate-200">W</strong> Jump •{' '}
                <strong className="text-slate-200">H/B</strong> Block •{' '}
                <strong className="text-slate-200">Shift</strong> Dodge •{' '}
                <strong className="text-slate-200">J/K/L</strong> Attacks •{' '}
                <strong className="text-[#FDE047]">U</strong> Super
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.startMatch(config)}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#F5C451] px-8 py-3 font-display text-sm font-black tracking-[0.1em] text-[#070C17] shadow-xl shadow-[#F5C451]/30 hover:bg-[#FDE047] active:scale-[0.98] transition-all cursor-pointer"
              >
                <Swords className="h-4 w-4" />
                START FIGHT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud && hud.paused && (
        <div data-lenis-prevent className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto overscroll-contain">
          <div className="w-full max-w-xs rounded-3xl border border-[#F5C451]/35 bg-[#0E1626]/95 p-6 text-center shadow-2xl space-y-3">
            <h3 className="font-display text-2xl font-black tracking-wider text-white">PAUSED</h3>
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              className="w-full rounded-full bg-[#F5C451] py-2.5 text-xs font-black tracking-wider text-[#070C17] hover:bg-[#FDE047] cursor-pointer"
            >
              RESUME
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.rematch()}
              className="w-full rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-bold text-white hover:border-[#F5C451] cursor-pointer"
            >
              RESTART MATCH
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.returnToSetup()}
              className="w-full rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-bold text-white hover:border-[#F5C451] cursor-pointer"
            >
              CHANGE FIGHTERS
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-rose-300 cursor-pointer"
            >
              Back to AUREVIA
            </button>
          </div>
        </div>
      )}

      {/* MATCH END SUMMARY */}
      {hud && hud.phase === 'matchEnd' && (
        <div data-lenis-prevent className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto overscroll-contain">
          <div className="w-full max-w-lg rounded-3xl border border-[#F5C451]/45 bg-[#0E1626]/96 p-6 sm:p-8 text-center shadow-2xl">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#F5C451]">
              {hud.winner === 'player'
                ? `${hud.player.name} Victorious • K.O.!`
                : hud.winner === 'enemy'
                  ? `${hud.enemy.name} Won This Round`
                  : 'Match Complete'}
            </div>
            <h3
              className={`mt-2 font-display font-black leading-tight ${
                hud.winner === 'player'
                  ? 'text-4xl sm:text-5xl text-[#FDE047] drop-shadow-[0_0_24px_rgba(245,196,81,0.45)]'
                  : hud.winner === 'enemy'
                    ? 'text-3xl sm:text-4xl text-white'
                    : 'text-3xl sm:text-4xl text-slate-200'
              }`}
            >
              {hud.winner === 'player'
                ? 'अब आया मज़ा! 🔥'
                : hud.winner === 'enemy'
                  ? 'कोई बात नहीं, अभी तेरा टाइम चल रहा है!'
                  : 'DRAW — बराबरी की टक्कर!'}
            </h3>

            {/* Smaller calm AUREVIA focus suggestion when enemy wins */}
            {hud.winner === 'enemy' && (
              <div className="mt-3.5 rounded-2xl border border-sky-400/25 bg-sky-500/10 px-4 py-3 text-center">
                <p className="text-[11.5px] sm:text-xs leading-relaxed text-slate-200">
                  Abhi tumhara brain focused nahi hai — pehle{' '}
                  <strong className="text-[#F5C451]">AUREVIA</strong> ke kuch calm features use karo aur phir wapas aakar fight karo!
                </p>
                {onOpenWellness && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenWellness('showcase', 'breathe')}
                      className="rounded-full border border-emerald-400/40 bg-emerald-500/18 px-3 py-1 text-[10.5px] font-bold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                    >
                      Breathe & Calm
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWellness('showcase', 'frequency')}
                      className="rounded-full border border-sky-400/40 bg-sky-500/18 px-3 py-1 text-[10.5px] font-bold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                    >
                      Frequency Lake
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWellness('workflow')}
                      className="rounded-full border border-[#F5C451]/40 bg-[#F5C451]/18 px-3 py-1 text-[10.5px] font-bold text-[#FDE047] hover:bg-[#F5C451]/30 cursor-pointer"
                    >
                      Chat Sanctuary
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-[#070C17]/80 p-3.5 text-xs">
              <div className="font-bold text-sky-300 truncate">{hud.player.name}</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Stat</div>
              <div className="font-bold text-rose-300 truncate">{hud.enemy.name}</div>

              <div className="font-mono font-bold text-white">{hud.player.damageDealt}</div>
              <div className="text-slate-400">Damage</div>
              <div className="font-mono font-bold text-white">{hud.enemy.damageDealt}</div>

              <div className="font-mono font-bold text-white">{hud.player.maxCombo}</div>
              <div className="text-slate-400">Max Combo</div>
              <div className="font-mono font-bold text-white">{hud.enemy.maxCombo}</div>

              <div className="font-mono font-bold text-white">{hud.player.countersLanded}</div>
              <div className="text-slate-400">Counters</div>
              <div className="font-mono font-bold text-white">{hud.enemy.countersLanded}</div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.rematch()}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F5C451] py-2.5 text-xs font-black tracking-wider text-[#070C17] hover:bg-[#FDE047] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> REMATCH
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToSetup()}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/5 py-2.5 text-xs font-bold text-white hover:border-[#F5C451] cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5" /> SETUP
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-3 w-full py-1.5 text-xs font-semibold text-slate-400 hover:text-[#F5C451] cursor-pointer"
            >
              Return to AUREVIA
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
