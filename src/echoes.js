// Echoes of the fallen: the Pit remembers everything. When a run ends, your body stays
// at that depth with your best gun. A later run can wake it, and a pale copy of you
// fights back with that very gun. Beat it and the gun is yours again.
// Echoes live in this browser only. The Daily Pit and Weekly Challenge neither
// leave nor show them.
import * as THREE from 'three';
import { RARITIES, ELEMENTS, TYPES, LEGENDARIES, claimItemId } from './loot.js';
import { buildWeaponModel } from './viewmodel.js';
import { toonMaterial } from './render.js';

export const ECHOES_KEY = 'dust-and-bone-echoes-v1';
const KEY = ECHOES_KEY;
export const MAX_ECHOES = 5;
export const ECHO_MIN_KILLS = 3; // a run this short leaves nothing behind
export const ECHO_COLOR = '#7fe6ff';

// Fight stats for an echo at a depth, with the rarity of the gun it holds.
// Deeper echoes take more hits; rarer guns make the echo hit harder.
export function echoStats(depth, rarity = 'common') {
  const w = Math.max(0, (Math.round(depth) || 1) - 1);
  const tier = Math.max(0, Math.min(4, RARITIES[rarity]?.tier ?? 0));
  return {
    hp: Math.round((170 + 34 * w + 3 * w * w) * (1 + 0.12 * tier)),
    damage: Math.round((6 + 0.45 * w) * (1 + 0.06 * tier) * 10) / 10,
  };
}

const numberIn = (v, min, max, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const shortText = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

// A gun from storage or a save code, cut down to the fields the game uses.
function cleanEchoGun(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!RARITIES[raw.rarity] || !TYPES[raw.type] || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  const st = raw.stats;
  if (!st || typeof st !== 'object' || Array.isArray(st)) return null;
  for (const key of ['damage', 'fireRate', 'mag', 'reload', 'spread', 'pellets', 'crit', 'falloff']) {
    if (!Number.isFinite(Number(st[key]))) return null;
  }
  const stats = {
    damage: Math.max(1, Math.round(numberIn(st.damage, 1, 1e9, 1))),
    fireRate: Math.round(numberIn(st.fireRate, 0.3, 1e6, 0.3) * 100) / 100,
    mag: Math.round(numberIn(st.mag, 1, 1e6, 1)),
    reload: Math.round(numberIn(st.reload, 0.5, 1e6, 0.5) * 100) / 100,
    spread: Math.round(numberIn(st.spread, 0.0005, 1e6, 0.0005) * 10000) / 10000,
    pellets: Math.round(numberIn(st.pellets, 1, 1e6, 1)),
    crit: Math.round(numberIn(st.crit, 0, 1e6, 1) * 100) / 100,
    falloff: numberIn(st.falloff, 0, 1e6, 0),
    effect: typeof st.effect === 'string' ? st.effect.slice(0, 40) : null,
  };
  const name = raw.name.trim().slice(0, 80);
  const known = LEGENDARIES.find((l) => l.name === raw.name);
  const effect = typeof raw.effect === 'string' ? raw.effect.slice(0, 40) : null;
  return {
    id: Math.round(numberIn(raw.id, 0, 1e9, 0)),
    name,
    prefix: shortText(raw.prefix, 40),
    baseName: shortText(raw.baseName, 80) || name,
    manufacturer: shortText(raw.manufacturer, 60),
    manufacturerKey: shortText(raw.manufacturerKey, 40),
    type: raw.type,
    typeName: shortText(raw.typeName, 60) || TYPES[raw.type].name,
    rarity: raw.rarity,
    element: ELEMENTS[raw.element] ? raw.element : 'none',
    level: Math.round(numberIn(raw.level, 1, 9999, 1)),
    auto: !!raw.auto,
    effect,
    legendary: raw.rarity === 'legendary' ? (known ? { ...known, name: known.name } : { name }) : null,
    redText: typeof raw.redText === 'string' ? raw.redText.slice(0, 160) : null,
    desc: typeof raw.desc === 'string' ? raw.desc.slice(0, 300) : null,
    affixes: (Array.isArray(raw.affixes) ? raw.affixes.slice(0, 8) : []).filter((a) => a && typeof a === 'object' && !Array.isArray(a))
      .map((a) => ({ key: shortText(a.key, 40), label: shortText(a.label, 40), text: shortText(a.text, 120) })),
    stats,
    dps: Math.round(numberIn(raw.dps, 0, 1e9, 0)),
    score: Math.round(numberIn(raw.score, 0, 1e9, 0)),
    mag: Math.round(numberIn(raw.mag, 0, 1e6, stats.mag)),
    reserve: Math.round(numberIn(raw.reserve, 0, 1e6, 0)),
    reserveMax: Math.round(numberIn(raw.reserveMax, 0, 1e6, 0)),
    value: Math.round(numberIn(raw.value, 0, 1e9, 0)),
    infinite: !!raw.infinite,
    locked: !!raw.locked,
  };
}

// Echoes from storage or a save code, with a clean gun in each entry. Bad entries are dropped.
export function normalizeEchoes(raw) {
  const out = [];
  for (const entry of Array.isArray(raw) ? raw : []) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const depth = Math.round(numberIn(entry.depth, 0, 9999, 0));
    if (depth < 1) continue;
    const gun = cleanEchoGun(entry.gun);
    if (!gun) continue;
    out.push({ depth, gun, at: Math.round(numberIn(entry.at, 0, Number.MAX_SAFE_INTEGER, 0)) });
  }
  return out;
}

