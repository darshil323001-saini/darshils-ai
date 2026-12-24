import type { Fighter, Vec2, WeaponId, WeaponSocketState } from './types';
import { WEAPONS } from './weapons';

// Fixed anatomical proportions (world units; fighter stands ~148 units tall)
const THIGH_LEN = 36;
const SHIN_LEN = 36;
const TORSO_LEN = 46;
const UPPER_ARM_LEN = 26;
const FOREARM_LEN = 26;
const HEAD_R = 13.5;

export interface PoseJoints {
  pelvis: Vec2;
  shoulder: Vec2;
  head: Vec2;
  torsoAngle: number;
  // Left (back) & Right (front) limbs
  lKnee: Vec2;
  lFoot: Vec2;
  rKnee: Vec2;
  rFoot: Vec2;
  lElbow: Vec2;
  lHand: Vec2;
  rElbow: Vec2;
  rHand: Vec2;
  mainHandAngle: number;
  offHandAngle: number;
}

/**
 * Clamped 2-bone analytical IK solver (never hyperextends or breaks knees/elbows!).
 */
function solveTwoBoneIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendSign: 1 | -1,
): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const maxReach = (len1 + len2) * 0.992;
  const minReach = Math.abs(len1 - len2) + 0.5;
  const d = Math.max(minReach, Math.min(maxReach, Math.hypot(dx, dy) || 0.001));

  const baseA = Math.atan2(dy, dx);
  const cosA = (len1 * len1 + d * d - len2 * len2) / (2 * len1 * d);
  const clampedCos = Math.max(-1, Math.min(1, cosA));
  const kneeAngle = baseA + bendSign * Math.acos(clampedCos);

  const mid = {
    x: root.x + Math.cos(kneeAngle) * len1,
    y: root.y + Math.sin(kneeAngle) * len1,
  };
  const end = {
    x: root.x + (dx / (Math.hypot(dx, dy) || 1)) * d,
    y: root.y + (dy / (Math.hypot(dx, dy) || 1)) * d,
  };
  return { mid, end };
}

