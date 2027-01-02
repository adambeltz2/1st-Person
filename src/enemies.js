import * as THREE from 'three';
import {
  toonMaterial, mesh, clamp, damp, makeGlowTexture, outlineMaterial,
  roundedBoxMesh, capsuleMesh, sphereMesh, torusMesh, latheMesh, tubeMesh, bladeMesh,
} from './render.js';
import { mergeStatic } from './merge.js';
import { PHONE } from './quality.js';
import { buildTyrant, buildPulpit } from './bosses.js';
import { buildWarRig } from './warrig.js';
import { buildWyrm, animateWyrm } from './dragon.js';
import { buildRunner } from './runner.js';
import { buildDeacon } from './deacon.js';
import { buildReliquary } from './reliquary.js';
import { buildPilgrim } from './pilgrim.js';
import { buildStores } from './stores.js';

export const ENEMY_INFO = {
  stalker: {
    label: 'Flayed Runner', hp: 58, speed: 5.0, damage: 12, radius: 0.55, height: 2.1,
    xp: 15, credits: [7, 16], lootChance: 0.24, lootLuck: 0, scale: 1.0,
  },
  choirman: {
    label: 'Scrap Deacon', hp: 74, speed: 2.65, damage: 9, radius: 0.55, height: 2.15,
    xp: 19, credits: [11, 24], lootChance: 0.36, lootLuck: 0.5, scale: 1.0,
  },
  husk: {
    label: 'Reliquary', hp: 310, speed: 2.05, damage: 26, radius: 0.95, height: 2.85,
    xp: 52, credits: [30, 62], lootChance: 0.82, lootLuck: 2.2, scale: 1.0,
  },
  bomber: {
    label: 'Fuse Pilgrim', hp: 46, speed: 5.3, damage: 28, radius: 0.55, height: 2.2,
    xp: 22, credits: [12, 26], lootChance: 0.3, lootLuck: 0.5, scale: 1.0,
  },
  cantor: {
    label: 'Choir Cantor', hp: 68, speed: 2.35, damage: 0, radius: 0.55, height: 2.25,
    xp: 26, credits: [14, 30], lootChance: 0.5, lootLuck: 1.2, scale: 1.0,
  },
  shade: {
    label: 'Your Echo', hp: 180, speed: 3.6, damage: 6, radius: 0.55, height: 2.1,
    xp: 70, credits: [20, 40], lootChance: 0, lootLuck: 0, scale: 1.05,
  },
  tyrant: {
    label: 'Bell Tyrant', hp: 1350, speed: 2.45, damage: 14, radius: 1.45, height: 5.1,
    xp: 220, credits: [160, 260], lootChance: 1.0, lootLuck: 6, scale: 1.2, boss: true,
  },
  pulpit: {
    label: 'The Pulpit', hp: 1500, speed: 2.45, damage: 14, radius: 1.7, height: 5.4,
    xp: 220, credits: [160, 260], lootChance: 1.0, lootLuck: 6, scale: 1.2, boss: true,
  },
  // The first warlord. `rig` means it drives: it steers itself and has no walk cycle.
  ironmother: {
    label: 'The Iron Mother', hp: 1100, speed: 6.0, damage: 14, radius: 2.4, height: 6.4,
    xp: 320, credits: [240, 340], lootChance: 1.0, lootLuck: 8, scale: 1.0, boss: true, rig: true, adds: 'bomber',
  },
  // The dragon of the title screen's boss practice (src/dragon.js).
  wyrm: {
    label: 'The Ash Wyrm', hp: 1200, speed: 4.2, damage: 18, radius: 2.8, height: 5.8,
    xp: 360, credits: [260, 380], lootChance: 1.0, lootLuck: 8, scale: 1.3, boss: true, wyrm: true,
  },
  // A Raid's supply pile: a `prop` takes damage but never moves, fights or counts as a kill.
  stores: {
    label: 'Supply Pile', hp: 380, speed: 0, damage: 0, radius: 1.2, height: 2.3,
    xp: 0, credits: [0, 0], lootChance: 0, lootLuck: 0, scale: 1.0, prop: true,
  },
};

