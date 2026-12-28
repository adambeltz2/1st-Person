// Fully synthesized sound. No samples or network requests.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.volume = 0.7;
    this.ambienceLevel = 1;
    this.effectsLevel = 1;
    this.sfx = null;
    this.noiseBuffer = null;
    this.ambient = null;
    this._lastStep = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 22;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);

    // Effects and ambience have their own levels under the master volume.
    this.sfx = this.ctx.createGain();
    this.sfx.gain.value = this.effectsLevel;
    this.sfx.connect(this.master);
    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = this.ambienceLevel;
    this.ambienceGain.connect(this.master);

    // One second of white noise, reused for every percussive sound.
    const len = Math.floor(this.ctx.sampleRate * 1.2);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    this.startAmbient();
  }

  // Hidden tabs keep audio nodes running in most browsers, so the drone would play on
  // in the background. Pause the whole context while the tab is hidden.
  suspend() {
    if (!this.ctx) return;
    if (this.ctx.state === 'running' && this.ctx.suspend) this.ctx.suspend();
  }

  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
  }

  setLevels(ambience, effects) {
    this.ambienceLevel = ambience;
    this.effectsLevel = effects;
    if (!this.sfx) return;
    this.ambienceGain.gain.setTargetAtTime(ambience, this.ctx.currentTime, 0.03);
    this.sfx.gain.setTargetAtTime(effects, this.ctx.currentTime, 0.03);
  }

  startAmbient() {
    if (!this.ctx || this.ambient) return;
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0.0001;
    bus.gain.setTargetAtTime(1, ctx.currentTime, 2.2);
    bus.connect(this.ambienceGain);

    // Low, uneasy drone.
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 190;
    droneFilter.Q.value = 2;
    droneFilter.connect(bus);
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.075;
    droneGain.connect(droneFilter);
    const freqs = [36.7, 55.0, 73.6, 110.3];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (i - 1.5) * 7;
      const g = ctx.createGain();
      g.gain.value = i === 3 ? 0.18 : 0.45;
      osc.connect(g);
      g.connect(droneGain);
      osc.start();
    });
    // Slow filter sweep makes the drone breathe.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 80;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start();

    // Wasteland wind: filtered noise with a wandering bandpass.
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.7;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.055;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(bus);
    wind.start();
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.11;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 190;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    // A distant, slow pulse gives the arena a heartbeat.
    const pulse = ctx.createOscillator();
    pulse.type = 'sine';
    pulse.frequency.value = 47;
    const pulseGain = ctx.createGain();
    pulseGain.gain.value = 0.0;
    pulse.connect(pulseGain);
    pulseGain.connect(bus);
    const pulseLfo = ctx.createOscillator();
    pulseLfo.type = 'sine';
    pulseLfo.frequency.value = 0.72;
    const pulseDepth = ctx.createGain();
    pulseDepth.gain.value = 0.06;
    pulseLfo.connect(pulseDepth);
    pulseDepth.connect(pulseGain.gain);
    pulse.start();
    pulseLfo.start();

    this.ambient = bus;
  }

  tone({ freq = 440, endFreq = null, type = 'sine', dur = 0.15, gain = 0.15, delay = 0, attack = 0.004, bus = null }) {
    if (!this.ctx || this.muted || document.hidden) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(10, endFreq), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bus || this.sfx);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise({ dur = 0.15, gain = 0.2, type = 'bandpass', freq = 1000, endFreq = null, q = 0.8, delay = 0, attack = 0.003 }) {
    if (!this.ctx || this.muted || document.hidden) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfx);
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.03);
  }

  shoot(type = 'pistol') {
    if (!this.ctx) return;
    const detune = 0.94 + Math.random() * 0.12;
    switch (type) {
      case 'smg':
        this.noise({ dur: 0.065, gain: 0.17, type: 'bandpass', freq: 1900 * detune, endFreq: 700, q: 0.7 });
        this.tone({ freq: 240 * detune, endFreq: 85, type: 'square', dur: 0.07, gain: 0.1 });
        break;
      case 'shotgun':
        this.noise({ dur: 0.3, gain: 0.42, type: 'lowpass', freq: 1900 * detune, endFreq: 280, q: 0.6 });
        this.tone({ freq: 120 * detune, endFreq: 34, type: 'sawtooth', dur: 0.24, gain: 0.34 });
        this.tone({ freq: 58, endFreq: 28, type: 'sine', dur: 0.3, gain: 0.3 });
        break;
      case 'rifle':
        this.noise({ dur: 0.11, gain: 0.25, type: 'bandpass', freq: 1300 * detune, endFreq: 380, q: 0.6 });
        this.tone({ freq: 185 * detune, endFreq: 55, type: 'sawtooth', dur: 0.1, gain: 0.2 });
        break;
      case 'sniper':
        this.noise({ dur: 0.46, gain: 0.46, type: 'lowpass', freq: 3600, endFreq: 220, q: 0.5 });
        this.tone({ freq: 105 * detune, endFreq: 27, type: 'sawtooth', dur: 0.42, gain: 0.36 });
        this.tone({ freq: 1900, endFreq: 240, type: 'triangle', dur: 0.12, gain: 0.09 });
        break;
      default:
        this.noise({ dur: 0.14, gain: 0.27, type: 'highpass', freq: 520, endFreq: 1900, q: 0.5 });
        this.tone({ freq: 190 * detune, endFreq: 48, type: 'square', dur: 0.11, gain: 0.2 });
        this.tone({ freq: 72, endFreq: 34, type: 'sine', dur: 0.16, gain: 0.25 });
    }
  }

  explosion() {
    this.noise({ dur: 0.7, gain: 0.55, type: 'lowpass', freq: 1200, endFreq: 90, q: 0.5 });
    this.tone({ freq: 95, endFreq: 22, type: 'sine', dur: 0.55, gain: 0.5 });
    this.tone({ freq: 180, endFreq: 40, type: 'sawtooth', dur: 0.3, gain: 0.16 });
  }

  // The beep of a lit keg.
  fuse() {
    this.tone({ freq: 1900, endFreq: 1500, type: 'square', dur: 0.06, gain: 0.07 });
  }

  // The player's own strike or throw.
  strike() {
    this.noise({ dur: 0.18, gain: 0.22, type: 'bandpass', freq: 500, endFreq: 2400, q: 1.1 });
  }

  reloadStart(type = 'pistol') {
    this.tone({ freq: 1350, endFreq: 760, type: 'square', dur: 0.045, gain: 0.06 });
    this.tone({ freq: 900, endFreq: 480, type: 'square', dur: 0.06, gain: 0.06, delay: 0.16 });
    if (type === 'shotgun' || type === 'sniper') {
      for (let i = 0; i < 3; i++) this.tone({ freq: 520 + i * 90, endFreq: 310, type: 'square', dur: 0.05, gain: 0.055, delay: 0.3 + i * 0.17 });
    }
  }

  reloadDone() {
    this.tone({ freq: 480, endFreq: 950, type: 'square', dur: 0.05, gain: 0.075 });
    this.noise({ dur: 0.08, gain: 0.12, type: 'bandpass', freq: 1500, q: 1.2, delay: 0.04 });
  }

  empty() {
    this.tone({ freq: 1300, endFreq: 900, type: 'square', dur: 0.035, gain: 0.06 });
    this.tone({ freq: 900, endFreq: 700, type: 'square', dur: 0.035, gain: 0.04, delay: 0.06 });
  }

  hit(crit = false) {
    this.tone({ freq: crit ? 1450 : 780, endFreq: crit ? 1050 : 520, type: crit ? 'triangle' : 'square', dur: crit ? 0.07 : 0.04, gain: crit ? 0.1 : 0.07 });
    if (crit) this.tone({ freq: 2200, endFreq: 1500, type: 'sine', dur: 0.05, gain: 0.06 });
  }

  kill() {
    this.tone({ freq: 330, endFreq: 90, type: 'sawtooth', dur: 0.22, gain: 0.16 });
    this.noise({ dur: 0.25, gain: 0.18, type: 'lowpass', freq: 700, endFreq: 160, q: 0.6 });
  }

  hurt() {
    this.tone({ freq: 165, endFreq: 62, type: 'sawtooth', dur: 0.22, gain: 0.28 });
    this.noise({ dur: 0.18, gain: 0.2, type: 'lowpass', freq: 480, q: 0.9 });
  }

  shieldBreak() {
    this.noise({ dur: 0.3, gain: 0.22, type: 'bandpass', freq: 2200, endFreq: 300, q: 2.2 });
    this.tone({ freq: 880, endFreq: 160, type: 'triangle', dur: 0.3, gain: 0.16 });
  }

  shieldRecharge() {
    this.tone({ freq: 300, endFreq: 720, type: 'sine', dur: 0.35, gain: 0.07 });
  }

  pickup(tier = 0) {
    const notes = [
      [660],
      [660, 880],
      [660, 880, 1040],
      [660, 880, 1100, 1320],
      [523, 659, 784, 1047, 1319, 1568],
    ][Math.min(4, tier)];
    notes.forEach((f, i) => {
      const delay = i * (tier >= 4 ? 0.075 : 0.06);
      this.tone({ freq: f, endFreq: f * 1.01, type: 'triangle', dur: tier >= 4 ? 0.42 : 0.18, gain: tier >= 4 ? 0.16 : 0.1, delay });
      this.tone({ freq: f * 2, type: 'sine', dur: 0.12, gain: 0.035, delay });
    });
    if (tier >= 4) {
      this.tone({ freq: 131, type: 'sawtooth', dur: 0.7, gain: 0.08, delay: 0.25 });
      this.tone({ freq: 196, type: 'sawtooth', dur: 0.7, gain: 0.06, delay: 0.25 });
    }
  }

  coin() {
    this.tone({ freq: 1750, endFreq: 2100, type: 'triangle', dur: 0.08, gain: 0.045 });
    this.tone({ freq: 2400, type: 'sine', dur: 0.1, gain: 0.035, delay: 0.04 });
  }

  heal() {
    this.tone({ freq: 420, endFreq: 760, type: 'sine', dur: 0.25, gain: 0.1 });
    this.tone({ freq: 620, endFreq: 980, type: 'sine', dur: 0.25, gain: 0.08, delay: 0.09 });
  }

  levelUp() {
    [440, 554, 659, 880, 1108].forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', dur: 0.34, gain: 0.12, delay: i * 0.085 });
      this.tone({ freq: f * 1.5, type: 'square', dur: 0.14, gain: 0.025, delay: i * 0.085 });
    });
    this.noise({ dur: 0.6, gain: 0.12, type: 'highpass', freq: 3200, delay: 0.05 });
  }

  waveStart() {
    [65, 98, 130].forEach((f, i) => {
      this.tone({ freq: f, type: 'sawtooth', dur: 1.1, gain: 0.11, delay: i * 0.03, attack: 0.08 });
      this.tone({ freq: f * 1.5, type: 'triangle', dur: 0.9, gain: 0.05, delay: 0.1 + i * 0.03, attack: 0.06 });
    });
    this.noise({ dur: 0.9, gain: 0.1, type: 'lowpass', freq: 380, q: 0.7 });
  }

  bossRoar() {
    this.tone({ freq: 62, endFreq: 38, type: 'sawtooth', dur: 1.4, gain: 0.32, attack: 0.08 });
    this.tone({ freq: 93, endFreq: 54, type: 'square', dur: 1.2, gain: 0.13, attack: 0.12 });
    this.tone({ freq: 137, endFreq: 70, type: 'sawtooth', dur: 1.0, gain: 0.08, attack: 0.12 });
    this.noise({ dur: 1.2, gain: 0.25, type: 'lowpass', freq: 520, endFreq: 110, q: 1.4, attack: 0.1 });
  }

  enemyShoot() {
    this.tone({ freq: 380, endFreq: 120, type: 'sawtooth', dur: 0.16, gain: 0.09 });
    this.noise({ dur: 0.1, gain: 0.08, type: 'bandpass', freq: 900, q: 0.8 });
  }

  swing() {
    this.noise({ dur: 0.2, gain: 0.15, type: 'bandpass', freq: 420, endFreq: 1300, q: 1.2 });
  }

  slam() {
    this.noise({ dur: 0.4, gain: 0.36, type: 'lowpass', freq: 420, endFreq: 70, q: 0.7 });
    this.tone({ freq: 82, endFreq: 26, type: 'sine', dur: 0.4, gain: 0.36 });
  }

  step() {
    if (!this.ctx) return;
    const now = performance.now();
    if (now - this._lastStep < 260) return;
    this._lastStep = now;
    this.noise({ dur: 0.07, gain: 0.05, type: 'lowpass', freq: 240 + Math.random() * 80, q: 0.8 });
  }

  ui() {
    this.tone({ freq: 620, endFreq: 760, type: 'square', dur: 0.035, gain: 0.045 });
  }

  // Ash Clock cues. All go through the master gain, so volume and mute apply.
  clockTick(urgent = false) {
    this.tone({ freq: urgent ? 1560 : 1040, endFreq: urgent ? 1400 : 940, type: 'square', dur: 0.045, gain: urgent ? 0.09 : 0.065 });
  }

  // A brighter chime for a better grade.
  clockChime(grade) {
    const notes = grade === 'swift' ? [880, 1109, 1319, 1760] : grade === 'steady' ? [880, 1109, 1319] : [660, 880];
    notes.forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.55, gain: 0.11, delay: 0.45 + i * 0.11 }));
  }

  // Stone grinding shut, then a deep bell.
  gateSealed() {
    this.noise({ dur: 1.1, gain: 0.4, type: 'lowpass', freq: 600, endFreq: 70, q: 1.2, attack: 0.05 });
    [98, 147, 233].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 1.8, gain: 0.2 - i * 0.05, delay: 0.55, attack: 0.01 }));
  }

  waveClear() {
    [392, 523, 659, 784].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.4, gain: 0.1, delay: i * 0.09 }));
  }

  legendaryDrop() {
    // A low, unmistakable sting when orange light hits the ground.
    [196, 293.7, 392, 587.3].forEach((f, i) => this.tone({ freq: f, type: 'sawtooth', dur: 0.9, gain: 0.09, delay: i * 0.06, attack: 0.02 }));
    this.tone({ freq: 1174.7, type: 'triangle', dur: 0.7, gain: 0.08, delay: 0.25 });
    this.noise({ dur: 0.9, gain: 0.1, type: 'highpass', freq: 2800, delay: 0.1 });
  }
}
