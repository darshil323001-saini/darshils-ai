import { FightAI } from './ai';
import { ArenaRenderer } from './arenas';
import { FightAudioEngine } from './audio';
import {
  computeFighterLocalPose,
  renderFighter,
  renderFighterShadow,
  updateScarf,
  updateWeaponSockets,
} from './skeleton';
import {
  FIGHTER_MAX_HP,
  FIXED_DT,
  GRAVITY,
  HURTBOX_CROUCH_H,
  HURTBOX_STAND_H,
  JUMP_VELOCITY,
  PUSHBOX_HALF_W,
  ROUND_SECONDS,
  STAGE_MAX_X,
  STAGE_MIN_X,
  WALK_SPEED_BACK,
  WALK_SPEED_FWD,
  WORLD_WIDTH,
  type ArenaHUDState,
  type Fighter,
  type FighterSide,
  type GamePhase,
  type InputState,
  type MatchConfig,
  type MoveData,
  type MoveId,
  type Rect,
  type WeaponSocketState,
} from './types';
import { VfxPool } from './vfx';
import { WEAPONS } from './weapons';

function emptySocket(): WeaponSocketState {
  return {
    baseX: 0, baseY: 0, tipX: 0, tipY: 0,
    prevBaseX: 0, prevBaseY: 0, prevTipX: 0, prevTipY: 0,
    angle: 0, active: false, trailColor: '#fff',
  };
}

function createFighter(
  id: FighterSide,
  name: string,
  accentColor: string,
  weapon: Fighter['weapon'],
  startX: number,
  facing: 1 | -1,
): Fighter {
  return {
    id,
    name: name.trim() || (id === 'player' ? 'KAI' : 'MANHOOS'),
    accentColor,
    weapon,
    facing,
    x: startX,
    y: 0,
    vx: 0,
    vy: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    hp: FIGHTER_MAX_HP,
    maxHp: FIGHTER_MAX_HP,
    displayHp: FIGHTER_MAX_HP,
    meter: 20,
    maxMeter: 100,
    state: 'idle',
    stateTick: 0,
    stateDuration: 0,
    currentMove: null,
    moveHasHit: false,
    moveMultiHitCount: 0,
    attackCooldown: 0,
    invulnTicks: 0,
    blockHoldTicks: 0,
    comboCount: 0,
    comboTimer: 0,
    maxCombo: 0,
    damageDealt: 0,
    countersLanded: 0,
    roundsWon: 0,
    squashX: 1,
    squashY: 1,
    hitFlash: 0,
    guardFlash: 0,
    poseBlend: 1,
    animTime: id === 'player' ? 0 : 1.7,
    bufferedMove: null,
    scarf: [],
    weaponSocket: emptySocket(),
    offhandSocket: emptySocket(),
  };
}

function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 0.0001) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

/** Checks swept blade segment & fallback reach circle against opponent hurtbox */
function segmentIntersectsRect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  radius: number,
  rect: Rect,
): boolean {
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const sx = ax + (bx - ax) * f;
    const sy = ay + (by - ay) * f;
    const cx = Math.max(rect.x, Math.min(rect.x + rect.w, sx));
    const cy = Math.max(rect.y, Math.min(rect.y + rect.h, sy));
    const dx = sx - cx;
    const dy = sy - cy;
    if (dx * dx + dy * dy <= radius * radius) return true;
  }
  const rx = rect.x + rect.w * 0.5;
  const ry = rect.y + rect.h * 0.5;
  return pointToSegmentDistSq(rx, ry, ax, ay, bx, by) <= (radius + Math.max(rect.w, rect.h) * 0.48) ** 2;
}

function emptyInput(): InputState {
  return {
    left: false, right: false, up: false, down: false,
    block: false, dash: false, light: false, kick: false, heavy: false, super: false,
  };
}

/**
 * AAA fixed-timestep (60 Hz) 2.5D Stickman Fighting Engine.
 * Decouples simulation completely from frame rate & React re-renders.
 */
