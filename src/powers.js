// What a sigil power does that you can see: a ring going out from you, and a frost around
// the screen while enemies are frozen. The rules are here too, so `npm run check` can test them.
import * as THREE from 'three';

export const LEAP_TIME = 0.27;  // seconds of the lunge, about 6 metres at dash speed
export const LEAP_REACH = 7;    // metres: enemies this close are thrown back
export const LEAP_PUSH = 24;    // metres a second while being thrown
export const LEAP_PUSH_TIME = 0.25;
export const LEAP_STUN = 1.5;   // seconds before they act again (bosses: LEAP_BOSS_STUN)
export const LEAP_BOSS_STUN = 0.5;

// Throw back and stun what stands near the leap. Bosses hold their ground.
export function knockBack(enemies, x, z) {
  let hit = 0;
  for (const e of enemies) {
    if (e.dead || e.spawning || e.info.prop) continue;
    const dx = e.x - x, dz = e.z - z, far = Math.hypot(dx, dz);
    if (far > LEAP_REACH) continue;
    e.stun = e.info.boss ? LEAP_BOSS_STUN : LEAP_STUN;
    if (!e.info.boss) {
      if (e.dummy) e.home ||= { x: e.x, z: e.z };
      e.knock = { vx: (dx / (far || 1)) * LEAP_PUSH, vz: (dz / (far || 1)) * LEAP_PUSH, t: LEAP_PUSH_TIME };
    }
    hit++;
  }
  return hit;
}

export function createPowerFx(scene) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), material);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  ring.raycast = () => {};
  scene.add(ring);
  const frost = document.createElement('div');
  frost.id = 'frost';
  document.body.append(frost);
  let t = 1, reach = 1;

  return {
    ring(x, z, color, radius) {
      material.color.set(color);
      ring.position.set(x, 0.25, z);
      reach = radius;
      t = 0;
    },
    update(dt, frozen) {
      frost.classList.toggle('on', frozen);
      t = Math.min(1, t + dt / 0.6);
      ring.visible = t < 1;
      ring.scale.setScalar(0.5 + reach * (1 - (1 - t) * (1 - t)));
      material.opacity = 0.9 * (1 - t);
    },
  };
}
