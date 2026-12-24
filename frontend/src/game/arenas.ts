import type { ArenaId } from './types';

interface EnvParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  size: number;
}

export class ArenaRenderer {
  private env: EnvParticle[] = [];
  private windGust = 0;
  private skyFlash = 0;

  constructor() {
    for (let i = 0; i < 110; i++) {
      this.env.push({
        x: Math.random() * 1400 - 60,
        y: Math.random() * 680 - 520,
        vx: -110 - Math.random() * 70,
        vy: 620 + Math.random() * 240,
        len: 16 + Math.random() * 18,
        alpha: 0.15 + Math.random() * 0.25,
        size: 1.5 + Math.random() * 2.5,
      });
    }
  }

  public pulseImpact(strength = 1) {
    this.windGust = Math.min(2.2, this.windGust + strength * 0.9);
    this.skyFlash = Math.min(0.45, this.skyFlash + strength * 0.2);
  }

  public update(dt: number, arena: ArenaId, reducedMotion: boolean) {
    const scale = reducedMotion ? 0.25 : 1;
    this.windGust *= Math.exp(-3.4 * dt);
    this.skyFlash *= Math.exp(-5.0 * dt);

    for (const p of this.env) {
      if (arena === 'dojo') {
        // Diagonal falling rain reacting to heavy shockwave gusts
        p.x += (p.vx - this.windGust * 220) * dt * scale;
        p.y += p.vy * dt * scale;
        if (p.y > 10) {
          p.y = -520 - Math.random() * 100;
          p.x = Math.random() * 1500 - 80;
        }
        if (p.x < -120) p.x += 1560;
      } else {
        // Rising warm embers drifting across dusk rooftop
        p.x += (Math.sin(p.y * 0.03) * 32 + 24 + this.windGust * 140) * dt * scale;
        p.y -= (34 + p.size * 22 + this.windGust * 80) * dt * scale;
        if (p.y < -540) {
          p.y = 40 + Math.random() * 60;
          p.x = Math.random() * 1400 - 60;
        }
        if (p.x > 1380) p.x -= 1480;
      }
    }
  }

