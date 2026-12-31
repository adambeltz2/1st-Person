// Fully synthesized sound. No samples or network requests.
import { Music } from './music.js';
import { CUES } from './reload.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.volume = 0.7;
    this.ambienceLevel = 1;
    this.effectsLevel = 1;
    this.musicLevel = 0.6;
    this.musicDuck = 1;
    this.music = null;
    this.mood = 'calm';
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
    this.build(new AC());
    // The music is queued a little ahead, on a timer.
    this.musicTimer = setInterval(() => {
      if (this.ctx.state === 'running' && this.musicLevel > 0 && !this.muted) this.music.schedule(this.ctx.currentTime + 0.3);
    }, 100);
  }

  build(ctx) {
    this.ctx = ctx;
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

    // White noise, reused for every percussive sound.
    const len = Math.floor(this.ctx.sampleRate * 1.2);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    // A stone pit's echo, made from decaying noise.
    const tail = Math.floor(this.ctx.sampleRate * 2.2);
    const ir = this.ctx.createBuffer(2, tail, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < tail; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / tail, 3.2);
    }
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.5;
    this.reverb.connect(wet);
    wet.connect(this.sfx);

    // Gunfire is pushed into soft clipping so it has weight instead of beeping.
    this.drive = this.ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 2.6) * 0.72;
    this.drive.curve = curve;
    this.drive.oversample = '2x';
    this.drive.connect(this.sfx);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicLevel * this.musicDuck;
    this.musicGain.connect(this.master);
    this.music = new Music(this.ctx, this.musicGain, this.reverb, buf);
    this.music.setMood(this.mood);

    this.startAmbient();
  }

  setMood(mood) {
    this.mood = mood;
    this.music?.setMood(mood);
  }

  setMusicLevel(level) {
    this.musicLevel = level;
    this.applyMusicGain();
  }

  // Turned down while the game is paused.
  setMusicDuck(duck) {
    if (duck === this.musicDuck) return;
    this.musicDuck = duck;
    this.applyMusicGain();
  }

  applyMusicGain() {
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.musicLevel * this.musicDuck, this.ctx.currentTime, 0.08);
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

  // Stop the timers and close the audio context, so a recreated engine cannot double-play.
  dispose() {
    clearInterval(this.musicTimer);
    clearInterval(this.farTimer);
    this.musicTimer = null;
    this.farTimer = null;
    if (this.ctx && this.ctx.close) this.ctx.close();
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.ambienceGain = null;
    this.musicGain = null;
    this.reverb = null;
    this.drive = null;
    this.music = null;
    this.ambient = null;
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
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 0.4;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.022;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(bus);
    wind.start();
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.11;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 90;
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
    this.farTimer = setInterval(() => this.farSound(), 3500);
  }

  // Something heavy moving, a long way off in the pit.
  farSound() {
    if (!this.ctx || this.muted || this.ambienceLevel <= 0 || this.ctx.state !== 'running' || Math.random() > 0.55) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.05;
    const out = ctx.createGain();
    out.gain.value = 0.5 * this.ambienceLevel;
    out.connect(this.reverb);
    const kind = Math.floor(Math.random() * 3);
    if (kind === 0) {
      // A struck pipe or bell.
      const f = 140 + Math.random() * 200;
      for (const [ratio, g] of [[1, 0.09], [2.76, 0.04], [5.4, 0.02]]) this.tone({ freq: f * ratio, type: 'sine', dur: 2.2, gain: g, bus: out });
    } else if (kind === 1) {
      this.noise({ dur: 1.4, gain: 0.16, type: 'lowpass', freq: 260, endFreq: 60, attack: 0.02, bus: out });
    } else {
      // A distant howl.
      this.tone({ freq: 220 + Math.random() * 90, endFreq: 130, type: 'triangle', dur: 2.4, gain: 0.05, attack: 0.6, delay: t - ctx.currentTime, bus: out });
    }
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

  noise({ dur = 0.15, gain = 0.2, type = 'bandpass', freq = 1000, endFreq = null, q = 0.8, delay = 0, attack = 0.003, bus = null }) {
    if (!this.ctx || this.muted || document.hidden) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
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
    g.connect(bus || this.sfx);
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.03);
  }

  // A metal part hitting another: a tick of noise and two ringing partials.
  clack(delay = 0, pitch = 1, gain = 1, bus = null) {
    this.noise({ dur: 0.028, gain: 0.2 * gain, type: 'highpass', freq: 2600 * pitch, delay, attack: 0.001, bus });
    this.tone({ freq: 1870 * pitch, endFreq: 1500 * pitch, type: 'triangle', dur: 0.05, gain: 0.06 * gain, delay, attack: 0.001, bus });
    this.tone({ freq: 640 * pitch, endFreq: 420 * pitch, type: 'square', dur: 0.04, gain: 0.05 * gain, delay, attack: 0.001, bus });
    this.noise({ dur: 0.06, gain: 0.14 * gain, type: 'bandpass', freq: 750 * pitch, q: 2, delay, bus });
  }

  // Each gun: a sharp crack, a driven body, a chest thump and the pit's echo.
  shoot(type = 'pistol') {
    if (!this.ctx) return;
    const v = 0.95 + Math.random() * 0.1;
    const { drive, reverb } = this;
    const gun = {
      //        crack            body                         thump              echo
      pistol: { crack: 0.55, body: [0.75, 2600, 320, 0.17], thump: [0.8, 170, 46, 0.16], echo: [0.22, 1800, 0.12] },
      smg: { crack: 0.42, body: [0.55, 3400, 600, 0.085], thump: [0.45, 210, 75, 0.08], echo: [0.09, 2400, 0.07] },
      rifle: { crack: 0.62, body: [0.8, 2900, 280, 0.15], thump: [0.7, 160, 52, 0.13], echo: [0.18, 1600, 0.11] },
      shotgun: { crack: 0.5, body: [1.2, 1800, 110, 0.42], thump: [1.2, 130, 28, 0.42], echo: [0.5, 900, 0.3] },
      sniper: { crack: 0.9, body: [1.1, 3800, 130, 0.55], thump: [1.1, 140, 24, 0.6], echo: [0.75, 1300, 0.45] },
    }[type] || null;
    if (!gun) return;
    const [bodyGain, from, to, bodyDur] = gun.body;
    const [thumpGain, hi, lo, thumpDur] = gun.thump;
    const [echoGain, echoFreq, echoDur] = gun.echo;
    this.noise({ dur: 0.022, gain: gun.crack, type: 'highpass', freq: 3200 * v, attack: 0.0008, bus: drive });
    this.noise({ dur: bodyDur, gain: bodyGain, type: 'lowpass', freq: from * v, endFreq: to, q: 0.9, attack: 0.001, bus: drive });
    this.tone({ freq: hi * v, endFreq: lo, type: 'sine', dur: thumpDur, gain: thumpGain * 0.75, attack: 0.001, bus: drive });
    this.tone({ freq: hi * 2.1 * v, endFreq: lo, type: 'sawtooth', dur: bodyDur * 0.55, gain: bodyGain * 0.16, attack: 0.001, bus: drive });
    this.noise({ dur: echoDur, gain: echoGain, type: 'bandpass', freq: echoFreq * v, q: 0.6, bus: reverb });
    // The action working, after the blast.
    if (type === 'pistol') this.clack(0.085, 1.15, 0.6);
    else if (type === 'smg') this.clack(0.04, 1.35, 0.45);
    else if (type === 'rifle') this.clack(0.065, 0.95, 0.55);
    else if (type === 'shotgun') { this.clack(0.34, 0.6, 1.1); this.clack(0.47, 0.8, 1.1); }
    else {
      // Slap-back off the far wall, then the bolt.
      this.noise({ dur: 0.3, gain: 0.14, type: 'lowpass', freq: 900, endFreq: 200, delay: 0.24 });
      this.clack(0.42, 0.75, 0.9);
      this.clack(0.6, 0.95, 0.9);
    }
  }

  explosion() {
    this.noise({ dur: 0.7, gain: 0.55, type: 'lowpass', freq: 1200, endFreq: 90, q: 0.5 });
    this.tone({ freq: 95, endFreq: 22, type: 'sine', dur: 0.55, gain: 0.5 });
    this.tone({ freq: 180, endFreq: 40, type: 'sawtooth', dur: 0.3, gain: 0.16 });
  }

  // The beep of a lit keg.
  fuse() {
    this.onCue?.('fuse');
    this.tone({ freq: 1900, endFreq: 1500, type: 'square', dur: 0.06, gain: 0.07 });
  }

  // The player's own strike or throw.
  strike() {
    this.noise({ dur: 0.18, gain: 0.22, type: 'bandpass', freq: 500, endFreq: 2400, q: 1.1 });
  }

  // The whole reload is queued at once, on the same cues the animation follows.
  reloadStart(type = 'pistol', seconds = 1.5) {
    if (!this.ctx) return;
    this.reloadCancel();
    const bus = this.ctx.createGain();
    bus.connect(this.sfx);
    this.reloadBus = bus;
    const cue = CUES[type] || CUES.pistol;
    const at = (f) => f * seconds;
    this.noise({ dur: 0.12, gain: 0.08, type: 'bandpass', freq: 700, endFreq: 1500, bus });
    if (type === 'shotgun') {
      cue.shells.forEach((f, i) => {
        this.clack(at(f), 0.72 + i * 0.09, 0.9, bus);
        this.tone({ freq: 210 + i * 30, endFreq: 90, type: 'sine', dur: 0.09, gain: 0.22, delay: at(f), bus });
      });
    } else {
      this.clack(at(cue.out), 0.8, 0.8, bus);
      this.noise({ dur: 0.12, gain: 0.07, type: 'lowpass', freq: 500, delay: at(cue.out + 0.13), bus }); // the empty hits the floor
      this.clack(at(cue.in), 0.62, 1.3, bus);
      this.tone({ freq: 150, endFreq: 60, type: 'sine', dur: 0.12, gain: 0.36, delay: at(cue.in), bus });
      if (type === 'sniper') this.clack(at(cue.open + 0.05), 0.7, 1, bus);
    }
    if (cue.spin) {
      // A rising whirl while the gun spins.
      this.noise({ dur: at(0.2), gain: 0.1, type: 'bandpass', freq: 400, endFreq: 2600, q: 2.5, delay: at(cue.spin), attack: at(0.08), bus });
      for (let i = 0; i < 4; i++) this.tone({ freq: 320 + i * 120, type: 'triangle', dur: 0.05, gain: 0.04, delay: at(cue.spin + i * 0.05), bus });
    }
    this.clack(at(cue.rack), 0.7, 1.15, bus);
    this.clack(at(cue.rack + 0.05), 1.05, 1.2, bus);
  }

  // A swap or a restart cuts the reload short, and its remaining sounds with it.
  reloadCancel() {
    this.reloadBus?.disconnect();
    this.reloadBus = null;
  }

  reloadDone() {
    // A bright "ready" blip; the parts have already made their own noise.
    this.tone({ freq: 880, endFreq: 1320, type: 'triangle', dur: 0.08, gain: 0.07 });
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

  // Sad trombone for a death: wah, wah, waaaah.
  deathSting() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    let t = ctx.currentTime + 0.35;
    for (const [freq, dur, last] of [[233.1, 0.45, false], [220, 0.45, false], [207.7, 1.7, true]]) {
      const mute = ctx.createBiquadFilter(); // the "wah": the bell opens and closes
      mute.type = 'lowpass';
      mute.Q.value = 6;
      mute.frequency.setValueAtTime(280, t);
      mute.frequency.exponentialRampToValueAtTime(1500, t + 0.14);
      mute.frequency.exponentialRampToValueAtTime(320, t + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.05);
      gain.gain.setValueAtTime(0.3, t + dur * 0.7);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      mute.connect(gain);
      gain.connect(this.sfx);
      if (this.reverb) gain.connect(this.reverb);
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.detune.value = detune;
        osc.frequency.setValueAtTime(freq * 0.96, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.07);
        if (last) {
          // The long one wobbles and sags.
          osc.frequency.setValueAtTime(freq, t + 0.45);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.9, t + dur);
          const wobble = ctx.createOscillator();
          const depth = ctx.createGain();
          wobble.frequency.value = 5.5;
          depth.gain.setValueAtTime(0, t + 0.3);
          depth.gain.linearRampToValueAtTime(60, t + 0.7);
          wobble.connect(depth);
          depth.connect(osc.detune);
          wobble.start(t);
          wobble.stop(t + dur + 0.05);
        }
        osc.connect(mute);
        osc.start(t);
        osc.stop(t + dur + 0.05);
      }
      t += dur + 0.06;
    }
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
    this.onCue?.('roar');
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
    this.onCue?.(urgent ? 'lastFive' : 'lastBell');
    this.tone({ freq: urgent ? 1560 : 1040, endFreq: urgent ? 1400 : 940, type: 'square', dur: 0.045, gain: urgent ? 0.09 : 0.065 });
  }

  // A brighter chime for a better grade.
  clockChime(grade) {
    const notes = grade === 'swift' ? [880, 1109, 1319, 1760] : grade === 'steady' ? [880, 1109, 1319] : [660, 880];
    notes.forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.55, gain: 0.11, delay: 0.45 + i * 0.11 }));
  }

  // Stone grinding shut, then a deep bell.
  gateSealed() {
    this.onCue?.('gateSealed');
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

  // Sigil powers (#312). Both sounds use the effects bus, so volume and mute apply.
  sigilPower(id = 'bell') {
    this.onCue?.('sigilPower');
    if (id === 'hare') {
      this.tone({ freq: 520, endFreq: 1040, type: 'triangle', dur: 0.22, gain: 0.12, attack: 0.01 });
      this.tone({ freq: 780, endFreq: 1560, type: 'sine', dur: 0.18, gain: 0.06, delay: 0.05 });
    } else {
      this.tone({ freq: 392, endFreq: 196, type: 'sine', dur: 0.6, gain: 0.16, attack: 0.01 });
      this.tone({ freq: 784, endFreq: 392, type: 'triangle', dur: 0.5, gain: 0.07, attack: 0.01 });
      this.noise({ dur: 0.25, gain: 0.1, type: 'lowpass', freq: 900, endFreq: 200, q: 0.7 });
    }
  }

  sigilReady() {
    this.onCue?.('sigilReady');
    this.tone({ freq: 880, type: 'triangle', dur: 0.12, gain: 0.07 });
    this.tone({ freq: 1320, type: 'sine', dur: 0.18, gain: 0.05, delay: 0.09 });
  }
}
