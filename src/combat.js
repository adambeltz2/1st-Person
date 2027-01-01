// The player's melee strike and thrown bomb, and everything that explodes.
import * as THREE from 'three';
import { clamp } from './render.js';

export function createCombat({
  resolveEnemyCircle, state, player, vm, audio, enemyScaling, enemies, applyDamage, triggerHitmarker, addShake, world, sparks, dust, damagePlayer, refreshWorldHitMeshes, rebuildRayTargets, showToast, camera, scene, onBarrelKills = null,
}) {
  // --- Melee strike ------------------------------------------------------------
  const MELEE_RANGE = 2.4; // past the enemy's own radius

  const MELEE_ARC = 0.5; // cosine of half the swing: about 60 degrees each side

  const MELEE_DAMAGE = 40; // at depth 1; grows with enemy health

  const MELEE_COOLDOWN = 0.9;

  const MELEE_SWING = 0.28;

  // Knock the fight out of an enemy. Big ones shrug off more of it.
  function staggerEnemy(e, nx, nz) {
    if (e.info.boss || e.info.prop || e.dummy) return;
    const heavy = e.kind === 'husk';
    e.staggerT = 1;
    if (!heavy) { e.attacking = false; e.attack = null; e.burstLeft = 0; }
    e.attackCooldown = Math.max(e.attackCooldown, heavy ? 0.4 : 0.9);
    const push = heavy ? 0.3 : 0.9;
    e.x += nx * push;
    e.z += nz * push;
    resolveEnemyCircle(e, e.radius);
  }

  function meleeStrike() {
    if (state.mode !== 'playing' || player.meleeCooldown > 0) return;
    player.meleeCooldown = MELEE_COOLDOWN;
    vm.strike = MELEE_SWING;
    audio.strike();
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const damage = MELEE_DAMAGE * enemyScaling(Math.max(1, state.wave)).hp;
    let landed = false, killed = false;
    for (const e of [...enemies]) {
      if (e.dead || e.spawning) continue;
      const dx = e.x - player.pos.x, dz = e.z - player.pos.z;
      const d = Math.hypot(dx, dz) || 0.0001;
      if (d > MELEE_RANGE + e.radius || (dx * fx + dz * fz) / d < MELEE_ARC) continue;
      if (wallBetween(player.pos.x, player.pos.z, e.x, e.z)) continue;
      landed = true;
      const res = applyDamage(e, damage, { hitPoint: new THREE.Vector3(e.x, 1.35, e.z), melee: true });
      if (res.killed) killed = true;
      else staggerEnemy(e, dx / d, dz / d);
    }
    if (landed) {
      audio.hit(false);
      triggerHitmarker(killed);
      addShake(0.18);
    }
  }

  // --- Explosive barrels -------------------------------------------------------
  const BARREL_RADIUS = 4.8;

  const BARREL_DAMAGE = 110; // to enemies at depth 1; grows with their health

  const BARREL_SELF_DAMAGE = 34; // to the player at depth 1; grows with enemy damage

  function wallBetween(x0, z0, x1, z1) {
    const walls = state.layout ? state.layout.walls : [];
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5);
    for (let i = 1; i < steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps, z = z0 + ((z1 - z0) * i) / steps;
      if (walls.some((w) => x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ)) return true;
    }
    return false;
  }

  const PILLAR_COVER = 1.15; // how much of a pillar's footprint stops blasts and bombs

  // Walls and pillars both count as cover.
  function coverBetween(x0, z0, x1, z1) {
    if (wallBetween(x0, z0, x1, z1)) return true;
    const dx = x1 - x0, dz = z1 - z0, len2 = dx * dx + dz * dz || 1;
    return (state.layout?.pillars || []).some((p) => {
      const t = clamp(((p.x - x0) * dx + (p.z - z0) * dz) / len2, 0, 1);
      return Math.hypot(x0 + dx * t - p.x, z0 + dz * t - p.z) < PILLAR_COVER;
    });
  }

  // Full damage up close, half at the rim, nothing behind cover.
  function blastShare(barrel, x, z, reach) {
    const d = Math.hypot(x - barrel.x, z - barrel.z);
    if (d >= reach || coverBetween(barrel.x, barrel.z, x, z)) return 0;
    return clamp(1 - (d / reach) * 0.5, 0.5, 1);
  }

  // Light a fuse on every barrel a blast reaches, so a row goes off one after another.
  function igniteBarrels(x, z, radius) {
    for (const barrel of world.explosives) {
      if (barrel.exploded || barrel.fuse !== undefined) continue;
      if (Math.hypot(barrel.x - x, barrel.z - z) < radius && !coverBetween(x, z, barrel.x, barrel.z)) barrel.fuse = state.time + 0.14;
    }
  }

  // One explosion: sparks, chain reactions, then damage to whatever is in reach.
  function detonate(x, z, enemyDamage, selfDamage, source = 'other') {
    const point = new THREE.Vector3(x, 0.9, z);
    const at = { x, z };
    audio.explosion();
    addShake(0.5);
    sparks.burst(point, '#ffb03a', 60, { speedMin: 4, speedMax: 13, lifeMin: 0.3, lifeMax: 0.8, gravity: -6 });
    dust.burst(point, '#3a2420', 26, { speedMin: 2, speedMax: 6, lifeMin: 0.6, lifeMax: 1.3, gravity: 0, up: 1.6 });
    igniteBarrels(x, z, BARREL_RADIUS);
    const scale = enemyScaling(Math.max(1, state.wave));
    let killed = 0;
    for (const e of [...enemies]) {
      if (e.dead || e.spawning) continue;
      const share = blastShare(at, e.x, e.z, BARREL_RADIUS + e.radius);
      if (share && applyDamage(e, enemyDamage * scale.hp * share, { element: 'fire', hitPoint: new THREE.Vector3(e.x, 1.35, e.z) })?.killed) killed++;
    }
    if (source === 'barrel' && killed >= 3 && onBarrelKills) onBarrelKills(killed);
    const share = blastShare(at, player.pos.x, player.pos.z, BARREL_RADIUS);
    if (share && selfDamage) damagePlayer(selfDamage * scale.dmg * share, x, z);
  }

  function explodeBarrel(barrel) {
    if (barrel.exploded) return;
    barrel.exploded = true;
    world.removeExplosive(barrel);
    refreshWorldHitMeshes();
    rebuildRayTargets();
    detonate(barrel.x, barrel.z, BARREL_DAMAGE, BARREL_SELF_DAMAGE, 'barrel');
  }

  // --- Thrown bomb -------------------------------------------------------------
  const BOMB_COOLDOWN = 9;

  const BOMB_FUSE = 1.5;

  const BOMB_DAMAGE = 90; // at depth 1; grows with enemy health

  const BOMB_SELF_DAMAGE = 24;

  const bombs = [];

  const bombGeo = new THREE.SphereGeometry(0.17, 14, 10);

  const bombBandGeo = new THREE.TorusGeometry(0.175, 0.035, 6, 18);

  const bombMat = new THREE.MeshBasicMaterial({ color: 0x241820 });

  const bombBandMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a });

  function throwBomb() {
    if (state.mode !== 'playing' || player.bombCooldown > 0) return;
    // Practice throws in the safe room come back quickly.
    player.bombCooldown = state.prep ? 1 : BOMB_COOLDOWN;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const mesh = new THREE.Mesh(bombGeo, bombMat);
    mesh.add(new THREE.Mesh(bombBandGeo, bombBandMat));
    mesh.position.set(player.pos.x + dir.x * 0.6, player.pos.y + 1.45, player.pos.z + dir.z * 0.6);
    // Start on the player's side of any wall they are pressed against.
    if (wallBetween(player.pos.x, player.pos.z, mesh.position.x, mesh.position.z)) mesh.position.set(player.pos.x, mesh.position.y, player.pos.z);
    scene.add(mesh);
    bombs.push({ mesh, vel: new THREE.Vector3(dir.x * 15, dir.y * 15 + 3.5, dir.z * 15), fuse: BOMB_FUSE });
    audio.strike();
  }

  function updateBombs(dt) {
    for (let i = bombs.length - 1; i >= 0; i--) {
      const bomb = bombs[i];
      const p = bomb.mesh.position, v = bomb.vel;
      bomb.fuse -= dt;
      v.y -= 17 * dt;
      // Bounce off walls one axis at a time, and roll to a stop on the floor.
      const nx = p.x + v.x * dt, nz = p.z + v.z * dt;
      if (wallBetween(p.x, p.z, nx, p.z)) v.x *= -0.4; else p.x = nx;
      if (wallBetween(p.x, p.z, p.x, nz)) v.z *= -0.4; else p.z = nz;
      for (const pillar of state.layout?.pillars || []) {
        const ox = p.x - pillar.x, oz = p.z - pillar.z, d = Math.hypot(ox, oz);
        if (d >= PILLAR_COVER + 0.17 || d < 0.001) continue;
        const ux = ox / d, uz = oz / d, into = v.x * ux + v.z * uz;
        if (into < 0) { v.x -= 1.4 * into * ux; v.z -= 1.4 * into * uz; }
        p.x = pillar.x + ux * (PILLAR_COVER + 0.17);
        p.z = pillar.z + uz * (PILLAR_COVER + 0.17);
      }
      p.y += v.y * dt;
      if (p.y < 0.17) { p.y = 0.17; v.y *= -0.35; v.x *= 0.7; v.z *= 0.7; }
      bomb.mesh.rotation.x += dt * 9;
      const struck = enemies.some((e) => !e.dead && !e.spawning && p.y < e.height && Math.hypot(e.x - p.x, e.z - p.z) < e.radius + 0.2);
      if (bomb.fuse > 0 && !struck) continue;
      scene.remove(bomb.mesh);
      bombs.splice(i, 1);
      // The prep room is safe: nothing in it may hurt you.
      detonate(p.x, p.z, BOMB_DAMAGE, state.prep ? 0 : BOMB_SELF_DAMAGE, 'bomb');
      if (state.mode !== 'playing') return;
    }
  }

  function clearBombs() {
    for (const bomb of bombs) scene.remove(bomb.mesh);
    bombs.length = 0;
    player.bombCooldown = 0;
  }

  function updateBarrels() {
    for (const barrel of world.explosives) {
      if (!barrel.exploded && barrel.fuse !== undefined && state.time >= barrel.fuse) explodeBarrel(barrel);
      if (state.mode !== 'playing') return;
    }
  }

  return { MELEE_SWING, igniteBarrels, detonate, explodeBarrel, clearBombs, wallBetween, updateBarrels, updateBombs, meleeStrike, throwBomb, bombs };
}
