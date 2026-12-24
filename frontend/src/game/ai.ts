import type { DifficultyId, Fighter, InputState, MoveId } from './types';
import { STAGE_MAX_X, STAGE_MIN_X } from './types';
import { WEAPONS } from './weapons';

interface DifficultyParams {
  reactionTicks: number;   // human-like delay before noticing player moves
  blockChance: number;     // NEVER 1.0!
  dodgeChance: number;
  aggression: number;      // 0..1 frequency of initiating offense
  comboContinue: number;   // chance to chain light1 -> light2 -> light3 / heavy
  punishChance: number;
  thinkInterval: number;   // ticks between tactical re-evaluations
}

const DIFF_PARAMS: Record<DifficultyId, DifficultyParams> = {
  calm: {
    reactionTicks: 24, // ~400ms human delay
    blockChance: 0.28,
    dodgeChance: 0.14,
    aggression: 0.38,
    comboContinue: 0.42,
    punishChance: 0.28,
    thinkInterval: 18,
  },
  fierce: {
    reactionTicks: 14, // ~233ms crisp human delay
    blockChance: 0.52,
    dodgeChance: 0.28,
    aggression: 0.62,
    comboContinue: 0.72,
    punishChance: 0.58,
    thinkInterval: 11,
  },
  relentless: {
    reactionTicks: 9, // ~150ms elite delay (still human, never frame-1!)
    blockChance: 0.68,
    dodgeChance: 0.40,
    aggression: 0.78,
    comboContinue: 0.86,
    punishChance: 0.78,
    thinkInterval: 7,
  },
};

interface PerceivedSnapshot {
  tick: number;
  playerX: number;
  playerAttacking: boolean;
  playerInRecovery: boolean;
}

/**
 * Fair, non-cheating martial-arts opponent AI.
 * - Reads delayed perception snapshots (zero frame-1 input reading!)
 * - Respects weapon reach envelope & corner escape spacing
 * - Penalizes repeating identical moves consecutively
 * - Uses realistic block/dodge probabilities & whiff-punishes
 */
export class FightAI {
  private difficulty: DifficultyId = 'fierce';
  private tickCount = 0;
  private thinkTimer = 0;
  private activePlan: 'approach' | 'retreat' | 'hold' | 'block' | 'pressure' = 'approach';
  private planTimer = 0;
  private lastMoves: MoveId[] = [];
  private history: PerceivedSnapshot[] = [];
  private blockHoldTimer = 0;

  public reset(diff: DifficultyId) {
    this.difficulty = diff;
    this.tickCount = 0;
    this.thinkTimer = 8;
    this.activePlan = 'approach';
    this.planTimer = 18;
    this.lastMoves = [];
    this.history = [];
    this.blockHoldTimer = 0;
  }

