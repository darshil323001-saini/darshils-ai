import { useEffect, useRef } from 'react';
import {
  Brain,
  Headphones,
  Lock,
  Mic,
  ArrowRight,
  Moon,
  BookOpen,
  CloudRain,
  Flame,
  ShieldAlert,
  Swords,
} from 'lucide-react';

interface InsectNoteBannerProps {
  onOpenChat: () => void;
  onOpenArena: () => void;
}

interface TextBug {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  angle: number;
  size: number;
  phase: number;
  golden: boolean;
  seed: number;
}

/**
 * First-page scrolling banner:
 *  - Giant, razor-clear insect-formed headline ("HOW AUREVIA HELPS") — zero unreadable tiny bug text!
 *  - Clean, high-contrast editorial breakdown grounded in the AUREVIA Deep Master Prompt:
 *    Psychological Hook -> 4 Power Pillars -> 4 Real-Life Scenarios -> Honest Boundary + CTA.
 */
export function InsectNoteBanner({ onOpenChat, onOpenArena }: InsectNoteBannerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let bugs: TextBug[] = [];
    let pointerX = -9999;
    let pointerY = -9999;
    let width = 1;
    let height = 1;

    const buildBugs = () => {
      const r = wrap.getBoundingClientRect();
      width = Math.max(320, Math.floor(r.width));
      const isNarrow = width < 640;
      height = isNarrow ? 150 : 190;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const off = document.createElement('canvas');
      off.width = width;
      off.height = height;
      const octx = off.getContext('2d')!;
      octx.clearRect(0, 0, width, height);
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';

      const stack = '"Plus Jakarta Sans", "Inter", system-ui, sans-serif';
      if (isNarrow) {
        octx.font = `900 ${Math.floor(width * 0.13)}px ${stack}`;
        octx.fillStyle = '#F5C451';
        octx.fillText('HOW AUREVIA', width * 0.5, height * 0.34);
        octx.fillStyle = '#93B4E8';
        octx.fillText('HELPS YOU', width * 0.5, height * 0.72);
      } else {
        const fontSize = Math.min(92, Math.max(54, Math.floor(width * 0.08)));
        octx.font = `900 ${fontSize}px ${stack}`;
        const grd = octx.createLinearGradient(width * 0.14, 0, width * 0.86, 0);
        grd.addColorStop(0, '#93B4E8');
        grd.addColorStop(0.32, '#F5C451');
        grd.addColorStop(1, '#F5C451');
        octx.fillStyle = grd;
        octx.fillText('HOW AUREVIA HELPS', width * 0.5, height * 0.52);
      }

      const img = octx.getImageData(0, 0, width, height).data;
      const step = isNarrow ? 3 : 4;
      const candidates: Array<{ x: number; y: number; golden: boolean }> = [];

      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          const i = (y * width + x) * 4;
          if (img[i + 3] > 125) {
            const golden = img[i] > 180;
            candidates.push({ x, y, golden });
          }
        }
      }

      const maxBugs = isNarrow ? 650 : 1200;
      const stride = Math.max(1, candidates.length / maxBugs);
      const next: TextBug[] = [];
      for (let k = 0; k < candidates.length && next.length < maxBugs; k += stride) {
        const pt = candidates[Math.floor(k)];
        next.push({
          x: pt.x + (Math.random() - 0.5) * 18,
          y: pt.y + (Math.random() - 0.5) * 18,
          tx: pt.x,
          ty: pt.y,
          vx: 0,
          vy: 0,
          angle: Math.random() * Math.PI * 2,
          size: isNarrow ? 3.2 + Math.random() * 1.1 : 3.9 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2,
          golden: pt.golden,
          seed: Math.random() * 100,
        });
      }
      bugs = next;
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointerX = e.clientX - r.left;
      pointerY = e.clientY - r.top;
    };
    const onLeave = () => {
      pointerX = -9999;
      pointerY = -9999;
    };

    buildBugs();
    canvas.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerleave', onLeave);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => buildBugs()) : null;
    ro?.observe(wrap);

    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now * 0.001;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < bugs.length; i++) {
        const b = bugs[i];
        b.phase += dt * 11;

        let tx = b.tx + Math.sin(t * 2.0 + b.seed) * 1.15;
        let ty = b.ty + Math.cos(t * 1.7 + b.seed * 1.2) * 1.15;

        const dx = b.x - pointerX;
        const dy = b.y - pointerY;
        const d2 = dx * dx + dy * dy;
        if (d2 < 3600 && d2 > 1) {
          const d = Math.sqrt(d2);
          const push = (1 - d / 60) * 34;
          tx += (dx / d) * push;
          ty += (dy / d) * push;
        }

        b.vx = (b.vx + (tx - b.x) * 10 * dt) * Math.pow(0.75, dt * 60);
        b.vy = (b.vy + (ty - b.y) * 10 * dt) * Math.pow(0.75, dt * 60);
        b.x += b.vx * (dt * 60) * 0.24;
        b.y += b.vy * (dt * 60) * 0.24;

        const spd = Math.hypot(b.vx, b.vy);
        if (spd > 0.35) b.angle = Math.atan2(b.vy, b.vx);
        else b.angle += Math.sin(t * 2.4 + b.seed) * 0.02;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);

        const col = b.golden ? '#F5C451' : '#93B4E8';
        const swing = Math.sin(b.phase) * b.size * 0.35;
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(0.65, b.size * 0.16);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -b.size * 0.1);
        ctx.lineTo(b.size * 0.42 + swing, -b.size * 0.62);
        ctx.moveTo(0, b.size * 0.1);
        ctx.lineTo(b.size * 0.42 - swing, b.size * 0.62);
        ctx.moveTo(-b.size * 0.26, -b.size * 0.1);
        ctx.lineTo(-b.size * 0.56 - swing, -b.size * 0.58);
        ctx.moveTo(-b.size * 0.26, b.size * 0.1);
        ctx.lineTo(-b.size * 0.56 + swing, b.size * 0.58);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(-b.size * 0.32, 0, b.size * 0.42, b.size * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = b.golden ? '#FEF08A' : '#E2E8F0';
        ctx.beginPath();
        ctx.arc(b.size * 0.34, 0, b.size * 0.21, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      ro?.disconnect();
    };
  }, []);

  const pillars = [
    {
      icon: Brain,
      color: '#F5C451',
      title: 'Mind — Break Overthinking Loops',
      desc: 'Spots "what-if" spirals and self-doubt using CBT reframing & ACT principles, turning messy thoughts into 1 realistic next step.',
    },
    {
      icon: Mic,
      color: '#38BDF8',
      title: 'Voice & Body — Calm the System',
      desc: 'Unfiltered voice mode when typing feels heavy, plus guided 4-6 / 4-4-6 / Box breathing and 3-2-1 sensory grounding.',
    },
    {
      icon: Headphones,
      color: '#A78BFA',
      title: 'Sound & 3D World — Quiet Focus',
      desc: 'Offline binaural / Tesla-inspired frequency sessions with rain, ocean, and auto-ducking ambient music inside an interactive WebGL colony.',
    },
    {
      icon: Lock,
      color: '#34D399',
      title: 'Privacy — Zero Account Friction',
      desc: 'No forced login. Chats, moods, and zero-guilt habits stay inside your browser localStorage with JSON export & one-click delete.',
    },
  ];

  const scenarios = [
    {
      icon: BookOpen,
      label: 'Student Exam Stress',
      text: 'Breaks syllabus overwhelm into calm 2-minute perspective and one focused step instead of panic.',
    },
    {
      icon: Moon,
      label: 'Late-Night Overthinking',
      text: 'Interrupts 2 AM racing loops with the 4-Step Clarity Flow and natural Indian voice playback.',
    },
    {
      icon: CloudRain,
      label: 'Low Mood & Isolation',
      text: 'A judgment-free space in English, Hinglish, or हिंदी to say what feels hard to say out loud.',
    },
    {
      icon: Flame,
      label: 'Burnout Recovery',
      text: 'Pairs gentle breathwork, offline ambient soundscapes, and zero-streak daily habits.',
    },
  ];

  return (
    <section
      aria-label="How AUREVIA Helps"
      className="relative z-10 mx-auto w-full max-w-7xl px-3.5 sm:px-8 pt-2 pb-12 sm:pt-4 sm:pb-24"
    >
      <div className="rounded-3xl sm:rounded-[2rem] border border-[#F5C451]/25 bg-[#0B1221]/88 p-4 sm:p-10 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.8)] backdrop-blur-sm overflow-hidden">
        <div className="flex items-center justify-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#F5C451] mb-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451] shadow-[0_0_8px_#F5C451]" />
          INNER LIGHT & CLARITY • LIVING SWARM HEADLINE
        </div>

        {/* ONLY the giant bold headline is made of insects -> 100% razor legible! */}
        <div ref={wrapRef} className="w-full relative">
          <canvas
            ref={canvasRef}
            className="w-full block cursor-crosshair"
            aria-label="HOW AUREVIA HELPS"
          />
        </div>

        {/* Psychological Hook */}
        <p className="mx-auto mt-1 sm:mt-2 max-w-2xl text-center font-display text-sm sm:text-2xl font-bold tracking-[-0.02em] text-white leading-snug">
          When your mind won’t stop replaying the same loop,{' '}
          <span className="text-[#F5C451]">AUREVIA helps you pause, reframe, and breathe again.</span>
        </p>

        {/* 4 Core Power Pillars (crisp 2x2 grid on phones — zero awkward truncation!) */}
        <div className="mt-5 sm:mt-8 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {pillars.map(({ icon: Icon, color, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-white/10 bg-[#0E1626]/95 p-3 sm:p-5 flex flex-col gap-1.5 sm:gap-2 hover:border-white/25 transition-colors"
            >
              <span
                className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: `${color}1F`,
                  borderColor: `${color}55`,
                  color,
                  boxShadow: `0 0 18px -6px ${color}80`,
                }}
              >
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <h3 className="mt-0.5 sm:mt-1 font-display text-[12px] sm:text-sm font-extrabold text-white leading-snug">{title}</h3>
              <p className="text-[10.5px] sm:text-xs leading-relaxed text-slate-300">{desc}</p>
            </div>
          ))}
        </div>

        {/* Mobile swipe cue for real-life scenario deck */}
        <div className="mt-4 flex items-center justify-between px-0.5 lg:hidden">
          <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Real-Life Scenarios
          </span>
          <span className="text-[10px] font-semibold text-[#F5C451]/85">Swipe →</span>
        </div>

        {/* 4 Real-Life Scenarios (silky snap-swipe deck on phones, 4-col grid on desktop!) */}
        <div className="no-scrollbar mt-2 lg:mt-6 -mx-4 px-4 lg:mx-0 lg:px-0 flex lg:grid lg:grid-cols-4 gap-2.5 lg:gap-3 overflow-x-auto lg:overflow-visible snap-x snap-mandatory scroll-smooth pb-1">
          {scenarios.map(({ icon: Icon, label, text }) => (
            <div
              key={label}
              className="w-[74vw] max-w-[260px] lg:w-auto lg:max-w-none shrink-0 snap-start rounded-2xl border border-[#F5C451]/20 bg-[#131D31]/82 p-3.5 sm:p-4"
            >
              <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-[#F5C451]">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </div>
              <p className="mt-1.5 text-[11px] sm:text-[11.5px] leading-relaxed text-slate-300">{text}</p>
            </div>
          ))}
        </div>

        {/* Playful Anger-Release Arena Spotlight inside Note */}
        <div className="mt-4 sm:mt-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 sm:gap-4 rounded-2xl border border-rose-400/35 bg-gradient-to-r from-rose-500/12 via-[#131D31]/90 to-[#0E1626]/95 p-3.5 sm:p-5 shadow-lg">
          <div className="flex items-start gap-3 sm:gap-3.5">
            <span className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-rose-400/50 bg-rose-500/20 text-rose-300 shadow-[0_0_20px_-4px_rgba(244,63,94,0.65)]">
              <Swords className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            </span>
            <div>
              <div className="font-mono text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.16em] sm:tracking-[0.18em] text-rose-300">
                FEATURE 09 • SAFE ANGER & FRUSTRATION RELEASE
              </div>
              <h3 className="mt-0.5 font-display text-base sm:text-lg font-extrabold text-white">
                Fight with Enemy <span className="text-rose-300">(Manhoos)</span>
              </h3>
              <p className="mt-1 text-[11.5px] sm:text-[13px] leading-relaxed text-slate-200 max-w-2xl">
                Kisi baat par gussa aa raha hai ya kisi ki wajah se tumhara din kharab ho gaya? Real life mein tension rakhne ke bajay, us pareshani ko <strong className="text-rose-200">“Hamari Musibat”</strong> ka custom naam dekar is playful 2.5D arena mein safely stress release karo — phir halka aur shaant feel karke reflection par wapas aao.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenArena}
            className="w-full md:w-auto justify-center shrink-0 inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-3 md:py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-500/30 hover:bg-rose-400 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Swords className="h-3.5 w-3.5" />
            Open Fight with Enemy (Manhoos)
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Honest Boundary + Low-Pressure CTA */}
        <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-center justify-between gap-3.5 sm:gap-4 border-t border-white/10 pt-4 sm:pt-5">
          <div className="flex items-center gap-2 text-[10.5px] sm:text-[11px] text-slate-400 text-center sm:text-left">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            <span>
              Reflection companion, <strong className="text-slate-200">not a doctor or psychiatrist</strong>. Urgent help (India):{' '}
              <strong className="text-white">112</strong> / Tele-MANAS <strong className="text-white">14416</strong>.
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenChat}
            className="w-full sm:w-auto justify-center shrink-0 inline-flex items-center gap-2 rounded-full bg-[#F5C451] px-6 py-3 text-xs font-bold text-[#070C17] hover:bg-[#FDE047] transition-all hover:-translate-y-0.5 cursor-pointer shadow-lg shadow-[#F5C451]/25"
          >
            Try a 2-minute reflection
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