// Choir Cantor: while it is awake and alive inside its ring, the player moves slower.
export const CANTOR_SLOW_RADIUS = 7.5;
export const CANTOR_SLOW = 0.35;
export function cantorSlowFactor(list, x, z) {
  for (const e of list) {
    if (e.kind !== 'cantor' || e.dead || e.spawning) continue;
    if (Math.hypot(e.x - x, e.z - z) <= CANTOR_SLOW_RADIUS) return 1 - CANTOR_SLOW;
  }
  return 1;
}

let sharedGlowTex = null;
function glowTexture() {
  if (!sharedGlowTex) sharedGlowTex = makeGlowTexture();
  return sharedGlowTex;
}

// Creatures are sculpted from lathe profiles, rounded plates, torus trim and swept tubes.
// Limbs taper and bend like clothed bodies instead of reading as stacked blocks.
// All models face +Z. Limb pivots sit at the joint so the animation code can swing them.
function buildModel(kind) {
  const group = new THREE.Group();
  const parts = { kind, armBase: {}, armZ: {} };
  const flashMats = [];
  const toon = (color, opts = {}) => {
    // Enemy legs stay readable against the floor: ground soot is for level geometry only.
    const m = toonMaterial(color, { ...opts, soot: false });
    flashMats.push(m);
    return m;
  };
  const cloth = (color) => toon(color, { side: THREE.DoubleSide });
  const glow = (color) => new THREE.MeshBasicMaterial({ color, fog: false });
  const ember = (color) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false });

  // Soft-geometry helpers. Every helper forwards rot / scale / ink to the mesh kit.
  // On a phone, curves get fewer steps: the difference is too small to see there, and a
  // crowd costs about half as many triangles.
  const seg = (n, least) => (PHONE ? Math.max(least, Math.round(n * 0.65)) : n);
  const RB = (parent, w, h, d, r, mat, pos, opts = {}) => {
    const m = roundedBoxMesh(w, h, d, r, mat, { castShadow: true, ...opts, segments: seg(opts.segments || 3, 2), pos, ink: opts.ink ?? 1.05 });
    parent.add(m);
    return m;
  };
  const CAP = (parent, r, len, mat, pos, opts = {}) => {
    const m = capsuleMesh(r, len, mat, { castShadow: true, ...opts, radialSegments: seg(opts.radialSegments || 12, 8), capSegments: seg(opts.capSegments || 5, 3), pos, ink: opts.ink ?? 1.055 });
    parent.add(m);
    return m;
  };
  const SPH = (parent, r, mat, pos, opts = {}) => {
    const m = sphereMesh(r, mat, { castShadow: true, ...opts, widthSegments: seg(opts.widthSegments || 14, 9), heightSegments: seg(opts.heightSegments || 10, 7), pos, ink: opts.ink ?? 1.055 });
    parent.add(m);
    return m;
  };
  const TOR = (parent, r, tube, mat, pos, opts = {}) => {
    const m = torusMesh(r, tube, mat, { castShadow: true, ...opts, radialSegments: seg(opts.radialSegments || 8, 5), tubularSegments: seg(opts.tubularSegments || 18, 10), pos, ink: opts.ink ?? 1.06 });
    parent.add(m);
    return m;
  };
  const LATHE = (parent, pts, mat, pos, opts = {}) => {
    const m = latheMesh(pts, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.045, segments: seg(opts.segments || 16, 10) });
    parent.add(m);
    return m;
  };
  const TUBE = (parent, pts, rad, mat, pos = [0, 0, 0], opts = {}) => {
    const m = tubeMesh(pts, rad, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.09, segments: seg(opts.segments || 12, 7), radialSegments: seg(opts.radialSegments || 7, 5) });
    parent.add(m);
    return m;
  };
  const CONE = (parent, r, h, mat, pos, opts = {}) => {
    const m = mesh(new THREE.ConeGeometry(r, h, seg(opts.seg || 10, 6)), mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.065 });
    parent.add(m);
    return m;
  };
  const BLADE = (parent, len, wide, thick, mat, pos, opts = {}) => {
    const m = bladeMesh(len, wide, thick, opts.taper ?? 0.6, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.065 });
    parent.add(m);
    return m;
  };
  const GEM = (parent, r, mat, pos, opts = {}) => {
    const m = mesh(new THREE.OctahedronGeometry(r, 0), mat, { castShadow: opts.castShadow ?? false, ...opts, pos });
    parent.add(m);
    return m;
  };
  const RING = (parent, rTop, rBottom, h, mat, pos, opts = {}) => {
    const m = mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg(opts.seg || 18, 10), 1, opts.open ?? true, opts.thetaStart ?? 0, opts.thetaLength ?? Math.PI * 2), mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.05 });
    parent.add(m);
    return m;
  };
  const pivot = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  // Small metal studs laid out on an arc in the XY plane.
  const STUD_ARC = (parent, count, radius, mat, cy, cz, x0 = 0, opts = {}) => {
    for (let i = 0; i < count; i++) {
      const a = -0.85 + (i / Math.max(1, count - 1)) * 1.7;
      SPH(parent, opts.r || 0.026, mat, [x0 + Math.sin(a) * radius, cy + Math.cos(a) * radius * (opts.squashY ?? 0.9), cz], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    }
  };
  // Curved claw or spike built as a tapered tube with a sharp cone at the end.
  const CLAW = (parent, pts, rad, mat, opts = {}) => {
    TUBE(parent, pts, rad, mat, [0, 0, 0], { ink: opts.ink ?? 1.07, segments: opts.segments || 10, radialSegments: opts.radialSegments || 7 });
    const a = pts[pts.length - 2], b = pts[pts.length - 1];
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = opts.tip || 0.2;
    const tip = CONE(parent, rad * 0.98, len, mat, [b[0], b[1], b[2]], { seg: 8, ink: opts.ink ?? 1.07 });
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    tip.position.addScaledVector(d, len * 0.45);
  };

  // Cloth fold: a narrow raised strip down a skirt or coat panel.
  const FOLD = (parent, x, y, z, len, rad, mat, rot = [0.06, 0, 0]) => {
    RB(parent, rad * 2.2, len, rad * 1.6, rad, mat, [x, y, z], { rot, ink: 1.065 });
  };

  // The regular enemy models live in their own files; they share the shapes this file builds.
  const creatureKit = { toon, cloth, glow, ember, RB, CAP, SPH, TOR, LATHE, TUBE, CONE, BLADE, GEM, RING, STUD_ARC, CLAW, FOLD, pivot };
  if (kind === 'stalker') {
    buildRunner(creatureKit, group, parts);
  } else if (kind === 'choirman') {
    buildDeacon(creatureKit, group, parts);
  } else if (kind === 'husk') {
    buildReliquary(creatureKit, group, parts);
  } else if (kind === 'bomber') {
    buildPilgrim(creatureKit, group, parts);
  } else if (kind === 'ironmother') {
    buildWarRig(creatureKit, group, parts);
  } else if (kind === 'wyrm') {
    buildWyrm(creatureKit, group, parts);
  } else if (kind === 'stores') {
    buildStores(creatureKit, group);
  } else if (kind === 'shade') {
    // Your Echo: a pale, see-through copy of the player. The gun it holds is added
    // when it wakes, because it is whichever gun you fell with.
    const pale = (color, opacity) => toon(color, { transparent: true, opacity, side: THREE.DoubleSide });
    const cloak = pale(0x6fbfe0, 0.72), deep = pale(0x3d6f9c, 0.8), pallor = pale(0xd8f6ff, 0.9);
    const eyeMat = ember(0xffffff);
    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.16, 1.02, 0);
      LATHE(leg, [[0.07, -0.55], [0.11, -0.3], [0.11, -0.03]], deep, [0, 0, 0], { ink: false });
      LATHE(leg, [[0.04, -0.98], [0.08, -0.8], [0.075, -0.55]], cloak, [0, 0, 0], { ink: false });
      RB(leg, 0.16, 0.1, 0.3, 0.05, deep, [0, -0.97, 0.06], { ink: false });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 1.02, 0);
    parts.body = body;
    parts.bodyBaseY = 1.02;
    LATHE(body, [[0.19, 0], [0.17, 0.2], [0.27, 0.48], [0.22, 0.62], [0.08, 0.68]], cloak, [0, 0, 0], { scale: [1, 1, 0.72], ink: false });
    // A torn coat that trails behind, and a belt.
    LATHE(body, [[0.42, -0.72], [0.3, -0.35], [0.2, 0.05]], deep, [0, 0, -0.02], { thetaStart: Math.PI - 1.2, thetaLength: 2.4, ink: false });
    TOR(body, 0.19, 0.035, pallor, [0, 0.08, 0], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.75, 1], ink: false });
    const head = pivot(body, 0, 0.78, 0.03);
    parts.head = head;
    SPH(head, 0.16, pallor, [0, 0.05, 0], { ink: false });
    SPH(head, 0.21, deep, [0, 0.09, -0.05], { scale: [1, 1.05, 1.05], ink: false });
    for (const side of [-1, 1]) SPH(head, 0.032, eyeMat, [side * 0.062, 0.05, 0.155], { ink: false });
    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.29, 0.56, 0.02);
      LATHE(arm, [[0.05, -0.3], [0.08, -0.16], [0.085, -0.02]], cloak, [0, 0, 0], { ink: false });
      LATHE(arm, [[0.045, -0.6], [0.065, -0.45], [0.055, -0.3]], deep, [0, 0, 0], { ink: false });
      SPH(arm, 0.065, pallor, [0, -0.62, 0], { ink: false });
      arm.rotation.x = -0.95;
      arm.rotation.z = -side * 0.28;
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.95;
      parts.armZ[side < 0 ? 'L' : 'R'] = -side * 0.28;
    }
    const gun = pivot(body, 0.06, 0.24, 0.42);
    parts.gun = gun;
    parts.gunBaseZ = 0.42;
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.05, 0.75);
    gun.add(muzzle);
    parts.muzzle = muzzle;
  } else if (ENEMY_INFO[kind].boss) {
    const kit = { toon, cloth, ember, RB, CAP, SPH, TOR, LATHE, TUBE, CONE, pivot };
    (kind === 'tyrant' ? buildTyrant : buildPulpit)(kit, group, parts);
  }

  if (kind === 'cantor') {
    // ------------------------------------------------------------------
    // Choir Cantor: a tall, thin singer in a violet cope with a gold hem,
    // a tall mitre and a glowing cyan halo. It holds a long staff with a
    // bright orb and keeps back to sing; its song slows you down.
    // ------------------------------------------------------------------
    const robe = toon(0x5b567e);
    const robeLight = toon(0x8078a8);
    const robeUp = cloth(0x4c476c);
    const trim = toon(0xd6b25e);
    const dark = toon(0x221c29);
    const bone = toon(0xe0d0b3);
    const skin = toon(0x6d5a66);
    const gold = toon(0xc19044);
    const cyan = ember(0x6ce8ff);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.14, 1.0, 0);
      LATHE(leg, [[0.06, -0.48], [0.085, -0.24], [0.095, -0.03]], robe, [0, 0, 0], { scale: [1, 1, 0.96] });
      LATHE(leg, [[0.05, -0.97], [0.065, -0.8], [0.085, -0.55]], dark, [0, 0, 0], { scale: [1, 1, 0.96] });
      RB(leg, 0.15, 0.09, 0.27, 0.045, dark, [0, -0.96, 0.05]);
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }

    const body = pivot(group, 0, 1.0, 0);
    parts.body = body;
    parts.bodyBaseY = 1.0;
    // Long cope down to the knees with a gold hem.
    LATHE(body, [[0.35, -0.72], [0.31, -0.5], [0.26, -0.2], [0.22, 0.06], [0.21, 0.3], [0.19, 0.56], [0.13, 0.68]], robeUp, [0, 0, 0], { scale: [1, 1, 0.82], segments: 20, ink: 1.04 });
    RING(body, 0.354, 0.346, 0.05, trim, [0, -0.71, 0], { seg: 20, scale: [1, 1, 0.82], ink: 1.06 });
    // White stole down the front with glowing cyan runes.
    RB(body, 0.13, 0.95, 0.035, 0.02, robeLight, [0, -0.18, 0.265], { rot: [0.08, 0, 0], ink: 1.06 });
    for (const y of [-0.5, -0.25, 0, 0.25]) SPH(body, 0.03, cyan, [0, y, 0.288 + y * 0.02], { scale: [1, 1, 0.5], castShadow: false });
    // Waist rope and tassels.
    TOR(body, 0.225, 0.03, gold, [0, 0.05, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.04, 0.84, 1], ink: 1.065 });
    for (const side of [-1, 1]) CAP(body, 0.022, 0.22, gold, [side * 0.07, -0.05, 0.24], { rot: [0.1, 0, side * 0.12], ink: 1.09 });
    // Rounded shoulders with gold trim.
    for (const side of [-1, 1]) {
      SPH(body, 0.14, robeLight, [side * 0.3, 0.62, 0], { scale: [1.1, 0.84, 1.0], ink: 1.05 });
      RB(body, 0.2, 0.045, 0.17, 0.02, trim, [side * 0.32, 0.7, 0], { rot: [0, 0, -side * 0.16], ink: 1.065 });
    }
    // High collar around a narrow head.
    RING(body, 0.2, 0.16, 0.2, robeUp, [0, 0.75, -0.01], { thetaStart: 0.9, thetaLength: Math.PI * 2 - 1.8, scale: [1, 1, 0.92], ink: 1.05 });
    const head = pivot(body, 0, 0.84, 0.02);
    parts.head = head;
    SPH(head, 0.15, skin, [0, 0.04, 0], { scale: [0.9, 1.05, 0.92], ink: 1.05 });
    // Tall mitre with a gold band, cyan gem and a small gold finial.
    LATHE(head, [[0.15, 0.1], [0.17, 0.18], [0.14, 0.3], [0.09, 0.46], [0.03, 0.56], [0.001, 0.58]], robeLight, [0, 0.02, -0.01], { scale: [1, 1, 0.88], segments: 18, ink: 1.045 });
    TOR(head, 0.165, 0.026, gold, [0, 0.2, -0.01], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.88, 1], ink: 1.07 });
    GEM(head, 0.055, cyan, [0, 0.34, 0.13]);
    TUBE(head, [[0, 0.56, -0.01], [0.02, 0.7, -0.03], [0.07, 0.78, -0.06]], 0.018, gold);
    // Bright cyan eyes and a dark open mouth.
    for (const side of [-1, 1]) GEM(head, 0.032, cyan, [side * 0.055, 0.08, 0.135], { scale: [1.2, 0.8, 0.5] });
    RB(head, 0.045, 0.09, 0.03, 0.01, dark, [0, -0.025, 0.13]);
    // Halo: a bright cyan ring floating above the mitre.
    TOR(head, 0.3, 0.035, cyan, [0, 0.82, -0.02], { rot: [Math.PI / 2 - 0.25, 0, 0], ink: false, castShadow: false });

    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.31, 0.58, 0.02);
      arm.rotation.x = -0.25;
      arm.rotation.z = side * 0.16;
      LATHE(arm, [[0.075, -0.5], [0.095, -0.3], [0.12, -0.08], [0.09, 0.02]], robeUp, [0, 0, 0], { ink: 1.05 });
      if (side > 0) RING(arm, 0.105, 0.125, 0.09, trim, [0, -0.36, 0], { open: true, ink: 1.075 });
      SPH(arm, 0.075, bone, [0, -0.53, 0.01]);
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.25;
      parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.16;
    }
    // Tall staff in the right hand, topped with a glowing orb.
    const staff = pivot(parts.armR, 0, -0.53, 0.02);
    CAP(staff, 0.035, 1.75, dark, [0, -0.35, 0], { ink: 1.07 });
    TOR(staff, 0.1, 0.025, gold, [0, 0.48, 0], { ink: 1.08 });
    SPH(staff, 0.1, cyan, [0, 0.52, 0], { ink: false, castShadow: false });
  }

  const model = { group, parts, flashMats, kind, height: ENEMY_INFO[kind].height };
  // Mark the head subtree so hitscan can detect headshots.
  const headMeshes = new Set();
  if (parts.head) parts.head.traverse((o) => { if (o.isMesh && !o.userData.outline) headMeshes.add(o); });
  model.headMeshes = headMeshes;
  return model;
}

