import * as THREE from 'three';

export const ATLAS_COLS = 4; // 4 animation frames per insect species
export const ATLAS_ROWS = 4; // 0: ant, 1: beetle, 2: firefly, 3: bee
const CELL_SIZE = 128;

/**
 * Generates a high-DPI multi-channel RGBA sprite atlas for 4 distinct insect species
 * across 4 leg/wing animation frames each. All insects face +X (right) so atan2(vy, vx)
 * aligns head & antennae directly with velocity.
 *
 * Channel packing:
 *   R = Primary body silhouette shading (tinted by instance vColor)
 *   G = Accent / bioluminescence / stripe mask (glowing cyan tail for fireflies, gold stripes for bees)
 *   B = Wing translucency / specular chitin highlight
 *   A = Combined alpha
 */
export function createInsectAtlasTexture(): THREE.CanvasTexture {
  const width = ATLAS_COLS * CELL_SIZE;
  const height = ATLAS_ROWS * CELL_SIZE;

  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = width;
  atlasCanvas.height = height;
  const atlasCtx = atlasCanvas.getContext('2d', { willReadFrequently: true })!;
  const outImage = atlasCtx.createImageData(width, height);
  const outData = outImage.data;

  // Scratch canvases for each packed channel of a single 128x128 cell
  const bodyC = makeScratch();
  const accentC = makeScratch();
  const wingC = makeScratch();

  for (let species = 0; species < ATLAS_ROWS; species++) {
    for (let frame = 0; frame < ATLAS_COLS; frame++) {
      clear(bodyC);
      clear(accentC);
      clear(wingC);

      const phase = (frame / ATLAS_COLS) * Math.PI * 2;

      if (species === 0) drawAnt(bodyC.ctx, accentC.ctx, wingC.ctx, phase);
      else if (species === 1) drawBeetle(bodyC.ctx, accentC.ctx, wingC.ctx, phase);
      else if (species === 2) drawFirefly(bodyC.ctx, accentC.ctx, wingC.ctx, phase);
      else drawBee(bodyC.ctx, accentC.ctx, wingC.ctx, phase);

      const bodyData = bodyC.ctx.getImageData(0, 0, CELL_SIZE, CELL_SIZE).data;
      const accentData = accentC.ctx.getImageData(0, 0, CELL_SIZE, CELL_SIZE).data;
      const wingData = wingC.ctx.getImageData(0, 0, CELL_SIZE, CELL_SIZE).data;

      const ox = frame * CELL_SIZE;
      const oy = species * CELL_SIZE;

      for (let y = 0; y < CELL_SIZE; y++) {
        for (let x = 0; x < CELL_SIZE; x++) {
          const si = (y * CELL_SIZE + x) * 4;
          const di = ((oy + y) * width + (ox + x)) * 4;

          const bodyA = bodyData[si + 3];
          const accentA = accentData[si + 3];
          const wingA = wingData[si + 3];

          // Combine alpha cleanly so body, translucent wings, and soft glow all render crisply
          const maxA = Math.max(bodyA, accentA * 0.96, wingA * 0.85);
          outData[di] = bodyA; // R: body density
          outData[di + 1] = accentA; // G: glow/stripe mask
          outData[di + 2] = wingA; // B: wing/specular highlight
          outData[di + 3] = Math.min(255, Math.round(maxA));
        }
      }
    }
  }

  atlasCtx.putImageData(outImage, 0, 0);

  const texture = new THREE.CanvasTexture(atlasCanvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.flipY = false; // matches screen-space top-down OrthographicCamera cleanly
  texture.needsUpdate = true;
  return texture;
}

interface Scratch {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

function makeScratch(): Scratch {
  const canvas = document.createElement('canvas');
  canvas.width = CELL_SIZE;
  canvas.height = CELL_SIZE;
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true })! };
}

