import * as THREE from 'three';
import type { InsectType, ShapeId, SwarmEngineHandle } from '../types';
import { ATLAS_COLS, ATLAS_ROWS, createInsectAtlasTexture } from './InsectTextures';
import { sampleShape, type SampledPoint } from './ShapeSampler';

const TOTAL_COUNT = 3000;
const SCOUT_COUNT = 44; // Dense single-file marching column chasing the Honeycomb lure
const COLONY_START = SCOUT_COUNT;
const COURIER_COUNT = 200; // Workflow source->hub->output streams
const COLONY_END = TOTAL_COUNT - COURIER_COUNT;
const COLONY_COUNT = COLONY_END - COLONY_START;

// Large arc-length trail buffer with dense subdivision -> zero gaps even on fast cursor flicks
const TRAIL_CAPACITY = 600;
const TRAIL_SUBDIV_PX = 2.6;
const COLUMN_START_DIST = 19; // Lead insect hugs the edge of the Honeycomb lure
const COLUMN_SPACING = 10.6; // Nose-to-tail tight realistic single-file line (zero gaps!)

// High-contrast metallic dark-theme palette (vivid & unmistakable on #070C17 obsidian):
// Tone 1: Metallic Slate Blue (#6B82A8)
// Tone 2: Warm Burnished Bronze (#9E7647)
// Tone 3: Deep Steel Indigo (#4F6894)
// Light Accent: Luminous Honey Gold (#F5C451)
const DARK_PALETTE: [number, number, number][] = [
  [107 / 255, 130 / 255, 168 / 255], // #6B82A8 Metallic Slate Blue
  [158 / 255, 118 / 255, 71 / 255],  // #9E7647 Burnished Bronze
  [79 / 255, 104 / 255, 148 / 255],  // #4F6894 Steel Indigo
];
const LIGHT_ACCENT: [number, number, number] = [245 / 255, 196 / 255, 81 / 255]; // #F5C451 Honey Gold

interface TrailPoint {
  x: number;
  y: number;
  dist: number;
}

interface AnchorBox {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute vec4 aMeta; // x: species(0..3), y: frame(0..3), z: opacity, w: glowBoost

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vSpecies;
  varying float vOpacity;
  varying float vGlow;

