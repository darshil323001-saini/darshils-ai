import { useEffect, useRef, useState } from 'react';
import type { SwarmSettings } from '../types';

type BotanicalKind =
  | 'green-leaf'
  | 'dry-leaf'
  | 'twig'
  | 'dew'
  | 'fern'
  | 'sprout'
  | 'clover'
  | 'pollen';

interface BotanicalItem {
  kind: BotanicalKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  size: number;
  depth: number; // 0.35 (far bg) .. 1.0 (near fg)
  alpha: number;
  seed: number;
  toneIdx: number;
  hasDewBead: boolean;
  life: number; // -1 for persistent ambient, >0 for temporary click burst
  maxLife: number;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  tint: 'dew' | 'sage';
}

interface PlantsOverlayCanvasProps {
  active: boolean;
  settings: SwarmSettings;
  overChat?: boolean;
}

const GREEN_TONES = ['#34D399', '#22C55E', '#4ADE80', '#2F8F63', '#5BB98A'];
const DRY_TONES = ['#D97706', '#C27828', '#B45309', '#9A6340', '#8B5E3C'];
const BARK_TONES = ['#7A5A43', '#664936', '#8E6B50'];
const POLLEN_TONES = ['#FEF3C7', '#BBF7D0', '#D1FAE5', '#BAE6FD'];

const BASE_AMBIENT_COUNT = 82;
const MAX_BURST_ITEMS = 64;
const MAX_RIPPLES = 28;

function pickKind(i: number): BotanicalKind {
  const m = i % 100;
  if (m < 28) return 'green-leaf'; // 28% tender green leaves
  if (m < 44) return 'dry-leaf';   // 16% dry autumn leaves
  if (m < 54) return 'twig';       // 10% forked branches & twigs
  if (m < 68) return 'dew';        // 14% glistening water/dew droplets
  if (m < 75) return 'fern';       // 7% delicate fern fronds
  if (m < 82) return 'sprout';     // 7% tiny buds/sprouts
  if (m < 88) return 'clover';     // 6% clover clusters
  return 'pollen';                 // 12% pollen motes & moss specks
}

function createAmbientItem(index: number, w: number, h: number): BotanicalItem {
  const kind = pickKind(index);
  const depthPick = index % 3;
  const depth = depthPick === 0 ? 0.36 : depthPick === 1 ? 0.68 : 1.0;
  const seed = Math.random() * 100;

  let size = 14;
  if (kind === 'green-leaf') size = (11 + Math.random() * 11) * (0.65 + depth * 0.55);
  else if (kind === 'dry-leaf') size = (12 + Math.random() * 12) * (0.65 + depth * 0.55);
  else if (kind === 'twig') size = (20 + Math.random() * 20) * (0.65 + depth * 0.5);
  else if (kind === 'dew') size = (4.5 + Math.random() * 5.2) * (0.68 + depth * 0.45);
  else if (kind === 'fern') size = (20 + Math.random() * 16) * (0.65 + depth * 0.5);
  else if (kind === 'sprout') size = (10 + Math.random() * 6) * (0.7 + depth * 0.45);
  else if (kind === 'clover') size = (8 + Math.random() * 6) * (0.7 + depth * 0.45);
  else size = (1.6 + Math.random() * 2.6) * (0.7 + depth * 0.4);

  const isDroplet = kind === 'dew';
  const baseAlpha =
    kind === 'pollen'
      ? 0.28 + depth * 0.3
      : kind === 'twig'
        ? 0.3 + depth * 0.3
        : kind === 'dew'
          ? 0.38 + depth * 0.35
          : 0.26 + depth * 0.34;

  return {
    kind,
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * (isDroplet ? 6 : 16) * depth,
    vy: isDroplet ? (26 + Math.random() * 34) * depth : (6 + Math.random() * 14) * depth,
    angle: isDroplet ? Math.PI * 0.5 : Math.random() * Math.PI * 2,
    spin: isDroplet ? 0 : (Math.random() - 0.5) * (kind === 'dry-leaf' ? 0.55 : 0.32),
    size,
    depth,
    alpha: baseAlpha,
    seed,
    toneIdx: Math.floor(Math.random() * 5),
    hasDewBead: kind === 'green-leaf' && Math.random() > 0.55,
    life: -1,
    maxLife: -1,
  };
}