// Parts that animateEnemy moves. Everything else is merged into its nearest one of these.
const JOINTS = ['body', 'head', 'legL', 'legR', 'armL', 'armR', 'gun', 'core', 'preacher', 'drum', 'neck', 'jaw', 'tail', 'wingL', 'wingR', 'wheel0', 'wheel1', 'wheel2', 'wheel3'];
const templates = new Map();

// Sculpting and merging is slow, so each kind is built once and then cloned.
function buildTemplate(kind) {
  const model = buildModel(kind);
  const anchors = new Set([model.group]);
  for (const name of JOINTS) {
    if (!model.parts[name]) continue;
    model.parts[name].userData.joint = name;
    anchors.add(model.parts[name]);
  }
  if (model.parts.muzzle) model.parts.muzzle.userData.joint = 'muzzle';
  const merged = mergeStatic(model.group, anchors, { tint: true, flash: model.flashMats, inkShadows: true });
  model.group.traverse((o) => { if (o.isMesh) o.geometry.userData.shared = true; });

  const nodes = [];
  model.group.traverse((o) => nodes.push(o));
  const volumes = merged.map(({ anchor, parts }) => {
    const sphere = new THREE.Sphere().makeEmpty();
    for (const p of parts) {
      p.mesh.geometry.computeBoundingSphere();
      sphere.union(p.mesh.geometry.boundingSphere.clone().applyMatrix4(p.matrix));
    }
    return {
      index: nodes.indexOf(anchor),
      sphere,
      parts: parts.map((p) => ({ ...p, head: model.headMeshes.has(p.mesh), preacher: !!p.mesh.userData.preacher, weak: !!p.mesh.userData.weak })),
    };
  });
  return { model, volumes };
}