  void main() {
    float species = floor(aMeta.x + 0.5);
    float frame = floor(aMeta.y + 0.5);

    float cellW = 1.0 / ${ATLAS_COLS.toFixed(1)};
    float cellH = 1.0 / ${ATLAS_ROWS.toFixed(1)};
    float inset = 0.008;
    vec2 localUv = clamp(uv, inset, 1.0 - inset);
    vUv = vec2((frame + localUv.x) * cellW, (species + localUv.y) * cellH);

    vColor = aColor;
    vSpecies = species;
    vOpacity = aMeta.z;
    vGlow = aMeta.w;

    vec4 worldPos = instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uAccent;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vSpecies;
  varying float vOpacity;
  varying float vGlow;

  void main() {
    vec4 tex = texture2D(uAtlas, vUv);
    float alpha = tex.a * vOpacity;
    if (alpha < 0.02) discard;

    float bodyMask = tex.r;
    float accentMask = tex.g;
    float wingMask = tex.b;

    // 1 crisp light accent color (Warm Honey Gold #F5C451) blended with dark chitin bodies
    vec3 honeyGold = vec3(0.96, 0.77, 0.32);
    vec3 col = vColor;

    if (vSpecies < 0.5) {
      // Ant: metallic bronze/slate chitin with crisp honey-gold specular highlight
      col = mix(vColor, honeyGold, wingMask * 0.55 + 0.08);
    } else if (vSpecies < 1.5) {
      // Beetle: armored steel/bronze shell with bright gleaming gold iridescence
      col = mix(vColor, vec3(0.75, 0.58, 0.25), accentMask * 0.42);
      col = mix(col, vec3(1.0, 0.91, 0.62), wingMask * 0.6);
    } else if (vSpecies < 2.5) {
      // Firefly: metallic slate body + luminous golden-amber lantern glow tail
      vec3 bodyCol = vColor * 0.95;
      vec3 glowOuter = vec3(0.95, 0.66, 0.12);
      vec3 glowCore = vec3(1.0, 0.95, 0.72);
      vec3 lantern = mix(glowOuter, glowCore, smoothstep(0.28, 0.92, accentMask));
      col = mix(bodyCol, lantern, smoothstep(0.05, 0.7, accentMask));
      if (bodyMask < 0.25 && accentMask < 0.2) {
        col = mix(vec3(0.55, 0.68, 0.88), honeyGold, 0.45);
      }
    } else {
      // Bee: rich bronze/slate bands alternating with vivid honey-gold stripes + airy wings
      vec3 stripeGold = mix(honeyGold, vec3(1.0, 0.92, 0.64), 0.25);
      col = mix(vColor * 0.72, stripeGold, smoothstep(0.18, 0.76, accentMask));
      if (bodyMask < 0.22 && wingMask > 0.1) {
        col = mix(vec3(0.72, 0.8, 0.94), vec3(1.0, 0.95, 0.8), 0.4);
        alpha *= 0.78;
      }
    }

    // Crisp warm honey-gold rim lift for marching scouts & active workflow couriers
    col = mix(col, mix(col, vec3(1.0, 0.88, 0.5), 0.55), vGlow * 0.48);

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

function fieldNoiseX(x: number, y: number, t: number): number {
  return (
    Math.sin(x * 0.0085 + t * 1.05) * Math.cos(y * 0.0075 - t * 0.78) +
    0.5 * Math.sin((x + y) * 0.015 - t * 1.65)
  );
}
function fieldNoiseY(x: number, y: number, t: number): number {
  return (
    Math.cos(x * 0.0078 - t * 0.92) * Math.sin(y * 0.009 + t * 1.2) +
    0.5 * Math.cos((x - y) * 0.014 + t * 1.45)
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const n = parseInt(c, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

export class SwarmEngine implements SwarmEngineHandle {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private mesh: THREE.InstancedMesh;
  private material: THREE.ShaderMaterial;
  private texture: THREE.CanvasTexture;

  private colorAttr: THREE.InstancedBufferAttribute;
  private metaAttr: THREE.InstancedBufferAttribute;

  private width = 1;
  private height = 1;
  private dpr = 1;
  private rafId: number | null = null;
  private disposed = false;
  private lastFrameMs = 0;
  private elapsed = 0;

  private posX = new Float32Array(TOTAL_COUNT);
  private posY = new Float32Array(TOTAL_COUNT);
  private velX = new Float32Array(TOTAL_COUNT);
  private velY = new Float32Array(TOTAL_COUNT);
  private angle = new Float32Array(TOTAL_COUNT);
  private scale = new Float32Array(TOTAL_COUNT);
  private baseScale = new Float32Array(TOTAL_COUNT);
  private phase = new Float32Array(TOTAL_COUNT);
  private seed = new Float32Array(TOTAL_COUNT);
  private curR = new Float32Array(TOTAL_COUNT);
  private curG = new Float32Array(TOTAL_COUNT);
  private curB = new Float32Array(TOTAL_COUNT);
  private opacity = new Float32Array(TOTAL_COUNT);
  private glowBoost = new Float32Array(TOTAL_COUNT);
  private scatterDirX = new Float32Array(TOTAL_COUNT);
  private scatterDirY = new Float32Array(TOTAL_COUNT);
  private mixedSpecies = new Uint8Array(TOTAL_COUNT);
  private darkToneIdx = new Uint8Array(TOTAL_COUNT);

  private shapes = new Map<ShapeId, SampledPoint[]>();
  private anchors = new Map<ShapeId, AnchorBox>();

  private insectType: InsectType = 'ants';
  private accentR = LIGHT_ACCENT[0];
  private accentG = LIGHT_ACCENT[1];
  private accentB = LIGHT_ACCENT[2];
  private targetAccentR = LIGHT_ACCENT[0];
  private targetAccentG = LIGHT_ACCENT[1];
  private targetAccentB = LIGHT_ACCENT[2];

  private activeShape: ShapeId = 'preloader';
  private fromShape: ShapeId = 'preloader';
  private toShape: ShapeId = 'preloader';
  private morphProgress = 1;
  private scrollVelocity = 0;
  private preloaderMode = true;
  private preloaderBurst = 0;
  private preloaderFormElapsed = 0;
  private approvePulse = 0;

  // High-precision zero-bounce arc-length trail (1:1 synced to Honeycomb cursor)
  private pointerActive = false;
  private cursorX = 0;
  private cursorY = 0;
  private lastPointerMoveMs = 0;
  private idleBlend = 0;
  private scoutOpacity = 0;
  private trail: TrailPoint[] = [];
  private totalTrailDist = 0;

  // Workflow courier streams
  private workflowRunning = false;
  private workflowLooping = false;
  private workflowTimer = 0;
  private workflowLineCount = 4;
  private courierSrcIdx = new Uint8Array(COURIER_COUNT);
  private courierLineIdx = new Uint8Array(COURIER_COUNT);
  private courierDelay = new Float32Array(COURIER_COUNT);
  private courierSpeed = new Float32Array(COURIER_COUNT);
  private courierArcSide = new Float32Array(COURIER_COUNT);
  private sourceBoxes: AnchorBox[] = [
    { cx: 100, cy: 200, w: 60, h: 60 },
    { cx: 100, cy: 300, w: 60, h: 60 },
    { cx: 100, cy: 400, w: 60, h: 60 },
  ];
  private outputBox: AnchorBox = { cx: 800, cy: 300, w: 340, h: 280 };
  private outputLineCenters: { x: number; y: number }[] = [];

  private resizeObserver: ResizeObserver | null = null;
  private resizeTimer: number | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, this.width, 0, this.height, -100, 100);
    this.camera.position.z = 50;

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: false,
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.texture = createInsectAtlasTexture();

    const geometry = new THREE.PlaneGeometry(1, 1);
    const colorArray = new Float32Array(TOTAL_COUNT * 3);
    const metaArray = new Float32Array(TOTAL_COUNT * 4);
    this.colorAttr = new THREE.InstancedBufferAttribute(colorArray, 3);
    this.metaAttr = new THREE.InstancedBufferAttribute(metaArray, 4);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);
    this.metaAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aColor', this.colorAttr);
    geometry.setAttribute('aMeta', this.metaAttr);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: this.texture },
        uAccent: { value: new THREE.Color('#F5C451') },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.InstancedMesh(geometry, this.material, TOTAL_COUNT);
    this.mesh.frustumCulled = false;
    (this.mesh.instanceMatrix as THREE.InstancedBufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.mesh);

    this.initParticles();
    this.measureAnchors();
    this.buildAllShapes();
    this.scatterParticlesInitially();
    this.bindEvents();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (this.disposed) return;
        const box = this.anchors.get('preloader');
        if (box) {
          this.shapes.set(
            'preloader',
            sampleShape('preloader', COLONY_COUNT + COURIER_COUNT, box.w, box.h),
          );
        }
      });
    }

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private initParticles() {
    for (let i = 0; i < TOTAL_COUNT; i++) {
      const r1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
      const randA = r1 - Math.floor(r1);
      const r2 = Math.sin(i * 78.233 + 1.337) * 24634.6345;
      const randB = r2 - Math.floor(r2);
      const r3 = Math.sin(i * 39.425 + 7.77) * 51234.123;
      const randC = r3 - Math.floor(r3);

      this.seed[i] = randA;
      this.phase[i] = randB * Math.PI * 2;
      const ang = randC * Math.PI * 2;
      this.scatterDirX[i] = Math.cos(ang) * (0.45 + randA * 0.95);
      this.scatterDirY[i] = Math.sin(ang) * (0.45 + randB * 0.95);

      // Deterministic cycle across our 3 dark tones
      this.darkToneIdx[i] = i % 3;

      if (i < SCOUT_COUNT) {
        this.mixedSpecies[i] = i % 4;
      } else {
        const mod = i % 20;
        if (mod < 7) this.mixedSpecies[i] = 0;
        else if (mod < 12) this.mixedSpecies[i] = 1;
        else if (mod < 16) this.mixedSpecies[i] = 2;
        else this.mixedSpecies[i] = 3;
      }

      const dCol = DARK_PALETTE[this.darkToneIdx[i]];
      this.curR[i] = dCol[0];
      this.curG[i] = dCol[1];
      this.curB[i] = dCol[2];
      this.angle[i] = ang;
      this.opacity[i] = 1;
      this.glowBoost[i] = 0;

      if (i < SCOUT_COUNT) {
        // Slightly varied natural body size for realistic marching column
        this.baseScale[i] = i === 0 ? 21 : 18.5 + (i % 3) * 0.8;
        this.opacity[i] = 0;
        this.glowBoost[i] = i % 5 === 0 ? 0.85 : 0.25; // occasional light-gold glinting scout
      } else if (i >= COLONY_END) {
        const ci = i - COLONY_END;
        this.baseScale[i] = 14 + (ci % 4) * 1.2;
        this.courierSrcIdx[ci] = ci % 3;
        this.courierLineIdx[ci] = ci % 4;
        this.courierDelay[ci] = (ci / COURIER_COUNT) * 2.0;
        this.courierSpeed[ci] = 0.65 + randA * 0.3;
        this.courierArcSide[ci] = (randB - 0.5) * 2.0;
      } else {
        this.baseScale[i] = 11.5 + randC * 4.5;
      }
      this.scale[i] = this.baseScale[i];
    }
  }