/** Updates Verlet-style multi-node flowing scarf/headband trailing behind fighter */
export function updateScarf(f: Fighter, dt: number) {
  const neckX = f.x + f.facing * -5;
  const neckY = f.y - 118 * f.squashY;
  const segLen = 9.5;
  if (f.scarf.length === 0) {
    for (let i = 0; i < 7; i++) {
      f.scarf.push({ x: neckX - f.facing * i * segLen, y: neckY + i * 2, px: neckX - f.facing * i * segLen, py: neckY + i * 2 });
    }
    return;
  }

  f.scarf[0].x = neckX;
  f.scarf[0].y = neckY;

  const windX = -f.facing * (120 + Math.abs(f.vx) * 0.35) + Math.sin(f.animTime * 6.5) * 65;
  const gravY = 240 + Math.cos(f.animTime * 5.2) * 55;

  for (let i = 1; i < f.scarf.length; i++) {
    const n = f.scarf[i];
    const vx = (n.x - n.px) * 0.88;
    const vy = (n.y - n.py) * 0.88;
    n.px = n.x;
    n.py = n.y;
    n.x += vx + windX * dt * dt * 28;
    n.y += vy + gravY * dt * dt * 28;
  }

  // Distance constraints (3 iterations for crisp silk drape without stretching)
  for (let it = 0; it < 3; it++) {
    f.scarf[0].x = neckX;
    f.scarf[0].y = neckY;
    for (let i = 1; i < f.scarf.length; i++) {
      const a = f.scarf[i - 1];
      const b = f.scarf[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const diff = (dist - segLen) / dist;
      b.x -= dx * diff;
      b.y -= dy * diff;
    }
  }
}

/**
 * Computes full local-space articulated fighter pose in fighter coords:
 * origin (0, 0) = point on ground directly below center, +X = facing forward, -Y = UP.
 */
export function computeFighterLocalPose(f: Fighter): PoseJoints {
  const t = f.animTime;
  const moveSpec = f.currentMove ? WEAPONS[f.weapon].moves[f.currentMove] : null;
  const isStaff = f.weapon === 'staff';
  const isKatana = f.weapon === 'katana';

  // Default athletic guard stance
  let pelvisX = 0;
  let pelvisY = -68;
  let torsoTilt = 0.16; // lean forward slightly
  let lFootT: Vec2 = { x: -20, y: 0 };
  let rFootT: Vec2 = { x: 22, y: 0 };
  let lHandT: Vec2 = { x: 26, y: -102 };
  let rHandT: Vec2 = { x: 18, y: -88 };
  let mainHandAngle = isKatana ? -0.65 : isStaff ? -0.35 : 0.1;
  let offHandAngle = -0.3;

  // Breathing motion
  const breath = Math.sin(t * 3.4);

  if (f.state === 'idle') {
    pelvisY = -66 + breath * 2.6;
    torsoTilt = 0.14 + breath * 0.03;
    lHandT = { x: isKatana ? 16 : 26, y: -98 + breath * 3.2 };
    rHandT = { x: isKatana ? 6 : 16, y: -84 + breath * 2.5 };
    mainHandAngle = isKatana ? -0.9 : isStaff ? -0.45 : -0.15;
  } else if (f.state === 'walk') {
    const stride = Math.sin(t * 11.5);
    const liftL = Math.max(0, Math.cos(t * 11.5)) * 14;
    const liftR = Math.max(0, -Math.cos(t * 11.5)) * 14;
    pelvisY = -65 + Math.abs(stride) * -4;
    torsoTilt = f.vx * f.facing >= 0 ? 0.28 : -0.12;
    lFootT = { x: -stride * 28, y: -liftL };
    rFootT = { x: stride * 28, y: -liftR };
    lHandT = { x: 18 + stride * 12, y: -96 + breath * 2 };
    rHandT = { x: 12 - stride * 10, y: -86 + breath * 2 };
    mainHandAngle = isKatana ? -0.75 + stride * 0.14 : -0.3;
  } else if (f.state === 'crouch') {
    pelvisY = -42;
    torsoTilt = 0.36;
    lFootT = { x: -24, y: 0 };
    rFootT = { x: 24, y: 0 };
    lHandT = { x: 24, y: -70 };
    rHandT = { x: 14, y: -62 };
    mainHandAngle = -0.35;
  } else if (f.state === 'block') {
    pelvisY = -60;
    torsoTilt = -0.12;
    lFootT = { x: -26, y: 0 };
    rFootT = { x: 26, y: 0 };
    lHandT = { x: 20, y: -112 };
    rHandT = { x: 24, y: -92 };
    mainHandAngle = -1.42; // vertical guard parry angle!
    offHandAngle = -1.2;
  } else if (f.state === 'jump') {
    pelvisY = -74;
    torsoTilt = 0.22;
    lFootT = { x: -16, y: -16 };
    rFootT = { x: 16, y: -28 };
    lHandT = { x: 22, y: -118 };
    rHandT = { x: -14, y: -94 };
    mainHandAngle = -1.1;
  } else if (f.state === 'fall') {
    pelvisY = -74;
    torsoTilt = 0.12;
    lFootT = { x: -18, y: -6 };
    rFootT = { x: 14, y: -16 };
    lHandT = { x: 28, y: -120 };
    rHandT = { x: -16, y: -112 };
    mainHandAngle = -1.3;
  } else if (f.state === 'dash') {
    pelvisY = -58;
    torsoTilt = 0.56;
    lFootT = { x: -34, y: -6 };
    rFootT = { x: 28, y: -12 };
    lHandT = { x: -28, y: -88 };
    rHandT = { x: -20, y: -76 };
    mainHandAngle = -2.45;
  } else if (f.state === 'backdash') {
    pelvisY = -60;
    torsoTilt = -0.34;
    lFootT = { x: -28, y: -10 };
    rFootT = { x: 24, y: -4 };
    lHandT = { x: 28, y: -96 };
    rHandT = { x: 16, y: -84 };
    mainHandAngle = -0.5;
  } else if (f.state === 'hitstun') {
    const recoil = Math.min(1, f.stateTick / 4);
    pelvisX = -8 * recoil;
    pelvisY = -64;
    torsoTilt = -0.45 * recoil;
    lFootT = { x: -26, y: 0 };
    rFootT = { x: 18, y: -4 };
    lHandT = { x: -10, y: -108 };
    rHandT = { x: 12, y: -114 };
    mainHandAngle = -1.9;
  } else if (f.state === 'knockdown' || f.state === 'ko') {
    const fallT = Math.min(1, f.stateTick / 12);
    pelvisY = -62 + fallT * 51;
    torsoTilt = -1.48 * fallT;
    lFootT = { x: 24 * fallT - 14 * (1 - fallT), y: -6 };
    rFootT = { x: 46 * fallT + 12 * (1 - fallT), y: -4 };
    lHandT = { x: -28 * fallT + 14 * (1 - fallT), y: -8 - 80 * (1 - fallT) };
    rHandT = { x: -46 * fallT + 6 * (1 - fallT), y: -6 - 78 * (1 - fallT) };
    mainHandAngle = -2.7 * fallT;
  } else if (f.state === 'getup') {
    const upT = Math.min(1, f.stateTick / Math.max(1, f.stateDuration));
    pelvisY = -14 - upT * 52;
    torsoTilt = -0.8 * (1 - upT) + 0.16 * upT;
    lFootT = { x: -18, y: 0 };
    rFootT = { x: 20, y: 0 };
    lHandT = { x: 18, y: -32 - upT * 66 };
    rHandT = { x: 10, y: -22 - upT * 62 };
    mainHandAngle = -0.5;
  } else if (f.state === 'victory') {
    pelvisY = -70;
    torsoTilt = -0.06;
    lFootT = { x: -20, y: 0 };
    rFootT = { x: 22, y: 0 };
    lHandT = { x: 26, y: -144 + Math.sin(t * 4) * 3 };
    rHandT = { x: -18, y: -82 };
    mainHandAngle = -1.45;
  } else if ((f.state === 'attack' || f.state === 'super') && moveSpec) {
    const tick = f.stateTick;
    const su = Math.max(1, moveSpec.startup);
    const ac = Math.max(1, moveSpec.active);
    const rc = Math.max(1, moveSpec.recovery);

    let phase: 'windup' | 'active' | 'recover' = 'windup';
    let p = 0;
    if (tick < su) {
      phase = 'windup';
      p = tick / su;
    } else if (tick < su + ac) {
      phase = 'active';
      p = (tick - su) / ac;
    } else {
      phase = 'recover';
      p = Math.min(1, (tick - su - ac) / rc);
    }

    const ease = (v: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, v)), 3);

    switch (moveSpec.poseStyle) {
      case 'jab':
      case 'cross': {
        const isCross = moveSpec.poseStyle === 'cross';
        if (phase === 'windup') {
          pelvisY = -64;
          torsoTilt = -0.1 * p;
          rHandT = { x: -14 * p + 12 * (1 - p), y: -96 };
          lHandT = { x: isCross ? 30 : 12, y: -102 };
          mainHandAngle = -0.2;
        } else if (phase === 'active') {
          const ex = ease(p);
          pelvisY = -62;
          torsoTilt = 0.42;
          lFootT = { x: -30, y: 0 };
          rFootT = { x: 30, y: 0 };
          rHandT = { x: 54 + ex * 10, y: -102 };
          lHandT = { x: isCross ? -20 : 10, y: -92 };
          mainHandAngle = 0.04;
          offHandAngle = -0.15;
        } else {
          pelvisY = -64;
          torsoTilt = 0.42 * (1 - p) + 0.16 * p;
          rHandT = { x: 56 * (1 - p) + 18 * p, y: -102 + 12 * p };
          mainHandAngle = -0.25 * p;
        }
        break;
      }

      case 'uppercut': {
        if (phase === 'windup') {
          pelvisY = -50;
          torsoTilt = 0.25;
          rHandT = { x: 10, y: -56 };
          mainHandAngle = 1.25;
        } else if (phase === 'active') {
          pelvisY = -74;
          torsoTilt = -0.15;
          rHandT = { x: 34, y: -152 };
          mainHandAngle = -1.48;
        } else {
          pelvisY = -66;
          torsoTilt = -0.15 * (1 - p) + 0.14 * p;
          rHandT = { x: 34 * (1 - p) + 18 * p, y: -142 * (1 - p) - 88 * p };
          mainHandAngle = -1.2 * (1 - p) - 0.5 * p;
        }
        break;
      }

      case 'kick': {
        if (phase === 'windup') {
          pelvisY = -66;
          torsoTilt = -0.1;
          rFootT = { x: 4, y: -44 };
        } else if (phase === 'active') {
          pelvisY = -72;
          torsoTilt = -0.35;
          lFootT = { x: -12, y: 0 };
          rFootT = { x: 64, y: -76 };
          rHandT = { x: -14, y: -96 };
          lHandT = { x: 24, y: -96 };
        } else {
          pelvisY = -68;
          torsoTilt = -0.3 * (1 - p) + 0.14 * p;
          rFootT = { x: 60 * (1 - p) + 22 * p, y: -72 * (1 - p) };
        }
        break;
      }

      case 'slashHigh': {
        if (phase === 'windup') {
          pelvisY = -62;
          torsoTilt = -0.2;
          rHandT = { x: -18, y: -134 };
          mainHandAngle = -2.35;
        } else if (phase === 'active') {
          const swing = ease(p);
          pelvisY = -60;
          torsoTilt = 0.44;
          lFootT = { x: -30, y: 0 };
          rFootT = { x: 34, y: 0 };
          rHandT = { x: 52, y: -124 + swing * 66 };
          mainHandAngle = -0.95 + swing * 1.45;
        } else {
          pelvisY = -64;
          torsoTilt = 0.42 * (1 - p) + 0.14 * p;
          rHandT = { x: 50 * (1 - p) + 18 * p, y: -62 * (1 - p) - 88 * p };
          mainHandAngle = 0.5 * (1 - p) - 0.65 * p;
        }
        break;
      }

      case 'slashLow': {
        if (phase === 'windup') {
          pelvisY = -54;
          torsoTilt = 0.18;
          rHandT = { x: -24, y: -66 };
          mainHandAngle = 2.45;
        } else if (phase === 'active') {
          const swing = ease(p);
          pelvisY = -58;
          torsoTilt = 0.34;
          rHandT = { x: 56, y: -68 - swing * 48 };
          mainHandAngle = 0.55 - swing * 1.65;
        } else {
          pelvisY = -64;
          torsoTilt = 0.3 * (1 - p) + 0.14 * p;
          rHandT = { x: 48 * (1 - p) + 18 * p, y: -112 * (1 - p) - 88 * p };
          mainHandAngle = -0.75;
        }
        break;
      }

      case 'thrust': {
        if (phase === 'windup') {
          pelvisY = -60;
          torsoTilt = -0.18;
          rHandT = { x: -26, y: -92 };
          mainHandAngle = 0.0;
        } else if (phase === 'active') {
          pelvisY = -58;
          torsoTilt = 0.52;
          lFootT = { x: -34, y: 0 };
          rFootT = { x: 36, y: 0 };
          rHandT = { x: 56, y: -96 };
          lHandT = { x: 18, y: -98 };
          mainHandAngle = -0.02;
        } else {
          pelvisY = -64;
          torsoTilt = 0.44 * (1 - p) + 0.14 * p;
          rHandT = { x: 54 * (1 - p) + 18 * p, y: -94 };
          mainHandAngle = -0.18;
        }
        break;
      }

      case 'slam': {
        if (phase === 'windup') {
          pelvisY = -72;
          torsoTilt = -0.26;
          rHandT = { x: -4, y: -152 };
          mainHandAngle = -2.05;
        } else if (phase === 'active') {
          const s = ease(p);
          pelvisY = -52;
          torsoTilt = 0.58;
          lFootT = { x: -32, y: 0 };
          rFootT = { x: 34, y: 0 };
          rHandT = { x: 50, y: -138 + s * 96 };
          mainHandAngle = -1.2 + s * 1.95;
        } else {
          pelvisY = -56 * (1 - p) - 66 * p;
          torsoTilt = 0.52 * (1 - p) + 0.16 * p;
          rHandT = { x: 48 * (1 - p) + 18 * p, y: -48 * (1 - p) - 88 * p };
          mainHandAngle = 0.65 * (1 - p) - 0.5 * p;
        }
        break;
      }

      case 'spin': {
        const spinA = phase === 'windup' ? -1.4 * p : phase === 'active' ? -1.4 + p * Math.PI * 2.5 : -0.35;
        pelvisY = -60;
        torsoTilt = Math.sin(spinA) * 0.28 + 0.15;
        rHandT = { x: 28 + Math.cos(spinA) * 20, y: -94 + Math.sin(spinA) * 14 };
        lHandT = { x: -16 - Math.cos(spinA) * 12, y: -96 };
        mainHandAngle = spinA;
        offHandAngle = spinA + Math.PI;
        break;
      }

      case 'flurry': {
        const rapid = Math.sin(tick * 1.95);
        pelvisY = -60;
        torsoTilt = 0.4;
        lFootT = { x: -30, y: 0 };
        rFootT = { x: 32, y: 0 };
        rHandT = { x: 40 + rapid * 24, y: -102 + Math.cos(tick * 2.2) * 18 };
        lHandT = { x: 38 - rapid * 24, y: -96 - Math.cos(tick * 2.2) * 16 };
        mainHandAngle = rapid * 0.85;
        offHandAngle = -rapid * 0.85;
        break;
      }
    }
  }

  const pelvis: Vec2 = { x: pelvisX, y: pelvisY };
  const shoulder: Vec2 = {
    x: pelvis.x + Math.sin(torsoTilt) * TORSO_LEN,
    y: pelvis.y - Math.cos(torsoTilt) * TORSO_LEN,
  };
  const head: Vec2 = {
    x: shoulder.x + Math.sin(torsoTilt * 0.65) * 16,
    y: shoulder.y - Math.cos(torsoTilt * 0.65) * 16,
  };

  // Analytical 2-bone IK for legs (bend knees forward = -1 in +X/-Y canvas space!)
  const lLeg = solveTwoBoneIK(pelvis, lFootT, THIGH_LEN, SHIN_LEN, -1);
  const rLeg = solveTwoBoneIK(pelvis, rFootT, THIGH_LEN, SHIN_LEN, -1);

  // Analytical 2-bone IK for arms (bend elbows naturally backward = +1)
  const lArm = solveTwoBoneIK(shoulder, lHandT, UPPER_ARM_LEN, FOREARM_LEN, 1);
  const rArm = solveTwoBoneIK(shoulder, rHandT, UPPER_ARM_LEN, FOREARM_LEN, 1);

  return {
    pelvis,
    shoulder,
    head,
    torsoAngle: torsoTilt,
    lKnee: lLeg.mid,
    lFoot: lLeg.end,
    rKnee: rLeg.mid,
    rFoot: rLeg.end,
    lElbow: lArm.mid,
    lHand: lArm.end,
    rElbow: rArm.mid,
    rHand: rArm.end,
    mainHandAngle,
    offHandAngle,
  };
}

