// Damage to enemies: wards and health, elemental effects, legendary hit effects and
// damage over time.
import * as THREE from 'three';
import { clamp } from './render.js';
import { refreshDot } from './status.js';
import { ENEMY_INFO } from './enemies.js';
import { ARMOUR } from './rigmoves.js';

export function createDamage({
  state, player, enemies, els, audio, sparks, dust, tmpV1, randRange, spawnEnemy, showBanner, spawnFloater, spawnTracer,
  addShake, igniteBarrels, resolveEnemyCircle, hurtPreacher, rangeHit, killEnemy, onImpact = null, onBountyEvent = null,
}) {
  function summonAdds(e) {
    const add = e.info.adds || 'stalker';
    for (const side of [-1, 1]) {
      let x = e.x + side * (e.radius + 0.8), z = e.z;
      const [gx, gz] = state.layout.cellOf(x, z);
      if (!state.layout.floorAt(gx, gz)) { x = e.x; z = e.z + side * 1.6; }
      spawnEnemy(add, x, z);
    }
    showBanner(`${ENEMY_INFO[e.kind].label.toUpperCase()} CALLS`, add === 'bomber' ? 'FUSE PILGRIMS' : 'RUNNERS', 'Cut them down or keep moving.', 1600, true);
    audio.bossRoar();
  }

  // Take damage off an enemy: ward first, then health. Returns the health actually lost.
  function damageHealth(e, amount, weapon, element) {
    if (e.dummy) return amount; // targets never lose health, so nothing feeds lifesteal
    let dmg = amount;
    if (e.ward > 0) {
      const power = element === 'shock' ? 2 : 1;
      const soaked = Math.min(e.ward, dmg * power);
      e.ward -= soaked;
      dmg = Math.round(dmg - soaked / power);
      if (e.ward <= 0) {
        showBanner('THE WARD BREAKS', 'HIT IT NOW', 'The champion is exposed.', 1500, true);
        audio.shieldBreak();
      }
    }
    if (!e.info.prop) applyLifesteal(weapon, Math.min(dmg, e.hp));
    e.hp -= dmg;
    if (e.summonsAt?.length && e.hp > 0 && e.hp <= e.maxHp * e.summonsAt[0]) {
      e.summonsAt.shift();
      if (e.kind === 'tyrant') e.tollPending = true;
      summonAdds(e);
    }
    return dmg;
  }

  // --- Damage and elemental effects -----------------------------------------
  function getProcChance(w) {
    const base = { common: 0.1, uncommon: 0.2, rare: 0.26, epic: 0.32, legendary: 0.42 }[w.rarity] || 0.2;
    return base + (w.manufacturerKey === 'malice' ? 0.08 : w.manufacturerKey === 'voidtech' ? 0.04 : 0);
  }
  function applyBurn(e, w, dmg) {
    refreshDot(e.status.burn, Math.max(w.stats.damage * 0.4, dmg * 0.45), w, 3.2);
  }
  function applyCorrode(e, w) {
    refreshDot(e.status.corrode, w.stats.damage * 0.3, w, 4.2);
  }
  function applySlow(e, seconds = 2.8) {
    e.slowTimer = Math.max(e.slowTimer, e.info.boss ? seconds * 0.55 : seconds);
  }
  function nearestOtherEnemy(target, maxDist) {
    let best = null, bestD = maxDist;
    for (const e of enemies) {
      if (e === target || e.dead || e.spawning) continue;
      const d = Math.hypot(e.x - target.x, e.z - target.z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function explodeAt(point, damage, radius, primary, w) {
    audio.explosion();
    addShake(0.32);
    sparks.burst(point, '#ff8a3a', 30, { speedMin: 3, speedMax: 10, lifeMin: 0.24, lifeMax: 0.6, gravity: -6 });
    dust.burst(point, '#4a2f2a', 12, { speedMin: 1.5, speedMax: 4, lifeMin: 0.5, lifeMax: 0.9, gravity: 0, up: 1.1 });
    let killedAny = false;
    igniteBarrels(point.x, point.z, radius);
    for (const e of [...enemies]) {
      if (e.dead || e.spawning || e === primary) continue;
      const d = Math.hypot(point.x - e.x, point.z - e.z);
      if (d < radius + e.radius) {
        const fall = clamp(1 - (d / (radius + e.radius)) * 0.45, 0.5, 1);
        const res = applyDamage(e, Math.max(1, Math.round(damage * fall)), { element: 'fire', weapon: w, hitPoint: new THREE.Vector3(e.x, 1.35, e.z) });
        if (res.killed) killedAny = true;
      }
    }
    return killedAny;
  }

  const RAM_SHOVE = 0.28; // metres for each pellet that lands

  function handleOnHit(w, target, dmg, hit, opts = {}) {
    let killedAny = false;
    const el = w.element;
    const proc = Math.random() < getProcChance(w);
    if (el === 'fire' && proc) applyBurn(target, w, dmg);
    else if (el === 'corrosive' && proc) applyCorrode(target, w);
    else if (el === 'cryo' && proc) applySlow(target, 2.8);
    else if (el === 'shock' && proc) {
      const other = nearestOtherEnemy(target, 6.5);
      if (other) {
        const a = new THREE.Vector3(target.x, 1.35, target.z);
        const b = new THREE.Vector3(other.x, 1.3, other.z);
        spawnTracer(a, b, '#7fdcff', { jagged: true, life: 0.16, opacity: 1 });
        const res = applyDamage(other, Math.max(1, Math.round(dmg * 0.35)), { element: 'shock', weapon: w, hitPoint: b.clone() });
        if (res.killed) killedAny = true;
        sparks.burst(b, '#7fdcff', 8, { speedMin: 1.5, speedMax: 4.5, lifeMin: 0.15, lifeMax: 0.35, gravity: -4 });
      }
    }

    // Legendary red-text effects.
    // The Ram shoves what it hits. Bosses and targets do not budge.
    if (w.effect === 'ram' && !target.dead && !target.dummy && !target.info.boss && !target.info.prop) {
      const dx = target.x - player.pos.x, dz = target.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
      target.x += (dx / d) * RAM_SHOVE;
      target.z += (dz / d) * RAM_SHOVE;
      resolveEnemyCircle(target, target.radius);
    }
    if (w.effect === 'headhunter' && opts.isCrit) applySlow(target, 3.2);
    if (w.name === 'Grave Tide') applySlow(target, 2.8);
    if (w.effect === 'chain') {
      const other = nearestOtherEnemy(target, 7.0);
      if (other) {
        const a = new THREE.Vector3(target.x, 1.55, target.z);
        const b = new THREE.Vector3(other.x, 1.4, other.z);
        spawnTracer(a, b, '#8fe2ff', { jagged: true, life: 0.14, opacity: 1 });
        const res = applyDamage(other, Math.max(1, Math.round(dmg * 0.3)), { element: 'shock', weapon: w, hitPoint: b.clone() });
        if (res.killed) killedAny = true;
        sparks.burst(b, '#8fe2ff', 6, { speedMin: 1.2, speedMax: 4, lifeMin: 0.12, lifeMax: 0.3, gravity: -3 });
      }
    }
    if (w.effect === 'explosive' && hit && hit.point) {
      if (explodeAt(hit.point, dmg * 0.55, 3.6, target, w)) killedAny = true;
    }
    return killedAny;
  }

  // Lifesteal guns heal from every hit they cause, including damage over time.
  // Fractions of a point add up; overkill does not count.
  function applyLifesteal(w, dealt) {
    if (!w || w.effect !== 'lifesteal' || player.hp <= 0) return;
    const rate = w.name === 'Grave Tide' ? 0.1 : 0.08;
    const before = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + dealt * rate);
    if (player.hp > before && onBountyEvent) onBountyEvent({ type: 'heal' });
  }

  function applyDamage(enemy, amount, opts = {}) {
    if (!enemy || enemy.dead || enemy.spawning) return { killed: false, dmg: 0 };
    // A dazed giant takes half again as much. A rig's plating turns most of a shot
    // that misses its rider, until its wheels are gone.
    const plated = enemy.info.rig && opts.weak === false && !opts.preacher && enemy.preacher?.hp > 0;
    const dmg = Math.max(1, Math.round(amount * (enemy.charge?.phase === 'stall' ? 1.5 : 1) * (plated ? ARMOUR : 1)));
    if (opts.preacher && enemy.preacher?.hp > 0 && !(enemy.ward > 0)) return hurtPreacher(enemy, dmg, opts);
    damageHealth(enemy, dmg, opts.weapon, opts.element);
    enemy.flash = 1;
    if (onImpact) onImpact(enemy, opts);
    enemy.barVisibleTimer = 4.5;
    enemy.staggerT = Math.min(1, enemy.staggerT + (opts.isCrit ? 0.4 : 0.16));
    if (!enemy.dummy) state.run.damageDealt += dmg;
    else rangeHit(enemy, dmg, performance.now());

    if (enemy.info.boss && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.35) {
      enemy.enraged = true;
      enemy.speed *= 1.22;
      els.bossFill.classList.add('enraged');
      els.bossSub.textContent = 'ENRAGED · KILL IT QUICKLY';
      showBanner(`${ENEMY_INFO[enemy.kind].label.toUpperCase()} BURNS BRIGHTER`, 'ENRAGED', 'Its attacks are faster. Keep moving.', 2200, true);
      audio.bossRoar();
      addShake(0.5);
      sparks.burst(new THREE.Vector3(enemy.x, 2.2, enemy.z), '#ff6a2a', 46, { speedMin: 3, speedMax: 10, lifeMin: 0.4, lifeMax: 0.9, gravity: 1 });
    }

    if (opts.hitPoint && !opts.noNumber) {
      let cls = '';
      if (opts.isCrit) cls = 'crit';
      else if (opts.element === 'fire') cls = 'fire';
      else if (opts.element === 'shock') cls = 'shock';
      else if (opts.element === 'corrosive') cls = 'corrode';
      else if (opts.element === 'cryo') cls = 'cryo';
      spawnFloater(new THREE.Vector3(opts.hitPoint.x, opts.hitPoint.y + 0.22, opts.hitPoint.z), dmg, cls);
    }
    if (enemy.hp <= 0) {
      killEnemy(enemy, opts);
      return { killed: true, dmg };
    }
    return { killed: false, dmg };
  }

  function tickStatuses(enemy, dt) {
    const st = enemy.status;
    for (const key of ['burn', 'corrode']) {
      const s = st[key];
      if (s.time <= 0) continue;
      s.time -= dt;
      s.tick += dt;
      if (s.tick >= 0.5) {
        s.tick -= 0.5;
        const dmg = Math.max(1, Math.round(s.dps * 0.5));
        damageHealth(enemy, dmg, s.weapon, key);
        enemy.flash = Math.max(enemy.flash, 0.35);
        if (!enemy.dummy) state.run.damageDealt += dmg;
        else rangeHit(enemy, dmg, performance.now());
        if (state.mode === 'playing') {
          tmpV1.set(enemy.x + randRange(-0.3, 0.3), Math.min(enemy.height * 0.66, 1.7), enemy.z + randRange(-0.25, 0.25));
          spawnFloater(tmpV1, dmg, key === 'burn' ? 'fire' : 'corrode');
          sparks.burst(new THREE.Vector3(enemy.x, 1.25, enemy.z), key === 'burn' ? '#ff7a2a' : '#9be22d', 3, { speedMin: 0.6, speedMax: 2.2, lifeMin: 0.25, lifeMax: 0.5, gravity: 1.6 });
        }
        if (enemy.hp <= 0) {
          killEnemy(enemy, {});
          return;
        }
      }
    }
  }

  return { handleOnHit, applyLifesteal, applyDamage, tickStatuses };
}
