"use client";

/**
 * Hatari's sound, all synthesised in the browser (nothing to download or
 * license), modelled on the real thing rather than arcade beeps:
 *
 * - a four-cylinder turbo diesel, built from its firing pulses: rumble at idle,
 *   gear changes, load and a turbo whistle,
 * - tyre squeal, wind and road roar that follow speed and drift,
 * - the sliding door's roller rumble and the clunk as it latches, and the
 *   conductor banging the side to tell the driver to go,
 * - a crash in layers: the hit, crumpling metal, glass and scraping debris,
 * - city ambience with distant hooting, coins on a cash-out, chip clicks and
 *   the countdown ticks.
 *
 * Everything runs through a short outdoor reverb so it sits in one space.
 */
export class HatariAudio {
  readonly ctx: AudioContext;
  private master: GainNode;
  private dry: GainNode;
  private verbSend: GainNode;
  private noise: AudioBuffer;
  private pinkNoise: AudioBuffer;
  private engine: {
    pulse: OscillatorNode;
    sub: OscillatorNode;
    body: BiquadFilterNode;
    exhaust: BiquadFilterNode;
    gain: GainNode;
    clatter: GainNode;
    clatterMod: GainNode;
    turbo: OscillatorNode;
    turboGain: GainNode;
    road: BiquadFilterNode;
    roadGain: GainNode;
    squealOsc: OscillatorNode;
    squealFilter: BiquadFilterNode;
    squealGain: GainNode;
    squealNoise: GainNode;
    sources: AudioScheduledSourceNode[];
  } | null = null;
  private ambience: { gain: GainNode; sources: AudioScheduledSourceNode[]; timer: number } | null = null;
  private gear = 1;
  /** The engine died in the crash; it cranks again for the next round. */
  private stalled = false;
  private shiftUntil = 0;
  private muted = false;

