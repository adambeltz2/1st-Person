// How the two champions fight. main.js calls `update` for a boss each frame and moves it
// by what comes back; `setup`, `hurtPreacher` and `drawBar` cover the rest of their state.
//   Bell Tyrant: slam, fan of fire, a bell sweep you jump over, and a toll that rings at
//   set health marks, calling Flayed Runners and sending out a low ring of fire.
//   The Pulpit: the giant slams and charges (a wall or pillar stalls it); the preacher
//   on top fires the fan and has his own health. Killing him sends the giant berserk.
import * as THREE from 'three';
import { clamp } from './render.js';
import { createRigMoves } from './rigmoves.js';
import { createWyrmMoves } from './dragon.js';

export const SWEEP_RADIUS = 7.5;
export const SWEEP_HALF_ARC = 1.75; // radians either side of where the Tyrant faces
export const JUMP_CLEAR = 0.45; // feet this high pass over the bell
const CHARGE_SPEED = 13;
const STALL_SECONDS = 2.4;

export function createBossMoves({
  state, player, audio, els, sparks, dust, damagePlayer, fireEnemyBolt, startEnemyAttack, resolveEnemyCircle,
  showBanner, addShake, applyLifesteal, spawnFloater, resolvePlayer,
}) {
  const rig = createRigMoves({
    state, player, audio, sparks, dust, damagePlayer, resolveEnemyCircle, resolvePlayer, showBanner, addShake,
    fan: (e) => fan(e, ...towardPlayer(e)),
  });
  const wyrm = createWyrmMoves({
    state, player, audio, sparks, dust, damagePlayer, resolveEnemyCircle, showBanner, addShake,
    rocks: () => state.layout?.obstacles || [],
  });
  const towardPlayer = (e) => {
    const dx = player.pos.x - e.x, dz = player.pos.z - e.z, d = Math.hypot(dx, dz) || 1;
    return [dx / d, dz / d];
  };

  function setup(e) {
    e.chargeCooldown = 3;
    if (e.kind === 'tyrant') e.summonsAt = e.champion === 'caller' ? [0.75, 0.5, 0.25] : [0.66, 0.33];
    if (e.kind === 'pulpit') {
      const hp = Math.round(e.maxHp * 0.3);
      e.preacher = { hp, maxHp: hp };
    }
    if (e.info.rig) {
      const hp = Math.round(e.maxHp * 0.3);
      e.preacher = { hp, maxHp: hp }; // the wheels
      e.summonsAt = [0.66, 0.33];
      rig.setup(e);
    }
    if (e.info.wyrm) {
      const hp = Math.round(e.maxHp * 0.22);
      e.preacher = { hp, maxHp: hp }; // the wings
      wyrm.setup(e);
    }
    els.bossPreacher.classList.toggle('hidden', !e.preacher);
  }

  // --- Telegraph: the floor the bell is about to cross ---------------------
  function telegraph(e) {
    if (e.warn) return e.warn;
    const geo = new THREE.RingGeometry(1.4 / e.baseScale, SWEEP_RADIUS / e.baseScale, 40, 1, -Math.PI / 2 - SWEEP_HALF_ARC, SWEEP_HALF_ARC * 2);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff5a1e, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
    e.warn = new THREE.Mesh(geo, mat);
    e.warn.position.y = 0.06;
    e.group.add(e.warn);
    return e.warn;
  }

  // --- Ranged ----------------------------------------------------------------
  function fan(e, nx, nz) {
    const count = e.enraged ? 9 : 7;
    const spread = e.enraged ? 1.3 : 1.05;
    // The preacher and the Mother fire from up high, so their shots have to angle down.
    const high = e.kind === 'pulpit' || e.info.rig;
    const reach = e.info.rig ? e.radius : 0.9;
    const origin = new THREE.Vector3(e.x + nx * reach, e.info.rig ? 4.6 : high ? 3.5 : 2.2, e.z + nz * reach);
    const to = new THREE.Vector3(player.pos.x, player.pos.y + 1.15, player.pos.z).sub(origin);
    const angle = Math.atan2(to.x, to.z);
    const drop = high ? to.y / Math.max(1, Math.hypot(to.x, to.z)) : -0.055;
    for (let i = 0; i < count; i++) {
      const a = angle + (i / (count - 1) - 0.5) * spread;
      const dir = new THREE.Vector3(Math.sin(a), drop - (i % 2) * 0.02, Math.cos(a)).normalize();
      fireEnemyBolt(origin, dir, { speed: e.enraged ? 18.5 : 16.5, radius: 0.35, damage: 8.5 * e.dmgMul * (e.enraged ? 1.2 : 1), kind: 'boss', life: 4.6 });
    }
    sparks.burst(origin, '#ff6a2a', 18, { speedMin: 2, speedMax: 6, lifeMin: 0.2, lifeMax: 0.5, gravity: -2, dir: to.normalize(), spread: 1.1 });
    audio.enemyShoot();
    addShake(0.2);
  }

  // Low and slow enough to jump.
  function toll(e) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      fireEnemyBolt(new THREE.Vector3(e.x + dir.x * 1.6, 0.8, e.z + dir.z * 1.6), dir, { speed: 9, radius: 0.3, damage: 9 * e.dmgMul, kind: 'boss', life: 3.6 });
    }
    audio.slam();
    audio.bossRoar();
    addShake(0.5);
  }

  function strike(e, a, dist, nx, nz) {
    const feet = new THREE.Vector3(e.x, 0.25, e.z);
    if (a.type === 'slam') {
      audio.slam();
      addShake(0.65);
      dust.burst(feet, '#7a5846', 26, { speedMin: 2.5, speedMax: 7, lifeMin: 0.4, lifeMax: 0.85, gravity: 0, up: 0.8 });
      sparks.burst(feet, '#ff8a3a', 22, { speedMin: 3, speedMax: 9, lifeMin: 0.22, lifeMax: 0.55, gravity: -4 });
      if (dist < a.radius) damagePlayer(e.info.damage * e.dmgMul, e.x, e.z);
    } else if (a.type === 'sweep') {
      audio.slam();
      addShake(0.4);
      const facing = e.group.rotation.y;
      for (let i = 0; i <= 8; i++) {
        const b = facing - SWEEP_HALF_ARC + (i / 8) * SWEEP_HALF_ARC * 2;
        sparks.burst(new THREE.Vector3(e.x + Math.sin(b) * 5, 0.5, e.z + Math.cos(b) * 5), '#ffb060', 6, { speedMin: 1, speedMax: 4, lifeMin: 0.2, lifeMax: 0.45, gravity: -4 });
      }
      const inArc = -(nx * -Math.sin(facing) + nz * -Math.cos(facing)) > Math.cos(SWEEP_HALF_ARC);
      if (dist < SWEEP_RADIUS && inArc && player.pos.y < JUMP_CLEAR) damagePlayer(e.info.damage * 1.6 * e.dmgMul, e.x, e.z);
    } else if (a.type === 'toll') {
      toll(e);
    } else {
      fan(e, nx, nz);
    }
  }

  // --- The charge ------------------------------------------------------------
  function startCharge(e, nx, nz) {
    e.charge = { phase: 'windup', t: 0.85, dx: nx, dz: nz, hit: false };
    audio.bossRoar();
  }

  function charge(e, dt, dist, nx, nz) {
    const c = e.charge;
    c.t -= dt;
    if (c.phase === 'windup') {
      c.dx = nx; c.dz = nz; // aims until the moment it goes
      if (c.t <= 0) { c.phase = 'run'; c.t = 1.5; }
    } else if (c.phase === 'run') {
      const x = e.x, z = e.z, step = CHARGE_SPEED * dt * (e.slowTimer > 0 ? 0.62 : 1);
      e.x += c.dx * step;
      e.z += c.dz * step;
      resolveEnemyCircle(e, e.radius);
      dust.burst(new THREE.Vector3(e.x, 0.2, e.z), '#6a4c3c', 3, { speedMin: 0.6, speedMax: 2, lifeMin: 0.3, lifeMax: 0.6, gravity: 0, up: 0.6 });
      if (!c.hit && dist < e.radius + 0.7 && player.pos.y < 1.5) {
        c.hit = true;
        damagePlayer(22 * e.dmgMul, e.x, e.z);
      }
      // Stopped short: it ran into stone.
      if (Math.hypot(e.x - x, e.z - z) < step * 0.5) {
        c.phase = 'stall';
        c.t = STALL_SECONDS;
        audio.slam();
        addShake(0.6);
        sparks.burst(new THREE.Vector3(e.x + c.dx * e.radius, 1.6, e.z + c.dz * e.radius), '#ffd9a6', 34, { speedMin: 2, speedMax: 9, lifeMin: 0.3, lifeMax: 0.7, gravity: -8 });
        showBanner('IT IS STUNNED', 'HIT IT NOW', 'It takes more damage while dazed.', 1500, true);
      } else if (c.t <= 0) {
        c.t = 0;
        c.phase = 'done';
      }
    } else if (c.t <= 0) {
      c.phase = 'done';
    }
    if (c.phase === 'done') {
      e.charge = null;
      e.chargeCooldown = e.berserk ? 3.5 : 7;
      e.attackCooldown = Math.max(e.attackCooldown, 0.8);
    }
  }

  // --- Each frame ------------------------------------------------------------
  function update(e, dt, { dist, nx, nz, gx, gz, slowMul }) {
    if (e.info.rig) return rig.update(e, dt, { dist, slowMul });
    if (e.info.wyrm) return wyrm.update(e, dt, { dist, slowMul });
    const out = { moveX: 0, moveZ: 0, moveSpeed: 0, attackT: null, attackType: null };
    e.chargeCooldown -= dt;
    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) { e.strafeTimer = 1.5 + Math.random() * 1.3; e.strafeDir = Math.random() < 0.5 ? -1 : 1; }
    if (e.warn) e.warn.material.opacity = 0;

    if (e.charge) {
      charge(e, dt, dist, nx, nz);
      if (e.charge) out.attackType = e.charge.phase === 'run' ? 'charge' : e.charge.phase;
      return out;
    }
    if (e.attacking && e.attack) {
      const a = e.attack;
      a.t += dt / a.duration;
      out.attackT = Math.min(1, a.t);
      out.attackType = a.type;
      if (a.type === 'sweep' && !a.hitDone) telegraph(e).material.opacity = 0.12 + 0.38 * clamp(a.t / a.strikeAt, 0, 1);
      if (!a.hitDone && a.t >= a.strikeAt) {
        a.hitDone = true;
        strike(e, a, dist, nx, nz);
      }
      if (a.t >= 1) {
        e.attacking = false;
        e.attack = null;
        e.attackCooldown = a.cooldown * (e.enraged ? 0.65 : 1) * (e.cooldownMul || 1);
      }
      return out;
    }

    const ready = e.attackCooldown <= 0;
    const preaching = !e.preacher || e.preacher.hp > 0;
    if (e.tollPending) {
      e.tollPending = false;
      startEnemyAttack(e, 'toll', 1.2, 0.6, 0, 1.6);
    } else if (e.kind === 'pulpit' && e.chargeCooldown <= 0 && e.hasLOS && dist > 6 && dist < 24) {
      startCharge(e, nx, nz);
    } else if (ready && e.kind === 'tyrant' && e.hasLOS && dist < SWEEP_RADIUS - 0.5 && (dist > 4.9 || Math.random() < 0.55)) {
      if (!state.sweepHintShown) { state.sweepHintShown = true; showBanner('BELL SWEEP', 'JUMP', 'Jump over the bell.', 1500, true); }
      startEnemyAttack(e, 'sweep', 1.45, 0.7, SWEEP_RADIUS, 2.1 + Math.random() * 0.4);
    } else if (ready && dist <= 4.9) {
      startEnemyAttack(e, 'slam', 1.0, 0.64, 6.2, 2.0 + Math.random() * 0.3);
    } else if (ready && preaching && e.hasLOS && dist <= 32 && dist > 3.6) {
      startEnemyAttack(e, 'fan', 1.05, 0.6, 0, 2.5 + Math.random() * 0.45);
    }
    if (e.attacking || e.charge) return out;

    const speed = e.speed * slowMul;
    if (e.berserk || !e.hasLOS || dist > 15) {
      if (dist > 3) Object.assign(out, { moveX: gx, moveZ: gz, moveSpeed: speed });
    } else if (dist < 7) {
      Object.assign(out, { moveX: -nx * 0.9 - nz * e.strafeDir * 0.5, moveZ: -nz * 0.9 + nx * e.strafeDir * 0.5, moveSpeed: speed * 0.8 });
    } else {
      Object.assign(out, { moveX: -nz * e.strafeDir, moveZ: nx * e.strafeDir, moveSpeed: speed * 0.55 });
    }
    return out;
  }

  // --- The preacher ------------------------------------------------------------
  function hurtPreacher(e, dmg, opts) {
    const p = e.preacher;
    const dealt = Math.min(p.hp, dmg);
    applyLifesteal(opts.weapon, dealt);
    p.hp -= dealt;
    e.flash = 1;
    state.run.damageDealt += dealt;
    if (opts.hitPoint) spawnFloater(new THREE.Vector3(opts.hitPoint.x, opts.hitPoint.y + 0.22, opts.hitPoint.z), dealt, opts.isCrit ? 'crit' : '');
    if (p.hp <= 0 && e.info.wyrm) {
      wyrm.wingsBroken(e);
    } else if (p.hp <= 0 && e.info.rig) {
      rig.wheelsBroken(e);
    } else if (p.hp <= 0) {
      e.berserk = true;
      e.speed *= 1.4;
      e.cooldownMul *= 0.6;
      e.chargeCooldown = 0.5;
      if (e.attack?.type === 'fan') { e.attacking = false; e.attack = null; }
      showBanner('THE PREACHER FALLS', 'BERSERK', 'No more fire. The giant comes for you.', 2200, true);
      audio.bossRoar();
      addShake(0.6);
      sparks.burst(new THREE.Vector3(e.x, 3.6, e.z), '#ff5a26', 46, { speedMin: 3, speedMax: 9, lifeMin: 0.4, lifeMax: 0.9, gravity: -4 });
    }
    return { killed: false, dmg: dealt };
  }

  function drawBar(boss) {
    if (!boss.preacher) return;
    els.bossPreacherFill.style.width = `${clamp((boss.preacher.hp / boss.preacher.maxHp) * 100, 0, 100)}%`;
    const [whole, broken] = boss.info.wyrm ? ['WINGS', 'WINGS BROKEN · GROUNDED'] : boss.info.rig ? ['WHEELS', 'WHEELS BROKEN · STRANDED'] : ['PREACHER', 'PREACHER DOWN · BERSERK'];
    els.bossPreacherName.textContent = boss.preacher.hp > 0 ? whole : broken;
  }

  return { setup, update, hurtPreacher, drawBar };
}