const echoTier = (w) => RARITIES[w.rarity]?.tier ?? 0;
const betterEchoGun = (a, b) => (echoTier(a) !== echoTier(b) ? echoTier(a) > echoTier(b) : (Number(a.score) || 0) > (Number(b.score) || 0));

// Merge two echo lists: one echo per depth, the better gun kept, newest first, at most 5.
export function mergeEchoes(current, imported) {
  const byDepth = new Map();
  for (const entry of [...normalizeEchoes(current), ...normalizeEchoes(imported)]) {
    const old = byDepth.get(entry.depth);
    if (!old || betterEchoGun(entry.gun, old.gun)) byDepth.set(entry.depth, entry);
  }
  return [...byDepth.values()].sort((a, b) => b.at - a.at).slice(0, MAX_ECHOES);
}

export function createEchoes({
  state, player, pickups, scene, glowTex, newPickupId, readStorage, writeStorage, removePickupAt,
  spawnEnemy, spawnWeaponPickup, spawnPickup, addCredits, wallBetween, world, sparks, audio, showBanner, showToast,
}) {
  let claimed = null; // depth of an echo beaten this floor, not yet struck from storage

  const tier = (w) => RARITIES[w.rarity]?.tier ?? 0;
  const better = (a, b) => (tier(a) !== tier(b) ? tier(a) > tier(b) : a.score > b.score);
  const skip = () => state.seed.kind === 'daily' || state.seed.kind === 'weekly';

  function list() {
    return normalizeEchoes(readStorage(KEY, null));
  }

  // Strike a beaten echo, once the run has moved on with the gun.
  function commit() {
    if (claimed === null) return;
    writeStorage(KEY, list().filter((e) => e.depth !== claimed));
    claimed = null;
  }

  // The run is over: leave the best gun behind. Returns what was left, or null.
  function leave() {
    commit();
    if (skip() || state.run.kills < ECHO_MIN_KILLS) return null;
    let gun = null;
    for (const w of player.weapons) if (w && (!gun || better(w, gun))) gun = w;
    if (!gun) return null;
    const all = list();
    const old = all.find((e) => e.depth === state.wave);
    // One echo per depth, and a worse gun never pushes out a better one.
    if (old && better(old.gun, gun)) return null;
    const entry = { depth: state.wave, gun: { ...gun, mag: gun.stats.mag }, at: Date.now() };
    const rest = all.filter((e) => e !== old).sort((a, b) => b.at - a.at).slice(0, MAX_ECHOES - 1);
    writeStorage(KEY, [entry, ...rest]);
    return entry;
  }

  // Open floor away from the way in, far rooms first.
  function findSpot(layout) {
    const from = (p) => Math.hypot(p.x - layout.entry.x, p.z - layout.entry.z);
    const rooms = (layout.rooms || []).map((r) => ({ x: r.cx + 2.4, z: r.cz + 1.6 })).sort((a, b) => from(b) - from(a));
    const ring = [];
    for (const radius of [9, 6, 4]) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.3;
        ring.push({ x: layout.entry.x + Math.cos(a) * radius, z: layout.entry.z + Math.sin(a) * radius });
      }
    }
    for (const spot of [...rooms, ...ring]) {
      if (from(spot) < 3.5) continue;
      const p = { x: spot.x, z: spot.z, y: 0 };
      world.resolve(p, 1);
      const [cx, cz] = layout.cellOf(p.x, p.z);
      if (!layout.floorAt(cx, cz) || wallBetween(spot.x, spot.z, p.x, p.z)) continue;
      if (pickups.some((q) => q.kind === 'chest' && Math.hypot(q.x - p.x, q.z - p.z) < 2.5)) continue;
      return p;
    }
    return null;
  }

  // The fallen: a slumped, hooded body, its gun planted beside it, under a pale light.
  function buildRemains(gun) {
    const group = new THREE.Group();
    const cloak = toonMaterial(0x3a4a66, { soot: false }), bone = toonMaterial(0xcfd6dc, { soot: false });
    const add = (geo, mat, x, y, z, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      m.castShadow = true;
      group.add(m);
      return m;
    };
    const shroud = toonMaterial(0x26344e, { soot: false, side: THREE.DoubleSide }), dark = new THREE.MeshBasicMaterial({ color: 0x06121a });
    const lathe = (pts, mat, start = 0, length = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 16, start, length);
    // Knees in the dirt, a torn cloak pooled round them, the back bowed.
    add(lathe([[0.62, 0.02], [0.4, 0.2], [0.25, 0.48], [0.2, 0.62]], shroud), shroud, 0, 0, -0.05);
    add(lathe([[0.21, 0], [0.27, 0.22], [0.25, 0.42], [0.1, 0.52]], cloak), cloak, 0, 0.45, 0, 0.3);
    // A skull hanging forward inside an open hood.
    add(new THREE.SphereGeometry(0.15, 14, 10), bone, 0.03, 0.97, 0.22, 0.35);
    add(new THREE.BoxGeometry(0.15, 0.09, 0.11), bone, 0.035, 0.83, 0.28, 0.45);
    for (const side of [-1, 1]) add(new THREE.SphereGeometry(0.043, 10, 8), dark, 0.03 + side * 0.058, 0.97, 0.345);
    add(new THREE.ConeGeometry(0.024, 0.05, 3), dark, 0.033, 0.91, 0.36, Math.PI);
    for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.012, 0.038, 0.012), dark, 0.035 + i * 0.026, 0.84, 0.342, 0.45);
    add(lathe([[0.19, -0.13], [0.23, 0.02], [0.19, 0.17], [0.09, 0.25], [0.01, 0.27]], shroud, 0.95, Math.PI * 2 - 1.9), shroud, 0.03, 0.99, 0.17, 0.3);
    // Ribs showing where the cloak has split, and arms trailing to the ground.
    for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.15 - i * 0.012, 0.016, 6, 16, Math.PI), bone, 0, 0.78 - i * 0.09, 0.12, Math.PI / 2);
    for (const side of [-1, 1]) {
      add(new THREE.CapsuleGeometry(0.065, 0.34, 4, 8), shroud, side * 0.27, 0.66, 0.12, -0.35, side * 0.28);
      add(new THREE.CapsuleGeometry(0.035, 0.36, 4, 8), bone, side * 0.34, 0.26, 0.34, -0.75, side * 0.12);
      for (let i = -1; i <= 1; i++) add(new THREE.CapsuleGeometry(0.012, 0.09, 3, 6), bone, side * 0.36 + i * 0.035, 0.05, 0.52, Math.PI / 2, i * 0.25);
    }
    const model = buildWeaponModel(gun, { detail: 'low' });
    model.rotation.x = -Math.PI / 2 + 0.15; // barrel down in the dirt
    model.position.set(0.75, 0.65, 0.05);
    group.add(model);
    const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };
    const beam = add(new THREE.CylinderGeometry(0.14, 0.42, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color: ECHO_COLOR, opacity: 0.16, side: THREE.DoubleSide, ...additive }), 0, 3.5, 0);
    beam.castShadow = false;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: ECHO_COLOR, opacity: 0.45, ...additive }));
    glow.position.set(0, 0.7, 0);
    glow.scale.setScalar(2.4);
    group.add(glow);
    const ring = add(new THREE.RingGeometry(0.95, 1.1, 36), new THREE.MeshBasicMaterial({ color: ECHO_COLOR, opacity: 0.6, side: THREE.DoubleSide, ...additive }), 0, 0.04, 0, -Math.PI / 2);
    ring.castShadow = false;
    return { group, ring };
  }

  // Call once the floor is built.
  function place(layout) {
    commit();
    if (skip()) return null;
    const entry = list().find((e) => e.depth === state.wave);
    if (!entry) return null;
    const spot = findSpot(layout);
    if (!spot) return null;
    const { group, ring } = buildRemains(entry.gun);
    group.position.set(spot.x, 0, spot.z);
    group.rotation.y = Math.atan2(layout.entry.x - spot.x, layout.entry.z - spot.z);
    scene.add(group);
    const p = { id: newPickupId(), kind: 'echo', group, ring, x: spot.x, z: spot.z, y: 0, settled: true, age: 0, woken: false, gun: entry.gun, depth: entry.depth };
    pickups.push(p);
    return p;
  }

  // Press interact at the remains: the echo stands up, holding the gun.
  function wake(p) {
    if (p.woken || state.mode !== 'playing') return;
    p.woken = true;
    p.group.visible = false;
    state.promptKey = null;
    const e = spawnEnemy('shade', p.x, p.z);
    const stats = echoStats(p.depth, p.gun.rarity);
    e.maxHp = stats.hp;
    e.hp = stats.hp;
    e.dmgMul = stats.damage / e.info.damage;
    e.echo = p;
    const held = buildWeaponModel(p.gun, { detail: 'low' });
    held.rotation.y = Math.PI; // gun models point down -Z; enemies face +Z
    e.model.parts.gun.add(held);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: ECHO_COLOR, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.y = 1.25;
    halo.scale.setScalar(2.7);
    e.group.add(halo);
    e.boltColor = ELEMENTS[p.gun.element]?.id === 'none' ? ECHO_COLOR : ELEMENTS[p.gun.element].color;
    sparks.burst(new THREE.Vector3(p.x, 1, p.z), ECHO_COLOR, 46, { speedMin: 2, speedMax: 8, lifeMin: 0.3, lifeMax: 0.9, gravity: -2 });
    audio.bossRoar();
    showBanner('YOU DIED HERE', 'YOUR ECHO WAKES', `It still has your ${p.gun.name}.`, 2200);
  }

  // The echo fell: the gun is yours again.
  function defeated(e) {
    const p = e.echo;
    if (!p || !pickups.includes(p)) return;
    spawnWeaponPickup(claimItemId({ ...p.gun }), e.x, e.z, { arc: true });
    spawnPickup('health', e.x - 0.8, e.z);
    spawnPickup('ammo', e.x + 0.8, e.z);
    addCredits(40 + p.depth * 15);
    claimed = p.depth;
    removePickupAt(p);
    showToast('You took it back.', 2400);
  }

  // A champion's death sweeps the floor clean: the echo lies down again, unbeaten.
  function reset() {
    for (const p of pickups) {
      if (p.kind !== 'echo') continue;
      p.woken = false;
      p.group.visible = true;
    }
  }

  // The title screen line, or '' when there is nothing to find.
  function note() {
    const depths = list().map((e) => e.depth).sort((a, b) => a - b);
    if (!depths.length) return '';
    return `${depths.length === 1 ? 'YOUR ECHO WAITS AT DEPTH' : 'YOUR ECHOES WAIT AT DEPTHS'} ${depths.join(' · ')}`;
  }

  return { list, leave, commit, place, wake, defeated, reset, note };
}
