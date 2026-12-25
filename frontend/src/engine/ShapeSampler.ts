import type { ShapeId } from '../types';

export interface SampledPoint {
  /** Offset relative to anchor center in pixel space (scaled to container size) */
  x: number;
  y: number;
  /** Normalized base color [0..1] */
  r: number;
  g: number;
  b: number;
  /** 0 = fixed charcoal/navy structure, 1 = royal blue accent (tintable dynamically) */
  accentWeight: number;
  /** Relative size factor so edges/details read razor-sharp */
  scale: number;
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// Deterministic PRNG so shapes never randomly shimmer/pop across resizes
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

function shuffleInPlace<T>(arr: T[], seed: number) {
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

/**
 * Samples (x, y, r, g, b, accentWeight) from an offscreen HTML5 canvas,
 * prioritizing edge contours while maintaining uniform fill density so
 * typography and detailed anatomical insect illustrations stay ultra-crisp.
 */
function sampleCanvas(
  canvas: HTMLCanvasElement,
  targetCount: number,
  seed: number,
  scaleFactor = 1.0,
): SampledPoint[] {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, w, h).data;

  const edgePts: SampledPoint[] = [];
  const fillPts: SampledPoint[] = [];

  // Adaptive step so large canvases don't over-allocate
  const stride = Math.max(1, Math.floor(Math.min(w, h) / 220));
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const rand = mulberry32(seed + 17);

  for (let y = stride; y < h - stride; y += stride) {
    for (let x = stride; x < w - stride; x += stride) {
      const i = (y * w + x) * 4;
      const a = img[i + 3];
      if (a < 70) continue;

      const r = img[i] / 255;
      const g = img[i + 1] / 255;
      const b = img[i + 2] / 255;

      // Detect strong edge pixels via alpha neighbor difference
      const aL = img[(y * w + (x - stride)) * 4 + 3];
      const aR = img[(y * w + (x + stride)) * 4 + 3];
      const aU = img[((y - stride) * w + x) * 4 + 3];
      const aD = img[((y + stride) * w + x) * 4 + 3];
      const isEdge = aL < 100 || aR < 100 || aU < 100 || aD < 100;

      // Measure how strongly royal-blue the pixel is vs deep navy (#1A2B49 vs #2563EB)
      const blueness = Math.max(0, Math.min(1, (b - 0.36) / 0.52));

      const pt: SampledPoint = {
        x: (x - halfW + (rand() - 0.5) * stride * 0.7) * scaleFactor,
        y: (y - halfH + (rand() - 0.5) * stride * 0.7) * scaleFactor,
        r,
        g,
        b,
        accentWeight: blueness,
        scale: isEdge ? 0.92 + rand() * 0.18 : 0.8 + rand() * 0.34,
      };

      if (isEdge) edgePts.push(pt);
      else fillPts.push(pt);
    }
  }

  shuffleInPlace(edgePts, seed + 3);
  shuffleInPlace(fillPts, seed + 9);

  // Use up to 52% edges for crisp silhouettes, rest filled evenly
  const out: SampledPoint[] = [];
  const edgeQuota = Math.min(edgePts.length, Math.floor(targetCount * 0.52));
  for (let i = 0; i < edgeQuota; i++) out.push(edgePts[i]);

  const fillQuota = Math.min(fillPts.length, targetCount - out.length);
  for (let i = 0; i < fillQuota; i++) out.push(fillPts[i]);

  // Pad if canvas was sparser than targetCount
  if (out.length === 0) {
    const [nr, ng, nb] = hexToRgbNorm('#2563EB');
    for (let i = 0; i < targetCount; i++) {
      const ang = (i / targetCount) * Math.PI * 2;
      out.push({ x: Math.cos(ang) * 90, y: Math.sin(ang) * 90, r: nr, g: ng, b: nb, accentWeight: 1, scale: 1 });
    }
    return out;
  }

  const baseLen = out.length;
  let k = 0;
  while (out.length < targetCount) {
    const src = out[k % baseLen];
    out.push({
      x: src.x + (rand() - 0.5) * 3.5,
      y: src.y + (rand() - 0.5) * 3.5,
      r: src.r,
      g: src.g,
      b: src.b,
      accentWeight: src.accentWeight,
      scale: src.scale * (0.85 + rand() * 0.25),
    });
    k++;
  }

  shuffleInPlace(out, seed + 41);
  return out;
}

/**
 * Generates target particle coordinates for any of the 6 section shapes,
 * scaled accurately to the target anchor dimensions in DOM pixels.
 */
export function sampleShape(
  shape: ShapeId,
  count: number,
  width: number,
  height: number,
): SampledPoint[] {
  switch (shape) {
    case 'preloader':
      return samplePreloaderText(count, width, height);
    case 'hero':
      return sampleHeroEmblem(count, width, height);
    case 'features':
      return sampleSideViewInsect(count, width, height);
    case 'workflow':
      return sampleWorkflowInsect(count, width, height);
    case 'showcase':
      return sampleShowcaseHalo(count, width, height);
    case 'closing':
      return sampleInsectWithLeaf(count, width, height);
  }
}

/** Preloader: ultra-crisp, razor-legible "AUREVIA" wordmark with clean gradient & ZERO stray noise dots */
function samplePreloaderText(count: number, width: number, height: number): SampledPoint[] {
  const cw = 960;
  const ch = 260;

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  // Generous bold tracked letters so A, U, R, E, V, I, A have crisp wide gaps between strokes
  const fontSize = 158;
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const grad = ctx.createLinearGradient(cw * 0.1, 0, cw * 0.9, 0);
  grad.addColorStop(0.0, '#1A2B49');
  grad.addColorStop(0.32, '#1A2B49');
  grad.addColorStop(0.68, '#1D4ED8');
  grad.addColorStop(1.0, '#2563EB');

  // Slight manual letter tracking + subtle stroke reinforcement so every stroke reads solid in pure insects!
  const letters = 'AUREVIA'.split('');
  const tracking = 22;
  const widths = letters.map((chStr) => ctx.measureText(chStr).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + tracking * (letters.length - 1);
  let cursorX = (cw - totalW) * 0.5;
  ctx.fillStyle = grad;
  ctx.strokeStyle = grad;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  for (let i = 0; i < letters.length; i++) {
    const lx = cursorX + widths[i] * 0.5;
    ctx.strokeText(letters[i], lx, ch * 0.52);
    ctx.fillText(letters[i], lx, ch * 0.52);
    cursorX += widths[i] + tracking;
  }

  // Fit generously across anchor box on both narrow 320px phones and wide desktops
  const scaleX = (width * 0.96) / Math.max(1, totalW + 24);
  const scaleY = (height * 0.92) / (fontSize + 18);
  const scaleFactor = Math.min(scaleX, scaleY, 1.15);

  const img = ctx.getImageData(0, 0, cw, ch).data;
  const edgePts: SampledPoint[] = [];
  const fillPts: SampledPoint[] = [];
  const stride = 2;
  const halfW = cw * 0.5;
  const halfH = ch * 0.5;
  const rand = mulberry32(101 + 17);

  for (let y = stride; y < ch - stride; y += stride) {
    for (let x = stride; x < cw - stride; x += stride) {
      const i = (y * cw + x) * 4;
      if (img[i + 3] < 140) continue;

      const r = img[i] / 255;
      const g = img[i + 1] / 255;
      const b = img[i + 2] / 255;

      const aL = img[(y * cw + (x - stride)) * 4 + 3];
      const aR = img[(y * cw + (x + stride)) * 4 + 3];
      const aU = img[((y - stride) * cw + x) * 4 + 3];
      const aD = img[((y + stride) * cw + x) * 4 + 3];
      const isEdge = aL < 120 || aR < 120 || aU < 120 || aD < 120;
      const blueness = Math.max(0, Math.min(1, (b - 0.36) / 0.52));

      const pt: SampledPoint = {
        x: (x - halfW) * scaleFactor,
        y: (y - halfH) * scaleFactor,
        r,
        g,
        b,
        accentWeight: blueness,
        scale: isEdge ? 0.95 : 0.72,
      };
      if (isEdge) edgePts.push(pt);
      else fillPts.push(pt);
    }
  }

  shuffleInPlace(edgePts, 104);
  shuffleInPlace(fillPts, 110);

  // Heavy 76% edge bias makes every single letter contour razor-sharp!
  const out: SampledPoint[] = [];
  const edgeQuota = Math.min(edgePts.length, Math.floor(count * 0.76));
  for (let i = 0; i < edgeQuota; i++) out.push(edgePts[i]);
  const fillQuota = Math.min(fillPts.length, count - out.length);
  for (let i = 0; i < fillQuota; i++) out.push(fillPts[i]);

  const baseLen = Math.max(1, out.length);
  let k = 0;
  while (out.length < count) {
    const src = out[k % baseLen];
    out.push({
      x: src.x + (rand() - 0.5) * 0.8,
      y: src.y + (rand() - 0.5) * 0.8,
      r: src.r,
      g: src.g,
      b: src.b,
      accentWeight: src.accentWeight,
      scale: src.scale,
    });
    k++;
  }

  shuffleInPlace(out, 142);
  return out;
}

/** Hero: Circular royal-blue badge containing a detailed top-down insect silhouette */
function sampleHeroEmblem(count: number, width: number, height: number): SampledPoint[] {
  const size = Math.max(260, Math.min(width, height, 420));
  const cSize = 520;
  const canvas = document.createElement('canvas');
  canvas.width = cSize;
  canvas.height = cSize;
  const ctx = canvas.getContext('2d')!;
  const cx = cSize * 0.5;
  const cy = cSize * 0.5;

  // Outer royal-blue circular badge ring
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(cx, cy, 212, 0, Math.PI * 2);
  ctx.stroke();

  // Thin crisp inner royal-blue orbital ring with tiny gaps
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const start = (i / 12) * Math.PI * 2 + 0.08;
    const end = ((i + 1) / 12) * Math.PI * 2 - 0.14;
    ctx.beginPath();
    ctx.arc(cx, cy, 184, start, end);
    ctx.stroke();
  }

  // Subtle top/bottom compass ticks
  ctx.fillStyle = '#2563EB';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 238, cy + Math.sin(a) * 238, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Detailed top-down colony insect centered inside ring (facing up -Y)
  ctx.save();
  ctx.translate(cx, cy + 4);

  // Legs (deep navy #1A2B49)
  ctx.strokeStyle = '#1A2B49';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 11.5;

  const drawMirrorLeg = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * x1, y1);
      ctx.lineTo(s * x2, y2);
      ctx.lineTo(s * x3, y3);
      ctx.stroke();
    }
  };

  // Front legs
  drawMirrorLeg(16, -24, 62, -52, 86, -104);
  // Middle legs
  drawMirrorLeg(18, 2, 78, -6, 118, 34);
  // Rear legs
  drawMirrorLeg(16, 26, 74, 52, 108, 118);

  // Swept jointed antennae
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 7.5;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 14, -74);
    ctx.lineTo(s * 44, -110);
    ctx.lineTo(s * 66, -148);
    ctx.stroke();
  }

  // Mandibles
  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 9;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 16, -72);
    ctx.quadraticCurveTo(s * 24, -100, s * 6, -108);
    ctx.stroke();
  }

  // Gaster (abdomen)
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(0, 74, 44, 62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle carved segment stripes in gaster
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(0, 44, 34, 0.35, Math.PI - 0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 72, 38, 0.25, Math.PI - 0.25);
  ctx.stroke();

  // Petiole waist node
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(0, 12, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thorax
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(0, -18, 24, 33, 0, 0, Math.PI * 2);
  ctx.fill();

  // Royal-blue glowing thorax core diamond
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.ellipse(0, -18, 12, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted Head
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(0, -64, 27, 25, 0, 0, Math.PI * 2);
  ctx.fill();

  // Compound eyes highlight in royal blue
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.ellipse(-18, -68, 6.5, 9, -0.25, 0, Math.PI * 2);
  ctx.ellipse(18, -68, 6.5, 9, 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  return sampleCanvas(canvas, count, 202, size / cSize);
}

/** Section 2: Large detailed side-view insect (charcoal body + royal-blue head/core) */
function sampleSideViewInsect(count: number, width: number, height: number): SampledPoint[] {
  const cw = 620;
  const ch = 420;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const scale = Math.min(width / cw, height / ch) * 1.02;

  ctx.save();
  ctx.translate(cw * 0.5, ch * 0.5 + 16);

  // Ground shadow line / pheromone baseline
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-220, 124);
  ctx.lineTo(220, 124);
  ctx.stroke();

  // Far legs (navy silhouette)
  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Rear leg
  ctx.beginPath();
  ctx.moveTo(-42, 6);
  ctx.lineTo(-108, -32);
  ctx.lineTo(-170, 56);
  ctx.lineTo(-208, 120);
  ctx.stroke();

  // Rear leg pair 2
  ctx.beginPath();
  ctx.moveTo(-26, 12);
  ctx.lineTo(-76, -12);
  ctx.lineTo(-116, 72);
  ctx.lineTo(-136, 120);
  ctx.stroke();

  // Middle leg
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(2, -16);
  ctx.lineTo(36, 72);
  ctx.lineTo(54, 120);
  ctx.stroke();

  // Middle leg pair 2
  ctx.beginPath();
  ctx.moveTo(32, 10);
  ctx.lineTo(66, -14);
  ctx.lineTo(96, 68);
  ctx.lineTo(118, 120);
  ctx.stroke();

  // Front leg
  ctx.beginPath();
  ctx.moveTo(64, 4);
  ctx.lineTo(112, 34);
  ctx.lineTo(164, 88);
  ctx.lineTo(196, 120);
  ctx.stroke();

  // Large curved segmented abdomen (gaster) in deep navy
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(-148, -14, 96, 62, 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Architectural segmentation arcs across gaster
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = 7;
  for (const dx of [-185, -142, -102]) {
    ctx.beginPath();
    ctx.arc(dx + 18, -14, 62, 2.35, 3.9);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Narrow waist / petiole nodes
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(-52, 6, 18, 14, -0.1, 0, Math.PI * 2);
  ctx.ellipse(-28, 4, 14, 12, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Thorax body (navy outer + vibrant royal-blue core!)
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(26, -8, 62, 38, -0.16, 0, Math.PI * 2);
  ctx.fill();

  // Royal-blue thorax energy core
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.ellipse(34, -12, 38, 22, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Royal-blue highlighted head
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.ellipse(126, -34, 48, 38, 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Subtle navy eye + jawline contrast inside head
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(134, -44, 12, 16, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Mandibles
  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(164, -18);
  ctx.quadraticCurveTo(194, -4, 210, 18);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(156, -8);
  ctx.quadraticCurveTo(182, 8, 192, 26);
  ctx.stroke();

  // Sweeping royal-blue antennae
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(148, -60);
  ctx.lineTo(198, -122);
  ctx.quadraticCurveTo(234, -148, 268, -116);
  ctx.stroke();

  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(136, -64);
  ctx.lineTo(176, -138);
  ctx.quadraticCurveTo(212, -162, 248, -142);
  ctx.stroke();

  // Accent pulsing nodes at antenna tips
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.arc(268, -116, 7, 0, Math.PI * 2);
  ctx.arc(248, -142, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return sampleCanvas(canvas, count, 303, scale);
}

/** Section 3: Compact focused working insect centered in the interactive pipeline */
function sampleWorkflowInsect(count: number, width: number, height: number): SampledPoint[] {
  const cSize = 460;
  const canvas = document.createElement('canvas');
  canvas.width = cSize;
  canvas.height = cSize;
  const ctx = canvas.getContext('2d')!;
  const scale = Math.min(width, height) / cSize;

  ctx.save();
  ctx.translate(cSize * 0.5, cSize * 0.5);

  // Outer dashed hexagonal/circular relay halo in royal blue
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 7;
  for (let i = 0; i < 6; i++) {
    const s = (i / 6) * Math.PI * 2 + 0.16;
    const e = ((i + 1) / 6) * Math.PI * 2 - 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, 178, s, e);
    ctx.stroke();
  }

  // Oriented slightly rightward (+20 deg) as if channeling data from Left -> Right!
  ctx.rotate(Math.PI * 0.5);

  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 11.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 14, -22);
    ctx.lineTo(s * 60, -52);
    ctx.lineTo(s * 84, -98);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(s * 16, 4);
    ctx.lineTo(s * 76, -4);
    ctx.lineTo(s * 116, 30);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(s * 14, 24);
    ctx.lineTo(s * 72, 54);
    ctx.lineTo(s * 102, 114);
    ctx.stroke();
  }

  // Antennae
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 7;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 12, -70);
    ctx.lineTo(s * 42, -108);
    ctx.lineTo(s * 58, -142);
    ctx.stroke();
  }

  // Abdomen
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(0, 68, 40, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Royal-blue energy core bands
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.ellipse(0, 54, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thorax (royal-blue hub)
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.ellipse(0, -16, 26, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(0, -60, 24, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return sampleCanvas(canvas, count, 404, scale);
}

/**
 * Section 4: Sleek perimeter halo framing the dark #0F172A product showcase frame
 * so the UI mockup inside stays razor-sharp and 100% interactive.
 */
function sampleShowcaseHalo(count: number, width: number, height: number): SampledPoint[] {
  const pts: SampledPoint[] = [];
  const rand = mulberry32(505);
  const [rBlue, gBlue, bBlue] = hexToRgbNorm('#2563EB');
  const [rNavy, gNavy, bNavy] = hexToRgbNorm('#1A2B49');

  const padX = Math.max(24, width * 0.5 + 32);
  const padY = Math.max(24, height * 0.5 + 28);
  const radius = 26;

  for (let i = 0; i < count; i++) {
    const t = i / count;
    // Two concentric perimeter rings + subtle drifting dust band
    const layer = i % 3;
    const extra = layer === 0 ? 4 : layer === 1 ? 22 + rand() * 14 : 42 + rand() * 32;
    const rx = padX + extra;
    const ry = padY + extra * 0.72;

    // Rounded-rect parametric walk clearing the dark frame's rounded corners cleanly
    const ang = t * Math.PI * 2 * (layer === 0 ? 1 : layer === 1 ? 2 : 3) + rand() * 0.08;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const x = Math.sign(cosA) * Math.pow(Math.abs(cosA), 0.22) * (rx - radius * 0.1);
    const y = Math.sign(sinA) * Math.pow(Math.abs(sinA), 0.26) * (ry - radius * 0.1);

    const isAccent = layer === 0 ? rand() > 0.22 : rand() > 0.45;
    pts.push({
      x: x + (rand() - 0.5) * 10,
      y: y + (rand() - 0.5) * 10,
      r: isAccent ? rBlue : rNavy,
      g: isAccent ? gBlue : gNavy,
      b: isAccent ? bBlue : bNavy,
      accentWeight: isAccent ? 1 : 0,
      scale: layer === 0 ? 0.85 : 0.7 + rand() * 0.25,
    });
  }

  shuffleInPlace(pts, 507);
  return pts;
}

/** Section 5: Iconic insect facing / carrying a detailed veined leaf */
function sampleInsectWithLeaf(count: number, width: number, height: number): SampledPoint[] {
  const cw = 680;
  const ch = 460;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  const scale = Math.min(width / cw, height / ch) * 1.04;

  ctx.save();
  ctx.translate(cw * 0.5, ch * 0.5 + 10);

  // ---- RIGHT / UPPER: Large detailed veined leaf carried upward ----
  ctx.save();
  ctx.translate(78, -22);
  ctx.rotate(-0.46);

  // Leaf blade fill in royal blue gradient feel (bright royal blue #2563EB)
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.moveTo(-125, 18); // stem attachment held by mandibles
  ctx.bezierCurveTo(-90, -110, 68, -148, 210, -24); // upper curve to tip
  ctx.bezierCurveTo(96, 118, -72, 114, -125, 18); // lower curve back
  ctx.closePath();
  ctx.fill();

  // Dark outline border for sculptural clarity
  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Carve crisp negative-space veins & midrib so the veined structure stands out vividly!
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-120, 14);
  ctx.quadraticCurveTo(36, -24, 198, -24);
  ctx.stroke();

  ctx.lineWidth = 6.5;
  // Upper veins
  const veinPairs: [number, number, number, number, number, number][] = [
    [-72, 2, -52, -40, -16, -78],
    [-22, -8, 2, -52, 46, -86],
    [32, -16, 62, -54, 108, -76],
    [88, -22, 116, -48, 152, -56],
  ];
  for (const [x1, y1, cx1, cy1, x2, y2] of veinPairs) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx1, cy1, x2, y2);
    ctx.stroke();
  }
  // Lower veins
  const lowerVeins: [number, number, number, number, number, number][] = [
    [-68, 4, -36, 48, 8, 78],
    [-16, -6, 18, 44, 68, 76],
    [38, -14, 72, 28, 120, 52],
    [94, -22, 122, 10, 158, 22],
  ];
  for (const [x1, y1, cx1, cy1, x2, y2] of lowerVeins) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx1, cy1, x2, y2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Stem extending straight toward insect mandibles
  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-124, 18);
  ctx.lineTo(-162, 34);
  ctx.stroke();

  ctx.restore();

  // ---- LEFT: Leaf-cutter ant lifting & gripping the leaf stem ----
  ctx.save();
  ctx.translate(-156, 78);
  ctx.rotate(-0.18);

  // Legs planted firmly
  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 10.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Rear leg
  ctx.beginPath();
  ctx.moveTo(-24, 8);
  ctx.lineTo(-76, -12);
  ctx.lineTo(-116, 48);
  ctx.lineTo(-136, 86);
  ctx.stroke();

  // Mid leg
  ctx.beginPath();
  ctx.moveTo(6, 8);
  ctx.lineTo(14, -22);
  ctx.lineTo(34, 48);
  ctx.lineTo(44, 86);
  ctx.stroke();

  // Front leg braced forward
  ctx.beginPath();
  ctx.moveTo(32, 2);
  ctx.lineTo(74, 24);
  ctx.lineTo(106, 70);
  ctx.lineTo(126, 92);
  ctx.stroke();

  // Raised gaster
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(-74, -22, 54, 38, 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Petiole + Thorax
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(-20, 0, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(20, -10, 38, 22, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Head angled upward gripping stem
  ctx.fillStyle = '#1A2B49';
  ctx.beginPath();
  ctx.ellipse(76, -34, 30, 26, -0.24, 0, Math.PI * 2);
  ctx.fill();

  // Royal-blue glowing eye/core highlight
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.ellipse(80, -40, 10, 11, 0.1, 0, Math.PI * 2);
  ctx.ellipse(24, -12, 18, 10, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Mandibles gripping leaf stem
  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(98, -28);
  ctx.lineTo(128, -42);
  ctx.stroke();

  // Alert antennae
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(86, -56);
  ctx.lineTo(106, -98);
  ctx.lineTo(132, -108);
  ctx.stroke();

  ctx.restore();

  // Subtle horizontal ground plane shadow
  ctx.strokeStyle = '#1A2B49';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-290, 166);
  ctx.lineTo(-10, 166);
  ctx.stroke();

  ctx.restore();
  return sampleCanvas(canvas, count, 606, scale);
}
