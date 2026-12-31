import * as THREE from 'three';
import { softBox, toonMaterial, ink, boxMesh, cylMesh, mesh, glowMaterial, clamp, makeGlowTexture, makeFlameTexture, latheMesh, roundedBoxMesh } from './render.js';
import { saltTexture, crag, rockMaterials } from './saltflats.js';
import { mergeStatic } from './merge.js';
import { THEMES } from './themes.js';

// ---------------------------------------------------------------------------
// Dungeon layout constants. One cell = 4.2 m. The whole floor fits a 15x15 grid.
// ---------------------------------------------------------------------------
export const CELL = 4.2;
export const GRID = 15;
export const WALL_T = 0.7;
export const WALL_H = 5.6;
export const ORIGIN = -(GRID * CELL) / 2;
export const FLOOR_SPAN = GRID * CELL;

const ROOM_SHAPES = [[3, 3], [4, 3], [3, 4], [4, 4], [5, 4], [4, 5]];

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Floor schedule: every fifth depth is a champion arena. In each block of five depths,
// one of the three floors after the first is an open arena; which one depends on the seed.
// Depth 1 is always a dungeon, so every run starts with exploration.
export function floorKind(depth, seed = 0) {
  if (depth % 5 === 0) return 'boss';
  const block = Math.floor((depth - 1) / 5);
  const pos = (depth - 1) % 5; // 0 = first floor of the block, 4 = champion
  if (pos === 0) return 'dungeon';
  const r = makeRng((seed ^ Math.imul(block + 1, 0x9e3779b1)) >>> 0)();
  const slot = 1 + Math.floor(r * 3);
  return pos === slot ? 'arena' : 'dungeon';
}

// ---------------------------------------------------------------------------
// Ash Clock: every floor gets its own time limit, built from that floor.
// Dungeons pay for walking and packs, arenas pay for spawn delays and waves,
// and champion floors pay for one long fight. See docs/ASH-CLOCK.md for tuning.
// ---------------------------------------------------------------------------
export const CLOCK_SWIFT_RATIO = 0.4;   // this share of the limit left = SWIFT
export const CLOCK_STEADY_RATIO = 0.15; // this share left = STEADY; less = SCRAPED
export const CLOCK_CARRY_CAP = 15;      // most time a fast clear can carry forward (seconds)

// Champion variants. `clock` scales the floor's Ash Clock limit to match the longer fight.
export const CHAMPIONS = {
  plain: { name: '', rule: 'The pit is sealed. Only one of you walks out.', clock: 1 },
  quick: { name: 'QUICK', rule: 'It strikes and moves faster, but breaks sooner.', clock: 1 },
  caller: { name: 'CALLING', rule: 'It calls Flayed Runners as it weakens.', clock: 1.2 },
  warded: { name: 'WARDED', rule: 'Break its ward first. Shock breaks it twice as fast.', clock: 1.2 },
};

// The two bosses take turns: the Bell Tyrant at 5, The Pulpit at 10, and so on down.
export const bossFor = (depth) => (depth % 10 === 0 ? 'pulpit' : 'tyrant');

// Depths 5 and 10 fight them plain. Endless champions change with depth and seed.
export function championFor(depth, seed = 0) {
  if (depth <= 10) return 'plain';
  const list = ['quick', 'caller', 'warded'];
  return list[((seed >>> 0) + Math.floor(depth / 5)) % list.length];
}

export function ashClockLimit(kind, depth, enemyCount, waveCount, roomCount, champion = 'plain') {
  if (kind === 'boss') return Math.round((28 + 10 * depth) * (CHAMPIONS[champion]?.clock || 1));
  if (kind === 'arena') return Math.round(12 + 4 * depth + 2.9 * enemyCount + 1.6 * waveCount);
  return Math.round(30 + 3 * depth + 2.2 * enemyCount + 1.5 * roomCount);
}

// Grade a cleared floor by the share of the limit still on the clock.
export function clockGrade(left, limit) {
  if (!limit || limit <= 0) return 'scraped';
  const share = Math.max(0, left) / limit;
  if (share >= CLOCK_SWIFT_RATIO) return 'swift';
  if (share >= CLOCK_STEADY_RATIO) return 'steady';
  return 'scraped';
}

// Seconds carried to the next floor: half of what is left, capped.
export function clockCarry(left) {
  return Math.min(CLOCK_CARRY_CAP, Math.max(0, Math.floor(left * 0.5)));
}

const cellCenter = (c) => ORIGIN + (c + 0.5) * CELL;

