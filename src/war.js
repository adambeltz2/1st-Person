// The war camp and its missions (see docs/CAMPAIGN.md). The camp is the prep room
// with Marshal Vey's war table. The war party has its own gear and save, apart from
// the Pit run. A failed mission puts you back in camp with what you left with.
import { arrange } from './slots.js';
import * as THREE from 'three';
import { generateWeapon, generateGear } from './loot.js';
import { ashClockLimit } from './dungeon.js';
import { boxMesh, toonMaterial } from './render.js';
import { warMapCanvas } from './warmap.js';
import { gloryFor, rankFor, rankLine, rankReward, MISSION_GLORY } from './glory.js';

export const WAR_KEY = 'dust-and-bone-war-v1';
const KEY = WAR_KEY;
const VERSION = 1;
export const CAMP_DEPTH = 7; // sets camp market prices and the first missions
export const CAPTAIN = 'RIG BOSS MARN';

export const MISSIONS = {
  hunt: { name: 'HUNT THE RIG BOSS', kind: 'dungeon', brief: 'Marn runs the Iron Mother’s wrecking crews. Find him and kill him.', banner: 'Find Marn. The rest do not matter.' },
  hold: { name: 'HOLD THE SALT POST', kind: 'arena', brief: 'Her crews want the water post back. Kill every wave.' },
  raid: { name: 'RAID THE SUPPLY CAMP', kind: 'dungeon', brief: 'Her camp feeds the whole war. Burn its three supply piles.', banner: 'Burn the three piles. The guards do not matter.', needs: ['hunt', 'hold'] },
  mother: { name: 'THE IRON MOTHER', kind: 'arena', brief: 'She rides the Crusher. Shoot her, or break its wheels.', banner: 'Shoot her or the wheels. Bait it into rock.', needs: ['hunt', 'hold'] },
};

// Her ground: open salt, a few crags to stun the Crusher on, and burning drums.
export function mothersFlats(layout, kind = 'ironmother') {
  const { cx, cz } = layout.rooms[0];
  const rider = { kind, boss: true, x: cx, z: cz - 12, room: 0, wave: 0 };
  layout.waves = [[rider]];
  layout.spawns = [rider];
  layout.isBoss = true; // the fight ends when she does
  layout.crates = [];
  layout.barrels = [];
  layout.pillars = [];
  layout.braziers = [];
  layout.obstacles.length = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rock = { x: cx + sx * 7, z: cz + sz * 7, r: 1.7 };
      const drum = { x: cx + sx * 18, z: cz + sz * 18, poleH: 2.4, scale: 1.2, room: 0, lit: true };
      layout.pillars.push(rock);
      layout.braziers.push(drum);
      layout.obstacles.push(rock, { x: drum.x, z: drum.z, r: 0.85 });
    }
  }
  // Longer than a Pit champion's clock: a warlord takes some killing.
  layout.clockLimit = ashClockLimit('boss', layout.depth, 1, 1, 1) + 60;
}

// Where a Raid's supply piles stand: in the rooms farthest from where you ride in,
// on clear floor. The piles become obstacles, so nothing walks through them.
export const STORE_PILES = 3;
export function campStores(layout) {
  const far = (p) => Math.hypot(p.cx - layout.entry.x, p.cz - layout.entry.z);
  const clear = (x, z) => [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].every(([dx, dz]) => layout.floorAt(...layout.cellOf(x + dx, z + dz)))
    && layout.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 2)
    && Math.hypot(layout.entry.x - x, layout.entry.z - z) > 8
    && Math.hypot(layout.portal.x - x, layout.portal.z - z) > 4.5 // the way back to camp stays open
    && (!layout.chest || Math.hypot(layout.chest.x - x, layout.chest.z - z) > 3);
  const piles = [];
  const rooms = [...layout.rooms].sort((a, b) => far(b) - far(a));
  // One pile to a room; a cramped floor takes a second pile in a room before giving up.
  for (let pass = 0; pass < 2 && piles.length < STORE_PILES; pass++) {
    for (const room of rooms) {
      if (piles.length >= STORE_PILES) break;
      for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, -3], [3, -3], [-3, 3]]) {
        const x = room.cx + dx, z = room.cz + dz;
        if (!clear(x, z)) continue;
        const pile = { x, z, r: 1.2 };
        piles.push(pile);
        layout.obstacles.push(pile);
        break;
      }
    }
  }
  return piles;
}

