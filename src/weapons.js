// The guns in your hands: firing, reloading, swapping and picking them up.
import * as THREE from 'three';
import { RARITIES, rarityOf, elementOf, salvageRefund } from './loot.js';
import { vibratePad } from './gamepad.js';
import { GUN_SLOTS, STORE_LIMIT, slotFor, isBetter } from './slots.js';
import { bufferedClick } from './run.js';
import { RULES } from './rules.js';
import { clamp } from './render.js';

export function createWeapons({
  tutorial, camera, tmpV1, vm, player, aimStats, state, shotRay, spawnTracer, applyDamage, handleOnHit, sparks,
  explodeBarrel, triggerHitmarker, input, settings, BLOOM_PER_SHOT, RECOIL, addShake, audio, updateHudWeapons,
  activeWeapon, showToast, setViewmodel, countLegendary, pickups, removePickupAt, lendAmmo, updateCreditsHud, onWallHit,
}) {
  function fireWeapon(w) {
    if (!w) return;
    tutorial.note('shoot');
    if (!w.infinite) w.mag = Math.max(0, w.mag - 1);
    camera.updateMatrixWorld(true);
    const muzzlePos = tmpV1;
    if (vm.model && vm.model.userData.muzzle) vm.model.userData.muzzle.getWorldPosition(muzzlePos);
    else camera.getWorldPosition(muzzlePos);
    const origin = camera.position;
    const baseDir = new THREE.Vector3();
    camera.getWorldDirection(baseDir);
    const right = new THREE.Vector3().crossVectors(baseDir, camera.up).normalize();
    if (right.lengthSq() < 0.001) right.set(1, 0, 0);
    const up = new THREE.Vector3().crossVectors(right, baseDir).normalize();
    const spreadBase = w.stats.spread * (1 + player.bloom * 0.9 + (player.sprinting ? 0.7 : 0) + (player.grounded ? 0 : 0.8))
      * THREE.MathUtils.lerp(1, aimStats().spread, player.aim);
    const pellets = w.stats.pellets;
    const el = elementOf(w);
    const tracerColor = w.element === 'none' ? rarityOf(w).color : el.color;
    const targets = state.rayTargets;
    let anyHit = false, anyCrit = false, anyKill = false;

    for (let i = 0; i < pellets; i++) {
      const dir = baseDir.clone();
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * spreadBase;
      dir.addScaledVector(right, Math.cos(ang) * rad).addScaledVector(up, Math.sin(ang) * rad).normalize();
      shotRay.set(origin, dir);
      shotRay.near = 0;
      shotRay.far = 140;
      const hits = shotRay.intersectObjects(targets, true);
      let hit = null;
      for (const h of hits) {
        if (h.object.userData.outline || h.object.userData.barrel?.exploded) continue;
        hit = h;
        break;
      }
      const endPoint = hit ? hit.point.clone() : origin.clone().addScaledVector(dir, 75);
      spawnTracer(muzzlePos, endPoint, tracerColor, { life: w.type === 'sniper' ? 0.1 : pellets > 1 ? 0.045 : 0.06, opacity: w.type === 'sniper' ? 1 : 0.85 });
      if (!hit) continue;
      const enemy = hit.object.userData.enemy;
      const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : dir.clone().negate();
      if (enemy && !enemy.dead) {
        anyHit = true;
        let dmg = w.stats.damage;
        if (w.stats.falloff > 0) dmg *= clamp(1.15 - hit.distance / 34, 0.32, 1);
        const isHead = !!hit.object.userData.head;
        const isCrit = isHead || Math.random() < 0.055;
        if (isCrit) { dmg *= w.stats.crit; anyCrit = true; }
        if (enemy.status.corrode.time > 0) dmg *= 1.25;
        dmg = Math.max(1, Math.round(dmg));
        const res = applyDamage(enemy, dmg, { isCrit, isHead, preacher: !!hit.object.userData.preacher, weak: !!hit.object.userData.weak, element: w.element, weapon: w, hitPoint: hit.point, normal });
        if (res.killed) anyKill = true;
        if (res.killed && isHead && player.gearMods.effects.headreload && !w.infinite) {
          w.mag = w.stats.mag;
          cancelReload();
        }
        if (handleOnHit(w, enemy, dmg, hit, { isCrit, isHead })) anyKill = true;
        sparks.burst(hit.point, w.element === 'none' ? '#ffd08a' : el.color, isCrit ? 9 : 5, {
          speedMin: 1.5, speedMax: 5, lifeMin: 0.18, lifeMax: 0.4, gravity: -8, dir: normal.clone().multiplyScalar(0.7), spread: 2.4,
        });
      } else if (hit.object.userData.barrel) {
        explodeBarrel(hit.object.userData.barrel);
      } else {
        onWallHit(hit.point, normal);
        sparks.burst(hit.point, '#ffd9a6', 4, { speedMin: 1, speedMax: 3.5, lifeMin: 0.15, lifeMax: 0.32, gravity: -8, dir: normal.clone().multiplyScalar(0.7), spread: 2.2 });
      }
    }
    if (anyHit) triggerHitmarker(anyKill, anyCrit);
    vibratePad(input.pad, settings, anyKill ? 'kill' : anyHit ? 'hit' : 'shoot');

    // Recoil, feedback, sound.
    player.fireCooldown = 1 / w.stats.fireRate;
    player.bloom = Math.min(1.25, player.bloom + (BLOOM_PER_SHOT[w.type] || 0.2));
    player.recoilPitch += (RECOIL[w.type] || 0.01) * (1 + player.bloom * 0.15);
    player.recoilYaw += (Math.random() - 0.5) * (RECOIL[w.type] || 0.01) * 0.7;
    player.fovKick = Math.max(player.fovKick, w.type === 'shotgun' || w.type === 'sniper' ? 0.9 : 0.25);
    vm.kick = 1;
    vm.flash = 0.05;
    const fl = vm.model && vm.model.userData.flash;
    if (fl) {
      fl.rotation.z = Math.random() * Math.PI * 2;
      fl.scale.setScalar(w.type === 'shotgun' || w.type === 'sniper' ? 1.4 : w.type === 'pistol' ? 1.0 : 0.8);
    }
    addShake(w.type === 'shotgun' ? 0.24 : w.type === 'sniper' ? 0.22 : 0.07);
    audio.shoot(w.type);
    if (!w.infinite && w.mag <= 0 && w.reserve > 0) startReload();
    updateHudWeapons();
  }

  function tryJump() {
    if (state.mode !== 'playing' || !player.grounded) return;
    player.vel.y = 6.5;
    player.grounded = false;
    player.sprinting = false;
  }

  function startReload() {
    const w = activeWeapon();
    if (!w || player.reloading || player.swapTimer > 0) return;
    if (w.infinite) return;
    if (w.mag >= w.stats.mag) return;
    if (w.reserve <= 0) {
      if (w.mag <= 0) showToast('No reserve ammo for this gun. Switch weapons.', 1500);
      return;
    }
    tutorial.note('reload');
    player.reloading = true;
    player.reloadTimer = 0;
    player.reloadTotal = w.stats.reload / (1 + (player.gearMods.reload || 0) / 100);
    audio.reloadStart(w.type, player.reloadTotal);
  }
  function finishReload() {
    if (!player.reloading) return;
    player.reloading = false;
    player.reloadTimer = 0;
    const w = activeWeapon();
    if (w) {
      const need = w.stats.mag - w.mag;
      if (need > 0) {
        const take = Math.min(need, w.reserve);
        w.mag += take;
        w.reserve -= take;
      }
    }
    audio.reloadDone();
    updateHudWeapons();
  }
  function cancelReload() {
    audio.reloadCancel();
    player.reloading = false;
    player.reloadTimer = 0;
  }

  function updateWeapon(dt, t) {
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.meleeCooldown = Math.max(0, player.meleeCooldown - dt);
    player.bombCooldown = Math.max(0, player.bombCooldown - dt);
    if (player.swapTimer > 0) player.swapTimer -= dt;
    // A click that captures the mouse or leaves a menu must not fire a round.
    if (state.time < (state.fireGuardUntil || 0)) { input.fireJustPressed = false; return; }
    if (input.fireJustPressed) input.fireBufferedAt = performance.now();
    if (player.reloading) {
      player.reloadTimer += dt;
      if (player.reloadTimer >= player.reloadTotal) finishReload();
      input.fireJustPressed = false;
      return;
    }
    const w = activeWeapon();
    if (!w) { input.fireJustPressed = false; return; }
    // SIDEARM ONLY: other guns stay silent for the floor.
    if (RULES[state.layout?.rule]?.pistolOnly && w.type !== 'pistol') {
      if (input.fireJustPressed) { audio.empty(); showToast('SIDEARM ONLY · Only pistols fire on this floor.', 1500); }
      input.fireJustPressed = false;
      return;
    }
    // A semi-automatic gun keeps a click for a moment if the gun is not ready yet.
    const want = w.auto ? input.fireHeld : bufferedClick(performance.now(), input.fireBufferedAt, input.fireJustPressed);
    if (want && player.fireCooldown <= 0 && player.swapTimer <= 0) {
      input.fireBufferedAt = -1e9;
      if (!w.infinite && w.mag <= 0) {
        if (w.reserve > 0) startReload();
        else {
          audio.empty();
          player.fireCooldown = 0.25;
          if (input.fireJustPressed) showToast(state.touch ? 'Out of ammo. Switch to another gun.' : 'Out of ammo. Switch weapons with 1–4 or the mouse wheel.', 1500);
        }
      } else {
        fireWeapon(w);
      }
    }
    input.fireJustPressed = false;
  }

  function equipWeapon(index, animate = true) {
    const w = player.weapons[index];
    if (!w) return;
    if (player.reloading) cancelReload();
    player.slot = index;
    setViewmodel(w);
    vm.swap = animate ? 1 : 0;
    vm.sprintBlend = 0;
    player.swapTimer = animate ? 0.28 / (1 + (player.gearMods.swap || 0) / 100) : 0;
    player.fireCooldown = Math.max(player.fireCooldown, 0.16);
    updateHudWeapons();
  }

  function switchWeapon(index) {
    if (index === player.slot) return;
    if (!player.weapons[index]) {
      if (state.mode === 'playing') { audio.empty(); }
      return;
    }
    equipWeapon(index, true);
    audio.ui();
  }

  function cycleWeapon(dir) {
    for (let step = 1; step <= 4; step++) {
      const i = (player.slot + dir * step + 8) % 4;
      if (player.weapons[i]) { switchWeapon(i); return; }
    }
  }

  function onWeaponPicked(w) {
    const tier = RARITIES[w.rarity].tier;
    if (w.rarity === 'legendary') {
      countLegendary(w);
      audio.legendaryDrop();
      sparks.burst(new THREE.Vector3(player.pos.x - Math.sin(player.yaw) * 1.2, 1.15, player.pos.z - Math.cos(player.yaw) * 1.2), RARITIES.legendary.color, 30, { speedMin: 1.5, speedMax: 5, lifeMin: 0.4, lifeMax: 0.9, gravity: 1.2 });
      showToast(`LEGENDARY ACQUIRED — ${w.name}`, 2500);
    } else {
      audio.pickup(tier);
      showToast(`Picked up ${w.name}`, 1500);
    }
  }

  // Keep a gun for the Gun Cage. Past the limit the cheapest is scrapped, so nothing is lost.
  function storeGun(w) {
    state.stash.push(w);
    if (state.stash.length <= STORE_LIMIT) return;
    let low = 0;
    state.stash.forEach((g, i) => { if (salvageRefund(g) < salvageRefund(state.stash[low])) low = i; });
    state.credits += salvageRefund(state.stash.splice(low, 1)[0]);
    updateCreditsHud();
  }

  // Each kind of gun has its own slot. Walking over one (`auto`) puts it there when it
  // is better than what you have, and switches to it; otherwise it is stored. Taking one by hand equips it.
  function pickupWeapon(pickup, auto = false) {
    if (!pickup || pickup.kind !== 'weapon' || !pickups.includes(pickup)) return;
    const w = pickup.weapon;
    const idx = slotFor(w.type);
    const old = player.weapons[idx];
    removePickupAt(pickup);
    state.promptKey = '';
    if (auto && !isBetter(w, old)) {
      storeGun(w);
      audio.pickup(RARITIES[w.rarity].tier);
      showToast(`Stored ${w.name}. Your ${GUN_SLOTS[idx].label.toLowerCase()} is better.`, 1500);
      return;
    }
    player.weapons[idx] = w;
    lendAmmo(w);
    // An upgrade flips to your hands, and so does a first gun of a kind that hits harder than
    // the one you are holding.
    if (!auto || idx === player.slot || !activeWeapon()) equipWeapon(idx, false);
    else if (old || w.dps > activeWeapon().dps) equipWeapon(idx, true);
    else updateHudWeapons();
    onWeaponPicked(w);
    if (!old) return;
    storeGun(old);
    const pct = Math.round((w.dps / old.dps - 1) * 100);
    if (w.rarity !== 'legendary') showToast(`NEW ${GUN_SLOTS[idx].label}: ${w.name}${pct > 0 ? ` · +${pct}% damage` : ''}`, 2200);
  }

  return {
    fireWeapon, tryJump, startReload, cancelReload, updateWeapon, equipWeapon, switchWeapon, cycleWeapon,
    onWeaponPicked, pickupWeapon,
  };
}
