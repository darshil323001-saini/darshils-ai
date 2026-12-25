import { useEffect, useRef, useState } from 'react';
import {
  Waves,
  Wind,
  Smile,
  Sprout,
  Play,
  Pause,
  Square,
  Plus,
  Trash2,
  Check,
  ArrowRight,
  Swords,
  Sparkles,
  MessageSquare,
  Mic,
} from 'lucide-react';
import {
  BREATH_PATTERNS,
  FREQ_DATA,
  MOOD_OPTIONS,
  QUICK_HABITS,
} from '../data/aureviaContent';
import {
  MOOD_PLAYBOOKS,
  type MoodAction,
  type MoodStepIcon,
} from '../data/moodPlaybooks';
import { askAureviaAI, type AiSettings } from '../utils/aiClient';
import { FrequencyAudioEngine, type AmbientNoiseType } from '../utils/audioEngine';
import type { FrequencyPreset, HabitItem, MoodEntry, WellnessTab } from '../types';

const PLAYBOOK_ICONS: Record<MoodStepIcon, typeof Wind> = {
  wind: Wind,
  swords: Swords,
  waves: Waves,
  sparkles: Sparkles,
  message: MessageSquare,
  mic: Mic,
  sprout: Sprout,
};

interface ProductShowcaseProps {
  activeTab: WellnessTab;
  aiSettings: AiSettings;
  suggestedFreqId?: string | null;
  onConsumeSuggestedFreq?: () => void;
  onLaunchMoodAction?: (action: MoodAction) => void;
  onTabChange: (tab: WellnessTab) => void;
  onMoodAccent: (hex: string) => void;
  onFreqPlayingChange: (playing: boolean) => void;
  onToast: (msg: string) => void;
  moods: MoodEntry[];
  onUpdateMoods: (next: MoodEntry[]) => void;
  habits: HabitItem[];
  onUpdateHabits: (next: HabitItem[]) => void;
}