  private emptyInput(): InputState {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      block: false,
      dash: false,
      light: false,
      kick: false,
      heavy: false,
      super: false,
    };
  }

  private recordMove(m: MoveId) {
    this.lastMoves.push(m);
    if (this.lastMoves.length > 3) this.lastMoves.shift();
  }

  public computeInput(self: Fighter, player: Fighter): InputState {
    this.tickCount++;
    const p = DIFF_PARAMS[this.difficulty];
    const inp = this.emptyInput();

    // Push current truth into delayed perception buffer
    const pMove = player.currentMove ? WEAPONS[player.weapon].moves[player.currentMove] : null;
    const playerInRecovery =
      (player.state === 'attack' || player.state === 'super') &&
      pMove !== null &&
      player.stateTick > pMove.startup + pMove.active;
    const playerAttacking =
      (player.state === 'attack' || player.state === 'super') && !playerInRecovery;

    this.history.push({
      tick: this.tickCount,
      playerX: player.x,
      playerAttacking,
      playerInRecovery,
    });
    if (this.history.length > 40) this.history.shift();

    // Retrieve ONLY the delayed human-like perception snapshot
    const targetTick = this.tickCount - p.reactionTicks;
    let perceived = this.history[0];
    for (let i = this.history.length - 1; i >= 0; i--) {
      if (this.history[i].tick <= targetTick) {
        perceived = this.history[i];
        break;
      }
    }

    const dx = player.x - self.x;
    const dist = Math.abs(dx);
    const dirToPlayer = dx >= 0 ? 1 : -1;
    const moveRight = () => { inp.right = true; };
    const moveLeft = () => { inp.left = true; };
    const moveForward = () => { if (dirToPlayer > 0) moveRight(); else moveLeft(); };
    const moveBack = () => { if (dirToPlayer > 0) moveLeft(); else moveRight(); };

    const mySpec = WEAPONS[self.weapon];
    const idealRange = mySpec.moves.light1.reach * 0.88;
    const nearLeftCorner = self.x < STAGE_MIN_X + 95;
    const nearRightCorner = self.x > STAGE_MAX_X - 95;
    const trappedInCorner =
      (nearLeftCorner && dirToPlayer > 0) || (nearRightCorner && dirToPlayer < 0);

    // Continue active combo chain smoothly if currently landing/mid-attack
    if ((self.state === 'attack' || self.state === 'super') && self.currentMove) {
      if (self.moveHasHit && self.stateTick >= 4) {
        const roll = Math.random();
        if (roll < p.comboContinue * 0.25) {
          if (self.currentMove === 'light1') {
            inp.light = true;
            this.recordMove('light2');
          } else if (self.currentMove === 'light2') {
            if (self.meter >= 100 && Math.random() < 0.6) {
              inp.super = true;
              this.recordMove('super');
            } else if (Math.random() < 0.55) {
              inp.light = true;
              this.recordMove('light3');
            } else {
              inp.heavy = true;
              this.recordMove('heavy');
            }
          } else if (self.currentMove === 'kick' && Math.random() < 0.65) {
            inp.heavy = true;
            this.recordMove('heavy');
          }
        }
      }
      return inp;
    }

    // Hold active block briefly if committed to guarding
    if (this.blockHoldTimer > 0) {
      this.blockHoldTimer--;
      inp.block = true;
      return inp;
    }

    // React to perceived player attacks inside threat envelope (using delayed snapshot!)
    if (perceived && perceived.playerAttacking && dist < idealRange + 75) {
      const r = Math.random();
      if (r < p.blockChance * 0.28) {
        inp.block = true;
        this.blockHoldTimer = 14 + Math.floor(Math.random() * 14);
        return inp;
      }
      if (r > p.blockChance * 0.28 && r < p.blockChance * 0.28 + p.dodgeChance * 0.22) {
        moveBack();
        inp.dash = true;
        return inp;
      }
    }

    // Whiff punish opportunity on perceived recovery!
    if (
      perceived &&
      perceived.playerInRecovery &&
      dist < mySpec.moves.heavy.reach + 20 &&
      Math.random() < p.punishChance * 0.45
    ) {
      if (self.meter >= 100 && dist < mySpec.moves.super.reach) {
        inp.super = true;
        this.recordMove('super');
      } else if (dist < mySpec.moves.light1.reach + 8) {
        inp.light = true;
        this.recordMove('light1');
      } else {
        inp.heavy = true;
        this.recordMove('heavy');
      }
      return inp;
    }

    // Escape corner via forward jump or dash instead of letting player trap forever
    if (trappedInCorner && dist < 130 && Math.random() < 0.045) {
      moveForward();
      if (Math.random() < 0.6) inp.up = true;
      else inp.dash = true;
      return inp;
    }

    // Periodic high-level footsies decision
    this.thinkTimer--;
    this.planTimer--;
    if (this.thinkTimer <= 0 || this.planTimer <= 0) {
      this.thinkTimer = p.thinkInterval + Math.floor(Math.random() * 6);
      this.planTimer = 16 + Math.floor(Math.random() * 20);

      if (dist > idealRange + 65) {
        this.activePlan = 'approach';
      } else if (dist < 58 && Math.random() < 0.45) {
        this.activePlan = 'retreat';
      } else if (Math.random() < p.aggression) {
        this.activePlan = 'pressure';
      } else {
        this.activePlan = Math.random() < 0.5 ? 'hold' : 'retreat';
      }
    }

    // Execute spacing plan
    if (this.activePlan === 'approach') {
      moveForward();
      if (dist > 260 && Math.random() < 0.035) {
        inp.dash = true;
      } else if (dist > 150 && dist < 245 && Math.random() < 0.015) {
        inp.up = true;
      }
    } else if (this.activePlan === 'retreat') {
      moveBack();
    } else if (this.activePlan === 'block') {
      inp.block = true;
    }

    // Attack choice in range (with anti-repetition penalty!)
    const inRange = dist <= mySpec.moves.heavy.reach + 16;
    if (
      inRange &&
      self.attackCooldown <= 0 &&
      (this.activePlan === 'pressure' || (this.activePlan === 'approach' && dist <= idealRange)) &&
      Math.random() < p.aggression * 0.22
    ) {
      // Airborne jump-in attack
      if (!self.grounded) {
        if (Math.random() < 0.55) inp.light = true;
        else inp.heavy = true;
        return inp;
      }

      const last = this.lastMoves[this.lastMoves.length - 1];
      const candidates: { move: MoveId; weight: number }[] = [
        { move: 'light1', weight: dist <= mySpec.moves.light1.reach + 10 ? 3.0 : 0.6 },
        { move: 'kick', weight: dist <= mySpec.moves.kick.reach + 10 ? 2.1 : 0.5 },
        { move: 'heavy', weight: dist > idealRange * 0.72 ? 1.8 : 0.9 },
      ];
      if (self.meter >= 100 && dist <= mySpec.moves.super.reach - 10) {
        candidates.push({ move: 'super', weight: 2.6 });
      }

      // Strongly penalize repeating the exact previous move!
      for (const c of candidates) {
        if (c.move === last) c.weight *= 0.22;
      }

      const sum = candidates.reduce((acc, c) => acc + c.weight, 0);
      let pick = Math.random() * sum;
      let chosen: MoveId = 'light1';
      for (const c of candidates) {
        pick -= c.weight;
        if (pick <= 0) {
          chosen = c.move;
          break;
        }
      }

      if (chosen === 'light1') inp.light = true;
      else if (chosen === 'kick') inp.kick = true;
      else if (chosen === 'heavy') inp.heavy = true;
      else if (chosen === 'super') inp.super = true;
      this.recordMove(chosen);
    }

    return inp;
  }
}