export function createWar({
  els, state, player, enemies, pickups, scene, newPickupId, readStorage, writeStorage,
  loadout, applyLoadout, enterPrep, beginFloor, clearFloorEntities, equipWeapon, refreshGearMods,
  updateHud, releaseControls, requestLock, clearKeys, ensurePadFocus, audio, showBanner, endScreenReady, champion, onWin = null,
}) {
  let launched = null; // what the war party carried when it rode out
  let killsAtLaunch = 0;

  const read = () => {
    const s = readStorage(KEY, null);
    return s && s.version === VERSION && s.party ? s : null;
  };
  const won = () => read()?.won || { hunt: 0, hold: 0 };
  const wins = () => Object.values(won()).reduce((a, b) => a + b, 0);
  const depth = () => {
    const d = CAMP_DEPTH + 1 + Math.min(5, wins());
    return d % 5 === 0 ? d + 1 : d; // every fifth depth belongs to the Pit's champions
  };
  const glory = () => read()?.glory || 0;
  const snapshot = () => ({ party: loadout(), credits: state.credits });
  const save = (extra) => writeStorage(KEY, { version: VERSION, won: won(), glory: glory(), ...snapshot(), ...extra });

  // A champion rides out better armed than someone falling into the Pit.
  function issueKit() {
    const full = (w) => { w.mag = w.stats.mag; w.reserve = w.reserveMax; return w; };
    player.level = 6;
    player.weapons = arrange([full(generateWeapon({ type: 'pistol', rarity: 'uncommon', level: 6 })), full(generateWeapon({ type: 'rifle', rarity: 'rare', level: 6 }))]).weapons;
    player.gear.plating = generateGear({ slot: 'plating', rarity: 'uncommon', level: 6 });
    player.gear.boots = generateGear({ slot: 'boots', rarity: 'uncommon', level: 6 });
    state.credits = 150;
  }

  function wear(saved) {
    if (saved) { applyLoadout(saved.party); state.credits = saved.credits; }
    else issueKit();
    refreshGearMods();
    player.hp = player.maxHp;
    player.shield = player.maxShield;
    player.slot = 0;
    equipWeapon(0, false);
    updateHud();
  }

  function toCamp() {
    state.war.mission = null;
    state.war.cleared = false;
    state.war.failed = '';
    state.war.missionSeed = 0;
    state.war.missionDepth = 0;
    state.prep = false;
    state.wave = CAMP_DEPTH;
    state.mode = 'playing';
    enterPrep(); // the prep room, with any loot brought back
    player.hp = player.maxHp;
    player.shield = player.maxShield;
    updateHud();
    save();
  }

  // Call once a fresh run has been set up for the war.
  function arrive() {
    clearFloorEntities();
    wear(read());
    toCamp();
  }

  // The war table stands in the middle of the camp.
  function setTable(x, z) {
    const group = new THREE.Group();
    const wood = toonMaterial(0x4a2f22), iron = toonMaterial(0x3b3438), cloth = toonMaterial(0x7a2a20);
    group.add(boxMesh(2.6, 0.14, 1.85, wood, { pos: [0, 0.86, 0], ink: 1.04, castShadow: true }));
    for (const sx of [-1.15, 1.15]) for (const sz of [-0.75, 0.75]) group.add(boxMesh(0.16, 0.82, 0.16, iron, { pos: [sx, 0.41, sz], ink: 1.1 }));
    group.add(boxMesh(0.09, 2.9, 0.09, iron, { pos: [-1.55, 1.45, -0.7], ink: 1.2 }));
    group.add(boxMesh(0.85, 1.15, 0.04, cloth, { pos: [-1.1, 2.2, -0.7], ink: 1.04 }));
    const texture = new THREE.CanvasTexture(warMapCanvas());
    texture.colorSpace = THREE.SRGBColorSpace;
    // The map stands on a board, so it reads from across the camp.
    const board = new THREE.Group();
    board.add(boxMesh(2.62, 1.86, 0.08, wood, { pos: [0, 0, -0.05], ink: 1.03, castShadow: true }));
    board.add(new THREE.Mesh(new THREE.PlaneGeometry(2.45, 1.69), new THREE.MeshBasicMaterial({ map: texture, color: 0xd8d0c4 })));
    board.position.set(0.15, 1.88, -0.55);
    board.rotation.x = -0.14;
    group.add(board);
    for (const x of [-0.95, 1.25]) group.add(boxMesh(0.1, 1.1, 0.1, iron, { pos: [x, 1.4, -0.68], ink: 1.15 }));
    group.position.set(x, 0, z);
    scene.add(group);
    pickups.push({ id: newPickupId(), kind: 'wartable', group, x, z, y: 0, settled: true, age: 0 });
  }

  const unlocked = (m) => (m.needs || []).every((id) => won()[id] > 0);

  function render() {
    const tally = won();
    const failed = state.war.failed;
    els.warmapLine.textContent = failed === 'time' ? 'The Ash Clock ran out. Vey’s riders pull you back to camp.'
      : failed ? 'You fell. Vey’s riders drag you back to camp.'
        : `${rankLine(glory())}. Pick your next mission.`;
    const open = Object.entries(MISSIONS).filter(([, m]) => unlocked(m)).map(([id, m]) => `<button type="button" class="warmap-mission" data-mission="${id}"><b>${m.name}</b><span>${m.brief}</span><em>THE SALT GRAVES · DEPTH ${depth()} · WON ${tally[id] || 0} · ${MISSION_GLORY[id]}+ GLORY</em></button>`);
    const hidden = unlocked(MISSIONS.mother) ? [] : [['THE IRON MOTHER', 'Win both missions above to draw her out.']];
    const locked = [...hidden, ['TOLL KEEP AND PYRE WOOD', 'These roads are still closed.']]
      .map(([name, why]) => `<button type="button" class="warmap-mission" disabled><b>${name}</b><span>${why}</span><em>COMING LATER</em></button>`);
    els.warmapMissions.innerHTML = [...open, ...locked].join('');
    els.btnWarmapClose.textContent = failed ? 'RETURN TO CAMP' : 'BACK TO CAMP';
    const ctx = els.warmapCanvas.getContext('2d');
    ctx.drawImage(warMapCanvas(), 0, 0);
  }

  function show() {
    state.mode = 'warmap';
    releaseControls();
    render();
    els.warmap.classList.remove('hidden');
    ensurePadFocus(true);
  }

  function openMap() {
    if (state.mode !== 'playing' || !state.war || state.war.mission) return;
    show();
    audio.ui();
  }

  // A failed mission only leaves the map by going back to camp.
  function closeMap() {
    if (state.mode !== 'warmap' || (state.war.failed && !endScreenReady())) return;
    els.warmap.classList.add('hidden');
    if (state.war.failed) { retreat(); requestLock(); return; }
    state.mode = 'playing';
    state.fireGuardUntil = state.time + 0.25;
    clearKeys();
    audio.ui();
    requestLock();
  }

  function launch(id) {
    if (state.mode !== 'warmap' || !MISSIONS[id] || !unlocked(MISSIONS[id])) return;
    if (state.war.failed) {
      if (!endScreenReady()) return;
      retreat();
    }
    els.warmap.classList.add('hidden');
    state.mode = 'playing';
    clearFloorEntities(); // hands back any lent practice ammo first
    launched = snapshot();
    killsAtLaunch = state.run.kills;
    save();
    state.war.mission = id;
    state.prep = false;
    // One seed drives both the mission floor and its optional bounty.
    const missionSeed = (Math.random() * 0xffffffff) >>> 0;
    state.war.missionSeed = missionSeed;
    state.war.missionDepth = depth();
    beginFloor(state.war.missionDepth, missionSeed, MISSIONS[id].kind);
    state.fireGuardUntil = state.time + 0.35;
    clearKeys();
    requestLock();
  }

  // Shape a mission floor before anything on it wakes.
  function prepare(layout) {
    const mission = state.war?.mission;
    if (mission) layout.land = 'salt';
    if (mission === 'mother') {
      mothersFlats(layout);
    } else if (mission === 'hold' && layout.waves) {
      // One wave more than a Pit arena.
      layout.waves.push(layout.waves[0].map((s) => ({ ...s })));
      const count = layout.waves.reduce((n, w) => n + w.length, 0);
      layout.clockLimit = ashClockLimit('arena', layout.depth, count, layout.waves.length, layout.roomCount);
    } else if (mission === 'raid') {
      layout.stores = campStores(layout);
    } else if (mission === 'hunt') {
      // Marn waits with the pack farthest from where you ride in.
      const far = (s) => Math.hypot(s.x - layout.entry.x, s.z - layout.entry.z);
      const fighters = layout.spawns.filter((s) => s.kind !== 'bomber' && s.kind !== 'cantor');
      const chosen = (fighters.length ? fighters : layout.spawns).sort((a, b) => far(b) - far(a))[0];
      if (chosen) chosen.captain = true;
    }
  }

  function crown(enemy) {
    enemy.captain = true;
    enemy.hp = enemy.maxHp = enemy.maxHp * 8;
    enemy.dmgMul *= 1.3;
    enemy.baseScale *= 1.4;
    enemy.radius *= 1.2;
    enemy.height *= 1.4;
    const name = enemy.barEl && enemy.barEl.querySelector('.eb-name');
    if (name) name.textContent = CAPTAIN;
    showBanner('YOUR MARK', CAPTAIN, 'Kill him and the crew breaks.', 2200, true);
  }

  const captainStanding = () => state.floorSpawns.some((s) => s.captain) || enemies.some((e) => e.captain && !e.dead);

  const storesLeft = () => enemies.filter((e) => e.info.prop && !e.dead).length;

  // The mission is won: bank the glory. A new rank pays its credit reward once, and
  // the paid ranks are kept in the champion profile (see src/glory.js). The gate now
  // leads back to camp.
  function complete(grade, bountyGlory = 0) {
    const tally = { ...won() };
    tally[state.war.mission] = (tally[state.war.mission] || 0) + 1;
    const earned = gloryFor(state.war.mission, state.run.kills - killsAtLaunch, grade) + Math.max(0, Number(bountyGlory) || 0);
    const before = glory(), total = before + earned;
    const paid = champion.rankRewards();
    const reward = rankReward(paid, total);
    if (reward.credits > 0) {
      state.credits += reward.credits;
      updateHud();
    }
    if (reward.paid !== paid) champion.setRankRewards(reward.paid);
    state.war.cleared = true;
    save({ won: tally, glory: total });
    const rank = rankFor(total).name;
    const info = { earned, total, rank, rankedUp: rank !== rankFor(before).name, reward: reward.credits };
    if (onWin) onWin({ mission: state.war.mission, ...info });
    return info;
  }

  // The gate at the end of a won mission.
  function ride() {
    state.mode = 'playing';
    toCamp();
  }

  // Death or a run-out clock. The floor is left standing until you choose.
  function fail(why) {
    state.war.failed = why;
    state.endedAt = performance.now();
    state.clock.active = false;
    for (const el of [els.interactPrompt, els.ammoWarning, els.bossBar, els.gateNote, els.reloadCue]) el.classList.add('hidden');
    show();
  }

  function retreat() {
    clearFloorEntities();
    wear(launched || read());
    toCamp();
  }

  // Give up a mission from the pause screen.
  function abandon() {
    els.pause.classList.add('hidden');
    if (state.war.mission) retreat(); else state.mode = 'playing';
    requestLock();
  }

  // Keep the camp's gear when the player leaves. Mid-mission, the save from riding out stands.
  function saveOnLeave() {
    if (state.war && !state.war.mission && state.prep) save();
  }

  function objective() {
    if (!state.war) return '';
    if (!state.war.mission) return 'WAR CAMP · THE WAR TABLE HOLDS YOUR MISSIONS';
    if (state.war.cleared) return 'MISSION COMPLETE · WALK INTO THE GOLD GATE';
    if (state.war.mission === 'hunt') return `KILL ${CAPTAIN}`;
    if (state.war.mission === 'mother') return 'KILL THE IRON MOTHER';
    if (state.war.mission === 'raid') return `BURN THE SUPPLY PILES · ${storesLeft()} LEFT`;
    return `HOLD THE SALT POST · WAVE ${Math.max(1, state.pit.waveIndex + 1)} / ${state.pit.waves}`;
  }

  return { arrive, toCamp, setTable, openMap, closeMap, launch, prepare, crown, captainStanding, storesLeft, complete, ride, fail, abandon, saveOnLeave, objective, wins, won, glory };
}
