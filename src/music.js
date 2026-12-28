// The soundtrack: techno made on the fly, so there are no audio files. It follows the
// game through four moods and adds instruments as things get worse.
//   calm    the title screen and prep room: pads, arpeggio and a light beat
//   explore a floor with nothing awake yet: kick and galloping bass
//   fight   the full kit and the riff
//   boss    faster and harder, with a siren over it

const BPM = { calm: 135, explore: 158, fight: 174, boss: 188 };
// Bass roots per bar (A minor, F, G, E) and the notes of each chord above them.
const ROOTS = [55, 43.65, 49, 41.2];
const CHORDS = [[0, 3, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12], [0, 4, 7, 10]];
// Galloping sixteenths; the kick takes the first of each beat.
const BASS_LINE = [null, 0, 0, 12, null, 0, 12, 0, null, 0, 0, 12, null, 7, 10, 12];
// The hook: two bars of a riff, in semitones above the bar's root (null is a rest).
const RIFF = [12, null, 12, 15, null, 12, 19, null, 17, null, 15, null, 12, 15, 17, null,
  12, null, 12, 15, null, 19, 22, null, 24, null, 22, 19, null, 17, 15, 19];
const hz = (root, semi) => root * Math.pow(2, semi / 12);

export class Music {
  constructor(ctx, out, reverb, noise) {
    this.ctx = ctx;
    this.noiseBuffer = noise;
    this.mood = 'calm';
    this.step = 0;
    this.next = ctx.currentTime + 0.1;
    this.out = ctx.createGain();
    this.out.gain.value = 0.8;
    this.out.connect(out);
    // Everything except the drums ducks on each kick: the pumping feel.
    this.duck = ctx.createGain();
    this.duck.connect(this.out);
    // Bass, riff and stabs are overdriven for bite.
    this.grit = ctx.createWaveShaper();
    const curve = new Float32Array(512);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 6) * 0.5;
    this.grit.curve = curve;
    this.grit.oversample = '2x';
    const tame = ctx.createBiquadFilter();
    tame.type = 'lowpass';
    tame.frequency.value = 6500;
    this.grit.connect(tame);
    tame.connect(this.duck);
    // The kick has its own, clipped harder, so it punches through everything.
    this.punch = ctx.createWaveShaper();
    const hit = new Float32Array(512);
    for (let i = 0; i < hit.length; i++) hit[i] = Math.tanh(((i / (hit.length - 1)) * 2 - 1) * 5) * 0.62;
    this.punch.curve = hit;
    this.punch.oversample = '2x';
    const thick = ctx.createBiquadFilter();
    thick.type = 'lowpass';
    thick.frequency.value = 3200;
    this.punch.connect(thick);
    thick.connect(this.out);
    this.space = ctx.createGain();
    this.space.gain.value = 0.35;
    this.space.connect(reverb);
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

  voice(type, freq, t, dur, gain, { to = null, cutoff = 0, cutoffTo = 0, q = 1, attack = 0.005, bus = this.duck, wet = false, detune = 0 } = {}) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = q;
      f.frequency.setValueAtTime(cutoff, t);
      if (cutoffTo) f.frequency.exponentialRampToValueAtTime(cutoffTo, t + dur);
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(bus);
    if (wet) g.connect(this.space);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  hiss(t, dur, gain, freq, type = 'highpass', wet = false) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 10000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain * 0.45, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(soft);
    soft.connect(g);
    g.connect(this.out);
    if (wet) g.connect(this.space);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  snare(t, gain) {
    this.hiss(t, 0.16, gain, 1900, 'bandpass', true);
    this.voice('triangle', 240, t, 0.1, gain * 0.9, { to: 140, bus: this.out, attack: 0.002 });
  }

  kick(t, gain, hard) {
    this.voice('sine', hard ? 230 : 160, t, 0.24, gain * (hard ? 1.5 : 1), { to: 45, bus: hard ? this.punch : this.out, attack: 0.002 });
    if (hard) {
      this.voice('triangle', 420, t, 0.05, gain * 0.6, { to: 70, bus: this.punch, attack: 0.002 });
      this.voice('sine', 58, t + 0.09, 0.16, gain * 0.5, { to: 36, bus: this.punch, attack: 0.03 });
    }
    this.duck.gain.setTargetAtTime(0.25, t, 0.005);
    this.duck.gain.setTargetAtTime(1, t + 0.05, 0.05);
  }

