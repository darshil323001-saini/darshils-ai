import { useEffect, useRef } from 'react';
import type { InsectType } from '../types';

interface FallbackSwarm2DProps {
  entered: boolean;
  insectType: InsectType;
}

interface Bug2D {
  x: number;
  y: number;
  tx: number;
  ty: number;
  angle: number;
  size: number;
  phase: number;
  golden: boolean;
  seed: number;
}

/**
 * Pure HTML5 Canvas 2D fallback swarm for phones/WebViews/GPUs where WebGL is disabled,
 * unsupported, missing instancing, or loses context.
 * Guarantees "AUREVIA" and living animated insects/leaves ALWAYS remain crisp & visible!
 */
export function FallbackSwarm2D({ entered, insectType }: FallbackSwarm2DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const enteredRef = useRef(entered);
  enteredRef.current = entered;
  const modeRef = useRef(insectType);
  modeRef.current = insectType;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let colony: Bug2D[] = [];
    let scouts: Array<{ x: number; y: number; angle: number; phase: number; size: number }> = [];
    let pointerX = vw * 0.5;
    let pointerY = vh * 0.45;
    let pointerMoved = false;
    let lastMoveMs = performance.now();
    let patrolPhase = 0;

    const samplePreloaderPts = () => {
      const boxW = Math.min(vw * 0.92, 920);
      const boxH = Math.min(vh * 0.25, 220);
      const off = document.createElement('canvas');
      off.width = Math.max(300, Math.round(boxW));
      off.height = Math.max(120, Math.round(boxH));
      const octx = off.getContext('2d');
      if (!octx) return [];

      octx.clearRect(0, 0, off.width, off.height);
      const fontSize = Math.min(Math.floor(off.height * 0.68), Math.floor(off.width * 0.175));
      octx.font = `900 ${Math.max(46, fontSize)}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      const grd = octx.createLinearGradient(off.width * 0.12, 0, off.width * 0.88, 0);
      grd.addColorStop(0, '#93B4E8');
      grd.addColorStop(0.5, '#CBD5E1');
      grd.addColorStop(1, '#F5C451');
      octx.fillStyle = grd;
      octx.fillText('AUREVIA', off.width * 0.5, off.height * 0.52);

      const img = octx.getImageData(0, 0, off.width, off.height).data;
      const step = vw < 640 ? 4 : 5;
      const pts: Array<{ tx: number; ty: number; golden: boolean }> = [];
      const ox = (vw - off.width) * 0.5;
      const oy = vh * 0.25 - off.height * 0.5;

      for (let y = 0; y < off.height; y += step) {
        for (let x = 0; x < off.width; x += step) {
          const i = (y * off.width + x) * 4;
          if (img[i + 3] > 110) {
            pts.push({ tx: ox + x, ty: oy + y, golden: img[i] > 180 });
          }
        }
      }
      return pts;
    };

    const buildColony = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const pts = samplePreloaderPts();
      const maxCount = vw < 640 ? 520 : 880;
      const stride = Math.max(1, pts.length / maxCount);
      const next: Bug2D[] = [];
      for (let k = 0; k < pts.length && next.length < maxCount; k += stride) {
        const p = pts[Math.floor(k)];
        next.push({
          x: Math.random() * vw,
          y: Math.random() * vh,
          tx: p.tx,
          ty: p.ty,
          angle: Math.random() * Math.PI * 2,
          size: vw < 640 ? 3.2 + Math.random() * 1.1 : 3.9 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          golden: p.golden,
          seed: Math.random() * 100,
        });
      }
      colony = next;

      const scoutLen = vw < 640 ? 14 : 26;
      scouts = Array.from({ length: scoutLen }, (_, idx) => ({
        x: vw * 0.5,
        y: vh * 0.45,
        angle: 0,
        phase: idx * 0.8,
        size: idx === 0 ? 7.2 : 5.4,
      }));
    };

    const drawCreature = (
      x: number,
      y: number,
      ang: number,
      sz: number,
      phase: number,
      golden: boolean,
      isPlants: boolean,
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (isPlants) {
        ctx.fillStyle = golden ? '#34D399' : '#D97706';
        ctx.beginPath();
        ctx.ellipse(0, 0, sz * 0.9, sz * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      const body = golden ? '#F5C451' : '#93B4E8';
      const swing = Math.sin(phase) * sz * 0.4;
      ctx.strokeStyle = body;
      ctx.lineWidth = Math.max(0.7, sz * 0.17);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.1);
      ctx.lineTo(sz * 0.5 + swing, -sz * 0.7);
      ctx.moveTo(0, sz * 0.1);
      ctx.lineTo(sz * 0.5 - swing, sz * 0.7);
      ctx.moveTo(-sz * 0.28, -sz * 0.1);
      ctx.lineTo(-sz * 0.65 - swing, -sz * 0.68);
      ctx.moveTo(-sz * 0.28, sz * 0.1);
      ctx.lineTo(-sz * 0.65 + swing, sz * 0.68);
      ctx.stroke();

      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(-sz * 0.34, 0, sz * 0.44, sz * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = golden ? '#FEF08A' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(sz * 0.36, 0, sz * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const onMove = (e: Event) => {
      const pe = e as PointerEvent;
      if (typeof pe.clientX === 'number') {
        pointerX = pe.clientX;
        pointerY = pe.clientY;
        pointerMoved = true;
        lastMoveMs = performance.now();
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      pointerX = t.clientX;
      pointerY = t.clientY;
      pointerMoved = true;
      lastMoveMs = performance.now();
    };

    buildColony();
    window.addEventListener('resize', buildColony);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    let rafId = 0;
    let lastMs = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastMs) * 0.001);
      lastMs = now;
      elapsed += dt;

      ctx.clearRect(0, 0, vw, vh);
      const isEntered = enteredRef.current;
      const isPlants = modeRef.current === 'plants';

      // 1. Preloader: Crisp living insect wordmark "AUREVIA" (with subtle backing tint for readability!)
      if (!isEntered) {
        const fontSize = Math.min(Math.floor(Math.min(vh * 0.25, 220) * 0.68), Math.floor(Math.min(vw * 0.92, 920) * 0.175));
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.font = `900 ${Math.max(46, fontSize)}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const grd = ctx.createLinearGradient(vw * 0.18, 0, vw * 0.82, 0);
        grd.addColorStop(0, '#93B4E8');
        grd.addColorStop(1, '#F5C451');
        ctx.fillStyle = grd;
        ctx.fillText('AUREVIA', vw * 0.5, vh * 0.25);
        ctx.restore();

        const ease = 1 - Math.exp(-7.5 * dt);
        for (let i = 0; i < colony.length; i++) {
          const b = colony[i];
          b.phase += dt * 11;
          const tx = b.tx + Math.sin(elapsed * 2 + b.seed) * 0.85;
          const ty = b.ty + Math.cos(elapsed * 1.7 + b.seed) * 0.85;
          const dx = tx - b.x;
          const dy = ty - b.y;
          b.x += dx * ease;
          b.y += dy * ease;
          if (dx * dx + dy * dy > 0.25) b.angle = Math.atan2(dy, dx);
          drawCreature(b.x, b.y, b.angle, b.size, b.phase, b.golden, isPlants);
        }
      } else {
        // 2. Hero emblem ring formed by insects once entered
        const heroEl = document.querySelector<HTMLElement>('[data-swarm-anchor="hero"]');
        if (heroEl) {
          const r = heroEl.getBoundingClientRect();
          if (r.bottom > -40 && r.top < vh + 40 && r.width > 20) {
            const cx = r.left + r.width * 0.5;
            const cy = r.top + r.height * 0.5;
            const rad = r.width * 0.42;
            const ringCount = Math.min(48, colony.length);
            for (let i = 0; i < ringCount; i++) {
              const ang = (i / ringCount) * Math.PI * 2 + elapsed * 0.28;
              const bx = cx + Math.cos(ang) * rad;
              const by = cy + Math.sin(ang) * rad;
              drawCreature(bx, by, ang + Math.PI * 0.5, 5.0, elapsed * 10 + i, i % 3 === 0, isPlants);
            }
          }
        }
      }

      // 3. Living scout line following pointer/touch OR patrolling viewport gently on phones
      if (!pointerMoved || now - lastMoveMs > 2800) {
        patrolPhase += dt * 0.45;
        pointerX = vw * 0.5 + Math.sin(patrolPhase) * Math.max(70, vw * 0.36);
        pointerY = vh * 0.48 + Math.sin(patrolPhase * 2) * (vh * 0.24);
      }

      for (let k = 0; k < scouts.length; k++) {
        const s = scouts[k];
        const targetX = k === 0 ? pointerX : scouts[k - 1].x;
        const targetY = k === 0 ? pointerY : scouts[k - 1].y;
        const dx = targetX - s.x;
        const dy = targetY - s.y;
        const d = Math.hypot(dx, dy);
        if (k === 0 || d > 11) {
          const f = 1 - Math.exp(-(k === 0 ? 10 : 18) * dt);
          s.x += dx * f;
          s.y += dy * f;
          if (d > 0.4) s.angle = Math.atan2(dy, dx);
        }
        s.phase += dt * 15;
        drawCreature(s.x, s.y, s.angle, s.size, s.phase, k % 4 === 0, isPlants);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', buildColony);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 20,
        pointerEvents: 'none',
      }}
    />
  );
}
