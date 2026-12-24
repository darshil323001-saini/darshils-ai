export type WeaponId = 'fists' | 'katana' | 'staff' | 'blades';
export type ArenaId = 'dojo' | 'rooftop';
export type DifficultyId = 'calm' | 'fierce' | 'relentless';
export type FighterSide = 'player' | 'enemy';

export type GamePhase = 'setup' | 'intro' | 'fight' | 'roundEnd' | 'matchEnd';

export type FighterState =
  | 'idle'
  | 'walk'
  | 'crouch'
  | 'block'
  | 'jump'
  | 'fall'
  | 'dash'
  | 'backdash'
  | 'attack'
  | 'super'
  | 'hitstun'
  | 'knockdown'
  | 'getup'
  | 'ko'
  | 'victory';

export type MoveId =
  | 'light1'
  | 'light2'
  | 'light3'
  | 'kick'
  | 'heavy'
  | 'airLight'
  | 'airHeavy'
  | 'super';

export type SoundKind =
  | 'punch'
  | 'kick'
  | 'slash'
  | 'heavySlash'
  | 'staff'
  | 'super';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface MoveData {
  id: MoveId;
  label: string;
  startup: number;   // fixed 60 Hz ticks before active
  active: number;    // fixed 60 Hz ticks hitbox is live
  recovery: number;  // fixed 60 Hz ticks after active
  damage: number;
  chipDamage: number;
  meterGain: number;
  meterCost: number;
  knockbackX: number;
  knockbackY: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  forwardStep: number; // subtle forward momentum on startup/active
  launch?: boolean;
  knockdown?: boolean;
  airOnly?: boolean;
  groundOnly?: boolean;
  reach: number;      // horizontal hitbox reach from fighter center
  hitRadius: number;  // hitbox thickness/radius
  hitHeightOffset: number; // offset from ground (negative = upward)
  cancelInto?: MoveId[];
  sound: SoundKind;
  poseStyle: 'jab' | 'cross' | 'uppercut' | 'kick' | 'slashHigh' | 'slashLow' | 'thrust' | 'slam' | 'spin' | 'flurry';
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  tagline: string;
  bladeLength: number;
  bladeColor: string;
  edgeColor: string;
  trailColor: string;
  stats: {
    range: number; // 1..5
    speed: number; // 1..5
    power: number; // 1..5
  };
  moves: Record<MoveId, MoveData>;
}

export interface MatchConfig {
  playerName: string;
  enemyName: string;
  playerWeapon: WeaponId;
  enemyWeapon: WeaponId;
  playerColor: string;
  enemyColor: string;
  arena: ArenaId;
  difficulty: DifficultyId;
  roundsToWin: 1 | 2;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  block: boolean;
  dash: boolean;
  light: boolean;
  kick: boolean;
  heavy: boolean;
  super: boolean;
}

export interface ScarfNode {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface WeaponSocketState {
  baseX: number;
  baseY: number;
  tipX: number;
  tipY: number;
  prevBaseX: number;
  prevBaseY: number;
  prevTipX: number;
  prevTipY: number;
  angle: number;
  active: boolean;
  trailColor: string;
}

export interface Fighter {
  id: FighterSide;
  name: string;
  accentColor: string;
  weapon: WeaponId;
  facing: 1 | -1;

  x: number;
  y: number; // 0 = ground, negative = airborne height in world units
  vx: number;
  vy: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;

  hp: number;
  maxHp: number;
  displayHp: number; // trailing damage bar
  meter: number;     // 0..100
  maxMeter: number;

  state: FighterState;
  stateTick: number;
  stateDuration: number;

  currentMove: MoveId | null;
  moveHasHit: boolean;
  moveMultiHitCount: number;
  attackCooldown: number;
  invulnTicks: number;
  blockHoldTicks: number;

  comboCount: number;
  comboTimer: number;
  maxCombo: number;
  damageDealt: number;
  countersLanded: number;
  roundsWon: number;

  // Squash & stretch + animation blending
  squashX: number;
  squashY: number;
  hitFlash: number;
  guardFlash: number;
  poseBlend: number;
  animTime: number;

  // Buffered attack input for snappy chains
  bufferedMove: { action: 'light' | 'kick' | 'heavy' | 'super' | 'dash' | 'jump'; timer: number } | null;

  // Live scarf physics (Verlet ribbon)
  scarf: ScarfNode[];

  // Live weapon socket coords exported from skeletal rig for swept collision & slash smears
  weaponSocket: WeaponSocketState;
  offhandSocket: WeaponSocketState; // used by twin blades
}

export interface FighterHUD {
  name: string;
  accentColor: string;
  weapon: WeaponId;
  hp: number;
  maxHp: number;
  displayHp: number;
  meter: number;
  roundsWon: number;
  comboCount: number;
  maxCombo: number;
  damageDealt: number;
  countersLanded: number;
}

export interface ArenaHUDState {
  phase: GamePhase;
  roundNumber: number;
  roundsToWin: 1 | 2;
  timerSeconds: number;
  bannerText: string;
  bannerSub: string;
  paused: boolean;
  muted: boolean;
  player: FighterHUD;
  enemy: FighterHUD;
  winner: FighterSide | 'draw' | null;
}

export const WORLD_WIDTH = 1280;
export const STAGE_MIN_X = 95;
export const STAGE_MAX_X = 1185;
export const FIXED_DT = 1 / 60;
export const GRAVITY = 2150;
export const JUMP_VELOCITY = -790;
export const WALK_SPEED_FWD = 330;
export const WALK_SPEED_BACK = 265;
export const PUSHBOX_HALF_W = 28;
export const HURTBOX_STAND_H = 148;
export const HURTBOX_CROUCH_H = 98;
export const ROUND_SECONDS = 99;
export const FIGHTER_MAX_HP = 1000;

export const COLOR_SWATCHES = [
  { label: 'Gold', hex: '#F5C451' },
  { label: 'Cyan', hex: '#38BDF8' },
  { label: 'Emerald', hex: '#34D399' },
  { label: 'Crimson', hex: '#F43F5E' },
  { label: 'Violet', hex: '#A78BFA' },
  { label: 'Amber', hex: '#FB923C' },
];