  private scatterParticlesInitially() {
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    for (let i = 0; i < TOTAL_COUNT; i++) {
      if (i < SCOUT_COUNT) {
        this.posX[i] = cx;
        this.posY[i] = cy;
        continue;
      }
      const rand = ((Math.sin(i * 91.7) * 43758.5453) % 1 + 1) % 1;
      const rand2 = ((Math.sin(i * 47.3) * 19283.4712) % 1 + 1) % 1;
      this.posX[i] = rand * this.width;
      this.posY[i] = rand2 * this.height;
      this.velX[i] = 0;
      this.velY[i] = 0;
    }
  }

  private measureAnchors() {
    const setDefault = (id: ShapeId, w: number, h: number) => {
      if (!this.anchors.has(id)) {
        this.anchors.set(id, { cx: this.width * 0.5, cy: this.height * 0.5, w, h });
      }
    };

    // Shift giant AUREVIA heading cleanly into the upper band so it NEVER overlaps tagline or drought crack!
    this.anchors.set('preloader', {
      cx: this.width * 0.5,
      cy: this.height * 0.25,
      w: Math.min(this.width * 0.88, 1080),
      h: Math.min(this.height * 0.26, 230),
    });

    const ids: ShapeId[] = ['hero', 'features', 'workflow', 'showcase', 'closing'];
    for (const id of ids) {
      const el = document.querySelector<HTMLElement>(`[data-swarm-anchor="${id}"]`);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) {
          this.anchors.set(id, {
            cx: rect.left + rect.width * 0.5,
            cy: rect.top + rect.height * 0.5,
            w: rect.width,
            h: rect.height,
          });
        }
      }
    }

    setDefault('hero', Math.min(this.width * 0.8, 360), Math.min(this.width * 0.8, 360));
    setDefault('features', Math.min(this.width * 0.85, 520), 340);
    setDefault('workflow', 210, 210);
    setDefault('showcase', Math.min(this.width * 0.88, 1080), 500);
    setDefault('closing', Math.min(this.width * 0.88, 540), 380);

    for (let s = 0; s < 3; s++) {
      const el = document.querySelector<HTMLElement>(`[data-source-anchor="${s}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        this.sourceBoxes[s] = { cx: r.left + r.width * 0.5, cy: r.top + r.height * 0.5, w: r.width, h: r.height };
      }
    }
    const outEl = document.querySelector<HTMLElement>('[data-output-anchor]');
    if (outEl) {
      const r = outEl.getBoundingClientRect();
      this.outputBox = { cx: r.left + r.width * 0.5, cy: r.top + r.height * 0.5, w: r.width, h: r.height };
    }
    const lineEls = document.querySelectorAll<HTMLElement>('[data-output-line]');
    if (lineEls.length > 0) {
      const next: { x: number; y: number }[] = [];
      lineEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        next.push({ x: r.left + Math.min(r.width * 0.35, 110), y: r.top + r.height * 0.5 });
      });
      this.outputLineCenters = next;
    }
  }

  private buildAllShapes() {
    const sampleCount = COLONY_COUNT + COURIER_COUNT;
    const shapeIds: ShapeId[] = ['preloader', 'hero', 'features', 'workflow', 'showcase', 'closing'];
    for (const id of shapeIds) {
      const box = this.anchors.get(id)!;
      this.shapes.set(id, sampleShape(id, sampleCount, box.w, box.h));
    }
  }

  private bindEvents() {
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', this.handlePointerLeave);
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResizeDebounced());
      this.resizeObserver.observe(document.documentElement);
    }
  }

  /**
   * Records exact interpolated pointer trail points directly on pointermove
   * so fast curves never skip segments or leave gaps in the insect line!
   */
  private pushTrailSegment(x: number, y: number) {
    if (this.trail.length === 0) {
      this.trail.push({ x, y, dist: 0 });
      this.totalTrailDist = 0;
      return;
    }
    const last = this.trail[this.trail.length - 1];
    const dx = x - last.x;
    const dy = y - last.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1.2) return;

    const steps = Math.max(1, Math.ceil(dist / TRAIL_SUBDIV_PX));
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      const nx = last.x + dx * f;
      const ny = last.y + dy * f;
      this.totalTrailDist += dist / steps;
      this.trail.push({ x: nx, y: ny, dist: this.totalTrailDist });
    }
    if (this.trail.length > TRAIL_CAPACITY) {
      this.trail.splice(0, this.trail.length - TRAIL_CAPACITY);
    }
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const now = performance.now();

    if (!this.pointerActive) {
      this.pointerActive = true;
      this.cursorX = e.clientX;
      this.cursorY = e.clientY;
      this.lastPointerMoveMs = now;
      this.trail = [];
      this.totalTrailDist = 0;

      // Seed a clean initial curved line behind the Honeycomb lure so there is zero snap on frame 1!
      const totalLen = COLUMN_START_DIST + SCOUT_COUNT * COLUMN_SPACING + 40;
      const steps = Math.ceil(totalLen / TRAIL_SUBDIV_PX);
      for (let s = steps; s >= 0; s--) {
        const d = s * TRAIL_SUBDIV_PX;
        const sx = e.clientX - d;
        const sy = e.clientY + Math.sin(d * 0.025) * 14;
        this.pushTrailSegment(sx, sy);
      }

      for (let k = 0; k < SCOUT_COUNT; k++) {
        const sample = this.sampleTrailAtArcDist(COLUMN_START_DIST + k * COLUMN_SPACING);
        this.posX[k] = sample.x;
        this.posY[k] = sample.y;
        this.angle[k] = Math.atan2(sample.ty, sample.tx);
      }
      return;
    }

    const moved = Math.hypot(e.clientX - this.cursorX, e.clientY - this.cursorY);
    this.cursorX = e.clientX;
    this.cursorY = e.clientY;

    if (moved > 0.8) {
      this.pushTrailSegment(e.clientX, e.clientY);
      this.lastPointerMoveMs = now;
    }
  };

  private handlePointerLeave = () => {
    this.lastPointerMoveMs = performance.now() - 280;
  };

  private handleResize = () => {
    this.handleResizeDebounced();
  };

  private handleResizeDebounced() {
    if (this.resizeTimer !== null) window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => {
      if (this.disposed) return;
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.camera.right = this.width;
      this.camera.bottom = this.height;
      this.camera.updateProjectionMatrix();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(this.width, this.height);
      this.measureAnchors();
      this.buildAllShapes();
    }, 120);
  }

  public setInsectType(type: InsectType) {
    this.insectType = type;
  }

  public setAccentColor(hex: string) {
    const [r, g, b] = hexToRgb(hex);
    this.targetAccentR = r;
    this.targetAccentG = g;
    this.targetAccentB = b;
    this.material.uniforms.uAccent.value.set(hex);
  }

  public triggerPreloaderEnter() {
    if (!this.preloaderMode) return;
    this.preloaderMode = false;
    this.preloaderBurst = 1.0;

    const cx = this.width * 0.5;
    const cy = this.height * 0.48;
    for (let i = COLONY_START; i < TOTAL_COUNT; i++) {
      const dx = this.posX[i] - cx;
      const dy = this.posY[i] - cy;
      const len = Math.max(18, Math.hypot(dx, dy));
      const nx = dx / len;
      const ny = dy / len;
      const speed = 420 + this.seed[i] * 560;
      const tx = -ny * 0.25;
      const ty = nx * 0.25;
      this.velX[i] = (nx + tx) * speed;
      this.velY[i] = (ny + ty) * speed;
    }

    this.activeShape = 'hero';
    this.fromShape = 'hero';
    this.toShape = 'hero';
    this.morphProgress = 1;
    this.measureAnchors();
  }

  public triggerWorkflowRun(_activeSources: [boolean, boolean, boolean], lineCount: number) {
    this.workflowLineCount = Math.max(1, lineCount);
    this.workflowRunning = true;
    this.workflowTimer = 0;
    this.measureAnchors();

    for (let ci = 0; ci < COURIER_COUNT; ci++) {
      this.courierSrcIdx[ci] = ci % 3;
      this.courierLineIdx[ci] = ci % this.workflowLineCount;
      this.courierDelay[ci] = (ci / COURIER_COUNT) * 1.9;
    }
  }

  public setWorkflowLooping(looping: boolean) {
    this.workflowLooping = looping;
    if (looping) {
      this.workflowRunning = true;
      this.workflowTimer = Math.max(this.workflowTimer, 2.0);
      this.measureAnchors();
    } else if (this.workflowTimer > 4.4) {
      this.workflowRunning = false;
    }
  }

  public triggerWorkflowApprove() {
    this.approvePulse = 1.0;
  }

  public setSectionState(from: ShapeId, to: ShapeId, progress: number, velocity: number) {
    if (this.preloaderMode) return;
    this.fromShape = from;
    this.toShape = to;
    this.morphProgress = Math.max(0, Math.min(1, progress));
    this.scrollVelocity = velocity;
    this.activeShape = this.morphProgress < 0.44 ? from : to;
  }

  public setActiveSection(shape: ShapeId) {
    if (this.preloaderMode) return;
    this.activeShape = shape;
    this.fromShape = shape;
    this.toShape = shape;
    this.morphProgress = 1;
  }

  public updateAnchors() {
    this.measureAnchors();
  }

  private resolveSpecies(index: number): number {
    switch (this.insectType) {
      case 'ants':
        return 0;
      case 'beetles':
        return 1;
      case 'fireflies':
        return 2;
      case 'bees':
        return 3;
      case 'mixed':
        return this.mixedSpecies[index];
    }
  }

  private sampleTrailAtArcDist(targetDist: number): { x: number; y: number; tx: number; ty: number } {
    if (this.trail.length < 2) {
      return { x: this.cursorX, y: this.cursorY, tx: 1, ty: 0 };
    }
    const desired = Math.max(this.trail[0].dist, this.totalTrailDist - targetDist);
    // Binary search for exact O(log N) arc-length lookup
    let lo = 0;
    let hi = this.trail.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.trail[mid].dist <= desired) lo = mid;
      else hi = mid;
    }
    const p0 = this.trail[lo];
    const p1 = this.trail[hi];
    const span = Math.max(0.0001, p1.dist - p0.dist);
    const f = Math.max(0, Math.min(1, (desired - p0.dist) / span));

    // Average tangent over a slightly wider window (±2 samples) for silky smooth insect heading!
    const tLo = Math.max(0, lo - 2);
    const tHi = Math.min(this.trail.length - 1, hi + 2);
    const dx = this.trail[tHi].x - this.trail[tLo].x;
    const dy = this.trail[tHi].y - this.trail[tLo].y;
    const len = Math.max(0.0001, Math.hypot(dx, dy));

    return {
      x: p0.x + (p1.x - p0.x) * f,
      y: p0.y + (p1.y - p0.y) * f,
      tx: dx / len,
      ty: dy / len,
    };
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastFrameMs) * 0.001;
    this.lastFrameMs = now;
    const dt = Math.min(rawDt, 0.04);
    this.elapsed += dt;

    this.measureAnchors();

    const accentLerp = 1 - Math.exp(-6 * dt);
    this.accentR += (this.targetAccentR - this.accentR) * accentLerp;
    this.accentG += (this.targetAccentG - this.accentG) * accentLerp;
    this.accentB += (this.targetAccentB - this.accentB) * accentLerp;

    if (this.preloaderBurst > 0) this.preloaderBurst = Math.max(0, this.preloaderBurst - dt * 1.45);
    if (this.approvePulse > 0) this.approvePulse = Math.max(0, this.approvePulse - dt * 1.1);
    this.scrollVelocity *= Math.exp(-4.5 * dt);
    if (this.preloaderMode) this.preloaderFormElapsed += dt;

    if (this.workflowRunning) {
      this.workflowTimer += dt;
      if (this.workflowTimer > 4.4 && !this.workflowLooping) this.workflowRunning = false;
    }

    this.updateScouts(now, dt);
    this.updateColony(dt);
    this.updateCouriers(dt);
    this.flushBuffers();

    this.renderer.render(this.scene, this.camera);
  };

  /**
   * ZERO-BOUNCE, ZERO-GAP realistic single-file marching column behind the Honeycomb lure.
   * Uses exact arc-length lookup + exponential overdamped convergence (1 - exp(-k*dt)):
   * mathematically impossible to bounce, overshoot, or break ranks!
   */
  private updateScouts(now: number, dt: number) {
    if (!this.pointerActive) return;

    this.scoutOpacity = Math.min(1, this.scoutOpacity + dt * 6.0);

    const idleMs = now - this.lastPointerMoveMs;
    const isIdle = idleMs > 220;
    const targetIdle = isIdle ? 1 : 0;
    const idleRate = isIdle ? 4.5 : 14.0;
    this.idleBlend += (targetIdle - this.idleBlend) * (1 - Math.exp(-idleRate * dt));

    const time = this.elapsed;
    const mobileScale = this.width < 640 ? 0.8 : 1.0;

    // Frame-rate-independent ZERO-bounce exponential tracking!
    const followFactor = 1 - Math.exp(-(isIdle ? 9.5 : 30.0) * dt);
    const angleFactor = 1 - Math.exp(-22.0 * dt);

    for (let k = 0; k < SCOUT_COUNT; k++) {
      // 1. Moving: tight continuous nose-to-tail single-file marching line
      const sample = this.sampleTrailAtArcDist(COLUMN_START_DIST + k * COLUMN_SPACING * mobileScale);
      const trailX = sample.x;
      const trailY = sample.y;
      const moveHeading = Math.atan2(sample.ty, sample.tx);

      // 2. Idle: snug concentric honeycomb feeding ring (insects face INWARD toward honey!)
      const isInner = k < 18;
      const ringIdx = isInner ? k : k - 18;
      const ringTotal = isInner ? 18 : SCOUT_COUNT - 18;
      const orbitSpeed = isInner ? 0.14 : -0.1;
      const ringAngle = (ringIdx / ringTotal) * Math.PI * 2 + time * orbitSpeed;
      const ringRadius = (isInner ? 21.5 : 33.5) * mobileScale + Math.sin(time * 3.0 + k * 0.9) * 0.9;
      const ringX = this.cursorX + Math.cos(ringAngle) * ringRadius;
      const ringY = this.cursorY + Math.sin(ringAngle) * ringRadius;
      // Head points straight toward the Honeycomb lure center!
      const feedHeading = Math.atan2(this.cursorY - ringY, this.cursorX - ringX) + Math.sin(time * 5.0 + k) * 0.08;

      const tx = trailX + (ringX - trailX) * this.idleBlend;
      const ty = trailY + (ringY - trailY) * this.idleBlend;

      const prevX = this.posX[k];
      const prevY = this.posY[k];

      // Pure overdamped first-order update — ZERO spring velocity, ZERO bounce!
      this.posX[k] += (tx - this.posX[k]) * followFactor;
      this.posY[k] += (ty - this.posY[k]) * followFactor;

      const stepSpeed = Math.hypot(this.posX[k] - prevX, this.posY[k] - prevY) / Math.max(0.001, dt);
      const gaitBob = Math.sin(this.phase[k] * 0.8) * 0.04;
      const desiredAngle = lerpAngle(moveHeading + gaitBob, feedHeading, this.idleBlend);
      this.angle[k] = lerpAngle(this.angle[k], desiredAngle, angleFactor);

      // Legs animate smoothly matched to marching speed
      this.phase[k] += dt * (isIdle ? 6.5 : 10 + Math.min(20, stepSpeed * 0.025));

      // Combine our 3 dark tones (obsidian / slate indigo / dark espresso) across the line
      const dc = DARK_PALETTE[this.darkToneIdx[k]];
      this.curR[k] = dc[0];
      this.curG[k] = dc[1];
      this.curB[k] = dc[2];

      this.scale[k] = this.baseScale[k] * mobileScale;
      this.opacity[k] = this.scoutOpacity;
      // Subtle light honey-gold gleam on every 5th scout + lead scout
      this.glowBoost[k] = k === 0 ? 0.72 : k % 5 === 0 ? 0.48 : 0.12;
    }
  }

  /**
   * Main colony morphing using silky overdamped steering (zero jittery bounce).
   */
  private updateColony(dt: number) {
    const time = this.elapsed;
    const isTransitioning =
      !this.preloaderMode &&
      this.fromShape !== this.toShape &&
      this.morphProgress > 0.001 &&
      this.morphProgress < 0.999;

    const bell = isTransitioning ? Math.sin(this.morphProgress * Math.PI) : 0;
    const velBoost = Math.min(1.4, Math.abs(this.scrollVelocity) * 0.0006);
    const scatterMag = bell * (170 + velBoost * 210);

    const activeId = this.preloaderMode ? 'preloader' : this.activeShape;
    const shapePts = this.shapes.get(activeId)!;
    const box = this.anchors.get(activeId)!;

    const responsiveSize = this.width < 640 ? 0.72 : this.width < 1024 ? 0.88 : 1.0;
    const isPreloaderText = activeId === 'preloader';
    const isShowcase = activeId === 'showcase';
    const cxView = this.width * 0.5;
    const cyView = this.height * 0.5;

    const baseRate = this.preloaderMode
      ? Math.min(7.8, 3.2 + this.preloaderFormElapsed * 3.5)
      : this.preloaderBurst > 0.12
        ? 4.0
        : isTransitioning
          ? 7.2
          : 9.8;
    const posEase = 1 - Math.exp(-baseRate * dt);
    const burstDecay = Math.exp(-5.0 * dt);
    const colorEase = 1 - Math.exp(-5.5 * dt);

    const maxRepelR = 64;
    const maxRepelR2 = maxRepelR * maxRepelR;
    const hasCursor = this.pointerActive && !isShowcase;

    for (let i = COLONY_START; i < COLONY_END; i++) {
      const pIdx = i - COLONY_START;
      const pt = shapePts[pIdx];

      let tx = box.cx + pt.x;
      let ty = box.cy + pt.y;

      if (scatterMag > 2) {
        const nx = fieldNoiseX(this.posX[i], this.posY[i], time * 1.5);
        const ny = fieldNoiseY(this.posX[i], this.posY[i], time * 1.5);
        tx += this.scatterDirX[i] * scatterMag + nx * scatterMag * 0.55;
        ty += this.scatterDirY[i] * scatterMag + ny * scatterMag * 0.55;
        if (bell > 0.25) {
          tx += (tx - cxView) * bell * 0.2;
          ty += (ty - cyView) * bell * 0.16;
        }
      }

      // Subtle living micro-crawling jitter (organic, never bouncy)
      const sd = this.seed[i];
      const jitterAmp = isPreloaderText ? 1.5 : isShowcase ? 5.0 : 2.1;
      tx += Math.sin(time * (1.7 + sd * 1.4) + sd * 41.0) * jitterAmp;
      ty += Math.cos(time * (1.4 + sd * 1.5) + sd * 29.0) * jitterAmp;

      if (isShowcase) {
        const breathing = 1 + Math.sin(time * 1.3 + sd * 12) * 0.014;
        tx = box.cx + (tx - box.cx) * breathing;
        ty = box.cy + (ty - box.cy) * breathing;
      }

      // Gentle parting ripple around Honeycomb cursor
      if (hasCursor) {
        const cdx = this.posX[i] - this.cursorX;
        const cdy = this.posY[i] - this.cursorY;
        const d2 = cdx * cdx + cdy * cdy;
        if (d2 < maxRepelR2 && d2 > 4) {
          const d = Math.sqrt(d2);
          const f = (1 - d / maxRepelR) * 32;
          tx += (cdx / d) * f;
          ty += (cdy / d) * f;
        }
      }

      // Integrate radial preloader burst smoothly, decaying into pure zero-bounce convergence
      if (this.preloaderBurst > 0.02) {
        this.posX[i] += this.velX[i] * dt;
        this.posY[i] += this.velY[i] * dt;
        this.velX[i] *= burstDecay;
        this.velY[i] *= burstDecay;
      }

      const prevX = this.posX[i];
      const prevY = this.posY[i];
      this.posX[i] += (tx - this.posX[i]) * posEase;
      this.posY[i] += (ty - this.posY[i]) * posEase;

      const vx = (this.posX[i] - prevX) / Math.max(0.001, dt);
      const vy = (this.posY[i] - prevY) / Math.max(0.001, dt);
      const speed = Math.hypot(vx, vy);

      if (speed > 20) {
        this.angle[i] = lerpAngle(this.angle[i], Math.atan2(vy, vx), 1 - Math.exp(-12 * dt));
      } else {
        const baseAng = sd * Math.PI * 2;
        const wiggle = Math.sin(time * (2.4 + sd * 2.0) + sd * 62.8) * 0.22;
        this.angle[i] = lerpAngle(this.angle[i], baseAng + wiggle, 1 - Math.exp(-4 * dt));
      }

      this.phase[i] += dt * (4.0 + Math.min(18, speed * 0.04));

      // Blend target shape across our 3 dark tones (#0B1221, #1A243B, #2D1F18) + 1 light honey-gold accent
      const dc = DARK_PALETTE[this.darkToneIdx[i]];
      let tr: number;
      let tg: number;
      let tb: number;
      if (pt.accentWeight > 0.45) {
        // Accent parts: luminous honey gold / active section accent gleaming on dark canvas
        tr = this.accentR * 0.92 + LIGHT_ACCENT[0] * 0.08;
        tg = this.accentG * 0.92 + LIGHT_ACCENT[1] * 0.08;
        tb = this.accentB * 0.92 + LIGHT_ACCENT[2] * 0.08;
      } else {
        // Body structure: luminous metallic slate / bronze / steel indigo (high contrast on #070C17!)
        tr = dc[0];
        tg = dc[1];
        tb = dc[2];
      }

      this.curR[i] += (tr - this.curR[i]) * colorEase;
      this.curG[i] += (tg - this.curG[i]) * colorEase;
      this.curB[i] += (tb - this.curB[i]) * colorEase;

      const sizeMult = isPreloaderText ? 0.92 : isShowcase ? 0.95 : 1.0;
      this.scale[i] = this.baseScale[i] * pt.scale * responsiveSize * sizeMult;
      this.opacity[i] = isShowcase ? 0.8 + 0.14 * Math.sin(time * 2 + sd * 10) : 0.97;
      this.glowBoost[i] = pt.accentWeight > 0.45 ? 0.38 : 0.06;
    }
  }

  private updateCouriers(dt: number) {
    const time = this.elapsed;
    const activeId = this.preloaderMode ? 'preloader' : this.activeShape;
    const shapePts = this.shapes.get(activeId)!;
    const box = this.anchors.get(activeId)!;
    const responsiveSize = this.width < 640 ? 0.74 : 1.0;

    const useStreams = this.workflowRunning && (activeId === 'workflow' || this.toShape === 'workflow');
    const easePos = 1 - Math.exp(-12 * dt);

    if (!useStreams) {
      for (let ci = 0; ci < COURIER_COUNT; ci++) {
        const i = COLONY_END + ci;
        const pt = shapePts[COLONY_COUNT + ci];
        const tx = box.cx + pt.x + Math.sin(time * 2.0 + ci) * 2.2;
        const ty = box.cy + pt.y + Math.cos(time * 1.8 + ci) * 2.2;

        const prevX = this.posX[i];
        const prevY = this.posY[i];
        this.posX[i] += (tx - this.posX[i]) * easePos;
        this.posY[i] += (ty - this.posY[i]) * easePos;

        const vx = this.posX[i] - prevX;
        const vy = this.posY[i] - prevY;
        if (Math.hypot(vx, vy) > 0.3) {
          this.angle[i] = lerpAngle(this.angle[i], Math.atan2(vy, vx), 1 - Math.exp(-14 * dt));
        }
        this.phase[i] += dt * 7;

        const dc = DARK_PALETTE[this.darkToneIdx[i]];
        const tr = pt.accentWeight > 0.45 ? this.accentR : dc[0];
        const tg = pt.accentWeight > 0.45 ? this.accentG : dc[1];
        const tb = pt.accentWeight > 0.45 ? this.accentB : dc[2];
        this.curR[i] += (tr - this.curR[i]) * easePos;
        this.curG[i] += (tg - this.curG[i]) * easePos;
        this.curB[i] += (tb - this.curB[i]) * easePos;
        this.scale[i] = this.baseScale[i] * pt.scale * responsiveSize;
        this.opacity[i] = activeId === 'showcase' ? 0.65 : 0.96;
        this.glowBoost[i] = this.approvePulse * 0.6;
      }
      return;
    }

    const wfBox = this.anchors.get('workflow')!;
    const cx = wfBox.cx;
    const cy = wfBox.cy;

    for (let ci = 0; ci < COURIER_COUNT; ci++) {
      const i = COLONY_END + ci;
      const rawLocal = this.workflowTimer - this.courierDelay[ci];
      const localTime = this.workflowLooping && rawLocal > 0 ? rawLocal % 2.4 : rawLocal;

      if (localTime < 0) {
        const sb = this.sourceBoxes[this.courierSrcIdx[ci]];
        const orbA = time * 2.4 + ci * 0.7;
        const tx = sb.cx + Math.cos(orbA) * 16;
        const ty = sb.cy + Math.sin(orbA) * 16;
        this.posX[i] += (tx - this.posX[i]) * easePos;
        this.posY[i] += (ty - this.posY[i]) * easePos;
        this.angle[i] = orbA + Math.PI * 0.5;
        this.opacity[i] = 0.88;
        this.curR[i] = LIGHT_ACCENT[0];
        this.curG[i] = LIGHT_ACCENT[1];
        this.curB[i] = LIGHT_ACCENT[2];
        this.glowBoost[i] = 0.72;
        this.scale[i] = 16.5 * responsiveSize;
        this.phase[i] += dt * 15;
        continue;
      }

      const norm = Math.min(1, (localTime * this.courierSpeed[ci]) / 1.4);
      let tx = cx;
      let ty = cy;

      if (norm < 0.44) {
        const u = norm / 0.44;
        const sb = this.sourceBoxes[this.courierSrcIdx[ci]];
        const ctrlX = (sb.cx + cx) * 0.5;
        const ctrlY = (sb.cy + cy) * 0.5 + this.courierArcSide[ci] * 60;
        const inv = 1 - u;
        tx = inv * inv * sb.cx + 2 * inv * u * ctrlX + u * u * cx;
        ty = inv * inv * sb.cy + 2 * inv * u * ctrlY + u * u * cy;
      } else if (norm < 0.58) {
        const u = (norm - 0.44) / 0.14;
        const orbA = u * Math.PI * 2.0 + ci * 0.5;
        const rad = 28 + Math.sin(ci * 1.3) * 14;
        tx = cx + Math.cos(orbA) * rad;
        ty = cy + Math.sin(orbA) * rad;
      } else {
        const u = (norm - 0.58) / 0.42;
        const eased = 1 - Math.pow(1 - u, 2.2);
        const lineTarget = this.outputLineCenters[this.courierLineIdx[ci] % Math.max(1, this.outputLineCenters.length)];
        const outX = lineTarget ? lineTarget.x : this.outputBox.cx - this.outputBox.w * 0.15;
        const outY = lineTarget ? lineTarget.y : this.outputBox.cy + ((ci % 4) - 1.5) * 32;
        const ctrlX = (cx + outX) * 0.5;
        const ctrlY = (cy + outY) * 0.5 + this.courierArcSide[ci] * 46;
        const inv = 1 - eased;
        tx = inv * inv * cx + 2 * inv * eased * ctrlX + eased * eased * outX;
        ty = inv * inv * cy + 2 * inv * eased * ctrlY + eased * eased * outY;
      }

      const prevX = this.posX[i];
      const prevY = this.posY[i];
      this.posX[i] += (tx - this.posX[i]) * (1 - Math.exp(-22 * dt));
      this.posY[i] += (ty - this.posY[i]) * (1 - Math.exp(-22 * dt));

      const vx = this.posX[i] - prevX;
      const vy = this.posY[i] - prevY;
      if (Math.hypot(vx, vy) > 0.25) {
        this.angle[i] = lerpAngle(this.angle[i], Math.atan2(vy, vx), 1 - Math.exp(-22 * dt));
      }

      // Alternating dark obsidian & warm honey-gold couriers
      const useLight = ci % 2 === 0;
      const dc = DARK_PALETTE[ci % 3];
      this.curR[i] = useLight ? LIGHT_ACCENT[0] : dc[0];
      this.curG[i] = useLight ? LIGHT_ACCENT[1] : dc[1];
      this.curB[i] = useLight ? LIGHT_ACCENT[2] : dc[2];
      this.glowBoost[i] = useLight ? 0.8 : 0.25;
      this.opacity[i] = norm > 0.92 ? Math.max(0.18, (1 - norm) / 0.08) : 0.98;
      this.scale[i] = 17.5 * responsiveSize * (norm > 0.85 ? 0.85 : 1.0);
      this.phase[i] += dt * 22;
    }
  }

  private flushBuffers() {
    const matArr = this.mesh.instanceMatrix.array as Float32Array;
    const colArr = this.colorAttr.array as Float32Array;
    const metaArr = this.metaAttr.array as Float32Array;

    for (let i = 0; i < TOTAL_COUNT; i++) {
      // Colony first, workflow couriers second, cursor marching column always crisp on top!
      let drawIdx: number;
      if (i < SCOUT_COUNT) {
        drawIdx = TOTAL_COUNT - SCOUT_COUNT + i;
      } else if (i >= COLONY_END) {
        drawIdx = COLONY_COUNT + (i - COLONY_END);
      } else {
        drawIdx = i - SCOUT_COUNT;
      }

      const ang = this.angle[i];
      const sc = this.scale[i];
      const c = Math.cos(ang) * sc;
      const s = Math.sin(ang) * sc;
      const o = drawIdx * 16;

      matArr[o] = c;
      matArr[o + 1] = s;
      matArr[o + 2] = 0;
      matArr[o + 3] = 0;
      matArr[o + 4] = -s;
      matArr[o + 5] = c;
      matArr[o + 6] = 0;
      matArr[o + 7] = 0;
      matArr[o + 8] = 0;
      matArr[o + 9] = 0;
      matArr[o + 10] = 1;
      matArr[o + 11] = 0;
      matArr[o + 12] = this.posX[i];
      matArr[o + 13] = this.posY[i];
      matArr[o + 14] = 0;
      matArr[o + 15] = 1;

      const c3 = drawIdx * 3;
      colArr[c3] = this.curR[i];
      colArr[c3 + 1] = this.curG[i];
      colArr[c3 + 2] = this.curB[i];

      const m4 = drawIdx * 4;
      metaArr[m4] = this.resolveSpecies(i);
      metaArr[m4 + 1] = Math.floor(this.phase[i]) & 3;
      metaArr[m4 + 2] = this.opacity[i];
      metaArr[m4 + 3] = this.glowBoost[i];
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
    this.metaAttr.needsUpdate = true;
  }

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.resizeTimer !== null) window.clearTimeout(this.resizeTimer);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerleave', this.handlePointerLeave);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