function drawGreenLeaf(ctx: CanvasRenderingContext2D, item: BotanicalItem, time: number) {
  const s = item.size;
  const col = GREEN_TONES[item.toneIdx % GREEN_TONES.length];
  const sway = Math.sin(time * 1.4 + item.seed) * s * 0.12;

  // Delicate stem
  ctx.strokeStyle = 'rgba(74, 154, 108, 0.72)';
  ctx.lineWidth = Math.max(0.8, s * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 1.25, sway * 0.2);
  ctx.quadraticCurveTo(-s * 0.9, 0, -s * 0.65, 0);
  ctx.stroke();

  // Soft gradient leaf blade
  const grad = ctx.createLinearGradient(-s * 0.7, -s * 0.5, s, s * 0.4);
  grad.addColorStop(0, '#164E38');
  grad.addColorStop(0.45, col);
  grad.addColorStop(1, '#86EFAC');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-s * 0.68, 0);
  ctx.bezierCurveTo(-s * 0.35, -s * 0.58, s * 0.38, -s * 0.56, s * 1.05, sway);
  ctx.bezierCurveTo(s * 0.38, s * 0.56, -s * 0.35, s * 0.58, -s * 0.68, 0);
  ctx.closePath();
  ctx.fill();

  // Midrib & subtle lateral veins
  ctx.strokeStyle = 'rgba(209, 250, 229, 0.48)';
  ctx.lineWidth = Math.max(0.6, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(-s * 0.64, 0);
  ctx.quadraticCurveTo(s * 0.18, sway * 0.4, s * 0.94, sway);
  ctx.stroke();

  ctx.lineWidth = Math.max(0.45, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, 0);
  ctx.lineTo(s * 0.06, -s * 0.28);
  ctx.moveTo(s * 0.14, sway * 0.2);
  ctx.lineTo(s * 0.4, -s * 0.26);
  ctx.moveTo(-s * 0.12, 0);
  ctx.lineTo(s * 0.14, s * 0.26);
  ctx.moveTo(s * 0.2, sway * 0.2);
  ctx.lineTo(s * 0.46, s * 0.22);
  ctx.stroke();

  // Optional tiny glistening dew bead resting on leaf blade
  if (item.hasDewBead) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
    ctx.beginPath();
    ctx.arc(s * 0.32, -s * 0.12, Math.max(1.2, s * 0.11), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(s * 0.29, -s * 0.15, Math.max(0.5, s * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDryLeaf(ctx: CanvasRenderingContext2D, item: BotanicalItem) {
  const s = item.size;
  const col = DRY_TONES[item.toneIdx % DRY_TONES.length];

  // Crooked dry stem
  ctx.strokeStyle = 'rgba(120, 78, 48, 0.75)';
  ctx.lineWidth = Math.max(0.75, s * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 1.15, -s * 0.1);
  ctx.quadraticCurveTo(-s * 0.8, s * 0.08, -s * 0.58, 0);
  ctx.stroke();

  // Warm curled autumn leaf silhouette
  const grad = ctx.createLinearGradient(-s * 0.6, -s * 0.45, s, s * 0.45);
  grad.addColorStop(0, '#5B3A24');
  grad.addColorStop(0.5, col);
  grad.addColorStop(1, '#F59E0B');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-s * 0.6, 0);
  ctx.quadraticCurveTo(-s * 0.34, -s * 0.36, -s * 0.14, -s * 0.22);
  ctx.quadraticCurveTo(s * 0.08, -s * 0.58, s * 0.36, -s * 0.32);
  ctx.quadraticCurveTo(s * 0.72, -s * 0.34, s * 1.0, s * 0.04);
  ctx.quadraticCurveTo(s * 0.68, s * 0.34, s * 0.32, s * 0.26);
  ctx.quadraticCurveTo(s * 0.04, s * 0.55, -s * 0.22, s * 0.2);
  ctx.quadraticCurveTo(-s * 0.42, s * 0.3, -s * 0.6, 0);
  ctx.closePath();
  ctx.fill();

  // Warm dry veins
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.38)';
  ctx.lineWidth = Math.max(0.5, s * 0.04);
  ctx.beginPath();
  ctx.moveTo(-s * 0.56, 0);
  ctx.quadraticCurveTo(s * 0.2, -s * 0.04, s * 0.9, s * 0.03);
  ctx.stroke();
}

function drawTwig(ctx: CanvasRenderingContext2D, item: BotanicalItem) {
  const s = item.size;
  const col = BARK_TONES[item.toneIdx % BARK_TONES.length];
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Main slender twig
  ctx.lineWidth = Math.max(1.2, s * 0.085);
  ctx.beginPath();
  ctx.moveTo(-s * 0.95, s * 0.1);
  ctx.quadraticCurveTo(-s * 0.1, -s * 0.08, s * 0.85, -s * 0.04);
  ctx.stroke();

  // Upper fork
  ctx.lineWidth = Math.max(0.9, s * 0.055);
  ctx.beginPath();
  ctx.moveTo(-s * 0.18, -s * 0.01);
  ctx.quadraticCurveTo(s * 0.18, -s * 0.3, s * 0.56, -s * 0.46);
  ctx.stroke();

  // Lower fork
  ctx.beginPath();
  ctx.moveTo(s * 0.12, -s * 0.02);
  ctx.quadraticCurveTo(s * 0.42, s * 0.24, s * 0.68, s * 0.4);
  ctx.stroke();

  // Tiny green sprouting leaf buds at fork tips
  const buds: [number, number, number][] = [
    [s * 0.92, -s * 0.04, 0.15],
    [s * 0.6, -s * 0.5, -0.5],
    [s * 0.72, s * 0.42, 0.65],
  ];
  ctx.fillStyle = '#4ADE80';
  for (const [bx, by, ba] of buds) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ba);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(2, s * 0.14), Math.max(1, s * 0.07), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDew(ctx: CanvasRenderingContext2D, item: BotanicalItem) {
  const s = item.size;
  // Soft radial crystal droplet (head points +X, tail tapers -X)
  const grad = ctx.createRadialGradient(s * 0.18, -s * 0.18, s * 0.08, 0, 0, s * 1.15);
  grad.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
  grad.addColorStop(0.5, 'rgba(125, 211, 252, 0.45)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-s * 1.25, 0);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.35, s * 0.15, -s * 0.85, s * 0.75, -s * 0.5);
  ctx.bezierCurveTo(s * 1.12, -s * 0.28, s * 1.12, s * 0.28, s * 0.75, s * 0.5);
  ctx.bezierCurveTo(s * 0.15, s * 0.85, -s * 0.55, s * 0.35, -s * 1.25, 0);
  ctx.closePath();
  ctx.fill();

  // Crisp translucent rim
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
  ctx.lineWidth = 0.75;
  ctx.stroke();

  // Specular glint highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.ellipse(s * 0.38, -s * 0.24, Math.max(1.0, s * 0.3), Math.max(0.55, s * 0.14), -0.35, 0, Math.PI * 2);
  ctx.fill();
}

function drawFern(ctx: CanvasRenderingContext2D, item: BotanicalItem, time: number) {
  const s = item.size;
  const flex = Math.sin(time * 1.1 + item.seed) * s * 0.08;

  ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
  ctx.lineWidth = Math.max(0.8, s * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.95, 0);
  ctx.quadraticCurveTo(0, flex * 0.5, s * 0.95, flex);
  ctx.stroke();

  ctx.fillStyle = 'rgba(52, 211, 153, 0.7)';
  const pairs = 6;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const px = -s * 0.7 + t * s * 1.4;
    const py = flex * t;
    const len = s * (0.42 - t * 0.24);
    const wid = Math.max(1.2, s * (0.11 - t * 0.05));

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.92);
    ctx.beginPath();
    ctx.ellipse(len * 0.5, 0, len * 0.55, wid, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(0.92);
    ctx.beginPath();
    ctx.ellipse(len * 0.5, 0, len * 0.55, wid, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSprout(ctx: CanvasRenderingContext2D, item: BotanicalItem) {
  const s = item.size;
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.76)';
  ctx.lineWidth = Math.max(0.85, s * 0.08);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.85, 0);
  ctx.quadraticCurveTo(-s * 0.2, 0, s * 0.25, 0);
  ctx.stroke();

  ctx.fillStyle = '#4ADE80';
  ctx.save();
  ctx.translate(s * 0.25, 0);
  ctx.rotate(-0.65);
  ctx.beginPath();
  ctx.ellipse(s * 0.35, 0, s * 0.42, s * 0.21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#34D399';
  ctx.save();
  ctx.translate(s * 0.25, 0);
  ctx.rotate(0.65);
  ctx.beginPath();
  ctx.ellipse(s * 0.35, 0, s * 0.42, s * 0.21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawClover(ctx: CanvasRenderingContext2D, item: BotanicalItem) {
  const s = item.size;
  ctx.fillStyle = 'rgba(52, 211, 153, 0.74)';
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.arc(s * 0.32, -s * 0.14, s * 0.26, 0, Math.PI * 2);
    ctx.arc(s * 0.32, s * 0.14, s * 0.26, 0, Math.PI * 2);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(209, 250, 229, 0.55)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.8, s * 0.1), 0, Math.PI * 2);
  ctx.fill();
}

function drawPollen(ctx: CanvasRenderingContext2D, item: BotanicalItem, time: number) {
  const s = item.size * (0.85 + 0.22 * Math.sin(time * 2.5 + item.seed));
  const col = POLLEN_TONES[item.toneIdx % POLLEN_TONES.length];
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 2.4);
  grad.addColorStop(0, col);
  grad.addColorStop(0.5, 'rgba(134, 239, 172, 0.28)');
  grad.addColorStop(1, 'rgba(134, 239, 172, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, s * 2.4, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Calm dark-theme Botanical Overlay Layer (active only in "Plants" mode).
 * Renders layered parallax green leaves, dry autumn leaves, forked woody twigs,
 * glistening gravity-driven water/dew droplets with concentric ripples, fern fronds,
 * clover clusters, sprouts, and drifting pollen motes without blocking any UI interaction.
 */
export function PlantsOverlayCanvas({ active, settings, overChat = false }: PlantsOverlayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const settingsRef = useRef<SwarmSettings>(settings);
  const [shouldRender, setShouldRender] = useState(active);

  settingsRef.current = settings;

  useEffect(() => {
    if (active) {
      setShouldRender(true);
      return;
    }
    const id = window.setTimeout(() => setShouldRender(false), 450);
    return () => window.clearTimeout(id);
  }, [active]);

  useEffect(() => {
    if (!shouldRender) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const maxPool = Math.round(BASE_AMBIENT_COUNT * 1.45);
    const ambient: BotanicalItem[] = Array.from({ length: maxPool }, (_, i) =>
      createAmbientItem(i, width, height),
    );
    const bursts: BotanicalItem[] = [];
    const ripples: Ripple[] = [];

    let pointerX = width * 0.5;
    let pointerY = height * 0.5;
    let pointerVX = 0;
    let pointerVY = 0;
    let pointerActive = false;
    let pointerDown = false;
    let lastHoldBurstMs = 0;
    let lastWakeRippleMs = 0;

    const spawnRipple = (x: number, y: number, tint: 'dew' | 'sage' = 'dew', maxRadius = 64) => {
      if (ripples.length >= MAX_RIPPLES) ripples.shift();
      ripples.push({ x, y, radius: 4, maxRadius, alpha: tint === 'dew' ? 0.56 : 0.42, tint });
    };

    const spawnCluster = (x: number, y: number, count: number) => {
      spawnRipple(x, y, 'dew', 52 + Math.random() * 28);
      if (!reducedMotion) {
        window.setTimeout(() => spawnRipple(x, y, 'sage', 82 + Math.random() * 24), 110);
      }
      const n = reducedMotion ? Math.min(3, count) : count;
      for (let i = 0; i < n; i++) {
        if (bursts.length >= MAX_BURST_ITEMS) bursts.shift();
        const angle = (i / n) * Math.PI * 2 + Math.random() * 0.7;
        const speed = 42 + Math.random() * 90;
        const kinds: BotanicalKind[] = ['green-leaf', 'dry-leaf', 'dew', 'sprout', 'clover', 'pollen'];
        const kind = kinds[i % kinds.length];
        bursts.push({
          kind,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (kind === 'dew' ? 18 : 28),
          angle: angle,
          spin: (Math.random() - 0.5) * 2.4,
          size:
            kind === 'pollen'
              ? 2.2 + Math.random() * 2.4
              : kind === 'dew'
                ? 4.8 + Math.random() * 3.8
                : 9.5 + Math.random() * 9.5,
          depth: 0.95,
          alpha: 0.88,
          seed: Math.random() * 50,
          toneIdx: Math.floor(Math.random() * 5),
          hasDewBead: kind === 'green-leaf' && Math.random() > 0.5,
          life: 0,
          maxLife: 2.2 + Math.random() * 1.4,
        });
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!pointerActive) {
        pointerX = e.clientX;
        pointerY = e.clientY;
        pointerActive = true;
        return;
      }
      pointerVX = Math.max(-45, Math.min(45, e.clientX - pointerX));
      pointerVY = Math.max(-45, Math.min(45, e.clientY - pointerY));
      pointerX = e.clientX;
      pointerY = e.clientY;

      const speed = Math.hypot(pointerVX, pointerVY);
      const now = performance.now();
      if (!reducedMotion && speed > 18 && now - lastWakeRippleMs > 260) {
        lastWakeRippleMs = now;
        spawnRipple(pointerX, pointerY, 'dew', 36 + Math.min(28, speed * 0.6));
      }
    };

    const onDown = (e: PointerEvent) => {
      pointerDown = true;
      pointerX = e.clientX;
      pointerY = e.clientY;
      lastHoldBurstMs = performance.now();
      spawnCluster(e.clientX, e.clientY, 8);
    };

    const onUp = () => {
      pointerDown = false;
    };

    const onLeave = () => {
      pointerActive = false;
      pointerDown = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointerleave', onLeave);

    let rafId = 0;
    let lastMs = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.04, (now - lastMs) * 0.001);
      lastMs = now;

      const { density, speed, glow } = settingsRef.current;
      const motionScale = (reducedMotion ? 0.25 : 1.0) * speed;
      elapsed += dt * motionScale;

      if (pointerDown && now - lastHoldBurstMs > 290) {
        lastHoldBurstMs = now;
        spawnCluster(pointerX, pointerY, 4);
      }

      pointerVX *= Math.exp(-5 * dt);
      pointerVY *= Math.exp(-5 * dt);

      ctx.clearRect(0, 0, width, height);

      const targetAmbientCount = Math.min(
        maxPool,
        Math.max(16, Math.round(BASE_AMBIENT_COUNT * density)),
      );
      const glowAlphaScale = Math.max(0.32, Math.min(1.25, 0.45 + glow * 0.58));

      // Draw & update ambient layered botanical elements (back to front by depth)
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < targetAmbientCount; i++) {
          if (i % 3 !== layer) continue;
          const item = ambient[i];
          const isDew = item.kind === 'dew';

          // Gentle wind sway & gravity drift
          const breezeX = Math.sin(elapsed * 0.55 + item.seed + item.y * 0.003) * 18 * item.depth;
          let targetVx = (isDew ? 3 : 10 + breezeX * 0.85) * item.depth;
          let targetVy = isDew ? (34 + item.size * 2.2) * item.depth : (10 + item.depth * 14);

          if (item.kind === 'pollen') {
            targetVx = Math.cos(elapsed * 0.7 + item.seed) * 14;
            targetVy = Math.sin(elapsed * 0.6 + item.seed * 1.3) * 9 - 2;
          } else if (item.kind === 'twig') {
            targetVy *= 0.62;
          } else if (item.kind === 'dry-leaf') {
            targetVx += Math.sin(elapsed * 1.05 + item.seed) * 16;
            targetVy *= 0.82;
          }

          // Smooth pointer wake & gentle orbital attraction for nearby twigs/leaves
          if (pointerActive && !reducedMotion) {
            const dx = item.x - pointerX;
            const dy = item.y - pointerY;
            const d2 = dx * dx + dy * dy;
            const reach = 170;
            if (d2 < reach * reach && d2 > 9) {
              const d = Math.sqrt(d2);
              const f = 1 - d / reach;
              // Soft swirl + gentle pointer velocity wake
              item.vx += (pointerVX * 0.42 + (-dy / d) * 26 * item.depth) * f * dt * 2.4;
              item.vy += (pointerVY * 0.42 + (dx / d) * 22 * item.depth) * f * dt * 2.4;
              if ((item.kind === 'twig' || item.kind === 'green-leaf') && d > 52 && d < 140) {
                item.vx -= (dx / d) * 12 * f * dt;
                item.vy -= (dy / d) * 12 * f * dt;
              }
            }
          }

          const ease = 1 - Math.exp(-1.9 * dt);
          item.vx += (targetVx - item.vx) * ease;
          item.vy += (targetVy - item.vy) * ease;

          item.x += item.vx * dt * motionScale;
          item.y += item.vy * dt * motionScale;

          if (isDew) {
            item.angle = Math.atan2(item.vy, item.vx);
          } else {
            item.angle += item.spin * dt * motionScale + Math.sin(elapsed * 1.2 + item.seed) * 0.004;
          }

          // Seamless wrapping across viewport edges + soft dew impact ripple near bottom
          const pad = item.size * 2.4 + 14;
          if (item.y > height + pad) {
            if (isDew && item.depth > 0.6 && !reducedMotion && Math.random() > 0.55) {
              spawnRipple(item.x, height - 10, 'dew', 32 + item.size * 2);
            }
            item.y = -pad;
            item.x = Math.random() * width;
          } else if (item.y < -pad) {
            item.y = height + pad;
          }
          if (item.x > width + pad) item.x = -pad;
          else if (item.x < -pad) item.x = width + pad;

          ctx.save();
          ctx.translate(item.x, item.y);
          ctx.rotate(item.angle);
          ctx.globalAlpha = Math.min(0.92, item.alpha * glowAlphaScale);

          if (item.kind === 'green-leaf') drawGreenLeaf(ctx, item, elapsed);
          else if (item.kind === 'dry-leaf') drawDryLeaf(ctx, item);
          else if (item.kind === 'twig') drawTwig(ctx, item);
          else if (item.kind === 'dew') drawDew(ctx, item);
          else if (item.kind === 'fern') drawFern(ctx, item, elapsed);
          else if (item.kind === 'sprout') drawSprout(ctx, item);
          else if (item.kind === 'clover') drawClover(ctx, item);
          else drawPollen(ctx, item, elapsed);

          ctx.restore();
        }
      }

      // Draw & update click-burst botanical clusters
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        const prog = b.life / b.maxLife;
        const fade = prog < 0.15 ? prog / 0.15 : 1 - (prog - 0.15) / 0.85;
        b.vx *= Math.exp(-2.1 * dt);
        b.vy += (b.kind === 'dew' ? 95 : 42) * dt;
        b.x += b.vx * dt * Math.max(0.55, motionScale * 0.85);
        b.y += b.vy * dt * Math.max(0.55, motionScale * 0.85);
        b.angle = b.kind === 'dew' ? Math.atan2(b.vy, b.vx) : b.angle + b.spin * dt;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.globalAlpha = Math.max(0, fade * b.alpha * glowAlphaScale);

        if (b.kind === 'green-leaf') drawGreenLeaf(ctx, b, elapsed);
        else if (b.kind === 'dry-leaf') drawDryLeaf(ctx, b);
        else if (b.kind === 'dew') drawDew(ctx, b);
        else if (b.kind === 'sprout') drawSprout(ctx, b);
        else if (b.kind === 'clover') drawClover(ctx, b);
        else drawPollen(ctx, b, elapsed);

        ctx.restore();
      }

      // Draw & update concentric water-drop ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.radius += (54 + r.maxRadius * 0.45) * dt * Math.max(0.45, motionScale);
        const p = r.radius / r.maxRadius;
        if (p >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const a = (1 - p) * r.alpha * glowAlphaScale;
        ctx.save();
        ctx.strokeStyle =
          r.tint === 'dew'
            ? `rgba(186, 230, 253, ${a.toFixed(3)})`
            : `rgba(110, 231, 183, ${a.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.6, 1.8 * (1 - p));
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();

        if (r.radius > 10) {
          ctx.strokeStyle = `rgba(224, 242, 254, ${(a * 0.45).toFixed(3)})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius * 0.62, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 pointer-events-none select-none transition-opacity duration-500 ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ zIndex: overChat ? 49 : 21 }}
    />
  );
}