function clear(s: Scratch) {
  s.ctx.clearRect(0, 0, CELL_SIZE, CELL_SIZE);
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
) {
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** 0: Detailed articulated ant silhouette with tripod gait cycle */
function drawAnt(
  body: CanvasRenderingContext2D,
  _accent: CanvasRenderingContext2D,
  spec: CanvasRenderingContext2D,
  phase: number,
) {
  const cx = 64;
  const cy = 64;
  const gaitA = Math.sin(phase) * 7.5;
  const gaitB = -gaitA;
  const antSway = Math.sin(phase + 0.6) * 3.5;

  body.fillStyle = '#ffffff';
  body.strokeStyle = '#ffffff';

  // Alternating tripod gait legs
  // Front legs
  drawLeg(body, cx + 10, cy - 5, cx + 18 + gaitA * 0.6, cy - 19, cx + 28 + gaitA, cy - 30, 3.6);
  drawLeg(body, cx + 10, cy + 5, cx + 18 + gaitB * 0.6, cy + 19, cx + 28 + gaitB, cy + 30, 3.6);
  // Middle legs
  drawLeg(body, cx + 2, cy - 6, cx + 1 + gaitB * 0.6, cy - 23, cx - 3 + gaitB, cy - 38, 3.6);
  drawLeg(body, cx + 2, cy + 6, cx + 1 + gaitA * 0.6, cy + 23, cx - 3 + gaitA, cy + 38, 3.6);
  // Rear legs
  drawLeg(body, cx - 6, cy - 5, cx - 22 + gaitA * 0.5, cy - 21, cx - 38 + gaitA, cy - 33, 3.9);
  drawLeg(body, cx - 6, cy + 5, cx - 22 + gaitB * 0.5, cy + 21, cx - 38 + gaitB, cy + 33, 3.9);

  // Curved elbowed antennae
  drawLeg(body, cx + 28, cy - 5, cx + 39, cy - 14 + antSway * 0.5, cx + 52, cy - 19 + antSway, 2.8);
  drawLeg(body, cx + 28, cy + 5, cx + 39, cy + 14 + antSway * 0.5, cx + 52, cy + 19 + antSway, 2.8);

  // Mandibles
  body.lineWidth = 3.2;
  body.beginPath();
  body.moveTo(cx + 30, cy - 4);
  body.quadraticCurveTo(cx + 39, cy - 7, cx + 41, cy - 2);
  body.moveTo(cx + 30, cy + 4);
  body.quadraticCurveTo(cx + 39, cy + 7, cx + 41, cy + 2);
  body.stroke();

  // Gaster (abdomen)
  body.beginPath();
  body.ellipse(cx - 27, cy, 19.5, 13.5, 0, 0, Math.PI * 2);
  body.fill();

  // Petiole (narrow waist)
  body.beginPath();
  body.ellipse(cx - 7, cy, 4.8, 3.8, 0, 0, Math.PI * 2);
  body.fill();

  // Thorax
  body.beginPath();
  body.ellipse(cx + 6, cy, 11.8, 7.6, 0, 0, Math.PI * 2);
  body.fill();

  // Sculpted Head
  body.beginPath();
  body.ellipse(cx + 24, cy, 9.8, 9.2, 0, 0, Math.PI * 2);
  body.fill();

  // Subtle specular chitin sheen
  spec.fillStyle = 'rgba(255,255,255,0.45)';
  spec.beginPath();
  spec.ellipse(cx - 29, cy - 4, 10, 3.6, -0.1, 0, Math.PI * 2);
  spec.fill();
  spec.beginPath();
  spec.ellipse(cx + 24, cy - 3.5, 4.5, 2.2, 0, 0, Math.PI * 2);
  spec.fill();
}

/** 1: Compact rounded armored beetle with elytra seam and sturdy legs */
function drawBeetle(
  body: CanvasRenderingContext2D,
  accent: CanvasRenderingContext2D,
  spec: CanvasRenderingContext2D,
  phase: number,
) {
  const cx = 64;
  const cy = 64;
  const gaitA = Math.sin(phase) * 5.8;
  const gaitB = -gaitA;

  body.fillStyle = '#ffffff';
  body.strokeStyle = '#ffffff';

  // Sturdy splayed legs
  drawLeg(body, cx + 16, cy - 11, cx + 26 + gaitA * 0.5, cy - 26, cx + 35 + gaitA, cy - 33, 4.6);
  drawLeg(body, cx + 16, cy + 11, cx + 26 + gaitB * 0.5, cy + 26, cx + 35 + gaitB, cy + 33, 4.6);

  drawLeg(body, cx + 1, cy - 14, cx + 1 + gaitB * 0.5, cy - 31, cx - 5 + gaitB, cy - 39, 4.8);
  drawLeg(body, cx + 1, cy + 14, cx + 1 + gaitA * 0.5, cy + 31, cx - 5 + gaitA, cy + 39, 4.8);

  drawLeg(body, cx - 15, cy - 13, cx - 28 + gaitA * 0.5, cy - 29, cx - 40 + gaitA, cy - 35, 5.0);
  drawLeg(body, cx - 15, cy + 13, cx - 28 + gaitB * 0.5, cy + 29, cx - 40 + gaitB, cy + 35, 5.0);

  // Curved scarab/stag mandibles
  body.lineWidth = 4.2;
  body.lineCap = 'round';
  body.beginPath();
  body.moveTo(cx + 30, cy - 6);
  body.quadraticCurveTo(cx + 46, cy - 13, cx + 48, cy - 3);
  body.moveTo(cx + 30, cy + 6);
  body.quadraticCurveTo(cx + 46, cy + 13, cx + 48, cy + 3);
  body.stroke();

  // Short clubbed antennae
  const sw = Math.sin(phase) * 2.5;
  drawLeg(body, cx + 27, cy - 8, cx + 35, cy - 19, cx + 41, cy - 24 + sw, 2.8);
  drawLeg(body, cx + 27, cy + 8, cx + 35, cy + 19, cx + 41, cy + 24 + sw, 2.8);

  // Rounded dorsal elytra shell
  body.beginPath();
  body.ellipse(cx - 8, cy, 29, 20.5, 0, 0, Math.PI * 2);
  body.fill();

  // Pronotum collar
  body.beginPath();
  body.ellipse(cx + 16, cy, 10.5, 15.2, 0, 0, Math.PI * 2);
  body.fill();

  // Head
  body.beginPath();
  body.ellipse(cx + 27, cy, 8.2, 10.4, 0, 0, Math.PI * 2);
  body.fill();

  // Carve subtle wing-seam line in elytra
  body.globalCompositeOperation = 'destination-out';
  body.lineWidth = 2.6;
  body.beginPath();
  body.moveTo(cx - 36, cy);
  body.lineTo(cx + 13, cy);
  body.stroke();
  body.globalCompositeOperation = 'source-over';

  // Glossy dorsal highlight sheen
  spec.fillStyle = 'rgba(255,255,255,0.6)';
  spec.beginPath();
  spec.ellipse(cx - 8, cy - 8.5, 18, 4.8, -0.08, 0, Math.PI * 2);
  spec.fill();
  spec.fillStyle = 'rgba(255,255,255,0.3)';
  spec.beginPath();
  spec.ellipse(cx + 15, cy - 5, 6.5, 3, -0.2, 0, Math.PI * 2);
  spec.fill();

  // Iridescent seam edge accent
  accent.fillStyle = 'rgba(255,255,255,0.28)';
  accent.beginPath();
  accent.ellipse(cx - 10, cy + 7.5, 15, 3.8, 0.08, 0, Math.PI * 2);
  accent.fill();
}

/** 2: Graceful firefly with fluttering translucent wings and glowing cyan/blue lantern tail */
function drawFirefly(
  body: CanvasRenderingContext2D,
  accent: CanvasRenderingContext2D,
  wing: CanvasRenderingContext2D,
  phase: number,
) {
  const cx = 64;
  const cy = 64;
  const flap = Math.sin(phase) * 0.24;
  const glowPulse = 0.85 + 0.15 * Math.sin(phase);

  // Soft bioluminescent lantern tail halo in accent channel (G)
  const gx = cx - 29;
  const gy = cy;
  const grad = accent.createRadialGradient(gx, gy, 2, gx, gy, 30 * glowPulse);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.38)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  accent.fillStyle = grad;
  accent.beginPath();
  accent.arc(gx, gy, 30 * glowPulse, 0, Math.PI * 2);
  accent.fill();

  // Translucent fluttering wings
  wing.fillStyle = 'rgba(255,255,255,0.72)';
  wing.save();
  wing.translate(cx + 2, cy - 5);
  wing.rotate(-0.48 - flap);
  wing.beginPath();
  wing.ellipse(-14, -14, 24, 8.2, 0.18, 0, Math.PI * 2);
  wing.fill();
  wing.restore();

  wing.save();
  wing.translate(cx + 2, cy + 5);
  wing.rotate(0.48 + flap);
  wing.beginPath();
  wing.ellipse(-14, 14, 24, 8.2, -0.18, 0, Math.PI * 2);
  wing.fill();
  wing.restore();

  // Delicate body silhouette
  body.fillStyle = '#ffffff';
  body.strokeStyle = '#ffffff';

  // Slender antennae
  drawLeg(body, cx + 22, cy - 4, cx + 34, cy - 13, cx + 44, cy - 16, 2.2);
  drawLeg(body, cx + 22, cy + 4, cx + 34, cy + 13, cx + 44, cy + 16, 2.2);

  // Subtle tucked legs
  drawLeg(body, cx + 5, cy - 6, cx + 10, cy - 17, cx + 15, cy - 22, 2.0);
  drawLeg(body, cx + 5, cy + 6, cx + 10, cy + 17, cx + 15, cy + 22, 2.0);
  drawLeg(body, cx - 5, cy - 6, cx - 10, cy - 18, cx - 16, cy - 23, 2.0);
  drawLeg(body, cx - 5, cy + 6, cx - 10, cy + 18, cx - 16, cy + 23, 2.0);

  // Elongated abdomen (rear lantern tip kept bright via accent channel)
  body.beginPath();
  body.ellipse(cx - 14, cy, 19, 8.8, 0, 0, Math.PI * 2);
  body.fill();

  // Thorax shield
  body.beginPath();
  body.ellipse(cx + 11, cy, 10.5, 9.5, 0, 0, Math.PI * 2);
  body.fill();

  // Head
  body.beginPath();
  body.ellipse(cx + 22, cy, 6.2, 6.2, 0, 0, Math.PI * 2);
  body.fill();
}