function toWorld(f: Fighter, local: Vec2): Vec2 {
  return {
    x: f.x + local.x * f.facing * f.squashX,
    y: f.y + local.y * f.squashY,
  };
}

/**
 * Updates exact world-space weapon socket coordinates directly from the skeletal hand transform.
 * Ensures swept collision & slash smears match rendered blades 100%!
 */
export function updateWeaponSockets(f: Fighter, pose: PoseJoints) {
  const spec = WEAPONS[f.weapon];
  const isAttacking = f.state === 'attack' || f.state === 'super';
  const move = f.currentMove ? spec.moves[f.currentMove] : null;
  const activeHit =
    isAttacking &&
    move !== null &&
    f.stateTick >= move.startup &&
    f.stateTick < move.startup + move.active;

  const updateOne = (
    sock: WeaponSocketState,
    handLocal: Vec2,
    angleLocal: number,
    len: number,
  ) => {
    sock.prevBaseX = sock.baseX;
    sock.prevBaseY = sock.baseY;
    sock.prevTipX = sock.tipX;
    sock.prevTipY = sock.tipY;

    const base = toWorld(f, handLocal);
    const tipLocal = {
      x: handLocal.x + Math.cos(angleLocal) * len,
      y: handLocal.y + Math.sin(angleLocal) * len,
    };
    const tip = toWorld(f, tipLocal);
    sock.baseX = base.x;
    sock.baseY = base.y;
    sock.tipX = tip.x;
    sock.tipY = tip.y;
    sock.angle = Math.atan2(tip.y - base.y, tip.x - base.x);
    sock.active = activeHit;
    sock.trailColor = spec.trailColor;
  };

  const effLen = f.weapon === 'fists' ? 20 : spec.bladeLength;
  updateOne(f.weaponSocket, pose.rHand, pose.mainHandAngle, effLen);
  if (f.weapon === 'blades' || f.weapon === 'fists') {
    updateOne(f.offhandSocket, pose.lHand, pose.offHandAngle, effLen);
  }
}

