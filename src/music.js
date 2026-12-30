// The soundtrack: industrial metal made on the fly, so there are no audio files. Drums
// and a distorted guitar, in five moods.
//   calm    the title screen and prep room: a heavy half-time stomp
//   explore a floor with nothing awake yet: palm-muted chugs and a steady beat
//   fight   the full kit at speed with the riff
//   boss    faster still, with double kick drum
//   last    the Ash Clock is nearly out: everything at once, under a tolling bell

const BPM = { calm: 140, explore: 160, fight: 180, boss: 196, last: 210 };

export const LAST_SECONDS = 15;
// True when a running Ash Clock is nearly out.
export const clockRunningOut = (clock, waveInProgress) => !!(waveInProgress && clock && clock.active && clock.limit && !clock.sealed
  && clock.left > 0 && clock.left <= LAST_SECONDS);
const E = 41.2; // the guitar's low string, tuned down
// Riffs in semitones above E, a bar of sixteenths each. A number is a palm-muted chug,
// [n, len] a chord left ringing for `len` sixteenths, null a rest.
const RIFFS = [
  [0, 0, null, 0, 0, null, [1, 2], null, 0, 0, null, 0, [3, 2], null, [1, 2], null],
  [0, 0, null, 0, 0, null, [6, 2], null, 0, 0, null, 0, [5, 2], null, [3, 2], null],
  [0, 0, 0, null, [1, 1], 0, 0, 0, [3, 1], 0, 0, 0, [1, 1], 0, [6, 2], null],
  [[0, 4], null, null, null, [1, 4], null, null, null, [6, 4], null, null, null, [5, 2], null, [1, 2], null],
];
const hz = (semi) => E * Math.pow(2, semi / 12);

function distortion(ctx, amount, level) {
  const node = ctx.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * amount) * level;
  node.curve = curve;
  node.oversample = '4x';
  return node;
}

function filter(ctx, type, frequency, q = 0.7, gain = 0) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  f.gain.value = gain;
  return f;
}

const chain = (...nodes) => nodes.reduce((a, b) => (a.connect(b), b));

export class Music {
  constructor(ctx, out, reverb, noise) {
    this.ctx = ctx;
    this.noiseBuffer = noise;
    this.mood = 'calm';
    this.step = 0;
    this.next = ctx.currentTime + 0.1;
    this.out = ctx.createGain();
    this.out.gain.value = 0.75;
    this.out.connect(out);
    // The guitar: tightened, driven hard, then shaped like a speaker cabinet.
    this.guitar = ctx.createGain();
    chain(this.guitar, filter(ctx, 'highpass', 70), distortion(ctx, 28, 0.34), filter(ctx, 'peaking', 750, 0.8, -5),
      filter(ctx, 'peaking', 1900, 0.9, 6), filter(ctx, 'lowpass', 4800, 0.8), filter(ctx, 'lowpass', 6500), this.out);
    // The drums get their own crunch.
    this.drums = ctx.createGain();
    chain(this.drums, distortion(ctx, 2.6, 0.8), this.out);
    this.room = ctx.createGain();
    this.room.gain.value = 0.22;
    this.room.connect(reverb);
  }

  setMood(mood) {
    if (BPM[mood]) this.mood = mood;
  }

  // Queue every note that starts before `until`.
  schedule(until) {
    // After a pause, pick up from now instead of playing the backlog at once.
    if (this.next < this.ctx.currentTime - 0.2) this.next = this.ctx.currentTime + 0.05;
    while (this.next < until) {
      this.play(this.step, this.next);
      this.next += 60 / BPM[this.mood] / 4;
      this.step = (this.step + 1) % 256;
    }
  }

