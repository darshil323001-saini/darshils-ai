// F Lydian / C Major Pentatonic drifting sanctuary chord voicings
const LYDIAN_CHORDS = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 329.63], // G6
  [164.81, 220.0, 261.63, 329.63], // Am7/E
  [130.81, 196.0, 246.94, 293.66], // Cmaj9
];

// Distant felt piano notes (Major Pentatonic / Lydian F# shimmer)
const FELT_PIANO_NOTES = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  369.99, // F#4 (Lydian glow)
  392.0,  // G4
  440.0,  // A4
  493.88, // B4
  523.25, // C5
  587.33, // D5
  659.25, // E5
];

/**
 * Ultra-calm, low-volume ambient soundscape engineered for AUREVIA ("Inner Light & Clarity"):
 * - Warm triple-detuned synthesizer pads (F Lydian / C Major Pentatonic)
 * - Soft flowing ocean waves (slow pink-filtered 12s tide LFO)
 * - Subtle distant felt piano notes (soft 65ms hammer attack, zero sharp transients)
 * - Faint 6 Hz Theta meditation binaural drone (108 Hz L / 114 Hz R)
 * - Lush 4.2s airy procedural convolution reverb
 * - Seamless looping, zero drums, zero percussion, zero vocals, auto-ducks on speech (~-20 LUFS)
 */