export function ProductShowcase({
  activeTab,
  aiSettings,
  suggestedFreqId,
  onConsumeSuggestedFreq,
  onLaunchMoodAction,
  onTabChange,
  onMoodAccent,
  onFreqPlayingChange,
  onToast,
  moods,
  onUpdateMoods,
  habits,
  onUpdateHabits,
}: ProductShowcaseProps) {
  // ---- Frequency Lake State ----
  const audioRef = useRef<FrequencyAudioEngine | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const waveRafRef = useRef<number>(0);
  const [flippedId, setFlippedId] = useState<string | null>(null);
  const [fcCondition, setFcCondition] = useState('overthinking');
  const [fcMatch, setFcMatch] = useState<FrequencyPreset | null>(null);
  const [activeFreq, setActiveFreq] = useState<FrequencyPreset | null>(null);
  const [freqPlaying, setFreqPlaying] = useState(false);
  const [remainingSec, setRemainingSec] = useState(600);
  const [beatVol, setBeatVol] = useState(35);
  const [ambType, setAmbType] = useState<AmbientNoiseType>('none');
  const [ambVol, setAmbVol] = useState(25);

  useEffect(() => {
    audioRef.current = new FrequencyAudioEngine();
    return () => {
      audioRef.current?.stop();
      cancelAnimationFrame(waveRafRef.current);
    };
  }, []);

  // Auto-highlight exact recommended Frequency preset when launched from Mood Guidance
  useEffect(() => {
    if (!suggestedFreqId) return;
    const found = FREQ_DATA.find((f) => f.id === suggestedFreqId);
    if (found) {
      setFcCondition(found.id);
      setFcMatch(found);
      setFlippedId(found.id);
      onToast(`Recommended beat ready: ${found.title} (${found.hzLabel})`);
    }
    onConsumeSuggestedFreq?.();
  }, [suggestedFreqId, onConsumeSuggestedFreq, onToast]);

  useEffect(() => {
    onFreqPlayingChange(freqPlaying);
  }, [freqPlaying, onFreqPlayingChange]);

  useEffect(() => {
    if (!freqPlaying) return;
    const id = window.setInterval(() => {
      setRemainingSec((s) => {
        if (s <= 1) {
          stopFreq(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [freqPlaying]);

  useEffect(() => {
    if (!freqPlaying) {
      cancelAnimationFrame(waveRafRef.current);
      return;
    }
    let phase = 0;
    const draw = () => {
      const c = waveCanvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, 150, 150);
          phase += 0.06;
          ctx.beginPath();
          for (let x = 14; x <= 136; x++) {
            const y = 75 + Math.sin(x * 0.09 + phase) * 14 * Math.sin(((x - 14) / 122) * Math.PI);
            if (x === 14) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }
      waveRafRef.current = requestAnimationFrame(draw);
    };
    waveRafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(waveRafRef.current);
  }, [freqPlaying]);

  const playFreq = (preset: FrequencyPreset) => {
    setActiveFreq(preset);
    setRemainingSec(preset.mins * 60);
    setFreqPlaying(true);
    audioRef.current?.play(preset.base, preset.beat, beatVol, ambType, ambVol);
  };

  const toggleFreqPlay = () => {
    if (!activeFreq) return;
    if (freqPlaying) {
      audioRef.current?.pause();
      setFreqPlaying(false);
    } else {
      audioRef.current?.resume();
      setFreqPlaying(true);
    }
  };

  const stopFreq = (finished = false) => {
    audioRef.current?.stop();
    setFreqPlaying(false);
    setActiveFreq(null);
    if (finished) onToast('Frequency session complete');
  };

  // ---- Breathe Garden State ----
  const [breathPattern, setBreathPattern] = useState<keyof typeof BREATH_PATTERNS>('gentle');
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathPhase, setBreathPhase] = useState('Ready');
  const [breathCount, setBreathCount] = useState<number | ''>('');
  const [breathScale, setBreathScale] = useState(1);
  const [breathDur, setBreathDur] = useState(600);
  const [groundingDone, setGroundingDone] = useState(false);
  const breathTimerRef = useRef<number | null>(null);
  const breathIntRef = useRef<number | null>(null);

  const stopBreathing = () => {
    if (breathTimerRef.current !== null) window.clearTimeout(breathTimerRef.current);
    if (breathIntRef.current !== null) window.clearInterval(breathIntRef.current);
    setBreathRunning(false);
    setBreathPhase('Ready');
    setBreathCount('');
    setBreathScale(1);
    setBreathDur(500);
  };

  useEffect(() => {
    return () => stopBreathing();
  }, []);

  const startBreathing = () => {
    if (breathRunning) {
      stopBreathing();
      return;
    }
    setBreathRunning(true);
    const steps = BREATH_PATTERNS[breathPattern].steps;
    let idx = 0;
    const runStep = () => {
      const s = steps[idx % steps.length];
      setBreathPhase(s.phase);
      setBreathDur(s.duration);
      setBreathScale(s.scale);
      let sec = Math.ceil(s.duration / 1000);
      setBreathCount(sec);
      if (breathIntRef.current !== null) window.clearInterval(breathIntRef.current);
      breathIntRef.current = window.setInterval(() => {
        sec -= 1;
        if (sec > 0) setBreathCount(sec);
      }, 1000);
      breathTimerRef.current = window.setTimeout(() => {
        idx += 1;
        runStep();
      }, s.duration);
    };
    runStep();
  };

  // ---- Mood Check-In State ----
  const [selectedMood, setSelectedMood] = useState<(typeof MOOD_OPTIONS)[number] | null>(null);
  const [moodTrigger, setMoodTrigger] = useState('');
  const [atmEnabled, setAtmEnabled] = useState(true);
  const [moodTip, setMoodTip] = useState('');
  const [moodLoading, setMoodLoading] = useState(false);

  const handleSelectMood = (m: (typeof MOOD_OPTIONS)[number]) => {
    setSelectedMood(m);
    if (atmEnabled) {
      onMoodAccent(m.accentHex);
      onToast(`Atmosphere: ${m.label} (visual only)`);
    }
  };

  const saveMood = async (withAI: boolean) => {
    if (!selectedMood) return;
    const entry: MoodEntry = {
      emoji: selectedMood.emoji,
      label: selectedMood.label,
      trigger: moodTrigger.trim(),
      time: new Date().toLocaleString(),
    };
    onUpdateMoods([entry, ...moods].slice(0, 60));
    setMoodTrigger('');
    if (!withAI) {
      onToast('Mood check-in saved privately');
      return;
    }
    setMoodLoading(true);
    try {
      const d = await askAureviaAI({
        message: `Mood: ${selectedMood.label}. ${entry.trigger} Give a calm 2-sentence reflection.`,
        sessionId: `mood-${Date.now()}`,
        language: 'english',
        settings: aiSettings,
      });
      setMoodTip(d.reply || 'Thank you for checking in with yourself today.');
    } catch {
      setMoodTip('Thank you for pausing to check in. Be gentle with yourself today.');
    }
    setMoodLoading(false);
  };

  // ---- Daily Habits State ----
  const [habitInput, setHabitInput] = useState('');
  const addHabit = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    onUpdateHabits([...habits, { text: clean, done: false }]);
    setHabitInput('');
  };
  const doneCount = habits.filter((h) => h.done).length;
  const pct = habits.length ? doneCount / habits.length : 0;

  const tabs: { id: WellnessTab; label: string; icon: typeof Waves }[] = [
    { id: 'frequency', label: 'Frequency Lake', icon: Waves },
    { id: 'breathe', label: 'Breathe Garden', icon: Wind },
    { id: 'mood', label: 'Mood Check-In', icon: Smile },
    { id: 'habits', label: 'Daily Habits', icon: Sprout },
  ];

  // Mood summary counts
  const moodCounts = moods.reduce<Record<string, number>>((acc, m) => {
    acc[m.label] = (acc[m.label] || 0) + 1;
    return acc;
  }, {});

  return (
    <section
      id="showcase"
      className="relative flex min-h-screen w-full flex-col items-center justify-center px-3.5 sm:px-8 py-14 sm:py-28"
    >
      <div className="mx-auto w-full max-w-6xl">
        {/* Centered Header */}
        <div className="mx-auto max-w-2xl text-center mb-6 sm:mb-11">
          <span className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-bold tracking-[0.2em] sm:tracking-[0.22em] text-[#F5C451] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
            OFFLINE CALM SANCTUARIES
          </span>
          <h2 className="mt-2.5 sm:mt-4 font-display text-2xl sm:text-4xl md:text-5xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
            Calm sanctuaries{' '}
            <span className="text-[#F5C451]">in action</span>
          </h2>
          <p className="mt-2.5 sm:mt-4 text-xs sm:text-base text-slate-300">
            Frequency Lake, Breathe Garden, Mood Check-In, and Daily Habits run privately right inside your browser—even offline.
          </p>
        </div>

        {/* Dark Elevated Showcase Frame framed externally by the luminous WebGL insect halo */}
        <div
          data-swarm-anchor="showcase"
          className="relative z-10 overflow-hidden rounded-[28px] bg-[#0B1221] border border-[#F5C451]/20 shadow-2xl shadow-black/60"
        >
          {/* Window Bar & 4 Real Wellness Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-7 py-3.5 sm:py-4 bg-white/[0.02]">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300/75" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <span className="ml-1 text-[11px] sm:text-xs font-medium text-slate-300/85">
                aurevia.sanctuary · offline-first
              </span>
            </div>

            <div className="no-scrollbar flex flex-nowrap sm:flex-wrap items-center gap-1 overflow-x-auto rounded-full bg-white/5 p-1 border border-white/10 max-w-full">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onTabChange(t.id)}
                    className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium transition-all cursor-pointer ${
                      active ? 'bg-[#F5C451] text-[#070C17] font-bold shadow-sm' : 'text-slate-300/75 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 sm:p-8 min-h-[360px] sm:min-h-[430px]">
            {/* TAB 1: FREQUENCY LAKE (12 3D flip cards + real Web Audio engine) */}
            {activeTab === 'frequency' && (
              <div className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-sky-300">According to Tesla,</p>
                    <h3 className="font-display text-lg font-bold text-white">Frequency Lake — Binaural Beats</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Best effect ke liye Earphones use karein • 100% Offline Web Audio
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={fcCondition}
                      onChange={(e) => setFcCondition(e.target.value)}
                      className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-slate-100 outline-none"
                    >
                      {FREQ_DATA.map((f) => (
                        <option key={f.id} value={f.id}>{f.title}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const found = FREQ_DATA.find((f) => f.id === fcCondition) || FREQ_DATA[0];
                        setFcMatch(found);
                        setFlippedId(found.id);
                      }}
                      className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      Suggest My Frequency
                    </button>
                  </div>
                </div>

                {fcMatch && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-100">
                    <span>
                      {fcMatch.emoji} Best Match: <strong>{fcMatch.title} ({fcMatch.hzLabel})</strong> — {fcMatch.desc}
                    </span>
                    <button
                      type="button"
                      onClick={() => playFreq(fcMatch)}
                      className="rounded-lg bg-sky-400 px-3 py-1 font-bold text-slate-950 cursor-pointer"
                    >
                      Play Now
                    </button>
                  </div>
                )}

                {activeFreq && (
                  <div className="flex flex-col md:flex-row items-center gap-6 rounded-2xl border border-sky-400/35 bg-white/[0.04] p-5">
                    <div className="relative flex h-[150px] w-[150px] shrink-0 items-center justify-center">
                      <div className="absolute inset-2 rounded-full border-2 border-sky-400/45 bg-sky-500/10 freq-breathing" />
                      <canvas ref={waveCanvasRef} width={150} height={150} className="relative z-10" />
                      <div className="pointer-events-none absolute z-20 text-center">
                        <div className="text-xl">{activeFreq.emoji}</div>
                        <div className="font-mono text-xs font-bold text-white mt-0.5 tabular-nums">
                          {String(Math.floor(remainingSec / 60)).padStart(2, '0')}:
                          {String(remainingSec % 60).padStart(2, '0')}
                        </div>
                      </div>
                    </div>

                    <div className="flex-1 w-full space-y-3 text-center md:text-left">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sky-300">
                          {activeFreq.hzLabel}
                        </p>
                        <h4 className="font-display text-xl font-bold text-white">{activeFreq.title}</h4>
                        <p className="text-xs text-slate-400">{activeFreq.desc}</p>
                      </div>

                      <div className="flex flex-wrap justify-center md:justify-start gap-2">
                        {[5, 10, 15, 20].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setRemainingSec(m * 60)}
                            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-slate-200 hover:border-sky-400 cursor-pointer"
                          >
                            {m}m
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2.5">
                          <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                            <span>Beat Volume</span>
                            <span className="tabular-nums">{beatVol}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={beatVol}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setBeatVol(v);
                              audioRef.current?.setBeatVolume(v);
                            }}
                            className="w-full accent-[#2563EB]"
                          />
                        </div>
                        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2.5">
                          <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                            <select
                              value={ambType}
                              onChange={(e) => {
                                const t = e.target.value as AmbientNoiseType;
                                setAmbType(t);
                                audioRef.current?.setAmbientType(t);
                              }}
                              className="bg-slate-900 text-sky-300 outline-none text-[11px]"
                            >
                              <option value="none">Ambient: Off</option>
                              <option value="rain">Soft Rain</option>
                              <option value="ocean">Ocean Waves</option>
                              <option value="brown">Brown Noise</option>
                            </select>
                            <span className="tabular-nums">{ambVol}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={ambVol}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setAmbVol(v);
                              audioRef.current?.setAmbientVolume(v);
                            }}
                            className="w-full accent-sky-400"
                          />
                        </div>
                      </div>

                      <div className="flex justify-center md:justify-start gap-2.5">
                        <button
                          type="button"
                          onClick={toggleFreqPlay}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                        >
                          {freqPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          {freqPlaying ? 'Pause' : 'Resume'}
                        </button>
                        <button
                          type="button"
                          onClick={() => stopFreq(false)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 px-4 py-2 text-xs font-semibold text-rose-300 cursor-pointer"
                        >
                          <Square className="h-3 w-3" />
                          Stop
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                  {FREQ_DATA.map((f) => {
                    const flipped = flippedId === f.id;
                    return (
                      <div
                        key={f.id}
                        className={`freq-card-wrap cursor-pointer ${flipped ? 'flipped' : ''}`}
                        onClick={() => setFlippedId(flipped ? null : f.id)}
                      >
                        <div className="freq-card-inner">
                          <div className="freq-face flex flex-col items-center justify-center border border-white/10 bg-white/[0.04] p-4 text-center hover:border-[#2563EB]/60 transition-colors">
                            <span className="text-3xl mb-2">{f.emoji}</span>
                            <h4 className="font-display text-sm font-bold text-white">{f.title}</h4>
                            <p className="text-[11px] text-slate-400 mt-0.5">{f.tag}</p>
                          </div>
                          <div className="freq-face freq-back flex flex-col justify-between border border-sky-400/45 bg-gradient-to-br from-[#172554] to-[#0F172A] p-3.5 text-center">
                            <div>
                              <span className="text-[11px] font-bold text-sky-300">{f.hzLabel}</span>
                              <p className="mt-1.5 text-[11px] leading-snug text-slate-200">{f.desc}</p>
                            </div>
                            <div className="flex items-center justify-between border-t border-white/10 pt-2">
                              <span className="text-[10px] text-slate-400 tabular-nums">{f.mins}m</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playFreq(f);
                                }}
                                className="rounded-lg bg-sky-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer"
                              >
                                Play
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: BREATHE GARDEN + 3-2-1 GROUNDING */}
            {activeTab === 'breathe' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
                  <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                    {(Object.keys(BREATH_PATTERNS) as (keyof typeof BREATH_PATTERNS)[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          stopBreathing();
                          setBreathPattern(k);
                        }}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                          breathPattern === k
                            ? 'bg-[#2563EB] text-white'
                            : 'border border-white/15 text-slate-300 hover:border-white/35'
                        }`}
                      >
                        {BREATH_PATTERNS[k].label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400 mb-6">{BREATH_PATTERNS[breathPattern].subtitle}</p>

                  <div className="flex justify-center py-6">
                    <div
                      className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-2 border-sky-400/55 bg-[#2563EB]/20 transition-transform ease-in-out"
                      style={{
                        transform: `scale(${breathScale})`,
                        transitionDuration: `${breathDur}ms`,
                      }}
                    >
                      <span className="font-display text-base font-bold text-sky-200">{breathPhase}</span>
                      {breathCount !== '' && (
                        <span className="font-mono text-2xl font-bold text-white tabular-nums">{breathCount}</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={startBreathing}
                      className="rounded-full bg-[#2563EB] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      {breathRunning ? 'Pause' : 'Start Breathing'}
                    </button>
                    {breathRunning && (
                      <button
                        type="button"
                        onClick={stopBreathing}
                        className="rounded-full border border-rose-400/40 px-5 py-2.5 text-xs font-semibold text-rose-300 cursor-pointer"
                      >
                        Stop
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-3.5">
                  <h3 className="font-display text-lg font-bold text-white">3-2-1 Room Grounding</h3>
                  <p className="text-xs text-slate-400">
                    Optional exercises to help slow down. Never force breath-holding.
                  </p>
                  <input
                    type="text"
                    placeholder="3 things you can SEE around you..."
                    className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-sky-400"
                  />
                  <input
                    type="text"
                    placeholder="2 things you can TOUCH right now..."
                    className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-sky-400"
                  />
                  <input
                    type="text"
                    placeholder="1 sound you can HEAR right now..."
                    className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => setGroundingDone(true)}
                    className="w-full rounded-full bg-sky-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300 cursor-pointer"
                  >
                    I'm Back in the Present
                  </button>
                  {groundingDone && (
                    <p className="text-center text-xs text-sky-300">
                      Nice work. Take one gentle breath—you are right here, right now.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: MOOD CHECK-IN */}
            {activeTab === 'mood' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-[11px] text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={atmEnabled}
                        onChange={(e) => {
                          setAtmEnabled(e.target.checked);
                          if (!e.target.checked) onMoodAccent('#F5C451');
                        }}
                        className="accent-[#2563EB]"
                      />
                      <span>Mood-Responsive Swarm Atmosphere (Visual Only)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => onMoodAccent('#F5C451')}
                      className="text-sky-300 underline cursor-pointer"
                    >
                      Return to Default
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    {MOOD_OPTIONS.map((m) => {
                      const active = selectedMood?.label === m.label;
                      return (
                        <button
                          key={m.label}
                          type="button"
                          onClick={() => handleSelectMood(m)}
                          className={`flex flex-col items-center gap-1.5 rounded-2xl border px-4 py-3 w-24 transition-all cursor-pointer ${
                            active
                              ? 'border-sky-400 bg-[#2563EB]/25 text-white'
                              : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          <span className="text-2xl">{m.emoji}</span>
                          <span className="text-xs font-medium">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedMood && (
                    <div className="space-y-3 pt-2">
                      <input
                        type="text"
                        value={moodTrigger}
                        onChange={(e) => setMoodTrigger(e.target.value)}
                        placeholder="1-line reflection (optional)..."
                        className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-sky-400"
                      />
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => saveMood(false)}
                          className="flex-1 rounded-full border border-white/20 py-2.5 text-xs font-semibold text-white hover:border-sky-400 cursor-pointer"
                        >
                          Save Locally Only
                        </button>
                        <button
                          type="button"
                          disabled={moodLoading}
                          onClick={() => saveMood(true)}
                          className="flex-1 rounded-full bg-[#2563EB] py-2.5 text-xs font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                        >
                          {moodLoading ? 'Reflecting…' : 'Save & Get AI Reflection'}
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedMood && MOOD_PLAYBOOKS[selectedMood.label] && (
                    <div
                      className="rounded-2xl border p-4 space-y-3"
                      style={{
                        borderColor: `${selectedMood.color}45`,
                        background: `linear-gradient(135deg, ${selectedMood.color}12, rgba(15,23,42,0.7))`,
                      }}
                    >
                      <div>
                        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.15em]" style={{ color: selectedMood.color }}>
                          Smart Suggestion for {selectedMood.emoji} {selectedMood.label}
                        </div>
                        <h4 className="mt-0.5 font-display text-sm font-extrabold text-white">
                          {MOOD_PLAYBOOKS[selectedMood.label].headline}
                        </h4>
                        <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                          {MOOD_PLAYBOOKS[selectedMood.label].scienceNote}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {MOOD_PLAYBOOKS[selectedMood.label].steps.map((st) => {
                          const SIcon = PLAYBOOK_ICONS[st.icon];
                          return (
                            <button
                              key={st.stage}
                              type="button"
                              onClick={() => {
                                if (onLaunchMoodAction) {
                                  onLaunchMoodAction(st.action);
                                } else if (st.action.type === 'tab') {
                                  const fid = st.action.freqId;
                                  if (fid) {
                                    const found = FREQ_DATA.find((f) => f.id === fid);
                                    if (found) {
                                      setFcCondition(found.id);
                                      setFcMatch(found);
                                      setFlippedId(found.id);
                                    }
                                  }
                                  onTabChange(st.action.tab);
                                }
                              }}
                              className="flex flex-col justify-between gap-2 rounded-xl border border-white/12 bg-[#0B1221]/90 p-3 text-left transition-all hover:-translate-y-0.5 hover:bg-[#131D31] cursor-pointer"
                            >
                              <div>
                                <div className="flex items-center gap-1.5 font-mono text-[9px] font-extrabold uppercase tracking-[0.1em]" style={{ color: st.accentHex }}>
                                  <SIcon className="h-3 w-3 shrink-0" />
                                  <span className="truncate">{st.stage.replace(/^STEP \d+ • /, '')}</span>
                                </div>
                                <div className="mt-1 text-[11.5px] font-bold text-white leading-snug">
                                  {st.featureName}
                                </div>
                              </div>
                              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold" style={{ color: st.accentHex }}>
                                {st.cta} <ArrowRight className="h-3 w-3" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {moodTip && (
                    <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-4 text-xs leading-relaxed text-sky-100">
                      <div className="font-bold text-sky-300 mb-1">AUREVIA reflects:</div>
                      {moodTip}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 space-y-4">
                  {moods.length > 0 && (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2">
                      <h4 className="text-xs font-bold text-white">Recent Mood Summary</h4>
                      {Object.entries(moodCounts).map(([label, count]) => (
                        <div key={label} className="flex items-center gap-2 text-xs text-slate-300">
                          <span className="w-24 truncate">{label}</span>
                          <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-[#2563EB]"
                              style={{ width: `${Math.round((count / moods.length) * 100)}%` }}
                            />
                          </div>
                          <span className="w-6 text-right tabular-nums text-slate-400">{count}x</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-xs font-bold text-white">Recent Check-Ins</h4>
                      {moods.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onUpdateMoods([])}
                          className="text-[11px] text-rose-300 hover:underline cursor-pointer"
                        >
                          Clear All
                        </button>
                      )}
                    </div>
                    <div data-lenis-prevent className="space-y-2 max-h-52 overflow-y-auto overscroll-contain">
                      {moods.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500">No check-ins yet.</p>
                      ) : (
                        moods.map((m, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/60 p-2.5"
                          >
                            <span className="text-xl">{m.emoji}</span>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-semibold text-white">{m.label}</div>
                              <div className="truncate text-[10px] text-slate-400">{m.time}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onUpdateMoods(moods.filter((_, i) => i !== idx))}
                              className="text-slate-400 hover:text-rose-300 cursor-pointer"
                              aria-label="Delete mood"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: DAILY HABITS */}
            {activeTab === 'habits' && (
              <div className="max-w-2xl mx-auto space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold text-white">Daily Habits</h3>
                    <p className="text-xs text-slate-400">Small, gentle steps at your own pace. No guilt, no streaks.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-sky-300 tabular-nums">
                      {doneCount}/{habits.length} done
                    </span>
                    <svg width="26" height="26" viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3" />
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray="56.5"
                        strokeDashoffset={56.5 * (1 - pct)}
                        transform="rotate(-90 12 12)"
                        style={{ transition: 'stroke-dashoffset 0.35s ease' }}
                      />
                    </svg>
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={habitInput}
                    onChange={(e) => setHabitInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') addHabit(habitInput);
                    }}
                    placeholder='e.g., "10 min walk"'
                    className="flex-1 rounded-xl border border-white/15 bg-slate-900/70 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => addHabit(habitInput)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {QUICK_HABITS.map((qh) => (
                    <button
                      key={qh}
                      type="button"
                      onClick={() => addHabit(qh)}
                      className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-sky-200 hover:border-sky-400 cursor-pointer"
                    >
                      + {qh}
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {habits.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-white/12 py-10 text-center text-xs text-slate-400">
                      No habits yet. Add one tiny gentle intention above.
                    </p>
                  ) : (
                    habits.map((h, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const next = habits.map((item, i) =>
                              i === idx ? { ...item, done: !item.done } : item,
                            );
                            onUpdateHabits(next);
                          }}
                          className={`flex h-6 w-6 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                            h.done ? 'border-sky-400 bg-sky-400 text-slate-950' : 'border-white/25 text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className={`flex-1 text-sm ${
                            h.done ? 'line-through text-slate-500' : 'text-white'
                          }`}
                        >
                          {h.text}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateHabits(habits.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-300 cursor-pointer"
                          aria-label="Delete habit"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
