// Enemy shots: how they are made, how they fly and what they hit.
import * as THREE from 'three';
import { outlineMaterial, randRange } from './render.js';

export function createBolts({
  glowTex, scene, bolts, state, tmpV1, player, spawnTracer, sparks, world, damagePlayer,
}) {
  // --- Enemy projectiles -----------------------------------------------------
  const boltGeo = new THREE.SphereGeometry(1, 8, 6);

  const boltCoreMats = {
    normal: new THREE.MeshBasicMaterial({ color: 0xffb055, fog: false }),
    boss: new THREE.MeshBasicMaterial({ color: 0xff5a2a, fog: false }),
    echo: new THREE.MeshBasicMaterial({ color: 0xbdf3ff, fog: false }),
  };

  const boltGlowMats = {
    normal: new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a2a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    echo: new THREE.SpriteMaterial({ map: glowTex, color: 0x4fd0ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    boss: new THREE.SpriteMaterial({ map: glowTex, color: 0xff3e1f, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  };

  function fireEnemyBolt(origin, dir, opts) {
    const kind = opts.kind || 'normal';
    const radius = opts.radius || 0.22;
    const group = new THREE.Group();
    const core = new THREE.Mesh(boltGeo, boltCoreMats[kind] || boltCoreMats.normal);
    core.scale.setScalar(radius);
    // Add a black hull for a cel-shaded projectile edge.
    const hull = new THREE.Mesh(boltGeo, outlineMaterial);
    hull.scale.setScalar(1.14);
    hull.raycast = () => {};
    core.add(hull);
    group.add(core);
    const spr = new THREE.Sprite(boltGlowMats[kind] || boltGlowMats.normal);
    spr.scale.setScalar(radius * 7.5);
    group.add(spr);
    group.position.copy(origin);
    scene.add(group);
    const speed = opts.speed || 22;
    bolts.push({
      group, x: origin.x, y: origin.y, z: origin.z,
      vx: dir.x * speed, vy: dir.y * speed, vz: dir.z * speed,
      radius, damage: opts.damage || 8, kind, life: opts.life || 4, phase: Math.random() * 6,
    });
  }

  function fireChoirBolt(e, dx, dz, dist) {
    if (state.mode !== 'playing' || e.dead) return;
    e.group.updateMatrixWorld(true);
    const origin = e.model.parts.muzzle.getWorldPosition(new THREE.Vector3());
    tmpV1.set(player.pos.x, player.pos.y + 1.25, player.pos.z).sub(origin).normalize();
    tmpV1.x += randRange(-0.035, 0.035);
    tmpV1.y += randRange(-0.018, 0.025);
    tmpV1.z += randRange(-0.035, 0.035);
    tmpV1.normalize();
    if (dist > 22) tmpV1.y += 0.045;
    tmpV1.normalize();
    fireEnemyBolt(origin, tmpV1, { speed: 23, radius: 0.21, damage: e.info.damage * e.dmgMul, kind: e.kind === 'shade' ? 'echo' : 'normal', life: 3.2 });
    const color = e.boltColor || '#ffb055';
    spawnTracer(origin, origin.clone().addScaledVector(tmpV1, 6), color, { life: 0.05, opacity: 0.6 });
    sparks.burst(origin, color, 4, { speedMin: 1, speedMax: 3, lifeMin: 0.1, lifeMax: 0.22, gravity: -2, dir: tmpV1, spread: 0.7 });
  }

  function updateBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      if (b.life <= 0) { scene.remove(b.group); bolts.splice(i, 1); continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      let hit = false;
      if (b.y <= 0.06) {
        sparks.burst(new THREE.Vector3(b.x, 0.1, b.z), '#ff8a3a', 6, { speedMin: 1, speedMax: 3, lifeMin: 0.15, lifeMax: 0.3, gravity: -4 });
        hit = true;
      }
      if (!hit) {
        for (const o of world.obstacles) {
          const dx = b.x - o.x, dz = b.z - o.z;
          const minD = o.r + b.radius * 0.6;
          if (dx * dx + dz * dz < minD * minD && b.y < 5.5) {
            sparks.burst(new THREE.Vector3(b.x, b.y, b.z), '#ff9a4a', 6, { speedMin: 1, speedMax: 3, lifeMin: 0.15, lifeMax: 0.3, gravity: -4 });
            hit = true;
            break;
          }
        }
      }
      if (!hit && state.layout) {
        for (const w of state.layout.walls) {
          if (b.x > w.minX - b.radius && b.x < w.maxX + b.radius && b.z > w.minZ - b.radius && b.z < w.maxZ + b.radius && b.y < 5.4) {
            sparks.burst(new THREE.Vector3(b.x, b.y, b.z), '#ff9a4a', 6, { speedMin: 1, speedMax: 3, lifeMin: 0.15, lifeMax: 0.3, gravity: -4 });
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        const dx = b.x - player.pos.x, dz = b.z - player.pos.z;
        if (dx * dx + dz * dz < (b.radius + 0.52) * (b.radius + 0.52) && b.y > player.pos.y + 0.15 && b.y < player.pos.y + 2.05) {
          damagePlayer(b.damage, b.x, b.z);
          sparks.burst(new THREE.Vector3(b.x, b.y, b.z), b.kind === 'boss' ? '#ff6a2a' : '#ffb055', 10, { speedMin: 1.5, speedMax: 5, lifeMin: 0.15, lifeMax: 0.35, gravity: -5 });
          hit = true;
        }
      }
      if (hit) {
        scene.remove(b.group);
        bolts.splice(i, 1);
        if (state.mode !== 'playing') return;
        continue;
      }
      b.group.position.set(b.x, b.y, b.z);
      b.group.rotation.y += dt * 3.5;
      b.group.rotation.x += dt * 2.2;
    }
  }

  return { fireEnemyBolt, fireChoirBolt, updateBolts };
}