export class StickmanFightEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHUDUpdate: (hud: ArenaHUDState) => void;

  private audio = new FightAudioEngine();
  private vfx = new VfxPool();
  private arenaRenderer = new ArenaRenderer();
  private ai = new FightAI();

  private config: MatchConfig;
  private player: Fighter;
  private enemy: Fighter;

  private phase: GamePhase = 'setup';
  private roundNumber = 1;
  private roundTimer = ROUND_SECONDS;
  private phaseTicks = 0;
  private bannerText = '';
  private bannerSub = '';
  private winner: FighterSide | 'draw' | null = null;
  private paused = false;

  // Dynamic camera state
  private camX = WORLD_WIDTH * 0.5;
  private camY = -92;
  private camZoom = 1.0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private hitstopTicks = 0;
  private slowMoScale = 1.0;
  private superFlashAlpha = 0;

  // Input state (merged keyboard + mobile touch)
  private keyInput: InputState = emptyInput();
  private touchInput: InputState = emptyInput();
  private prevCombined: InputState = emptyInput();

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private accumulator = 0;
  private lastMs = 0;
  private rafId: number | null = null;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private reducedMotion = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialConfig: MatchConfig,
    onHUDUpdate: (hud: ArenaHUDState) => void,
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onHUDUpdate = onHUDUpdate;
    this.config = initialConfig;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.player = createFighter('player', initialConfig.playerName, initialConfig.playerColor, initialConfig.playerWeapon, 460, 1);
    this.enemy = createFighter('enemy', initialConfig.enemyName, initialConfig.enemyColor, initialConfig.enemyWeapon, 820, -1);

    this.resize();
    this.bindEvents();
    this.emitHUD();

    this.lastMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents() {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearKeys);
  }

  private resize = () => {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private clearKeys = () => {
    this.keyInput = emptyInput();
  };

  private mapKey(e: KeyboardEvent, pressed: boolean) {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }

    const code = e.code;
    if (
      this.phase === 'fight' &&
      (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight')
    ) {
      e.preventDefault();
    }

    if (pressed && code === 'Escape' && (this.phase === 'fight' || this.phase === 'intro')) {
      this.togglePause();
      return;
    }

    switch (code) {
      case 'KeyA': case 'ArrowLeft': this.keyInput.left = pressed; break;
      case 'KeyD': case 'ArrowRight': this.keyInput.right = pressed; break;
      case 'KeyW': case 'ArrowUp': case 'Space': this.keyInput.up = pressed; break;
      case 'KeyS': case 'ArrowDown': this.keyInput.down = pressed; break;
      case 'KeyH': case 'KeyB': case 'ControlLeft': this.keyInput.block = pressed; break;
      case 'ShiftLeft': case 'ShiftRight': this.keyInput.dash = pressed; break;
      case 'KeyJ': case 'KeyZ': this.keyInput.light = pressed; break;
      case 'KeyK': case 'KeyX': this.keyInput.kick = pressed; break;
      case 'KeyL': case 'KeyC': this.keyInput.heavy = pressed; break;
      case 'KeyU': case 'KeyV': case 'Enter':
        if (this.phase === 'fight') this.keyInput.super = pressed;
        break;
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.repeat && (e.code === 'KeyJ' || e.code === 'KeyK' || e.code === 'KeyL' || e.code === 'KeyU' || e.code === 'ShiftLeft')) {
      return;
    }
    this.audio.unlock();
    this.mapKey(e, true);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.mapKey(e, false);
  };

  public setTouchInput(partial: Partial<InputState>) {
    this.audio.unlock();
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public startMatch(config: MatchConfig) {
    this.audio.unlock();
    this.config = { ...config };
    this.roundNumber = 1;
    this.winner = null;
    this.paused = false;

    this.player = createFighter('player', config.playerName, config.playerColor, config.playerWeapon, 460, 1);
    this.enemy = createFighter('enemy', config.enemyName, config.enemyColor, config.enemyWeapon, 820, -1);

    this.beginRound();
  }

  public rematch() {
    this.startMatch(this.config);
  }

  public updateSetupPreview(config: MatchConfig) {
    this.config = { ...config };
    this.player.name = config.playerName.trim() || 'KAI';
    this.player.accentColor = config.playerColor;
    this.player.weapon = config.playerWeapon;
    this.enemy.name = config.enemyName.trim() || 'MANHOOS';
    this.enemy.accentColor = config.enemyColor;
    this.enemy.weapon = config.enemyWeapon;
    this.emitHUD();
  }

  public returnToSetup() {
    this.paused = false;
    this.phase = 'setup';
    this.slowMoScale = 1.0;
    this.hitstopTicks = 0;
    this.vfx.clear();
    this.player = createFighter('player', this.config.playerName, this.config.playerColor, this.config.playerWeapon, 460, 1);
    this.enemy = createFighter('enemy', this.config.enemyName, this.config.enemyColor, this.config.enemyWeapon, 820, -1);
    this.emitHUD();
  }

  public togglePause() {
    if (this.phase !== 'fight' && this.phase !== 'intro') return;
    this.paused = !this.paused;
    this.clearKeys();
    this.emitHUD();
  }

  public toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHUD();
  }

  private beginRound() {
    this.vfx.clear();
    this.ai.reset(this.config.difficulty);
    this.slowMoScale = 1.0;
    this.hitstopTicks = 0;
    this.shakeMag = 0;
    this.superFlashAlpha = 0;
    this.roundTimer = ROUND_SECONDS;
    this.phase = 'intro';
    this.phaseTicks = 0;
    this.bannerText = `ROUND ${this.roundNumber}`;
    this.bannerSub = `${this.player.name} VS ${this.enemy.name}`;

    // Reset fighters to symmetric stage positions while keeping round wins & match stats
    const pWins = this.player.roundsWon;
    const pMaxC = this.player.maxCombo;
    const pDmg = this.player.damageDealt;
    const pCnt = this.player.countersLanded;

    const eWins = this.enemy.roundsWon;
    const eMaxC = this.enemy.maxCombo;
    const eDmg = this.enemy.damageDealt;
    const eCnt = this.enemy.countersLanded;

    this.player = createFighter('player', this.config.playerName, this.config.playerColor, this.config.playerWeapon, 440, 1);
    this.player.roundsWon = pWins;
    this.player.maxCombo = pMaxC;
    this.player.damageDealt = pDmg;
    this.player.countersLanded = pCnt;

    this.enemy = createFighter('enemy', this.config.enemyName, this.config.enemyColor, this.config.enemyWeapon, 840, -1);
    this.enemy.roundsWon = eWins;
    this.enemy.maxCombo = eMaxC;
    this.enemy.damageDealt = eDmg;
    this.enemy.countersLanded = eCnt;

    this.audio.playGong();
    this.emitHUD();
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastMs) * 0.001));
    this.lastMs = now;

    if (!this.paused) {
      this.accumulator += rawDt * this.slowMoScale;
      while (this.accumulator >= FIXED_DT) {
        this.stepSimulation(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }
      this.elapsed += rawDt * this.slowMoScale;
      this.arenaRenderer.update(rawDt * this.slowMoScale, this.config.arena, this.reducedMotion);
      this.vfx.update(rawDt * this.slowMoScale);
    }

    this.render();

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHUD();
    }
  };

  private getPlayerMergedInput(): InputState {
    return {
      left: this.keyInput.left || this.touchInput.left,
      right: this.keyInput.right || this.touchInput.right,
      up: this.keyInput.up || this.touchInput.up,
      down: this.keyInput.down || this.touchInput.down,
      block: this.keyInput.block || this.touchInput.block,
      dash: this.keyInput.dash || this.touchInput.dash,
      light: this.keyInput.light || this.touchInput.light,
      kick: this.keyInput.kick || this.touchInput.kick,
      heavy: this.keyInput.heavy || this.touchInput.heavy,
      super: this.keyInput.super || this.touchInput.super,
    };
  }

  private getHurtbox(f: Fighter): Rect {
    const h = f.state === 'crouch' ? HURTBOX_CROUCH_H : HURTBOX_STAND_H;
    return {
      x: f.x - 24,
      y: f.y - h,
      w: 48,
      h,
    };
  }

  private stepSimulation(dt: number) {
    // Hitstop freeze frames (juicy impact feel!)
    if (this.hitstopTicks > 0) {
      this.hitstopTicks--;
      this.shakeMag *= Math.exp(-3 * dt);
      return;
    }

    this.phaseTicks++;
    this.superFlashAlpha = Math.max(0, this.superFlashAlpha - dt * 1.9);

    // Trailing damage bar smoothly chases real HP
    const hpEase = 1 - Math.exp(-5.5 * dt);
    this.player.displayHp += (this.player.hp - this.player.displayHp) * hpEase;
    this.enemy.displayHp += (this.enemy.hp - this.enemy.displayHp) * hpEase;

    if (this.phase === 'setup') {
      this.player.animTime += dt;
      this.enemy.animTime += dt;
      updateScarf(this.player, dt);
      updateScarf(this.enemy, dt);
      this.updateCamera(dt);
      return;
    }

    if (this.phase === 'intro') {
      if (this.phaseTicks === 48) {
        this.bannerText = 'FIGHT!';
        this.bannerSub = '';
      }
      if (this.phaseTicks >= 80) {
        this.phase = 'fight';
        this.phaseTicks = 0;
        this.bannerText = '';
        this.bannerSub = '';
        this.emitHUD();
      }
    } else if (this.phase === 'fight') {
      this.roundTimer = Math.max(0, this.roundTimer - dt);
      const rawP = this.getPlayerMergedInput();
      const justPressedP: InputState = {
        left: rawP.left,
        right: rawP.right,
        up: rawP.up && !this.prevCombined.up,
        down: rawP.down,
        block: rawP.block,
        dash: rawP.dash && !this.prevCombined.dash,
        light: rawP.light && !this.prevCombined.light,
        kick: rawP.kick && !this.prevCombined.kick,
        heavy: rawP.heavy && !this.prevCombined.heavy,
        super: rawP.super && !this.prevCombined.super,
      };
      this.prevCombined = { ...rawP };

      const aiInp = this.ai.computeInput(this.enemy, this.player);

      this.updateFighter(this.player, justPressedP, rawP, this.enemy, dt);
      this.updateFighter(this.enemy, aiInp, aiInp, this.player, dt);

      // Pushbox separation (prevents body overlap & distributes corner pushback cleanly!)
      this.resolvePushboxes();

      // Update live skeletal poses & exact weapon sockets BEFORE swept hit checks!
      const pPose = computeFighterLocalPose(this.player);
      const ePose = computeFighterLocalPose(this.enemy);
      updateWeaponSockets(this.player, pPose);
      updateWeaponSockets(this.enemy, ePose);

      // Spawn active weapon arc smear trails
      this.emitSmearIfActive(this.player);
      this.emitSmearIfActive(this.enemy);

      // Simultaneous swept collision detection (fair trades supported!)
      const pHitE = this.checkHit(this.player, this.enemy);
      const eHitP = this.checkHit(this.enemy, this.player);
      if (pHitE && eHitP) {
        this.resolveHit(this.player, this.enemy, pHitE, true);
        this.resolveHit(this.enemy, this.player, eHitP, true);
      } else if (pHitE) {
        this.resolveHit(this.player, this.enemy, pHitE, false);
      } else if (eHitP) {
        this.resolveHit(this.enemy, this.player, eHitP, false);
      }

      // Check round end (KO or timeout)
      if (this.player.hp <= 0 || this.enemy.hp <= 0 || this.roundTimer <= 0) {
        this.handleRoundEnd();
      }
    } else if (this.phase === 'roundEnd') {
      // Dramatic extended slow-motion KO zoom!
      const rampStart = 48;
      if (this.phaseTicks > rampStart) {
        this.slowMoScale += (1.0 - this.slowMoScale) * (1 - Math.exp(-1.55 * dt));
      }
      this.updateFighterPassive(this.player, dt);
      this.updateFighterPassive(this.enemy, dt);
      if (this.phaseTicks >= 165) {
        if (this.player.roundsWon >= this.config.roundsToWin || this.enemy.roundsWon >= this.config.roundsToWin) {
          this.phase = 'matchEnd';
          this.slowMoScale = 1.0;
          this.emitHUD();
        } else {
          this.roundNumber++;
          this.beginRound();
        }
      }
    } else if (this.phase === 'matchEnd') {
      this.updateFighterPassive(this.player, dt);
      this.updateFighterPassive(this.enemy, dt);
    }

    updateScarf(this.player, dt);
    updateScarf(this.enemy, dt);
    this.updateCamera(dt);
  }

  private updateFighterPassive(f: Fighter, dt: number) {
    f.animTime += dt;
    f.stateTick++;
    f.squashX += (1 - f.squashX) * (1 - Math.exp(-10 * dt));
    f.squashY += (1 - f.squashY) * (1 - Math.exp(-10 * dt));
    f.hitFlash = Math.max(0, f.hitFlash - dt * 6);
    f.guardFlash = Math.max(0, f.guardFlash - dt * 6);

    if (!f.grounded) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      f.x += f.vx * dt;
      if (f.y >= 0) {
        f.y = 0;
        f.vy = 0;
        f.grounded = true;
        f.vx *= 0.4;
        this.vfx.spawnDust(f.x, 0, 0, 10);
      }
    } else {
      f.vx *= Math.exp(-8 * dt);
      f.x += f.vx * dt;
    }
    f.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, f.x));
  }

  private startMove(f: Fighter, moveId: MoveId) {
    const move = WEAPONS[f.weapon].moves[moveId];
    if (move.meterCost > 0 && f.meter < move.meterCost) return;
    if (move.airOnly && f.grounded) return;

    f.meter = Math.max(0, f.meter - move.meterCost);
    f.currentMove = moveId;
    f.state = moveId === 'super' ? 'super' : 'attack';
    f.stateTick = 0;
    f.stateDuration = move.startup + move.active + move.recovery;
    f.moveHasHit = false;
    f.moveMultiHitCount = 0;
    f.attackCooldown = 6;
    f.vx = f.facing * move.forwardStep * (moveId === 'super' ? 1.15 : 0.72);

    const pitchShift = f.id === 'player' ? 1.04 : 0.84;
    if (moveId === 'super') {
      this.superFlashAlpha = 0.65;
      this.hitstopTicks = 12;
      this.audio.playSuperActivate();
      this.audio.playGrunt('ha', pitchShift * 1.08);
      this.vfx.spawnRing(f.x, f.y - 90, 210, f.accentColor, 6, 0.48);
      this.vfx.spawnText(f.x, f.y - 178, move.label.toUpperCase(), f.accentColor, 26);
    } else {
      const isHeavyMove = moveId === 'heavy' || moveId === 'light3' || moveId === 'airHeavy';
      this.audio.playWhoosh(isHeavyMove);
      // Martial-arts effort shouts ("HA!", "HUU!", "HAT!") for both player & enemy!
      if (isHeavyMove) {
        this.audio.playGrunt('ha', pitchShift);
      } else if (moveId === 'kick') {
        this.audio.playGrunt('hat', pitchShift);
      } else if (Math.random() < 0.72) {
        this.audio.playGrunt(Math.random() < 0.5 ? 'hu' : 'hat', pitchShift);
      }
    }
  }

  private updateFighter(
    f: Fighter,
    pressed: InputState,
    held: InputState,
    opponent: Fighter,
    dt: number,
  ) {
    f.animTime += dt;
    f.stateTick++;
    f.attackCooldown = Math.max(0, f.attackCooldown - 1);
    f.invulnTicks = Math.max(0, f.invulnTicks - 1);
    f.hitFlash = Math.max(0, f.hitFlash - dt * 8);
    f.guardFlash = Math.max(0, f.guardFlash - dt * 7);
    f.squashX += (1 - f.squashX) * (1 - Math.exp(-12 * dt));
    f.squashY += (1 - f.squashY) * (1 - Math.exp(-12 * dt));

    if (f.comboTimer > 0) {
      f.comboTimer--;
      if (f.comboTimer === 0) f.comboCount = 0;
    }

    if (f.grounded) f.coyoteTimer = 5;
    else f.coyoteTimer = Math.max(0, f.coyoteTimer - 1);

    // Input buffering (120ms = 7 ticks)
    if (pressed.super && f.meter >= 100) f.bufferedMove = { action: 'super', timer: 8 };
    else if (pressed.heavy) f.bufferedMove = { action: 'heavy', timer: 8 };
    else if (pressed.kick) f.bufferedMove = { action: 'kick', timer: 8 };
    else if (pressed.light) f.bufferedMove = { action: 'light', timer: 8 };
    else if (pressed.dash) f.bufferedMove = { action: 'dash', timer: 6 };
    else if (pressed.up) {
      f.jumpBufferTimer = 6;
    }

    if (f.bufferedMove) {
      f.bufferedMove.timer--;
      if (f.bufferedMove.timer <= 0) f.bufferedMove = null;
    }
    if (f.jumpBufferTimer > 0) f.jumpBufferTimer--;

    // Auto-face opponent while neutral/idle/walk/crouch/block
    if (
      f.state === 'idle' ||
      f.state === 'walk' ||
      f.state === 'crouch' ||
      f.state === 'block'
    ) {
      f.facing = opponent.x >= f.x ? 1 : -1;
    }

    // State-specific logic
    if (f.state === 'hitstun' || f.state === 'knockdown' || f.state === 'ko') {
      // Allow launched fighters to soar far across the arena before decelerating
      f.vx *= Math.exp(-(f.grounded ? 3.2 : 0.65) * dt);
      if (f.state === 'hitstun' && f.stateTick >= f.stateDuration && f.grounded) {
        f.state = 'idle';
        f.stateTick = 0;
      } else if (f.state === 'knockdown' && f.grounded && f.stateTick >= f.stateDuration) {
        f.state = 'getup';
        f.stateTick = 0;
        f.stateDuration = 18;
        f.invulnTicks = 22;
      }
    } else if (f.state === 'getup') {
      f.vx *= Math.exp(-8 * dt);
      if (f.stateTick >= f.stateDuration) {
        f.state = 'idle';
        f.stateTick = 0;
      }
    } else if (f.state === 'dash' || f.state === 'backdash') {
      if (f.stateTick % 3 === 0) {
        this.vfx.spawnGhost(f.x, f.y, f.facing, f.accentColor, f.weapon, f.state);
      }
      if (f.stateTick >= f.stateDuration) {
        f.state = f.grounded ? 'idle' : 'fall';
        f.stateTick = 0;
        f.vx *= 0.45;
      }
    } else if (f.state === 'attack' || f.state === 'super') {
      const move = f.currentMove ? WEAPONS[f.weapon].moves[f.currentMove] : null;
      f.vx *= Math.exp(-6.5 * dt);

      // Cancel window into combo follow-ups when attack hits (or on super!)
      if (move && f.moveHasHit && f.bufferedMove && move.cancelInto) {
        const act = f.bufferedMove.action;
        let nextMove: MoveId | null = null;
        if (act === 'super' && move.cancelInto.includes('super') && f.meter >= 100) nextMove = 'super';
        else if (act === 'heavy' && move.cancelInto.includes('heavy')) nextMove = 'heavy';
        else if (act === 'heavy' && move.cancelInto.includes('airHeavy') && !f.grounded) nextMove = 'airHeavy';
        else if (act === 'kick' && move.cancelInto.includes('kick')) nextMove = 'kick';
        else if (act === 'light') {
          if (f.currentMove === 'light1' && move.cancelInto.includes('light2')) nextMove = 'light2';
          else if (f.currentMove === 'light2' && move.cancelInto.includes('light3')) nextMove = 'light3';
        }
        if (nextMove) {
          f.bufferedMove = null;
          this.startMove(f, nextMove);
        }
      }

      if (f.stateTick >= f.stateDuration) {
        f.currentMove = null;
        f.state = f.grounded ? 'idle' : 'fall';
        f.stateTick = 0;
      }
    } else {
      // Neutral controllable states (idle, walk, crouch, block, jump, fall)
      const holdingBack =
        (f.facing === 1 && held.left) || (f.facing === -1 && held.right);
      const wantBlock = held.block || (holdingBack && (opponent.state === 'attack' || opponent.state === 'super') && Math.abs(opponent.x - f.x) < 230);

      // Consume buffered action first
      if (f.bufferedMove && f.attackCooldown <= 0) {
        const act = f.bufferedMove.action;
        if (act === 'dash' && f.grounded) {
          f.bufferedMove = null;
          const backDash = holdingBack;
          f.state = backDash ? 'backdash' : 'dash';
          f.stateTick = 0;
          f.stateDuration = 12;
          f.invulnTicks = 10; // genuine dodge i-frames!
          f.vx = f.facing * (backDash ? -640 : 720);
          this.audio.playDash();
          this.vfx.spawnDust(f.x, 0, backDash ? f.facing : -f.facing, 8);
          this.vfx.spawnGhost(f.x, f.y, f.facing, f.accentColor, f.weapon, f.state);
        } else if (act === 'super' && f.meter >= 100) {
          f.bufferedMove = null;
          this.startMove(f, 'super');
        } else if (act === 'heavy') {
          f.bufferedMove = null;
          this.startMove(f, f.grounded ? 'heavy' : 'airHeavy');
        } else if (act === 'kick' && f.grounded) {
          f.bufferedMove = null;
          this.startMove(f, 'kick');
        } else if (act === 'light') {
          f.bufferedMove = null;
          this.startMove(f, f.grounded ? 'light1' : 'airLight');
        }
      } else if (f.jumpBufferTimer > 0 && f.coyoteTimer > 0) {
        f.jumpBufferTimer = 0;
        f.coyoteTimer = 0;
        f.grounded = false;
        f.vy = JUMP_VELOCITY;
        f.state = 'jump';
        f.stateTick = 0;
        f.squashX = 0.84;
        f.squashY = 1.18;
        this.vfx.spawnDust(f.x, 0, 0, 7);
      } else if (f.grounded) {
        if (wantBlock) {
          f.state = 'block';
          f.vx *= Math.exp(-12 * dt);
        } else if (held.down) {
          f.state = 'crouch';
          f.vx *= Math.exp(-12 * dt);
        } else if (held.left || held.right) {
          const dir = held.right ? 1 : -1;
          const speed = dir === f.facing ? WALK_SPEED_FWD : WALK_SPEED_BACK;
          f.vx = dir * speed;
          f.state = 'walk';
        } else {
          f.state = 'idle';
          f.vx *= Math.exp(-14 * dt);
        }
      } else {
        // Air drift control
        if (held.left) f.vx += (-320 - f.vx) * 0.1;
        else if (held.right) f.vx += (320 - f.vx) * 0.1;
        f.state = f.vy < 0 ? 'jump' : 'fall';
      }
    }

    // Physics integration
    if (!f.grounded) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= 0) {
        f.y = 0;
        const impactVy = f.vy;
        f.vy = 0;
        f.grounded = true;
        if (impactVy > 260) {
          f.squashX = 1.16;
          f.squashY = 0.86;
          this.audio.playLand();
          this.vfx.spawnDust(f.x, 0, 0, 8);
        }
        if (f.state === 'jump' || f.state === 'fall') {
          f.state = 'idle';
          f.stateTick = 0;
        }
      }
    }

    f.x += f.vx * dt;
    // Dramatic wall-slam bounce when massive hits launch a fighter straight into the arena end wall!
    const launched = f.state === 'hitstun' || f.state === 'knockdown' || f.state === 'ko';
    if (f.x <= STAGE_MIN_X) {
      f.x = STAGE_MIN_X;
      if (launched && f.vx < -340) {
        f.vx = Math.abs(f.vx) * 0.42;
        f.vy = Math.min(f.vy, -190);
        f.grounded = false;
        this.shakeMag = Math.max(this.shakeMag, 14);
        this.arenaRenderer.pulseImpact(1.2);
        this.audio.playWallSlam();
        this.vfx.spawnWallSlam(STAGE_MIN_X + 4, f.y - 78, 1);
        this.vfx.spawnBloodSplash(STAGE_MIN_X + 8, f.y - 82, 1, true);
        this.vfx.spawnText(STAGE_MIN_X + 56, f.y - 140, 'WALL SLAM!', '#FDE047', 22);
      }
    } else if (f.x >= STAGE_MAX_X) {
      f.x = STAGE_MAX_X;
      if (launched && f.vx > 340) {
        f.vx = -Math.abs(f.vx) * 0.42;
        f.vy = Math.min(f.vy, -190);
        f.grounded = false;
        this.shakeMag = Math.max(this.shakeMag, 14);
        this.arenaRenderer.pulseImpact(1.2);
        this.audio.playWallSlam();
        this.vfx.spawnWallSlam(STAGE_MAX_X - 4, f.y - 78, -1);
        this.vfx.spawnBloodSplash(STAGE_MAX_X - 8, f.y - 82, -1, true);
        this.vfx.spawnText(STAGE_MAX_X - 56, f.y - 140, 'WALL SLAM!', '#FDE047', 22);
      }
    }
  }

  private resolvePushboxes() {
    const minSep = PUSHBOX_HALF_W * 2;
    const dx = this.enemy.x - this.player.x;
    const dist = Math.abs(dx);
    if (dist < minSep && Math.abs(this.player.y - this.enemy.y) < 120) {
      const overlap = (minSep - dist) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      this.player.x -= dir * overlap;
      this.enemy.x += dir * overlap;

      // Clamp both fighters symmetrically against both walls (handles side swaps in corners cleanly!)
      if (this.player.x < STAGE_MIN_X) {
        const push = STAGE_MIN_X - this.player.x;
        this.player.x = STAGE_MIN_X;
        this.enemy.x = Math.min(STAGE_MAX_X, this.enemy.x + push);
      } else if (this.player.x > STAGE_MAX_X) {
        const push = this.player.x - STAGE_MAX_X;
        this.player.x = STAGE_MAX_X;
        this.enemy.x = Math.max(STAGE_MIN_X, this.enemy.x - push);
      }
      if (this.enemy.x < STAGE_MIN_X) {
        const push = STAGE_MIN_X - this.enemy.x;
        this.enemy.x = STAGE_MIN_X;
        this.player.x = Math.min(STAGE_MAX_X, this.player.x + push);
      } else if (this.enemy.x > STAGE_MAX_X) {
        const push = this.enemy.x - STAGE_MAX_X;
        this.enemy.x = STAGE_MAX_X;
        this.player.x = Math.max(STAGE_MIN_X, this.player.x - push);
      }
    }
  }

  private emitSmearIfActive(f: Fighter) {
    const spec = f.currentMove ? WEAPONS[f.weapon].moves[f.currentMove] : null;
    if (!spec) return;
    if (f.stateTick < spec.startup || f.stateTick > spec.startup + spec.active + 1) return;

    const pushSock = (s: WeaponSocketState) => {
      if (s.prevTipX === 0 && s.prevTipY === 0) return;
      this.vfx.spawnSmear(
        s.baseX, s.baseY, s.tipX, s.tipY,
        s.prevBaseX, s.prevBaseY, s.prevTipX, s.prevTipY,
        s.trailColor,
      );
    };
    pushSock(f.weaponSocket);
    if (f.weapon === 'blades' || (f.weapon === 'fists' && spec.poseStyle === 'flurry')) {
      pushSock(f.offhandSocket);
    }
  }

  private checkHit(attacker: Fighter, defender: Fighter): MoveData | null {
    if ((attacker.state !== 'attack' && attacker.state !== 'super') || !attacker.currentMove) {
      return null;
    }
    const move = WEAPONS[attacker.weapon].moves[attacker.currentMove];
    const activeStart = move.startup;
    const activeEnd = move.startup + move.active;
    if (attacker.stateTick < activeStart || attacker.stateTick >= activeEnd) return null;

    // Super multi-hit flurry allows up to 3 pulses!
    if (move.id === 'super') {
      const pulseInterval = Math.max(4, Math.floor(move.active / 3));
      const desiredPulse = Math.floor((attacker.stateTick - activeStart) / pulseInterval) + 1;
      if (attacker.moveMultiHitCount >= desiredPulse) return null;
    } else if (attacker.moveHasHit) {
      return null;
    }

    if (defender.invulnTicks > 0 || defender.state === 'knockdown' || defender.state === 'ko') {
      return null;
    }

    const hurt = this.getHurtbox(defender);

    // 1. Primary swept weapon segment collision check (zero tunneling!)
    const s = attacker.weaponSocket;
    let hit = segmentIntersectsRect(s.baseX, s.baseY, s.tipX, s.tipY, move.hitRadius * 0.85, hurt);
    // 2. Also sweep tip trajectory between previous & current tick
    if (!hit && s.prevTipX !== 0) {
      hit = segmentIntersectsRect(s.prevTipX, s.prevTipY, s.tipX, s.tipY, move.hitRadius, hurt);
    }
    // 3. Fallback forward strike zone matching exact reach envelope (handles fists/kicks cleanly)
    if (!hit) {
      const reachX = attacker.x + attacker.facing * move.reach;
      const reachY = attacker.y + move.hitHeightOffset;
      hit = segmentIntersectsRect(
        attacker.x + attacker.facing * 18,
        reachY,
        reachX,
        reachY,
        move.hitRadius,
        hurt,
      );
    }

    return hit ? move : null;
  }

  private resolveHit(
    attacker: Fighter,
    defender: Fighter,
    move: MoveData,
    isTrade: boolean,
  ) {
    if (move.id === 'super') {
      attacker.moveMultiHitCount++;
      attacker.moveHasHit = true;
    } else {
      attacker.moveHasHit = true;
    }

    const hitX = (attacker.x + defender.x) * 0.5;
    const hitY = defender.y - 96;
    const dir = defender.x >= attacker.x ? 1 : -1;

    const isSuperPulse = move.id === 'super';
    const dmgScale = isSuperPulse ? 0.42 : 1.0;

    // Check guard / block
    if (defender.state === 'block' && !isTrade) {
      const chip = Math.round(move.chipDamage * dmgScale);
      defender.hp = Math.max(1, defender.hp - chip);
      defender.guardFlash = 1;
      defender.vx = dir * move.knockbackX * 0.58;
      defender.stateTick = 0;
      defender.stateDuration = move.blockstun;
      attacker.meter = Math.min(100, attacker.meter + move.meterGain * 0.5);
      defender.meter = Math.min(100, defender.meter + 5);

      this.hitstopTicks = Math.max(this.hitstopTicks, 3);
      this.shakeMag = Math.max(this.shakeMag, 4);
      this.audio.playBlock();
      this.vfx.spawnBlockSparks(hitX, hitY, dir);
      this.vfx.spawnText(defender.x, defender.y - 160, 'BLOCK', '#7DD3FC', 18);
      return;
    }

    // Counter hit detection (hitting opponent during startup!)
    const isCounter =
      (defender.state === 'attack' || defender.state === 'super') &&
      defender.currentMove !== null &&
      defender.stateTick < WEAPONS[defender.weapon].moves[defender.currentMove].startup;

    const comboScaling = Math.max(0.5, 1 - attacker.comboCount * 0.08);
    const totalDamage = Math.round(
      move.damage * dmgScale * comboScaling * (isCounter ? 1.25 : 1.0),
    );

    defender.hp = Math.max(0, defender.hp - totalDamage);
    attacker.damageDealt += totalDamage;
    attacker.comboCount++;
    attacker.comboTimer = 58;
    attacker.maxCombo = Math.max(attacker.maxCombo, attacker.comboCount);
    if (isCounter) attacker.countersLanded++;

    attacker.meter = Math.min(100, attacker.meter + move.meterGain);
    defender.meter = Math.min(100, defender.meter + Math.max(4, move.meterGain * 0.75));

    defender.hitFlash = 1;
    defender.currentMove = null;
    // Powerful dramatic knockback so big attacks hurl the opponent straight to the far arena end!
    const isBigLaunch =
      move.knockdown || move.id === 'heavy' || move.id === 'light3' || isSuperPulse || isCounter;
    const kbPower = isSuperPulse ? 2.15 : isBigLaunch ? 1.88 : 1.15;
    defender.vx = dir * move.knockbackX * kbPower;
    if (move.launch || move.knockbackY < -100 || isBigLaunch || !defender.grounded) {
      defender.vy = Math.min(defender.vy, isBigLaunch ? Math.min(move.knockbackY || -360, -340) : move.knockbackY || -240);
      defender.grounded = false;
    }

    if (move.knockdown || defender.hp <= 0) {
      defender.state = defender.hp <= 0 ? 'ko' : 'knockdown';
      defender.stateTick = 0;
      defender.stateDuration = 44;
    } else {
      defender.state = 'hitstun';
      defender.stateTick = 0;
      defender.stateDuration = move.hitstun;
    }

    const heavy = move.damage >= 85 || isCounter || isSuperPulse || isBigLaunch;
    this.hitstopTicks = Math.max(this.hitstopTicks, move.hitstop + (heavy ? 2 : 0));
    this.shakeMag = Math.max(this.shakeMag, heavy ? 16 : 7);
    this.arenaRenderer.pulseImpact(heavy ? 1.2 : 0.48);
    this.audio.playHit(move.sound, heavy);
    if (heavy || Math.random() < 0.55) {
      this.audio.playGrunt('hurt', defender.id === 'player' ? 0.98 : 0.78);
    }
    this.vfx.spawnHitSparks(hitX, hitY, attacker.accentColor, dir, heavy);
    // Stylized crimson hit blood splatter & wet floor stains
    this.vfx.spawnBloodSplash(hitX, hitY, dir, heavy || defender.hp <= 0);

    if (isTrade) {
      this.vfx.spawnText(hitX, hitY - 58, 'TRADE!', '#FBBF24', 22);
    } else if (isCounter) {
      this.vfx.spawnText(defender.x, defender.y - 168, `COUNTER ${totalDamage}`, '#FDE047', 24);
    } else {
      this.vfx.spawnText(defender.x, defender.y - 156, `${totalDamage}`, heavy ? '#FDE047' : '#FFFFFF', heavy ? 24 : 18);
    }
  }

  private handleRoundEnd() {
    this.phase = 'roundEnd';
    this.phaseTicks = 0;
    this.slowMoScale = 0.16; // Deep cinematic KO slow-motion!
    this.hitstopTicks = 18;
    this.shakeMag = 22;
    this.arenaRenderer.pulseImpact(2.2);
    this.audio.playKO();

    if (this.player.hp > this.enemy.hp) {
      this.player.roundsWon++;
      this.player.state = 'victory';
      this.enemy.state = 'ko';
      this.enemy.stateTick = 0;
      this.vfx.spawnBloodSplash(this.enemy.x, this.enemy.y - 96, this.enemy.x >= this.player.x ? 1 : -1, true);
      this.bannerText = this.roundTimer <= 0 ? 'TIME OVER' : 'अब आया मज़ा!';
      this.bannerSub = `${this.player.name} WINS • K.O.!`;
      this.winner = this.player.roundsWon >= this.config.roundsToWin ? 'player' : null;
    } else if (this.enemy.hp > this.player.hp) {
      this.enemy.roundsWon++;
      this.enemy.state = 'victory';
      this.player.state = 'ko';
      this.player.stateTick = 0;
      this.vfx.spawnBloodSplash(this.player.x, this.player.y - 96, this.player.x >= this.enemy.x ? 1 : -1, true);
      this.bannerText = this.roundTimer <= 0 ? 'TIME OVER' : 'कोई बात नहीं, अभी तेरा टाइम चल रहा है!';
      this.bannerSub = `${this.enemy.name} WON THIS ROUND`;
      this.winner = this.enemy.roundsWon >= this.config.roundsToWin ? 'enemy' : null;
    } else {
      this.bannerText = 'DOUBLE K.O.';
      this.bannerSub = 'DRAW';
      this.winner = 'draw';
    }
    this.emitHUD();
  }

  private updateCamera(dt: number) {
    const midX = (this.player.x + this.enemy.x) * 0.5;
    const midY = Math.min(-60, (this.player.y + this.enemy.y) * 0.45 - 86);
    const sep = Math.abs(this.player.x - this.enemy.x);

    // Distance-based framing zoom (never clips fighters off-screen on mobile or desktop!)
    const aspectFit = Math.min(1, this.width / 1180);
    let targetZoom = Math.max(0.76, Math.min(1.16, (940 / Math.max(460, sep + 340))));
    if (this.phase === 'roundEnd') targetZoom = Math.min(1.34, targetZoom * 1.2);
    targetZoom *= Math.max(0.58, aspectFit + 0.08);

    const ease = 1 - Math.exp(-6.5 * dt);
    this.camX += (Math.max(290, Math.min(990, midX)) - this.camX) * ease;
    this.camY += (midY - this.camY) * ease;
    this.camZoom += (targetZoom - this.camZoom) * ease;

    this.shakeMag *= Math.exp(-12 * dt);
    if (this.reducedMotion || this.shakeMag < 0.25) {
      this.shakeX = 0;
      this.shakeY = 0;
    } else {
      this.shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
      this.shakeY = (Math.random() - 0.5) * this.shakeMag * 2;
    }
  }

  private render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Multi-layer parallax sky & distant silhouette backdrop
    this.arenaRenderer.renderBackground(ctx, this.config.arena, this.camX, w, h, this.elapsed);

    // Dramatic dark tint flash on Super Activation
    if (this.superFlashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(7, 12, 23, ${(this.superFlashAlpha * 0.65).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 2. Transform into dynamic world camera space (floor sits cleanly ~76% down viewport!)
    ctx.save();
    const groundScreenY = h * 0.78;
    ctx.translate(w * 0.5 + this.shakeX, groundScreenY + this.shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, 0);

    // World floor slab, perspective seams, lanterns/railing + wet impact blood stains
    this.arenaRenderer.renderWorldFloor(ctx, this.config.arena, this.elapsed);
    this.vfx.renderDecals(ctx);

    // Compute fresh poses for crisp rendering
    const pPose = computeFighterLocalPose(this.player);
    const ePose = computeFighterLocalPose(this.enemy);

    // Grounded wet-floor specular reflections (2.5D polish!)
    renderFighter(ctx, this.player, pPose, { alpha: 0.16, reflection: true });
    renderFighter(ctx, this.enemy, ePose, { alpha: 0.16, reflection: true });

    // Contact shadows under fighters
    renderFighterShadow(ctx, this.player);
    renderFighterShadow(ctx, this.enemy);

    // Dodge/Dash afterimage ghosts
    for (const g of this.vfx.ghosts) {
      if (!g.active) continue;
      const a = (1 - g.life / g.maxLife) * 0.34;
      const dummy = {
        ...this.player,
        x: g.x,
        y: g.y,
        facing: g.facing,
        weapon: g.weapon,
        state: g.state,
        accentColor: g.color,
        scarf: [],
      };
      renderFighter(ctx, dummy, computeFighterLocalPose(dummy), {
        alpha: a,
        tintOverride: g.color,
      });
    }

    // Active slash smear ribbons beneath fighters
    this.vfx.renderSmears(ctx);

    // Render fighters cleanly (attacker on top during strikes!)
    const pFirst = this.player.state === 'attack' || this.player.state === 'super';
    if (pFirst) {
      renderFighter(ctx, this.enemy, ePose);
      renderFighter(ctx, this.player, pPose);
    } else {
      renderFighter(ctx, this.player, pPose);
      renderFighter(ctx, this.enemy, ePose);
    }

    // Sparks, shockwave rings, dust, and floating combat numbers
    this.vfx.renderParticlesAndRings(ctx);
    this.vfx.renderTexts(ctx);

    // Rain streaks / rising embers reactive to shockwaves
    this.arenaRenderer.renderEnvParticles(ctx, this.config.arena);

    ctx.restore();
  }

  private emitHUD() {
    this.onHUDUpdate({
      phase: this.phase,
      roundNumber: this.roundNumber,
      roundsToWin: this.config.roundsToWin,
      timerSeconds: Math.ceil(this.roundTimer),
      bannerText: this.bannerText,
      bannerSub: this.bannerSub,
      paused: this.paused,
      muted: this.audio.isMuted(),
      winner: this.winner,
      player: {
        name: this.player.name,
        accentColor: this.player.accentColor,
        weapon: this.player.weapon,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        displayHp: this.player.displayHp,
        meter: this.player.meter,
        roundsWon: this.player.roundsWon,
        comboCount: this.player.comboCount,
        maxCombo: this.player.maxCombo,
        damageDealt: this.player.damageDealt,
        countersLanded: this.player.countersLanded,
      },
      enemy: {
        name: this.enemy.name,
        accentColor: this.enemy.accentColor,
        weapon: this.enemy.weapon,
        hp: this.enemy.hp,
        maxHp: this.enemy.maxHp,
        displayHp: this.enemy.displayHp,
        meter: this.enemy.meter,
        roundsWon: this.enemy.roundsWon,
        comboCount: this.enemy.comboCount,
        maxCombo: this.enemy.maxCombo,
        damageDealt: this.enemy.damageDealt,
        countersLanded: this.enemy.countersLanded,
      },
    });
  }

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearKeys);
    this.audio.dispose();
  }
}
