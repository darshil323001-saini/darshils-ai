import { useEffect, useMemo, useRef, useState } from 'react';
import { ROTATING_SUBTITLES } from '../data/aureviaContent';

interface PreloaderProps {
  visible: boolean;
  onEnter: () => void;
}

interface Pt {
  x: number;
  y: number;
}

interface CrackBranch {
  points: Pt[];
  width: number;
  depth: number; // 0 = main drought chasm, 1 = major clay plate split, 2 = hairline fracture
}

/** Deterministic pseudo-random generator for organic drought soil geometry */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an asymmetric, jagged, multi-branching drought-earth fissure network
 * using midpoint displacement — looks like dry parched ground cracking after drought!
 */
function buildDroughtCrackNetwork(): {
  branches: CrackBranch[];
  spawnPoints: Pt[];
} {
  const rng = mulberry32(42077);
  const branches: CrackBranch[] = [];
  const spawnPoints: Pt[] = [];

  function subdivide(a: Pt, b: Pt, roughness: number, depth: number): Pt[] {
    if (depth === 0) return [a, b];
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Perpendicular erratic displacement like snapping dry clay
    const nx = -dy / len;
    const ny = dx / len;
    const disp = (rng() - 0.5) * roughness;
    const mid = { x: mx + nx * disp, y: my + ny * disp };
    const left = subdivide(a, mid, roughness * 0.58, depth - 1);
    const right = subdivide(mid, b, roughness * 0.58, depth - 1);
    return [...left.slice(0, -1), ...right];
  }

  // Asymmetric crooked primary drought rupture wandering unpredictably across viewBox (640 x 180)
  const mainWaypoints: Pt[] = [
    { x: 18, y: 102 },
    { x: 112, y: 84 },
    { x: 196, y: 118 },
    { x: 274, y: 74 },
    { x: 336, y: 108 },
    { x: 408, y: 69 },
    { x: 492, y: 112 },
    { x: 564, y: 86 },
    { x: 624, y: 98 },
  ];

  const mainPts: Pt[] = [];
  for (let i = 0; i < mainWaypoints.length - 1; i++) {
    const seg = subdivide(mainWaypoints[i], mainWaypoints[i + 1], 24, 3);
    mainPts.push(...(i === 0 ? seg : seg.slice(1)));
  }
  branches.push({ points: mainPts, width: 7.5, depth: 0 });
  mainPts.forEach((p, i) => {
    if (i > 4 && i < mainPts.length - 4) spawnPoints.push(p);
  });

  // Major crooked drought mud-plate fractures branching off the main chasm
  const majorForks: Array<{ idx: number; end: Pt; w: number }> = [
    { idx: 10, end: { x: 42, y: 26 }, w: 3.4 },
    { idx: 15, end: { x: 146, y: 168 }, w: 3.8 },
    { idx: 21, end: { x: 214, y: 18 }, w: 4.1 },
    { idx: 27, end: { x: 288, y: 170 }, w: 3.5 },
    { idx: 33, end: { x: 344, y: 14 }, w: 4.4 },
    { idx: 40, end: { x: 452, y: 171 }, w: 3.6 },
    { idx: 47, end: { x: 496, y: 22 }, w: 3.9 },
    { idx: 54, end: { x: 598, y: 152 }, w: 3.0 },
    { idx: 56, end: { x: 592, y: 34 }, w: 2.8 },
  ];

  for (const fork of majorForks) {
    const start = mainPts[Math.min(fork.idx, mainPts.length - 1)];
    const pts = subdivide(start, fork.end, 34, 3);
    branches.push({ points: pts, width: fork.w, depth: 1 });
    pts.forEach((p, i) => {
      if (i > 0 && i < pts.length - 2 && i % 2 === 0) spawnPoints.push(p);
    });

    // Tertiary dry-clay hairline twigs splitting off each major fork
    const twigAnchor = pts[Math.floor(pts.length * (0.42 + rng() * 0.25))];
    if (twigAnchor) {
      const ang = (rng() > 0.5 ? 1 : -1) * (0.7 + rng() * 0.65);
      const len = 34 + rng() * 38;
      const dx = fork.end.x - start.x;
      const dy = fork.end.y - start.y;
      const baseAng = Math.atan2(dy, dx);
      const endPt = {
        x: Math.max(8, Math.min(632, twigAnchor.x + Math.cos(baseAng + ang) * len)),
        y: Math.max(8, Math.min(172, twigAnchor.y + Math.sin(baseAng + ang) * len)),
      };
      const twigPts = subdivide(twigAnchor, endPt, 14, 2);
      branches.push({ points: twigPts, width: 1.5, depth: 2 });
    }
  }

  return { branches, spawnPoints };
}