export class AmbientMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private pianoTimer: number | null = null;
  private chordInterval: number | null = null;
  private duckInterval: number | null = null;
  private chordIdx = 0;
  private running = false;
  private fadingOut = false;
  private volume = 62;
  private shouldDuckFn: () => boolean;

  constructor(shouldDuckFn: () => boolean) {
    this.shouldDuckFn = shouldDuckFn;
  }

  private targetGain(): number {
    // Gentle low-volume calibration (~ -18 to -24 LUFS background sanctuary level)
    return (this.volume / 100) * 0.42;
  }

  private createPinkNoiseBuffer(audioCtx: AudioContext, seconds = 7): AudioBuffer {
    const length = Math.floor(audioCtx.sampleRate * seconds);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  /** Generates a silky 4.2s airy hall impulse response for long natural decay */
  private createAiryReverbBuffer(audioCtx: AudioContext, seconds = 4.2): AudioBuffer {
    const length = Math.floor(audioCtx.sampleRate * seconds);
    const impulse = audioCtx.createBuffer(2, length, audioCtx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        const fadeIn = Math.min(1, i / (audioCtx.sampleRate * 0.04));
        const decay = Math.pow(1 - progress, 2.8);
        d[i] = (Math.random() * 2 - 1) * decay * fadeIn * 0.42;
      }
    }
    return impulse;
  }

  /** Soft distant felt piano note — zero sharp transient attack */
  private playFeltPianoNote(reverbSend: AudioNode, dryBus: AudioNode, forceSoft = false) {
    if (!this.ctx || !this.running || this.fadingOut) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const freq = FELT_PIANO_NOTES[Math.floor(Math.random() * FELT_PIANO_NOTES.length)];
    const peak = forceSoft ? 0.11 : 0.085 + Math.random() * 0.055;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const overtoneGain = this.ctx.createGain();
    const feltFilter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.001, now);
    overtoneGain.gain.setValueAtTime(0.08, now);

    // Warm muffled felt-hammer lowpass filter
    feltFilter.type = 'lowpass';
    feltFilter.frequency.setValueAtTime(920, now);
    feltFilter.frequency.exponentialRampToValueAtTime(340, now + 4.0);

    // Very soft 65ms attack (no click/sharp transient) + long gentle release
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.07);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);

    osc1.connect(feltFilter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(feltFilter);
    feltFilter.connect(env);
    env.connect(dryBus);
    env.connect(reverbSend);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 4.95);
    osc2.stop(now + 4.95);
  }

  private buildGraph() {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(this.targetGain(), now + 2.8);
    this.masterGain = masterGain;

    const duckGain = ctx.createGain();
    duckGain.gain.setValueAtTime(1.0, now);
    this.duckGain = duckGain;

    // Long airy convolution reverb bus
    const reverb = ctx.createConvolver();
    reverb.buffer = this.createAiryReverbBuffer(ctx, 4.2);
    const reverbGain = ctx.createGain();
    reverbGain.gain.setValueAtTime(0.58, now);
    const reverbFilter = ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.setValueAtTime(2200, now);

    const dryBus = ctx.createGain();
    dryBus.gain.setValueAtTime(0.62, now);

    dryBus.connect(duckGain);
    reverb.connect(reverbFilter);
    reverbFilter.connect(reverbGain);
    reverbGain.connect(duckGain);
    duckGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    // 1. Warm triple-detuned synthesizer pads (F Lydian / C Major Pentatonic)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(440, now);
    padFilter.Q.setValueAtTime(0.6, now);
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.24, now + 3.4);
    padFilter.connect(padGain);
    padGain.connect(dryBus);
    padGain.connect(reverb);

    const chord = LYDIAN_CHORDS[this.chordIdx % LYDIAN_CHORDS.length];
    const padGroups: OscillatorNode[][] = [];
    chord.forEach((f, idx) => {
      const detunes = [-4.5, 0, 4.5];
      const group = detunes.map((cents, di) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 && di === 1 ? 'sine' : di === 2 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime(cents, now);
        osc.connect(padFilter);
        osc.start(now);
        return osc;
      });
      padGroups.push(group);
    });

    // 2. Soft flowing ocean waves (~12s calm tide LFO on pink noise)
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = this.createPinkNoiseBuffer(ctx, 7);
    oceanSrc.loop = true;
    const oceanBand = ctx.createBiquadFilter();
    oceanBand.type = 'lowpass';
    oceanBand.frequency.setValueAtTime(360, now);
    oceanBand.Q.setValueAtTime(0.5, now);
    const oceanGain = ctx.createGain();
    oceanGain.gain.setValueAtTime(0.28, now);
    const tideLfo = ctx.createOscillator();
    tideLfo.type = 'sine';
    tideLfo.frequency.setValueAtTime(0.085, now);
    const tideDepth = ctx.createGain();
    tideDepth.gain.setValueAtTime(0.14, now);
    tideLfo.connect(tideDepth);
    tideDepth.connect(oceanGain.gain);
    oceanSrc.connect(oceanBand);
    oceanBand.connect(oceanGain);
    oceanGain.connect(dryBus);
    oceanSrc.start(now);
    tideLfo.start(now);

    // 3. Faint 6 Hz Theta meditation binaural drone (108 Hz L / 114 Hz R)
    const thetaGain = ctx.createGain();
    thetaGain.gain.setValueAtTime(0.0001, now);
    thetaGain.gain.linearRampToValueAtTime(0.085, now + 4.0);
    const thetaL = ctx.createOscillator();
    const thetaR = ctx.createOscillator();
    thetaL.type = 'sine';
    thetaR.type = 'sine';
    thetaL.frequency.setValueAtTime(108, now);
    thetaR.frequency.setValueAtTime(114, now); // exact 6 Hz Theta difference
    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.setValueAtTime(-0.85, now);
    panR.pan.setValueAtTime(0.85, now);
    thetaL.connect(panL).connect(thetaGain);
    thetaR.connect(panR).connect(thetaGain);
    thetaGain.connect(dryBus);
    thetaL.start(now);
    thetaR.start(now);

    this.activeNodes = [...padGroups.flat(), oceanSrc, tideLfo, thetaL, thetaR];

    // Gentle opening felt piano note + sparse serene phrasing
    window.setTimeout(() => this.playFeltPianoNote(reverb, dryBus, true), 450);

    this.chordInterval = window.setInterval(() => {
      if (!this.ctx || !this.running || this.fadingOut) return;
      this.chordIdx = (this.chordIdx + 1) % LYDIAN_CHORDS.length;
      const next = LYDIAN_CHORDS[this.chordIdx];
      const t = this.ctx.currentTime;
      next.forEach((f, idx) => {
        padGroups[idx]?.forEach((osc) => osc.frequency.setTargetAtTime(f, t, 3.2));
      });
    }, 16000);

    const schedulePiano = () => {
      if (!this.running || this.fadingOut) return;
      this.pianoTimer = window.setTimeout(() => {
        this.playFeltPianoNote(reverb, dryBus, false);
        schedulePiano();
      }, 4200 + Math.random() * 3200);
    };
    schedulePiano();

    // Smooth auto-duck whenever speech/voice/binaural preset is active
    this.duckInterval = window.setInterval(() => {
      if (!this.ctx || !this.duckGain || !this.running || this.fadingOut) return;
      this.duckGain.gain.setTargetAtTime(this.shouldDuckFn() ? 0.2 : 1.0, this.ctx.currentTime, 0.35);
    }, 320);
  }

  public async start(volume: number) {
    this.volume = volume;
    this.fadingOut = false;
    this.running = true;
    if (!this.ctx) {
      this.buildGraph();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(this.targetGain(), now + 1.4);
    }
  }

  public setVolume(volume: number) {
    this.volume = volume;
    if (this.ctx && this.ctx.state === 'suspended' && volume > 0) {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && this.masterGain && this.running && !this.fadingOut) {
      this.masterGain.gain.setTargetAtTime(this.targetGain(), this.ctx.currentTime, 0.1);
    }
  }

  public stop() {
    this.running = false;
    if (!this.ctx || !this.masterGain) {
      this.teardown();
      return;
    }
    this.fadingOut = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.9);
    window.setTimeout(() => {
      if (!this.running && this.fadingOut) {
        this.fadingOut = false;
        this.teardown();
      }
    }, 960);
  }

  public teardown() {
    if (this.pianoTimer !== null) window.clearTimeout(this.pianoTimer);
    if (this.chordInterval !== null) window.clearInterval(this.chordInterval);
    if (this.duckInterval !== null) window.clearInterval(this.duckInterval);
    this.pianoTimer = this.chordInterval = this.duckInterval = null;
    this.activeNodes.forEach((n) => {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
      } catch {
        // ignore
      }
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.activeNodes = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.duckGain = null;
  }
}

