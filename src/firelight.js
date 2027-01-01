// Firelight: every brazier throws a warm pool on the floor and sends up sparks, and the
// floor's few real lights move to the fires nearest the player. The number of lights never
// changes, so no shader is rebuilt and a floor costs the same as before.
import * as THREE from 'three';

export const FIRE_LIGHTS = 4;
export const LIGHT_POWER = 82;
const FADE = 4; // a light moving to another fire dims and returns in half a second
const SPARKS = 7; // per fire

// Which fires get the lights: the nearest to (x, z), with a little loyalty to the ones
// already lit so two fires at the same distance do not trade places.
export function nearestFires(fires, x, z, count, lit = []) {
  const score = (i) => Math.hypot(fires[i].x - x, fires[i].z - z) - (lit.includes(i) ? 2.5 : 0);
  return fires.map((_, i) => i).sort((a, b) => score(a) - score(b)).slice(0, count);
}

export function createFirelight({ group, fires, color, glowTex, first = [] }) {
  const lights = Array.from({ length: FIRE_LIGHTS }, () => {
    const light = new THREE.PointLight(color, 0, 25, 2);
    group.add(light);
    return { light, fire: -1, want: -1, level: 0 };
  });

  const place = (slot, i) => {
    slot.fire = i;
    const f = fires[i];
    if (f) slot.light.position.set(f.x, f.height + 1.5 * f.scale, f.z + 0.2);
  };
  first.slice(0, FIRE_LIGHTS).forEach((i, n) => { lights[n].want = i; place(lights[n], i); lights[n].level = 1; });

  // Warm pools on the floor, one draw call for all of them.
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, Math.max(1, fires.length));
  const matrix = new THREE.Matrix4();
  fires.forEach((f, i) => pools.setMatrixAt(i, matrix.makeScale(9 * f.scale, 1, 9 * f.scale).setPosition(f.x, 0.04, f.z)));
  pools.count = fires.length;
  pools.raycast = () => {};
  group.add(pools);

  // Sparks climbing off every fire, also one draw call.
  const total = fires.length * SPARKS;
  const positions = new Float32Array(Math.max(1, total) * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  sparkGeo.setDrawRange(0, total);
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    map: glowTex, color: 0xffb054, size: 0.14, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sparks.frustumCulled = false;
  sparks.raycast = () => {};
  group.add(sparks);

  function update(dt, time, focus) {
    if (focus && fires.length) {
      const wanted = nearestFires(fires, focus.x, focus.z, FIRE_LIGHTS, lights.map((s) => s.want));
      const free = wanted.filter((i) => !lights.some((s) => s.want === i));
      for (const s of lights) if (!wanted.includes(s.want)) s.want = free.length ? free.shift() : -1;
    }
    lights.forEach((s, n) => {
      if (s.fire !== s.want) {
        s.level = Math.max(0, s.level - dt * FADE);
        if (s.level === 0) place(s, s.want);
      } else if (s.fire >= 0) s.level = Math.min(1, s.level + dt * FADE);
      const phase = (fires[s.fire]?.phase || 0) + n;
      const flick = 0.86 + 0.16 * Math.sin(time * 11 + phase) + 0.08 * Math.sin(time * 23 + phase * 2.1);
      s.light.intensity = LIGHT_POWER * s.level * (0.82 + 0.24 * flick);
    });
    poolMat.opacity = 0.2 + 0.03 * Math.sin(time * 9) + 0.02 * Math.sin(time * 17);
    for (let i = 0; i < total; i++) {
      const f = fires[Math.floor(i / SPARKS)];
      const t = (time * (0.45 + (i % 3) * 0.12) + i * 0.381 + f.phase) % 1;
      positions[i * 3] = f.x + Math.sin(i * 2.4 + time * 1.7) * (0.25 + t * 0.35) * f.scale;
      positions[i * 3 + 1] = f.height + 0.7 * f.scale + t * 2.6;
      positions[i * 3 + 2] = f.z + Math.cos(i * 1.7 + time * 1.3) * (0.25 + t * 0.35) * f.scale;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  }

  return { update, lights, still: [pools, sparks] };
}