  /** Renders sky, distant parallax architecture, floor plane & grounded contact surface */
  public renderBackground(
    ctx: CanvasRenderingContext2D,
    arena: ArenaId,
    camX: number,
    width: number,
    height: number,
    time: number,
  ) {
    if (arena === 'dojo') {
      this.renderDojoSky(ctx, camX, width, height, time);
    } else {
      this.renderRooftopSky(ctx, camX, width, height, time);
    }

    // Impact lightning / ember flash overlay
    if (this.skyFlash > 0.01) {
      ctx.save();
      ctx.fillStyle =
        arena === 'dojo'
          ? `rgba(186, 230, 253, ${(this.skyFlash * 0.45).toFixed(3)})`
          : `rgba(251, 146, 60, ${(this.skyFlash * 0.36).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  private renderDojoSky(
    ctx: CanvasRenderingContext2D,
    camX: number,
    w: number,
    h: number,
    time: number,
  ) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#050914');
    sky.addColorStop(0.55, '#0C1628');
    sky.addColorStop(1, '#102033');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Distant luminous moon (slow parallax)
    const moonX = w * 0.68 - (camX - 640) * 0.04;
    const moonY = h * 0.22;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 16, moonX, moonY, 210);
    moonGlow.addColorStop(0, 'rgba(186, 230, 253, 0.32)');
    moonGlow.addColorStop(0.4, 'rgba(56, 189, 248, 0.1)');
    moonGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 210, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 44, 0, Math.PI * 2);
    ctx.fill();

    // Soft drifting mist layers
    const mistX = Math.sin(time * 0.18) * 60 - (camX - 640) * 0.08;
    const mist = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.8);
    mist.addColorStop(0, 'transparent');
    mist.addColorStop(0.5, 'rgba(125, 211, 252, 0.06)');
    mist.addColorStop(1, 'transparent');
    ctx.fillStyle = mist;
    ctx.fillRect(mistX - 100, h * 0.42, w + 200, h * 0.38);

    // Far mountains parallax
    const mShift = -(camX - 640) * 0.1;
    ctx.fillStyle = '#0A1322';
    ctx.beginPath();
    ctx.moveTo(-120, h);
    ctx.lineTo(mShift + w * 0.05, h * 0.56);
    ctx.lineTo(mShift + w * 0.22, h * 0.42);
    ctx.lineTo(mShift + w * 0.38, h * 0.58);
    ctx.lineTo(mShift + w * 0.56, h * 0.44);
    ctx.lineTo(mShift + w * 0.78, h * 0.54);
    ctx.lineTo(mShift + w * 0.96, h * 0.40);
    ctx.lineTo(w + 180, h);
    ctx.closePath();
    ctx.fill();

    // Distant tiered pagoda silhouette
    const px = w * 0.5 - (camX - 640) * 0.18;
    const py = h * 0.66;
    ctx.fillStyle = '#070E1A';
    ctx.fillRect(px - 28, py - 180, 56, 180);
    for (let t = 0; t < 4; t++) {
      const rw = 128 - t * 18;
      const ry = py - 52 - t * 38;
      ctx.beginPath();
      ctx.moveTo(px - rw * 0.6, ry);
      ctx.quadraticCurveTo(px, ry - 18, px + rw * 0.6, ry);
      ctx.lineTo(px + rw * 0.46, ry + 10);
      ctx.lineTo(px - rw * 0.46, ry + 10);
      ctx.closePath();
      ctx.fill();
      // Tiny lantern window glint
      ctx.fillStyle = 'rgba(245, 196, 81, 0.32)';
      ctx.fillRect(px - 7, ry - 12, 14, 10);
      ctx.fillStyle = '#070E1A';
    }
    // Spire finial
    ctx.fillRect(px - 2.5, py - 216, 5, 40);
  }

  private renderRooftopSky(
    ctx: CanvasRenderingContext2D,
    camX: number,
    w: number,
    h: number,
    time: number,
  ) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0F091A');
    sky.addColorStop(0.45, '#2A142D');
    sky.addColorStop(0.74, '#7C2D12');
    sky.addColorStop(1, '#1C0F14');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Setting blood-amber sun
    const sx = w * 0.34 - (camX - 640) * 0.04;
    const sy = h * 0.56;
    const sg = ctx.createRadialGradient(sx, sy, 20, sx, sy, 290);
    sg.addColorStop(0, 'rgba(253, 186, 116, 0.65)');
    sg.addColorStop(0.32, 'rgba(249, 115, 22, 0.25)');
    sg.addColorStop(1, 'transparent');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, 290, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(254, 215, 170, 0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, 68, 0, Math.PI * 2);
    ctx.fill();

    // Parallax city skyline silhouettes
    const shift = -(camX - 640) * 0.14;
    const buildings = [
      [0.02, 0.08, 0.24], [0.11, 0.06, 0.34], [0.19, 0.1, 0.29], [0.32, 0.07, 0.38],
      [0.41, 0.09, 0.26], [0.53, 0.07, 0.33], [0.62, 0.11, 0.28], [0.76, 0.08, 0.36],
      [0.86, 0.1, 0.25], [0.95, 0.08, 0.31],
    ];
    for (let i = 0; i < buildings.length; i++) {
      const [bx, bw, bh] = buildings[i];
      const rx = shift + bx * w - 40;
      const rw = bw * w;
      const rh = bh * h;
      const ry = h * 0.74 - rh;
      ctx.fillStyle = '#140B1B';
      ctx.fillRect(rx, ry, rw, rh + h * 0.3);
      // Warm rim windows
      ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
      for (let wy = ry + 14; wy < h * 0.68; wy += 18) {
        for (let wx = rx + 10; wx < rx + rw - 12; wx += 16) {
          if ((Math.floor(wx + wy * 3 + i * 7) & 3) === 0) {
            ctx.fillRect(wx, wy, 5, 6);
          }
        }
      }
      // Occasional blinking red rooftop aviation beacon
      if (i % 3 === 1) {
        const blink = 0.35 + 0.65 * Math.sin(time * 3 + i);
        ctx.fillStyle = `rgba(244, 63, 94, ${blink.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(rx + rw * 0.5, ry - 6, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /** Renders grounded world-space stage floor, corner pillars/lanterns & surface lines */
  public renderWorldFloor(
    ctx: CanvasRenderingContext2D,
    arena: ArenaId,
    time: number,
  ) {
    // Ground stage slab (world y >= 0)
    const floorGrad = ctx.createLinearGradient(0, 0, 0, 260);
    if (arena === 'dojo') {
      floorGrad.addColorStop(0, '#132238');
      floorGrad.addColorStop(0.28, '#0A1322');
      floorGrad.addColorStop(1, '#040812');
    } else {
      floorGrad.addColorStop(0, '#271722');
      floorGrad.addColorStop(0.32, '#140C17');
      floorGrad.addColorStop(1, '#08050A');
    }
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-400, 0, 2080, 320);

    // Subtle specular perspective floorboards / concrete seams
    ctx.save();
    ctx.strokeStyle =
      arena === 'dojo' ? 'rgba(125, 211, 252, 0.14)' : 'rgba(251, 146, 60, 0.16)';
    ctx.lineWidth = 1.5;
    for (let x = -200; x <= 1480; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (x - 640) * 0.35, 220);
      ctx.stroke();
    }
    // Crisp glowing ground lip line so footing reads razor-sharp
    ctx.strokeStyle =
      arena === 'dojo' ? 'rgba(56, 189, 248, 0.55)' : 'rgba(251, 146, 60, 0.58)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-400, 0);
    ctx.lineTo(1680, 0);
    ctx.stroke();
    ctx.restore();

    // Arena boundary pillars / lanterns at STAGE_MIN_X & STAGE_MAX_X
    const posts = [72, 1208];
    for (const px of posts) {
      const sway = Math.sin(time * 1.6 + px) * (3 + this.windGust * 8);
      if (arena === 'dojo') {
        // Vermilion-slate wooden torii pillar + hanging warm glowing lantern
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(px - 10, -290, 20, 290);
        ctx.fillStyle = '#334155';
        ctx.fillRect(px - 16, -294, 32, 12);
        // Hanging lantern
        const lx = px + (px < 640 ? 22 : -22) + sway;
        const ly = -238;
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px + (px < 640 ? 10 : -10), -282);
        ctx.lineTo(lx, ly - 10);
        ctx.stroke();
        const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 72);
        lg.addColorStop(0, 'rgba(254, 243, 199, 0.55)');
        lg.addColorStop(0.35, 'rgba(245, 196, 81, 0.2)');
        lg.addColorStop(1, 'transparent');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, 72, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F5C451';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 11, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0B1221';
        ctx.fillRect(lx - 6, ly - 16, 12, 3);
        ctx.fillRect(lx - 6, ly + 13, 12, 3);
      } else {
        // Rooftop steel railing post + orange hazard light
        ctx.fillStyle = '#2A1D2B';
        ctx.fillRect(px - 8, -110, 16, 110);
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(px, -114, 5.5, 0, Math.PI * 2);
        ctx.fill();
        const rg = ctx.createRadialGradient(px, -114, 2, px, -114, 48);
        rg.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
        rg.addColorStop(1, 'transparent');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(px, -114, 48, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle back guard rail in rooftop mode
    if (arena === 'rooftop') {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(72, -62);
      ctx.lineTo(1208, -62);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(72, -32);
      ctx.lineTo(1208, -32);
      ctx.stroke();
    }
  }

  public renderEnvParticles(ctx: CanvasRenderingContext2D, arena: ArenaId) {
    ctx.save();
    for (const p of this.env) {
      if (arena === 'dojo') {
        ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha.toFixed(2)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - (p.vx - this.windGust * 220) * 0.025, p.y - p.vy * 0.025);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(251, 146, 60, ${(p.alpha * 1.9).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