  play(step, t) {
    const s = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const phrase = Math.floor(step / 64); // 0..3: the arrangement changes every four bars
    const root = ROOTS[bar];
    const chord = CHORDS[bar];
    const { mood } = this;
    const loud = mood === 'fight' || mood === 'boss';
    const beat = 60 / BPM[mood];

    // Slow pad, once a bar.
    if (s === 0) {
      for (const semi of chord.slice(0, 3)) {
        this.voice('sawtooth', hz(root * 4, semi), t, beat * 4.1, mood === 'calm' ? 0.035 : 0.022, { cutoff: 700, cutoffTo: 1600, attack: 0.5, wet: true, detune: -7 });
        this.voice('sawtooth', hz(root * 4, semi), t, beat * 4.1, mood === 'calm' ? 0.035 : 0.022, { cutoff: 700, cutoffTo: 1600, attack: 0.5, wet: true, detune: 7 });
      }
    }
    // Arpeggio, its filter opening over each phrase.
    if (mood === 'calm' ? s % 4 === 2 : loud ? s % 2 === 0 || phrase % 2 === 1 : s % 4 === 3) {
      const note = chord[(step * 3) % chord.length] + (s % 8 >= 4 ? 12 : 0);
      const open = 600 + 2600 * ((step % 64) / 64);
      this.voice('square', hz(root * 8, note), t, beat * 0.22, mood === 'calm' ? 0.022 : 0.03, { cutoff: open, q: 6, wet: true });
    }
    if (mood === 'calm') {
      // Still moving between floors: a light kick and a ticking hat.
      if (s % 8 === 0) this.kick(t, 0.28, false);
      if (s % 4 === 2) this.hiss(t, 0.04, 0.05, 7000);
      return;
    }

    if (s % 4 === 0) this.kick(t, mood === 'explore' ? 0.6 : mood === 'boss' ? 1 : 0.9, mood !== 'explore');
    // Extra kicks push into the next bar.
    if (loud && (s === 14 || (mood === 'boss' && (s === 7 || s === 15)))) this.kick(t, 0.55, true);

    // The driving bass.
    const note = BASS_LINE[s];
    if (note !== null) {
      this.voice('sawtooth', hz(root, note), t, beat * 0.24, loud ? 0.3 : 0.2, { cutoff: mood === 'boss' ? 2400 : loud ? 1700 : 900, cutoffTo: 160, q: 8, bus: loud ? this.grit : this.duck });
      this.voice('square', hz(root, note) / 2, t, beat * 0.22, 0.12, { cutoff: 240 });
    }
    if (mood === 'explore') {
      if (s % 4 === 2) this.hiss(t, 0.08, 0.1, 7500);
      if (s === 12) this.snare(t, 0.12);
      return;
    }

    if (s % 4 === 2) this.hiss(t, 0.13, 0.17, 7500);
    else if (s % 2 === 1) this.hiss(t, 0.025, 0.05, 8500);
    if (s === 4 || s === 12) this.snare(t, mood === 'boss' ? 0.34 : 0.28);

    // The riff, doubled and detuned so it sounds wide. It drops out every fourth phrase for air.
    const riff = RIFF[(step % 32)];
    if (riff !== null && phrase !== 3) {
      for (const detune of [-12, 12]) this.voice('sawtooth', hz(root * 4, riff), t, beat * 0.42, 0.085, { cutoff: 4200, cutoffTo: 900, q: 5, detune, bus: this.grit, wet: detune > 0 });
    }
    // Off-beat stabs carry that fourth phrase, and join the riff in the third.
    if (phrase >= 2 && (s === 3 || s === 6 || s === 11 || s === 14)) {
      for (const semi of chord.slice(0, 3)) this.voice('sawtooth', hz(root * 8, semi), t, beat * 0.22, 0.05, { cutoff: 4200, cutoffTo: 600, q: 3, bus: this.grit, wet: true });
    }
    // Snare roll into the next four bars.
    if (bar === 3 && s >= 8 && (s >= 12 || s % 2 === 0)) this.snare(t, 0.08 + (s - 8) * 0.025);

    if (mood === 'boss') {
      if (s % 8 === 0) this.voice('sawtooth', hz(root * 8, bar % 2 ? 13 : 12), t, beat * 1.9, 0.045, { to: hz(root * 8, bar % 2 ? 6 : 7), cutoff: 2600, q: 4, wet: true });
    }
  }
}