const worldSphere = new THREE.Sphere();

// Invisible hit-test stand-in for one joint. It tests the original part shapes, and only
// when the ray passes near the joint, so merging does not change what a shot can hit.
class HitVolume extends THREE.Object3D {
  constructor(anchor, sphere, proxies) {
    super();
    this.anchor = anchor;
    this.sphere = sphere;
    this.proxies = proxies;
  }

  raycast(raycaster, intersects) {
    worldSphere.copy(this.sphere).applyMatrix4(this.anchor.matrixWorld);
    if (!raycaster.ray.intersectsSphere(worldSphere)) return;
    for (const proxy of this.proxies) {
      proxy.matrixWorld.multiplyMatrices(this.anchor.matrixWorld, proxy.matrix);
      proxy.raycast(raycaster, intersects);
    }
  }
}

function template(kind) {
  if (!templates.has(kind)) templates.set(kind, buildTemplate(kind));
  return templates.get(kind);
}

// Build the given kinds (default: every kind), so the first spawn of each does not stall a frame.
export function preloadEnemyModels(kinds = Object.keys(ENEMY_INFO)) {
  kinds.forEach(template);
}

export function createEnemyModel(kind) {
  const { model, volumes } = template(kind);
  const group = model.group.clone(true);
  const parts = { ...model.parts };
  const copies = new Map();
  const flashMats = [];
  const nodes = [];
  group.traverse((o) => {
    nodes.push(o);
    if (o.userData.joint) parts[o.userData.joint] = o;
    if (!o.material || o.material === outlineMaterial) return;
    // Each enemy flashes and is disposed on its own, so it gets its own materials.
    if (!copies.has(o.material)) {
      const copy = o.material.clone();
      copies.set(o.material, copy);
      if (model.flashMats.includes(o.material)) flashMats.push(copy);
    }
    o.material = copies.get(o.material);
  });

  const hitProxies = [];
  const hitVolumes = volumes.map(({ index, sphere, parts: sources }) => {
    const proxies = sources.map(({ mesh: source, matrix, head, preacher, weak }) => {
      const proxy = new THREE.Mesh(source.geometry, source.material);
      proxy.matrix.copy(matrix);
      proxy.userData.head = head;
      proxy.userData.preacher = preacher;
      proxy.userData.weak = weak;
      hitProxies.push(proxy);
      return proxy;
    });
    return new HitVolume(nodes[index], sphere, proxies);
  });
  return { group, parts, flashMats, kind, height: model.height, hitVolumes, hitProxies };
}