export type AmbientNoiseType = 'none' | 'rain' | 'ocean' | 'brown';

/**
 * Offline Web Audio binaural beat synthesizer for Frequency Lake.
 */
export class FrequencyAudioEngine {
  private ctx: AudioContext | null = null;
  private oscL: OscillatorNode | null = null;
  private oscR: OscillatorNode | null = null;
  private masterGain: GainNode | null = null;
  private ambNode: AudioBufferSourceNode | null = null;
  private ambGain: GainNode | null = null;

  private createNoiseSource(type: AmbientNoiseType): AudioBufferSourceNode | null {
    if (!this.ctx || !this.ambGain || type === 'none') return null;
    const bs = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, bs, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bs; i++) {
      const w = Math.random() * 2 - 1;
      d[i] = type === 'brown' || type === 'ocean' ? (last = (last + 0.02 * w) / 1.02) * 3.2 : w * 0.25;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = type === 'rain' ? 1400 : 350;
    src.connect(filter);
    filter.connect(this.ambGain);
    src.start();
    return src;
  }

  public play(base: number, beat: number, beatVol: number, ambType: AmbientNoiseType, ambVol: number) {
    this.stop();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = (beatVol / 100) * 0.35;
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    const oscL = ctx.createOscillator();
    const oscR = ctx.createOscillator();
    oscL.frequency.value = base;
    oscR.frequency.value = base + beat;
    const pL = ctx.createStereoPanner();
    const pR = ctx.createStereoPanner();
    pL.pan.value = -1;
    pR.pan.value = 1;
    oscL.connect(pL).connect(masterGain);
    oscR.connect(pR).connect(masterGain);
    oscL.start();
    oscR.start();
    this.oscL = oscL;
    this.oscR = oscR;

    const ambGain = ctx.createGain();
    ambGain.gain.value = (ambVol / 100) * 0.25;
    ambGain.connect(ctx.destination);
    this.ambGain = ambGain;
    this.ambNode = this.createNoiseSource(ambType);
  }

  public pause() {
    this.ctx?.suspend().catch(() => {});
  }

  public resume() {
    this.ctx?.resume().catch(() => {});
  }

  public setBeatVolume(v: number) {
    if (this.masterGain) this.masterGain.gain.value = (v / 100) * 0.35;
  }

  public setAmbientVolume(v: number) {
    if (this.ambGain) this.ambGain.gain.value = (v / 100) * 0.25;
  }

  public setAmbientType(type: AmbientNoiseType) {
    try {
      this.ambNode?.stop();
    } catch {
      // ignore
    }
    this.ambNode = this.createNoiseSource(type);
  }

  public stop() {
    try {
      this.oscL?.stop();
      this.oscR?.stop();
      this.ambNode?.stop();
    } catch {
      // ignore
    }
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.oscL = null;
    this.oscR = null;
    this.ambNode = null;
    this.masterGain = null;
    this.ambGain = null;
  }
}