function drawLimbSegment(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  wStart: number,
  wEnd: number,
  color: string,
  rimColor?: string,
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const ang = Math.atan2(dy, dx);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * wStart * 0.5, a.y + ny * wStart * 0.5);
  ctx.lineTo(b.x + nx * wEnd * 0.5, b.y + ny * wEnd * 0.5);
  ctx.arc(b.x, b.y, wEnd * 0.5, ang + Math.PI * 0.5, ang - Math.PI * 0.5, true);
  ctx.lineTo(a.x - nx * wStart * 0.5, a.y - ny * wStart * 0.5);
  ctx.arc(a.x, a.y, wStart * 0.5, ang - Math.PI * 0.5, ang + Math.PI * 0.5, true);
  ctx.closePath();
  ctx.fill();

  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(a.x - nx * wStart * 0.44, a.y - ny * wStart * 0.44);
    ctx.lineTo(b.x - nx * wEnd * 0.44, b.y - ny * wEnd * 0.44);
    ctx.stroke();
  }
}

function drawWeaponAtSocket(
  ctx: CanvasRenderingContext2D,
  weapon: WeaponId,
  hand: Vec2,
  angle: number,
  accent: string,
  isOffhand = false,
) {
  const spec = WEAPONS[weapon];
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(angle);

  if (weapon === 'fists') {
    // Glowing wrapped knuckle gauntlet
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(2, 0, 6.2, -1.1, 1.1);
    ctx.stroke();
  } else if (weapon === 'katana') {
    // Handle wrap + gold tsuba guard
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-20, -3.2, 22, 6.4);
    ctx.fillStyle = accent;
    ctx.fillRect(1, -10, 4.5, 20);
    // Curved gleaming steel katana blade
    ctx.fillStyle = spec.bladeColor;
    ctx.beginPath();
    ctx.moveTo(5.5, -3.4);
    ctx.quadraticCurveTo(50, -5.5, spec.bladeLength, -1.2);
    ctx.quadraticCurveTo(52, 2.2, 5.5, 3.0);
    ctx.closePath();
    ctx.fill();
    // Razor edge energy rim
    ctx.strokeStyle = spec.edgeColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, -3.2);
    ctx.quadraticCurveTo(50, -5.2, spec.bladeLength, -1.2);
    ctx.stroke();
  } else if (weapon === 'staff') {
    const half = spec.bladeLength * 0.56;
    ctx.fillStyle = '#334155';
    ctx.fillRect(-half * 0.72, -3.6, half * 1.72, 7.2);
    // Metallic banded iron caps with emerald/accent rings
    ctx.fillStyle = accent;
    ctx.fillRect(-half * 0.72, -4.4, 14, 8.8);
    ctx.fillRect(half - 14, -4.4, 14, 8.8);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-10, -4.0, 20, 8.0);
  } else if (weapon === 'blades') {
    // Twin curved ember daggers/sabers
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-12, -2.8, 13, 5.6);
    ctx.fillStyle = accent;
    ctx.fillRect(0, -7, 3.8, 14);
    ctx.fillStyle = isOffhand ? '#FCA5A5' : spec.bladeColor;
    ctx.beginPath();
    ctx.moveTo(3.8, -3.5);
    ctx.quadraticCurveTo(34, -8.5, spec.bladeLength, -0.5);
    ctx.quadraticCurveTo(36, 4.5, 3.8, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = spec.edgeColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(4, -3.5);
    ctx.quadraticCurveTo(34, -8, spec.bladeLength, -0.5);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderFighterShadow(ctx: CanvasRenderingContext2D, f: Fighter) {
  const heightFactor = Math.max(0.32, 1 - Math.abs(f.y) / 360);
  const rx = 38 * heightFactor;
  const ry = 8.5 * heightFactor;
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${(0.55 * heightFactor).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(f.x, 3, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Renders full stylized martial-arts silhouette, rim lighting, scarf ribbon,
 * eyes/visor, hand-socket weapon, optional ghost alpha, and subtle floor reflection.
 */
export function renderFighter(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  pose: PoseJoints,
  options?: { alpha?: number; tintOverride?: string; reflection?: boolean },
) {
  const alpha = options?.alpha ?? 1;
  const bodyColor = options?.tintOverride
    ? options.tintOverride
    : f.hitFlash > 0
      ? '#FFFFFF'
      : '#0D1321';
  const limbBackColor = options?.tintOverride
    ? options.tintOverride
    : f.hitFlash > 0
      ? '#E2E8F0'
      : '#080D18';
  const rim = options?.tintOverride ? undefined : f.accentColor;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Flowing Verlet scarf rendered behind/around neck (skip on ghostly afterimages or reflections)
  if (!options?.tintOverride && !options?.reflection && f.scarf.length > 1) {
    ctx.save();
    ctx.strokeStyle = f.accentColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < f.scarf.length; i++) {
      ctx.lineWidth = Math.max(2.2, 9.2 - i * 1.1);
      ctx.beginPath();
      ctx.moveTo(f.scarf[i - 1].x, f.scarf[i - 1].y);
      ctx.lineTo(f.scarf[i].x, f.scarf[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.translate(f.x, f.y);
  if (options?.reflection) {
    ctx.scale(f.facing * f.squashX, -0.58 * f.squashY);
  } else {
    ctx.scale(f.facing * f.squashX, f.squashY);
  }

  // Back leg & back arm (slightly darker for crisp 2.5D depth!)
  drawLimbSegment(ctx, pose.pelvis, pose.lKnee, 15, 11.5, limbBackColor);
  drawLimbSegment(ctx, pose.lKnee, pose.lFoot, 11.5, 8.2, limbBackColor);
  drawLimbSegment(ctx, pose.shoulder, pose.lElbow, 12, 9.5, limbBackColor);
  drawLimbSegment(ctx, pose.lElbow, pose.lHand, 9.5, 7.6, limbBackColor);

  // Offhand weapon (Twin Blades / Shadow Fists left gauntlet)
  if (!options?.tintOverride && (f.weapon === 'blades' || f.weapon === 'fists')) {
    drawWeaponAtSocket(ctx, f.weapon, pose.lHand, pose.offHandAngle, f.accentColor, true);
  }

  // Sculpted armored torso silhouette (broad shoulders tapering into athletic waist)
  ctx.save();
  ctx.translate(pose.pelvis.x, pose.pelvis.y);
  ctx.rotate(pose.torsoAngle);
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-10.5, 4);
  ctx.lineTo(10.5, 4);
  ctx.lineTo(16.5, -42);
  ctx.quadraticCurveTo(0, -50, -16.5, -42);
  ctx.closePath();
  ctx.fill();

  if (rim) {
    // Sleek chest sash / armor accent
    ctx.fillStyle = f.accentColor;
    ctx.globalAlpha = alpha * 0.9;
    ctx.beginPath();
    ctx.moveTo(-8, -1);
    ctx.lineTo(11, -3);
    ctx.lineTo(12, -9);
    ctx.lineTo(-9, -7);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = alpha;

    // Directional rim highlight on front shoulder
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(10, 2);
    ctx.lineTo(16, -40);
    ctx.stroke();
  }
  ctx.restore();

  // Head + headband + fierce glowing eyes slit
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(pose.head.x, pose.head.y, HEAD_R, 0, Math.PI * 2);
  ctx.fill();

  if (rim) {
    // Rim highlight arc along top-front skull
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(pose.head.x, pose.head.y, HEAD_R - 0.6, -1.5, 0.5);
    ctx.stroke();

    // Headband wrap
    ctx.fillStyle = f.accentColor;
    ctx.fillRect(pose.head.x - 13, pose.head.y - 8, 26, 4.5);

    // Sharp glowing eye visor slit
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(pose.head.x + 2, pose.head.y - 1.5);
    ctx.lineTo(pose.head.x + 11.5, pose.head.y - 3.2);
    ctx.lineTo(pose.head.x + 9.5, pose.head.y + 1.2);
    ctx.closePath();
    ctx.fill();
  }

  // Front leg (crisp rim highlight)
  drawLimbSegment(ctx, pose.pelvis, pose.rKnee, 15.8, 12.2, bodyColor, rim);
  drawLimbSegment(ctx, pose.rKnee, pose.rFoot, 12.2, 8.8, bodyColor, rim);

  // Small tapered martial-arts foot boot
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(pose.rFoot.x + 4.5, pose.rFoot.y - 2, 9.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(pose.lFoot.x + 4.5, pose.lFoot.y - 2, 9.0, 4.0, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front arm (crisp rim highlight)
  drawLimbSegment(ctx, pose.shoulder, pose.rElbow, 12.5, 10, bodyColor, rim);
  drawLimbSegment(ctx, pose.rElbow, pose.rHand, 10, 8.0, bodyColor, rim);

  // Primary hand-socket weapon transform
  if (!options?.tintOverride) {
    drawWeaponAtSocket(ctx, f.weapon, pose.rHand, pose.mainHandAngle, f.accentColor, false);
  }

  // Crisp glowing guard barrier shield when blocking
  if (!options?.tintOverride && !options?.reflection && f.state === 'block') {
    const glow = f.guardFlash > 0 ? 1 : 0.65;
    ctx.strokeStyle = f.guardFlash > 0 ? '#FFFFFF' : '#7DD3FC';
    ctx.lineWidth = f.guardFlash > 0 ? 5.5 : 3.2;
    ctx.globalAlpha = alpha * glow;
    ctx.beginPath();
    ctx.arc(36, -86, 48, -0.85, 0.85);
    ctx.stroke();
  }

  ctx.restore();
}