/** 3: Striped bee with plump fuzzy body and rapid fluttering wings */
function drawBee(
  body: CanvasRenderingContext2D,
  accent: CanvasRenderingContext2D,
  wing: CanvasRenderingContext2D,
  phase: number,
) {
  const cx = 64;
  const cy = 64;
  const flap = Math.sin(phase * 2) * 0.34;

  // Rapid translucent double-wings
  wing.fillStyle = 'rgba(255,255,255,0.82)';
  // Top wing pair
  wing.save();
  wing.translate(cx + 7, cy - 8);
  wing.rotate(-0.85 - flap);
  wing.beginPath();
  wing.ellipse(-10, -16, 22, 9.2, 0.25, 0, Math.PI * 2);
  wing.fill();
  wing.restore();

  wing.save();
  wing.translate(cx + 7, cy + 8);
  wing.rotate(0.85 + flap);
  wing.beginPath();
  wing.ellipse(-10, 16, 22, 9.2, -0.25, 0, Math.PI * 2);
  wing.fill();
  wing.restore();

  // Secondary smaller hind wings
  wing.fillStyle = 'rgba(255,255,255,0.55)';
  wing.save();
  wing.translate(cx + 1, cy - 8);
  wing.rotate(-0.5 - flap * 0.8);
  wing.beginPath();
  wing.ellipse(-8, -11, 14, 6.2, 0.2, 0, Math.PI * 2);
  wing.fill();
  wing.restore();

  wing.save();
  wing.translate(cx + 1, cy + 8);
  wing.rotate(0.5 + flap * 0.8);
  wing.beginPath();
  wing.ellipse(-8, 11, 14, 6.2, -0.2, 0, Math.PI * 2);
  wing.fill();
  wing.restore();

  body.fillStyle = '#ffffff';
  body.strokeStyle = '#ffffff';

  // Legs
  drawLeg(body, cx + 10, cy - 10, cx + 16, cy - 22, cx + 22, cy - 27, 2.8);
  drawLeg(body, cx + 10, cy + 10, cx + 16, cy + 22, cx + 22, cy + 27, 2.8);
  drawLeg(body, cx - 2, cy - 11, cx - 6, cy - 23, cx - 12, cy - 29, 2.8);
  drawLeg(body, cx - 2, cy + 11, cx - 6, cy + 23, cx - 12, cy + 29, 2.8);

  // Antennae
  drawLeg(body, cx + 28, cy - 5, cx + 36, cy - 13, cx + 45, cy - 16, 2.4);
  drawLeg(body, cx + 28, cy + 5, cx + 36, cy + 13, cx + 45, cy + 16, 2.4);

  // Tiny stinger
  body.beginPath();
  body.moveTo(cx - 42, cy - 2.6);
  body.lineTo(cx - 50, cy);
  body.lineTo(cx - 42, cy + 2.6);
  body.closePath();
  body.fill();

  // Plump abdomen
  body.beginPath();
  body.ellipse(cx - 21, cy, 22, 15.2, 0, 0, Math.PI * 2);
  body.fill();

  // Fuzzy thorax
  body.beginPath();
  body.ellipse(cx + 8, cy, 12.5, 13.5, 0, 0, Math.PI * 2);
  body.fill();

  // Head
  body.beginPath();
  body.ellipse(cx + 24, cy, 8.2, 10.2, 0, 0, Math.PI * 2);
  body.fill();

  // Carve crisp golden stripes inside abdomen clip & stamp them into accent (G) channel
  accent.save();
  accent.beginPath();
  accent.ellipse(cx - 21, cy, 21.5, 14.8, 0, 0, Math.PI * 2);
  accent.clip();
  accent.fillStyle = 'rgba(255,255,255,0.95)';
  accent.fillRect(cx - 16, cy - 20, 7.2, 40);
  accent.fillRect(cx - 29, cy - 20, 7.0, 40);
  accent.restore();

  // Make body slightly recessed under golden stripes so stripes contrast crisply
  body.save();
  body.beginPath();
  body.ellipse(cx - 21, cy, 21.5, 14.8, 0, 0, Math.PI * 2);
  body.clip();
  body.globalCompositeOperation = 'destination-out';
  body.fillStyle = 'rgba(255,255,255,0.72)';
  body.fillRect(cx - 16, cy - 20, 7.2, 40);
  body.fillRect(cx - 29, cy - 20, 7.0, 40);
  body.restore();
}