  // An oscillator or a burst of noise with a sharp attack and a decay.
  hit(t, dur, gain, bus, { type = null, freq = 100, to = null, pass = 'highpass', cut = 1000, q = 0.7, room = false, attack = 0.002, sustain = 0 } = {}) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    if (sustain) g.gain.setValueAtTime(gain, t + sustain);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let source;
    if (type) {
      source = ctx.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(freq, t);
      if (to) source.frequency.exponentialRampToValueAtTime(to, t + Math.min(dur, 0.07));
      source.connect(g);
    } else {
      source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      chain(source, filter(ctx, pass, cut, q), g);
    }
    g.connect(bus);
    if (room) g.connect(this.room);
    source.start(t);
    source.stop(t + dur + 0.05);
  }

  kick(t, gain = 1) {
    this.hit(t, 0.16, gain, this.drums, { type: 'sine', freq: 190, to: 48 });
    this.hit(t, 0.018, gain * 0.5, this.drums, { pass: 'bandpass', cut: 3200, attack: 0.001 }); // beater click
  }

  snare(t, gain = 0.8) {
    this.hit(t, 0.19, gain, this.drums, { pass: 'bandpass', cut: 2100, q: 0.5, room: true });
    this.hit(t, 0.12, gain * 0.8, this.drums, { type: 'triangle', freq: 260, to: 170, room: true });
    this.hit(t, 0.05, gain * 0.6, this.drums, { cut: 5000 });
  }

  tom(t, pitch) {
    this.hit(t, 0.22, 0.75, this.drums, { type: 'sine', freq: pitch * 1.8, to: pitch, room: true });
  }

  cymbal(t, dur, gain, cut = 6000) {
    this.hit(t, dur, gain, this.out, { cut });
    for (const f of [3010, 4170, 5320]) this.hit(t, dur * 0.6, gain * 0.12, this.out, { type: 'square', freq: f });
  }

  // A power chord: root, fifth and octave, plus a bass note under it.
  chord(semi, t, dur, open) {
    for (const [interval, detune] of [[0, 1], [7, 1.004], [12, 0.996]]) {
      this.hit(t, dur, open ? 0.3 : 0.4, this.guitar, { type: 'sawtooth', freq: hz(semi + 12 + interval) * detune, sustain: dur * (open ? 0.7 : 0.35), attack: 0.004 });
    }
    this.hit(t, dur, 0.32, this.out, { type: 'sawtooth', freq: hz(semi), sustain: dur * 0.6, attack: 0.004 });
  }

  play(step, t) {
    const s = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const phrase = Math.floor(step / 64); // 0..3: the riff changes every four bars
    const { mood } = this;
    const sixteenth = 60 / BPM[mood] / 4;

    if (mood === 'calm') {
      if (s === 0 || s === 10) this.kick(t, 0.8);
      if (s === 8) this.snare(t, 0.6);
      if (s % 4 === 0) this.cymbal(t, 0.06, 0.05, 8000);
      if (s === 0) this.chord(bar === 3 ? 1 : 0, t, sixteenth * 7, true);
      return;
    }

    // The riff. The guitar plays it in every mood but calm; boss fights start on the busiest one.
    const heavy = mood === 'boss' || mood === 'last';
    const riff = RIFFS[(heavy ? phrase + 2 : phrase) % RIFFS.length];
    if (mood === 'last' && s % 8 === 0) {
      // The bell: a low toll with a clashing partial, above the band.
      for (const [f, g] of [[220, 0.22], [523, 0.09]]) this.hit(t, sixteenth * 7, g, this.out, { type: 'sine', freq: f, room: true });
    }
    const note = riff[s];
    if (Array.isArray(note)) this.chord(note[0], t, sixteenth * note[1] * 1.1, true);
    else if (note !== null) this.chord(note, t, sixteenth * 0.85, false);

    if (mood === 'explore') {
      if (s % 8 === 0 || s === 10) this.kick(t, 0.8);
      if (s === 4 || s === 12) this.snare(t, 0.55);
      if (s % 2 === 0) this.cymbal(t, 0.04, 0.05, 8000);
      return;
    }

    const fill = bar === 3 && s >= 12;
    if (heavy) {
      // Double kick under everything.
      if (s !== 4 && s !== 12) this.kick(t, s % 4 === 0 ? 1 : 0.7);
      if (s % 4 === 2 && !fill) this.snare(t, 0.55);
    } else if (s === 0 || s === 2 || s === 7 || s === 8 || s === 10) {
      this.kick(t, s === 0 || s === 8 ? 1 : 0.8);
    }
    if (!fill && (s === 4 || s === 12)) this.snare(t, 0.95);
    if (fill) {
      // Down the toms into the next four bars.
      this.tom(t, [190, 150, 115, 85][s - 12]);
      this.snare(t + sixteenth / 2, 0.45);
    }
    if (s === 0 && bar === 0) this.cymbal(t, 1.1, 0.22, 4000);
    else if (s % 2 === 0) this.cymbal(t, s % 4 === 0 ? 0.14 : 0.07, s % 4 === 0 ? 0.11 : 0.07, 7000);
  }
}
