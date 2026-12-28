import * as THREE from 'three';
import {
  toonMaterial, mesh, clamp, damp, makeGlowTexture, outlineMaterial,
  roundedBoxMesh, capsuleMesh, sphereMesh, torusMesh, latheMesh, tubeMesh, bladeMesh,
} from './render.js';
import { mergeStatic } from './merge.js';

export const ENEMY_INFO = {
  stalker: {
    label: 'Ash Stalker', hp: 58, speed: 5.0, damage: 12, radius: 0.55, height: 2.1,
    xp: 15, credits: [7, 16], lootChance: 0.24, lootLuck: 0, scale: 1.0,
  },
  choirman: {
    label: 'Choir Gunner', hp: 74, speed: 2.65, damage: 9, radius: 0.55, height: 2.15,
    xp: 19, credits: [11, 24], lootChance: 0.36, lootLuck: 0.5, scale: 1.0,
  },
  husk: {
    label: 'Bone Husk', hp: 310, speed: 2.05, damage: 26, radius: 0.95, height: 2.85,
    xp: 52, credits: [30, 62], lootChance: 0.82, lootLuck: 2.2, scale: 1.0,
  },
  bomber: {
    label: 'Powder Penitent', hp: 46, speed: 5.3, damage: 28, radius: 0.55, height: 2.2,
    xp: 22, credits: [12, 26], lootChance: 0.3, lootLuck: 0.5, scale: 1.0,
  },
  herald: {
    label: 'Herald of Ash', hp: 1350, speed: 2.45, damage: 14, radius: 1.25, height: 3.95,
    xp: 220, credits: [160, 260], lootChance: 1.0, lootLuck: 6, scale: 1.0, boss: true,
  },
};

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
  const RB = (parent, w, h, d, r, mat, pos, opts = {}) => {
    const m = roundedBoxMesh(w, h, d, r, mat, { castShadow: true, segments: 3, ...opts, pos, ink: opts.ink ?? 1.05 });
    parent.add(m);
    return m;
  };
  const CAP = (parent, r, len, mat, pos, opts = {}) => {
    const m = capsuleMesh(r, len, mat, { castShadow: true, radialSegments: 12, capSegments: 5, ...opts, pos, ink: opts.ink ?? 1.055 });
    parent.add(m);
    return m;
  };
  const SPH = (parent, r, mat, pos, opts = {}) => {
    const m = sphereMesh(r, mat, { castShadow: true, widthSegments: 14, heightSegments: 10, ...opts, pos, ink: opts.ink ?? 1.055 });
    parent.add(m);
    return m;
  };
  const TOR = (parent, r, tube, mat, pos, opts = {}) => {
    const m = torusMesh(r, tube, mat, { castShadow: true, radialSegments: 8, tubularSegments: 18, ...opts, pos, ink: opts.ink ?? 1.06 });
    parent.add(m);
    return m;
  };
  const LATHE = (parent, pts, mat, pos, opts = {}) => {
    const m = latheMesh(pts, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.045, segments: opts.segments || 16 });
    parent.add(m);
    return m;
  };
  const TUBE = (parent, pts, rad, mat, pos = [0, 0, 0], opts = {}) => {
    const m = tubeMesh(pts, rad, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.09, segments: opts.segments || 12, radialSegments: opts.radialSegments || 7 });
    parent.add(m);
    return m;
  };
  const CONE = (parent, r, h, mat, pos, opts = {}) => {
    const m = mesh(new THREE.ConeGeometry(r, h, opts.seg || 10), mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.065 });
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
    const m = mesh(new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg || 18, 1, opts.open ?? true, opts.thetaStart ?? 0, opts.thetaLength ?? Math.PI * 2), mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.05 });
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

  if (kind === 'stalker') {
    // ------------------------------------------------------------------
    // Ash Stalker: lean hooded duelist. Tapered limbs, wrapped leather,
    // split crimson coat tails, bone mask and paired curved sabres.
    // ------------------------------------------------------------------
    const pants = toon(0x312a3c);
    const wrap = toon(0x7c4038);
    const wrapLight = toon(0x9c584a);
    const clothMain = toon(0x8c222d);
    const clothDark = toon(0x5b161f);
    const armor = toon(0x573a31);
    const armorLight = toon(0x765044);
    const bone = toon(0xdccaa9);
    const bladeMat = toon(0xd8d0c2);
    const dark = toon(0x1d1922);
    const brass = toon(0xb17b39);
    const hoodUp = cloth(0x8c222d);
    const capeUp = cloth(0x5b161f);
    const eyeMat = ember(0xff9a3d);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.16, 1.08, 0);
      LATHE(leg, [[0.072, -0.5], [0.1, -0.43], [0.113, -0.28], [0.118, -0.1], [0.094, -0.035]], pants, [0, 0, 0], { scale: [1, 1, 0.95], ink: 1.065 });
      TOR(leg, 0.108, 0.024, armor, [0, -0.33, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.08 });
      SPH(leg, 0.093, armorLight, [0, -0.52, 0.04], { scale: [0.95, 0.98, 1.02] });
      CONE(leg, 0.06, 0.14, bone, [0, -0.52, 0.11], { rot: [1.15, 0, 0], seg: 8, ink: 1.09 });
      LATHE(leg, [[0.06, -0.92], [0.082, -0.87], [0.101, -0.72], [0.092, -0.58], [0.08, -0.52]], wrap, [0, 0, 0], { scale: [1, 1, 0.94], ink: 1.06 });
      for (const [y, r] of [[-0.62, 0.091], [-0.7, 0.094], [-0.79, 0.096], [-0.87, 0.086]]) {
        TOR(leg, r, 0.017, wrapLight, [0, y, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.1 });
      }
      RB(leg, 0.175, 0.12, 0.31, 0.055, dark, [0, -0.97, 0.07], { ink: 1.06 });
      SPH(leg, 0.085, dark, [0, -0.975, 0.225], { scale: [1.0, 0.78, 1.15], ink: 1.06 });
      RB(leg, 0.19, 0.045, 0.35, 0.02, toon(0x141118), [0, -1.045, 0.075], { ink: 1.055, castShadow: false });
      RB(leg, 0.13, 0.045, 0.08, 0.02, wrapLight, [0, -0.93, 0.14], { ink: 1.09 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }

    const body = pivot(group, 0, 1.08, 0);
    parts.body = body;
    parts.bodyBaseY = 1.08;

    // Hips, belt and split coat tails.
    SPH(body, 0.2, pants, [0, 0.02, 0], { scale: [1.12, 0.7, 0.82] });
    TOR(body, 0.19, 0.042, armor, [0, 0.085, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.05, 0.86, 1], ink: 1.07 });
    RB(body, 0.085, 0.075, 0.045, 0.02, brass, [0, 0.085, 0.158], { rot: [0, 0, Math.PI / 4], ink: 1.08 });
    RB(body, 0.115, 0.13, 0.08, 0.035, wrap, [-0.205, -0.005, 0.07], { rot: [0, 0.25, 0.08], ink: 1.06 });
    RB(body, 0.07, 0.07, 0.025, 0.014, brass, [-0.21, 0.02, 0.114], { rot: [0, 0.25, 0], ink: 1.09 });
    LATHE(body, [[0.3, -0.62], [0.275, -0.4], [0.235, -0.16], [0.205, 0.06]], capeUp, [0, 0, 0], { thetaStart: Math.PI - 0.9, thetaLength: 1.8, scale: [1, 1, 0.72], segments: 18, ink: 1.04 });
    for (const [x, y, ry, len] of [[-0.14, -0.4, 0.1, 0.42], [0.02, -0.48, -0.05, 0.5], [0.17, -0.37, -0.12, 0.38]]) {
      RB(body, 0.13, len, 0.04, 0.025, clothDark, [x, y, -0.205], { rot: [0.13, ry, 0], ink: 1.055 });
    }
    // Split front coat tails, open at the centre so the legs stay readable.
    for (const side of [-1, 1]) {
      const start = side > 0 ? 0.24 : -1.02;
      LATHE(body, [[0.268, -0.42], [0.245, -0.24], [0.215, -0.06], [0.195, 0.04]], clothMain, [0, 0, 0], { thetaStart: start, thetaLength: 0.78, scale: [1, 1, 0.78], segments: 12, ink: 1.05 });
      RING(body, 0.272, 0.262, 0.032, clothDark, [0, -0.41, 0], { thetaStart: start, thetaLength: 0.78, seg: 12, scale: [1, 1, 0.78], ink: 1.065 });
    }

    // Tapered torso, layered cuirass and sash.
    LATHE(body, [[0.165, 0.09], [0.16, 0.17], [0.185, 0.3], [0.232, 0.44], [0.252, 0.54], [0.2, 0.62], [0.115, 0.67]], clothDark, [0, 0, 0], { scale: [1, 1, 0.74], ink: false });
    LATHE(body, [[0.188, 0.27], [0.228, 0.35], [0.265, 0.47], [0.268, 0.56], [0.225, 0.61]], armor, [0, 0, 0], { scale: [1, 1, 0.79], ink: 1.04 });
    SPH(body, 0.245, armorLight, [0, 0.55, 0.075], { scale: [0.95, 0.46, 0.55], ink: 1.06 });
    TOR(body, 0.255, 0.034, clothMain, [0, 0.36, 0], { rot: [0.15, 0, 0.62], scale: [1.0, 1.1, 0.8], ink: 1.075, tubularSegments: 22 });
    TOR(body, 0.225, 0.025, wrap, [0, 0.42, 0], { rot: [0.12, 0, -0.58], scale: [1.0, 1.1, 0.82], ink: 1.08, tubularSegments: 22 });
    for (const y of [0.34, 0.44, 0.52]) {
      SPH(body, 0.02, brass, [0.135 - (y - 0.34) * 0.25, y, 0.158 - (y - 0.34) * 0.04], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    }
    // Belt chain.
    for (let i = 0; i < 4; i++) TOR(body, 0.036, 0.011, brass, [0.205, -0.045 - i * 0.055, 0.045], { rot: [0.15 + i * 0.2, 0.9, 0], scale: [1, 1.25, 1], ink: 1.1, radialSegments: 6, tubularSegments: 10 });

    // Asymmetric pauldrons: heavier on the sword arm.
    for (const side of [-1, 1]) {
      const big = side > 0;
      SPH(body, 0.152, armor, [side * 0.315, 0.615, 0], { scale: [1.1, 0.86, 1.0], ink: 1.05 });
      SPH(body, big ? 0.128 : 0.11, armorLight, [side * (big ? 0.36 : 0.35), 0.67, 0], { scale: [1.12, 0.62, 1.02], ink: 1.06 });
      TOR(body, big ? 0.135 : 0.12, 0.028, wrap, [side * (big ? 0.365 : 0.35), 0.6, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.06, 0.96, 1], ink: 1.075 });
      STUD_ARC(body, big ? 4 : 3, big ? 0.143 : 0.127, brass, 0.665, 0.025, side * (big ? 0.365 : 0.35), { r: 0.02, squashY: 0.5 });
      CLAW(body, [[side * 0.37, 0.72, 0], [side * 0.46, 0.86, -0.02], [side * 0.52, 0.99, -0.06]], 0.052, bone, { tip: 0.2 });
      CLAW(body, [[side * 0.32, 0.74, -0.08], [side * 0.34, 0.88, -0.14], [side * 0.32, 1.0, -0.2]], 0.042, bone, { tip: 0.16 });
      if (big) CLAW(body, [[side * 0.4, 0.69, 0.07], [side * 0.48, 0.8, 0.11], [side * 0.53, 0.9, 0.12]], 0.038, bone, { tip: 0.14 });
    }

    // Hooded head with a carved bone mask and breather tubes.
    const head = pivot(body, 0, 0.735, 0.035);
    parts.head = head;
    SPH(head, 0.24, hoodUp, [0, 0.06, -0.015], { scale: [1.0, 1.06, 1.03], ink: 1.045 });
    TOR(head, 0.208, 0.05, clothDark, [0, 0.012, 0.06], { rot: [0.16, 0, 0], scale: [1.04, 1.0, 0.98], ink: 1.065, tubularSegments: 22 });
    CONE(head, 0.095, 0.34, hoodUp, [0, 0.31, -0.14], { rot: [-1.0, 0, 0], seg: 12, ink: 1.055 });
    CONE(head, 0.06, 0.24, clothDark, [0, 0.145, -0.24], { rot: [-1.5, 0, 0], seg: 10, ink: 1.065 });
    // Mask shell and brow.
    SPH(head, 0.165, bone, [0, 0.036, 0.12], { scale: [0.92, 1.05, 0.64], ink: 1.05 });
    RB(head, 0.25, 0.048, 0.065, 0.025, dark, [0, 0.135, 0.19], { rot: [-0.18, 0, 0], ink: 1.07 });
    for (const side of [-1, 1]) {
      RB(head, 0.1, 0.036, 0.035, 0.016, dark, [side * 0.064, 0.078, 0.203], { rot: [0, 0, side * 0.25], ink: 1.085 });
      GEM(head, 0.035, eyeMat, [side * 0.064, 0.077, 0.222], { scale: [1.35, 0.58, 0.45], rot: [0, 0, side * 0.25], ink: false });
      RB(head, 0.075, 0.03, 0.05, 0.014, bone, [side * 0.095, -0.02, 0.165], { rot: [0, 0, side * 0.12], ink: 1.075 });
      for (let i = 0; i < 3; i++) RB(head, 0.013, 0.058, 0.025, 0.006, dark, [side * (0.06 + i * 0.018), -0.052, 0.198 - i * 0.006], { ink: 1.1 });
      TUBE(head, [[side * 0.125, 0.0, 0.12], [side * 0.205, -0.045, 0.1], [side * 0.235, -0.16, 0.085], [side * 0.23, -0.3, 0.03], [side * 0.2, -0.4, -0.06]], 0.024, dark, [0, 0, 0], { ink: 1.12, segments: 12 });
      TOR(head, 0.036, 0.012, brass, [side * 0.2, -0.08, 0.11], { rot: [0.25, side * 0.4, 0], ink: 1.1 });
    }
    RB(head, 0.036, 0.115, 0.06, 0.015, bone, [0, 0.025, 0.215], { ink: 1.08 });
    RB(head, 0.155, 0.068, 0.075, 0.03, dark, [0, -0.092, 0.16], { rot: [0.1, 0, 0], ink: 1.07 });
    for (let i = 0; i < 3; i++) RB(head, 0.022, 0.075, 0.035, 0.01, bone, [-0.05 + i * 0.05, -0.055, 0.205], { ink: 1.1 });

    // Arms with paired curved sabres.
    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.315, 0.6, 0);
      arm.rotation.x = -0.3;
      arm.rotation.z = side * 0.07;
      SPH(arm, 0.09, pants, [0, -0.015, 0]);
      LATHE(arm, [[0.072, -0.27], [0.086, -0.22], [0.09, -0.12], [0.08, -0.035]], pants, [0, 0, 0], { scale: [1, 1, 0.95], ink: 1.065 });
      SPH(arm, 0.08, wrap, [0, -0.3, 0.025], { scale: [0.98, 0.95, 1.02] });
      CONE(arm, 0.05, 0.12, armorLight, [0, -0.3, 0.085], { rot: [1.25, 0, 0], seg: 8, ink: 1.09 });
      LATHE(arm, [[0.058, -0.545], [0.076, -0.49], [0.086, -0.4], [0.074, -0.3]], wrap, [0, 0, 0.02], { scale: [1, 1, 0.95], ink: 1.06 });
      for (const y of [-0.35, -0.43, -0.5]) TOR(arm, 0.084, 0.016, wrapLight, [0, y, 0.02], { rot: [Math.PI / 2, 0, 0], ink: 1.1 });
      // Glove and knuckle plate.
      SPH(arm, 0.08, dark, [0, -0.6, 0.035], { scale: [1.0, 0.9, 1.08] });
      RB(arm, 0.105, 0.035, 0.075, 0.015, armorLight, [0, -0.575, 0.06], { rot: [0.2, 0, 0], ink: 1.08 });
      // Grip and fingers around the wrapped hilt.
      const blades = pivot(arm, 0, -0.62, 0.13);
      CAP(blades, 0.034, 0.19, dark, [0, 0, 0.03], { rot: [Math.PI / 2, 0, 0], ink: 1.07 });
      for (let i = 0; i < 3; i++) {
        TOR(blades, 0.048, 0.017, dark, [0, -0.006, -0.015 + i * 0.045], { arc: 4.7, rot: [0, 0, 0.6], ink: 1.1, radialSegments: 6, tubularSegments: 10 });
        TOR(blades, 0.039, 0.009, wrapLight, [-0.0, -0.006, -0.0 + i * 0.045], { rot: [Math.PI / 2, 0, 0], ink: 1.12, radialSegments: 6, tubularSegments: 10 });
      }
      RB(blades, 0.17, 0.04, 0.06, 0.02, wrap, [0, 0, 0.185], { ink: 1.07 });
      SPH(blades, 0.052, brass, [0, 0, 0.19], { scale: [1.0, 0.55, 0.8], ink: 1.09 });
      const len = side < 0 ? 0.86 : 1.03;
      BLADE(blades, len, 0.125, 0.038, bladeMat, [0, 0, 0.2], { taper: 0.46, ink: 1.06 });
      BLADE(blades, len * 0.86, 0.036, 0.044, dark, [0, 0, 0.24], { taper: 0.4, ink: 1.12 });
      BLADE(blades, len * 0.7, 0.09, 0.032, bladeMat, [side * 0.01, 0, 0.2], { rot: [0, side * 0.22, 0], taper: 0.34, ink: 1.075 });
      CONE(blades, 0.03, 0.11, brass, [0, 0.075, 0.17], { rot: [1.5, 0, 0], seg: 8, ink: 1.1 });
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.3;
      parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.07;
    }
  } else if (kind === 'choirman') {
    // ------------------------------------------------------------------
    // Choir Gunner: tall preacher in a long greatcoat. Slouch hat, brass
    // goggles, bone respirator, bandolier and a scoped lever rifle.
    // ------------------------------------------------------------------
    const coat = toon(0x4a3858);
    const coatLight = toon(0x69547a);
    const coatUp = cloth(0x4a3858);
    const collarUp = cloth(0x6b567c);
    const trim = toon(0xb67c38);
    const trimDark = toon(0x865426);
    const clothMain = toon(0x922a31);
    const pants = toon(0x2a2233);
    const bone = toon(0xe0d0b3);
    const dark = toon(0x221c29);
    const gunMetal = toon(0x3d3645);
    const gunSteel = toon(0x6f6674);
    const wood = toon(0x6b432d);
    const brass = toon(0xc19044);
    const hatUp = cloth(0x4a3858);
    const hatCrown = cloth(0x6b567c);
    const eyeMat = ember(0xffc559);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.145, 1.02, 0);
      LATHE(leg, [[0.072, -0.43], [0.096, -0.37], [0.108, -0.2], [0.11, -0.065]], pants, [0, 0, 0], { scale: [1, 1, 0.96], ink: 1.06 });
      TOR(leg, 0.103, 0.022, dark, [0, -0.26, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.085 });
      SPH(leg, 0.093, coatLight, [0, -0.455, 0.035], { scale: [0.96, 1.0, 1.02] });
      // Tall laced boot.
      LATHE(leg, [[0.068, -0.9], [0.083, -0.86], [0.101, -0.72], [0.112, -0.56], [0.116, -0.47]], dark, [0, 0, 0], { scale: [1, 1, 0.96], ink: 1.06 });
      TOR(leg, 0.12, 0.03, coatLight, [0, -0.485, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.075 });
      for (const [y, r] of [[-0.62, 0.098], [-0.74, 0.105], [-0.86, 0.087]]) {
        TOR(leg, r, 0.015, trimDark, [0, y, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.1 });
        RB(leg, 0.035, 0.045, 0.025, 0.008, brass, [0.012 * -side, y, r + 0.004], { ink: 1.1 });
      }
      RB(leg, 0.182, 0.11, 0.33, 0.055, dark, [0, -0.925, 0.062], { ink: 1.06 });
      SPH(leg, 0.087, dark, [0, -0.93, 0.225], { scale: [1, 0.78, 1.15], ink: 1.06 });
      RB(leg, 0.198, 0.046, 0.37, 0.022, toon(0x17131e), [0, -0.995, 0.068], { ink: 1.055, castShadow: false });
      RB(leg, 0.13, 0.045, 0.075, 0.02, trimDark, [0, -0.875, 0.15], { ink: 1.09 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }

    const body = pivot(group, 0, 1.02, 0);
    parts.body = body;
    parts.bodyBaseY = 1.02;

    // Open greatcoat: three flared panels with a gold hem and raised folds.
    const skirtPanel = (start, len, foldAngles) => {
      LATHE(body, [[0.372, -0.74], [0.338, -0.55], [0.3, -0.32], [0.262, -0.08], [0.235, 0.04]], coatUp, [0, 0, 0], { thetaStart: start, thetaLength: len, scale: [1, 1, 0.86], segments: 20, ink: 1.04 });
      RING(body, 0.376, 0.366, 0.045, trim, [0, -0.732, 0], { thetaStart: start, thetaLength: len, seg: 20, scale: [1, 1, 0.86], ink: 1.055 });
      RING(body, 0.342, 0.334, 0.022, coatLight, [0, -0.59, 0], { thetaStart: start, thetaLength: len, seg: 20, scale: [1, 1, 0.86], ink: 1.07 });
    };
    skirtPanel(Math.PI - 1.12, 2.24, [Math.PI]);
    skirtPanel(0.5, 1.56, [0.85, 1.55]);
    skirtPanel(-2.06, 1.56, [-0.85, -1.55]);
    // Front lapel edges, buttons and an inner dark lining.
    LATHE(body, [[0.32, -0.56], [0.28, -0.3], [0.245, -0.04]], toon(0x2c2035), [0, 0, 0], { thetaStart: -0.48, thetaLength: 0.96, scale: [1, 1, 0.86], segments: 10, ink: false });
    for (const side of [-1, 1]) {
      RB(body, 0.048, 0.71, 0.036, 0.018, coatLight, [side * 0.148, -0.37, 0.272], { rot: [0.105, 0, side * 0.05], ink: 1.06 });
      for (const y of [-0.13, -0.31, -0.49]) SPH(body, 0.024, brass, [side * 0.112, y, 0.3 + y * 0.06], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    }

    // Tailored torso, waistcoat, cravat and lapels.
    SPH(body, 0.222, pants, [0, 0.02, 0], { scale: [1.08, 0.68, 0.8] });
    LATHE(body, [[0.2, 0.02], [0.215, 0.14], [0.248, 0.32], [0.275, 0.5], [0.262, 0.6], [0.165, 0.68]], coat, [0, 0, 0], { scale: [1, 1, 0.75], ink: 1.04 });
    RB(body, 0.15, 0.5, 0.05, 0.028, clothMain, [0, 0.36, 0.182], { rot: [0.075, 0, 0], ink: 1.06 });
    for (const y of [0.2, 0.32, 0.44, 0.54]) SPH(body, 0.021, brass, [0, y, 0.212 + y * 0.02], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    for (const side of [-1, 1]) {
      RB(body, 0.082, 0.43, 0.04, 0.024, coatLight, [side * 0.095, 0.425, 0.2], { rot: [0.06, 0, side * 0.17], ink: 1.055 });
      RB(body, 0.028, 0.4, 0.044, 0.012, trim, [side * 0.12, 0.42, 0.196], { rot: [0.06, 0, side * 0.22], ink: 1.08 });
    }
    // Cravat and collar knot.
    RB(body, 0.1, 0.08, 0.07, 0.03, bone, [0, 0.62, 0.155], { ink: 1.07 });
    RB(body, 0.07, 0.16, 0.04, 0.025, bone, [0, 0.56, 0.175], { rot: [0.12, 0, 0.08], ink: 1.07 });
    TOR(body, 0.225, 0.048, dark, [0, 0.075, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.04, 0.84, 1], ink: 1.065 });
    RB(body, 0.105, 0.105, 0.06, 0.025, trim, [0, 0.075, 0.185], { rot: [0, 0, Math.PI / 4], ink: 1.075 });
    // Bandolier with brass shells.
    TOR(body, 0.29, 0.034, trim, [0, 0.39, 0], { rot: [0.12, 0, 0.62], scale: [1, 1.16, 0.8], ink: 1.07, tubularSegments: 24 });
    for (let i = 0; i < 5; i++) {
      const x = -0.14 + i * 0.07, y = 0.555 - i * 0.088, z = 0.222 - i * 0.012;
      RING(body, 0.022, 0.024, 0.085, brass, [x, y, z], { rot: [0.12, 0, 0.12], seg: 8, open: false, ink: 1.085 });
      RING(body, 0.021, 0.021, 0.028, clothMain, [x, y + 0.045, z], { rot: [0.12, 0, 0.12], seg: 8, open: false, ink: 1.09 });
    }
    // Backpack with flap, bedroll and straps.
    RB(body, 0.29, 0.33, 0.15, 0.06, toon(0x3d3345), [0, 0.43, -0.32], { ink: 1.055 });
    RB(body, 0.305, 0.15, 0.16, 0.055, coatLight, [0, 0.54, -0.325], { rot: [0.08, 0, 0], ink: 1.06 });
    CAP(body, 0.095, 0.3, clothMain, [0, 0.52, -0.405], { rot: [0, 0, Math.PI / 2], ink: 1.065 });
    for (const x of [-0.125, 0.125]) {
      TOR(body, 0.102, 0.02, trim, [x, 0.52, -0.405], { rot: [0, Math.PI / 2, 0], ink: 1.09 });
      RB(body, 0.045, 0.33, 0.04, 0.02, dark, [x, 0.42, -0.245], { rot: [0.05, 0, 0], ink: 1.08 });
      RB(body, 0.06, 0.05, 0.045, 0.015, brass, [x, 0.34, -0.235], { ink: 1.09 });
    }

    // Rolled shoulders, epaulettes with fringe and curved horn ornaments.
    for (const side of [-1, 1]) {
      SPH(body, 0.16, coatLight, [side * 0.335, 0.615, 0], { scale: [1.12, 0.84, 1.0], ink: 1.05 });
      RB(body, 0.225, 0.052, 0.185, 0.026, trim, [side * 0.365, 0.715, 0], { rot: [0, 0, -side * 0.16], ink: 1.065 });
      RB(body, 0.075, 0.062, 0.185, 0.026, trimDark, [side * 0.29, 0.695, 0], { rot: [0, 0, side * 0.02], ink: 1.075 });
      for (let i = -2; i <= 2; i++) CAP(body, 0.017, 0.075, trim, [side * 0.462, 0.655, i * 0.04], { rot: [0, 0, side * 0.3], ink: 1.1, radialSegments: 8, capSegments: 4 });
      CLAW(body, [[side * 0.38, 0.75, -0.03], [side * 0.47, 0.86, -0.06], [side * 0.52, 1.0, -0.1]], 0.048, bone, { tip: 0.2 });
      CLAW(body, [[side * 0.3, 0.76, -0.09], [side * 0.32, 0.9, -0.14], [side * 0.3, 1.02, -0.2]], 0.038, bone, { tip: 0.15 });
    }
    // High storm collar with a gold rim.
    RING(body, 0.235, 0.18, 0.21, collarUp, [0, 0.72, -0.015], { thetaStart: 0.95, thetaLength: Math.PI * 2 - 1.9, seg: 20, scale: [1, 1, 0.95], ink: 1.05 });
    RING(body, 0.238, 0.232, 0.028, trim, [0, 0.822, -0.015], { thetaStart: 0.95, thetaLength: Math.PI * 2 - 1.9, seg: 20, scale: [1, 1, 0.95], ink: 1.075 });
    SPH(body, 0.09, dark, [0, 0.69, 0.01], { scale: [1, 0.9, 1] });

    // Head: slouch hat, bone mask, brass goggles, filter cheeks and horns.
    const head = pivot(body, 0, 0.845, 0.02);
    parts.head = head;
    SPH(head, 0.18, coat, [0, 0.03, 0.005], { scale: [1, 1.05, 1], ink: 1.05 });
    // Hat brim and crown are double-sided cloth shells.
    LATHE(head, [[0.001, 0.0], [0.28, 0.004], [0.37, 0.008], [0.392, 0.028], [0.36, 0.05], [0.25, 0.064], [0.001, 0.075]], hatUp, [0, 0.205, 0.012], { rot: [-0.1, 0, 0.045], segments: 26, ink: 1.04 });
    TOR(head, 0.384, 0.015, trim, [0, 0.232, 0.012], { rot: [Math.PI / 2 - 0.1, 0, 0.045], scale: [1, 1, 1], ink: 1.065, tubularSegments: 28 });
    LATHE(head, [[0.205, 0.0], [0.212, 0.06], [0.196, 0.13], [0.155, 0.2], [0.08, 0.235], [0.001, 0.24]], hatCrown, [0, 0.262, 0.004], { rot: [-0.1, 0, 0.045], segments: 22, ink: 1.045 });
    TOR(head, 0.213, 0.03, trim, [0, 0.292, 0.006], { rot: [Math.PI / 2 - 0.1, 0, 0.045], ink: 1.07 });
    RB(head, 0.075, 0.07, 0.035, 0.015, brass, [0, 0.3, 0.215], { rot: [-0.1, 0, 0.045], ink: 1.08 });
    // Mask and goggles.
    SPH(head, 0.175, bone, [0, 0.03, 0.085], { scale: [0.92, 1.04, 0.63], ink: 1.05 });
    RB(head, 0.27, 0.05, 0.07, 0.025, dark, [0, 0.152, 0.135], { rot: [-0.24, 0, 0], ink: 1.06 });
    for (const side of [-1, 1]) {
      TOR(head, 0.066, 0.022, brass, [side * 0.076, 0.083, 0.19], { ink: 1.065, radialSegments: 8, tubularSegments: 20 });
      RING(head, 0.047, 0.047, 0.018, eyeMat, [side * 0.076, 0.083, 0.2], { rot: [Math.PI / 2, 0, 0], seg: 14, open: false, ink: false });
      TOR(head, 0.071, 0.014, dark, [side * 0.076, 0.083, 0.212], { ink: 1.07, radialSegments: 6, tubularSegments: 18 });
      RB(head, 0.055, 0.4 * 0.24, 0.03, 0.012, dark, [side * 0.172, 0.085, 0.11], { rot: [0, side * 0.9, 0], ink: 1.08 });
      // Filter canisters on the cheeks.
      RING(head, 0.062, 0.054, 0.15, dark, [side * 0.135, -0.072, 0.15], { rot: [Math.PI / 2, 0, side * 0.42], seg: 14, open: false, ink: 1.065 });
      RING(head, 0.066, 0.058, 0.035, brass, [side * 0.157, -0.086, 0.218], { rot: [Math.PI / 2, 0, side * 0.42], seg: 14, open: false, ink: 1.07 });
      RING(head, 0.045, 0.045, 0.02, toon(0x14101a), [side * 0.167, -0.09, 0.24], { rot: [Math.PI / 2, 0, side * 0.42], seg: 12, open: false, ink: false });
      TUBE(head, [[side * 0.15, -0.09, 0.1], [side * 0.23, -0.14, 0.03], [side * 0.265, -0.3, -0.06], [side * 0.24, -0.46, -0.13]], 0.023, dark, [0, 0, 0], { ink: 1.12, segments: 12 });
      TOR(head, 0.036, 0.012, brass, [side * 0.25, -0.23, -0.025], { rot: [0.3, 0.3, side * 0.4], ink: 1.1 });
    }
    RB(head, 0.04, 0.115, 0.065, 0.018, bone, [0, 0.005, 0.193], { ink: 1.075 });
    RB(head, 0.165, 0.095, 0.12, 0.04, dark, [0, -0.085, 0.115], { rot: [0.1, 0, 0], ink: 1.06 });
    for (let i = 0; i < 3; i++) RB(head, 0.03, 0.062, 0.028, 0.012, bone, [-0.046 + i * 0.046, -0.068, 0.177], { rot: [0.08, 0, 0], ink: 1.09 });
    // Long curved horns through the hat brim.
    for (const side of [-1, 1]) {
      TOR(head, 0.062, 0.022, trimDark, [side * 0.215, 0.23, 0.0], { rot: [0.25, 0, side * 0.5], ink: 1.09 });
      CLAW(head, [[side * 0.19, 0.17, 0.0], [side * 0.285, 0.27, -0.03], [side * 0.36, 0.41, -0.07], [side * 0.39, 0.56, -0.12]], 0.052, bone, { tip: 0.2 });
    }

    // Left arm swings, right arm supports the rifle.
    const armL = pivot(body, -0.355, 0.62, 0);
    SPH(armL, 0.112, coat, [0, -0.02, 0]);
    LATHE(armL, [[0.082, -0.28], [0.096, -0.22], [0.1, -0.12], [0.09, -0.03]], coat, [0, 0, 0], { scale: [1, 1, 0.95], ink: 1.06 });
    SPH(armL, 0.092, coatLight, [0, -0.31, 0.015], { ink: 1.055 });
    LATHE(armL, [[0.068, -0.53], [0.086, -0.47], [0.094, -0.37], [0.082, -0.27]], coat, [0, 0, 0.025], { scale: [1, 1, 0.95], ink: 1.055 });
    RING(armL, 0.102, 0.086, 0.095, trim, [0, -0.545, 0.04], { rot: [-0.15, 0, 0], seg: 14, open: false, ink: 1.065 });
    SPH(armL, 0.084, dark, [0, -0.62, 0.07], { scale: [0.95, 0.9, 1.08] });
    for (let i = 0; i < 3; i++) CAP(armL, 0.019, 0.05, dark, [-0.035 + i * 0.035, -0.665, 0.11], { rot: [0.55, 0, 0], ink: 1.1, radialSegments: 8, capSegments: 4 });
    armL.rotation.x = -0.55;
    parts.armL = armL;
    parts.armBase.L = -0.55;

    const armR = pivot(body, 0.355, 0.62, 0.02);
    SPH(armR, 0.112, coat, [0, -0.02, 0]);
    LATHE(armR, [[0.082, -0.28], [0.096, -0.22], [0.1, -0.12], [0.09, -0.03]], coat, [0, 0, 0], { scale: [1, 1, 0.95], ink: 1.06 });
    SPH(armR, 0.092, coatLight, [0, -0.33, 0.02], { ink: 1.055 });
    LATHE(armR, [[0.068, -0.53], [0.086, -0.47], [0.094, -0.37], [0.082, -0.27]], coat, [0, 0, 0.025], { scale: [1, 1, 0.95], ink: 1.055 });
    RING(armR, 0.102, 0.086, 0.095, trim, [0, -0.545, 0.04], { rot: [-0.15, 0, 0], seg: 14, open: false, ink: 1.065 });
    SPH(armR, 0.084, dark, [0, -0.63, 0.085], { scale: [0.95, 0.9, 1.08] });
    for (let i = 0; i < 3; i++) CAP(armR, 0.019, 0.052, dark, [-0.036 + i * 0.036, -0.67, 0.125], { rot: [0.75, 0, 0], ink: 1.1, radialSegments: 8, capSegments: 4 });
    armR.rotation.x = -1.05;
    armR.rotation.z = -0.2;
    parts.armR = armR;
    parts.armBase.R = -1.05;
    parts.armZ.R = -0.2;

    // Scoped lever rifle held at chest height, pointing forward (+Z).
    const gun = pivot(body, 0.33, 0.53, 0.3);
    parts.gun = gun;
    parts.gunBaseZ = 0.3;
    // Stock, comb and brass butt plate.
    RB(gun, 0.1, 0.15, 0.41, 0.045, wood, [0, -0.04, -0.23], { rot: [0.1, 0, 0], ink: 1.055 });
    RB(gun, 0.076, 0.055, 0.24, 0.026, wood, [0, 0.048, -0.23], { rot: [0.06, 0, 0], ink: 1.06 });
    RB(gun, 0.11, 0.2, 0.055, 0.025, dark, [0, -0.072, -0.445], { rot: [0.08, 0, 0], ink: 1.06 });
    RB(gun, 0.085, 0.03, 0.03, 0.012, brass, [0, -0.075, -0.475], { rot: [0.08, 0, 0], ink: 1.09 });
    // Receiver, side plates, lever and trigger guard.
    RB(gun, 0.125, 0.175, 0.43, 0.04, gunMetal, [0, 0.0, 0.07], { ink: 1.05 });
    for (const side of [-1, 1]) {
      RB(gun, 0.016, 0.11, 0.23, 0.01, brass, [side * 0.065, 0.012, 0.06], { ink: 1.075 });
      SPH(gun, 0.023, brass, [side * 0.075, 0.005, 0.14], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
      SPH(gun, 0.023, brass, [side * 0.075, 0.005, -0.02], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
    }
    RB(gun, 0.055, 0.125, 0.09, 0.03, gunMetal, [0, -0.105, 0.12], { rot: [-0.3, 0, 0], ink: 1.06 });
    TOR(gun, 0.062, 0.014, brass, [0, -0.105, 0.03], { rot: [0, Math.PI / 2, 0], scale: [1, 1.25, 1], ink: 1.075, radialSegments: 6, tubularSegments: 18 });
    TOR(gun, 0.056, 0.012, dark, [0, -0.1, 0.13], { rot: [0, Math.PI / 2, 0], arc: 3.6, ink: 1.085, radialSegments: 6, tubularSegments: 14 });
    for (let i = 0; i < 4; i++) RB(gun, 0.128, 0.022, 0.025, 0.008, dark, [0, 0.087, -0.04 + i * 0.055], { ink: 1.08 });
    // Octagonal barrel shroud, long barrel, tube magazine and wooden fore-end.
    RB(gun, 0.09, 0.09, 0.27, 0.032, gunSteel, [0, 0.045, 0.42], { ink: 1.05 });
    RING(gun, 0.03, 0.032, 0.5, dark, [0, 0.045, 0.57], { rot: [Math.PI / 2, 0, 0], seg: 14, open: false, ink: 1.055 });
    RING(gun, 0.038, 0.034, 0.075, gunSteel, [0, 0.045, 0.81], { rot: [Math.PI / 2, 0, 0], seg: 12, open: false, ink: 1.07 });
    RING(gun, 0.027, 0.028, 0.46, brass, [0, -0.012, 0.56], { rot: [Math.PI / 2, 0, 0], seg: 12, open: false, ink: 1.06 });
    RB(gun, 0.095, 0.095, 0.31, 0.04, wood, [0, -0.005, 0.39], { ink: 1.05 });
    for (const z of [0.33, 0.5, 0.67]) RB(gun, 0.105, 0.13, 0.032, 0.012, brass, [0, 0.016, z], { ink: 1.075 });
    for (let i = 0; i < 4; i++) RB(gun, 0.1, 0.02, 0.022, 0.008, dark, [0, -0.052, 0.29 + i * 0.06], { ink: 1.09 });
    CONE(gun, 0.018, 0.085, dark, [0, 0.115, 0.71], { seg: 8, ink: 1.08 });
    RB(gun, 0.05, 0.04, 0.05, 0.012, dark, [0, 0.105, 0.2], { ink: 1.08 });
    // Scope with brass rings and ember lenses.
    RING(gun, 0.047, 0.047, 0.32, dark, [0, 0.175, 0.14], { rot: [Math.PI / 2, 0, 0], seg: 14, open: false, ink: 1.055 });
    RING(gun, 0.056, 0.05, 0.055, brass, [0, 0.175, -0.015], { rot: [Math.PI / 2, 0, 0], seg: 14, open: false, ink: 1.07 });
    RING(gun, 0.056, 0.06, 0.06, brass, [0, 0.175, 0.3], { rot: [Math.PI / 2, 0, 0], seg: 14, open: false, ink: 1.07 });
    RING(gun, 0.043, 0.043, 0.016, eyeMat, [0, 0.175, 0.332], { rot: [Math.PI / 2, 0, 0], seg: 14, open: false, ink: false });
    for (const z of [0.04, 0.24]) RB(gun, 0.035, 0.07, 0.045, 0.012, dark, [0, 0.13, z], { ink: 1.075 });
    RB(gun, 0.036, 0.03, 0.035, 0.01, brass, [0, 0.23, 0.14], { ink: 1.09 });
    // Crimson ribbon tied around the fore-end.
    TOR(gun, 0.06, 0.022, clothMain, [0, 0.0, 0.36], { ink: 1.075, radialSegments: 7, tubularSegments: 14 });
    RB(gun, 0.06, 0.2, 0.022, 0.01, clothMain, [0.045, -0.14, 0.35], { rot: [0.14, 0, 0.18], ink: 1.075 });
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.045, 0.86);
    gun.add(muzzle);
    parts.muzzle = muzzle;
  } else if (kind === 'husk') {
    // ------------------------------------------------------------------
    // Bone Husk: hunched pit brute in layered hide and iron. Thick tapered
    // limbs, ram horns, riveted plates, bone spurs along the spine and a maul.
    // ------------------------------------------------------------------
    const hide = toon(0x6b4638);
    const hideDark = toon(0x4c332d);
    const armor = toon(0x8b654c);
    const armorLight = toon(0xa57b5a);
    const dark = toon(0x2a222d);
    const iron = toon(0x46404d);
    const ironLight = toon(0x625b69);
    const wrap = toon(0xb17a3e);
    const wrapDark = toon(0x85582c);
    const bone = toon(0xdec8a4);
    const boneDark = toon(0xbda37e);
    const clothMain = toon(0x8a2229);
    const clothDark = toon(0x5b161d);
    const eyeMat = ember(0xff6230);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.295, 1.0, 0);
      LATHE(leg, [[0.15, -0.44], [0.2, -0.36], [0.228, -0.2], [0.222, -0.04]], hide, [0, 0, 0], { scale: [1, 1, 0.95], segments: 18, ink: 1.05 });
      RB(leg, 0.24, 0.3, 0.13, 0.06, armor, [0, -0.26, 0.175], { rot: [0.06, 0, 0], ink: 1.05 });
      for (const x of [-0.075, 0.075]) SPH(leg, 0.026, wrap, [x, -0.22, 0.24], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
      TOR(leg, 0.225, 0.035, wrapDark, [0, -0.115, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.02, 0.95, 1], ink: 1.075 });
      SPH(leg, 0.175, iron, [0, -0.48, 0.04], { scale: [1.02, 0.95, 1.02], ink: 1.05 });
      CONE(leg, 0.085, 0.17, bone, [0, -0.48, 0.19], { rot: [1.25, 0, 0], seg: 10, ink: 1.08 });
      LATHE(leg, [[0.12, -0.9], [0.16, -0.84], [0.192, -0.67], [0.18, -0.52], [0.16, -0.46]], hideDark, [0, 0, 0], { scale: [1, 1, 0.94], segments: 18, ink: 1.05 });
      RB(leg, 0.27, 0.34, 0.12, 0.055, armor, [0, -0.67, 0.16], { rot: [0.07, 0, 0], ink: 1.05 });
      for (const y of [-0.58, -0.76]) {
        TOR(leg, 0.19, 0.03, wrapDark, [0, y, 0.02], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.98, 1], ink: 1.08 });
        SPH(leg, 0.026, wrap, [side * 0.07, y, 0.19], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
      }
      // Heavy iron-shod boot.
      RB(leg, 0.195, 0.095, 0.16, 0.04, armor, [0, -0.76, 0.03], { ink: 1.06 });
      RB(leg, 0.36, 0.2, 0.54, 0.09, iron, [0, -0.86, 0.07], { ink: 1.05 });
      SPH(leg, 0.168, armorLight, [0, -0.845, 0.31], { scale: [1.04, 0.8, 1.02], ink: 1.055 });
      RB(leg, 0.385, 0.07, 0.58, 0.026, dark, [0, -0.965, 0.07], { ink: 1.055, castShadow: false });
      RB(leg, 0.37, 0.055, 0.18, 0.02, wrap, [0, -0.875, 0.38], { rot: [0.25, 0, 0], ink: 1.08 });
      TOR(leg, 0.21, 0.045, wrap, [0, -0.755, 0.015], { rot: [Math.PI / 2, 0, 0], scale: [1.02, 0.96, 1], ink: 1.07 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }

    const body = pivot(group, 0, 1.0, 0);
    parts.body = body;
    parts.bodyBaseY = 1.0;

    // Hips, thick belt, layered loincloth and hip plates.
    SPH(body, 0.37, dark, [0, 0.05, 0], { scale: [1.22, 0.74, 0.86], ink: 1.045 });
    TOR(body, 0.4, 0.07, wrap, [0, 0.14, 0.01], { rot: [Math.PI / 2, 0, 0], scale: [1.08, 0.86, 1], ink: 1.055, tubularSegments: 24 });
    RB(body, 0.17, 0.16, 0.075, 0.04, wrap, [0, 0.14, 0.32], { rot: [0.02, 0, Math.PI / 4], ink: 1.06 });
    SPH(body, 0.055, dark, [0, 0.14, 0.37], { scale: [1, 1, 0.6], ink: 1.1 });
    RB(body, 0.31, 0.48, 0.06, 0.035, clothMain, [0, -0.21, 0.3], { rot: [0.14, 0, 0], ink: 1.055 });
    RB(body, 0.22, 0.38, 0.05, 0.03, clothDark, [0.075, -0.17, 0.33], { rot: [0.16, 0, 0.06], ink: 1.06 });
    for (const side of [-1, 1]) RB(body, 0.045, 0.44, 0.064, 0.02, wrapDark, [side * 0.17, -0.215, 0.29], { rot: [0.14, 0, side * 0.03], ink: 1.075 });
    RB(body, 0.34, 0.44, 0.06, 0.035, clothDark, [0, -0.21, -0.27], { rot: [-0.15, 0, 0], ink: 1.055 });
    for (const side of [-1, 1]) {
      RB(body, 0.2, 0.36, 0.085, 0.04, armor, [side * 0.37, -0.12, 0.065], { rot: [0.02, 0, side * 0.13], ink: 1.05 });
      for (const y of [-0.02, -0.16, -0.28]) SPH(body, 0.028, wrap, [side * 0.4, y, 0.115], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    }
    // Small skull trophy on the belt.
    SPH(body, 0.082, bone, [-0.235, 0.015, 0.235], { scale: [0.94, 1.02, 0.9], ink: 1.07 });
    RB(body, 0.09, 0.07, 0.07, 0.025, boneDark, [-0.235, -0.065, 0.25], { ink: 1.08 });
    for (const x of [-0.265, -0.205]) GEM(body, 0.02, ember(0xff8a3a), [x, 0.02, 0.31], { ink: false });

    // Barrel chest, layered cuirass and harness.
    LATHE(body, [[0.3, 0.05], [0.37, 0.17], [0.45, 0.36], [0.52, 0.56], [0.54, 0.72], [0.45, 0.85], [0.3, 0.93], [0.19, 0.98]], hide, [0, 0, 0], { scale: [1, 1, 0.78], segments: 22, ink: 1.035 });
    LATHE(body, [[0.395, 0.2], [0.468, 0.37], [0.52, 0.55], [0.512, 0.68], [0.47, 0.77]], armor, [0, 0, 0.015], { thetaStart: -1.05, thetaLength: 2.1, scale: [1, 1, 0.8], segments: 16, ink: 1.045 });
    for (const side of [-1, 1]) {
      RB(body, 0.25, 0.27, 0.1, 0.05, armorLight, [side * 0.2, 0.64, 0.36], { rot: [0.1, -side * 0.12, -side * 0.1], ink: 1.05 });
      for (const [x, y] of [[0.08, 0.72], [0.085, 0.57]]) SPH(body, 0.028, wrap, [side * (0.2 + x), y, 0.41 - (0.72 - y) * 0.12], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    }
    RB(body, 0.28, 0.3, 0.085, 0.045, armor, [0, 0.3, 0.345], { rot: [0.07, 0, 0], ink: 1.05 });
    for (const x of [-0.09, 0.09]) for (const y of [0.22, 0.38]) SPH(body, 0.026, wrap, [x, y, 0.39 - (y - 0.3) * 0.08], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    TOR(body, 0.49, 0.055, dark, [0, 0.56, 0], { rot: [0.16, 0, 0.46], scale: [1, 1.12, 0.82], ink: 1.075, tubularSegments: 26 });
    TOR(body, 0.47, 0.05, wrapDark, [0, 0.57, 0], { rot: [0.14, 0, -0.48], scale: [1, 1.12, 0.82], ink: 1.08, tubularSegments: 26 });
    for (const y of [0.18, 0.3, 0.42, 0.54]) TOR(body, 0.3 - y * 0.14, 0.035, hideDark, [0, y, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.42, 0.84, 1], ink: 1.08 });
    // Bone spurs down the back.
    for (let i = 0; i < 5; i++) {
      const y = 0.82 - i * 0.145, z = -0.39 + i * 0.035;
      CLAW(body, [[0, y, z], [0, y + 0.1, z - 0.18], [0, y + 0.2, z - 0.32]], 0.07 - i * 0.005, bone, { tip: 0.17 - i * 0.012, ink: 1.07 });
    }
    // Thick fur collar.
    TOR(body, 0.27, 0.085, wrap, [0, 0.985, 0.06], { rot: [Math.PI / 2 - 0.1, 0, 0], scale: [1.1, 0.92, 1], ink: 1.055, tubularSegments: 24 });

    // Layered pauldrons with rivets and swept horns.
    for (const side of [-1, 1]) {
      SPH(body, 0.28, hide, [side * 0.58, 0.8, 0], { scale: [1.02, 0.95, 1.0], ink: 1.04 });
      SPH(body, 0.32, armor, [side * 0.62, 0.88, 0], { scale: [1.1, 0.8, 1.02], ink: 1.04 });
      SPH(body, 0.24, iron, [side * 0.67, 0.955, 0], { scale: [1.12, 0.62, 0.98], ink: 1.05 });
      TOR(body, 0.3, 0.052, wrap, [side * 0.63, 0.775, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.06, 1.0, 1], ink: 1.065, tubularSegments: 24 });
      TOR(body, 0.255, 0.04, iron, [side * 0.665, 0.9, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.08, 0.98, 1], ink: 1.07, tubularSegments: 22 });
      STUD_ARC(body, 5, 0.305, wrap, 0.885, 0.205, side * 0.62, { r: 0.03, squashY: 0.74 });
      STUD_ARC(body, 4, 0.24, ironLight, 0.975, 0.15, side * 0.665, { r: 0.026, squashY: 0.56 });
      CLAW(body, [[side * 0.63, 0.98, 0], [side * 0.82, 1.16, -0.04], [side * 0.95, 1.38, -0.11]], 0.075, bone, { tip: 0.24 });
      CLAW(body, [[side * 0.56, 1.0, -0.12], [side * 0.63, 1.2, -0.2], [side * 0.61, 1.42, -0.29]], 0.056, bone, { tip: 0.2 });
      CLAW(body, [[side * 0.77, 0.9, 0.17], [side * 0.94, 1.0, 0.25], [side * 1.04, 1.15, 0.3]], 0.05, bone, { tip: 0.17 });
      TOR(body, 0.085, 0.022, iron, [side * 0.69, 1.035, -0.02], { rot: [0.2, 0, -side * 0.9], ink: 1.09 });
    }

    // Skull head under an iron cap, wide ram horns, tusks and tusk beads.
    const head = pivot(body, 0, 0.93, 0.225);
    parts.head = head;
    SPH(head, 0.24, hide, [0, 0.03, 0.02], { scale: [1, 1.02, 1], ink: 1.045 });
    SPH(head, 0.202, bone, [0, 0.0, 0.12], { scale: [0.94, 1.03, 0.64], ink: 1.05 });
    SPH(head, 0.262, iron, [0, 0.125, 0.01], { scale: [1.08, 0.72, 1.08], ink: 1.05 });
    RB(head, 0.3, 0.06, 0.09, 0.028, iron, [0, 0.132, 0.2], { rot: [0.2, 0, 0], ink: 1.065 });
    RB(head, 0.05, 0.1, 0.34, 0.022, iron, [0, 0.215, 0.01], { rot: [0.04, 0, 0], ink: 1.07 });
    STUD_ARC(head, 5, 0.287, ironLight, 0.12, 0.082, 0, { r: 0.026, squashY: 0.76 });
    for (const side of [-1, 1]) {
      RB(head, 0.07, 0.16, 0.16, 0.035, iron, [side * 0.205, 0.0, 0.075], { rot: [0, side * 0.22, side * 0.05], ink: 1.055 });
      GEM(head, 0.045, eyeMat, [side * 0.083, 0.052, 0.238], { scale: [1.6, 0.66, 0.5], rot: [0, 0, side * 0.3], ink: false });
      CONE(head, 0.035, 0.13, bone, [side * 0.108, -0.025, 0.235], { rot: [0.3, 0, side * 0.42], seg: 8, ink: 1.09 });
      // Curled ram horn.
      CLAW(head, [[side * 0.15, 0.175, 0.0], [side * 0.31, 0.255, -0.025], [side * 0.445, 0.17, -0.005], [side * 0.52, -0.02, 0.09], [side * 0.47, -0.17, 0.24], [side * 0.35, -0.21, 0.36]], 0.075, bone, { tip: 0.21, segments: 16, radialSegments: 8 });
      for (const [x, y, z, rz] of [[0.255, 0.23, -0.015, 0.9], [0.395, 0.235, -0.01, 1.35], [0.495, 0.09, 0.025, 2.0]]) {
        TOR(head, 0.078, 0.018, boneDark, [side * x, y, z], { rot: [0.15, side * 0.2, side * (rz - 0.5)], ink: 1.1, tubularSegments: 14 });
      }
      TOR(head, 0.052, 0.014, wrap, [side * 0.28, -0.015, 0.06], { rot: [0, Math.PI / 2, 0.2], ink: 1.1 });
    }
    RB(head, 0.075, 0.065, 0.045, 0.02, dark, [0, -0.012, 0.245], { ink: 1.08 });
    RB(head, 0.225, 0.095, 0.17, 0.042, dark, [0, -0.115, 0.155], { rot: [0.06, 0, 0], ink: 1.06 });
    for (let i = 0; i < 4; i++) RB(head, 0.033, 0.07, 0.04, 0.012, bone, [-0.072 + i * 0.048, -0.09, 0.215], { ink: 1.09 });
    for (const [x, len] of [[-0.05, 0.33], [0.05, 0.29]]) {
      TUBE(head, [[x, -0.14, 0.16], [x * 1.2, -0.25, 0.2], [x * 0.9, -0.34, 0.16]], 0.024, dark, [0, 0, 0], { ink: 1.12, segments: 8 });
      TOR(head, 0.033, 0.013, wrap, [x * 1.05, -0.21 - (0.33 - len), 0.18], { ink: 1.1 });
    }

    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.62, 0.8, 0);
      arm.rotation.x = -0.35;
      arm.rotation.z = side * 0.12;
      SPH(arm, 0.24, hide, [0, -0.02, 0], { ink: 1.045 });
      LATHE(arm, [[0.16, -0.39], [0.2, -0.32], [0.222, -0.18], [0.21, -0.04]], hide, [0, 0, 0], { scale: [1, 1, 0.96], segments: 18, ink: 1.045 });
      TOR(arm, 0.205, 0.04, wrapDark, [0, -0.2, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.02, 0.96, 1], ink: 1.075 });
      SPH(arm, 0.18, armor, [0, -0.4, 0.025], { scale: [1, 0.96, 1.02], ink: 1.05 });
      CONE(arm, 0.075, 0.16, bone, [0, -0.4, 0.2], { rot: [1.2, 0, 0], seg: 9, ink: 1.08 });
      LATHE(arm, [[0.13, -0.72], [0.175, -0.65], [0.2, -0.5], [0.18, -0.39]], armor, [0, 0, 0.01], { scale: [1, 1, 0.96], segments: 18, ink: 1.045 });
      RING(arm, 0.188, 0.218, 0.34, iron, [0, -0.57, 0.01], { seg: 18, open: false, scale: [1, 1, 1.03], ink: 1.05 });
      for (const y of [-0.44, -0.7]) TOR(arm, 0.19, 0.038, wrap, [0, y, 0.01], { rot: [Math.PI / 2, 0, 0], scale: [1.02, 0.98, 1], ink: 1.08 });
      for (const [x, y] of [[-0.09, -0.52], [0.09, -0.52], [-0.1, -0.63], [0.1, -0.63]]) SPH(arm, 0.03, wrap, [x, y, 0.21], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
      SPH(arm, 0.175, dark, [0, -0.79, 0.055], { scale: [1.0, 0.9, 1.05], ink: 1.05 });
      RB(arm, 0.25, 0.06, 0.2, 0.03, iron, [0, -0.72, 0.08], { rot: [0.2, 0, 0], ink: 1.06 });
      if (side === 1) {
        // Maul: wrapped haft, iron head with banded plates, bone spikes and a gripping hand.
        const maul = pivot(arm, 0, -0.8, 0.12);
        RB(maul, 0.12, 0.12, 0.12, 0.035, dark, [0, 0, 0.0], { ink: 1.07 });
        CAP(maul, 0.055, 1.02, dark, [0, 0, 0.47], { rot: [Math.PI / 2, 0, 0], ink: 1.06 });
        SPH(maul, 0.078, ironLight, [0, 0, -0.15], { scale: [1, 1, 1.1], ink: 1.065 });
        for (const z of [-0.07, 0.0, 0.07, 0.64, 0.72]) TOR(maul, 0.064, 0.024, wrap, [0, 0, z], { ink: 1.09, radialSegments: 7, tubularSegments: 14 });
        for (let i = 0; i < 3; i++) TOR(maul, 0.07, 0.026, dark, [0, 0, 0.015 + i * 0.052], { arc: 4.8, rot: [0, 0, 0.65], ink: 1.09, radialSegments: 6, tubularSegments: 10 });
        RB(maul, 0.56, 0.4, 0.42, 0.11, iron, [0, 0, 1.18], { ink: 1.04 });
        for (const x of [-0.2, 0.2]) RB(maul, 0.075, 0.425, 0.445, 0.035, wrap, [x, 0, 1.18], { ink: 1.065 });
        for (const x of [-0.31, 0.31]) {
          RB(maul, 0.09, 0.35, 0.37, 0.04, ironLight, [x, 0, 1.18], { ink: 1.055 });
        }
        for (const x of [-0.12, 0.12]) for (const z of [0.975, 1.385]) SPH(maul, 0.05, bone, [x, 0, z], { scale: [1, 1, 0.6], ink: 1.08 });
        CLAW(maul, [[0, 0.18, 1.18], [0, 0.33, 1.18], [0.03, 0.5, 1.16]], 0.07, bone, { tip: 0.2 });
        CLAW(maul, [[0, -0.18, 1.18], [0, -0.31, 1.18], [0, -0.43, 1.22]], 0.06, bone, { tip: 0.16 });
        CLAW(maul, [[0, 0, 1.37], [0, 0.02, 1.5], [0, 0.08, 1.6]], 0.06, bone, { tip: 0.15 });
        for (const [x, y, rz] of [[-0.12, 0.17, -0.3], [0.12, 0.17, 0.3]]) CLAW(maul, [[x, y, 1.18], [x * 1.3, y + 0.1, 1.18], [x * 1.5, y + 0.2, 1.16]], 0.045, bone, { tip: 0.14 });
      } else {
        for (let i = 0; i < 3; i++) CAP(arm, 0.045, 0.1, dark, [-0.095 + i * 0.095, -0.875, 0.13], { rot: [0.75, 0, 0], ink: 1.09, radialSegments: 9, capSegments: 4 });
      }
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.35;
      parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.12;
    }
  } else if (kind === 'herald') {
    // ------------------------------------------------------------------
    // Herald of Ash: the boss. Layered crimson robes, a sculpted cuirass with
    // gold ribs, a burning core in a gold cage, crowned antlered helm with a
    // halo, armoured claw and an ember-edged greatsword.
    // ------------------------------------------------------------------
    const armor = toon(0x3d2735);
    const plate = toon(0x70363f);
    const plateUp = cloth(0x70363f);
    const gold = toon(0xd09a40);
    const goldLight = toon(0xe6b455);
    const goldUp = cloth(0xd09a40);
    const goldDark = toon(0x9a6b2c);
    const crimson = toon(0x84212a);
    const crimsonUp = cloth(0x84212a);
    const crimsonDark = toon(0x59151d);
    const dark = toon(0x1c1620);
    const bone = toon(0xe6cd9a);
    const blade = toon(0xd6ccd2);
    const bladeDark = toon(0x8c8089);
    const emberGlow = ember(0xff7d26);
    const goldGlow = ember(0xffc55a);
    const coreHot = ember(0xffe7b0);

    // Long layered robe with a curved hem, gold border and raised pleats.
    LATHE(group, [[0.83, 0.015], [0.79, 0.12], [0.71, 0.38], [0.62, 0.72], [0.54, 1.0], [0.46, 1.19]], crimsonUp, [0, 0, 0], { segments: 30, scale: [1, 1, 0.9], ink: 1.035 });
    TOR(group, 0.815, 0.048, gold, [0, 0.045, 0], { rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.9], ink: 1.05, tubularSegments: 34 });
    TOR(group, 0.795, 0.02, goldDark, [0, 0.19, 0], { rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.9], ink: 1.075, tubularSegments: 32 });
    TOR(group, 0.73, 0.026, crimsonDark, [0, 0.52, 0], { rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.9], ink: 1.075, tubularSegments: 30 });
    for (const side of [-1, 1]) {
      RB(group, 0.07, 0.96, 0.035, 0.02, crimsonDark, [side * 0.27, 0.58, 0.55], { rot: [-0.24, 0, side * 0.06], ink: 1.06 });
      RB(group, 0.06, 0.98, 0.035, 0.018, crimson, [side * 0.47, 0.56, 0.45], { rot: [-0.22, side * 0.25, side * 0.1], ink: 1.06 });
      RB(group, 0.06, 0.92, 0.035, 0.018, crimsonDark, [side * 0.62, 0.54, 0.2], { rot: [-0.2, side * 0.9, side * 0.13], ink: 1.06 });
    }
    for (const [x, y, z, rz] of [[0.33, 0.24, 0.635, 0.4], [0.56, 0.25, 0.49, 0.9], [-0.6, 0.23, 0.38, 1.2]]) {
      GEM(group, 0.065, gold, [x, y, z], { rot: [0, x > 0 ? 0.4 : -0.8, rz], scale: [1, 1.15, 0.3], ink: 1.08 });
      GEM(group, 0.06, gold, [-x, y, z], { rot: [0, x > 0 ? -0.8 : 0.4, -rz], scale: [1, 1.15, 0.3], ink: 1.08 });
    }

    // Armoured legs under the robe.
    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.235, 1.15, 0);
      SPH(leg, 0.19, dark, [0, -0.03, 0], { scale: [1.02, 0.85, 1], ink: 1.05 });
      LATHE(leg, [[0.13, -0.44], [0.17, -0.37], [0.19, -0.2], [0.18, -0.04]], armor, [0, 0, 0], { scale: [1, 1, 0.95], segments: 18, ink: 1.05 });
      SPH(leg, 0.16, plate, [0, -0.47, 0.045], { scale: [1.0, 0.96, 1.02], ink: 1.05 });
      CONE(leg, 0.07, 0.17, gold, [0, -0.47, 0.19], { rot: [1.25, 0, 0], seg: 10, ink: 1.08 });
      LATHE(leg, [[0.11, -0.9], [0.15, -0.83], [0.175, -0.67], [0.165, -0.52], [0.14, -0.45]], plate, [0, 0, 0], { scale: [1, 1, 0.95], segments: 18, ink: 1.045 });
      TOR(leg, 0.17, 0.03, gold, [0, -0.52, 0.01], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.97, 1], ink: 1.06 });
      TOR(leg, 0.155, 0.026, gold, [0, -0.78, 0.01], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.97, 1], ink: 1.075 });
      RB(leg, 0.33, 0.24, 0.5, 0.085, armor, [0, -0.9, 0.07], { ink: 1.05 });
      SPH(leg, 0.14, plate, [0, -0.895, 0.29], { scale: [1.04, 0.78, 1.0], ink: 1.055 });
      RB(leg, 0.345, 0.055, 0.52, 0.022, goldDark, [0, -1.02, 0.07], { ink: 1.07, castShadow: false });
      TOR(leg, 0.15, 0.032, gold, [0, -0.74, 0.02], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.98, 1], ink: 1.07 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }

    const body = pivot(group, 0, 1.15, 0);
    parts.body = body;
    parts.bodyBaseY = 1.15;

    // Flowing back cape with a gold hem.
    LATHE(body, [[0.75, -1.08], [0.69, -0.8], [0.61, -0.48], [0.56, -0.18], [0.51, 0.04]], crimsonUp, [0, 0, 0], { thetaStart: Math.PI - 1.2, thetaLength: 2.4, scale: [1, 1, 0.7], segments: 24, ink: 1.035 });
    RING(body, 0.755, 0.742, 0.048, gold, [0, -1.06, 0], { thetaStart: Math.PI - 1.2, thetaLength: 2.4, seg: 24, scale: [1, 1, 0.7], ink: 1.055 });
    RING(body, 0.7, 0.69, 0.025, crimsonDark, [0, -0.82, 0], { thetaStart: Math.PI - 1.2, thetaLength: 2.4, seg: 24, scale: [1, 1, 0.7], ink: 1.075 });
    for (const a of [-0.75, 0, 0.75]) {
      const x = Math.sin(Math.PI + a) * 0.63;
      RB(body, 0.075, 0.95, 0.035, 0.02, crimsonDark, [x, -0.52, -0.45 * Math.cos(a)], { rot: [0.22 * Math.cos(a), 0, -0.1 * Math.sin(a)], ink: 1.06 });
    }

    // Hips, belt, tassets and the long front tabard.
    SPH(body, 0.37, armor, [0, 0.025, 0], { scale: [1.12, 0.7, 0.8], ink: 1.045 });
    TOR(body, 0.42, 0.06, gold, [0, 0.07, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.04, 0.8, 1], ink: 1.055, tubularSegments: 26 });
    RB(body, 0.18, 0.18, 0.075, 0.035, dark, [0, 0.07, 0.325], { rot: [0, 0, Math.PI / 4], ink: 1.06 });
    RB(body, 0.105, 0.105, 0.075, 0.025, gold, [0, 0.07, 0.345], { rot: [0, 0, Math.PI / 4], ink: 1.07 });
    for (const side of [-1, 1]) {
      SPH(body, 0.24, plate, [side * 0.45, -0.13, 0.085], { scale: [0.82, 1.28, 0.58], ink: 1.05 });
      SPH(body, 0.24, gold, [side * 0.475, -0.37, 0.08], { scale: [0.8, 0.3, 0.56], rot: [0, 0, side * 0.2], ink: 1.065 });
      STUD_ARC(body, 4, 0.108, goldLight, -0.05, 0.17, side * 0.455, { r: 0.027, squashY: 1.0 });
      RB(body, 0.16, 0.055, 0.09, 0.025, gold, [side * 0.4, 0.035, 0.09], { rot: [0, 0, side * 0.18], ink: 1.07 });
    }
    const tabard = pivot(body, 0, 0, 0.5);
    tabard.rotation.x = -0.25;
    RB(tabard, 0.31, 1.06, 0.06, 0.03, plate, [0, -0.5, 0.03], { ink: 1.045 });
    RB(tabard, 0.22, 0.99, 0.07, 0.03, crimsonDark, [0, -0.505, 0.033], { ink: 1.06 });
    for (const side of [-1, 1]) {
      RB(tabard, 0.045, 1.06, 0.072, 0.02, gold, [side * 0.155, -0.5, 0.035], { ink: 1.06 });
      CLAW(tabard, [[side * 0.1, -0.955, 0.03], [side * 0.11, -1.06, 0.03], [side * 0.115, -1.16, 0.04]], 0.034, gold, { tip: 0.1 });
    }
    for (const y of [0.005, -1.005]) RB(tabard, 0.33, 0.05, 0.072, 0.02, gold, [0, y, 0.035], { ink: 1.06 });
    GEM(tabard, 0.15, gold, [0, -0.29, 0.082], { scale: [1, 1.25, 0.34], ink: 1.07 });
    GEM(tabard, 0.09, crimsonDark, [0, -0.29, 0.1], { scale: [1, 1.25, 0.3], ink: 1.09 });
    GEM(tabard, 0.07, gold, [0, -0.68, 0.083], { scale: [1, 1.2, 0.3], ink: 1.08 });
    GEM(tabard, 0.07, gold, [0, -0.01, 0.083], { scale: [1.4, 1.0, 0.3], ink: 1.08 });

    // Sculpted cuirass with sweeping gold ribs and a layered collar.
    LATHE(body, [[0.34, 0.04], [0.4, 0.2], [0.46, 0.46], [0.49, 0.64], [0.43, 0.8], [0.3, 0.88], [0.18, 0.92]], armor, [0, 0, 0], { scale: [1, 1, 0.72], segments: 24, ink: 1.035 });
    SPH(body, 0.4, plate, [0, 0.52, 0.125], { scale: [1.0, 0.84, 0.62], ink: 1.04 });
    TOR(body, 0.35, 0.045, goldDark, [0, 0.79, 0.01], { rot: [Math.PI / 2 - 0.08, 0, 0], scale: [1, 0.78, 1], ink: 1.07, tubularSegments: 24 });
    for (const side of [-1, 1]) {
      TUBE(body, [[side * 0.06, 0.665, 0.335], [side * 0.16, 0.64, 0.35], [side * 0.275, 0.56, 0.325], [side * 0.335, 0.44, 0.275]], 0.036, gold, [0, 0, 0], { ink: 1.065, segments: 12 });
      TUBE(body, [[side * 0.065, 0.49, 0.355], [side * 0.17, 0.47, 0.35], [side * 0.27, 0.4, 0.315], [side * 0.315, 0.31, 0.27]], 0.03, gold, [0, 0, 0], { ink: 1.07, segments: 12 });
      TUBE(body, [[side * 0.13, 0.25, 0.31], [side * 0.2, 0.2, 0.3], [side * 0.25, 0.11, 0.26]], 0.024, goldDark, [0, 0, 0], { ink: 1.08, segments: 10 });
      SPH(body, 0.032, goldLight, [side * 0.34, 0.44, 0.275], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
      SPH(body, 0.026, goldLight, [side * 0.315, 0.31, 0.27], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
      SPH(body, 0.026, gold, [side * 0.185, 0.52, 0.34], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
    }
    // Shoulder-to-chest gold collar arc.
    TUBE(body, [[-0.3, 0.67, 0.27], [-0.17, 0.725, 0.32], [0, 0.71, 0.345], [0.17, 0.725, 0.32], [0.3, 0.67, 0.27]], 0.034, gold, [0, 0, 0], { ink: 1.06, segments: 16 });

    // Burning core: white-hot centre, ember shell and a gold cage.
    const core = new THREE.Group();
    core.position.set(0, 0.43, 0.395);
    const coreGem = mesh(new THREE.OctahedronGeometry(0.165, 0), emberGlow, { scale: [0.92, 1.12, 0.72], ink: false, castShadow: false });
    const coreInner = mesh(new THREE.OctahedronGeometry(0.085, 0), coreHot, { pos: [0, 0, 0.045], scale: [0.92, 1.12, 0.55], ink: false, castShadow: false });
    core.add(coreGem, coreInner);
    body.add(core);
    TOR(body, 0.245, 0.038, gold, [0, 0.43, 0.375], { ink: 1.065, radialSegments: 8, tubularSegments: 26 });
    TOR(body, 0.155, 0.018, goldDark, [0, 0.43, 0.405], { ink: 1.08, radialSegments: 6, tubularSegments: 22 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      CLAW(body, [[Math.cos(a) * 0.235, 0.43 + Math.sin(a) * 0.235, 0.385], [Math.cos(a) * 0.31, 0.43 + Math.sin(a) * 0.31, 0.405], [Math.cos(a) * 0.335, 0.43 + Math.sin(a) * 0.335, 0.455]], 0.03, gold, { tip: 0.1, segments: 6 });
    }
    parts.core = core;

    // High collar, gold rim and inner gorget.
    RING(body, 0.3, 0.225, 0.42, plateUp, [0, 0.98, -0.01], { thetaStart: 0.85, thetaLength: Math.PI * 2 - 1.7, seg: 24, scale: [1, 1, 0.95], ink: 1.05 });
    RING(body, 0.31, 0.3, 0.06, goldUp, [0, 1.19, -0.01], { thetaStart: 0.85, thetaLength: Math.PI * 2 - 1.7, seg: 24, scale: [1, 1, 0.95], ink: 1.065 });
    RING(body, 0.24, 0.2, 0.13, armor, [0, 0.84, 0.0], { thetaStart: 0.8, thetaLength: Math.PI * 2 - 1.6, seg: 22, scale: [1, 1, 0.9], ink: 1.06 });
    SPH(body, 0.125, dark, [0, 0.9, 0.035], { scale: [1, 0.9, 1], ink: 1.055 });

    // Layered pauldrons with gold bands, rivets and swept sun-ray claws.
    for (const side of [-1, 1]) {
      SPH(body, 0.28, plate, [side * 0.57, 0.86, 0], { scale: [1.15, 0.82, 1.0], ink: 1.04 });
      SPH(body, 0.2, armor, [side * 0.6, 0.955, 0], { scale: [1.05, 0.7, 0.95], ink: 1.055 });
      TOR(body, 0.275, 0.042, gold, [side * 0.595, 0.765, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.08, 1.02, 1], ink: 1.06, tubularSegments: 24 });
      TOR(body, 0.21, 0.034, goldDark, [side * 0.61, 0.915, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.1, 0.98, 1], ink: 1.075, tubularSegments: 22 });
      STUD_ARC(body, 4, 0.268, goldLight, 0.885, 0.19, side * 0.59, { r: 0.027, squashY: 0.74 });
      CLAW(body, [[side * 0.6, 0.96, 0], [side * 0.75, 1.12, -0.02], [side * 0.86, 1.31, -0.06], [side * 0.88, 1.48, -0.1]], 0.06, gold, { tip: 0.2, segments: 12 });
      CLAW(body, [[side * 0.53, 0.98, -0.1], [side * 0.61, 1.14, -0.16], [side * 0.65, 1.33, -0.24]], 0.048, gold, { tip: 0.17 });
      CLAW(body, [[side * 0.72, 0.9, 0.16], [side * 0.86, 1.0, 0.24], [side * 0.95, 1.15, 0.3]], 0.05, gold, { tip: 0.16 });
      CLAW(body, [[side * 0.46, 1.0, 0.08], [side * 0.5, 1.13, 0.15], [side * 0.52, 1.28, 0.2]], 0.038, goldDark, { tip: 0.14 });
      TOR(body, 0.078, 0.018, goldDark, [side * 0.735, 1.05, -0.04], { rot: [0.2, 0, -side * 0.9], ink: 1.09, tubularSegments: 16 });
    }

    // Crowned, antlered helm with a bone mask and a burning halo.
    const head = pivot(body, 0, 0.93, 0.07);
    parts.head = head;
    head.scale.setScalar(1.08);
    SPH(head, 0.205, plate, [0, 0.03, 0], { scale: [1, 1.12, 1], ink: 1.045 });
    SPH(head, 0.17, bone, [0, 0.0, 0.12], { scale: [0.9, 1.08, 0.6], ink: 1.05 });
    for (const side of [-1, 1]) {
      RB(head, 0.07, 0.19, 0.15, 0.03, plate, [side * 0.165, -0.01, 0.075], { rot: [0, side * 0.2, side * 0.04], ink: 1.055 });
      GEM(head, 0.046, emberGlow, [side * 0.077, 0.06, 0.228], { scale: [1.65, 0.58, 0.45], rot: [0, 0, side * 0.26], ink: false });
      RB(head, 0.095, 0.028, 0.035, 0.014, goldDark, [side * 0.077, 0.115, 0.205], { rot: [0, 0, side * 0.3], ink: 1.08 });
    }
    RING(head, 0.225, 0.235, 0.1, gold, [0, 0.175, 0.0], { seg: 22, open: false, ink: 1.055 });
    RING(head, 0.212, 0.212, 0.035, dark, [0, 0.135, 0.0], { seg: 22, open: false, ink: 1.075 });
    RB(head, 0.265, 0.04, 0.045, 0.016, gold, [0, 0.12, 0.195], { rot: [-0.2, 0, 0], ink: 1.07 });
    RB(head, 0.038, 0.13, 0.06, 0.018, gold, [0, 0.02, 0.205], { ink: 1.07 });
    RB(head, 0.15, 0.12, 0.065, 0.03, dark, [0, -0.1, 0.18], { ink: 1.07 });
    for (let i = 0; i < 4; i++) RB(head, 0.023, 0.09, 0.035, 0.01, bone, [-0.048 + i * 0.032, -0.095, 0.212], { ink: 1.1 });
    for (const side of [-1, 1]) {
      RB(head, 0.03, 0.1, 0.04, 0.012, gold, [side * 0.075, -0.1, 0.2], { rot: [0, 0, -side * 0.12], ink: 1.09 });
      // Antlers with two branches.
      CLAW(head, [[side * 0.17, 0.24, 0.0], [side * 0.3, 0.4, -0.03], [side * 0.4, 0.6, -0.06], [side * 0.385, 0.82, -0.1], [side * 0.32, 0.99, -0.14]], 0.052, bone, { tip: 0.16, segments: 16, radialSegments: 8 });
      CLAW(head, [[side * 0.34, 0.48, -0.02], [side * 0.49, 0.55, 0.02], [side * 0.585, 0.68, 0.07]], 0.036, bone, { tip: 0.11, segments: 10 });
      CLAW(head, [[side * 0.4, 0.71, -0.06], [side * 0.51, 0.8, -0.02], [side * 0.56, 0.93, 0.03]], 0.031, bone, { tip: 0.1, segments: 10 });
      TOR(head, 0.066, 0.017, goldDark, [side * 0.205, 0.29, -0.005], { rot: [0.2, 0, -side * 0.85], ink: 1.085, tubularSegments: 16 });
    }
    // Curved crown rays.
    for (let i = -3; i <= 3; i++) {
      const h = 0.34 + (3 - Math.abs(i)) * 0.08;
      CLAW(head, [[i * 0.061, 0.255, 0.015], [i * 0.078, 0.255 + h * 0.55, -0.005], [i * 0.095, 0.255 + h, -0.025]], 0.038, gold, { tip: 0.12, segments: 8, radialSegments: 6 });
      SPH(head, 0.042, goldGlow, [i * 0.061, 0.245, 0.035], { scale: [1, 1, 0.6], ink: false });
    }
    // Halo: twin rings, radial rays and a soft ember glow.
    const halo = new THREE.Group();
    halo.position.set(0, 0.54, -0.31);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 34), goldGlow);
    halo.add(haloRing);
    const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.014, 6, 30), goldGlow);
    halo.add(haloInner);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 6), goldGlow);
      ray.position.set(Math.cos(a) * 0.83, Math.sin(a) * 0.83, 0);
      ray.rotation.z = a + Math.PI / 2;
      halo.add(ray);
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), goldGlow);
      bead.position.set(Math.cos(a + Math.PI / 8) * 0.62, Math.sin(a + Math.PI / 8) * 0.62, 0);
      halo.add(bead);
    }
    const haloGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff8a3a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    haloGlow.scale.setScalar(2.1);
    haloGlow.position.z = -0.02;
    halo.add(haloGlow);
    head.add(halo);
    parts.halo = halo;

    // Sword arm with a gold-banded vambrace and a clawed gauntlet.
    const armR = pivot(body, 0.63, 0.84, 0.0);
    SPH(armR, 0.17, armor, [0, -0.02, 0]);
    LATHE(armR, [[0.12, -0.37], [0.15, -0.31], [0.16, -0.16], [0.15, -0.03]], armor, [0, 0, 0], { scale: [1, 1, 0.96], segments: 18, ink: 1.05 });
    SPH(armR, 0.135, plate, [0, -0.39, 0.025], { scale: [1, 0.96, 1.02], ink: 1.05 });
    CONE(armR, 0.06, 0.14, gold, [0, -0.39, 0.15], { rot: [1.3, 0, 0], seg: 9, ink: 1.08 });
    LATHE(armR, [[0.102, -0.68], [0.13, -0.61], [0.145, -0.48], [0.128, -0.38]], plate, [0, 0, 0.005], { scale: [1, 1, 0.96], segments: 18, ink: 1.045 });
    RING(armR, 0.138, 0.158, 0.22, gold, [0, -0.53, 0.008], { seg: 18, open: false, scale: [1, 1, 1.02], ink: 1.06 });
    RING(armR, 0.148, 0.15, 0.035, goldDark, [0, -0.63, 0.012], { seg: 18, open: false, ink: 1.08 });
    SPH(armR, 0.15, dark, [0, -0.77, 0.055], { scale: [0.96, 0.9, 1.05], ink: 1.05 });
    RB(armR, 0.2, 0.055, 0.17, 0.028, gold, [0, -0.72, 0.075], { rot: [0.2, 0, 0], ink: 1.065 });
    for (let i = 0; i < 4; i++) SPH(armR, 0.025, goldLight, [-0.07 + i * 0.047, -0.695, 0.16], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
    armR.rotation.x = -0.5;
    armR.rotation.z = -0.16;
    parts.armR = armR;
    parts.armBase.R = -0.5;
    parts.armZ.R = -0.16;

    const sword = pivot(armR, 0, -0.84, 0.07);
    // White-wrapped grip, fingers, gemmed pommel and sweeping quillons.
    RING(sword, 0.05, 0.058, 0.82, dark, [0, 0, 0.28], { rot: [Math.PI / 2, 0, 0], seg: 14, open: false, ink: 1.055 });
    for (let i = 0; i < 6; i++) TOR(sword, 0.056, 0.014, i % 2 ? goldDark : bone, [0, 0, -0.02 + i * 0.085], { ink: 1.09, radialSegments: 6, tubularSegments: 14 });
    for (let i = 0; i < 3; i++) TOR(sword, 0.064, 0.026, dark, [0, 0, 0.105 + i * 0.052], { arc: 4.8, rot: [0, 0, 0.65], ink: 1.09, radialSegments: 6, tubularSegments: 10 });
    RB(sword, 0.17, 0.05, 0.15, 0.025, gold, [0, -0.02, 0.045], { rot: [0.1, 0, 0], ink: 1.065 });
    SPH(sword, 0.09, gold, [0, 0, -0.16], { scale: [1, 0.86, 1.1], ink: 1.06 });
    GEM(sword, 0.06, emberGlow, [0, 0, -0.235], { scale: [1, 0.85, 0.7], ink: 1.08 });
    RB(sword, 0.24, 0.14, 0.2, 0.055, gold, [0, 0, 0.73], { ink: 1.05 });
    for (const side of [-1, 1]) {
      CLAW(sword, [[side * 0.1, 0, 0.73], [side * 0.32, 0.0, 0.72], [side * 0.5, -0.01, 0.78], [side * 0.6, 0.04, 0.92]], 0.055, gold, { tip: 0.15, segments: 12 });
      SPH(sword, 0.07, goldLight, [side * 0.6, 0.04, 0.92], { ink: 1.075 });
      GEM(sword, 0.045, emberGlow, [side * 0.12, 0, 0.845], { scale: [1, 1, 0.5], ink: false });
    }
    GEM(sword, 0.085, emberGlow, [0, 0.075, 0.73], { scale: [1, 0.55, 0.7], ink: 1.08 });
    GEM(sword, 0.085, emberGlow, [0, -0.075, 0.73], { scale: [1, 0.55, 0.7], ink: 1.08 });
    // Ember edge, steel body, dark fuller and gold runes.
    BLADE(sword, 2.12, 0.375, 0.02, emberGlow, [0, 0, 0.83], { taper: 0.5, ink: false, castShadow: false });
    BLADE(sword, 0.58, 0.235, 0.018, emberGlow, [0, 0, 2.95], { taper: 0.03, ink: false, castShadow: false });
    BLADE(sword, 2.12, 0.29, 0.08, blade, [0, 0, 0.835], { taper: 0.5, ink: 1.045 });
    BLADE(sword, 0.59, 0.175, 0.055, blade, [0, 0, 2.955], { taper: 0.03, ink: 1.05 });
    BLADE(sword, 1.78, 0.07, 0.09, bladeDark, [0, 0, 0.98], { taper: 0.42, ink: 1.09 });
    for (let i = 0; i < 5; i++) {
      const z = 1.25 + i * 0.32;
      for (const y of [0.048, -0.048]) GEM(sword, 0.036, gold, [0, y, z], { scale: [1.35, 0.3, 0.6], rot: [0, 0, Math.PI / 4], ink: 1.09 });
    }
    for (let i = 0; i < 4; i++) CONE(sword, 0.05, 0.2, gold, [0.155, 0, 1.36 + i * 0.42], { rot: [0, 0, -Math.PI / 2], seg: 8, ink: 1.075 });
    for (let i = 0; i < 3; i++) GEM(sword, 0.038, goldLight, [-0.148, 0, 1.58 + i * 0.42], { scale: [0.7, 1, 0.7], ink: 1.09 });

    // Claw arm: gold knuckle plate and four long gilded talons.
    const armL = pivot(body, -0.63, 0.84, 0.0);
    SPH(armL, 0.17, armor, [0, -0.02, 0]);
    LATHE(armL, [[0.12, -0.37], [0.15, -0.31], [0.16, -0.16], [0.15, -0.03]], armor, [0, 0, 0], { scale: [1, 1, 0.96], segments: 18, ink: 1.05 });
    SPH(armL, 0.135, plate, [0, -0.39, 0.025], { scale: [1, 0.96, 1.02], ink: 1.05 });
    CONE(armL, 0.06, 0.14, gold, [0, -0.39, 0.15], { rot: [1.3, 0, 0], seg: 9, ink: 1.08 });
    LATHE(armL, [[0.102, -0.68], [0.13, -0.61], [0.145, -0.48], [0.128, -0.38]], plate, [0, 0, 0.005], { scale: [1, 1, 0.96], segments: 18, ink: 1.045 });
    RING(armL, 0.138, 0.158, 0.22, gold, [0, -0.53, 0.008], { seg: 18, open: false, scale: [1, 1, 1.02], ink: 1.06 });
    SPH(armL, 0.15, dark, [0, -0.77, 0.055], { scale: [0.96, 0.9, 1.05], ink: 1.05 });
    RB(armL, 0.22, 0.06, 0.19, 0.03, gold, [0, -0.71, 0.08], { rot: [0.2, 0, 0], ink: 1.065 });
    for (let i = 0; i < 4; i++) SPH(armL, 0.028, goldLight, [-0.078 + i * 0.052, -0.685, 0.175], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
    for (let i = 0; i < 4; i++) {
      const x = -0.11 + i * 0.073;
      CLAW(armL, [[x, -0.82, 0.12], [x * 1.12, -0.9, 0.34], [x * 1.28, -0.86, 0.62], [x * 1.2, -0.74, 0.84]], 0.038, gold, { tip: 0.15, segments: 12 });
    }
    CLAW(armL, [[-0.13, -0.75, 0.1], [-0.23, -0.8, 0.26], [-0.28, -0.76, 0.46]], 0.034, gold, { tip: 0.13, segments: 10 });
    for (const side of [-1, 1]) SPH(armL, 0.04, emberGlow, [side * 0.05, -0.8, 0.13], { scale: [1, 1, 0.6], ink: false });
    armL.rotation.x = -0.25;
    armL.rotation.z = 0.2;
    parts.armL = armL;
    parts.armBase.L = -0.25;
    parts.armZ.L = 0.2;

    group.scale.setScalar(1.3);
  }

  if (kind === 'bomber') {
    // ------------------------------------------------------------------
    // Powder Penitent: a thin, bent runner under an oversized powder keg.
    // Red and yellow like the explosive barrels, with a lit fuse on top.
    // ------------------------------------------------------------------
    const skin = toon(0x8a6450);
    const rags = toon(0x4a3a30);
    const dark = toon(0x1f1a22);
    const iron = toon(0x4b454e);
    const keg = toon(0xc4231c);
    const band = toon(0xf0b21e);
    const bone = toon(0xdccaa9);
    const eyeMat = ember(0xffd23a);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.17, 0.98, 0);
      LATHE(leg, [[0.07, -0.46], [0.1, -0.3], [0.11, -0.1], [0.09, -0.03]], rags, [0, 0, 0]);
      SPH(leg, 0.085, skin, [0, -0.48, 0.03]);
      LATHE(leg, [[0.055, -0.86], [0.07, -0.76], [0.082, -0.62], [0.07, -0.5]], skin, [0, 0, 0]);
      TOR(leg, 0.075, 0.018, rags, [0, -0.72, 0], { rot: [Math.PI / 2, 0, 0] });
      RB(leg, 0.16, 0.11, 0.32, 0.05, dark, [0, -0.91, 0.08]);
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }

    const body = pivot(group, 0, 0.98, 0);
    parts.body = body;
    parts.bodyBaseY = 0.98;
    SPH(body, 0.19, rags, [0, 0.02, 0], { scale: [1.1, 0.75, 0.9] });
    LATHE(body, [[0.15, 0.06], [0.17, 0.22], [0.23, 0.42], [0.2, 0.56], [0.1, 0.62]], skin, [0, 0, 0.04], { scale: [1, 1, 0.8] });
    TOR(body, 0.21, 0.035, dark, [0, 0.36, 0.05], { rot: [0.1, 0, 0.6], scale: [1.05, 1.15, 0.85] });
    TOR(body, 0.21, 0.035, dark, [0, 0.36, 0.05], { rot: [0.1, 0, -0.6], scale: [1.05, 1.15, 0.85] });

    // The keg rides high on the back and shows above the head from the front.
    LATHE(body, [[0.001, 0.02], [0.3, 0.06], [0.4, 0.3], [0.42, 0.5], [0.4, 0.72], [0.3, 0.96], [0.001, 1.0]], keg, [0, 0.12, -0.38], { segments: 20 });
    for (const y of [0.36, 0.62, 0.88]) TOR(body, y === 0.62 ? 0.425 : 0.38, 0.045, y === 0.62 ? iron : band, [0, y, -0.38], { rot: [Math.PI / 2, 0, 0], tubularSegments: 24 });
    TUBE(body, [[0, 1.1, -0.38], [0.04, 1.22, -0.34], [0.12, 1.28, -0.3], [0.18, 1.25, -0.24]], 0.028, dark);
    const spark = pivot(body, 0.19, 1.25, -0.23);
    GEM(spark, 0.085, eyeMat, [0, 0, 0]);
    parts.core = spark;

    const head = pivot(body, 0, 0.7, 0.12);
    parts.head = head;
    SPH(head, 0.17, skin, [0, 0.04, 0], { scale: [0.95, 1.05, 1.0] });
    RB(head, 0.29, 0.07, 0.29, 0.03, rags, [0, 0.11, -0.01]);
    for (const side of [-1, 1]) GEM(head, 0.035, eyeMat, [side * 0.06, 0.04, 0.165], { scale: [1.2, 0.9, 0.5] });
    for (let i = 0; i < 4; i++) RB(head, 0.028, 0.055, 0.03, 0.01, bone, [-0.054 + i * 0.036, -0.065, 0.15]);

    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.27, 0.52, 0.05);
      arm.rotation.x = -0.5;
      arm.rotation.z = side * 0.22;
      SPH(arm, 0.085, skin, [0, -0.01, 0]);
      LATHE(arm, [[0.05, -0.3], [0.062, -0.2], [0.072, -0.05]], skin, [0, 0, 0]);
      SPH(arm, 0.062, rags, [0, -0.31, 0.01]);
      LATHE(arm, [[0.045, -0.56], [0.06, -0.46], [0.056, -0.33]], skin, [0, 0, 0.02]);
      TOR(arm, 0.06, 0.02, iron, [0, -0.5, 0.02], { rot: [Math.PI / 2, 0, 0] });
      SPH(arm, 0.07, skin, [0, -0.61, 0.03]);
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.5;
      parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.22;
    }
  }

  const model = { group, parts, flashMats, kind, height: ENEMY_INFO[kind].height };
  // Mark the head subtree so hitscan can detect headshots.
  const headMeshes = new Set();
  if (parts.head) parts.head.traverse((o) => { if (o.isMesh && !o.userData.outline) headMeshes.add(o); });
  model.headMeshes = headMeshes;
  return model;
}

