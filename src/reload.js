// Reload animations. Each gun type has its own routine, and CUES lists the moments
// (as fractions of the reload) that audio.js plays sounds on, so the two stay in step.

export const CUES = {
  pistol: { out: 0.14, in: 0.52, spin: 0.62, rack: 0.87 },
  smg: { out: 0.14, in: 0.54, spin: 0.62, rack: 0.86 },
  rifle: { out: 0.15, in: 0.55, rack: 0.76 },
  sniper: { open: 0.08, out: 0.22, in: 0.55, rack: 0.76 },
  shotgun: { shells: [0.16, 0.31, 0.46], spin: 0.6, rack: 0.84 },
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
// 0 to 1 between a and b.
const ramp = (t, a, b) => smooth((t - a) / (b - a));
// Up to 1 between a and b, and back to 0 between c and d.
const hold = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));
// A quick there-and-back centred on `at`.
const jab = (t, at, width = 0.05) => Math.max(0, 1 - Math.abs(t - at) / width);

// Pose the parts of a first-person gun for reload progress t (0 to 1; 0 is at rest).
// Returns how the whole model should move on top of its usual place.
// With `reduced` (system reduce motion) the gun only dips: no rolls, spins or thrown parts.
export function poseReload(model, type, t, reduced = false) {
  const rig = model.userData.rig;
  const body = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  if (!rig) return body;
  const { gun, mag, action, off, shell } = rig;
  for (const part of [gun.spin, mag, action, off, shell]) {
    if (!part) continue;
    part.position.copy(part.userData.home);
    part.rotation.set(0, 0, 0);
  }
  if (mag) mag.visible = true;
  if (shell) shell.visible = false;
  if (t <= 0 || t >= 1) return body;
  if (reduced) {
    body.y -= hold(t, 0, 0.12, 0.86, 1) * 0.05;
    return body;
  }
  const cue = CUES[type] || CUES.pistol;

  // Bring the gun up and roll it over so the work can be seen.
  const up = hold(t, 0, 0.12, 0.86, 1);
  body.x -= up * 0.14;
  body.y += up * 0.085;
  body.rz += up * 0.42;
  body.ry += up * 0.32;
  body.rx += up * 0.12;

  if (type === 'shotgun') {
    // Thumb shells in one at a time, then flip the whole gun round to close it.
    if (off) {
      const away = hold(t, 0.04, 0.12, 0.54, 0.62);
      off.position.x -= away * 0.02;
      off.position.y -= away * 0.11;
      off.position.z += away * 0.3;
    }
    for (const at of cue.shells) {
      const feed = hold(t, at - 0.1, at - 0.02, at, at + 0.04);
      if (shell && t > at - 0.1 && t < at + 0.01) {
        shell.visible = true;
        const k = ramp(t, at - 0.1, at);
        shell.position.set(shell.userData.home.x, shell.userData.home.y - (1 - k) * 0.22, shell.userData.home.z + (1 - k) * 0.1);
        if (off) { off.position.y -= (1 - k) * 0.14; off.position.z -= feed * 0.04; }
      }
      body.y += jab(t, at) * 0.02;
      body.rx += jab(t, at) * 0.05;
    }
    const flip = ramp(t, cue.spin, cue.spin + 0.2);
    gun.spin.rotation.x = -flip * Math.PI * 2;
    body.y += Math.sin(flip * Math.PI) * 0.05;
    if (action) action.position.z += hold(t, cue.rack - 0.04, cue.rack, cue.rack + 0.02, cue.rack + 0.07) * 0.13;
    body.z += jab(t, cue.rack + 0.03) * 0.06;
    return body;
  }

  // Magazine guns: drop the empty, fetch a full one, slam it home.
  const dropped = ramp(t, cue.out, cue.out + 0.14);
  const fetched = ramp(t, cue.in - 0.2, cue.in);
  if (mag) {
    if (t < cue.out + 0.16) {
      // The empty falls away, tumbling.
      mag.position.y -= dropped * dropped * 0.75;
      mag.position.x -= dropped * 0.08;
      mag.rotation.x = dropped * 2.4;
    } else if (t < cue.in) {
      mag.position.y -= (1 - fetched) * 0.55 + 0.06 * (1 - ramp(t, cue.in - 0.04, cue.in));
      mag.position.x -= (1 - fetched) * 0.16;
      mag.visible = t > cue.in - 0.2;
    }
  }
  if (off) {
    const reach = hold(t, 0.02, cue.out, cue.in, cue.in + 0.1);
    off.position.y -= reach * 0.1;
    if (t > cue.out && t < cue.in) off.position.y -= (1 - fetched) * 0.5;
    if (t > cue.out && t < cue.in) off.position.x -= (1 - fetched) * 0.14;
  }
  // The slap.
  body.y += jab(t, cue.in + 0.01) * 0.055;
  body.rx += jab(t, cue.in + 0.01) * 0.12;

  if (type === 'pistol') {
    // Spin it on the trigger finger.
    const spin = ramp(t, cue.spin, cue.spin + 0.21);
    gun.spin.rotation.x = -spin * Math.PI * 4;
    if (off) off.position.y -= hold(t, cue.spin - 0.04, cue.spin, cue.spin + 0.2, cue.spin + 0.24) * 0.32;
  } else if (type === 'smg') {
    // Toss it up in a barrel roll.
    const spin = ramp(t, cue.spin, cue.spin + 0.2);
    gun.spin.rotation.z = spin * Math.PI * 2;
    body.y += Math.sin(spin * Math.PI) * 0.09;
    if (off) off.position.y -= hold(t, cue.spin - 0.04, cue.spin, cue.spin + 0.18, cue.spin + 0.22) * 0.3;
  }

  const pull = hold(t, cue.rack - 0.06, cue.rack, cue.rack + 0.02, cue.rack + 0.07);
  if (action) action.position.z += pull * (type === 'sniper' ? 0.15 : 0.085);
  if (type === 'sniper') {
    // Work the bolt: open at the start, run it home at the end.
    if (action) action.position.z += hold(t, cue.open, cue.open + 0.07, cue.in, cue.rack) * 0.11;
    body.rz += hold(t, cue.rack - 0.1, cue.rack - 0.04, cue.rack + 0.06, cue.rack + 0.14) * 0.3;
  }
  if (type === 'rifle') body.rz -= hold(t, cue.rack - 0.1, cue.rack - 0.03, cue.rack + 0.03, cue.rack + 0.1) * 0.6;
  body.z += jab(t, cue.rack + 0.03) * 0.055;
  return body;
}
