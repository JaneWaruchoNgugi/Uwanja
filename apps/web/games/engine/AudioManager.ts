"use client";

/**
 * Procedural Web Audio for Uwanja games: every sound is synthesised in the
 * browser, so there are no licensing questions and nothing to download.
 *
 * The music scheduler is also the rhythm clock: beat judgements use the audio
 * context's clock, so what the player hears is exactly what they're judged on.
 */
export class AudioManager {
  readonly ctx: AudioContext;
  private master: GainNode;
  private music: GainNode;
  private sfx: GainNode;
  private noiseBuffer: AudioBuffer;
  private engine: { osc1: OscillatorNode; osc2: OscillatorNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
  private squeal: { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
  private scheduler: number | null = null;
  private nextStepTime = 0;
  private step = 0;
  private delay: DelayNode;
  musicStart = 0;
  readonly bpm: number;
  private muted = false;

  constructor(bpm: number) {
    this.bpm = bpm;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC({ latencyHint: "interactive" });
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.8;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(this.ctx.destination);
    this.music = this.ctx.createGain();
    this.music.gain.value = 0.55;
    this.music.connect(this.master);
    this.sfx = this.ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(this.master);

    this.delay = this.ctx.createDelay(1);
    this.delay.delayTime.value = (60 / bpm) * 0.75;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.32;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.35;
    this.delay.connect(fb).connect(this.delay);
    this.delay.connect(wet).connect(this.music);

    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  get beatSeconds() {
    return 60 / this.bpm;
  }

  async resume() {
    if (this.ctx.state !== "running") await this.ctx.resume().catch(() => undefined);
  }
  async suspend() {
    if (this.ctx.state === "running") await this.ctx.suspend().catch(() => undefined);
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }
  isMuted() {
    return this.muted;
  }

  // ---------------------------------------------------------------- music
  startMusic() {
    if (this.scheduler !== null) return;
    this.musicStart = this.ctx.currentTime + 0.12;
    this.nextStepTime = this.musicStart;
    this.step = 0;
    this.scheduler = window.setInterval(() => this.schedule(), 25);
  }

  stopMusic() {
    if (this.scheduler !== null) window.clearInterval(this.scheduler);
    this.scheduler = null;
  }

  /** Signed distance (seconds) from `time` to the nearest beat of the music. */
  beatError(time = this.ctx.currentTime): number {
    const b = this.beatSeconds;
    const phase = (((time - this.musicStart) % b) + b) % b;
    return phase > b / 2 ? phase - b : phase;
  }

  /** 0..1 position within the current beat (for visual pulses). */
  beatPhase(time = this.ctx.currentTime): number {
    const b = this.beatSeconds;
    return ((((time - this.musicStart) % b) + b) % b) / b;
  }

  private schedule() {
    const sixteenth = this.beatSeconds / 4;
    while (this.nextStepTime < this.ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextStepTime);
      this.nextStepTime += sixteenth;
      this.step = (this.step + 1) % 64;
    }
  }

  // Original pattern: bouncy kick, claps on 2 & 4, swung hats, A-minor sub bass and a pentatonic pluck.
  private static KICK = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0];
  private static CLAP = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1];
  private static BASS_ROOTS = [45, 41, 48, 43]; // A2 F2 C3 G2 (MIDI)
  private static BASS = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0];
  private static PLUCK = [69, 72, 76, 72, 74, 76, 79, 76, 81, 79, 76, 74, 72, 74, 76, 72];

  private playStep(step: number, t: number) {
    const s16 = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const swing = s16 % 2 === 1 ? this.beatSeconds * 0.06 : 0;
    if (AudioManager.KICK[s16]) this.kick(t);
    if (AudioManager.CLAP[s16]) this.clap(t, s16 === 15 ? 0.25 : 0.6);
    if (s16 % 2 === 0 || s16 === 7 || s16 === 15) this.hat(t + swing, s16 === 14 ? 0.18 : 0.05, s16 === 14 ? 0.35 : 0.1);
    if (AudioManager.BASS[s16]) this.bass(AudioManager.BASS_ROOTS[bar]! + (s16 === 12 ? 7 : 0), t, this.beatSeconds * 0.6);
    if (s16 % 2 === 0 && (bar === 1 || bar === 3 || s16 < 8)) this.pluck(AudioManager.PLUCK[(s16 + bar * 4) % 16]!, t + swing);
  }

  private midi(n: number) {
    return 440 * Math.pow(2, (n - 69) / 12);
  }

  private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private kick(t: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    this.env(g, t, 1, 0.002, 0.28);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.32);
  }

  private noise(t: number, dur: number, filterType: BiquadFilterType, freq: number, peak: number, dest: AudioNode) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    this.env(g, t, peak, 0.002, dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  private clap(t: number, peak: number) {
    for (let i = 0; i < 3; i++) this.noise(t + i * 0.011, 0.12, "bandpass", 1500, peak, this.music);
  }

  private hat(t: number, dur: number, peak: number) {
    this.noise(t, dur, "highpass", 8000, peak, this.music);
  }

  private bass(note: number, t: number, dur: number) {
    const o = this.ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = this.midi(note - 12);
    const o2 = this.ctx.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = this.midi(note);
    const g = this.ctx.createGain();
    this.env(g, t, 0.5, 0.01, dur);
    o.connect(g);
    o2.connect(g);
    g.connect(this.music);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
  }

  private pluck(note: number, t: number) {
    const o = this.ctx.createOscillator();
    o.type = "square";
    o.frequency.value = this.midi(note);
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.18);
    const g = this.ctx.createGain();
    this.env(g, t, 0.07, 0.003, 0.2);
    o.connect(f).connect(g);
    g.connect(this.music);
    g.connect(this.delay);
    o.start(t);
    o.stop(t + 0.25);
  }

  // ---------------------------------------------------------------- engine
  startEngine() {
    if (this.engine) return;
    const osc1 = this.ctx.createOscillator();
    osc1.type = "sawtooth";
    const osc2 = this.ctx.createOscillator();
    osc2.type = "square";
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 600;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(this.sfx);
    osc1.start();
    osc2.start();
    this.engine = { osc1, osc2, filter, gain };

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const sf = this.ctx.createBiquadFilter();
    sf.type = "bandpass";
    sf.frequency.value = 2200;
    sf.Q.value = 6;
    const sg = this.ctx.createGain();
    sg.gain.value = 0;
    src.connect(sf).connect(sg).connect(this.sfx);
    src.start();
    this.squeal = { src, filter: sf, gain: sg };
  }

  /** speed in m/s, throttle 0..1, slip 0..1 (drift intensity). */
  updateEngine(speed: number, throttle: number, slip: number) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    // Five-gear sawtooth so revs climb and drop like gear changes.
    const gearSize = 10;
    const inGear = (Math.abs(speed) % gearSize) / gearSize;
    const gear = Math.min(5, Math.floor(Math.abs(speed) / gearSize));
    const rpm = 0.25 + inGear * 0.75 + gear * 0.04;
    const f = 38 + rpm * 95;
    this.engine.osc1.frequency.setTargetAtTime(f, t, 0.05);
    this.engine.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.engine.filter.frequency.setTargetAtTime(400 + throttle * 1400 + rpm * 400, t, 0.08);
    this.engine.gain.gain.setTargetAtTime(0.05 + throttle * 0.07, t, 0.1);
    if (this.squeal) this.squeal.gain.gain.setTargetAtTime(Math.min(0.12, slip * 0.14), t, 0.06);
  }

  stopEngine() {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    this.engine.gain.gain.setTargetAtTime(0.0001, t, 0.05);
    this.engine.osc1.stop(t + 0.3);
    this.engine.osc2.stop(t + 0.3);
    this.squeal?.src.stop(t + 0.1);
    this.engine = null;
    this.squeal = null;
  }

  // ---------------------------------------------------------------- sfx
  private tone(freq: number, t: number, dur: number, type: OscillatorType, peak: number, endFreq?: number) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = this.ctx.createGain();
    this.env(g, t, peak, 0.004, dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Two-tone matatu horn. */
  horn() {
    const t = this.ctx.currentTime;
    for (const [f, d] of [
      [349, 0],
      [440, 0],
    ] as const) {
      const o = this.ctx.createOscillator();
      o.type = "square";
      o.frequency.value = f;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.12, t + d + 0.01);
      g.gain.setValueAtTime(0.12, t + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(lp).connect(g).connect(this.sfx);
      o.start(t + d);
      o.stop(t + 0.32);
    }
  }

  coin() {
    const t = this.ctx.currentTime;
    this.tone(1320, t, 0.08, "sine", 0.18);
    this.tone(1980, t + 0.06, 0.14, "sine", 0.15);
  }

  pickup() {
    const t = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.07, 0.18, "triangle", 0.18));
  }

  judgement(kind: "perfect" | "good" | "miss") {
    const t = this.ctx.currentTime;
    if (kind === "perfect") {
      this.tone(1568, t, 0.16, "triangle", 0.2);
      this.tone(2093, t + 0.04, 0.2, "sine", 0.14);
    } else if (kind === "good") this.tone(1175, t, 0.14, "triangle", 0.16);
    else this.tone(180, t, 0.18, "sawtooth", 0.08, 120);
  }

  checkpoint() {
    const t = this.ctx.currentTime;
    this.noise(t, 0.4, "bandpass", 900, 0.25, this.sfx);
    this.tone(660, t, 0.25, "triangle", 0.12, 990);
  }

  crash() {
    const t = this.ctx.currentTime;
    this.noise(t, 0.45, "lowpass", 900, 0.8, this.sfx);
    this.tone(90, t, 0.3, "sine", 0.6, 40);
  }

  dispose() {
    this.stopMusic();
    this.stopEngine();
    void this.ctx.close().catch(() => undefined);
  }
}