// Parts that animateEnemy moves. Everything else is merged into its nearest one of these.
const JOINTS = ['body', 'head', 'legL', 'legR', 'armL', 'armR', 'gun', 'core', 'halo'];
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
  const merged = mergeStatic(model.group, anchors);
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
      parts: parts.map((p) => ({ ...p, head: model.headMeshes.has(p.mesh) })),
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

// Build every kind up front, so the first spawn of each does not stall a frame.
export function preloadEnemyModels() {
  Object.keys(ENEMY_INFO).forEach(template);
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
    const proxies = sources.map(({ mesh: source, matrix, head }) => {
      const proxy = new THREE.Mesh(source.geometry, source.material);
      proxy.matrix.copy(matrix);
      proxy.userData.head = head;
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
  const strideFreq = kind === 'husk' ? 6.5 : kind === 'herald' ? 6.0 : 9.5;
  const swingAmt = kind === 'herald' ? 0.4 : kind === 'husk' ? 0.5 : 0.72;
  const sw = Math.sin(time * strideFreq + phase) * swingAmt * move;
  if (p.legL) p.legL.rotation.x = sw;
  if (p.legR) p.legR.rotation.x = -sw;

  const bob = Math.abs(Math.sin(time * strideFreq + phase)) * (kind === 'husk' ? 0.06 : 0.04) * move;
  const float = kind === 'herald' ? Math.sin(time * 1.9 + phase) * 0.035 : 0;
  p.body.position.y = p.bodyBaseY + bob + float;

  let lean = kind === 'bomber' ? 0.14 + move * 0.16 : kind === 'stalker' ? 0.08 + move * 0.14 : kind === 'choirman' ? 0.04 + move * 0.06 : kind === 'herald' ? 0.03 : 0.06 + move * 0.08;
  const t = opts.attackT;
  let armLTarget = p.armBase.L ?? 0;
  let armRTarget = p.armBase.R ?? 0;

  if (kind === 'bomber') {
    armLTarget += Math.sin(time * strideFreq + phase) * 0.4 * move;
    armRTarget -= Math.sin(time * strideFreq + phase) * 0.4 * move;
    // The fuse spark flickers, and swells once it is lit.
    if (p.core) p.core.scale.setScalar(1 + Math.sin(time * (opts.lit ? 46 : 14) + phase) * 0.3 + (opts.lit ? 1.1 : 0));
  } else if (kind === 'stalker' || kind === 'husk') {
    armLTarget += Math.sin(time * strideFreq + phase) * 0.26 * move;
    armRTarget -= Math.sin(time * strideFreq + phase) * 0.26 * move;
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
  } else if (kind === 'choirman') {
    armLTarget += Math.sin(time * strideFreq + phase) * 0.25 * move;
    armRTarget += Math.sin(time * strideFreq + phase) * 0.07 * move;
    if (p.gun) p.gun.position.z = p.gunBaseZ - (opts.recoil || 0) * 0.1;
    lean -= (opts.recoil || 0) * 0.025;
  } else if (kind === 'herald') {
    armLTarget += Math.sin(time * 1.8 + phase) * 0.08;
    if (t !== undefined && t !== null) {
      const c = attackCurve(t, 0.5, 0.18, 0.32);
      if (c < 0) {
        armRTarget += c * 1.55;
        armLTarget += c * 0.7;
        lean += c * 0.18;
      } else {
        armRTarget = p.armBase.R - 1.55 + c * 1.95;
        armLTarget = p.armBase.L - 0.7 + c * 0.9;
        lean += c * 0.3;
      }
    }
    if (p.halo) p.halo.rotation.z += dt * 0.9;
    if (p.core) {
      const s = 1 + Math.sin(time * 6 + phase) * 0.13;
      p.core.scale.setScalar(s);
    }
  }

  if (p.armL) p.armL.rotation.x = damp(p.armL.rotation.x, armLTarget, 15, dt);
  if (p.armR) p.armR.rotation.x = damp(p.armR.rotation.x, armRTarget, 15, dt);
  p.body.rotation.x = damp(p.body.rotation.x, lean, 10, dt);
  const stagger = opts.stagger || 0;
  p.body.rotation.z = Math.sin(time * 48 + phase) * 0.13 * stagger;
  if (p.head) p.head.rotation.x = damp(p.head.rotation.x, kind === 'herald' ? -0.05 : 0.02, 5, dt);
}