// ---------------------------------------------------------------------------
// Layout generation: rooms + corridors + props + enemies on a grid
// ---------------------------------------------------------------------------
export function generateLayout(opts = {}) {
  const depth = Math.max(1, opts.depth || 1);
  const isPrep = !!opts.prep; // the safe room between depths
  const isBoss = !isPrep && !opts.kind && (!!opts.boss || depth % 5 === 0);
  const seed = (opts.seed ?? ((Math.random() * 0xffffffff) >>> 0)) >>> 0;
  const rng = makeRng(seed);
  const randInt = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];

  // Floor kind: a dungeon of rooms and corridors, an open arena, or the champion arena.
  // War missions choose their own kind of floor.
  const kind = isPrep ? 'prep' : opts.kind || (opts.menu ? 'dungeon' : isBoss ? 'boss' : floorKind(depth, seed));
  const isArena = kind === 'arena' || kind === 'boss';

  // --- Grid helpers ----------------------------------------------------------
  const floor = new Uint8Array(GRID * GRID);
  const roomAt = new Int16Array(GRID * GRID).fill(-1);
  const idx = (x, z) => z * GRID + x;
  const carve = (x, z) => { if (x >= 0 && z >= 0 && x < GRID && z < GRID) floor[idx(x, z)] = 1; };
  const floorAt = (x, z) => x >= 0 && z >= 0 && x < GRID && z < GRID && floor[idx(x, z)] === 1;

  const connections = [];
  const roomDoors = [];
  let rooms, entry, exit, exitIdx = -1, bossIdx = -1, portal;

  if (isPrep) {
    const room = { x: 5, z: 4, w: 5, h: 6, spawns: 0 };
    room.cx = ORIGIN + (room.x + room.w / 2) * CELL;
    room.cz = ORIGIN + (room.z + room.h / 2) * CELL;
    room.halfW = (room.w * CELL) / 2;
    room.halfH = (room.h * CELL) / 2;
    room.minX = room.cx - room.halfW; room.maxX = room.cx + room.halfW;
    room.minZ = room.cz - room.halfH; room.maxZ = room.cz + room.halfH;
    for (let z = room.z; z < room.z + room.h; z++) {
      for (let x = room.x; x < room.x + room.w; x++) { floor[idx(x, z)] = 1; roomAt[idx(x, z)] = 0; }
    }
    rooms = [room];
    roomDoors.push([]);
    exitIdx = 0;
    portal = { x: room.cx, z: room.minZ + 2.7, dx: 0, dz: -1 };
    entry = { x: room.cx, z: room.maxZ - 3.4, yaw: 0 };
    exit = { x: room.cx, z: room.cz };
  } else if (!isArena) {
  // --- Rooms ---------------------------------------------------------------
  const targetRooms = opts.menu ? 5 : 4 + Math.min(3, Math.floor((depth - 1) / 2));
  rooms = [];
  const rectOverlaps = (x, z, w, h) => {
    for (const r of rooms) {
      if (x < r.x + r.w + 1 && x + w + 1 > r.x && z < r.z + r.h + 1 && z + h + 1 > r.z) return true;
    }
    return false;
  };
  const inBounds = (x, z, w, h) => x >= 0 && z >= 0 && x + w <= GRID && z + h <= GRID;

  function placeRoom(w, h) {
    for (let attempt = 0; attempt < 700; attempt++) {
      let x, z;
      if (attempt < 440 && rooms.length) {
        const anchor = pick(rooms);
        const side = randInt(0, 3);
        const gap = randInt(1, 3);
        const jitter = randInt(-2, 2);
        if (side === 0) { x = anchor.x + anchor.w + gap; z = anchor.z + Math.round((anchor.h - h) / 2) + jitter; }
        else if (side === 1) { x = anchor.x - w - gap; z = anchor.z + Math.round((anchor.h - h) / 2) + jitter; }
        else if (side === 2) { z = anchor.z + anchor.h + gap; x = anchor.x + Math.round((anchor.w - w) / 2) + jitter; }
        else { z = anchor.z - h - gap; x = anchor.x + Math.round((anchor.w - w) / 2) + jitter; }
      } else {
        x = randInt(0, GRID - w);
        z = randInt(0, GRID - h);
      }
      if (!inBounds(x, z, w, h) || rectOverlaps(x, z, w, h)) continue;
      return { x, z, w, h };
    }
    return null;
  }

  // Entry room sits near the middle of the map.
  let entryRect = null;
  for (let i = 0; i < 240 && !entryRect; i++) {
    const [w, h] = pick([[4, 4], [4, 3], [3, 4], [3, 3]]);
    const bx = Math.floor((GRID - w) / 2), bz = Math.floor((GRID - h) / 2);
    const x = bx + randInt(-2, 2), z = bz + randInt(-2, 2);
    if (inBounds(x, z, w, h)) entryRect = { x, z, w, h };
  }
  if (!entryRect) entryRect = { x: 5, z: 5, w: 4, h: 4 };
  rooms.push(entryRect);

  let guard = 0;
  while (rooms.length < targetRooms && guard++ < 80) {
    const isBossRoom = isBoss && rooms.length === targetRooms - 1;
    const [w, h] = isBossRoom ? (rng() < 0.6 ? [5, 5] : [5, 4]) : pick(ROOM_SHAPES);
    const pos = placeRoom(w, h);
    if (!pos) continue;
    rooms.push({ ...pos, w, h });
  }

  const roomCount = rooms.length;
  const bossIdx = isBoss ? roomCount - 1 : -1;

  for (const r of rooms) {
    r.cx = ORIGIN + (r.x + r.w / 2) * CELL;
    r.cz = ORIGIN + (r.z + r.h / 2) * CELL;
    r.halfW = (r.w * CELL) / 2;
    r.halfH = (r.h * CELL) / 2;
    r.minX = r.cx - r.halfW; r.maxX = r.cx + r.halfW;
    r.minZ = r.cz - r.halfH; r.maxZ = r.cz + r.halfH;
    r.spawns = 0;
  }

  // --- Carve rooms, then corridors -------------------------------------------
  rooms.forEach((r, ri) => {
    for (let z = r.z; z < r.z + r.h; z++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        floor[idx(x, z)] = 1;
        roomAt[idx(x, z)] = ri;
      }
    }
  });

  const linked = new Set();
  const centerCell = (r) => [Math.floor(r.x + r.w / 2), Math.floor(r.z + r.h / 2)];
  const carveCorridor = (a, b) => {
    const [ax, az] = centerCell(a);
    const [bx, bz] = centerCell(b);
    const horizontalFirst = rng() < 0.5;
    if (horizontalFirst) {
      for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) carve(x, az);
      for (let z = Math.min(az, bz); z <= Math.max(az, bz); z++) carve(bx, z);
    } else {
      for (let z = Math.min(az, bz); z <= Math.max(az, bz); z++) carve(ax, z);
      for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) carve(x, bz);
    }
  };
  const connect = (a, b) => {
    const key = a < b ? `${a}:${b}` : `${b}:${a}`;
    if (a === b || linked.has(key)) return false;
    linked.add(key);
    connections.push([a, b]);
    carveCorridor(rooms[a], rooms[b]);
    return true;
  };

  // Spanning tree: every new room joins the closest room already placed.
  const placed = [0];
  for (let i = 1; i < roomCount; i++) {
    const [cix, ciz] = centerCell(rooms[i]);
    placed.sort((p, q) => {
      const [px, pz] = centerCell(rooms[p]);
      const [qx, qz] = centerCell(rooms[q]);
      return Math.abs(cix - px) + Math.abs(ciz - pz) - (Math.abs(cix - qx) + Math.abs(ciz - qz));
    });
    const parent = rng() < 0.65 ? placed[0] : placed[Math.min(1, placed.length - 1)];
    connect(parent, i);
    placed.push(i);
  }
  // A few loops so the floor is not a pure tree.
  const loopTarget = Math.min(2, Math.max(1, roomCount - 4));
  for (let tries = 0, made = 0; tries < 40 && made < loopTarget; tries++) {
    const a = randInt(0, roomCount - 1), b = randInt(0, roomCount - 1);
    if (a === b) continue;
    const [ax, az] = centerCell(rooms[a]), [bx, bz] = centerCell(rooms[b]);
    if (Math.abs(ax - bx) + Math.abs(az - bz) > 13) continue;
    if (connect(a, b)) made++;
  }

  // Doorway points: where a corridor cell touches a room cell. Props stay clear of these
  // so big enemies (the bosses) can always walk through a door.
  rooms.forEach(() => roomDoors.push([]));
  for (let z = 0; z < GRID; z++) {
    for (let x = 0; x < GRID; x++) {
      if (!floor[idx(x, z)] || roomAt[idx(x, z)] >= 0) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (!floorAt(nx, nz)) continue;
        const ri = roomAt[idx(nx, nz)];
        if (ri < 0) continue;
        roomDoors[ri].push({ x: ORIGIN + ((x + nx) / 2 + 0.5) * CELL, z: ORIGIN + ((z + nz) / 2 + 0.5) * CELL });
      }
    }
  }

  // --- Exit room: farthest from the entry by room hops ----------------------
  exitIdx = bossIdx;
  if (!isBoss) {
    const hops = new Array(roomCount).fill(-1);
    hops[0] = 0;
    const queue = [0];
    while (queue.length) {
      const cur = queue.shift();
      for (const [a, b] of connections) {
        const other = a === cur ? b : b === cur ? a : -1;
        if (other >= 0 && hops[other] < 0) { hops[other] = hops[cur] + 1; queue.push(other); }
      }
    }
    let bestScore = -1;
    for (let i = 1; i < roomCount; i++) {
      const score = (hops[i] < 0 ? 0 : hops[i]) * 10 + rooms[i].w * rooms[i].h + rng() * 2;
      if (score > bestScore) { bestScore = score; exitIdx = i; }
    }
    if (exitIdx == null) exitIdx = roomCount - 1;
  }
  const entryRoom = rooms[0];
  const exitRoom = rooms[exitIdx];
  exitRoom.isExit = true;

  // Player faces the exit room when the floor starts.
  let dirX = exitRoom.cx - entryRoom.cx, dirZ = exitRoom.cz - entryRoom.cz;
  const dLen = Math.hypot(dirX, dirZ) || 1;
  const spawnDirX = dirX / dLen, spawnDirZ = dirZ / dLen;
  const spawnYaw = Math.atan2(-spawnDirX, -spawnDirZ);

  // --- Rune gate (exit portal): pick the wall side farthest from any doorway.
  {
    const sX = Math.sign(dirX || 1), sZ = Math.sign(dirZ || 1);
    const alongX = Math.abs(dirX) >= Math.abs(dirZ);
    const candidates = [
      { x: exitRoom.cx + sX * Math.max(0, exitRoom.halfW - 2.7), z: exitRoom.cz, dx: sX, dz: 0, pref: alongX ? 1.6 : 0 },
      { x: exitRoom.cx - sX * Math.max(0, exitRoom.halfW - 2.7), z: exitRoom.cz, dx: -sX, dz: 0, pref: 0 },
      { x: exitRoom.cx, z: exitRoom.cz + sZ * Math.max(0, exitRoom.halfH - 2.7), dx: 0, dz: sZ, pref: alongX ? 0 : 1.6 },
      { x: exitRoom.cx, z: exitRoom.cz - sZ * Math.max(0, exitRoom.halfH - 2.7), dx: 0, dz: -sZ, pref: 0 },
    ];
    let best = candidates[0], bestScore = -Infinity;
    for (const c of candidates) {
      let minDoor = 99;
      for (const d of roomDoors[exitIdx]) minDoor = Math.min(minDoor, Math.hypot(c.x - d.x, c.z - d.z));
      const score = minDoor + c.pref;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    portal = { x: best.x, z: best.z, dx: best.dx, dz: best.dz };
  }
  entry = { x: entryRoom.cx, z: entryRoom.cz, yaw: spawnYaw };
  exit = { x: exitRoom.cx, z: exitRoom.cz };
  } else {
    // --- Open arena: a round or octagonal pit with cover, one way in and one gate -----
    const cxg = GRID / 2, czg = GRID / 2; // grid centre in cell units
    const half = 6.1;
    const round = rng() < 0.5;
    for (let z = 0; z < GRID; z++) {
      for (let x = 0; x < GRID; x++) {
        const dx = x + 0.5 - cxg, dz = z + 0.5 - czg;
        const inside = round
          ? dx * dx + dz * dz <= half * half
          : Math.abs(dx) <= half && Math.abs(dz) <= half && Math.abs(dx) + Math.abs(dz) <= half * 1.5;
        if (inside) { floor[idx(x, z)] = 1; roomAt[idx(x, z)] = 0; }
      }
    }
    let minX = GRID, maxX = 0, minZ = GRID, maxZ = 0;
    for (let z = 0; z < GRID; z++) {
      for (let x = 0; x < GRID; x++) {
        if (!floorAt(x, z)) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    const w = maxX - minX + 1, h = maxZ - minZ + 1;
    const cxw = ORIGIN + ((minX + maxX + 1) / 2) * CELL;
    const czw = ORIGIN + ((minZ + maxZ + 1) / 2) * CELL;
    const halfW = (w * CELL) / 2, halfH = (h * CELL) / 2;
    // One pseudo-room: the whole pit counts as mapped once you walk in.
    const arenaRoom = {
      x: minX, z: minZ, w, h, isArena: true, spawns: 0,
      cx: cxw, cz: czw, halfW, halfH, minX: cxw - halfW, maxX: cxw + halfW, minZ: czw - halfH, maxZ: czw + halfH,
    };
    rooms = [arenaRoom];
    bossIdx = isBoss ? 0 : -1;
    exitIdx = 0;
    // Rune gate: against the north wall along the centre column.
    const col = Math.floor(cxg);
    let topRow = Math.floor(czg);
    while (topRow > 0 && floorAt(col, topRow - 1)) topRow--;
    let botRow = Math.floor(czg);
    while (botRow < GRID - 1 && floorAt(col, botRow + 1)) botRow++;
    const northWallZ = ORIGIN + topRow * CELL;
    const southWallZ = ORIGIN + (botRow + 1) * CELL;
    portal = { x: cxw, z: northWallZ + 2.7, dx: 0, dz: -1 };
    // Entry pad near the south wall; the player faces the gate.
    entry = { x: cxw, z: southWallZ - 3.4, yaw: 0 };
    exit = { x: cxw, z: czw };
  }

  // --- Props and circular obstacles ----------------------------------------
  const obstacles = [];
  const pillars = [];
  const crates = [];
  const barrels = [];
  const braziers = [];
  const bones = [];
  // Math.hypot is far slower, and prop placement calls this hundreds of thousands of times a floor.
  const dist2 = (ax, az, bx, bz) => Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));
  // Props keep 2.2 m of clear floor between each other: players pass freely and a Husk
  // (the widest walker, about 1.9 m across) never gets pinched between two props.
  const clearOfObstacles = (x, z, r) => {
    for (const o of obstacles) if (dist2(x, z, o.x, o.z) < o.r + r + 2.2) return false;
    return true;
  };
  const insideRoom = (room, x, z, margin) => x > room.minX + margin && x < room.maxX - margin && z > room.minZ + margin && z < room.maxZ - margin;

  const addObstacle = (x, z, r) => obstacles.push({ x, z, r });

  if (isPrep) {
    const room = rooms[0];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = room.cx + sx * (room.halfW - 1.3), z = room.cz + sz * (room.halfH - 1.3);
        braziers.push({ x, z, poleH: 2.5, scale: 0.95, room: 0, lit: false });
        addObstacle(x, z, 0.85);
      }
    }
  }

  if (!isArena && !isPrep) rooms.forEach((room, ri) => {
    const isEntry = ri === 0;
    const isExit = ri === exitIdx;
    const nearPortal = (x, z, r) => dist2(x, z, portal.x, portal.z) < r + 2.0;
    const nearPad = (x, z, r) => isEntry && dist2(x, z, entry.cx, entry.cz) < r + 2.2;
    const doorClear = (x, z, r) => {
      for (const d of roomDoors[ri]) if (dist2(x, z, d.x, d.z) < r + 1.7) return false;
      return true;
    };
    // r = collision radius used for spacing; wallGap keeps the prop's body out of the wall.
    const okSpot = (x, z, r, wallGap) => insideRoom(room, x, z, wallGap) && !nearPortal(x, z, r) && !nearPad(x, z, r) && doorClear(x, z, r) && clearOfObstacles(x, z, r);

    // Pillars give cover and break sight lines. Never crowd the rune gate (its posts sit
    // 1.75 m either side) or block a doorway.
    const addPillar = (x, z) => {
      if (dist2(x, z, portal.x, portal.z) < 5.9) return;
      if (!doorClear(x, z, 1.28)) return;
      pillars.push({ x, z });
      addObstacle(x, z, 1.28);
    };
    if (room.w >= 4 && room.h >= 4) {
      const ox = (room.w >= 5 ? 1.15 : 0.82) * CELL;
      const oz = (room.h >= 5 ? 1.15 : 0.82) * CELL;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) addPillar(room.cx + sx * ox, room.cz + sz * oz);
      }
    } else if (room.w >= 4) {
      for (const sx of [-1, 1]) addPillar(room.cx + sx * 0.98 * CELL, room.cz);
    } else if (room.h >= 4) {
      for (const sz of [-1, 1]) addPillar(room.cx, room.cz + sz * 0.98 * CELL);
    }

    // Portal posts become small obstacles unless a prop is already close beside them.
    if (isExit) {
      const perpX = -portal.dz, perpZ = portal.dx;
      for (const s of [-1, 1]) {
        const px2 = portal.x + perpX * 1.75 * s, pz2 = portal.z + perpZ * 1.75 * s;
        let clear = true;
        for (const o of obstacles) if (dist2(px2, pz2, o.x, o.z) < o.r + 0.5 + 1.2) { clear = false; break; }
        if (clear) addObstacle(px2, pz2, 0.5);
      }
    }

    // Braziers: two in the entry and exit rooms, one elsewhere.
    const brazierCount = isEntry || isExit ? 2 : 1;
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].sort(() => rng() - 0.5);
    let placedBraziers = 0;
    for (let i = 0; i < 4 && placedBraziers < brazierCount; i++) {
      const [sx, sz] = corners[i];
      const x = room.cx + sx * (room.halfW - 1.5), z = room.cz + sz * (room.halfH - 1.5);
      if (!okSpot(x, z, 0.85, 1.05)) continue;
      braziers.push({ x, z, poleH: 2.35 + rng() * 0.35, scale: 0.92 + rng() * 0.14, room: ri, lit: false });
      addObstacle(x, z, 0.85);
      placedBraziers++;
    }

    // Crate stacks near corners.
    const crateCount = randInt(0, isEntry ? 1 : 2);
    for (let i = 0, c = 0; i < 12 && c < crateCount; i++) {
      const [sx, sz] = pick(corners);
      const x = room.cx + sx * (room.halfW - 1.7) + (rng() - 0.5) * 0.6;
      const z = room.cz + sz * (room.halfH - 1.7) + (rng() - 0.5) * 0.6;
      if (!okSpot(x, z, 1.35, 1.3)) continue;
      crates.push({ x, z, rot: (rng() - 0.5) * 1.2 + (rng() < 0.5 ? 0 : Math.PI / 2), scale: 0.92 + rng() * 0.12 });
      addObstacle(x, z, 1.35);
      c++;
    }

    // Barrels along the walls.
    const barrelCount = randInt(0, 3);
    for (let i = 0, b = 0; i < 14 && b < barrelCount; i++) {
      const side = randInt(0, 3);
      let x, z;
      if (side === 0) { x = room.minX + 0.95; z = room.minZ + 1.4 + rng() * (room.h - 2.8) * CELL; }
      else if (side === 1) { x = room.maxX - 0.95; z = room.minZ + 1.4 + rng() * (room.h - 2.8) * CELL; }
      else if (side === 2) { z = room.minZ + 0.95; x = room.minX + 1.4 + rng() * (room.w - 2.8) * CELL; }
      else { z = room.maxZ - 0.95; x = room.minX + 1.4 + rng() * (room.w - 2.8) * CELL; }
      if (!okSpot(x, z, 0.82, 0.8)) continue;
      barrels.push({ x, z, kind: randInt(0, 2), ry: rng() * Math.PI });
      addObstacle(x, z, 0.82);
      b++;
    }

    // Bone piles are decoration only.
    const boneCount = randInt(2, 5);
    for (let i = 0; i < boneCount; i++) {
      const side = randInt(0, 3);
      let x, z;
      if (side === 0) { x = room.minX + 0.55 + rng() * 0.5; z = room.minZ + 0.8 + rng() * (room.h * CELL - 1.6); }
      else if (side === 1) { x = room.maxX - 0.55 - rng() * 0.5; z = room.minZ + 0.8 + rng() * (room.h * CELL - 1.6); }
      else if (side === 2) { z = room.minZ + 0.55 + rng() * 0.5; x = room.minX + 0.8 + rng() * (room.w * CELL - 1.6); }
      else { z = room.maxZ - 0.55 - rng() * 0.5; x = room.minX + 0.8 + rng() * (room.w * CELL - 1.6); }
      bones.push({ x, z, s: 0.7 + rng() * 0.8, ry: rng() * 6.28 });
    }
  });

  // Arena cover: a ring of rune pillars around the open centre, an outer ring on deeper
  // floors, crates and barrels near the rim, braziers around the edge and bone piles.
  if (isArena) {
    const AC = rooms[0];
    const R = Math.min(AC.halfW, AC.halfH) - 1.6;
    const nearPortal = (x, z, r) => dist2(x, z, portal.x, portal.z) < r + 3.0;
    const nearPad = (x, z, r) => dist2(x, z, entry.x, entry.z) < r + 2.6;
    const inPit = (x, z, m) => {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const gx = Math.floor((x + sx * m - ORIGIN) / CELL), gz = Math.floor((z + sz * m - ORIGIN) / CELL);
          if (!floorAt(gx, gz)) return false;
        }
      }
      return true;
    };
    // Keep the centre open, stay off the gate and pad, and keep 1.5 m between props.
    const okSpot = (x, z, r, m) =>
      inPit(x, z, m) && Math.hypot(x - AC.cx, z - AC.cz) > r + 4.2 && !nearPortal(x, z, r) && !nearPad(x, z, r) && clearOfObstacles(x, z, r);
    // Inner pillar ring: cover in the open, with lanes between the pillars.
    const ringR = 3.0 * CELL;
    const ringCount = randInt(4, 6);
    const ringA0 = rng() * Math.PI * 2;
    for (let i = 0; i < ringCount; i++) {
      const a = ringA0 + (i / ringCount) * Math.PI * 2;
      const x = AC.cx + Math.cos(a) * ringR, z = AC.cz + Math.sin(a) * ringR;
      if (inPit(x, z, 1.4) && !nearPortal(x, z, 1.28) && !nearPad(x, z, 1.28)) {
        pillars.push({ x, z });
        addObstacle(x, z, 1.28);
      }
    }
    // Outer pillar ring appears on deeper arenas.
    if (depth >= 3) {
      const outerCount = randInt(3, 5);
      const outerA0 = rng() * Math.PI * 2;
      for (let i = 0; i < outerCount; i++) {
        const a = outerA0 + ((i + 0.5) / outerCount) * Math.PI * 2;
        const x = AC.cx + Math.cos(a) * ringR * 1.72, z = AC.cz + Math.sin(a) * ringR * 1.72;
        if (!okSpot(x, z, 1.28, 1.7)) continue;
        pillars.push({ x, z });
        addObstacle(x, z, 1.28);
      }
    }
    // Crates mid-ring.
    for (let i = 0, c = 0, target = randInt(2, 4); i < 30 && c < target; i++) {
      const a = rng() * Math.PI * 2, rr = (0.42 + rng() * 0.3) * R;
      const x = AC.cx + Math.cos(a) * rr, z = AC.cz + Math.sin(a) * rr;
      if (!okSpot(x, z, 1.35, 1.6)) continue;
      crates.push({ x, z, rot: (rng() - 0.5) * 1.2 + (rng() < 0.5 ? 0 : Math.PI / 2), scale: 0.92 + rng() * 0.12 });
      addObstacle(x, z, 1.35);
      c++;
    }
    // Barrels: the first three are red ones out in the pit, where the waves pass them;
    // the rest sit near the rim.
    for (let i = 0, b = 0, target = randInt(4, 7); i < 50 && b < target; i++) {
      const inner = b < 3;
      const a = rng() * Math.PI * 2, rr = (inner ? 0.42 + rng() * 0.14 : 0.72 + rng() * 0.16) * R;
      const x = AC.cx + Math.cos(a) * rr, z = AC.cz + Math.sin(a) * rr;
      if (!okSpot(x, z, 0.82, 1.0)) continue;
      const look = randInt(0, 2);
      barrels.push({ x, z, kind: inner ? 0 : look, ry: rng() * Math.PI });
      addObstacle(x, z, 0.82);
      b++;
    }
    // Braziers ring the pit; the first four get real lights.
    const brazierCount = randInt(5, 7);
    const bA0 = rng() * Math.PI * 2;
    for (let i = 0, placed = 0; i < 24 && placed < brazierCount; i++) {
      const a = bA0 + (i / 8) * Math.PI * 2 + rng() * 0.3;
      const rr = (0.6 + rng() * 0.14) * R;
      const x = AC.cx + Math.cos(a) * rr, z = AC.cz + Math.sin(a) * rr;
      if (!okSpot(x, z, 0.85, 1.05)) continue;
      braziers.push({ x, z, poleH: 2.35 + rng() * 0.35, scale: 0.92 + rng() * 0.14, room: 0, lit: false });
      addObstacle(x, z, 0.85);
      placed++;
    }
    // Bone piles on the arena floor.
    for (let i = 0, target = randInt(10, 16); i < target; i++) {
      const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * 0.86 * R;
      bones.push({ x: AC.cx + Math.cos(a) * rr, z: AC.cz + Math.sin(a) * rr, s: 0.7 + rng() * 0.8, ry: rng() * 6.28 });
    }
  }

  // Light budget: entry first, then the exit room, then the rest in order.
  const lightOrder = [];
  const pushLight = (b) => { if (b && !lightOrder.includes(b)) lightOrder.push(b); };
  pushLight(braziers.find((b) => b.room === 0));
  for (const b of braziers) if (b.room === exitIdx) pushLight(b);
  for (const b of braziers) if (b.room !== 0 && b.room !== exitIdx) pushLight(b);
  lightOrder.slice(0, 4).forEach((b) => { b.lit = true; });

  // Can a body of radius `rad` walk from (x, z) to a doorway of its room? Small local lattice;
  // keeps big enemies from spawning in a pocket between props and the wall.
  const walkableFrom = (room, ri, x, z, rad) => {
    const doors = roomDoors[ri] && roomDoors[ri].length ? roomDoors[ri] : [{ x: room.cx, z: room.cz }];
    const step = 0.7;
    const x0 = room.minX + rad, x1 = room.maxX - rad, z0 = room.minZ + rad, z1 = room.maxZ - rad;
    const nx = Math.max(2, Math.floor((x1 - x0) / step) + 1), nz = Math.max(2, Math.floor((z1 - z0) / step) + 1);
    const cellIx = (wx, n) => clamp(Math.round((wx - x0) / step), 0, n - 1);
    const goals = doors.map((d) => [cellIx(d.x, nx), cellIx(d.z, nz)]);
    const sx = cellIx(x, nx), sz = cellIx(z, nz);
    const open = (ix, iz) => {
      const wx = x0 + ix * step, wz = z0 + iz * step;
      for (const o of obstacles) if (dist2(wx, wz, o.x, o.z) < o.r + rad) return false;
      return true;
    };
    const seen = new Uint8Array(nx * nz);
    const q = [];
    if (open(sx, sz)) { seen[sz * nx + sx] = 1; q.push(sx, sz); }
    for (let head = 0; head < q.length; head += 2) {
      const cx2 = q[head], cz2 = q[head + 1];
      for (const [gx, gz] of goals) if (Math.abs(cx2 - gx) <= 1 && Math.abs(cz2 - gz) <= 1) return true;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ax = cx2 + dx, az = cz2 + dz;
        if (ax < 0 || az < 0 || ax >= nx || az >= nz) continue;
        const k = az * nx + ax;
        if (seen[k] || !open(ax, az)) continue;
        seen[k] = 1; q.push(ax, az);
      }
    }
    return false;
  };

  // --- Enemies: dungeon packs sleep in rooms; arena floors fight in waves ------
  const spawns = [];
  let waves = null;
  const pickKind = (n) => {
    const roll = rng();
    if (isBoss) {
      if (depth >= 10 && n % 4 === 3) return 'husk';
      return n % 2 === 0 ? 'stalker' : 'choirman';
    }
    if (depth === 1) return n === 1 || n === 4 ? 'choirman' : 'stalker';
    const huskChance = depth >= 3 ? 0.14 + Math.min(0.08, depth * 0.004) : 0;
    if (roll < huskChance) return 'husk';
    if (roll < huskChance + 0.44) return 'choirman';
    // Cantors and Penitents come out of the Stalker share from their depths down.
    if (depth >= CANTOR_DEPTH && roll > 0.94) return 'cantor';
    if (depth >= BOMBER_DEPTH && roll > 0.88) return 'bomber';
    return 'stalker';
  };

  if (isArena) {
    const AC = rooms[0];
    const R = Math.min(AC.halfW, AC.halfH) - 1.6;
    const inPit = (x, z, m) => {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const gx = Math.floor((x + sx * m - ORIGIN) / CELL), gz = Math.floor((z + sz * m - ORIGIN) / CELL);
          if (!floorAt(gx, gz)) return false;
        }
      }
      return true;
    };
    // Pick a clear spawn spot in the pit. Wave one of a trial spawns in the far half.
    const takeSpot = (wave, minFromEntry, northOnly) => {
      for (let attempt = 0; attempt < 160; attempt++) {
        const a = rng() * Math.PI * 2;
        const rr = (0.26 + rng() * 0.52) * R;
        const x = AC.cx + Math.cos(a) * rr, z = AC.cz + Math.sin(a) * rr;
        if (!inPit(x, z, 1.2)) continue;
        if (northOnly && z > AC.cz - 1.5) continue;
        if (dist2(x, z, portal.x, portal.z) < 3.0) continue;
        if (minFromEntry > 0 && dist2(x, z, entry.x, entry.z) < minFromEntry) continue;
        let bad = false;
        for (const o of obstacles) if (dist2(x, z, o.x, o.z) < o.r + 1.25) { bad = true; break; }
        if (bad) continue;
        for (const s of wave) if (dist2(x, z, s.x, s.z) < 2.6) { bad = true; break; }
        if (bad) continue;
        return { x, z };
      }
      return null;
    };
    const put = (wave, wi, enemyKind, spot, boss = false) => {
      const s = { kind: enemyKind, boss, x: spot.x, z: spot.z, room: 0, wave: wi };
      wave.push(s);
      spawns.push(s);
    };
    if (isBoss) {
      // Champion arena: the boss holds the centre. Adds fill the pit around him.
      const wave = [];
      put(wave, 0, bossFor(depth), { x: AC.cx, z: AC.cz - 2.0 }, true);
      const addCount = Math.min(4 + Math.floor(depth / 5) * 2, 10);
      for (let n = 0; n < addCount; n++) {
        const spot = takeSpot(wave, 7.0, false);
        if (spot) put(wave, 0, pickKind(n), spot);
      }
      waves = [wave];
    } else {
      // Trial arena: two or three waves. Deeper floors send three.
      const total = Math.min(6 + depth * 2, 24);
      const waveCount = total >= 14 ? 3 : 2;
      const base = Math.floor(total / waveCount), extra = total % waveCount;
      waves = [];
      for (let wi = 0; wi < waveCount; wi++) {
        const wave = [];
        const size = base + (wi < extra ? 1 : 0);
        for (let n = 0; n < size; n++) {
          const spot = takeSpot(wave, wi === 0 ? 0 : 5.0, wi === 0);
          if (spot) put(wave, wi, pickKind(spawns.length), spot);
        }
        waves.push(wave);
      }
    }
  } else if (!isPrep) {
    if (isBoss) spawns.push({ kind: bossFor(depth), boss: true, x: rooms[exitIdx].cx, z: rooms[exitIdx].cz, room: exitIdx });
    const normalCount = isBoss
      ? Math.min(4 + Math.floor(depth / 5) * 2, 10)
      : Math.min(6 + depth * 2, 24);
    const spawnCandidates = rooms.map((r, i) => i).filter((i) => i !== 0);
    // Deal enemies round-robin over a shuffled room order: each room gets an even pack,
    // so one room never wakes with a whole floor's worth of enemies.
    const roomCycle = [...spawnCandidates];
    for (let i = roomCycle.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [roomCycle[i], roomCycle[j]] = [roomCycle[j], roomCycle[i]];
    }
    let roomCursor = 0;
    const nextRoom = () => {
      if (roomCursor >= roomCycle.length) {
        roomCursor = 0;
        for (let i = roomCycle.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [roomCycle[i], roomCycle[j]] = [roomCycle[j], roomCycle[i]];
        }
      }
      return roomCycle[roomCursor++];
    };
    for (let n = 0; n < normalCount; n++) {
      const enemyKind = pickKind(n);
      let spot = null;
      const ri = nextRoom();
      const bodyR = enemyKind === 'husk' ? 1.08 : 0.52;
      for (let attempt = 0; attempt < 80 && !spot; attempt++) {
        const room = rooms[ri];
        const relax = attempt > 45 ? 0.9 : 0;
        const x = room.minX + 1.9 - relax + rng() * Math.max(0.5, room.w * CELL - 3.8 + relax * 2);
        const z = room.minZ + 1.9 - relax + rng() * Math.max(0.5, room.h * CELL - 3.8 + relax * 2);
        if (!insideRoom(room, x, z, 1.3 - relax)) continue;
        if (dist2(x, z, portal.x, portal.z) < (ri === exitIdx ? 3.2 - relax : 2.4)) continue;
        let bad = false;
        for (const o of obstacles) if (dist2(x, z, o.x, o.z) < o.r + 1.05) { bad = true; break; }
        if (bad) continue;
        for (const s of spawns) if (s.room === ri && dist2(x, z, s.x, s.z) < 2.4) { bad = true; break; }
        if (bad) continue;
        // The spawn must have a clear walk to a doorway of its room, so a Husk never
        // starts wedged in a pocket between props and the wall.
        if (!walkableFrom(room, ri, x, z, bodyR)) continue;
        spot = { x, z, room: ri };
      }
      if (spot) spawns.push({ kind: enemyKind, boss: false, x: spot.x, z: spot.z, room: spot.room });
    }

    // A red barrel in front of most packs, between the sleepers and the way in, so there is
    // a clear shot at it before they close. Its own dice keep the rest of the floor as it was.
    const brng = makeRng((seed ^ 0x2b7a11e5) >>> 0);
    rooms.forEach((room, ri) => {
      const pack = spawns.filter((s) => s.room === ri);
      const doors = roomDoors[ri] || [];
      if (pack.length < 2 || !doors.length || brng() > 0.75) return;
      const cx = pack.reduce((n, s) => n + s.x, 0) / pack.length, cz = pack.reduce((n, s) => n + s.z, 0) / pack.length;
      // The doorway the player most likely uses: the one nearest the entry pad.
      const door = doors.reduce((a, b) => (dist2(b.x, b.z, entry.x, entry.z) < dist2(a.x, a.z, entry.x, entry.z) ? b : a));
      const len = dist2(cx, cz, door.x, door.z) || 1, ux = (door.x - cx) / len, uz = (door.z - cz) / len;
      for (const [ahead, side] of [[1.9, 0], [1.9, 1.2], [1.9, -1.2], [2.6, 0], [1.4, 1.8], [1.4, -1.8]]) {
        const x = cx + ux * ahead - uz * side, z = cz + uz * ahead + ux * side;
        if (!insideRoom(room, x, z, 1.1) || dist2(x, z, portal.x, portal.z) < 3.2 || dist2(x, z, entry.x, entry.z) < 5) continue;
        if (doors.some((d) => dist2(x, z, d.x, d.z) < 2.6)) continue;
        if (obstacles.some((o) => dist2(x, z, o.x, o.z) < o.r + 1.1)) continue;
        if (pack.some((s) => dist2(x, z, s.x, s.z) < (s.kind === 'husk' ? 2 : 1.5))) continue;
        addObstacle(x, z, 0.82);
        if (pack.every((s) => walkableFrom(room, ri, s.x, s.z, s.kind === 'husk' ? 1.08 : 0.52))) {
          barrels.push({ x, z, kind: 0, ry: brng() * Math.PI });
          return;
        }
        obstacles.pop();
      }
    });
  }
  for (const s of spawns) rooms[s.room].spawns++;

  // --- Collision rectangles (AABB) for merged wall segments -----------------
  const walls = [];
  for (let k = 0; k <= GRID; k++) {
    let runStart = -1;
    for (let ix = 0; ix <= GRID; ix++) {
      const diff = ix < GRID && (floorAt(ix, k - 1) !== floorAt(ix, k));
      if (diff && runStart < 0) runStart = ix;
      if (!diff && runStart >= 0) {
        const x0 = ORIGIN + runStart * CELL, x1 = ORIGIN + ix * CELL;
        walls.push({ x: (x0 + x1) / 2, z: ORIGIN + k * CELL, w: x1 - x0 + WALL_T, d: WALL_T });
        runStart = -1;
      }
    }
  }
  for (let k = 0; k <= GRID; k++) {
    let runStart = -1;
    for (let iz = 0; iz <= GRID; iz++) {
      const diff = iz < GRID && (floorAt(k - 1, iz) !== floorAt(k, iz));
      if (diff && runStart < 0) runStart = iz;
      if (!diff && runStart >= 0) {
        const z0 = ORIGIN + runStart * CELL, z1 = ORIGIN + iz * CELL;
        walls.push({ x: ORIGIN + k * CELL, z: (z0 + z1) / 2, w: WALL_T, d: z1 - z0 + WALL_T });
        runStart = -1;
      }
    }
  }
  for (const w of walls) {
    w.minX = w.x - w.w / 2; w.maxX = w.x + w.w / 2;
    w.minZ = w.z - w.d / 2; w.maxZ = w.z + w.d / 2;
  }

  // --- Path field for enemies that cannot see the player --------------------
  const flow = new Int16Array(GRID * GRID);
  const queueBuf = new Int32Array(GRID * GRID);
  const cellOf = (x, z) => [
    clamp(Math.floor((x - ORIGIN) / CELL), 0, GRID - 1),
    clamp(Math.floor((z - ORIGIN) / CELL), 0, GRID - 1),
  ];
  function updateFlow(px, pz) {
    flow.fill(-1);
    const [sx, sz] = cellOf(px, pz);
    if (!floorAt(sx, sz)) return;
    let head = 0, tail = 0;
    flow[idx(sx, sz)] = 0;
    queueBuf[tail++] = idx(sx, sz);
    while (head < tail) {
      const cur = queueBuf[head++];
      const cx = cur % GRID, cz = (cur / GRID) | 0;
      const d = flow[cur] + 1;
      if (cx > 0 && floor[idx(cx - 1, cz)] && flow[idx(cx - 1, cz)] < 0) { flow[idx(cx - 1, cz)] = d; queueBuf[tail++] = idx(cx - 1, cz); }
      if (cx < GRID - 1 && floor[idx(cx + 1, cz)] && flow[idx(cx + 1, cz)] < 0) { flow[idx(cx + 1, cz)] = d; queueBuf[tail++] = idx(cx + 1, cz); }
      if (cz > 0 && floor[idx(cx, cz - 1)] && flow[idx(cx, cz - 1)] < 0) { flow[idx(cx, cz - 1)] = d; queueBuf[tail++] = idx(cx, cz - 1); }
      if (cz < GRID - 1 && floor[idx(cx, cz + 1)] && flow[idx(cx, cz + 1)] < 0) { flow[idx(cx, cz + 1)] = d; queueBuf[tail++] = idx(cx, cz + 1); }
    }
  }
  function flowDir(x, z, px, pz) {
    const [cx, cz] = cellOf(x, z);
    const cur = flow[idx(cx, cz)];
    if (cur <= 0) return null;
    const [tx, tz] = cellOf(px, pz);
    if (cx === tx && cz === tz) return null;
    let bestX = -1, bestZ = -1, bestD = cur;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (!floorAt(nx, nz)) continue;
        if (dx && dz && (!floorAt(cx + dx, cz) || !floorAt(cx, cz + dz))) continue;
        const d = flow[idx(nx, nz)];
        if (d >= 0 && d < bestD) { bestD = d; bestX = nx; bestZ = nz; }
      }
    }
    if (bestX < 0) return null;
    let tx2 = cellCenter(bestX), tz2 = cellCenter(bestZ);
    if (bestX === tx && bestZ === tz) { tx2 = px; tz2 = pz; }
    const dx = tx2 - x, dz = tz2 - z;
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }

  // Cursed chest: an optional fight for good loot. It draws from its own random
  // stream, so the rest of a seeded floor is the same with or without it.
  let chest = null;
  if (kind === 'dungeon' && depth >= CHEST_DEPTH && !opts.menu) {
    const crng = makeRng((seed ^ 0x6c8e944f) >>> 0);
    const choices = rooms.map((_, i) => i).filter((i) => i !== 0 && i !== exitIdx);
    if (choices.length && crng() < 0.55) {
      const ri = choices[Math.floor(crng() * choices.length)];
      const room = rooms[ri];
      for (let attempt = 0; attempt < 60 && !chest; attempt++) {
        const x = room.minX + 2.2 + crng() * Math.max(0, room.w * CELL - 4.4);
        const z = room.minZ + 2.2 + crng() * Math.max(0, room.h * CELL - 4.4);
        if (!insideRoom(room, x, z, 1.8) || dist2(x, z, portal.x, portal.z) < 3.5) continue;
        if (obstacles.some((o) => dist2(x, z, o.x, o.z) < o.r + 2.4)) continue;
        if (spawns.some((s) => dist2(x, z, s.x, s.z) < 1.8)) continue;
        const guards = ['stalker', 'stalker', depth >= 4 ? 'bomber' : 'choirman'];
        if (depth >= 7) guards.push('husk');
        chest = { x, z, room: ri, guards };
        addObstacle(x, z, 0.75);
      }
    }
  }

  // Ash Clock limit: 0 on the title-screen backdrop, where no run is played.
  const champion = isBoss ? championFor(depth, seed) : null;
  const clockLimit = opts.menu || isPrep ? 0 : ashClockLimit(kind, depth, spawns.length, waves ? waves.length : 0, rooms.length, champion || 'plain');

  return {
    depth, seed, kind, isArena, isBoss, grid: GRID, cell: CELL, origin: ORIGIN, span: FLOOR_SPAN,
    floor, roomAt, rooms, roomDoors, entryIdx: 0, exitIdx, bossIdx,
    entry, exit,
    portal, walls, obstacles, pillars, crates, barrels, braziers, bones,
    spawns, waves, roomCount: rooms.length, connections, clockLimit, champion, chest,
    floorAt, cellOf, updateFlow, flowDir, flow, index: idx,
  };
}

