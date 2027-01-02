// The life of a floor: loading it, the prep room, waking packs and arena waves,
// clearing it, the Ash Clock sealing it and the gate to the next one.
import * as THREE from 'three';
import { generateLayout, CHAMPIONS, bossFor } from './dungeon.js';
import { MISSIONS, mothersFlats } from './war.js';
import { themeFor } from './themes.js';
import { buildCamp } from './camp.js';
import { RULES, floorRule, applyRule } from './rules.js';
import { generateWeapon, generateGear } from './loot.js';
import { floorSeed } from './run.js';
import { ENEMY_INFO } from './enemies.js';
import { toonMaterial, boxMesh, cylMesh } from './render.js';

export function createFloors({
  els, state, war, practice, input, clearKeys, updateClockHud, echoes, commitRunRecord, pickRandom,
  renderEndStats, ensurePadFocus, audio, enemies, scene, disposeTree, pickups, removePickupAt, bolts, clearBombs,
  clearTracers, sparks, dust, world, refreshWorldHitMeshes, rebuildRayTargets, player, cancelReload, showBanner, spawnCage, sortGear,
  championName, startRun, echoTime, startFloorClock, spawnGearPickup, showToast, updateVitalsHud, updateHudDynamic, resume,
  spawnWeaponPickup, spawnMarketStall, updateHudWeapons, spawnEnemy, newPickupId, lootLevel, wallBetween,
  addShake, settleClockOnClear, GRADE_CREDIT_MULT, addCredits, addXp, spawnTimeCache, GRADE_LABEL,
  formatDuration, spawnPickup, saveRecord, record, saveDailyResult, saveDailyStreak, refreshRecordUI, showVictory,
  exitLine, preloadEnemyModels = () => {}, bounty = null, trophyFloor = () => {}, trophyDepth = () => {},
}) {
  // ---------------------------------------------------------------------------
  // Floors: random dungeons, room ambushes and the rune gate
  // ---------------------------------------------------------------------------
  const FLOOR_TITLES = ['FIRST BLOOD', 'THE CHOIR WAKES', 'DUST AND SCREAMING', 'NO GODS LEFT', 'SOMETHING BIGGER', 'ASH AND IRON', 'THEY KEEP COMING', 'THE PIT HUNGERS', 'NO WAY OUT', 'THE PULPIT'];
  const MENU_SEED = 20261227;

  function setGateNote(show, label, sub) {
    if (!show) { els.gateNote.classList.add('hidden'); return; }
    const labelEl = els.gateNote.querySelector('.int-label');
    if (labelEl && label != null) labelEl.textContent = label;
    if (sub != null) els.gateSub.textContent = sub;
    els.gateNote.classList.remove('hidden');
  }

  // Time is up: the gate turns to stone and the run ends. The player does not die.
  function sealFloor() {
    if (state.mode !== 'playing' || state.floorCleared) return;
    if (state.war) { war.fail('time'); return; }
    if (state.practice) { practice.lost('time'); return; }
    const c = state.clock;
    c.left = 0;
    if (echoTime().offer('time')) return;
    c.active = false;
    c.sealed = true;
    state.mode = 'sealed';
    if (!state.echoDeclined) audio.deathSting();
    state.endedAt = performance.now();
    input.fireHeld = false;
    input.mouseFireHeld = false;
    input.fireJustPressed = false;
    clearKeys();
    state.pointerFallback = false;
    state.prevHadLock = false;
    els.lookNote.classList.add('hidden');
    if (document.pointerLockElement === els.canvas) {
      try { document.exitPointerLock(); } catch (err) { /* ignore */ }
    }
    state.locked = false;
    document.body.classList.remove('playing-cursor');
    els.interactPrompt.classList.add('hidden');
    els.ammoWarning.classList.add('hidden');
    els.reloadCue.classList.add('hidden');
    els.bossBar.classList.add('hidden');
    els.gateNote.classList.add('hidden');
    updateClockHud();
    const left = echoes.leave();
    commitRunRecord(true);
    const lines = [
      'The Ash Clock hit zero. The gate turned to stone.',
      'You did not fall to the Choir. You simply ran out of time.',
      `Depth ${state.wave} did not fall in time.`,
      'The Pit only opens for the quick.',
    ];
    els.sealedLine.textContent = left ? `Your echo stays at depth ${left.depth} with your ${left.gun.name}.` : pickRandom(lines);
    renderEndStats(els.sealedStats);
    els.sealed.classList.remove('hidden');
    ensurePadFocus();
    audio.gateSealed();
  }

  function clearFloorEntities() {
    returnAmmo();
    state.prep = false;
    exitLine.hide();
    if (bounty) bounty.clear();
    for (const e of enemies) {
      scene.remove(e.group);
      disposeTree(e.group);
      if (e.barEl) e.barEl.remove();
    }
    enemies.length = 0;
    for (const p of [...pickups]) removePickupAt(p);
    pickups.length = 0;
    for (const b of bolts) scene.remove(b.group);
    bolts.length = 0;
    clearBombs();
    clearTracers();
    sparks.reset();
    dust.reset();
    els.enemyBars.innerHTML = '';
    els.floaters.innerHTML = '';
    els.lootFeed.innerHTML = '';
    state.boss = null;
    els.bossBar.classList.add('hidden');
    els.bossFill.classList.remove('enraged');
    state.nearestPickup = null;
    state.promptKey = '';
    state.floorSpawns = [];
    state.pit = { waves: 0, waveIndex: -1, queue: [], nextWaveTimer: 0 };
    state.waveInProgress = false;
    state.floorCleared = false;
    state.gateOpen = false;
    state.victoryPending = false;
    state.victoryTimer = 0;
    els.gateNote.classList.add('hidden');
    els.interactPrompt.classList.add('hidden');
    els.ammoWarning.classList.add('hidden');
    els.reloadCue.classList.add('hidden');
    state.rayTargets = [];
  }

  // Build a fresh random floor, move the player to its entry pad and arm the ambushes.
  function beginFloor(n, seed, kind) {
    if (state.run) state.run.floorHurt = false;
    if (!state.war && !state.practice) trophyDepth(n);
    // Leaving the safe room: the guns in the cage stay in it.
    if (state.prep && !state.war && !state.practice) {
      state.stash = pickups.filter((p) => p.kind === 'weapon').map((p) => p.weapon).slice(-8);
    }
    const layout = generateLayout({ depth: n, seed: seed ?? floorSeed(state.seed.seed, n), kind });
    war.prepare(layout);
    layout.theme = themeFor(n, state.seed.seed);
    if (!state.war && !state.practice && layout.kind !== 'boss') applyRule(layout, floorRule(n, state.seed));
    if (state.practice === 'mother') { layout.land = 'salt'; mothersFlats(layout); }
    // The dragon fights over the same kind of ground: open, with rocks to hide behind.
    if (state.practice === 'wyrm') { layout.land = 'salt'; mothersFlats(layout, 'wyrm'); }
    // Build the enemy models this floor uses now, during the floor load, so they do
    // not stall a frame when a pack wakes. Kinds not built yet are made on first spawn.
    const kinds = new Set();
    const want = (k) => { if (k) kinds.add(k); };
    for (const s of layout.spawns || []) want(s.kind);
    for (const wave of layout.waves || []) for (const s of wave) want(s.kind);
    for (const g of layout.chest?.guards || []) want(g);
    if (layout.stores?.length) want('stores');
    for (const k of [...kinds]) want(ENEMY_INFO[k]?.adds);
    preloadEnemyModels([...kinds]);
    els.waveChip.classList.remove('hidden');
    state.layout = layout;
    state.wave = n;
    if (bounty) {
      if (state.practice || (state.war && !state.war.mission)) bounty.clear();
      else bounty.start(layout, n);
    }
    state.waveInProgress = true;
    state.floorCleared = false;
    state.gateOpen = false;
    exitLine.hide();
    state.discovered = new Set();
    state.flowTimer = 0;
    state.pit = { waves: 0, waveIndex: -1, queue: [], nextWaveTimer: 0 };
    state.floorSpawns = layout.waves ? [] : layout.spawns.map((s) => ({ ...s, awake: false }));
    if (layout.waves) {
      state.pit.waves = layout.waves.length;
      state.pit.nextWaveTimer = 0.9;
    }
    world.setFloor(layout);
    refreshWorldHitMeshes();
    rebuildRayTargets();
    layout.updateFlow(layout.entry.x, layout.entry.z);
    for (const pile of layout.stores || []) spawnEnemy('stores', pile.x, pile.z);
    if (layout.chest) spawnChest(layout.chest);
    const echo = state.war || state.practice ? null : echoes.place(layout);
    player.pos.set(layout.entry.x, 0, layout.entry.z);
    player.vel.set(0, 0, 0);
    player.yaw = layout.entry.yaw;
    player.pitch = 0;
    player.grounded = true;
    player.sprinting = false;
    player.strafeAmt = 0;
    cancelReload();
    revealAroundPlayer();
    els.hudWave.textContent = n;
    els.hudWaveTotal.textContent = '∞';
    if (state.war) {
      const mission = MISSIONS[state.war.mission]; // none while the camp is being set up
      if (mission) showBanner('THE SALT GRAVES', mission.name, mission.banner || `Kill all ${layout.waves.length} waves.`, 2800, false);
    } else if (layout.kind === 'boss') {
      if (n === 10) showBanner('DEPTH 10 · FINAL CHAMPION', 'THE PULPIT', 'Kill the champion. Break the Choir.', 3200, true);
      else showBanner(`DEPTH ${n} · CHAMPION`, championName(layout.champion, bossFor(n)), CHAMPIONS[layout.champion].rule, 3000, true);
    } else if (layout.kind === 'arena') {
      showBanner(`DEPTH ${n} · THE PIT`, 'ARENA · HOLD THE PIT', `Survive ${layout.waves.length} waves. The gate opens when the pit is empty.`, 2800, false);
    } else {
      showBanner(`DEPTH ${n}`, FLOOR_TITLES[n - 1] || 'DEEPER STILL', n === 1 ? 'Gear up. Beat the Ash Clock. Go down.' : 'New ground. Same hunger.', 2500, false);
    }
    const rule = RULES[layout.rule];
    const twistName = state.seed.kind === 'weekly' ? 'WEEKLY TWIST' : state.seed.kind === 'daily' ? 'DAILY TWIST' : 'FLOOR RULE';
    if (rule) showBanner(`DEPTH ${n}${layout.kind === 'arena' ? ' · ARENA' : ''} · ${twistName}`, rule.name, rule.text, 4000, true);
    // Every floor starts with full magazines. Spare rounds pay for it first.
    player.reloading = false;
    for (const w of player.weapons) {
      if (!w || w.infinite) continue;
      w.reserve = Math.max(0, w.reserve - Math.max(0, w.stats.mag - w.mag));
      w.mag = Math.max(w.mag, w.stats.mag);
    }
    updateHudWeapons();
    // Arm the Ash Clock and fire floor-start gear effects.
    startFloorClock(layout);
    if (player.gearMods.effects.warden) player.shield = player.maxShield;
    // Depth 1 always hands over a Plating and Boots so the gear system shows up at once.
    if (n === 1 && !state.war && !state.practice) {
      const dx = layout.exit.x - layout.entry.x, dz = layout.exit.z - layout.entry.z;
      const dl = Math.hypot(dx, dz) || 1;
      const fx = layout.entry.x + (dx / dl) * 3.2, fz = layout.entry.z + (dz / dl) * 3.2;
      spawnGearPickup(generateGear({ slot: 'plating', rarity: 'common', level: 1 }), fx + 1.1, fz, { arc: false, silent: true });
      spawnGearPickup(generateGear({ slot: 'boots', rarity: 'common', level: 1 }), fx - 1.1, fz, { arc: false, silent: true });
      showToast('You are only human. Your gear is the difference. Walk over the plating and boots.', 3200);
    }
    if (echo) showToast(`Your echo waits on this depth with your ${echo.gun.name}.`, 3600);
    audio.waveStart();
    updateVitalsHud();
    updateHudDynamic(0);
    resume.save();
  }

  // --- Prep room ---------------------------------------------------------------
  // The safe room between depths: no clock, targets to try guns on, the loot you
  // carried in, the Ash Market and an arsenal bench. Its gate leads down.
  function enterPrep() {
    if (state.mode !== 'playing' || state.prep) return;
    const loot = pickups.filter((p) => p.kind === 'weapon' || p.kind === 'gear')
      .map((p) => ({ weapon: p.weapon, gear: p.gear, manual: p.manual }));
    if (!state.war && !state.practice) {
      loot.push(...state.stash.map((weapon) => ({ weapon })));
      state.stash = [];
    }
    clearFloorEntities();
    if (!state.war && !state.practice) echoes.commit();
    state.prep = true;
    state.upgradesFloor = 0;
    const layout = generateLayout({ depth: state.wave, seed: floorSeed(state.seed.seed, state.wave), prep: true });
    layout.theme = themeFor(state.wave, state.seed.seed);
    state.layout = layout;
    state.waveInProgress = false;
    state.floorCleared = true;
    state.gateOpen = true;
    state.discovered = new Set();
    // Stop the Ash Clock but keep the time it carries to the next depth.
    state.clock.active = false;
    state.clock.limit = 0;
    if (state.war) layout.land = 'salt'; // the war camp stands out on the salt flats
    world.setFloor(layout);
    if (state.war) world.built.group.add(buildCamp(layout.rooms[0]));
    world.setPortalOpen(!state.war); // the camp has no gate down
    refreshWorldHitMeshes();
    player.pos.set(layout.entry.x, 0, layout.entry.z);
    player.vel.set(0, 0, 0);
    player.yaw = layout.entry.yaw;
    player.pitch = 0;
    player.grounded = true;
    cancelReload();
    revealAroundPlayer();

    const room = layout.rooms[0];
    // Targets down the right side, near to far.
    for (const z of [room.cz + 3, room.cz - 2.5, room.cz - 8]) spawnDummy(room.cx + 6.5, z);
    // Guns go into the cage. Gear is laid out in rows on the left; with more than six
    // rows, the rows squeeze together instead of putting two items on one spot.
    spawnCage(room.cx - 4, room.cz + 1);
    // The best pieces go on and the spares hang in the Gear Cage; any overflow is laid out.
    const found = loot.filter((item) => item.gear);
    const sorted = state.practice ? { rest: found, on: [] } : sortGear(found);
    const gear = sorted.rest;
    if (!state.practice) spawnCage(room.cx - 4, room.cz - 4, 'gearcage');
    const cols = 3;
    const rows = Math.max(1, Math.ceil(gear.length / cols));
    const stepZ = Math.min(2.4, 11.5 / Math.max(1, rows - 1));
    gear.forEach((item, i) => {
      const x = room.minX + 2.2 + (i % cols) * 2.4;
      const z = room.cz - 7 + Math.floor(i / cols) * stepZ;
      spawnGearPickup(item.gear, x, z, { arc: false, silent: true, manual: item.manual });
    });
    for (const item of loot) {
      if (item.weapon) spawnWeaponPickup(item.weapon, room.cx - 4, room.cz + 1, { arc: false, silent: true, manual: item.manual });
    }
    spawnMarketStall(layout, [room.minX + 3.2, room.maxZ - 4]);
    spawnBench(room.maxX - 3.2, room.maxZ - 4);
    spawnPost(room.cx + 4.6, room.cz + 6.5);
    if (state.war) war.setTable(room.cx, room.cz - 0.5);
    for (const w of player.weapons) lendAmmo(w);
    rebuildRayTargets();
    updateHudWeapons();
    state.fireGuardUntil = state.time + 0.3;
    input.fireHeld = false;
    input.mouseFireHeld = false;
    input.fireJustPressed = false;
    clearKeys();
    resume.save();
    els.waveChip.classList.toggle('hidden', !!state.war);
    if (state.war) {
      showBanner('THE WAR CAMP', 'MARSHAL VEY IS WAITING', 'Try your guns, then take a mission from the war table.', 3000, false);
    } else showBanner(`DEPTH ${state.wave} CLEARED`, 'PREP ROOM', 'No clock. Gun Cage, Gear Cage, Training Post, then the gate down.', 3000, false);
    if (sorted.on.length) showToast(`BEST GEAR ON · ${sorted.on.join(' · ')}`, 3600);
  }

  // A practice target: takes hits and shows damage, never fights back or dies.
  function spawnDummy(x, z) {
    const e = spawnEnemy('choirman', x, z);
    e.dummy = true;
    const name = e.barEl && e.barEl.querySelector('.eb-name');
    if (name) name.textContent = 'PRACTICE TARGET';
  }

  function spawnPost(x, z) {
    const group = new THREE.Group();
    const wood = toonMaterial(0x5a3b2c), iron = toonMaterial(0x4b454e), red = toonMaterial(0xb8371f), pale = toonMaterial(0xe8dcc0);
    group.add(boxMesh(0.22, 1.7, 0.22, wood, { pos: [0, 0.85, 0], ink: 1.08, castShadow: true }));
    group.add(boxMesh(0.9, 0.16, 0.9, iron, { pos: [0, 0.08, 0], ink: 1.05 }));
    // A painted target on a board, so it reads as "practise here".
    [[0.52, red], [0.36, pale], [0.2, red]].forEach(([r, mat], i) => {
      group.add(cylMesh(r, r, 0.07, mat, { pos: [0, 1.85, i * 0.05], rot: [Math.PI / 2, 0, 0], segments: 20, ink: 1.03 }));
    });
    group.position.set(x, 0, z);
    group.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z);
    scene.add(group);
    pickups.push({ id: newPickupId(), kind: 'training', group, x, z, y: 0, settled: true, age: 0 });
  }

  function spawnBench(x, z) {
    const group = new THREE.Group();
    const wood = toonMaterial(0x5a3b2c), iron = toonMaterial(0x4b454e), gold = toonMaterial(0xd9a43c);
    group.add(boxMesh(2.2, 0.16, 0.9, wood, { pos: [0, 0.95, 0], ink: 1.04, castShadow: true }));
    for (const side of [-0.95, 0.95]) group.add(boxMesh(0.14, 0.9, 0.7, iron, { pos: [side, 0.45, 0], ink: 1.08 }));
    group.add(boxMesh(2.2, 1.0, 0.1, wood, { pos: [0, 1.55, -0.4], ink: 1.04 }));
    for (const dx of [-0.7, 0, 0.7]) group.add(boxMesh(0.5, 0.14, 0.12, iron, { pos: [dx, 1.55, -0.3], ink: 1.12 }));
    group.add(boxMesh(0.4, 0.12, 0.3, gold, { pos: [0.6, 1.09, 0.1], ink: 1.1 }));
    group.position.set(x, 0, z);
    group.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z);
    scene.add(group);
    pickups.push({ id: newPickupId(), kind: 'bench', group, x, z, y: 0, settled: true, age: 0 });
  }

  // Cursed chest: sealed until the floor is clear. Opening it is a gamble: its guards wake,
  // and the rare loot only falls when every one of them is dead. The gate stays open.
  function spawnChest(chest) {
    const group = new THREE.Group();
    const wood = toonMaterial(0x3b2440), iron = toonMaterial(0x4b454e), gold = toonMaterial(0xd9a43c);
    group.add(boxMesh(1.3, 0.62, 0.8, wood, { pos: [0, 0.31, 0], ink: 1.05, castShadow: true }));
    for (const x of [-0.46, 0.46]) group.add(boxMesh(0.12, 0.66, 0.84, iron, { pos: [x, 0.32, 0], ink: 1.06 }));
    const lid = new THREE.Group();
    lid.position.set(0, 0.62, -0.4);
    lid.add(boxMesh(1.34, 0.26, 0.84, wood, { pos: [0, 0.13, 0.4], ink: 1.05, castShadow: true }));
    for (const x of [-0.46, 0.46]) lid.add(boxMesh(0.12, 0.3, 0.88, iron, { pos: [x, 0.13, 0.4], ink: 1.06 }));
    lid.add(boxMesh(0.2, 0.22, 0.08, gold, { pos: [0, 0.04, 0.84], ink: 1.12 }));
    group.add(lid);
    const seal = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 28), new THREE.MeshBasicMaterial({ color: 0xc04bff, fog: false }));
    seal.rotation.x = -Math.PI / 2;
    seal.position.y = 1.35;
    group.add(seal);
    group.position.set(chest.x, 0, chest.z);
    scene.add(group);
    pickups.push({ id: newPickupId(), kind: 'chest', group, lid, seal, guards: chest.guards, room: chest.room, x: chest.x, z: chest.z, y: 0, settled: true, age: 0, opened: false });
  }

  function openChest(p) {
    if (p.opened || !state.floorCleared || state.prep) return;
    p.opened = true;
    p.seal.visible = false;
    p.lid.rotation.x = -1.9;
    state.promptKey = null;
    // Guards step out around the chest, on open floor, never on top of the player.
    const guards = [...p.guards, 'stalker']; // one more than the pack that used to guard it
    p.foes = [];
    let placed = 0;
    for (let i = 0; i < 16 && placed < guards.length; i++) {
      const a = (i / 16) * Math.PI * 2 * 3 + 0.4;
      const x = p.x + Math.cos(a) * 3.2, z = p.z + Math.sin(a) * 3.2;
      const [gx, gz] = state.layout.cellOf(x, z);
      if (!state.layout.floorAt(gx, gz) || wallBetween(p.x, p.z, x, z) || Math.hypot(x - player.pos.x, z - player.pos.z) < 3) continue;
      p.foes.push(spawnEnemy(guards[placed++], x, z));
    }
    // A cramped corner still owes the fight.
    for (; placed < guards.length; placed++) p.foes.push(spawnEnemy(guards[placed], p.x, p.z));
    audio.bossRoar();
    addShake(0.3);
    sparks.burst(new THREE.Vector3(p.x, 1, p.z), '#c04bff', 40, { speedMin: 2, speedMax: 8, lifeMin: 0.3, lifeMax: 0.8, gravity: -3 });
    showBanner('THE CURSE WAKES', 'CURSED CHEST', 'Kill them all to claim the loot.', 2200);
  }

  function claimChests() {
    for (const p of pickups) {
      if (p.kind !== 'chest' || !p.foes || !p.foes.every((e) => !e || e.dead)) continue;
      p.foes = null;
      const level = lootLevel();
      spawnWeaponPickup(generateWeapon({ minRarity: 'rare', luck: 2, level: level + 1 }), p.x - 0.5, p.z + 0.2, { arc: true });
      spawnGearPickup(generateGear({ minRarity: 'rare', luck: 2, level: level + 1 }), p.x + 0.5, p.z + 0.2, { arc: true });
      showBanner('CURSE BROKEN', 'THE LOOT IS YOURS', 'A rare gun and rare gear.', 2200);
    }
  }

  // Practice shots are free: fill each gun in the prep room, then put its ammo back on the way out.
  function lendAmmo(w) {
    if (!state.prep || !w || w.infinite || state.lentAmmo.has(w)) return;
    state.lentAmmo.set(w, { mag: w.mag, reserve: w.reserve });
    w.mag = w.stats.mag;
    w.reserve = Math.max(w.reserve, w.stats.mag * 5);
  }

  function returnAmmo() {
    if (!state.lentAmmo.size) return;
    for (const [w, ammo] of state.lentAmmo) Object.assign(w, ammo);
    state.lentAmmo.clear();
    updateHudWeapons();
  }

  // Leave the cleared floor through the rune gate and generate the next one.
  function descendFloor() {
    if (state.mode !== 'playing') return;
    const next = state.wave + 1;
    clearFloorEntities();
    beginFloor(next);
    state.fireGuardUntil = state.time + 0.3;
    input.fireHeld = false;
    input.mouseFireHeld = false;
    input.fireJustPressed = false;
    clearKeys();
    if (next === 11) showToast('Endless descent. The Choir has no bottom.', 2600);
  }

  // Mark the player's cell (and the room around it) as mapped.
  function revealAroundPlayer() {
    const layout = state.layout;
    if (!layout) return;
    const [cx, cz] = layout.cellOf(player.pos.x, player.pos.z);
    if (!layout.floorAt(cx, cz)) return;
    const key = layout.index(cx, cz);
    if (state.discovered.has(key)) return;
    state.discovered.add(key);
    const ri = layout.roomAt[key];
    if (ri >= 0) {
      const r = layout.rooms[ri];
      for (let z = r.z; z < r.z + r.h; z++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          if (layout.floorAt(x, z)) state.discovered.add(layout.index(x, z));
        }
      }
    }
  }

  function wakeRoom(roomId) {
    for (const s of state.floorSpawns) {
      if (s.awake || s.room !== roomId) continue;
      s.awake = true;
      const enemy = spawnEnemy(s.kind, s.x, s.z);
      if (enemy) enemy.homeRoom = s.room; // the map marks a room cleared when its own are dead
      if (s.captain && enemy) war.crown(enemy);
    }
  }

  // Champion check: the boss is sleeping in a pack, waiting in a wave queue, or alive.
  function bossStanding() {
    const layout = state.layout;
    if (!layout || !layout.isBoss) return false;
    if (state.floorSpawns.some((s) => s.boss)) return true;
    const pit = state.pit;
    if (pit.queue.some((s) => s.boss)) return true;
    if (layout.waves) {
      for (let i = Math.max(0, pit.waveIndex + 1); i < layout.waves.length; i++) {
        if (layout.waves[i].some((s) => s.boss)) return true;
      }
    }
    return enemies.some((e) => !e.dead && e.info.boss);
  }

  // Enemies still to come on the current arena floor (queued plus later waves).
  function pitPending() {
    const layout = state.layout, pit = state.pit;
    let n = pit.queue.length;
    if (layout && layout.waves) {
      for (let i = Math.max(0, pit.waveIndex + 1); i < layout.waves.length; i++) n += layout.waves[i].length;
    }
    return n;
  }

  // Send one arena wave into the pit, one enemy after another.
  function startPitWave(i) {
    const layout = state.layout;
    if (!layout || !layout.waves || !layout.waves[i]) return;
    const pit = state.pit;
    pit.waveIndex = i;
    pit.nextWaveTimer = 1.6;
    pit.queue = layout.waves[i].map((s, k) => ({ ...s, spawnAt: state.time + 0.12 + k * 0.34 }));
    if (i > 0) {
      showBanner(`PIT WAVE ${i + 1} / ${pit.waves}`, 'THEY COME', i + 1 === pit.waves ? 'Last wave. Empty the pit.' : 'Hold your ground.', 1300, false);
      audio.waveStart();
    }
  }

  function updatePitFloor(dt) {
    const layout = state.layout, pit = state.pit;
    // Release queued enemies when their turn comes.
    if (pit.queue.length > 0) {
      for (let i = pit.queue.length - 1; i >= 0; i--) {
        if (pit.queue[i].spawnAt > state.time) continue;
        const s = pit.queue[i];
        pit.queue.splice(i, 1);
        // Never drop an enemy on top of the player: push the spawn point away.
        let x = s.x, z = s.z;
        const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz);
        if (d < 3.0) {
          const nx = player.pos.x + (dx / (d || 1)) * 3.6, nz = player.pos.z + (dz / (d || 1)) * 3.6;
          const [gx, gz] = layout.cellOf(nx, nz);
          if (layout.floorAt(gx, gz)) { x = nx; z = nz; }
        }
        spawnEnemy(s.kind, x, z);
      }
    }
    // Start the first wave, then the next one once the pit is empty again.
    if (enemies.some((e) => !e.dead)) return;
    if (pit.queue.length > 0) return;
    if (pit.waveIndex + 1 >= pit.waves) return;
    pit.nextWaveTimer -= dt;
    if (pit.nextWaveTimer <= 0) startPitWave(pit.waveIndex + 1);
  }

  function endFloor() {
    const cleared = state.wave;
    const layout = state.layout;
    const flat = !!(layout && layout.waves);
    if (state.practice) {
      state.waveInProgress = false;
      practice.won();
      return;
    }
    state.waveInProgress = false;
    state.floorCleared = true;
    state.gateOpen = true;
    world.setPortalOpen(true);
    exitLine.show(layout, player.pos.x, player.pos.z);
    audio.waveClear();
    player.shield = player.maxShield;
    const rule = RULES[layout?.rule];
    player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * (rule?.fullHeal ? 1 : 0.15)));

    // Settle the Ash Clock first: the grade scales the pay and banks spare time.
    const res = settleClockOnClear();
    const bountyResult = bounty ? bounty.finish(res) : null;
    const echoAdded = res ? echoTime().earn(res.left) : 0;
    if (pickups.some((p) => p.kind === 'chest' && !p.opened)) showToast('THE CURSED CHEST IS UNSEALED · RISK IT, OR TAKE THE GATE', 3600);
    let creditPay = 30 + cleared * 12;
    let xpPay = 25 + cleared * 8;
    // Arena floors pay a tribute: bonus credits, extra XP and a supply drop in the centre.
    if (flat) {
      creditPay += 20 + cleared * 8;
      xpPay += 15 + cleared * 4;
    }
    if (layout && layout.kind === 'boss') {
      creditPay += 60 + cleared * 15;
      xpPay += 20 + cleared * 6;
    }
    const gradeMult = res ? GRADE_CREDIT_MULT[res.grade] : 1;
    addCredits(Math.round(creditPay * gradeMult * (rule?.credits || 1)));
    addXp(Math.round(xpPay * (rule?.xp || 1)));
    if (res) {
      audio.clockChime(res.grade);
      spawnTimeCache(res, layout);
      showToast(`ASH CLOCK · ${GRADE_LABEL[res.grade]} · cleared in ${formatDuration(res.used)}${res.carry > 0 ? ` · +${res.carry}s carried` : ''}${echoAdded > 0 ? ` · ECHO TIME ${formatDuration(state.echoBank)}` : ''}`, 3400);
    }
    if (flat) {
      const cx = layout.exit.x, cz = layout.exit.z;
      spawnPickup('health', cx - 1.4, cz, { arc: false });
      spawnPickup('ammo', cx + 1.4, cz, { arc: false });
    }
    updateVitalsHud();
    updateClockHud();
    if (state.war) {
      const bountyGlory = bountyResult && bountyResult.paid ? (Number(bountyResult.glory) || 0) : 0;
      const spoils = war.complete(res?.grade, bountyGlory);
      saveRecord();
      const slain = state.war.mission === 'mother';
      const paid = spoils.reward > 0 ? ` +${spoils.reward} credits.` : '';
      setGateNote(true, 'MISSION COMPLETE', `+${spoils.earned} glory.${spoils.rankedUp ? ` New rank: ${spoils.rank}.${paid}` : ''} Take the loot, then walk into the gold gate to ride back to camp.`);
      showBanner(
        slain ? 'THE IRON MOTHER FALLS' : spoils.rankedUp ? 'RANK UP' : 'MISSION COMPLETE',
        spoils.rankedUp ? `YOU ARE NOW ${spoils.rank}` : 'THE GATE LEADS TO CAMP',
        spoils.rankedUp ? `${spoils.reward > 0 ? `+${spoils.reward} credits. ` : ''}Walk into the gold gate to ride back to camp.` : slain ? 'The salt flats are yours.' : 'Vey will want to hear of this.',
        spoils.rankedUp ? 3200 : 2600, spoils.rankedUp,
      );
      return;
    }
    trophyFloor({ depth: cleared, swiftFloors: state.run.grades?.swift || 0, clean: !state.run.floorHurt });
    record.bestWave = Math.max(record.bestWave, cleared);
    saveDailyResult();
    saveDailyStreak();
    saveRecord();
    refreshRecordUI();

    if (cleared >= 10 && !state.victoryShown) {
      state.victoryPending = true;
      state.victoryTimer = 1.4;
      showBanner('THE PIT FALLS SILENT', 'CHAMPION SLAIN', 'Depth 10 cleared. The Choir is broken.', 2400, false);
      return;
    }
    let sub;
    if (res) {
      sub = `Cleared in ${formatDuration(res.used)} — ${GRADE_LABEL[res.grade]}.`;
      if (res.carry > 0) sub += ` +${res.carry}s carried to the next floor.`;
      if (res.cache) sub += ' A time cache waits by the gate.';
    } else if (flat) sub = 'The rune gate is open. Follow the gold line, grab the tribute, then walk into the gold gate to go down.';
    else sub = 'The rune gate is open. Follow the gold line, take the loot, then walk into the gold gate to go down.';
    setGateNote(true, flat ? 'PIT CLEARED' : 'DEPTH CLEARED', sub);
    showBanner('DEPTH CLEARED', res ? `${GRADE_LABEL[res.grade]} · THE GATE IS OPEN` : 'THE GATE IS OPEN', 'Follow the gold line, then walk into the gold gate.', 2300, false);
  }

  // Breaking the boss ends the floor. Any enemy still awake falls with it, without
  // loot or kill credit, and shots in the air are wiped so the cleared floor is safe.
  function clearBossLeftovers() {
    for (const e of enemies) {
      if (e.dead || e.dummy) continue;
      e.dead = true;
      e.hp = 0;
      e.state = 'dying';
      e.deathT = 0;
      e.attacking = false;
      e.attack = null;
      if (e.barEl) { e.barEl.remove(); e.barEl = null; }
    }
    for (const b of bolts) scene.remove(b.group);
    bolts.length = 0;
    echoes.reset();
    rebuildRayTargets();
  }

  function maybeEndFloor() {
    if (state.mode !== 'playing' || !state.waveInProgress) return;
    const layout = state.layout;
    // A hunt ends with its captain, whoever else is left.
    if (state.war?.mission === 'hunt') {
      if (war.captainStanding()) return;
      state.floorSpawns = [];
      clearBossLeftovers();
      endFloor();
      return;
    }
    // A raid ends when its last supply pile burns.
    if (state.war?.mission === 'raid') {
      if (war.storesLeft() > 0) return;
      state.floorSpawns = [];
      clearBossLeftovers();
      endFloor();
      return;
    }
    // Champion floors: breaking the boss ends the floor. Leftover enemies fall with it.
    if (layout && layout.isBoss) {
      if (bossStanding()) return;
      state.floorSpawns = [];
      state.pit.queue.length = 0;
      clearBossLeftovers();
      endFloor();
      return;
    }
    // Arena floors: more waves or queued enemies mean the pit is not empty yet.
    if (layout && layout.waves) {
      if (pitPending() > 0) return;
      if (enemies.some((e) => !e.dead)) return;
      endFloor();
      return;
    }
    if (state.floorSpawns.length > 0) return;
    if (enemies.some((e) => !e.dead)) return;
    endFloor();
  }

  function updateFloor(dt) {
    if (state.practice && state.practice !== 'lesson') {
      practice.update(dt);
      if (state.mode !== 'playing') return;
    }
    if (state.victoryPending) {
      state.victoryTimer -= dt;
      if (state.victoryTimer <= 0 && state.mode === 'playing') showVictory();
      return;
    }
    const layout = state.layout;
    if (!layout) return;
    claimChests();

    // Arena floors run on waves; dungeon floors wake packs when the player walks in.
    if (layout.waves) {
      updatePitFloor(dt);
    } else if (state.floorSpawns.length > 0) {
      const px = player.pos.x, pz = player.pos.z;
      const wakeRooms = new Set();
      for (const s of state.floorSpawns) {
        if (s.awake) continue;
        const room = layout.rooms[s.room];
        const inRoom = px > room.minX - 1.0 && px < room.maxX + 1.0 && pz > room.minZ - 1.0 && pz < room.maxZ + 1.0;
        if (inRoom || Math.hypot(px - s.x, pz - s.z) < 9) wakeRooms.add(s.room);
      }
      if (wakeRooms.size > 0) {
        for (const roomId of wakeRooms) wakeRoom(roomId);
        state.floorSpawns = state.floorSpawns.filter((s) => !s.awake);
      }
    }

    // Keep the path field fresh so enemies can follow the player through corridors.
    state.flowTimer -= dt;
    if (state.flowTimer <= 0) {
      state.flowTimer = 0.22;
      layout.updateFlow(player.pos.x, player.pos.z);
    }
    if (state.mode !== 'playing') return;
    if (bounty && state.waveInProgress && state.clock.started) bounty.tick(dt);

    if (state.waveInProgress) return;
    // Gate is open: walk into it to go deeper.
    const portal = layout.portal;
    if (state.practice === 'lesson') {
      // Level 0's gate leads into a real run, whether or not the lesson is finished.
      if (Math.hypot(player.pos.x - portal.x, player.pos.z - portal.z) < 1.5) startRun();
      return;
    }
    if (state.practice || (state.war && state.prep)) return; // no gate to walk into
    if (Math.hypot(player.pos.x - portal.x, player.pos.z - portal.z) < 1.5) {
      if (state.war) { war.ride(); return; }
      if (state.prep) descendFloor();
      else enterPrep();
    }
  }

  return {
    MENU_SEED, sealFloor, clearFloorEntities, beginFloor, enterPrep, openChest, lendAmmo, descendFloor,
    revealAroundPlayer, wakeRoom, bossStanding, pitPending, startPitWave, updatePitFloor, endFloor, maybeEndFloor,
    updateFloor,
  };
}
