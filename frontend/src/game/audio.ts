import type { SoundKind } from './types';

/**
 * Zero-dependency procedural Web Audio SFX engine for the Stickman Fighting Arena.
 * Generates layered impacts, blade slashes, guard clangs, whooshes, dash bursts,
 * round gongs, super chimes, and KO bass drops with clean mute/dispose lifecycle.
 */
export class FightAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    const len = this.ctx.sampleRate * 0.6;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted() {
    return this.muted;
  }

  private getReady(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playWhoosh(heavy = false) {
    const ctx = this.getReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 360 : 640, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 110 : 210, now + (heavy ? 0.22 : 0.12));
    filter.Q.value = heavy ? 1.8 : 2.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.18 : 0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.13));

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + (heavy ? 0.25 : 0.14));
  }

  public playDash() {
    const ctx = this.getReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.13);
  }

  public playHit(kind: SoundKind, heavy = false) {
    const ctx = this.getReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Sub punch body
    const osc = ctx.createOscillator();
    osc.type = kind === 'slash' || kind === 'heavySlash' ? 'triangle' : 'sine';
    const startFreq = heavy ? 170 : 145;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 36 : 48, now + (heavy ? 0.19 : 0.11));

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(heavy ? 0.34 : 0.22, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.13));

    osc.connect(bodyGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.24 : 0.14));

    // 2. Impact crunch noise transient
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'slash' || kind === 'heavySlash' ? 'highpass' : 'bandpass';
    filter.frequency.setValueAtTime(
      kind === 'slash' || kind === 'heavySlash' ? 1900 : kind === 'staff' ? 880 : 1100,
      now,
    );
    filter.Q.value = kind === 'staff' ? 3.8 : 1.4;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(heavy ? 0.24 : 0.15, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.16 : 0.08));

    src.connect(filter).connect(nGain).connect(ctx.destination);
    src.start(now);
    src.stop(now + (heavy ? 0.18 : 0.1));

    // 3. Sharp steel ring on blade hits
    if (kind === 'slash' || kind === 'heavySlash' || kind === 'super') {
      const ring = ctx.createOscillator();
      ring.type = 'sawtooth';
      ring.frequency.setValueAtTime(kind === 'super' ? 1120 : 1480, now);
      ring.frequency.exponentialRampToValueAtTime(420, now + 0.16);
      const rFilter = ctx.createBiquadFilter();
      rFilter.type = 'bandpass';
      rFilter.frequency.value = 1800;
      rFilter.Q.value = 4.5;
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.09, now);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      ring.connect(rFilter).connect(rGain).connect(ctx.destination);
      ring.start(now);
      ring.stop(now + 0.18);
    }
  }

  public playBlock() {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [520, 810, 1290];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.84, now + 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }
  }

  public playLand() {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playSuperActivate() {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [196, 293.66, 392, 587.33];
    for (const f of chord) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.08);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(520, now + 0.52);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(lp).connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    }
  }

  public playGong() {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const partials = [110, 164.8, 224, 311, 446];
    partials.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.97, now + 1.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.2);
    });
  }

  public playKO() {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(128, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sub.connect(g).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 1.0);
    this.playGong();
  }

  public playWallSlam() {
    const ctx = this.getReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.24);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.36, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thud.connect(tGain).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.3);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(860, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 0.22);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(lp).connect(nGain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.26);
  }

  /**
   * Procedural dual-formant martial-arts vocal effort synthesizer ("HA!", "HUU!", "HAT!", hurt groan).
   * Uses glottal buzz + dual vocal-tract bandpass filters + breath aspiration for punchy realism.
   */
  public playGrunt(kind: 'ha' | 'hu' | 'hat' | 'hurt', pitchShift = 1.0) {
    const ctx = this.getReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const dur = kind === 'hurt' ? 0.26 : kind === 'hu' ? 0.22 : kind === 'hat' ? 0.16 : 0.18;
    const baseF0 =
      (kind === 'hurt' ? 162 : kind === 'hu' ? 148 : kind === 'hat' ? 196 : 182) * pitchShift;
    const endF0 =
      kind === 'hurt' ? baseF0 * 0.58 : kind === 'hat' ? baseF0 * 0.72 : baseF0 * 0.78;

    // Formant targets: /a/ HA, /u/ HUU, /ae-t/ HAT, /uh/ HURT
    const f1 = kind === 'hu' ? 340 : kind === 'hurt' ? 490 : kind === 'hat' ? 660 : 750;
    const f2 = kind === 'hu' ? 840 : kind === 'hurt' ? 1050 : kind === 'hat' ? 1320 : 1140;

    // Glottal buzz source
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseF0 * 0.92, now);
    osc.frequency.linearRampToValueAtTime(baseF0 * 1.08, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(Math.max(55, endF0), now + dur);

    // Subtle rasp/grit harmonics
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseF0 * 1.98, now);
    osc2.frequency.exponentialRampToValueAtTime(Math.max(100, endF0 * 1.9), now + dur);

    const mix = ctx.createGain();
    mix.gain.value = 0.5;
    osc.connect(mix);
    osc2.connect(mix);

    // Dual vocal tract formants
    const bp1 = ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.frequency.setValueAtTime(f1 * (0.9 + pitchShift * 0.1), now);
    bp1.Q.value = 5.2;

    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.setValueAtTime(f2 * (0.9 + pitchShift * 0.1), now);
    bp2.Q.value = 6.0;

    const vGain = ctx.createGain();
    vGain.gain.setValueAtTime(0.001, now);
    vGain.gain.linearRampToValueAtTime(kind === 'hurt' ? 0.22 : 0.19, now + 0.022);
    vGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    mix.connect(bp1).connect(vGain).connect(ctx.destination);
    mix.connect(bp2).connect(vGain);

    // Breathy "H-" onset / "-T" snappy consonant tail
    const breath = ctx.createBufferSource();
    breath.buffer = this.noiseBuffer;
    const bFilter = ctx.createBiquadFilter();
    bFilter.type = 'bandpass';
    bFilter.frequency.setValueAtTime(kind === 'hat' ? 2400 : 1200, now);
    bFilter.Q.value = 1.6;
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(0.09, now + 0.014);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'hat' ? 0.15 : 0.08));

    breath.connect(bFilter).connect(bGain).connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    breath.start(now);
    osc.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
    breath.stop(now + 0.17);
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.noiseBuffer = null;
    }
  }
}
