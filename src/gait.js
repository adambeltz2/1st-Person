// How ordinary enemies carry themselves: they gather speed and lose it, keep a little room
// between one another and lean into a sidestep. Damage, top speed and attack timing are
// untouched. Bosses and rigs keep their own, deliberate movement.
export const GLIDE = 9;          // how fast speed and heading change, per second
export const LUNGE_GLIDE = 20;   // an attack that moves is quicker off the mark
export const ROOM = 1.15;        // wanted gap, as a share of the two radii together
export const LEAN_MAX = 0.11;    // radians of tilt into a sidestep

// Ease the enemy's velocity toward the wanted one.
export function glide(e, wantX, wantZ, rate, dt) {
  const k = 1 - Math.exp(-rate * dt);
  e.vx = (e.vx || 0) + (wantX - (e.vx || 0)) * k;
  e.vz = (e.vz || 0) + (wantZ - (e.vz || 0)) * k;
  return Math.hypot(e.vx, e.vz);
}

// The tilt for a velocity seen by a body facing `yaw`.
export const leanFor = (vx, vz, yaw) => Math.max(-LEAN_MAX, Math.min(LEAN_MAX, -(vx * Math.cos(yaw) - vz * Math.sin(yaw)) * 0.035));

const crowds = (e) => !e.dead && !e.spawning && !e.dummy && !e.info.boss && !e.info.rig && !e.info.prop && !(e.stun > 0);

// Nudge overlapping enemies apart. `moved` is called for each one that shifted.
export function spread(enemies, dt, moved = () => {}) {
  const share = Math.min(1, 6 * dt) / 2;
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (!crowds(a)) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (!crowds(b)) continue;
      let dx = b.x - a.x, dz = b.z - a.z;
      const gap = (a.radius + b.radius) * ROOM;
      const far2 = dx * dx + dz * dz;
      if (far2 >= gap * gap) continue;
      let far = Math.sqrt(far2);
      if (far < 0.001) { dx = Math.cos(i + j); dz = Math.sin(i + j); far = 1; } // on the same spot
      const push = (gap - Math.min(far, gap)) * share;
      a.x -= (dx / far) * push; a.z -= (dz / far) * push;
      b.x += (dx / far) * push; b.z += (dz / far) * push;
      moved(a);
      moved(b);
    }
  }
}
