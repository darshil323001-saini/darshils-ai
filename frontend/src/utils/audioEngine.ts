const PAD_CHORDS = [
  [130.81, 196.0, 246.94, 293.66],
  [146.83, 220.0, 261.63, 329.63],
  [164.81, 246.94, 293.66, 392.0],
  [174.61, 261.63, 329.63, 440.0],
];
const PIANO_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

/**
 * Seamless ambient background music synthesizer matching AUREVIA's original
 * warm synth pad + soft ocean waves + gentle piano notes with auto-ducking.
 */
export class AmbientMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private pianoTimer: number | null = null;
  private waveInterval: number | null = null;
  private duckInterval: number | null = null;
  private chordIdx = 0;
  private running = false;
  private fadingOut = false;
  private volume = 45;
  private shouldDuckFn: () => boolean;

  constructor(shouldDuckFn: () => boolean) {
    this.shouldDuckFn = shouldDuckFn;
  }

  private targetGain(): number {
    return (this.volume / 100) * 0.34;
  }

  private createNoiseBuffer(audioCtx: AudioContext, seconds = 5): AudioBuffer {
    const length = Math.floor(audioCtx.sampleRate * seconds);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    }
    return buffer;
  }

  private playPianoNote(forceImmediate = false) {
    if (!this.ctx || !this.duckGain || !this.running || this.fadingOut) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const freq = PIANO_NOTES[Math.floor(Math.random() * PIANO_NOTES.length)];
    const vel = forceImmediate ? 0.16 : 0.11 + Math.random() * 0.08;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const overtoneGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const noteGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);
    overtoneGain.gain.setValueAtTime(0.2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 3.2);

    noteGain.gain.setValueAtTime(0.0005, now);
    noteGain.gain.linearRampToValueAtTime(vel, now + 0.12);
    noteGain.gain.exponentialRampToValueAtTime(0.0005, now + 3.5);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.duckGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 3.6);
    overtone.stop(now + 3.6);
  }

  private buildGraph() {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    this.ctx = ctx;
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0005, now);
    masterGain.gain.linearRampToValueAtTime(this.targetGain(), now + 0.8);
    this.masterGain = masterGain;

    const duckGain = ctx.createGain();
    duckGain.gain.setValueAtTime(1.0, now);
    this.duckGain = duckGain;

    const delay = ctx.createDelay(2.0);
    delay.delayTime.setValueAtTime(0.42, now);
    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.24, now);
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(1000, now);

    duckGain.connect(masterGain);
    duckGain.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Warm pad
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(620, now);
    padFilter.Q.setValueAtTime(0.7, now);
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.32, now);
    padFilter.connect(padGain);
    padGain.connect(duckGain);

    const chord = PAD_CHORDS[this.chordIdx % PAD_CHORDS.length];
    const padOscs: OscillatorNode[] = [];
    chord.forEach((f, idx) => {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = idx === 0 ? 'sine' : 'triangle';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(f, now);
      o2.frequency.setValueAtTime(f * 1.0025, now);
      o1.connect(padFilter);
      o2.connect(padFilter);
      o1.start(now);
      o2.start(now);
      padOscs.push(o1, o2);
    });

    // Soft ocean wave texture
    const oceanSource = ctx.createBufferSource();
    oceanSource.buffer = this.createNoiseBuffer(ctx, 5);
    oceanSource.loop = true;
    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'bandpass';
    oceanFilter.frequency.setValueAtTime(380, now);
    oceanFilter.Q.setValueAtTime(0.55, now);
    const oceanGain = ctx.createGain();
    oceanGain.gain.setValueAtTime(0.24, now);
    const waveLfo = ctx.createOscillator();
    waveLfo.type = 'sine';
    waveLfo.frequency.setValueAtTime(0.12, now);
    const waveLfoDepth = ctx.createGain();
    waveLfoDepth.gain.setValueAtTime(0.11, now);
    waveLfo.connect(waveLfoDepth);
    waveLfoDepth.connect(oceanGain.gain);
    oceanSource.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(duckGain);
    oceanSource.start(now);
    waveLfo.start(now);

    this.activeNodes = [...padOscs, oceanSource, waveLfo];
    window.setTimeout(() => this.playPianoNote(true), 120);

    this.waveInterval = window.setInterval(() => {
      if (!this.ctx || !this.running || this.fadingOut) return;
      this.chordIdx = (this.chordIdx + 1) % PAD_CHORDS.length;
      const next = PAD_CHORDS[this.chordIdx];
      const t = this.ctx.currentTime;
      next.forEach((f, idx) => {
        padOscs[idx * 2]?.frequency.setTargetAtTime(f, t, 2.2);
        padOscs[idx * 2 + 1]?.frequency.setTargetAtTime(f * 1.0025, t, 2.2);
      });
    }, 13000);

    const scheduleNext = () => {
      if (!this.running || this.fadingOut) return;
      this.pianoTimer = window.setTimeout(() => {
        this.playPianoNote(false);
        scheduleNext();
      }, 3400 + Math.random() * 1600);
    };
    scheduleNext();

    this.duckInterval = window.setInterval(() => {
      if (!this.ctx || !this.duckGain || !this.running || this.fadingOut) return;
      this.duckGain.gain.setTargetAtTime(this.shouldDuckFn() ? 0.25 : 1.0, this.ctx.currentTime, 0.22);
    }, 350);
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
      this.masterGain.gain.setValueAtTime(Math.max(0.0005, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(this.targetGain(), now + 0.8);
    }
  }

  public setVolume(volume: number) {
    this.volume = volume;
    if (this.ctx && this.masterGain && this.running && !this.fadingOut) {
      this.masterGain.gain.setTargetAtTime(this.targetGain(), this.ctx.currentTime, 0.08);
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
    this.masterGain.gain.setValueAtTime(Math.max(0.0005, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.0005, now + 0.7);
    window.setTimeout(() => {
      if (!this.running && this.fadingOut) {
        this.fadingOut = false;
        this.teardown();
      }
    }, 760);
  }

  public teardown() {
    if (this.pianoTimer !== null) window.clearTimeout(this.pianoTimer);
    if (this.waveInterval !== null) window.clearInterval(this.waveInterval);
    if (this.duckInterval !== null) window.clearInterval(this.duckInterval);
    this.pianoTimer = this.waveInterval = this.duckInterval = null;
    this.activeNodes.forEach((n) => {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
      } catch {
        // ignore already stopped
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
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
