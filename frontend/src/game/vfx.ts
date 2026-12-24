import type { FighterState, WeaponId } from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  streak: boolean;
}

interface Ring {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

interface Smear {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  px1: number;
  py1: number;
  px2: number;
  py2: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface GhostPose {
  active: boolean;
  x: number;
  y: number;
  facing: 1 | -1;
  color: string;
  weapon: WeaponId;
  state: FighterState;
  life: number;
  maxLife: number;
}

interface FloorDecal {
  active: boolean;
  x: number;
  rx: number;
  ry: number;
  alpha: number;
  color: string;
}

const MAX_PARTICLES = 320;
const MAX_RINGS = 28;
const MAX_SMEARS = 64;
const MAX_TEXTS = 24;
const MAX_GHOSTS = 18;
const MAX_DECALS = 44;

/**
 * Pre-allocated object pools for zero-GC-spike combat VFX.
 */
export class VfxPool {
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private smears: Smear[] = [];
  private texts: FloatingText[] = [];
  public ghosts: GhostPose[] = [];
  private decals: FloorDecal[] = [];
  private decalCursor = 0;

  constructor() {
    for (let i = 0; i < MAX_DECALS; i++) {
      this.decals.push({ active: false, x: 0, rx: 10, ry: 3, alpha: 0.7, color: '#991B1B' });
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0, size: 3,
        life: 0, maxLife: 0.4, color: '#fff', gravity: 0, streak: false,
      });
    }
    for (let i = 0; i < MAX_RINGS; i++) {
      this.rings.push({
        active: false, x: 0, y: 0, radius: 6, maxRadius: 80,
        life: 0, maxLife: 0.35, color: '#fff', width: 3,
      });
    }
    for (let i = 0; i < MAX_SMEARS; i++) {
      this.smears.push({
        active: false, x1: 0, y1: 0, x2: 0, y2: 0, px1: 0, py1: 0, px2: 0, py2: 0,
        life: 0, maxLife: 0.16, color: '#fff',
      });
    }
    for (let i = 0; i < MAX_TEXTS; i++) {
      this.texts.push({
        active: false, x: 0, y: 0, vy: -45, text: '', color: '#fff',
        size: 20, life: 0, maxLife: 0.7,
      });
    }
    for (let i = 0; i < MAX_GHOSTS; i++) {
      this.ghosts.push({
        active: false, x: 0, y: 0, facing: 1, color: '#38BDF8',
        weapon: 'fists', state: 'dash', life: 0, maxLife: 0.22,
      });
    }
  }

  public clear() {
    for (const p of this.particles) p.active = false;
    for (const r of this.rings) r.active = false;
    for (const s of this.smears) s.active = false;
    for (const t of this.texts) t.active = false;
    for (const g of this.ghosts) g.active = false;
    for (const d of this.decals) d.active = false;
  }

  public spawnBloodSplash(x: number, y: number, dir: number, heavy = false) {
    const count = heavy ? 26 : 13;
    const bloodColors = ['#DC2626', '#B91C1C', '#991B1B', '#EF4444'];
    for (let i = 0; i < count; i++) {
      const p = this.nextParticle();
      const spread = (Math.random() - 0.5) * (heavy ? 1.5 : 1.15);
      const baseAngle = dir > 0 ? -0.22 : Math.PI + 0.22;
      const a = baseAngle + spread;
      const spd = (heavy ? 240 : 140) + Math.random() * (heavy ? 540 : 310);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd - (heavy ? 120 : 60);
      p.size = heavy ? 2.4 + Math.random() * 3.4 : 1.8 + Math.random() * 2.4;
      p.life = 0;
      p.maxLife = 0.36 + Math.random() * 0.34;
      p.color = bloodColors[i % bloodColors.length];
      p.gravity = 980;
      p.streak = i % 3 !== 0;
    }

    // Leave realistic wet crimson splatter stains on the arena floor
    const decalCount = heavy ? 4 : 2;
    for (let i = 0; i < decalCount; i++) {
      const d = this.decals[this.decalCursor % MAX_DECALS];
      this.decalCursor++;
      d.active = true;
      d.x = x + dir * (18 + Math.random() * (heavy ? 125 : 68)) + (Math.random() - 0.5) * 30;
      d.rx = (heavy ? 11 : 6) + Math.random() * (heavy ? 18 : 9);
      d.ry = 2.4 + Math.random() * 3.2;
      d.alpha = 0.58 + Math.random() * 0.28;
      d.color = i === 0 ? '#7F1D1D' : '#991B1B';
    }
  }