function ptsToPath(pts: Pt[]): string {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

/** Builds a variable-width jagged dark polygon around the main chasm so it widens/pinches organically */
function buildChasmPolygon(pts: Pt[], seed = 91): string {
  const rng = mulberry32(seed);
  const top: Pt[] = [];
  const bottom: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const next = pts[Math.min(i + 1, pts.length - 1)];
    const prev = pts[Math.max(i - 1, 0)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const endTaper = Math.sin((i / (pts.length - 1)) * Math.PI);
    const halfW = (1.2 + rng() * 5.8) * (0.28 + endTaper * 0.92);
    top.push({ x: p.x + nx * halfW, y: p.y + ny * halfW });
    bottom.push({ x: p.x - nx * halfW * (0.75 + rng() * 0.5), y: p.y - ny * halfW * (0.75 + rng() * 0.5) });
  }
  const poly = [...top, ...bottom.reverse()];
  return ptsToPath(poly) + ' Z';
}

interface EmergingBug {
  x: number;
  y: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  t: number;
  dur: number;
  size: number;
  species: 'ant' | 'beetle' | 'firefly';
  phase: number;
  golden: boolean;
}

function drawTinyBug(
  ctx: CanvasRenderingContext2D,
  species: EmergingBug['species'],
  size: number,
  phase: number,
  golden: boolean,
) {
  const body = golden ? '#F5C451' : '#8BA1C7';
  const head = golden ? '#FEF08A' : '#F5C451';
  const swing = Math.sin(phase) * size * 0.42;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = body;
  ctx.lineWidth = Math.max(0.85, size * 0.16);

  const legPairs = [
    [size * 0.15, size * 0.55, size * 0.72, 1],
    [-size * 0.02, -size * 0.08, size * 0.82, -1],
    [-size * 0.25, -size * 0.68, size * 0.72, 1],
  ];
  for (const [bx, lx, ly, sg] of legPairs) {
    ctx.beginPath();
    ctx.moveTo(bx, -size * 0.12);
    ctx.lineTo(lx + swing * sg, -ly);
    ctx.moveTo(bx, size * 0.12);
    ctx.lineTo(lx - swing * sg, ly);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(size * 0.55, -size * 0.1);
  ctx.lineTo(size * 0.98, -size * 0.34);
  ctx.moveTo(size * 0.55, size * 0.1);
  ctx.lineTo(size * 0.98, size * 0.34);
  ctx.stroke();

  if (species === 'beetle') {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(-size * 0.12, 0, size * 0.58, size * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(size * 0.46, 0, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (species === 'firefly') {
    const grd = ctx.createRadialGradient(-size * 0.56, 0, 0.5, -size * 0.56, 0, size * 1.15);
    grd.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
    grd.addColorStop(0.5, 'rgba(245, 196, 81, 0.35)');
    grd.addColorStop(1, 'rgba(245, 196, 81, 0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(-size * 0.56, 0, size * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.52, size * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-size * 0.5, 0, size * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(-size * 0.5, 0, size * 0.36, size * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0.04 * size, 0, size * 0.25, size * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(size * 0.44, 0, size * 0.21, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function Preloader({ visible, onEnter }: PreloaderProps) {
  const [revealed, setRevealed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [hoverCrack, setHoverCrack] = useState(false);
  const [subIdx, setSubIdx] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const crackBtnRef = useRef<HTMLButtonElement | null>(null);
  const hoverRef = useRef(false);
  hoverRef.current = hoverCrack;

  // Procedurally generate authentic dry-earth cracked drought fractures once
  const crackData = useMemo(() => buildDroughtCrackNetwork(), []);
  const chasmPath = useMemo(() => buildChasmPolygon(crackData.branches[0].points), [crackData]);

  useEffect(() => {
    const timer = window.setTimeout(() => setRevealed(true), 800);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      setSubIdx((i) => (i + 1) % ROTATING_SUBTITLES.length);
    }, 3000);
    return () => window.clearInterval(id);
  }, [visible]);

  const handleEnter = () => {
    if (exiting || !visible) return;
    setExiting(true);
    onEnter();
  };

  useEffect(() => {
    if (!visible || !revealed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleEnter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Insects continuously pour OUT of BOTH the main jagged chasm and side branching drought cracks -> into AUREVIA!
  useEffect(() => {
    if (!visible || exiting) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const bugs: EmergingBug[] = [];
    const speciesPool: EmergingBug['species'][] = ['ant', 'ant', 'beetle', 'firefly'];
    const spPts = crackData.spawnPoints;

    const spawnBug = () => {
      const btnEl = crackBtnRef.current;
      const cr = btnEl
        ? btnEl.getBoundingClientRect()
        : { left: vw * 0.25, top: vh * 0.58, width: vw * 0.5, height: 150 };

      // Map exact drought crack coordinates (viewBox 640x180) onto screen pixels!
      const p = spPts[Math.floor(Math.random() * spPts.length)] || { x: 320, y: 90 };
      const svgH = Math.min(cr.height - 24, (cr.width * 180) / 640);
      const startX = cr.left + (p.x / 640) * cr.width;
      const startY = cr.top + (p.y / 180) * Math.max(90, svgH);

      // Climb ALL the way up from the lower drought crack to merge right into the raised AUREVIA heading (~20–29% vh)!
      const textWidth = Math.min(vw * 0.72, 760);
      const endX = vw * 0.5 + (Math.random() - 0.5) * textWidth;
      const endY = vh * (0.20 + Math.random() * 0.085);

      const ctrlX = (startX + endX) * 0.5 + (Math.random() - 0.5) * 240;
      const ctrlY = (startY + endY) * 0.5 + (Math.random() - 0.5) * 60;

      bugs.push({
        x: startX,
        y: startY,
        startX,
        startY,
        ctrlX,
        ctrlY,
        endX,
        endY,
        t: 0,
        dur: 2.0 + Math.random() * 1.9,
        size: 4.8 + Math.random() * 3.4,
        species: speciesPool[Math.floor(Math.random() * speciesPool.length)],
        phase: Math.random() * Math.PI * 2,
        golden: Math.random() > 0.32,
      });
    };

    for (let i = 0; i < 42; i++) {
      spawnBug();
      bugs[bugs.length - 1].t = Math.random() * 0.92;
    }

    let last = performance.now();
    let spawnAcc = 0;
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, vw, vh);

      const rate = hoverRef.current ? 46 : 26;
      spawnAcc += dt * rate;
      while (spawnAcc >= 1 && bugs.length < 105) {
        spawnBug();
        spawnAcc -= 1;
      }

      for (let i = bugs.length - 1; i >= 0; i--) {
        const b = bugs[i];
        b.t += dt / b.dur;
        b.phase += dt * 18;
        if (b.t >= 1) {
          bugs.splice(i, 1);
          continue;
        }
        const u = b.t;
        const iu = 1 - u;
        const prevX = b.x;
        const prevY = b.y;
        const wiggle = Math.sin(b.phase * 0.55) * 4.2 * Math.sin(u * Math.PI);
        b.x = iu * iu * b.startX + 2 * iu * u * b.ctrlX + u * u * b.endX + wiggle;
        b.y = iu * iu * b.startY + 2 * iu * u * b.ctrlY + u * u * b.endY;

        const ang = u < 0.025 ? -Math.PI / 2 : Math.atan2(b.y - prevY, b.x - prevX);
        const fade = u < 0.1 ? u / 0.1 : u > 0.86 ? (1 - u) / 0.14 : 1;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fade)) * 0.96;
        ctx.translate(b.x, b.y);
        ctx.rotate(ang);
        drawTinyBug(ctx, b.species, b.size, b.phase, b.golden);
        ctx.restore();
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [visible, exiting, crackData]);

  if (!visible && !exiting) return null;

  return (
    <div
      className={`fixed inset-0 z-15 flex flex-col items-center justify-center transition-all duration-700 ease-out ${
        exiting ? 'opacity-0 pointer-events-none scale-[1.04]' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 78% 58% at 50% 42%, #111E36 0%, #070C17 72%)',
      }}
      aria-hidden={!visible}
    >
      {/* Live emerging colony canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full"
        style={{ zIndex: 2 }}
      />

      <div className="pointer-events-none absolute inset-x-6 sm:inset-x-8 top-7 flex items-center justify-between text-[11px] font-medium tracking-[0.22em] text-slate-400 uppercase z-10">
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451] shadow-[0_0_8px_#F5C451]" />
          An Interactive World of Mind
        </span>
        <span className="hidden sm:inline tabular-nums">10 Features • Privacy-First</span>
      </div>

      {/* Razor-clean subtle luminous wordmark guide behind WebGL insects so "AUREVIA" reads PERFECTLY on every screen! */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed left-1/2 -translate-x-1/2 -translate-y-1/2 select-none whitespace-nowrap text-center font-display font-black tracking-[0.14em] transition-opacity duration-700 ${
          exiting ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          top: '25%',
          zIndex: 1,
          fontSize: 'clamp(42px, 11.2vw, 134px)',
          backgroundImage: 'linear-gradient(90deg, rgba(147,180,232,0.28) 0%, rgba(245,196,81,0.34) 55%, rgba(245,196,81,0.42) 100%)',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
          WebkitTextStroke: '1px rgba(245, 196, 81, 0.22)',
          filter: 'drop-shadow(0 0 28px rgba(245, 196, 81, 0.22))',
        }}
      >
        AUREVIA
      </div>

      {/* Generous empty upper zone for raised WebGL "AUREVIA" wordmark — ZERO overlap with tagline or crack! */}
      <div
        className="relative z-10 flex flex-col items-center justify-end w-full max-w-5xl px-5 min-h-[82vh] pb-14"
        style={{ paddingTop: 'clamp(250px, 41vh, 360px)' }}
      >
        <h1 className="sr-only">AUREVIA</h1>

        <div
          className={`flex flex-col items-center text-center w-full transition-all duration-700 ease-out ${
            revealed && !exiting
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-4 pointer-events-none'
          }`}
        >
          <p className="font-display text-lg sm:text-2xl font-medium tracking-[-0.015em] text-slate-200">
            Untangle Your Mind,{' '}
            <span className="font-bold text-[#F5C451]">One Calm Step at a Time.</span>
          </p>

          <p className="mt-1.5 h-5 text-[11px] font-semibold tracking-[0.18em] uppercase text-sky-300/80">
            {ROTATING_SUBTITLES[subIdx]}
          </p>

          {/* REALISTIC DROUGHT-EARTH CRACKED GROUND FISSURE (Clickable ENTER trigger) */}
          <button
            ref={crackBtnRef}
            type="button"
            onClick={handleEnter}
            onMouseEnter={() => setHoverCrack(true)}
            onMouseLeave={() => setHoverCrack(false)}
            aria-label="Enter AUREVIA by clicking the cracked ground"
            className="group relative mt-4 w-full max-w-[640px] flex flex-col items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]/60 rounded-2xl"
          >
            {/* Subtle deep earth warmth shining softly from inside the dry cracks */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-16 top-1/2 -translate-y-1/2 h-24 rounded-full blur-3xl transition-all duration-500 ${
                hoverCrack ? 'bg-[#D97706]/30 scale-105' : 'bg-[#B45309]/16'
              }`}
            />

            <svg
              viewBox="0 0 640 180"
              fill="none"
              className={`relative w-full h-[126px] sm:h-[168px] overflow-visible transition-transform duration-500 ${
                hoverCrack ? 'scale-[1.02]' : 'scale-100'
              }`}
              aria-hidden="true"
            >
              <defs>
                <filter id="droughtDepth" x="-10%" y="-20%" width="120%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Layer 1: Raised cracked-clay lip shadow bevel (gives real 3D earth depth!) */}
              {crackData.branches.map((br, i) => (
                <path
                  key={`bevel-${i}`}
                  d={ptsToPath(br.points)}
                  stroke="rgba(148, 163, 184, 0.12)"
                  strokeWidth={br.width + (br.depth === 0 ? 5.5 : br.depth === 1 ? 3 : 1.5)}
                  strokeLinecap="round"
                  strokeLinejoin="miter"
                  transform="translate(0, 1.8)"
                />
              ))}

              {/* Layer 2: Warm amber/gold inner earth rim peeking subtly out of lower crack edges */}
              {crackData.branches.map((br, i) => (
                <path
                  key={`rim-${i}`}
                  d={ptsToPath(br.points)}
                  stroke="#F5C451"
                  strokeOpacity={
                    hoverCrack
                      ? br.depth === 0
                        ? '0.78'
                        : br.depth === 1
                          ? '0.52'
                          : '0.32'
                      : br.depth === 0
                        ? '0.45'
                        : br.depth === 1
                          ? '0.28'
                          : '0.16'
                  }
                  strokeWidth={br.width + (br.depth === 0 ? 2.6 : 1.2)}
                  strokeLinecap="round"
                  strokeLinejoin="miter"
                  filter={br.depth === 0 ? 'url(#droughtDepth)' : undefined}
                />
              ))}

              {/* Layer 3: Asymmetric deep variable-width dark chasm polygon (main crack!) */}
              <path d={chasmPath} fill="#010206" />

              {/* Layer 4: Pitch-black jagged inner fractures (true dry soil cracks!) */}
              {crackData.branches.map((br, i) => (
                <path
                  key={`void-${i}`}
                  d={ptsToPath(br.points)}
                  stroke="#020308"
                  strokeWidth={br.depth === 0 ? 4.2 : br.width * 0.72}
                  strokeLinecap="round"
                  strokeLinejoin="miter"
                />
              ))}
            </svg>

            {/* Small minimal ENTER label underneath the drought crack */}
            <span className="-mt-1 font-mono text-[10px] font-bold tracking-[0.44em] pl-[0.44em] uppercase text-[#F5C451]/85 group-hover:text-white transition-colors">
              ENTER
            </span>
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-6 inset-x-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400 z-10">
        <span className="hidden sm:inline tracking-[0.16em] uppercase text-[#F5C451]/75">
          Click the cracked ground to enter
        </span>
        <span>
          Not a doctor or emergency service • India: <strong className="text-slate-200">112</strong> / Tele-MANAS <strong className="text-slate-200">14416</strong>
        </span>
      </div>
    </div>
  );
}
