// Pooled spark and dust particles, and the streaks left by shots.
import * as THREE from 'three';
import { randRange, clamp } from './render.js';

export function createEffects({
  scene, sparkTex, glowTex,
}) {
  const tracers = [];

  // ---------------------------------------------------------------------------
  // Pooled particles
  // ---------------------------------------------------------------------------
  class ParticlePool {
    constructor(sceneRef, max, material) {
      this.max = max;
      this.cursor = 0;
      this.pos = new Float32Array(max * 3);
      this.col = new Float32Array(max * 3);
      for (let i = 0; i < max; i++) {
        this.pos[i * 3 + 1] = -999;
        this.col[i * 3] = 0;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
      this.points = new THREE.Points(geo, material);
      this.points.frustumCulled = false;
      this.points.renderOrder = 4;
      sceneRef.add(this.points);
      this.data = Array.from({ length: max }, () => ({
        life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, r: 1, gc: 1, b: 1,
      }));
    }
    spawn(x, y, z, opts) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const d = this.data[i];
      d.life = d.maxLife = opts.life;
      d.vx = opts.vx; d.vy = opts.vy; d.vz = opts.vz;
      d.g = opts.g ?? -9; d.drag = opts.drag ?? 0.6;
      d.r = opts.r; d.gc = opts.g; d.b = opts.b;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.col[i * 3] = d.r; this.col[i * 3 + 1] = d.gc; this.col[i * 3 + 2] = d.b;
    }
    burst(origin, hex, count, opts = {}) {
      const c = new THREE.Color(hex);
      const speedMin = opts.speedMin ?? 1.5;
      const speedMax = opts.speedMax ?? 5;
      const lifeMin = opts.lifeMin ?? 0.25;
      const lifeMax = opts.lifeMax ?? 0.55;
      const spread = opts.spread ?? 1;
      for (let i = 0; i < count; i++) {
        const speed = randRange(speedMin, speedMax);
        let vx, vy, vz;
        if (opts.dir) {
          vx = opts.dir.x * speed + (Math.random() - 0.5) * spread * speed;
          vy = opts.dir.y * speed + (Math.random() - 0.25) * spread * speed + (opts.up ?? 0);
          vz = opts.dir.z * speed + (Math.random() - 0.5) * spread * speed;
        } else {
          const theta = Math.random() * Math.PI * 2;
          const z = Math.random() * 2 - 1;
          const rr = Math.sqrt(1 - z * z);
          vx = rr * Math.cos(theta) * speed;
          vy = Math.abs(rr * Math.sin(theta)) * speed * (opts.upBias ?? 0.6) + (opts.up ?? speed * 0.25);
          vz = rr * Math.sin(theta) * speed;
        }
        const shade = 0.75 + Math.random() * 0.5;
        this.spawn(origin.x + randRange(-0.08, 0.08), origin.y + randRange(-0.06, 0.06), origin.z + randRange(-0.08, 0.08), {
          life: randRange(lifeMin, lifeMax), vx, vy, vz, g: opts.gravity ?? -8, drag: opts.drag ?? 0.8,
          r: c.r * shade, g: c.g * shade, b: c.b * shade,
        });
      }
    }
    update(dt) {
      const p = this.pos, c = this.col;
      for (let i = 0; i < this.max; i++) {
        const d = this.data[i];
        if (d.life <= 0) continue;
        d.life -= dt;
        if (d.life <= 0) {
          p[i * 3 + 1] = -999;
          c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 0;
          continue;
        }
        const drag = Math.max(0, 1 - d.drag * dt);
        d.vx *= drag; d.vz *= drag; d.vy = d.vy * drag + d.g * dt;
        p[i * 3] += d.vx * dt; p[i * 3 + 1] += d.vy * dt; p[i * 3 + 2] += d.vz * dt;
        if (p[i * 3 + 1] < 0.03 && d.g < 0) { p[i * 3 + 1] = 0.03; d.vy *= -0.35; d.vx *= 0.5; d.vz *= 0.5; }
        const fade = clamp(d.life / d.maxLife, 0, 1);
        c[i * 3] = d.r * fade; c[i * 3 + 1] = d.gc * fade; c[i * 3 + 2] = d.b * fade;
      }
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
    reset() {
      for (let i = 0; i < this.max; i++) {
        this.data[i].life = 0;
        this.pos[i * 3 + 1] = -999;
        this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0;
      }
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
  }

  const sparks = new ParticlePool(scene, 520, new THREE.PointsMaterial({
    map: sparkTex, size: 0.17, vertexColors: true, transparent: true, opacity: 1, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false,
  }));

  const dust = new ParticlePool(scene, 360, new THREE.PointsMaterial({
    map: glowTex, size: 0.62, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.NormalBlending, sizeAttenuation: true, fog: false,
  }));

  // Hitscan streaks and lightning arcs.
  function spawnTracer(start, end, hex, opts = {}) {
    const life = opts.life ?? 0.055;
    const points = [];
    if (opts.jagged && start.distanceTo(end) > 1.2) {
      const segs = 5;
      for (let i = 0; i <= segs; i++) {
        const p = new THREE.Vector3().lerpVectors(start, end, i / segs);
        if (i > 0 && i < segs) {
          p.x += randRange(-0.45, 0.45);
          p.y += randRange(-0.35, 0.35);
          p.z += randRange(-0.45, 0.45);
        }
        points.push(p);
      }
    } else {
      points.push(start.clone(), end.clone());
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const opacity = opts.opacity ?? 0.85;
    const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    scene.add(line);
    tracers.push({ line, life, maxLife: life, opacity });
  }

  function updateTracers(dt) {
    for (let i = tracers.length - 1; i >= 0; i--) {
      const t = tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        scene.remove(t.line);
        t.line.geometry.dispose();
        t.line.material.dispose();
        tracers.splice(i, 1);
      } else {
        t.line.material.opacity = t.opacity * (t.life / t.maxLife);
      }
    }
  }

  function clearTracers() {
    for (const t of tracers) {
      scene.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
    }
    tracers.length = 0;
  }

  return { sparks, dust, spawnTracer, clearTracers, updateTracers };
}