  public spawnWallSlam(x: number, y: number, inwardDir: number) {
    this.spawnRing(x, y, 130, '#F5C451', 5, 0.32);
    this.spawnRing(x, y, 86, '#FFFFFF', 3.5, 0.22);
    for (let i = 0; i < 16; i++) {
      const p = this.nextParticle();
      const a = (inwardDir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.9;
      const spd = 160 + Math.random() * 380;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd - 60;
      p.size = 2.6 + Math.random() * 3.2;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.24;
      p.color = i % 3 === 0 ? '#FDE047' : 'rgba(226, 232, 240, 0.8)';
      p.gravity = 520;
      p.streak = i % 2 === 0;
    }
  }

  public renderDecals(ctx: CanvasRenderingContext2D) {
    ctx.save();
    for (const d of this.decals) {
      if (!d.active) continue;
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.ellipse(d.x, 3, d.rx, d.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private nextParticle(): Particle {
    for (const p of this.particles) if (!p.active) return p;
    return this.particles[0];
  }

  public spawnHitSparks(x: number, y: number, color: string, dir: number, heavy = false) {
    const count = heavy ? 22 : 12;
    for (let i = 0; i < count; i++) {
      const p = this.nextParticle();
      const spread = (Math.random() - 0.5) * (heavy ? 2.4 : 1.7);
      const baseAngle = dir > 0 ? 0 : Math.PI;
      const a = baseAngle + spread;
      const spd = (heavy ? 260 : 180) + Math.random() * (heavy ? 520 : 320);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd - 60;
      p.size = heavy ? 2.6 + Math.random() * 2.8 : 2 + Math.random() * 2;
      p.life = 0;
      p.maxLife = 0.22 + Math.random() * 0.26;
      p.color = i % 3 === 0 ? '#FFFFFF' : color;
      p.gravity = 520;
      p.streak = true;
    }

    this.spawnRing(x, y, heavy ? 120 : 68, '#FFFFFF', heavy ? 4.5 : 2.5, heavy ? 0.3 : 0.2);
    if (heavy) {
      this.spawnRing(x, y, 160, color, 3, 0.38);
    }
  }

  public spawnBlockSparks(x: number, y: number, dir: number) {
    for (let i = 0; i < 10; i++) {
      const p = this.nextParticle();
      const a = (dir > 0 ? Math.PI : 0) + (Math.random() - 0.5) * 1.6;
      const spd = 140 + Math.random() * 280;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd - 40;
      p.size = 2 + Math.random() * 1.6;
      p.life = 0;
      p.maxLife = 0.18 + Math.random() * 0.16;
      p.color = i % 2 === 0 ? '#BAE6FD' : '#FFFFFF';
      p.gravity = 420;
      p.streak = true;
    }
    this.spawnRing(x, y, 56, '#7DD3FC', 2.6, 0.2);
  }

  public spawnDust(x: number, y: number, dir = 0, count = 6) {
    for (let i = 0; i < count; i++) {
      const p = this.nextParticle();
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 20;
      p.y = y - 2;
      p.vx = dir * (60 + Math.random() * 120) + (Math.random() - 0.5) * 90;
      p.vy = -25 - Math.random() * 85;
      p.size = 3 + Math.random() * 5;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.22;
      p.color = 'rgba(203, 213, 225, 0.45)';
      p.gravity = -30;
      p.streak = false;
    }
  }

  public spawnRing(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    width = 3,
    maxLife = 0.3,
  ) {
    let target = this.rings[0];
    for (const r of this.rings) {
      if (!r.active) {
        target = r;
        break;
      }
    }
    target.active = true;
    target.x = x;
    target.y = y;
    target.radius = 6;
    target.maxRadius = maxRadius;
    target.life = 0;
    target.maxLife = maxLife;
    target.color = color;
    target.width = width;
  }

  public spawnSmear(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    px1: number,
    py1: number,
    px2: number,
    py2: number,
    color: string,
  ) {
    let target = this.smears[0];
    for (const s of this.smears) {
      if (!s.active) {
        target = s;
        break;
      }
    }
    target.active = true;
    target.x1 = x1;
    target.y1 = y1;
    target.x2 = x2;
    target.y2 = y2;
    target.px1 = px1;
    target.py1 = py1;
    target.px2 = px2;
    target.py2 = py2;
    target.life = 0;
    target.maxLife = 0.16;
    target.color = color;
  }

  public spawnText(x: number, y: number, text: string, color: string, size = 20) {
    let target = this.texts[0];
    for (const t of this.texts) {
      if (!t.active) {
        target = t;
        break;
      }
    }
    target.active = true;
    target.x = x;
    target.y = y;
    target.vy = -58;
    target.text = text;
    target.color = color;
    target.size = size;
    target.life = 0;
    target.maxLife = 0.72;
  }

  public spawnGhost(
    x: number,
    y: number,
    facing: 1 | -1,
    color: string,
    weapon: WeaponId,
    state: FighterState,
  ) {
    let target = this.ghosts[0];
    for (const g of this.ghosts) {
      if (!g.active) {
        target = g;
        break;
      }
    }
    target.active = true;
    target.x = x;
    target.y = y;
    target.facing = facing;
    target.color = color;
    target.weapon = weapon;
    target.state = state;
    target.life = 0;
    target.maxLife = 0.22;
  }

  public update(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= Math.exp(-2.8 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > 0) {
        p.y = 0;
        p.vy *= -0.32;
        p.vx *= 0.65;
      }
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        continue;
      }
      const t = r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      r.radius = 8 + (r.maxRadius - 8) * eased;
    }

    for (const s of this.smears) {
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) s.active = false;
    }

    for (const t of this.texts) {
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.exp(-3.2 * dt);
    }

    for (const g of this.ghosts) {
      if (!g.active) continue;
      g.life += dt;
      if (g.life >= g.maxLife) g.active = false;
    }
  }

  public renderSmears(ctx: CanvasRenderingContext2D) {
    ctx.save();
    for (const s of this.smears) {
      if (!s.active) continue;
      const alpha = (1 - s.life / s.maxLife) * 0.62;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.px1, s.py1);
      ctx.lineTo(s.px2, s.py2);
      ctx.lineTo(s.x2, s.y2);
      ctx.lineTo(s.x1, s.y1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  public renderParticlesAndRings(ctx: CanvasRenderingContext2D) {
    ctx.save();

    // Expanding shockwave rings
    for (const r of this.rings) {
      if (!r.active) continue;
      const p = r.life / r.maxLife;
      ctx.globalAlpha = Math.max(0, (1 - p) * 0.85);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(0.8, r.width * (1 - p * 0.7));
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sparks & dust particles
    for (const p of this.particles) {
      if (!p.active) continue;
      const fade = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, fade);
      if (p.streak) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * (0.5 + fade * 0.6);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.7 + (1 - fade) * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  public renderTexts(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      if (!t.active) continue;
      const p = t.life / t.maxLife;
      const pop = p < 0.14 ? 0.65 + (p / 0.14) * 0.55 : 1.2 - p * 0.28;
      ctx.globalAlpha = Math.max(0, p > 0.68 ? (1 - p) / 0.32 : 1);
      ctx.font = `900 ${Math.round(t.size * pop)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(7, 12, 23, 0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }
}