export const BOMBER_DEPTH = 4;
export const CANTOR_DEPTH = 6;
export const CHEST_DEPTH = 2;

// The red barrels blow up when shot. The other two looks are ordinary cover.
export const isExplosiveBarrel = (barrel) => barrel.kind === 0;

// ---------------------------------------------------------------------------
// Floor texture: big flagstones, grime, cracks, bones. Cached after first use.
// ---------------------------------------------------------------------------
let floorTextureCache = null;
function getFloorTexture(renderer) {
  if (floorTextureCache) return floorTextureCache;
  const size = 2048;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const rnd = makeRng(9931);
  const pxPerM = size / FLOOR_SPAN;
  const cellPx = CELL * pxPerM;

  ctx.fillStyle = '#1c151b';
  ctx.fillRect(0, 0, size, size);

  // Flagstones aligned to the dungeon grid.
  const tones = ['#2b2128', '#33262d', '#261d24', '#2f242b', '#382a2f', '#221a21'];
  for (let gz = 0; gz < GRID; gz++) {
    for (let gx = 0; gx < GRID; gx++) {
      const x = gx * cellPx + 3, y = gz * cellPx + 3, s = cellPx - 6;
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.fillRect(x, y, s, s);
      // Worn centre blotch.
      ctx.globalAlpha = 0.22 + rnd() * 0.2;
      ctx.fillStyle = rnd() < 0.5 ? '#3d2e33' : '#181117';
      ctx.beginPath();
      ctx.ellipse(x + s * (0.3 + rnd() * 0.4), y + s * (0.3 + rnd() * 0.4), s * (0.14 + rnd() * 0.22), s * (0.08 + rnd() * 0.16), rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Chipped corners on some slabs.
      if (rnd() < 0.4) {
        const corner = Math.floor(rnd() * 4);
        const cx = x + (corner % 2 ? s : 0), cy = y + (corner > 1 ? s : 0);
        ctx.fillStyle = '#151017';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (corner % 2 ? -1 : 1) * (10 + rnd() * 22), cy);
        ctx.lineTo(cx, cy + (corner > 1 ? -1 : 1) * (10 + rnd() * 22));
        ctx.closePath();
        ctx.fill();
      }
      // Highlight edge for an inked, raised-slab look.
      ctx.strokeStyle = 'rgba(120, 92, 84, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
    }
  }

  // Jagged hand-drawn cracks.
  for (let i = 0; i < 46; i++) {
    let x = rnd() * size, y = rnd() * size;
    let ang = rnd() * Math.PI * 2;
    ctx.strokeStyle = '#0c080e';
    ctx.lineWidth = 3 + rnd() * 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 7 + Math.floor(rnd() * 12);
    for (let j = 0; j < steps; j++) {
      ang += (rnd() - 0.5) * 1.3;
      const len = 24 + rnd() * 64;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(126, 99, 86, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Old ochre ritual paint: big broken rings scattered over the floor.
  for (let i = 0; i < 9; i++) {
    const cx = rnd() * size, cy = rnd() * size, r = 60 + rnd() * 150;
    ctx.save();
    ctx.globalAlpha = 0.1 + rnd() * 0.14;
    ctx.strokeStyle = rnd() < 0.7 ? '#c8933c' : '#8f2f2a';
    ctx.lineWidth = 8 + rnd() * 10;
    ctx.setLineDash([40 + rnd() * 70, 18 + rnd() * 30]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Broad grime patches and stains.
  for (let i = 0; i < 380; i++) {
    const x = rnd() * size, y = rnd() * size;
    ctx.globalAlpha = 0.1 + rnd() * 0.16;
    ctx.fillStyle = i % 4 === 0 ? '#151017' : i % 7 === 0 ? '#402c29' : '#1d161d';
    ctx.beginPath();
    ctx.ellipse(x, y, 30 + rnd() * 130, 20 + rnd() * 80, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 46; i++) {
    const x = rnd() * size, y = rnd() * size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 25, 25, 0.28)' : 'rgba(12, 8, 12, 0.32)';
    for (let j = 0; j < 5; j++) {
      ctx.beginPath();
      ctx.ellipse(x + (rnd() - 0.5) * 70, y + (rnd() - 0.5) * 70, 8 + rnd() * 26, 5 + rnd() * 14, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bones and scrap.
  for (let i = 0; i < 90; i++) {
    const x = rnd() * size, y = rnd() * size;
    const a = rnd() * Math.PI;
    const l = 10 + rnd() * 20;
    ctx.strokeStyle = rnd() > 0.35 ? 'rgba(200, 184, 154, 0.5)' : 'rgba(132, 112, 92, 0.5)';
    ctx.lineWidth = 3 + rnd() * 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
    ctx.fillStyle = 'rgba(200, 184, 154, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.arc(x + Math.cos(a) * l, y + Math.sin(a) * l, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grit.
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(8, 6, 10, 0.35)' : 'rgba(150, 125, 105, 0.18)';
    ctx.fillRect(rnd() * size, rnd() * size, 2 + rnd() * 3, 2 + rnd() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.userData.sharedTexture = true;
  floorTextureCache = tex;
  return tex;
}

// Painted spiral for the rune gate. The plane spins; colour tint shows open or shut.
function makePortalTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#160a10';
  ctx.fillRect(0, 0, size, size);
  const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
  g.addColorStop(0, '#ffe3a0');
  g.addColorStop(0.16, '#ff9c3a');
  g.addColorStop(0.42, '#e85a24');
  g.addColorStop(0.78, '#7a1f24');
  g.addColorStop(1, '#250d16');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();
  // Spiral arms: six bands of shrinking dashes curl into the centre.
  for (let arm = 0; arm < 6; arm++) {
    for (let k = 0; k < 18; k++) {
      const a = arm * (Math.PI / 3) + k * 0.24;
      const r = 16 + k * 6.4;
      ctx.strokeStyle = k % 3 === 0 ? 'rgba(255, 238, 178, 0.8)' : k % 3 === 1 ? 'rgba(255, 150, 58, 0.7)' : 'rgba(120, 24, 34, 0.72)';
      ctx.lineWidth = 10 - k * 0.32;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2.2 + k * 0.28, a, a + 0.8);
      ctx.stroke();
    }
  }
  // Dark round frame and a ring of rune diamonds.
  ctx.strokeStyle = '#1b0b12';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = 128 + Math.cos(a) * 106, y = 128 + Math.sin(a) * 106;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 4);
    ctx.fillStyle = '#1b0b12';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.fillStyle = '#ffd88a';
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Geometry builder: turns a layout into meshes, colliders and animated bits
// ---------------------------------------------------------------------------
const BLOCK = CELL * 4;

function batchStill(group, moving) {
  const blocks = new Map();
  for (const child of [...group.children]) {
    if (moving.has(child) || child.isLight || child.isSprite) continue;
    const key = `${Math.floor(child.position.x / BLOCK)},${Math.floor(child.position.z / BLOCK)}`;
    if (!blocks.has(key)) blocks.set(key, new THREE.Group());
    blocks.get(key).add(child);
  }
  for (const block of blocks.values()) group.add(block);
  mergeStatic(group, new Set(blocks.values()));
}

// Places along the walls, facing the floor, for theme decoration. Spaced out and
// limited in number, and kept clear of the gate.
function wallSpots(layout, rnd) {
  const spots = [];
  for (const w of layout.walls) {
    const alongX = w.w >= w.d, span = alongX ? w.w : w.d, depth = alongX ? w.d : w.w;
    for (let at = -span / 2 + 3; at <= span / 2 - 3; at += 7) {
      for (const side of [-1, 1]) {
        const x = w.x + (alongX ? at : side * depth / 2), z = w.z + (alongX ? side * depth / 2 : at);
        const out = [x + (alongX ? 0 : side * 1.2), z + (alongX ? side * 1.2 : 0)];
        if (!layout.floorAt(...layout.cellOf(...out))) continue;
        if (Math.hypot(x - layout.portal.x, z - layout.portal.z) < 5 || rnd() < 0.35) continue;
        spots.push({ x, z, ry: alongX ? (side > 0 ? 0 : Math.PI) : (side * Math.PI) / 2 });
      }
    }
  }
  return spots.slice(0, 40);
}

export function buildDungeon(layout, renderer) {
  const glowTex = makeGlowTexture();
  const flameTex = makeFlameTexture();
  const portalTex = makePortalTexture();
  const group = new THREE.Group();
  group.name = `dungeon-${layout.seed}`;
  const hitMeshes = [];
  const colliderGroups = [];
  const flames = [];

  // The depth theme colours the stone and picks the decoration (see src/themes.js).
  const theme = THEMES[layout.land ? 'ash' : layout.theme] || THEMES.ash;
  const stoneMat = toonMaterial(theme.stone);
  const stoneTopMat = toonMaterial(theme.stoneTop);
  const ochreMat = toonMaterial(theme.trim);
  const darkStone = toonMaterial(theme.dark);
  const pillarMat = toonMaterial(theme.pillar);
  const pillarLight = toonMaterial(theme.pillarLight);
  const bandMat = toonMaterial(theme.band);
  const runeMat = new THREE.MeshBasicMaterial({ color: theme.rune, fog: false });
  const crateWood = toonMaterial(0x5a3b2c);
  const crateMetal = toonMaterial(0x4b454e);
  const crateEdge = toonMaterial(0x8b5b2c);
  const boneMat = toonMaterial(0x9b8b78);
  const boneLight = toonMaterial(0xc0ae93);
  const ironMat = toonMaterial(0x28212b);
  const brassMat = toonMaterial(0x9a6a2c);
  const deadMat = new THREE.MeshBasicMaterial({ color: 0x120a10, fog: false });

  const registerHits = (root) => {
    root.traverse((o) => {
      if (o.isMesh && !o.userData.outline && !o.userData.noHit) hitMeshes.push(o);
    });
  };

  // A warland floor is open ground: rock ridges for walls, crags for pillars.
  const salt = layout.land === 'salt';
  const rocks = salt ? rockMaterials() : null;
  const rockRnd = makeRng((layout.seed ^ 0x51a7) >>> 0);
  const stand = (x, z, rock) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(rock);
    group.add(g);
    registerHits(g);
    return g;
  };

  // --- Floor ---------------------------------------------------------------
  const floorGeo = new THREE.PlaneGeometry(FLOOR_SPAN, FLOOR_SPAN);
  const floorMesh = new THREE.Mesh(floorGeo, toonMaterial(theme.ground, { map: salt ? saltTexture(renderer) : getFloorTexture(renderer) }));
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);
  hitMeshes.push(floorMesh);

  // --- Walls (merged edge segments) ----------------------------------------
  const baseH = WALL_H - 1.05;
  for (const w of layout.walls) {
    if (salt) {
      // A solid footing stops shots; the crags on top give the ridge its shape.
      const footing = new THREE.Mesh(softBox(w.w, 2.4, w.d, 1), rocks[2]);
      footing.position.set(w.x, 1.2, w.z);
      footing.receiveShadow = true;
      group.add(footing);
      hitMeshes.push(footing);
      const alongX = w.w >= w.d, span = alongX ? w.w : w.d;
      const count = Math.max(1, Math.round(span / 2.3));
      for (let i = 0; i < count; i++) {
        const at = -span / 2 + (i + 0.5) * (span / count);
        const rock = crag(rockRnd, 2.6 + rockRnd() * 1.4, 2.6 + rockRnd() * 3.4, rocks[i % 2]);
        stand(w.x + (alongX ? at : 0), w.z + (alongX ? 0 : at), rock);
      }
      continue;
    }
    const base = new THREE.Mesh(softBox(w.w, baseH, w.d, 1), stoneMat);
    base.position.set(w.x, baseH / 2, w.z);
    base.receiveShadow = true;
    ink(base, 1.016);
    group.add(base);
    // Plinth, carved course lines and a cornice break up the long wall faces.
    const plinth = new THREE.Mesh(softBox(w.w + 0.16, 0.6, w.d + 0.16, 1), darkStone);
    plinth.position.set(w.x, 0.3, w.z);
    plinth.receiveShadow = true;
    ink(plinth, 1.03);
    group.add(plinth);
    const courseA = new THREE.Mesh(softBox(w.w + 0.06, 0.055, w.d + 0.06, 1), darkStone);
    courseA.position.set(w.x, 1.52, w.z);
    group.add(courseA);
    const courseB = new THREE.Mesh(softBox(w.w + 0.06, 0.055, w.d + 0.06, 1), darkStone);
    courseB.position.set(w.x, 2.78, w.z);
    group.add(courseB);
    const top = new THREE.Mesh(softBox(w.w + 0.3, 1.05, w.d + 0.3, 1), stoneTopMat);
    top.position.set(w.x, baseH + 0.525, w.z);
    top.receiveShadow = true;
    ink(top, 1.035);
    group.add(top);
    const cornice = new THREE.Mesh(softBox(w.w + 0.24, 0.2, w.d + 0.24, 1), darkStone);
    cornice.position.set(w.x, baseH - 0.02, w.z);
    cornice.receiveShadow = true;
    ink(cornice, 1.035);
    group.add(cornice);
    // A thin ochre line under the cap gives the walls a worn painted band.
    const band = new THREE.Mesh(softBox(w.w + 0.1, 0.16, w.d + 0.1, 1), ochreMat);
    band.position.set(w.x, baseH - 0.28, w.z);
    group.add(band);
    // Carved pilasters along long walls give scale and a rhythm of light and shade.
    const alongX = w.w >= w.d;
    const span = alongX ? w.w : w.d;
    if (span >= 9) {
      const count = Math.min(10, Math.floor((span - 3) / 4.6));
      for (let i = 0; i < count; i++) {
        const offset = -span / 2 + 2.3 + i * ((span - 4.6) / Math.max(1, count - 1));
        const pil = roundedBoxMesh(alongX ? 0.46 : w.w + 0.17, baseH - 0.35, alongX ? w.d + 0.17 : 0.46, 0.075, stoneTopMat, {
          pos: [w.x + (alongX ? offset : 0), (baseH - 0.35) / 2, w.z + (alongX ? 0 : offset)],
          receiveShadow: true, ink: 1.028,
        });
        group.add(pil);
      }
    }
    hitMeshes.push(base, top);
  }

  // --- Pillars --------------------------------------------------------------
  for (const pos of layout.pillars) {
    if (salt) {
      colliderGroups.push(stand(pos.x, pos.z, crag(rockRnd, pos.r ? pos.r * 2 : 2.5, 4.2 + rockRnd() * 2, rocks[1])));
      continue;
    }
    const p = new THREE.Group();
    p.position.set(pos.x, 0, pos.z);
    // Stepped round plinth with a carved torus moulding.
    p.add(cylMesh(1.46, 1.56, 0.26, pillarMat, { pos: [0, 0.13, 0], segments: 18, castShadow: true, receiveShadow: true, ink: 1.035 }));
    p.add(cylMesh(1.3, 1.4, 0.3, pillarLight, { pos: [0, 0.41, 0], segments: 18, castShadow: true, receiveShadow: true, ink: 1.035 }));
    const baseMould = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.11, 8, 24), bandMat);
    baseMould.position.y = 0.62;
    baseMould.rotation.x = Math.PI / 2;
    baseMould.castShadow = true;
    ink(baseMould, 1.055);
    p.add(baseMould);
    // Tall lathe shaft with a gentle taper and bulge, plus raised fluting ribs.
    const shaft = latheMesh([[1.05, 0.64], [0.98, 0.95], [0.92, 2.0], [0.92, 3.9], [0.98, 4.65], [1.12, 5.05]], pillarMat, { segments: 22, castShadow: true, receiveShadow: true, ink: 1.035 });
    p.add(shaft);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rib = roundedBoxMesh(0.085, 3.9, 0.07, 0.025, pillarLight, { pos: [Math.sin(a) * 0.925, 2.82, Math.cos(a) * 0.925], ink: 1.08 });
      rib.rotation.y = a;
      rib.castShadow = false;
      p.add(rib);
    }
    for (const by of [1.78, 4.28]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.115, 8, 26), bandMat);
      band.position.y = by;
      band.rotation.x = Math.PI / 2;
      band.castShadow = true;
      ink(band, 1.055);
      p.add(band);
    }
    // Capital: flared necking, torus ring and a wide abacus slab.
    p.add(cylMesh(1.28, 0.94, 0.34, pillarLight, { pos: [0, 5.24, 0], segments: 18, castShadow: true, ink: 1.04 }));
    const capMould = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.1, 8, 24), bandMat);
    capMould.position.y = 5.06;
    capMould.rotation.x = Math.PI / 2;
    capMould.castShadow = true;
    ink(capMould, 1.055);
    p.add(capMould);
    p.add(cylMesh(1.58, 1.5, 0.4, pillarMat, { pos: [0, 5.6, 0], segments: 8, castShadow: true, ink: 1.035 }));
    // A broken crown stone sits on the abacus to catch the moonlight.
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 2), pillarLight);
    crown.position.set(0.16, 5.92, 0.08);
    crown.scale.set(0.98, 0.46, 0.9);
    crown.rotation.set(0.25, 0.4, 0.15);
    ink(crown, 1.045);
    p.add(crown);
    // Glowing rune plaques on four faces, wrapped at the shaft's mid radius.
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const rune = new THREE.Group();
      rune.position.set(Math.sin(a) * 0.975, 3.15, Math.cos(a) * 0.975);
      rune.rotation.y = a;
      rune.add(boxMesh(0.11, 1.28, 0.04, runeMat, { ink: false }));
      rune.add(boxMesh(0.46, 0.1, 0.04, runeMat, { pos: [0, 0.25, 0], ink: false }));
      rune.add(boxMesh(0.36, 0.1, 0.04, runeMat, { pos: [0.05, -0.27, 0], rot: [0, 0, -0.6], ink: false }));
      p.add(rune);
    }
    group.add(p);
    colliderGroups.push(p);
    registerHits(p);
  }

  // --- Theme decoration -----------------------------------------------------
  // Flat against the walls and around the pillars: nothing here blocks a step or a shot.
  if (theme.decor) {
    const rnd = makeRng((layout.seed ^ 0xdec0) >>> 0);
    for (const spot of wallSpots(layout, rnd)) {
      const g = new THREE.Group();
      g.position.set(spot.x, 0, spot.z);
      g.rotation.y = spot.ry; // local +Z points into the room
      if (theme.decor === 'forge') {
        // A furnace mouth behind iron bars, with two chains hanging beside it.
        g.add(boxMesh(1.5, 1.2, 0.12, darkStone, { pos: [0, 1.1, 0.06], ink: 1.05 }));
        g.add(boxMesh(1.1, 0.75, 0.06, runeMat, { pos: [0, 1.0, 0.13], ink: false }));
        for (const x of [-0.36, -0.12, 0.12, 0.36]) g.add(boxMesh(0.07, 0.85, 0.08, ironMat, { pos: [x, 1.02, 0.19], ink: 1.1 }));
        for (const x of [-1.05, 1.05]) {
          const length = 1.6 + rnd() * 0.9;
          g.add(boxMesh(0.06, length, 0.06, ironMat, { pos: [x, 4.0 - length / 2, 0.16], ink: 1.2 }));
          g.add(boxMesh(0.22, 0.22, 0.1, brassMat, { pos: [x, 3.95 - length, 0.16], rot: [0, 0, 0.8], ink: 1.1 }));
        }
      } else {
        // A niche of stacked skulls under a fan of ribs.
        g.add(boxMesh(1.6, 1.0, 0.1, darkStone, { pos: [0, 1.7, 0.05], ink: 1.05 }));
        for (const [x, y] of [[-0.45, 1.45], [0, 1.45], [0.45, 1.45], [-0.22, 1.85], [0.22, 1.85]]) {
          g.add(mesh(new THREE.SphereGeometry(0.19, 10, 8), boneLight, { pos: [x, y, 0.2], ink: 1.08 }));
          for (const ex of [-0.07, 0.07]) g.add(boxMesh(0.06, 0.07, 0.04, deadMat, { pos: [x + ex, y, 0.38], ink: false }));
        }
        for (const [x, turn] of [[-0.7, 0.55], [-0.25, 0.2], [0.25, -0.2], [0.7, -0.55]]) g.add(boxMesh(0.1, 1.1, 0.1, boneMat, { pos: [x, 2.7, 0.14], rot: [0, 0, turn], ink: 1.1 }));
      }
      group.add(g);
    }
    for (const pos of layout.pillars) {
      const g = new THREE.Group();
      g.position.set(pos.x, 0, pos.z);
      if (theme.decor === 'forge') {
        const hot = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 8, 26), runeMat);
        hot.position.y = 2.2;
        hot.rotation.x = Math.PI / 2;
        g.add(hot);
      } else {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.5;
          g.add(mesh(new THREE.SphereGeometry(0.17, 10, 8), boneLight, { pos: [Math.sin(a) * 1.05, 1.78, Math.cos(a) * 1.05], ink: 1.08 }));
        }
      }
      group.add(g);
    }
  }

  // --- Crate stacks ---------------------------------------------------------
  for (const c of layout.crates) {
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = c.rot;
    g.scale.setScalar(c.scale);
    const makeCrate = (w, h, d, ox, oy, oz, ry) => {
      const b = new THREE.Group();
      b.position.set(ox, oy, oz);
      b.rotation.y = ry;
      b.add(boxMesh(w, h, d, crateWood, { castShadow: true, receiveShadow: true, ink: 1.04 }));
      for (const sx of [-w * 0.34, w * 0.34]) b.add(boxMesh(w * 0.1, h + 0.04, d + 0.06, crateMetal, { pos: [sx, 0, 0], ink: 1.04 }));
      b.add(boxMesh(w + 0.06, h * 0.13, d + 0.06, crateMetal, { pos: [0, h * 0.28, 0], ink: 1.04 }));
      b.add(boxMesh(w + 0.06, h * 0.13, d + 0.06, crateMetal, { pos: [0, -h * 0.28, 0], ink: 1.04 }));
      b.add(boxMesh(w * 0.42, h * 0.2, 0.03, crateEdge, { pos: [0, 0, d / 2 + 0.02], rot: [0, 0, -0.5], ink: false }));
      b.add(boxMesh(w * 0.42, h * 0.2, 0.03, crateEdge, { pos: [0, 0, -d / 2 - 0.02], rot: [0, 0, -0.5], ink: false }));
      return b;
    };
    g.add(makeCrate(2.2, 1.35, 1.5, 0, 0.675, 0, 0));
    if (c.scale > 0.95) g.add(makeCrate(1.3, 0.8, 1.1, 0.35, 1.78, -0.05, 0.25));
    group.add(g);
    colliderGroups.push(g);
    registerHits(g);
  }

  // --- Barrels --------------------------------------------------------------
  const barrelMats = [toonMaterial(0x7a352c), toonMaterial(0x3f5c50, { flatShading: true }), toonMaterial(0x8a6c2f, { flatShading: true })];
  // Explosive ones wear yellow bands and a glowing cap, so they read at a glance.
  const explosives = [];
  const hotMat = toonMaterial(0xc4231c);
  const bandYellow = toonMaterial(0xf0b21e);
  const capMat = new THREE.MeshBasicMaterial({ color: 0xffd23a, fog: false });
  for (const b of layout.barrels) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    g.rotation.y = b.ry;
    const hot = isExplosiveBarrel(b);
    g.add(cylMesh(0.55, 0.6, 1.5, hot ? hotMat : barrelMats[b.kind % barrelMats.length], { pos: [0, 0.75, 0], segments: 8, castShadow: true, ink: 1.05 }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.07, 5, 10), crateMetal);
    rim.position.y = 1.15;
    rim.rotation.x = Math.PI / 2;
    ink(rim, 1.1);
    g.add(rim);
    if (hot) {
      for (const y of [0.4, 0.86]) g.add(cylMesh(0.6, 0.61, 0.16, bandYellow, { pos: [0, y, 0], segments: 18, ink: 1.03 }));
      g.add(cylMesh(0.2, 0.24, 0.14, capMat, { pos: [0, 1.56, 0], segments: 18, ink: 1.12 }));
    }
    group.add(g);
    registerHits(g);
    if (hot) {
      const barrel = { x: b.x, z: b.z, group: g, exploded: false };
      g.traverse((o) => { if (o.isMesh && !o.userData.outline) o.userData.barrel = barrel; });
      explosives.push(barrel);
    }
  }

  // --- Braziers -------------------------------------------------------------
  for (const b of layout.braziers) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const poleH = salt ? 1.15 : b.poleH, s = salt ? b.scale * 0.8 : b.scale;
    if (salt) {
      // A burning oil drum.
      g.add(cylMesh(0.5, 0.46, poleH, ironMat, { pos: [0, poleH / 2, 0], segments: 14, castShadow: true, ink: 1.05 }));
      for (const y of [0.2, 0.55, 0.92]) g.add(cylMesh(0.53, 0.53, 0.09, brassMat, { pos: [0, poleH * y, 0], segments: 14, ink: 1.05 }));
    } else {
      g.add(cylMesh(0.16, 0.28, poleH, ironMat, { pos: [0, poleH / 2, 0], segments: 10, castShadow: true, ink: 1.06 }));
      g.add(cylMesh(0.48, 0.56, 0.22, brassMat, { pos: [0, 0.11, 0], segments: 14, ink: 1.05 }));
      for (const y of [poleH * 0.3, poleH * 0.64]) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 14), brassMat);
        collar.position.y = y;
        collar.rotation.x = Math.PI / 2;
        ink(collar, 1.09);
        g.add(collar);
      }
      // Shallow hammered bowl with a rolled rim and a bed of glowing coals.
      g.add(latheMesh([[0.001, 0.0], [0.36, 0.02], [0.58, 0.16], [0.88, 0.48], [1.03, 0.62], [0.97, 0.68], [0.74, 0.46], [0.42, 0.2], [0.001, 0.12]], brassMat, {
        pos: [0, poleH - 0.14 * s, 0], scale: [s, s, s], segments: 20, castShadow: true, ink: 1.045,
      }));
      const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(1.0 * s, 0.065 * s, 8, 26), ironMat);
      bowlRim.position.y = poleH + 0.5 * s;
      bowlRim.rotation.x = Math.PI / 2;
      ink(bowlRim, 1.06);
      g.add(bowlRim);
    }
    const coalsMat = glowMaterial(0xffa23a);
    for (const [cx, cz, cr] of [[-0.3, 0.14, 0.11], [0.22, -0.16, 0.13], [0.36, 0.2, 0.09], [-0.12, -0.28, 0.1], [0.02, 0.3, 0.08]]) {
      g.add(mesh(new THREE.SphereGeometry(cr * s, 8, 6), coalsMat, { pos: [cx * s, poleH + 0.53 * s, cz * s], ink: false }));
    }
    // Painted flame sprites (dark outline + hot core) instead of plain cones.
    const outerMat = new THREE.SpriteMaterial({ map: flameTex, color: theme.flame, transparent: true, opacity: 0.96, depthWrite: false, fog: false });
    const flameOuter = new THREE.Sprite(outerMat);
    flameOuter.center.set(0.5, 0.08);
    flameOuter.position.set(0, poleH + 0.5 * s, 0);
    flameOuter.scale.set(1.75 * s, 2.75 * s, 1);
    g.add(flameOuter);
    const innerMat = new THREE.SpriteMaterial({ map: flameTex, color: 0xffe6b0, transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const flameInner = new THREE.Sprite(innerMat);
    flameInner.center.set(0.5, 0.08);
    flameInner.position.set(0, poleH + 0.52 * s, 0);
    flameInner.scale.set(1.0 * s, 1.65 * s, 1);
    g.add(flameInner);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: theme.glow, transparent: true, opacity: 0.55, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(0, poleH + 1.35 * s, 0);
    glow.scale.setScalar(5.8 * s);
    g.add(glow);
    let light = null;
    if (b.lit) {
      light = new THREE.PointLight(theme.lamp, 82, 25, 2);
      light.position.set(0, poleH + 1.5 * s, 0.2);
      g.add(light);
    }
    group.add(g);
    flames.push({
      outer: flameOuter, inner: flameInner, glow, light, base: 82, phase: Math.random() * 20, scale: s, height: poleH,
    });
  }

  // --- Bone piles -----------------------------------------------------------
  const pileGeo = new THREE.SphereGeometry(0.26, 10, 8);
  for (const b of layout.bones) {
    const pile = new THREE.Mesh(pileGeo, boneMat);
    pile.position.set(b.x, 0.13 * b.s, b.z);
    pile.scale.set(1.2 * b.s, 0.5 * b.s, 0.8 * b.s);
    pile.rotation.set(0.3 + (b.ry % 1) * 0.5, b.ry, (b.ry % 2) * 0.3);
    group.add(pile);
  }

  // --- Spawn pad (entry room) ------------------------------------------------
  const padRingMat = new THREE.MeshBasicMaterial({ color: 0xd89a3a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const padRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 28), padRingMat);
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(layout.entry.x, 0.06, layout.entry.z);
  group.add(padRing);
  const padRing2 = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.22, 28), padRingMat);
  padRing2.rotation.x = -Math.PI / 2;
  padRing2.position.set(layout.entry.x, 0.06, layout.entry.z);
  group.add(padRing2);

  // --- Arena rune rings: big painted circles mark open floors -----------------
  let arenaRings = null;
  if (layout.isArena && !salt) {
    const ringMat1 = new THREE.MeshBasicMaterial({ color: 0xe8843a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xb23c2c, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const r1 = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.55, 40), ringMat1);
    r1.rotation.x = -Math.PI / 2;
    r1.position.set(layout.exit.x, 0.055, layout.exit.z);
    const r2 = new THREE.Mesh(new THREE.RingGeometry(9.6, 9.8, 48), ringMat2);
    r2.rotation.x = -Math.PI / 2;
    r2.position.set(layout.exit.x, 0.055, layout.exit.z);
    const r3 = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.55, 32), ringMat2);
    r3.rotation.x = -Math.PI / 2;
    r3.position.set(layout.exit.x, 0.055, layout.exit.z);
    group.add(r1, r2, r3);
    arenaRings = { r1, r2, r3 };
  }

  // --- Rune gate (exit portal) ----------------------------------------------
  const portal = new THREE.Group();
  const P = layout.portal;
  const perpX = -P.dz, perpZ = P.dx;
  portal.position.set(P.x, 0, P.z);
  portal.rotation.y = Math.atan2(perpZ, perpX); // local X runs across the gate, local Z points along the room axis
  const gateBase = cylMesh(2.0, 2.15, 0.14, darkStone, { pos: [0, 0.07, 0], segments: 14, ink: 1.04 });
  gateBase.receiveShadow = true;
  portal.add(gateBase);
  // Twin carved gate posts with moulded bases and capitals.
  for (const s of [-1, 1]) {
    const post = latheMesh([[0.5, 0], [0.48, 0.16], [0.36, 0.28], [0.31, 0.5], [0.3, 2.7], [0.34, 3.05], [0.48, 3.25], [0.48, 3.4]], pillarMat, { pos: [s * 1.7, 0, 0], segments: 18, castShadow: true, ink: 1.045 });
    portal.add(post);
    for (const [y, r] of [[0.5, 0.32], [1.15, 0.315], [2.55, 0.32], [3.05, 0.36]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.065, 8, 20), y === 1.15 || y === 2.55 ? bandMat : pillarLight);
      ring.position.set(s * 1.7, y, 0);
      ring.rotation.x = Math.PI / 2;
      ink(ring, 1.065);
      portal.add(ring);
    }
  }
  // Rounded stone arch with a gold inner band and glowing keystone.
  const archStone = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.28, 10, 32, Math.PI), pillarMat);
  archStone.position.set(0, 3.3, 0);
  ink(archStone, 1.04);
  portal.add(archStone);
  const archGold = new THREE.Mesh(new THREE.TorusGeometry(1.43, 0.075, 8, 30, Math.PI), bandMat);
  archGold.position.set(0, 3.3, 0.2);
  ink(archGold, 1.07);
  portal.add(archGold);
  const keystone = mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: 0xffb24a, fog: false }), { pos: [0, 5.18, 0.16], scale: [0.9, 1.25, 0.55], ink: false });
  portal.add(keystone);
  // Spinning spiral face: dim when shut, blazing when the floor is clear.
  const portalMat = new THREE.MeshBasicMaterial({ map: portalTex, color: 0x4a262a, transparent: true, opacity: 0.95, side: THREE.DoubleSide, fog: false });
  const portalPlane = new THREE.Mesh(new THREE.CircleGeometry(1.42, 40), portalMat);
  portalPlane.position.set(0, 1.85, 0);
  portal.add(portalPlane);
  const portalInnerRimMat = new THREE.MeshBasicMaterial({ color: 0xffc36a, transparent: true, opacity: 0.2, fog: false });
  const portalInnerRim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.035, 6, 36), portalInnerRimMat);
  portalInnerRim.position.set(0, 1.85, 0.05);
  portal.add(portalInnerRim);
  const portalGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff8a3a, transparent: true, opacity: 0, fog: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const portalGlow = new THREE.Sprite(portalGlowMat);
  portalGlow.position.set(0, 1.8, 0);
  portalGlow.scale.setScalar(8);
  portal.add(portalGlow);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 10, 10, 1, true), beamMat);
  beam.position.set(0, 5.4, 0);
  beam.userData.noHit = true; // light, not stone: shots and sight pass through
  portal.add(beam);
  const portalRingMat = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const portalRing = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.9, 30), portalRingMat);
  portalRing.rotation.x = -Math.PI / 2;
  portalRing.position.y = 0.16;
  portal.add(portalRing);
  const portalLight = new THREE.PointLight(0xff7a30, 0, 24, 2);
  portalLight.position.set(0, 2.2, 0);
  portal.add(portalLight);
  group.add(portal);
  registerHits(portal);

  const portalColors = { closed: new THREE.Color(0x4a262a), open: new THREE.Color(0xffffff) };
  let portalOpen = false;
  let portalK = 0;

  function update(dt, time) {
    for (const f of flames) {
      const flick = 0.86 + 0.16 * Math.sin(time * 11 + f.phase) + 0.08 * Math.sin(time * 23 + f.phase * 2.1);
      const s = f.scale;
      f.outer.scale.set((1.75 + 0.12 * Math.sin(time * 8.5 + f.phase) + 0.06 * Math.cos(time * 13 + f.phase)) * s, (2.75 * flick) * s, 1);
      f.outer.position.y = f.height + 0.5 * s + 0.04 * Math.sin(time * 9 + f.phase) * s;
      f.outer.material.rotation = 0.07 * Math.sin(time * 6.4 + f.phase * 1.7);
      f.inner.scale.set((0.98 + 0.08 * Math.cos(time * 12 + f.phase)) * s, (1.65 * (0.9 + 0.18 * Math.sin(time * 15 + f.phase + 1.3))) * s, 1);
      f.inner.material.rotation = f.outer.material.rotation;
      f.inner.material.opacity = 0.42 + 0.16 * (flick - 0.86) / 0.24;
      f.glow.material.opacity = 0.44 + 0.14 * flick;
      if (f.light) f.light.intensity = f.base * (0.82 + 0.24 * flick);
    }
    padRing.rotation.z = time * 0.25;
    padRing2.rotation.z = -time * 0.18;
    if (arenaRings) {
      arenaRings.r1.rotation.z = time * 0.2;
      arenaRings.r2.rotation.z = -time * 0.12;
      arenaRings.r3.rotation.z = time * 0.35;
    }
    portalRing.rotation.z = time * (portalOpen ? 0.9 : 0.2);
    portalK = clamp(portalK + (portalOpen ? dt * 1.6 : -dt * 2.5), 0, 1);
    const ease = portalK * portalK * (3 - 2 * portalK);
    portalMat.color.copy(portalColors.closed).lerp(portalColors.open, ease);
    portalMat.opacity = 0.88 + 0.1 * ease;
    portalPlane.rotation.z -= dt * (0.22 + ease * 1.35);
    portalInnerRimMat.opacity = 0.16 + ease * 0.62 * (0.85 + 0.15 * Math.sin(time * 4.2));
    const pulse = 0.88 + 0.12 * Math.sin(time * 4.2);
    portalGlowMat.opacity = ease * 0.5 * pulse;
    portalGlow.scale.setScalar(6.6 + 0.6 * Math.sin(time * 3.1));
    beamMat.opacity = ease * 0.3 * pulse;
    beam.rotation.y += dt * 0.7;
    portalRingMat.opacity = 0.3 + ease * 0.55 * pulse;
    portalRingMat.color.copy(portalColors.closed).lerp(new THREE.Color(0xffa13a), ease);
    portalLight.intensity = ease * 78 * (0.86 + 0.14 * pulse);
  }

  // Draw calls: everything that never moves is merged, block by block, so what is
  // behind the player is still skipped. Shots go on testing the original shapes.
  batchStill(group, new Set([floorMesh, portal, padRing, padRing2, ...(arenaRings ? Object.values(arenaRings) : []), ...explosives.map((b) => b.group)]));

  return {
    group, hitMeshes, colliderGroups, flames, portalLight, explosives,
    portalPos: { x: P.x, z: P.z },
    setPortalOpen(open) { portalOpen = !!open; },
    isPortalOpen() { return portalOpen; },
    update,
  };
}
