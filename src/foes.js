// How enemies think and move: chasing, attacking, the Penitent's fuse and dying.
import { PHONE } from './quality.js';
import { glide, leanFor, spread, GLIDE, LUNGE_GLIDE } from './gait.js';
import { clamp, randRange, damp } from './render.js';
import * as THREE from 'three';
import { setEnemyFlash, animateEnemy } from './enemies.js';
import { deathPose, fallTilt } from './impacts.js';

export function createFoes({
  audio, player, tmpV1, tmpV2, losRay, worldHitMeshes, world, enemies, dust, scene, disposeTree, state,
  rebuildRayTargets, tickStatuses, angleLerp, killEnemy, bossMoves, damagePlayer, addShake, sparks, fireChoirBolt, settings, marks,
}) {
  let lastEnemyShotSound = 0;

  // Fuse Pilgrim: how close it gets before lighting up, and how long you have.
  const BOMBER_TRIGGER = 2.8;

  const BOMBER_FUSE = 0.9;

  const BOMBER_BLAST = 60;

  // --- Enemy AI --------------------------------------------------------------
  function startEnemyAttack(e, type, duration, strikeAt, radius, cooldown) {
    e.attacking = true;
    e.attack = { type, t: 0, duration, strikeAt, radius, cooldown, hitDone: false };
    audio.swing();
  }

  function checkLOS(e) {
    const ox = e.x, oy = e.info.boss ? 2.4 : 1.35, oz = e.z;
    const tx = player.pos.x, ty = player.pos.y + 1.35, tz = player.pos.z;
    const dx = tx - ox, dy = ty - oy, dz = tz - oz;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.2) return true;
    tmpV1.set(dx / dist, dy / dist, dz / dist);
    tmpV2.set(ox, oy, oz);
    losRay.set(tmpV2, tmpV1);
    losRay.near = 0;
    losRay.far = dist;
    const hits = losRay.intersectObjects(worldHitMeshes, false);
    return !(hits.length && hits[0].distance < dist - 0.7);
  }

  function resolveEnemyCircle(e, radius) {
    world.resolve(e, radius);
  }

  function steerAround(e, dx, dz) {
    let ax = dx, az = dz;
    // Slide around cover.
    for (const o of world.obstacles) {
      const ox = e.x - o.x, oz = e.z - o.z;
      const od = Math.hypot(ox, oz) || 0.001;
      const limit = o.r + e.radius + 1.2;
      if (od < limit) {
        const w = 1 - od / limit;
        ax += (ox / od) * w * 2.2;
        az += (oz / od) * w * 2.2;
        const sign = (dx * oz - dz * ox) >= 0 ? -1 : 1;
        ax += (-oz / od) * sign * w * 1.1;
        az += (ox / od) * sign * w * 1.1;
      }
    }
    // Do not crowd other enemies.
    for (const o of enemies) {
      if (o === e || o.dead || o.spawning) continue;
      const sx = e.x - o.x, sz = e.z - o.z;
      const sd = Math.hypot(sx, sz) || 0.001;
      const lim = e.radius + o.radius + 0.85;
      if (sd < lim) {
        const w = 1 - sd / lim;
        ax += (sx / sd) * w * 1.5;
        az += (sz / sd) * w * 1.5;
      }
    }
    const l = Math.hypot(ax, az) || 1;
    return [ax / l, az / l];
  }

  // The flinch from the last hit, fading out. Big ones barely move.
  function kickOf(e, dt) {
    e.kick = Math.max(0, (e.kick || 0) - dt * 4.5);
    const front = e.blow ? -Math.cos(Math.atan2(e.blow.dx, e.blow.dz) - e.group.rotation.y) : 1;
    return { kick: e.kick * (e.info.boss ? 0.3 : 1), kickFront: front, kickHead: e.kickHead, kickSide: e.kickSide };
  }

  function updateEnemyDeath(e, dt) {
    e.deathT += dt;
    // A burned supply pile slumps and keeps burning where it stood.
    if (e.info.prop) {
      const slump = clamp(e.deathT / 0.6, 0, 1);
      e.group.scale.y = e.baseScale * (1 - 0.55 * slump);
      if (Math.random() < dt * 14) sparks.burst(new THREE.Vector3(e.x + randRange(-0.8, 0.8), 0.6, e.z + randRange(-0.8, 0.8)), '#ff8a24', 3, { speedMin: 0.4, speedMax: 1.6, lifeMin: 0.3, lifeMax: 0.8, gravity: 2 });
      return;
    }
    // Fall the way the blow was going. Without one (fire, the boss's last breath) pick a way.
    const info = e.info;
    if (!e.fall) {
      const way = e.blow ? Math.atan2(e.blow.dx, e.blow.dz) : Math.random() * Math.PI * 2;
      const twist = (Math.random() - 0.5) * (e.blow?.head ? 0.35 : 0.9);
      e.fall = {
        rel: way + twist - e.group.rotation.y,
        angle: 1.4 + Math.random() * 0.12,
        push: info.boss || info.rig ? 0 : e.blow?.melee ? 1.1 : e.blow?.head ? 0.7 : 0.35,
        dx: Math.sin(way), dz: Math.cos(way), slid: 0,
        arms: [Math.random() * 2.4 - 1.8, Math.random() * 2.4 - 1.8],
      };
      setEnemyFlash(e.model, 0);
    }
    const f = e.fall;
    const slow = info.boss || info.rig ? 1.7 : e.blow?.head ? 0.8 : 1;
    const pose = deathPose(e.deathT, slow);
    const tilt = fallTilt(f.rel, f.angle * pose.tip * (info.rig ? 0.35 : 1));
    e.group.rotation.x = tilt.x;
    e.group.rotation.z = tilt.z;
    const step = (pose.slide - f.slid) * f.push;
    f.slid = pose.slide;
    if (step > 0) {
      e.x += f.dx * step;
      e.z += f.dz * step;
      resolveEnemyCircle(e, e.radius);
    }
    e.group.position.set(e.x, -pose.sink * 0.9, e.z);
    const p = e.model.parts;
    if (!info.rig) {
      if (p.armL) p.armL.rotation.x = damp(p.armL.rotation.x, f.arms[0], 9, dt);
      if (p.armR) p.armR.rotation.x = damp(p.armR.rotation.x, f.arms[1], 9, dt);
    }
    if (pose.landed && !f.landed) {
      f.landed = true;
      const at = new THREE.Vector3(e.x + f.dx, 0.15, e.z + f.dz);
      dust.burst(at, '#4a3846', info.boss ? 34 : 12, { speedMin: 0.6, speedMax: 2.6, lifeMin: 0.4, lifeMax: 0.9, gravity: 0, up: 0.3 });
      if (!info.rig) marks.splat(at.x, at.z, (info.boss ? 3.2 : 1.4) + Math.random() * 0.4);
    }
    if (pose.done) e.removeMe = true;
  }

  function removeEnemyAt(index) {
    const e = enemies[index];
    scene.remove(e.group);
    disposeTree(e.group);
    enemies.splice(index, 1);
  }

  // On a phone, an enemy more than a few steps away casts no shadow: each shadow draws
  // its whole model a second time, and far ones hardly show.
  function farShadows(e) {
    const near = Math.hypot(player.pos.x - e.x, player.pos.z - e.z) < (e.info.boss ? 30 : 10);
    if (near === (e.shadowNear ?? true)) return;
    e.shadowNear = near;
    if (!e.casters) { e.casters = []; e.group.traverse((o) => { if (o.isMesh && o.castShadow) e.casters.push(o); }); }
    for (const m of e.casters) m.castShadow = near;
  }

  // Sigil powers: a leap throws an enemy back and stuns it; Hold the Bell freezes it mid-move.
  // Returns true while the enemy may not act. Not animating it is what holds the pose.
  function powerHeld(e, dt) {
    if (e.knock) {
      e.x += e.knock.vx * dt;
      e.z += e.knock.vz * dt;
      world.resolve(e, e.radius);
      e.knock.t -= dt;
      if (e.knock.t <= 0) e.knock = null;
    }
    const frozen = player.relic.freeze > 0;
    if (e.stun > 0) {
      e.stun -= dt;
      e.attacking = false;
      e.attack = null;
    }
    if (!frozen && !(e.stun > 0)) {
      if (e.home && !e.knock) { // a practice dummy walks back to its spot
        e.x = damp(e.x, e.home.x, 3, dt);
        e.z = damp(e.z, e.home.z, 3, dt);
      }
      return false;
    }
    e.vx = 0; // no sliding on once it may move again
    e.vz = 0;
    if (frozen) for (const m of e.model.flashMats) m.emissive.setRGB(0.08, 0.32, 0.7);
    e.group.position.set(e.x, 0, e.z);
    return true;
  }

  function updateEnemies(dt, t) {
    for (const e of enemies) {
      if (state.mode !== 'playing') break;
      if (e.dead) { updateEnemyDeath(e, dt); continue; }
      if (e.spawning) {
        e.spawnT += dt;
        const k = clamp(e.spawnT / 0.45, 0, 1);
        const ease = 1 - Math.pow(1 - k, 3);
        e.group.scale.setScalar(e.baseScale * (0.15 + 0.85 * ease));
        e.group.position.set(e.x, 0, e.z);
        if (k >= 1) {
          e.spawning = false;
          e.state = 'active';
          e.group.scale.setScalar(e.baseScale);
          rebuildRayTargets();
        }
        continue;
      }
      if (PHONE) farShadows(e);
      e.flash = Math.max(0, e.flash - dt * 5.5);
      setEnemyFlash(e.model, e.flash * (settings.reduceFlash ? 0.35 : 1));
      e.staggerT = Math.max(0, e.staggerT - dt * 1.8);
      e.barVisibleTimer -= dt;
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.attackCooldown -= dt;
      e.recoil = damp(e.recoil, 0, 16, dt);
      e.losTimer -= dt;
      tickStatuses(e, dt);
      if (e.dead) continue;
      if (e.info.prop) {
        e.group.position.set(e.x, 0, e.z);
        continue;
      }
      if (powerHeld(e, dt)) continue;
      if (e.dummy) {
        e.staggerT = Math.max(0, e.staggerT - dt * 2);
        e.group.rotation.y = Math.atan2(player.pos.x - e.x, player.pos.z - e.z);
        animateEnemy(e.model, dt, t, { move: 0, phase: e.phase, stagger: e.staggerT, ...kickOf(e, dt) });
        e.group.position.set(e.x, 0, e.z);
        continue;
      }

      const info = e.info;
      const dx = player.pos.x - e.x, dz = player.pos.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.0001;
      const nx = dx / dist, nz = dz / dist;
      let gx = nx, gz = nz;
      const committed = e.attack?.type === 'sweep' || (e.charge && e.charge.phase !== 'windup');
      if (!committed && !info.rig) e.group.rotation.y = angleLerp(e.group.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
      if (e.losTimer <= 0) {
        e.hasLOS = checkLOS(e);
        e.losTimer = 0.22 + Math.random() * 0.14;
      }
      // When a wall hides the player, chase along the dungeon path instead of pushing into stone.
      if (!e.hasLOS && state.layout) {
        const fd = state.layout.flowDir(e.x, e.z, player.pos.x, player.pos.z);
        if (fd) { gx = fd[0]; gz = fd[1]; }
      }
      const slowMul = e.slowTimer > 0 ? (e.info.boss ? 0.62 : 0.45) : 1;
      let moveX = 0, moveZ = 0, moveSpeed = 0;
      let attackT = null, attackType = null;

      if (e.kind === 'bomber') {
        if (e.lit === undefined && dist <= BOMBER_TRIGGER && e.hasLOS) e.lit = state.time + BOMBER_FUSE;
        if (e.lit === undefined) {
          moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul;
        } else {
          // Planted and blinking: the warning to run, or to shoot it from range.
          e.flash = Math.sin(state.time * 38) > 0 ? 0.9 : 0;
          setEnemyFlash(e.model, e.flash * (settings.reduceFlash ? 0.35 : 1));
          if (state.time >= (e.beepAt || 0)) { e.beepAt = state.time + 0.16; audio.fuse(); }
          if (state.time >= e.lit) { killEnemy(e, {}); continue; }
        }
      } else if (e.info.boss) {
        const bossMove = bossMoves.update(e, dt, { dist, nx, nz, gx, gz, slowMul });
        ({ moveX, moveZ, moveSpeed, attackT, attackType } = bossMove);
        if (e.info.wyrm) e.moveAmt = bossMove.move;
      } else if (e.attacking && e.attack) {
        const a = e.attack;
        a.t += dt / a.duration;
        attackT = Math.min(1, a.t);
        if (!a.hitDone && a.t >= a.strikeAt) {
          a.hitDone = true;
          if (a.type === 'melee') {
            if (dist < a.radius + 0.5) {
              damagePlayer(info.damage * e.dmgMul, e.x, e.z);
              if (state.mode !== 'playing') break;
            }
          } else if (a.type === 'slam') {
            audio.slam();
            addShake(e.info.boss ? 0.65 : 0.45);
            const gp = new THREE.Vector3(e.x, 0.25, e.z);
            dust.burst(gp, '#7a5846', 26, { speedMin: 2.5, speedMax: 7, lifeMin: 0.4, lifeMax: 0.85, gravity: 0, up: 0.8 });
            sparks.burst(gp, '#ff8a3a', 22, { speedMin: 3, speedMax: 9, lifeMin: 0.22, lifeMax: 0.55, gravity: -4 });
            if (dist < a.radius) {
              damagePlayer(info.damage * e.dmgMul, e.x, e.z);
              if (state.mode !== 'playing') break;
            }
          }
        }
        if (e.kind === 'stalker' && a.type === 'melee' && a.t > 0.34 && a.t < 0.64) {
          moveX = nx; moveZ = nz; moveSpeed = e.speed * 2.15 * slowMul;
        }
        if (a.t >= 1) {
          e.attacking = false;
          e.attack = null;
          e.attackCooldown = a.cooldown * (e.enraged ? 0.65 : 1) * (e.cooldownMul || 1);
        }
      } else if (e.kind === 'stalker') {
        if (e.attackCooldown <= 0 && dist <= 2.5) {
          startEnemyAttack(e, 'melee', 0.62, 0.46, 3.0, 1.0 + Math.random() * 0.35);
        } else if (dist > 1.55) {
          moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul;
        } else {
          moveX = -nz * e.strafeDir * 0.55; moveZ = nx * e.strafeDir * 0.55; moveSpeed = e.speed * slowMul * 0.6;
        }
      } else if (e.kind === 'choirman' || e.kind === 'shade') {
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) { e.strafeTimer = randRange(1.6, 3.6); e.strafeDir = Math.random() < 0.5 ? -1 : 1; }
        if (!e.hasLOS) { moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul; }
        else if (dist > 19) { moveX = nx * 0.85 - nz * e.strafeDir * 0.3; moveZ = nz * 0.85 + nx * e.strafeDir * 0.3; moveSpeed = e.speed * slowMul; }
        else if (dist < 9) { moveX = -nx * 0.9 - nz * e.strafeDir * 0.55; moveZ = -nz * 0.9 + nx * e.strafeDir * 0.55; moveSpeed = e.speed * slowMul; }
        else { moveX = -nz * e.strafeDir; moveZ = nx * e.strafeDir; moveSpeed = e.speed * slowMul * 0.8; }
        if (e.attackCooldown <= 0 && e.burstLeft <= 0 && e.hasLOS && dist < 34) {
          e.burstLeft = e.kind === 'shade' ? 5 : 3;
          e.burstTimer = 0.12;
        }
      } else if (e.kind === 'cantor') {
        // Keeps its distance and sings. It never attacks; the slow ring is its weapon.
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) { e.strafeTimer = randRange(2.0, 4.0); e.strafeDir = Math.random() < 0.5 ? -1 : 1; }
        if (!e.hasLOS) { moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul; }
        else if (dist > 16) { moveX = nx * 0.8 - nz * e.strafeDir * 0.4; moveZ = nz * 0.8 + nx * e.strafeDir * 0.4; moveSpeed = e.speed * slowMul; }
        else if (dist < 9) { moveX = -nx * 0.9 - nz * e.strafeDir * 0.5; moveZ = -nz * 0.9 + nx * e.strafeDir * 0.5; moveSpeed = e.speed * slowMul; }
        else { moveX = -nz * e.strafeDir; moveZ = nx * e.strafeDir; moveSpeed = e.speed * slowMul * 0.7; }
      } else if (e.kind === 'husk') {
        if (e.attackCooldown <= 0 && dist <= 3.7) {
          startEnemyAttack(e, 'slam', 0.95, 0.62, 5.0, 1.9 + Math.random() * 0.4);
        } else if (dist > 2.9) {
          moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul;
        }
      }

      // Scrap Deacons, and your echo, fire short bursts while they move.
      if (e.burstLeft > 0 && !e.info.boss) {
        e.burstTimer -= dt;
        if (e.burstTimer <= 0 && e.hasLOS && dist < 40 && state.mode === 'playing') {
          fireChoirBolt(e, dx, dz, dist);
          e.burstLeft--;
          e.burstTimer = 0.23;
          e.recoil = 1;
          if (state.time - lastEnemyShotSound > 0.07) {
            lastEnemyShotSound = state.time;
            audio.enemyShoot();
          }
        }
        if (e.burstLeft <= 0) {
          e.burstLeft = 0;
          e.attackCooldown = (e.kind === 'shade' ? 1.3 : 2.0) + Math.random() * 0.9;
        }
      }

      const going = moveSpeed > 0 && (moveX !== 0 || moveZ !== 0);
      const [ax, az] = going ? steerAround(e, moveX, moveZ) : [0, 0];
      const fromX = e.x, fromZ = e.z;
      if (info.wyrm) {
        // It moves itself (src/dragon.js).
      } else if (info.boss || info.rig) {
        e.x += ax * moveSpeed * dt;
        e.z += az * moveSpeed * dt;
        if (going) resolveEnemyCircle(e, e.radius);
        e.moveAmt = damp(e.moveAmt, going ? 1 : 0, 10, dt);
      } else {
        const pace = glide(e, ax * moveSpeed, az * moveSpeed, e.attacking ? LUNGE_GLIDE : GLIDE, dt);
        if (pace > 0.02) {
          e.x += e.vx * dt;
          e.z += e.vz * dt;
          resolveEnemyCircle(e, e.radius);
        }
        e.moveAmt = damp(e.moveAmt, Math.min(1.2, pace / (e.speed || 1)), 14, dt);
        e.group.rotation.z = damp(e.group.rotation.z, leanFor(e.vx, e.vz, e.group.rotation.y), 6, dt);
      }
      e.stride = (e.stride || 0) + (info.wyrm ? e.moveAmt * e.speed * dt : Math.hypot(e.x - fromX, e.z - fromZ)); // legs step with the ground covered
      if (e.aura) {
        e.aura.rotation.y = t * 0.7;
        e.auraMat.opacity = 0.3 + Math.sin(t * 2.6 + e.phase) * 0.1;
      }
      animateEnemy(e.model, dt, t, { move: e.moveAmt, phase: e.phase, attackT, stride: e.stride, stagger: e.staggerT, recoil: e.recoil, alt: e.wyrm?.alt, wingsGone: e.wyrm && !(e.preacher?.hp > 0), lit: e.lit !== undefined, attackType, preacherDead: e.preacher?.hp <= 0, speed: e.rig?.speed, ...kickOf(e, dt) });
      e.group.position.set(e.x, 0, e.z);
    }
    if (state.mode === 'playing' && !(player.relic.freeze > 0)) {
      spread(enemies, dt, (e) => { resolveEnemyCircle(e, e.radius); e.group.position.set(e.x, 0, e.z); });
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      if (enemies[i].removeMe) removeEnemyAt(i);
    }
  }

  return { BOMBER_BLAST, startEnemyAttack, resolveEnemyCircle, updateEnemies };
}