export function setEnemyFlash(model, amount) {
  const m = clamp(amount, 0, 1);
  for (const mat of model.flashMats) {
    mat.emissive.setRGB(m * 0.95, m * 0.72, m * 0.6);
  }
}

function attackCurve(t, windup, strike, back) {
  if (t < windup) {
    const k = t / windup;
    return -(k * k * (3 - 2 * k));
  }
  if (t < windup + strike) {
    const k = (t - windup) / strike;
    return -1 + 2.0 * (k * k * (3 - 2 * k));
  }
  const k = clamp((t - windup - strike) / Math.max(0.001, back), 0, 1);
  return 1 - (k * k * (3 - 2 * k));
}

// Procedural walk cycle, windup/strike attack pose, stagger and recoil.
export function animateEnemy(model, dt, time, opts = {}) {
  const p = model.parts;
  const kind = model.kind;
  const move = clamp(opts.move || 0, 0, 1.4);
  const phase = opts.phase || 0;
  if (ENEMY_INFO[kind].wyrm) { animateWyrm(model, dt, time, opts); return; }
  if (ENEMY_INFO[kind].rig) {
    // Wheels and roller turn with the ground; the engine shudders and she sways.
    const roll = (opts.speed || 0) * dt;
    for (let i = 0; i < 4; i++) if (p[`wheel${i}`]) p[`wheel${i}`].rotation.x += roll;
    p.drum.rotation.x += roll * 1.15;
    const shake = opts.attackType === 'rev' ? 0.05 : 0.012;
    p.body.position.y = p.bodyBaseY + Math.sin(time * 31) * shake;
    p.body.rotation.z = Math.sin(time * 1.7 + phase) * 0.04 + Math.sin(time * 48) * 0.05 * (opts.stagger || 0);
    return;
  }
  const boss = !!ENEMY_INFO[kind].boss;
  const strideFreq = kind === 'husk' ? 6.5 : boss ? 5.2 : 9.5;
  const swingAmt = boss ? 0.34 : kind === 'husk' ? 0.5 : 0.72;
  // Legs follow the ground covered, so a slowed enemy steps slower instead of sliding.
  const gait = opts.stride === undefined ? time * strideFreq : (opts.stride * strideFreq) / (ENEMY_INFO[kind].speed || 1);
  const sw = Math.sin(gait + phase) * swingAmt * move;
  if (p.legL) p.legL.rotation.x = sw;
  if (p.legR) p.legR.rotation.x = -sw;

  const bob = Math.abs(Math.sin(gait + phase)) * (kind === 'husk' ? 0.06 : 0.04) * move;
  const float = boss ? Math.sin(time * 1.6 + phase) * 0.025 : 0; // heavy breathing
  p.body.position.y = p.bodyBaseY + bob + float;

  let lean = kind === 'bomber' ? 0.14 + move * 0.16 : kind === 'stalker' ? 0.2 + move * 0.2 : kind === 'choirman' ? 0.04 + move * 0.06 : boss ? 0.04 + move * 0.05 : 0.06 + move * 0.08;
  const t = opts.attackT;
  let armLTarget = p.armBase.L ?? 0;
  let armRTarget = p.armBase.R ?? 0;

  if (kind === 'bomber') {
    armLTarget += Math.sin(gait + phase) * 0.4 * move;
    armRTarget -= Math.sin(gait + phase) * 0.4 * move;
    // The fuse spark flickers, and swells once it is lit.
    if (p.core) p.core.scale.setScalar(1 + Math.sin(time * (opts.lit ? 46 : 14) + phase) * 0.3 + (opts.lit ? 1.1 : 0));
  } else if (kind === 'stalker' || kind === 'husk') {
    armLTarget += Math.sin(gait + phase) * 0.26 * move;
    armRTarget -= Math.sin(gait + phase) * 0.26 * move;
    if (t !== undefined && t !== null) {
      const raiseAmt = kind === 'husk' ? 2.0 : 1.75;
      const c = attackCurve(t, 0.46, 0.2, 0.34);
      let offset;
      if (c < 0) {
        offset = c * raiseAmt;
        lean += c * 0.14;
      } else {
        offset = -raiseAmt + c * (raiseAmt + 0.32);
        lean += c * 0.3;
      }
      armLTarget = p.armBase.L + offset;
      armRTarget = p.armBase.R + offset;
    }
  } else if (kind === 'choirman' || kind === 'shade') {
    armLTarget += Math.sin(gait + phase) * 0.25 * move;
    armRTarget += Math.sin(gait + phase) * 0.07 * move;
    if (p.gun) p.gun.position.z = p.gunBaseZ - (opts.recoil || 0) * 0.1;
    lean -= (opts.recoil || 0) * 0.025;
  } else if (kind === 'cantor') {
    // Arms raised in song, swaying with the chant.
    armLTarget = (p.armBase.L ?? 0) - 0.85 + Math.sin(time * 2.1 + phase) * 0.22;
    armRTarget = (p.armBase.R ?? 0) - 0.85 + Math.sin(time * 2.1 + phase + 1.4) * 0.22;
  } else if (boss) {
    // The Pulpit walks on its knuckles, so its arms stride; the Tyrant's only sway.
    const type = opts.attackType;
    const running = type === 'charge';
    const step = running ? Math.sin(time * 15 + phase) * 0.55 : Math.sin(gait + phase) * move * (kind === 'pulpit' ? 0.3 : 0.1);
    armLTarget -= step;
    armRTarget += step;
    if (running) {
      lean = 0.34;
      if (p.legL) p.legL.rotation.x = step;
      if (p.legR) p.legR.rotation.x = -step;
    } else if (type === 'windup') {
      lean = -0.16;
    } else if (type === 'stall') {
      lean = 0.22;
      armLTarget += 0.35;
      armRTarget += 0.35;
    }
    let swing = 0;
    if (t !== undefined && t !== null) {
      if (type === 'sweep') {
        // The bell goes back, then flat across everything in front.
        const c = attackCurve(t, 0.62, 0.16, 0.22);
        swing = c < 0 ? -c : -c * 1.9;
        armRTarget -= Math.abs(c) * 0.85;
        lean += c < 0 ? -c * 0.1 : c * 0.22;
      } else {
        const c = attackCurve(t, 0.5, 0.18, 0.32);
        // Both wind up and come down: the Pulpit with both fists, the Tyrant with the bell leading.
        const lift = c < 0 ? c * 1.5 : -1.5 + c * 1.75;
        armRTarget += lift;
        armLTarget += lift * (kind === 'pulpit' || type === 'toll' ? 1 : 0.45);
        lean += c * (c < 0 ? 0.16 : 0.26);
      }
    }
    if (p.armR) p.armR.rotation.y = damp(p.armR.rotation.y, swing, 22, dt);
    if (p.preacher) p.preacher.rotation.x = damp(p.preacher.rotation.x, opts.preacherDead ? 1.35 : 0, 6, dt);
    if (p.core) p.core.scale.setScalar(opts.preacherDead ? 0.01 : 1 + Math.sin(time * 6 + phase) * 0.14);
  }

  if (p.armL) p.armL.rotation.x = damp(p.armL.rotation.x, armLTarget, 15, dt);
  if (p.armR) p.armR.rotation.x = damp(p.armR.rotation.x, armRTarget, 15, dt);
  // The flinch sits on top of the eased pose, so it never builds up.
  const kick = opts.kick || 0;
  const back = kick * (opts.kickFront ?? 1);
  p.leanNow = damp(p.leanNow ?? p.body.rotation.x, lean, 10, dt);
  p.body.rotation.x = p.leanNow - back * 0.34;
  p.body.rotation.y = -(opts.kickSide || 0) * kick * 0.4;
  const stagger = opts.stagger || 0;
  // Standing still, it shifts its weight from foot to foot.
  const idle = boss ? 0 : Math.sin(time * 1.3 + phase) * 0.028 * Math.max(0, 1 - move);
  p.body.rotation.z = Math.sin(time * 48 + phase) * 0.13 * stagger + idle;
  if (p.head) {
    p.headNow = damp(p.headNow ?? p.head.rotation.x, boss ? -0.05 : 0.02, 5, dt);
    p.head.rotation.x = p.headNow - back * (opts.kickHead ? 0.8 : 0.18);
  }
}