  constructor() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC({ latencyHint: "interactive" });
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(comp).connect(this.ctx.destination);
    this.dry = this.ctx.createGain();
    this.dry.connect(this.master);
    // Short outdoor reverb: buildings close by on both sides of the road.
    const verb = this.ctx.createConvolver();
    verb.buffer = this.impulse(1.4, 2.6);
    this.verbSend = this.ctx.createGain();
    this.verbSend.gain.value = 0.22;
    this.dry.connect(this.verbSend).connect(verb).connect(this.master);

    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const white = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) white[i] = Math.random() * 2 - 1;
    // Pink noise (Paul Kellet's filter) for wind and the city's hum.
    this.pinkNoise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const pink = this.pinkNoise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = white[i]!;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      pink[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  }

  private impulse(seconds: number, decay: number) {
    const n = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        // A few early reflections off the buildings, then a smooth tail.
        const early = i < n * 0.08 && Math.random() < 0.004 ? 1 : 0;
        d[i] = ((Math.random() * 2 - 1) * 0.6 + early) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  async resume() {
    if (this.ctx.state !== "running") await this.ctx.resume().catch(() => undefined);
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
  }
  isMuted() {
    return this.muted;
  }

  private src(buffer: AudioBuffer, loop = false) {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = loop;
    return s;
  }
  private filter(type: BiquadFilterType, freq: number, q = 0.7) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }
  private gainNode(v: number) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }
  /** A burst of filtered noise with an exponential decay. */
  private burst(t: number, dur: number, type: BiquadFilterType, freq: number, q: number, peak: number, attack = 0.002) {
    const s = this.src(this.noise);
    const f = this.filter(type, freq, q);
    const g = this.gainNode(0.0001);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    s.connect(f).connect(g).connect(this.dry);
    s.start(t, Math.random() * 1.5);
    s.stop(t + attack + dur + 0.05);
    return f;
  }
  /** A decaying sine, optionally gliding, for thumps, pings and bells. */
  private ping(t: number, freq: number, dur: number, peak: number, endFreq?: number, type: OscillatorType = "sine") {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = this.gainNode(0.0001);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.dry);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // ------------------------------------------------------------ engine

  /** Narrow firing pulses: a diesel's bark is mostly harmonics, not a pure tone. */
  private dieselWave() {
    const n = 40;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      // Strong low harmonics, a bump around the 4th-6th (the knock), then rolling off.
      imag[k] = (1 / Math.pow(k, 0.85)) * (1 + 0.8 * Math.exp(-((k - 5) ** 2) / 6)) * (k % 2 ? 1 : 0.75);
    }
    return this.ctx.createPeriodicWave(real, imag);
  }

  startEngine() {
    if (this.engine) return;
    const c = this.ctx;
    const pulse = c.createOscillator();
    pulse.setPeriodicWave(this.dieselWave());
    const sub = c.createOscillator();
    sub.type = "sine";
    const body = this.filter("lowpass", 500, 1.1);
    const exhaust = this.filter("peaking", 110, 2.2);
    exhaust.gain.value = 7;
    const shaper = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 2.2);
    }
    shaper.curve = curve;
    const gain = this.gainNode(0.0001);
    pulse.connect(shaper);
    sub.connect(gain);
    shaper.connect(body).connect(exhaust).connect(gain);
    gain.connect(this.dry);

    // Injector clatter: high noise chopped at the firing rate.
    const clatterSrc = this.src(this.noise, true);
    const clatterHp = this.filter("bandpass", 3200, 1.4);
    const clatterMod = this.gainNode(0);
    const clatter = this.gainNode(0.0001);
    clatterSrc.connect(clatterHp).connect(clatterMod).connect(clatter).connect(this.dry);
    const chopper = c.createOscillator();
    chopper.type = "square";
    const chopGain = this.gainNode(0.5);
    chopper.connect(chopGain).connect(clatterMod.gain);

    // Turbo whistle.
    const turbo = c.createOscillator();
    turbo.type = "sine";
    const turboGain = this.gainNode(0.0001);
    turbo.connect(turboGain).connect(this.dry);

    // Wind and road roar.
    const roadSrc = this.src(this.pinkNoise, true);
    const road = this.filter("lowpass", 300, 0.5);
    const roadGain = this.gainNode(0.0001);
    roadSrc.connect(road).connect(roadGain).connect(this.dry);

    // Tyre squeal: a wavering tone plus scrubbing noise.
    const squealOsc = c.createOscillator();
    squealOsc.type = "sawtooth";
    squealOsc.frequency.value = 1050;
    const wobble = c.createOscillator();
    wobble.frequency.value = 7;
    const wobbleGain = this.gainNode(60);
    wobble.connect(wobbleGain).connect(squealOsc.frequency);
    const squealFilter = this.filter("bandpass", 1150, 9);
    const squealGain = this.gainNode(0.0001);
    squealOsc.connect(squealFilter).connect(squealGain).connect(this.dry);
    const scrubSrc = this.src(this.noise, true);
    const scrubF = this.filter("bandpass", 1800, 2);
    const squealNoise = this.gainNode(0.0001);
    scrubSrc.connect(scrubF).connect(squealNoise).connect(this.dry);

    const sources = [pulse, sub, clatterSrc, chopper, turbo, roadSrc, squealOsc, wobble, scrubSrc];
    sources.forEach((s) => s.start());
    this.engine = { pulse, sub, body, exhaust, gain, clatter, clatterMod, turbo, turboGain, road, roadGain, squealOsc, squealFilter, squealGain, squealNoise, sources };
    // Starter crank and the engine catching.
    const t = c.currentTime;
    for (let i = 0; i < 5; i++) this.burst(t + i * 0.11, 0.08, "bandpass", 180, 1.5, 0.12);
  }

  /** speed in m/s, throttle 0..1, slip 0..1 (drift). */
  updateEngine(speed: number, throttle: number, slip: number) {
    const e = this.engine;
    if (!e || this.stalled) return;
    const t = this.ctx.currentTime;
    const v = Math.abs(speed);
    // Five-speed box: shift up near 3,600 rpm, down below 1,500.
    // Engine rpm per m/s of road speed in each gear.
    const perMs = [0, 520, 300, 190, 125, 82];
    const rpmFor = (g: number) => 800 + v * perMs[g]!;
    let rpm = rpmFor(this.gear);
    if (rpm > 3600 && this.gear < 5) {
      this.gear++;
      this.shiftUntil = t + 0.28;
      rpm = rpmFor(this.gear);
    } else if (this.gear > 1 && rpmFor(this.gear - 1) < 2600) {
      this.gear--;
      rpm = rpmFor(this.gear);
    }
    if (v < 0.5) {
      this.gear = 1;
      rpm = 780 + throttle * 120;
    }
    const shifting = t < this.shiftUntil;
    const load = shifting ? 0.1 : throttle;
    const fire = (Math.min(4200, rpm) / 60) * 2; // four-stroke four-cylinder: 2 firings per rev
    e.pulse.frequency.setTargetAtTime(fire, t, 0.06);
    e.sub.frequency.setTargetAtTime(fire / 2, t, 0.06);
    e.body.frequency.setTargetAtTime(280 + load * 900 + rpm * 0.12, t, 0.08);
    e.exhaust.frequency.setTargetAtTime(fire * 1.5, t, 0.1);
    e.gain.gain.setTargetAtTime(0.06 + load * 0.08, t, shifting ? 0.03 : 0.1);
    e.clatter.gain.setTargetAtTime(0.012 + (1 - load) * 0.01, t, 0.1);
    (e.sources[3] as OscillatorNode).frequency.setTargetAtTime(fire, t, 0.06);
    e.turbo.frequency.setTargetAtTime(1800 + rpm * 0.9, t, 0.25);
    e.turboGain.gain.setTargetAtTime(rpm > 1800 ? 0.0015 + load * 0.004 * Math.min(1, (rpm - 1800) / 1500) : 0.0001, t, 0.3);
    e.road.frequency.setTargetAtTime(220 + v * 18, t, 0.2);
    e.roadGain.gain.setTargetAtTime(Math.min(0.12, 0.0005 + v * v * 0.00009), t, 0.2);
    const sq = Math.min(1, slip) * Math.min(1, v / 8);
    e.squealGain.gain.setTargetAtTime(sq * 0.045, t, 0.05);
    e.squealNoise.gain.setTargetAtTime(sq * 0.05, t, 0.05);
    e.squealFilter.frequency.setTargetAtTime(1000 + sq * 400, t, 0.1);
  }

  /** Crank the engine back to life for the next round. */
  restartEngine() {
    if (!this.engine || !this.stalled) return;
    this.stalled = false;
    this.gear = 1;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) this.burst(t + i * 0.11, 0.08, "bandpass", 180, 1.5, 0.12);
  }

  stopEngine() {
    const e = this.engine;
    if (!e) return;
    const t = this.ctx.currentTime;
    e.gain.gain.setTargetAtTime(0.0001, t, 0.08);
    e.sources.forEach((s) => s.stop(t + 0.5));
    this.engine = null;
  }

  // ------------------------------------------------------------ ambience

  /** The city around the stage: traffic hum and someone hooting now and then. */
  startAmbience() {
    if (this.ambience) return;
    const s = this.src(this.pinkNoise, true);
    const lp = this.filter("lowpass", 420, 0.6);
    const gain = this.gainNode(0.035);
    s.connect(lp).connect(gain).connect(this.dry);
    s.start();
    const timer = window.setInterval(() => {
      if (Math.random() < 0.35) this.distantHoot();
    }, 2600);
    this.ambience = { gain, sources: [s], timer };
  }

  private distantHoot() {
    const t = this.ctx.currentTime;
    const f = [370, 415, 466, 523][Math.floor(Math.random() * 4)]!;
    const lp = this.filter("lowpass", 900, 0.7);
    const g = this.gainNode(0.0001);
    lp.connect(g).connect(this.dry);
    const dur = 0.18 + Math.random() * 0.25;
    for (const mul of [1, 1.26]) {
      const o = this.ctx.createOscillator();
      o.type = "square";
      o.frequency.value = f * mul;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.012, t + 0.02);
    g.gain.setValueAtTime(0.012, t + dur - 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  // ------------------------------------------------------------ events

  /** The nganya's musical air horn, as it pulls off. */
  horn() {
    const t = this.ctx.currentTime;
    const notes = [
      [392, 494, 587],
      [440, 554, 659],
    ];
    notes.forEach((chord, i) => {
      const start = t + i * 0.2;
      const lp = this.filter("lowpass", 2400, 1);
      const g = this.gainNode(0.0001);
      lp.connect(g).connect(this.dry);
      for (const f of chord) {
        const o = this.ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f;
        const vib = this.ctx.createOscillator();
        vib.frequency.value = 5.5;
        const vg = this.gainNode(f * 0.004);
        vib.connect(vg).connect(o.frequency);
        o.connect(lp);
        o.start(start);
        vib.start(start);
        o.stop(start + 0.24);
        vib.stop(start + 0.24);
      }
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.05, start + 0.025);
      g.gain.setValueAtTime(0.05, start + 0.17);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    });
  }

  /** Sliding door: rollers rumbling along the rail, then the latch. */
  door(opening: boolean) {
    const t = this.ctx.currentTime;
    const roll = opening ? 0.55 : 0.42;
    const f = this.burst(t + 0.05, roll, "bandpass", 260, 1.2, 0.09, 0.08);
    f.frequency.setValueAtTime(opening ? 200 : 320, t);
    f.frequency.linearRampToValueAtTime(opening ? 340 : 220, t + roll);
    for (let i = 0; i < 6; i++) this.burst(t + 0.08 + Math.random() * roll, 0.03, "bandpass", 1400 + Math.random() * 900, 4, 0.025);
    const end = t + roll + 0.06;
    this.ping(end, opening ? 95 : 120, 0.18, 0.28, 60);
    this.burst(end, 0.06, "bandpass", opening ? 900 : 1300, 2.5, opening ? 0.12 : 0.2);
    if (!opening) this.ping(end + 0.005, 1700, 0.09, 0.03);
  }

  /** The conductor bangs twice on the side panel: "twende!" */
  knock() {
    const t = this.ctx.currentTime;
    for (const dt of [0, 0.17]) {
      this.ping(t + dt, 140, 0.16, 0.3, 90);
      this.burst(t + dt, 0.05, "bandpass", 700, 2, 0.16);
      this.ping(t + dt, 410, 0.22, 0.03); // the panel ringing
    }
  }

  /** People boarding: the conductor knocks once the last one is in. */
  pickup() {
    this.knock();
  }

  /** A chip on the table. */
  bet() {
    const t = this.ctx.currentTime;
    this.burst(t, 0.025, "bandpass", 3200, 3, 0.16);
    this.ping(t, 2300, 0.05, 0.05);
    this.burst(t + 0.045, 0.02, "bandpass", 2800, 3, 0.08);
  }

  /** Countdown tick for the last seconds of betting. */
  tick(last: boolean) {
    const t = this.ctx.currentTime;
    this.ping(t, last ? 1320 : 990, 0.07, 0.06, undefined, "triangle");
  }

  /** Coins pouring out on a cash-out. */
  coin() {
    const t = this.ctx.currentTime;
    for (let i = 0; i < 9; i++) {
      const at = t + i * 0.045 + Math.random() * 0.02;
      const f = 2100 + Math.random() * 1500;
      // Coins ring at inharmonic partials.
      this.ping(at, f, 0.25, 0.05);
      this.ping(at, f * 2.76, 0.12, 0.018);
      this.burst(at, 0.015, "highpass", 5000, 0.7, 0.04);
    }
    this.ping(t + 0.42, 2637, 0.6, 0.06);
    this.ping(t + 0.42, 3951, 0.5, 0.03);
  }

  /** Impact: the hit, crumpling metal, glass going everywhere and debris scraping. */
  crash() {
    const t = this.ctx.currentTime;
    const e = this.engine;
    if (e) {
      // The engine dies with the hit; tyres and turbo go quiet.
      this.stalled = true;
      for (const g of [e.gain, e.clatter, e.turboGain, e.squealGain, e.squealNoise]) g.gain.setTargetAtTime(0.0001, t, 0.05);
      e.roadGain.gain.setTargetAtTime(0.0001, t, 0.6);
    }
    this.ping(t, 70, 0.7, 0.9, 32);
    this.burst(t, 0.35, "lowpass", 260, 0.8, 0.9, 0.001);
    for (let i = 0; i < 9; i++) {
      const at = t + Math.random() * 0.35;
      const f = this.burst(at, 0.12 + Math.random() * 0.2, "bandpass", 500 + Math.random() * 2200, 6 + Math.random() * 8, 0.18 + Math.random() * 0.2);
      f.frequency.exponentialRampToValueAtTime(300 + Math.random() * 500, at + 0.25);
    }
    for (let i = 0; i < 70; i++) {
      const at = t + 0.03 + Math.pow(Math.random(), 1.8) * 1.1;
      this.burst(at, 0.01 + Math.random() * 0.03, "highpass", 4500 + Math.random() * 4000, 1, 0.06 + Math.random() * 0.08);
      if (i % 5 === 0) this.ping(at, 3000 + Math.random() * 4000, 0.12, 0.02);
    }
    const scrape = this.burst(t + 0.25, 1.6, "bandpass", 1600, 3, 0.12, 0.05);
    scrape.frequency.linearRampToValueAtTime(700, t + 1.9);
  }

  dispose() {
    this.stopEngine();
    if (this.ambience) {
      window.clearInterval(this.ambience.timer);
      this.ambience.sources.forEach((s) => s.stop());
      this.ambience = null;
    }
    void this.ctx.close().catch(() => undefined);
  }
}
