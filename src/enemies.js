import * as THREE from 'three';
import {
  toonMaterial, mesh, clamp, damp,
  roundedBoxMesh, capsuleMesh, sphereMesh, torusMesh, latheMesh, tubeMesh, bladeMesh,
} from './render.js';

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
  herald: {
    label: 'Herald of Ash', hp: 1350, speed: 2.45, damage: 14, radius: 1.25, height: 3.95,
    xp: 220, credits: [160, 260], lootChance: 1.0, lootLuck: 6, scale: 1.0, boss: true,
  },
};

// Creatures are built from soft primitives (rounded blocks, capsules, spheres, lathe
// profiles and swept tubes) so silhouettes read as sculpted bodies instead of stacked cubes.
// All models face +Z. Limb pivots sit at the joint so the animation code can swing them.
function buildModel(kind) {
  const group = new THREE.Group();
  const parts = { kind, armBase: {}, armZ: {} };
  const flashMats = [];
  const toon = (color, opts = {}) => {
    const m = toonMaterial(color, opts);
    flashMats.push(m);
    return m;
  };
  const cloth = (color) => toon(color, { side: THREE.DoubleSide });
  const glow = (color) => new THREE.MeshBasicMaterial({ color, fog: false });

  // Soft-geometry helpers. Every helper forwards rot / scale / ink to the mesh kit.
  const RB = (parent, w, h, d, r, mat, pos, opts = {}) => {
    const m = roundedBoxMesh(w, h, d, r, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.06 });
    parent.add(m);
    return m;
  };
  const CAP = (parent, r, len, mat, pos, opts = {}) => {
    const m = capsuleMesh(r, len, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.06 });
    parent.add(m);
    return m;
  };
  const SPH = (parent, r, mat, pos, opts = {}) => {
    const m = sphereMesh(r, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.06 });
    parent.add(m);
    return m;
  };
  const TOR = (parent, r, tube, mat, pos, opts = {}) => {
    const m = torusMesh(r, tube, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.06 });
    parent.add(m);
    return m;
  };
  const LATHE = (parent, pts, mat, pos, opts = {}) => {
    const m = latheMesh(pts, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.05, segments: opts.segments || 14 });
    parent.add(m);
    return m;
  };
  const TUBE = (parent, pts, rad, mat, pos = [0, 0, 0], opts = {}) => {
    const m = tubeMesh(pts, rad, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.12, segments: opts.segments || 8, radialSegments: opts.radialSegments || 5 });
    parent.add(m);
    return m;
  };
  const CONE = (parent, r, h, mat, pos, opts = {}) => {
    const m = mesh(new THREE.ConeGeometry(r, h, opts.seg || 9), mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.08 });
    parent.add(m);
    return m;
  };
  const BLADE = (parent, len, wide, thick, mat, pos, opts = {}) => {
    const m = bladeMesh(len, wide, thick, opts.taper ?? 0.62, mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.07 });
    parent.add(m);
    return m;
  };
  const GEM = (parent, r, mat, pos, opts = {}) => {
    const m = mesh(new THREE.OctahedronGeometry(r, 0), mat, { castShadow: opts.castShadow ?? false, ...opts, pos });
    parent.add(m);
    return m;
  };
  const RING = (parent, rTop, rBottom, h, mat, pos, opts = {}) => {
    const m = mesh(new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg || 12, 1, opts.open ?? true, opts.thetaStart ?? 0, opts.thetaLength ?? Math.PI * 2), mat, { castShadow: true, ...opts, pos, ink: opts.ink ?? 1.06 });
    parent.add(m);
    return m;
  };
  const pivot = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  // Fingers around a round grip: a short torus arc in the plane of the grip.
  const GRIP = (parent, r, tube, mat, pos, opts = {}) => TOR(parent, r, tube, mat, pos, { radialSegments: 5, tubularSegments: 8, arc: opts.arc ?? Math.PI * 1.45, ...opts });

  if (kind === 'stalker') {
    // Ash Stalker: lean hooded blade fiend. Light frame, wrapped limbs, patchwork spiked pauldrons.
    const pants = toon(0x2c2432);
    const wrap = toon(0x6a332e);
    const wrapLight = toon(0x84453c);
    const clothMain = toon(0x6b1c23);
    const clothDark = toon(0x47131a);
    const armor = toon(0x65443c);
    const armorLight = toon(0x7a5448);
    const bone = toon(0xd2bfa0);
    const bladeMat = toon(0xc9bcab);
    const dark = toon(0x201b25);
    const hoodUp = cloth(0x6b1c23);
    const eyeMat = glow(0xff8a2e);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.16, 0.98, 0);
      CAP(leg, 0.095, 0.32, pants, [0, -0.2, 0], { ink: 1.07 });
      SPH(leg, 0.09, wrap, [0, -0.45, 0.02], { scale: [1, 0.95, 1.05] });
      CAP(leg, 0.08, 0.3, pants, [0, -0.66, 0], { ink: 1.07 });
      for (const y of [-0.6, -0.76]) TOR(leg, 0.079, 0.016, wrapLight, [0, y, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.1 });
      RB(leg, 0.2, 0.13, 0.38, 0.06, dark, [0, -0.905, 0.09], { ink: 1.07 });
      SPH(leg, 0.07, dark, [0, -0.915, 0.28], { scale: [1.05, 0.8, 1.15] });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 0.98, 0);
    parts.body = body;
    parts.bodyBaseY = 0.98;

    // Hips, belt, sculpted tunic torso (the tunic sits inside the armor, so it has no ink hull).
    SPH(body, 0.21, pants, [0, 0.02, 0], { scale: [1.15, 0.72, 0.86] });
    LATHE(body, [[0.18, 0.06], [0.17, 0.16], [0.195, 0.3], [0.255, 0.46], [0.28, 0.56], [0.22, 0.65], [0.12, 0.7]], pants, [0, 0, 0], { scale: [1, 1, 0.74], segments: 12, ink: false });
    TOR(body, 0.185, 0.04, wrap, [0, 0.09, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.02, 0.86, 1], ink: 1.08 });
    // Leather cuirass shell, rib wrap and cloth sash.
    SPH(body, 0.31, armor, [0, 0.47, 0.06], { scale: [1.05, 0.8, 0.64], ink: 1.05 });
    SPH(body, 0.24, wrap, [0, 0.3, 0.075], { scale: [1.0, 0.62, 0.56], ink: 1.06 });
    SPH(body, 0.2, armorLight, [0.02, 0.58, 0.105], { scale: [0.9, 0.42, 0.52], ink: 1.07 });
    TOR(body, 0.265, 0.03, clothMain, [0, 0.42, 0], { rot: [0.12, 0, 0.7], scale: [1.0, 1.1, 0.78], ink: 1.08, radialSegments: 6, tubularSegments: 18 });
    // Tattered strips.
    RB(body, 0.2, 0.42, 0.045, 0.02, clothMain, [0.03, -0.15, 0.16], { rot: [0.12, 0, 0.03], ink: 1.07 });
    RB(body, 0.11, 0.3, 0.04, 0.018, clothDark, [-0.11, -0.09, 0.16], { rot: [0.1, 0, -0.06], ink: 1.08 });
    RB(body, 0.24, 0.36, 0.04, 0.02, clothDark, [0, -0.12, -0.155], { rot: [-0.14, 0, 0], ink: 1.07 });

    // Patchwork pauldrons with bone spikes (bigger on the sword-blade arm).
    SPH(body, 0.2, armor, [0.36, 0.65, 0], { scale: [1.12, 0.84, 1.0] });
    SPH(body, 0.14, wrap, [0.41, 0.72, 0], { scale: [1.15, 0.6, 1.02], ink: 1.07 });
    CONE(body, 0.07, 0.34, bone, [0.5, 0.86, 0], { rot: [0, 0, -0.62], seg: 8 });
    CONE(body, 0.06, 0.26, bone, [0.38, 0.9, 0.06], { rot: [0.2, 0, -0.22], seg: 8 });
    CONE(body, 0.055, 0.24, bone, [0.43, 0.86, -0.1], { rot: [-0.32, 0, -0.45], seg: 8 });
    SPH(body, 0.175, armor, [-0.35, 0.64, 0], { scale: [1.05, 0.8, 0.98] });
    SPH(body, 0.125, wrap, [-0.39, 0.69, 0], { scale: [1.1, 0.55, 1.0], ink: 1.07 });
    CONE(body, 0.055, 0.24, bone, [-0.45, 0.8, 0.02], { rot: [0.05, 0, 0.52], seg: 8 });
    CAP(body, 0.085, 0.08, dark, [0, 0.67, 0.02]);

    // Hooded head with a bone mask, slanted ember eyes and breather hoses.
    const head = pivot(body, 0, 0.76, 0.04);
    parts.head = head;
    SPH(head, 0.255, hoodUp, [0, 0.07, -0.02], { scale: [1.0, 1.06, 1.02], ink: 1.05 });
    CONE(head, 0.115, 0.5, hoodUp, [0, 0.3, -0.16], { rot: [-1.15, 0, 0], seg: 10, ink: 1.06 });
    TOR(head, 0.215, 0.05, clothDark, [0, 0.055, 0.125], { scale: [0.98, 1.08, 1.0], ink: 1.07 });
    SPH(head, 0.185, bone, [0, 0.045, 0.13], { scale: [0.95, 1.06, 0.62], ink: 1.055 });
    RB(head, 0.27, 0.055, 0.07, 0.025, dark, [0, 0.15, 0.235], { rot: [-0.15, 0, 0], ink: 1.08 });
    for (const side of [-1, 1]) {
      GEM(head, 0.05, eyeMat, [side * 0.078, 0.092, 0.262], { scale: [1.55, 0.62, 0.5], rot: [0, 0, side * 0.3], ink: false });
    }
    for (let i = 0; i < 3; i++) RB(head, 0.026, 0.12, 0.04, 0.012, dark, [-0.058 + i * 0.058, -0.03, 0.262], { ink: 1.1 });
    RB(head, 0.2, 0.045, 0.06, 0.02, dark, [0, -0.095, 0.24], { ink: 1.08 });
    for (const side of [-1, 1]) {
      TUBE(head, [[side * 0.13, 0.02, 0.15], [side * 0.2, -0.03, 0.12], [side * 0.225, -0.14, 0.16], [side * 0.2, -0.24, 0.22]], 0.026, dark, [0, 0, 0], { ink: 1.14, segments: 8 });
    }

    // Arms with twin curved blades.
    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.35, 0.64, 0);
      arm.rotation.x = -0.35;
      arm.rotation.z = side * 0.08;
      SPH(arm, 0.1, pants, [0, -0.03, 0]);
      CAP(arm, 0.08, 0.24, pants, [0, -0.2, 0], { ink: 1.07 });
      SPH(arm, 0.08, wrap, [0, -0.38, 0.015]);
      CAP(arm, 0.074, 0.24, wrap, [0, -0.52, 0.045], { ink: 1.07 });
      for (const y of [-0.46, -0.58]) TOR(arm, 0.074, 0.016, wrapLight, [0, y, 0.039], { rot: [Math.PI / 2, 0, 0], ink: 1.1 });
      SPH(arm, 0.09, dark, [0, -0.7, 0.07], { scale: [1.0, 0.88, 1.08] });
      const blades = pivot(arm, 0, -0.74, 0.15);
      RB(blades, 0.25, 0.11, 0.07, 0.03, dark, [0, 0, 0], { ink: 1.09 });
      RB(blades, 0.1, 0.13, 0.09, 0.03, clothMain, [0, -0.01, -0.05], { ink: 1.08 });
      const len = side < 0 ? 0.82 : 1.04;
      BLADE(blades, len, 0.15, 0.05, bladeMat, [0, 0.0, 0.045], { taper: 0.58, ink: 1.07 });
      BLADE(blades, len * 0.62, 0.11, 0.045, bladeMat, [0.02 * side, 0.0, 0.03], { rot: [0, 0.3 * side, 0], taper: 0.5, ink: 1.08 });
      RB(blades, 0.06, 0.07, 0.1, 0.02, bone, [0, 0.075, 0.0], { ink: 1.09 });
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.35;
      parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.08;
    }
  } else if (kind === 'choirman') {
    // Choir Gunner: greatcoat preacher with a slouch hat, goggle mask and a bandaged rifle.
    const coat = toon(0x473650);
    const coatLight = toon(0x63506c);
    const coatUp = cloth(0x473650);
    const collarUp = cloth(0x63506c);
    const trim = toon(0xa06a30);
    const clothMain = toon(0x812329);
    const bone = toon(0xd6c5a7);
    const dark = toon(0x241e2b);
    const gunMetal = toon(0x38323f);
    const eyeMat = glow(0xffc04f);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.15, 0.98, 0);
      CAP(leg, 0.1, 0.26, dark, [0, -0.19, 0]);
      SPH(leg, 0.092, coatLight, [0, -0.42, 0.015]);
      CAP(leg, 0.085, 0.26, coatLight, [0, -0.62, 0], { ink: 1.06 });
      TOR(leg, 0.1, 0.04, dark, [0, -0.7, 0.02], { rot: [Math.PI / 2, 0, 0], ink: 1.09 });
      RB(leg, 0.19, 0.15, 0.34, 0.06, dark, [0, -0.9, 0.06], { ink: 1.07 });
      SPH(leg, 0.08, dark, [0, -0.905, 0.21], { scale: [1.0, 0.8, 1.15] });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 0.98, 0);
    parts.body = body;
    parts.bodyBaseY = 0.98;

    // Open greatcoat skirt (gap at the front so the legs show), hem swinging with the body.
    RING(body, 0.285, 0.5, 0.62, coatUp, [0, -0.23, 0], { thetaStart: 0.6, thetaLength: Math.PI * 2 - 1.2, seg: 16, scale: [1, 1, 0.84], ink: 1.045 });
    RB(body, 0.1, 0.6, 0.05, 0.025, coatLight, [0.135, 0.12, 0.195], { rot: [0.1, 0, 0.12], ink: 1.07 });
    RB(body, 0.1, 0.6, 0.05, 0.025, coatLight, [-0.135, 0.12, 0.195], { rot: [0.1, 0, -0.12], ink: 1.07 });
    // Torso and waistcoat.
    LATHE(body, [[0.21, 0.02], [0.235, 0.15], [0.27, 0.34], [0.3, 0.52], [0.275, 0.62], [0.15, 0.69]], coat, [0, 0, 0], { scale: [1, 1, 0.76], segments: 12, ink: 1.05 });
    RB(body, 0.15, 0.52, 0.05, 0.025, clothMain, [0, 0.34, 0.195], { rot: [0.07, 0, 0], ink: 1.07 });
    TOR(body, 0.225, 0.05, dark, [0, 0.085, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.04, 0.84, 1], ink: 1.07 });
    RB(body, 0.11, 0.11, 0.06, 0.02, trim, [0, 0.085, 0.19], { rot: [0, 0, Math.PI / 4], ink: 1.08 });
    // Bandolier with shells.
    TOR(body, 0.29, 0.036, trim, [0, 0.4, 0], { rot: [0.12, 0, 0.62], scale: [1, 1.18, 0.8], ink: 1.08, radialSegments: 6, tubularSegments: 20 });
    for (let i = 0; i < 4; i++) {
      RING(body, 0.03, 0.03, 0.11, trim, [-0.15 + i * 0.085, 0.56 - i * 0.105, 0.225 - i * 0.012], { rot: [0.1, 0, 0.12], seg: 6, open: false, ink: 1.1 });
    }
    // Backpack and bedroll.
    RB(body, 0.3, 0.34, 0.15, 0.055, dark, [0, 0.42, -0.325], { ink: 1.06 });
    CAP(body, 0.1, 0.3, clothMain, [0, 0.47, -0.36], { rot: [0, 0, Math.PI / 2], ink: 1.07 });
    for (const x of [-0.12, 0.12]) TOR(body, 0.105, 0.02, trim, [x, 0.47, -0.36], { rot: [0, Math.PI / 2, 0], ink: 1.1 });
    // Rolled shoulders, epaulettes and small bone horns.
    for (const side of [-1, 1]) {
      SPH(body, 0.165, coatLight, [side * 0.36, 0.62, 0], { scale: [1.15, 0.8, 1.0], ink: 1.06 });
      SPH(body, 0.19, trim, [side * 0.39, 0.69, 0], { scale: [1.12, 0.6, 1.05], ink: 1.06 });
      CONE(body, 0.06, 0.24, bone, [side * 0.45, 0.85, 0], { rot: [0, 0, -side * 0.45], seg: 8, ink: 1.08 });
      CONE(body, 0.05, 0.18, bone, [side * 0.35, 0.85, -0.08], { rot: [-0.2, 0, -side * 0.2], seg: 8, ink: 1.08 });
    }
    // High storm collar behind the neck.
    RING(body, 0.215, 0.175, 0.2, collarUp, [0, 0.72, -0.01], { thetaStart: 0.95, thetaLength: Math.PI * 2 - 1.9, seg: 16, scale: [1, 1, 0.95], ink: 1.07 });
    CAP(body, 0.085, 0.06, dark, [0, 0.7, 0.01]);

    // Head: slouch hat, bone mask, brass goggles and cheek filters.
    const head = pivot(body, 0, 0.86, 0.02);
    parts.head = head;
    SPH(head, 0.185, coat, [0, 0.03, 0.01], { scale: [1, 1.05, 1], ink: 1.055 });
    LATHE(head, [[0.001, 0.0], [0.37, 0.005], [0.385, 0.025], [0.31, 0.048], [0.001, 0.048]], coat, [0, 0.2, 0.01], { rot: [-0.08, 0, 0.04], segments: 18, ink: 1.05 });
    LATHE(head, [[0.2, 0], [0.215, 0.07], [0.195, 0.15], [0.13, 0.23], [0.05, 0.27]], coatLight, [0, 0.215, 0.0], { segments: 14, ink: 1.055 });
    TOR(head, 0.212, 0.03, trim, [0, 0.26, 0.0], { rot: [Math.PI / 2, 0, 0], ink: 1.08 });
    SPH(head, 0.185, bone, [0, 0.035, 0.12], { scale: [0.93, 1.03, 0.62], ink: 1.055 });
    RB(head, 0.3, 0.05, 0.09, 0.03, coatLight, [0, 0.145, 0.17], { rot: [-0.2, 0, 0], ink: 1.07 });
    for (const side of [-1, 1]) {
      RING(head, 0.068, 0.062, 0.06, dark, [side * 0.078, 0.075, 0.255], { rot: [Math.PI / 2 - 0.05, 0, 0], seg: 10, open: false, ink: 1.08 });
      RING(head, 0.042, 0.042, 0.02, eyeMat, [side * 0.078, 0.075, 0.288], { rot: [Math.PI / 2, 0, 0], seg: 10, open: false, ink: false });
      RING(head, 0.055, 0.062, 0.14, dark, [side * 0.125, -0.075, 0.235], { rot: [Math.PI / 2, 0, side * 0.38], seg: 8, open: false, ink: 1.08 });
      RING(head, 0.06, 0.055, 0.035, trim, [side * 0.152, -0.086, 0.298], { rot: [Math.PI / 2, 0, side * 0.38], seg: 8, open: false, ink: 1.09 });
    }
    RB(head, 0.05, 0.12, 0.06, 0.02, dark, [0, 0.005, 0.26], { rot: [0.15, 0, 0], ink: 1.08 });

    // Left arm swings, right arm supports the rifle.
    const armL = pivot(body, -0.37, 0.64, 0);
    SPH(armL, 0.115, coat, [0, -0.02, 0]);
    CAP(armL, 0.09, 0.2, coat, [0, -0.19, 0]);
    SPH(armL, 0.09, coatLight, [0, -0.36, 0.012]);
    CAP(armL, 0.085, 0.2, coat, [0, -0.48, 0.05], { ink: 1.06 });
    RING(armL, 0.105, 0.09, 0.1, trim, [0, -0.62, 0.085], { rot: [-0.15, 0, 0], seg: 10, open: false, ink: 1.07 });
    SPH(armL, 0.095, dark, [0, -0.7, 0.115], { scale: [0.95, 0.9, 1.08] });
    armL.rotation.x = -0.55;
    parts.armL = armL;
    parts.armBase.L = -0.55;

    const armR = pivot(body, 0.37, 0.64, 0.02);
    SPH(armR, 0.115, coat, [0, -0.02, 0]);
    CAP(armR, 0.09, 0.2, coat, [0, -0.19, 0]);
    SPH(armR, 0.09, coatLight, [0, -0.36, 0.012]);
    CAP(armR, 0.085, 0.2, coat, [0, -0.48, 0.05], { ink: 1.06 });
    RING(armR, 0.105, 0.09, 0.1, trim, [0, -0.62, 0.085], { rot: [-0.15, 0, 0], seg: 10, open: false, ink: 1.07 });
    SPH(armR, 0.095, dark, [0, -0.7, 0.115], { scale: [0.95, 0.9, 1.08] });
    armR.rotation.x = -1.05;
    armR.rotation.z = -0.2;
    parts.armR = armR;
    parts.armBase.R = -1.05;
    parts.armZ.R = -0.2;

    // Rifle held at chest height, pointing forward (+Z).
    const gun = pivot(body, 0.35, 0.5, 0.3);
    parts.gun = gun;
    parts.gunBaseZ = 0.3;
    RB(gun, 0.12, 0.17, 0.6, 0.035, gunMetal, [0, 0, 0.24]);
    RB(gun, 0.06, 0.05, 0.34, 0.02, dark, [0, 0.1, 0.3], { ink: 1.08 });
    RB(gun, 0.028, 0.035, 0.11, 0.012, glow(0xffa03a), [0, 0.128, 0.42], { ink: false, castShadow: false });
    RB(gun, 0.095, 0.145, 0.38, 0.04, coatLight, [0, -0.04, -0.23], { rot: [0.08, 0, 0], ink: 1.06 });
    RB(gun, 0.105, 0.035, 0.13, 0.012, clothMain, [0, -0.04, -0.2], { rot: [0.08, 0, 0], ink: 1.09 });
    RB(gun, 0.115, 0.19, 0.06, 0.03, dark, [0, -0.075, -0.43], { rot: [0.08, 0, 0], ink: 1.07 });
    RING(gun, 0.036, 0.04, 0.5, dark, [0, 0.03, 0.76], { rot: [Math.PI / 2, 0, 0], seg: 10, open: false, ink: 1.07 });
    RB(gun, 0.095, 0.1, 0.3, 0.035, trim, [0, 0.0, 0.52]);
    for (const z of [0.6, 0.7, 0.8]) TOR(gun, 0.045, 0.016, trim, [0, 0.03, z], { ink: 1.1 });
    CONE(gun, 0.022, 0.09, dark, [0, 0.088, 0.86], { seg: 6, ink: 1.1 });
    RB(gun, 0.075, 0.27, 0.11, 0.03, dark, [0, -0.19, 0.15], { rot: [0.28, 0, 0], ink: 1.07 });
    RB(gun, 0.078, 0.2, 0.095, 0.03, dark, [0, -0.16, -0.08], { rot: [-0.32, 0, 0], ink: 1.07 });
    RB(gun, 0.02, 0.02, 0.14, 0.008, dark, [0, -0.095, 0.01], { ink: 1.1 });
    SPH(gun, 0.035, trim, [0.07, 0.02, 0.3], { ink: 1.09 });
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.03, 1.0);
    gun.add(muzzle);
    parts.muzzle = muzzle;
  } else if (kind === 'husk') {
    // Bone Husk: hunched brute in hide, iron and bone. Heavy shoulders, curved horns, a maul.
    const hide = toon(0x5e3c33);
    const armor = toon(0x84604a);
    const dark = toon(0x2a212b);
    const iron = toon(0x433c48);
    const wrap = toon(0xa36d36);
    const bone = toon(0xd4bd99);
    const clothMain = toon(0x7a1f25);
    const eyeMat = glow(0xff5a2a);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.31, 0.92, 0);
      CAP(leg, 0.2, 0.24, dark, [0, -0.2, 0], { ink: 1.055 });
      SPH(leg, 0.19, hide, [0, -0.45, 0.03], { scale: [1, 0.95, 1.05] });
      CAP(leg, 0.165, 0.26, armor, [0, -0.65, 0], { ink: 1.05 });
      SPH(leg, 0.17, iron, [0, -0.44, 0.12], { scale: [1.05, 0.95, 0.7], ink: 1.07 });
      TOR(leg, 0.2, 0.05, wrap, [0, -0.58, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.07 });
      RB(leg, 0.4, 0.24, 0.62, 0.095, iron, [0, -0.86, 0.1], { ink: 1.055 });
      SPH(leg, 0.17, iron, [0, -0.88, 0.32], { scale: [1.05, 0.75, 1.0], ink: 1.06 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 0.92, 0);
    parts.body = body;
    parts.bodyBaseY = 0.92;

    SPH(body, 0.4, dark, [0, 0.05, 0], { scale: [1.25, 0.72, 0.86], ink: 1.05 });
    TOR(body, 0.42, 0.075, wrap, [0, 0.13, 0.02], { rot: [Math.PI / 2, 0, 0], scale: [1.06, 0.82, 1], ink: 1.06 });
    // Barrel chest sculpted with a lathe, then layered with plate and straps.
    LATHE(body, [[0.34, 0.08], [0.4, 0.2], [0.5, 0.42], [0.57, 0.66], [0.55, 0.82], [0.37, 0.95], [0.2, 1.0]], hide, [0, 0, 0], { scale: [1, 1, 0.74], segments: 14, ink: 1.035 });
    SPH(body, 0.44, armor, [0, 0.3, 0.09], { scale: [1.02, 0.62, 0.62], ink: 1.05 });
    for (const side of [-1, 1]) RB(body, 0.36, 0.44, 0.13, 0.06, armor, [side * 0.2, 0.58, 0.36], { rot: [0.1, -side * 0.12, -side * 0.22], ink: 1.055 });
    RB(body, 0.14, 0.72, 0.14, 0.05, dark, [0, 0.48, 0.42], { rot: [0.1, 0, 0.32], ink: 1.07 });
    RB(body, 0.3, 0.5, 0.06, 0.03, clothMain, [0, -0.14, 0.3], { rot: [0.14, 0, 0], ink: 1.07 });
    RB(body, 0.17, 0.32, 0.055, 0.025, clothMain, [0.09, -0.25, 0.325], { rot: [0.16, 0, 0.05], ink: 1.08 });
    TOR(body, 0.26, 0.085, dark, [0, 0.95, 0.03], { rot: [Math.PI / 2, 0, 0], scale: [1.05, 0.85, 1], ink: 1.06 });
    // Spine spikes down the back.
    const spineY = [0.82, 0.63, 0.44, 0.25];
    const spineZ = [-0.4, -0.41, -0.36, -0.28];
    for (let i = 0; i < 4; i++) CONE(body, 0.115 - i * 0.012, 0.46 - i * 0.03, bone, [0, spineY[i], spineZ[i]], { rot: [-0.72, 0, 0], seg: 8, ink: 1.075 });

    // Boulder shoulders.
    for (const side of [-1, 1]) {
      SPH(body, 0.35, hide, [side * 0.72, 0.86, 0], { scale: [1.05, 0.95, 1.0], ink: 1.04 });
      SPH(body, 0.375, armor, [side * 0.74, 0.94, 0], { scale: [1.08, 0.82, 1.02], ink: 1.04 });
      TOR(body, 0.32, 0.055, wrap, [side * 0.74, 0.79, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.02, 0.95, 1], ink: 1.07 });
      CONE(body, 0.12, 0.52, bone, [side * 0.94, 1.2, 0], { rot: [0, 0, -side * 0.55], seg: 8, ink: 1.07 });
      CONE(body, 0.09, 0.36, bone, [side * 0.66, 1.26, -0.12], { rot: [-0.25, 0, -side * 0.2], seg: 8, ink: 1.07 });
      CONE(body, 0.08, 0.3, bone, [side * 0.92, 1.04, 0.2], { rot: [0.4, 0, -side * 0.65], seg: 8, ink: 1.08 });
    }
    CAP(body, 0.16, 0.06, hide, [0, 0.97, 0.14]);

    // Skull under an iron cap, with curved bone horns and a tusked jaw.
    const head = pivot(body, 0, 0.96, 0.3);
    parts.head = head;
    SPH(head, 0.255, hide, [0, 0.03, 0.03], { scale: [1.0, 1.02, 1.0], ink: 1.05 });
    SPH(head, 0.215, bone, [0, 0.0, 0.135], { scale: [0.95, 1.02, 0.62], ink: 1.055 });
    SPH(head, 0.27, iron, [0, 0.13, 0.02], { scale: [1.1, 0.72, 1.1], ink: 1.055 });
    TOR(head, 0.272, 0.055, iron, [0, 0.1, 0.02], { rot: [Math.PI / 2, 0, 0], scale: [1.08, 1.08, 1], ink: 1.06 });
    RB(head, 0.3, 0.06, 0.08, 0.03, iron, [0, 0.15, 0.235], { rot: [0.2, 0, 0], ink: 1.075 });
    for (const side of [-1, 1]) GEM(head, 0.05, eyeMat, [side * 0.085, 0.05, 0.295], { scale: [1.55, 0.68, 0.5], rot: [0, 0, side * 0.28], ink: false });
    RB(head, 0.24, 0.1, 0.17, 0.04, dark, [0, -0.12, 0.225], { rot: [0.05, 0, 0], ink: 1.07 });
    for (const side of [-1, 1]) {
      CONE(head, 0.045, 0.2, bone, [side * 0.105, -0.07, 0.3], { rot: [-0.3, 0, -side * 0.25], seg: 7, ink: 1.09 });
      TUBE(head, [[side * 0.15, 0.2, 0.03], [side * 0.29, 0.32, 0.01], [side * 0.4, 0.46, -0.03], [side * 0.44, 0.64, -0.09]], 0.075, bone, [0, 0, 0], { segments: 8, radialSegments: 6, ink: 1.075 });
      CONE(head, 0.06, 0.22, bone, [side * 0.455, 0.73, -0.115], { rot: [-0.15, 0, -side * 0.22], seg: 8, ink: 1.08 });
    }

    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.76, 0.86, 0);
      arm.rotation.x = -0.35;
      arm.rotation.z = side * 0.12;
      SPH(arm, 0.24, hide, [0, -0.02, 0], { ink: 1.045 });
      CAP(arm, 0.2, 0.22, hide, [0, -0.26, 0], { ink: 1.045 });
      SPH(arm, 0.19, armor, [0, -0.5, 0.02], { ink: 1.05 });
      CAP(arm, 0.185, 0.2, armor, [0, -0.66, 0.04], { ink: 1.045 });
      RING(arm, 0.2, 0.24, 0.34, iron, [0, -0.7, 0.05], { scale: [1, 1, 1.04], seg: 12, ink: 1.05 });
      TOR(arm, 0.215, 0.04, wrap, [0, -0.55, 0.04], { rot: [Math.PI / 2, 0, 0], ink: 1.08 });
      SPH(arm, 0.2, dark, [0, -0.94, 0.07], { scale: [1.0, 0.9, 1.05], ink: 1.05 });
      if (side === 1) {
        // The maul: wrapped haft and a banded iron head with bone spikes.
        const maul = pivot(arm, 0, -0.96, 0.28);
        CAP(maul, 0.06, 1.05, dark, [0, 0, 0.5], { rot: [Math.PI / 2, 0, 0], ink: 1.065 });
        for (const z of [0.02, 0.1, 0.18]) TOR(maul, 0.075, 0.028, wrap, [0, 0, z], { ink: 1.1 });
        RB(maul, 0.56, 0.44, 0.52, 0.1, iron, [0, 0, 1.32], { ink: 1.045 });
        RB(maul, 0.6, 0.13, 0.56, 0.055, wrap, [0, 0, 1.32], { ink: 1.06 });
        for (const s of [-1, 1]) CONE(maul, 0.125, 0.36, bone, [s * 0.45, 0, 1.32], { rot: [0, 0, -s * Math.PI / 2], seg: 8, ink: 1.08 });
        CONE(maul, 0.1, 0.32, bone, [0, 0.26, 1.18], { rot: [-0.12, 0, 0], seg: 8, ink: 1.08 });
        CONE(maul, 0.1, 0.32, bone, [0, 0.26, 1.46], { rot: [0.12, 0, 0], seg: 8, ink: 1.08 });
        parts.maul = maul;
      }
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.35;
      parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.12;
    }
  } else {
    // Herald of Ash: the boss. Long crimson robe, layered gold plate, crowned helm,
    // curved antlers, a halo ring, a burning core and a greatsword with ember edges.
    const armor = toon(0x37232f);
    const plate = toon(0x63323a);
    const plateUp = cloth(0x63323a);
    const gold = toon(0xc58f38);
    const goldUp = cloth(0xc58f38);
    const crimson = toon(0x71191f);
    const crimsonUp = cloth(0x71191f);
    const dark = toon(0x1d1721);
    const bone = toon(0xe0c590);
    const blade = toon(0xc9bec4);
    const emberGlow = glow(0xff7d26);
    const goldGlow = glow(0xffc55a);

    // Robe skirt with a gold hem, plus a flared front tabard that hangs in front of the robe.
    LATHE(group, [[0.8, 0.0], [0.745, 0.16], [0.67, 0.5], [0.585, 0.9], [0.5, 1.1]], crimsonUp, [0, 0, 0], { segments: 16, ink: 1.035 });
    TOR(group, 0.79, 0.045, gold, [0, 0.04, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.045 });
    const tabard = pivot(group, 0, 0.98, 0.6);
    tabard.rotation.x = -0.26;
    RB(tabard, 0.34, 0.96, 0.07, 0.03, plate, [0, -0.44, 0.02], { ink: 1.05 });
    for (const side of [-1, 1]) RB(tabard, 0.05, 0.94, 0.06, 0.02, gold, [side * 0.185, -0.445, 0.028], { ink: 1.07 });
    RB(tabard, 0.15, 0.15, 0.07, 0.03, gold, [0, -0.24, 0.06], { rot: [0, 0, Math.PI / 4], ink: 1.06 });
    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.25, 1.0, 0);
      CAP(leg, 0.15, 0.24, dark, [0, -0.22, 0], { ink: 1.055 });
      SPH(leg, 0.14, plate, [0, -0.44, 0.03]);
      CAP(leg, 0.135, 0.24, plate, [0, -0.65, 0], { ink: 1.05 });
      TOR(leg, 0.15, 0.035, gold, [0, -0.44, 0.03], { rot: [Math.PI / 2, 0, 0], ink: 1.08 });
      RB(leg, 0.34, 0.24, 0.5, 0.085, armor, [0, -0.88, 0.08], { ink: 1.05 });
      SPH(leg, 0.135, plate, [0, -0.9, 0.3], { scale: [1.05, 0.78, 1.0], ink: 1.06 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 1.02, 0);
    parts.body = body;
    parts.bodyBaseY = 1.02;

    // Draped cloak behind the shoulders.
    RING(body, 0.6, 0.95, 1.5, crimsonUp, [0, 0.0, -0.02], { thetaStart: Math.PI - 1.3, thetaLength: 2.6, seg: 18, scale: [1, 1, 0.78], rot: [0.06, 0, 0], ink: 1.04 });
    for (const side of [-1, 1]) RB(body, 0.16, 0.08, 0.1, 0.03, gold, [side * 0.4, 0.74, 0.02], { rot: [0, -side * 0.5, -side * 0.15], ink: 1.07 });
    // Cuirass, breastplate and gold chevrons.
    LATHE(body, [[0.38, 0.02], [0.44, 0.2], [0.5, 0.5], [0.52, 0.68], [0.42, 0.82], [0.26, 0.9]], armor, [0, 0, 0], { scale: [1, 1, 0.74], segments: 14, ink: 1.04 });
    SPH(body, 0.4, plate, [0, 0.52, 0.135], { scale: [1.02, 0.82, 0.62], ink: 1.045 });
    RB(body, 0.11, 0.5, 0.07, 0.03, gold, [-0.17, 0.5, 0.355], { rot: [0.06, 0, 0.42], ink: 1.07 });
    RB(body, 0.11, 0.5, 0.07, 0.03, gold, [0.17, 0.5, 0.355], { rot: [0.06, 0, -0.42], ink: 1.07 });
    TOR(body, 0.42, 0.065, gold, [0, 0.065, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.04, 0.78, 1], ink: 1.06 });
    RB(body, 0.17, 0.17, 0.07, 0.03, dark, [0, 0.065, 0.335], { rot: [0, 0, Math.PI / 4], ink: 1.07 });
    // Gold-rimmed hip tassets layered over the robe.
    for (const side of [-1, 1]) {
      SPH(body, 0.24, plate, [side * 0.46, -0.14, 0.1], { scale: [0.8, 1.25, 0.55], rot: [0, 0, side * 0.2], ink: 1.05 });
      SPH(body, 0.25, gold, [side * 0.475, -0.4, 0.1], { scale: [0.78, 0.28, 0.54], rot: [0, 0, side * 0.2], ink: 1.07 });
    }
    // Burning core in a gold ring.
    const core = mesh(new THREE.OctahedronGeometry(0.17, 0), emberGlow, { pos: [0, 0.43, 0.4], ink: false, castShadow: false });
    body.add(core);
    TOR(body, 0.25, 0.045, gold, [0, 0.43, 0.385], { ink: 1.08, radialSegments: 6, tubularSegments: 20 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      CONE(body, 0.035, 0.14, gold, [Math.cos(a) * 0.26, 0.43 + Math.sin(a) * 0.26, 0.38], { rot: [0, 0, -a + Math.PI / 2], seg: 6, ink: 1.1 });
    }
    parts.core = core;
    // High collar with gold rim.
    RING(body, 0.28, 0.21, 0.44, plateUp, [0, 0.94, 0.0], { thetaStart: 0.85, thetaLength: Math.PI * 2 - 1.7, seg: 16, scale: [1, 1, 0.95], ink: 1.055 });
    RING(body, 0.29, 0.28, 0.07, goldUp, [0, 1.15, 0.0], { thetaStart: 0.85, thetaLength: Math.PI * 2 - 1.7, seg: 16, scale: [1, 1, 0.95], ink: 1.07 });
    // Layered pauldrons with gold bands and spikes.
    for (const side of [-1, 1]) {
      SPH(body, 0.3, plate, [side * 0.62, 0.9, 0], { scale: [1.14, 0.84, 1.0], ink: 1.045 });
      SPH(body, 0.2, armor, [side * 0.66, 0.99, 0.02], { scale: [1.05, 0.72, 0.94], ink: 1.06 });
      TOR(body, 0.285, 0.045, gold, [side * 0.645, 0.785, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.08, 1.02, 1], ink: 1.065 });
      CONE(body, 0.11, 0.52, gold, [side * 0.82, 1.2, 0], { rot: [0, 0, -side * 0.55], seg: 9, ink: 1.07 });
      CONE(body, 0.09, 0.4, gold, [side * 0.6, 1.26, -0.1], { rot: [-0.18, 0, -side * 0.25], seg: 9, ink: 1.07 });
      CONE(body, 0.07, 0.3, dark, [side * 0.84, 1.0, 0.18], { rot: [0.3, 0, -side * 0.5], seg: 8, ink: 1.08 });
    }
    CAP(body, 0.13, 0.06, dark, [0, 0.9, 0.05]);

    // Head: crowned helm, bone mask, curved antlers and the halo.
    const head = pivot(body, 0, 0.94, 0.08);
    parts.head = head;
    head.scale.setScalar(1.12);
    SPH(head, 0.21, plate, [0, 0.02, 0], { scale: [1.0, 1.1, 1.0], ink: 1.05 });
    SPH(head, 0.175, bone, [0, -0.01, 0.125], { scale: [0.95, 1.1, 0.62], ink: 1.055 });
    RING(head, 0.225, 0.235, 0.1, gold, [0, 0.175, 0.0], { seg: 14, open: false, ink: 1.06 });
    for (const side of [-1, 1]) GEM(head, 0.05, emberGlow, [side * 0.09, 0.055, 0.228], { scale: [1.7, 0.6, 0.5], rot: [0, 0, side * 0.28], ink: false });
    RB(head, 0.15, 0.16, 0.05, 0.02, dark, [0, -0.115, 0.2], { ink: 1.09 });
    for (let i = 0; i < 3; i++) RB(head, 0.024, 0.13, 0.035, 0.01, bone, [-0.045 + i * 0.045, -0.115, 0.22], { ink: 1.1 });
    for (let i = -2; i <= 2; i++) {
      CONE(head, 0.07, 0.34 + (2 - Math.abs(i)) * 0.1, gold, [i * 0.13, 0.44 + (2 - Math.abs(i)) * 0.04, 0.02], { seg: 9, ink: 1.075 });
    }
    for (const side of [-1, 1]) {
      TUBE(head, [[side * 0.19, 0.24, 0.0], [side * 0.33, 0.4, -0.02], [side * 0.42, 0.62, -0.05], [side * 0.4, 0.84, -0.09], [side * 0.33, 1.0, -0.13]], 0.058, bone, [0, 0, 0], { segments: 9, radialSegments: 6, ink: 1.075 });
      TUBE(head, [[side * 0.35, 0.5, -0.03], [side * 0.5, 0.57, 0.0], [side * 0.59, 0.7, 0.04]], 0.042, bone, [0, 0, 0], { segments: 6, radialSegments: 5, ink: 1.11 });
      TUBE(head, [[side * 0.42, 0.68, -0.06], [side * 0.54, 0.8, -0.03], [side * 0.58, 0.95, 0.0]], 0.036, bone, [0, 0, 0], { segments: 6, radialSegments: 5, ink: 1.12 });
    }
    const halo = new THREE.Group();
    halo.position.set(0, 0.56, -0.3);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 6, 26), goldGlow);
    halo.add(haloRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 5), goldGlow);
      ray.position.set(Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0);
      ray.rotation.z = a + Math.PI / 2;
      halo.add(ray);
    }
    head.add(halo);
    parts.halo = halo;

    // Sword arm.
    const armR = pivot(body, 0.66, 0.86, 0.0);
    SPH(armR, 0.17, armor, [0, -0.02, 0]);
    CAP(armR, 0.135, 0.18, armor, [0, -0.2, 0], { ink: 1.055 });
    SPH(armR, 0.135, plate, [0, -0.4, 0.02]);
    CAP(armR, 0.125, 0.18, plate, [0, -0.56, 0.04], { ink: 1.05 });
    TOR(armR, 0.14, 0.038, gold, [0, -0.44, 0.03], { rot: [Math.PI / 2, 0, 0], ink: 1.08 });
    SPH(armR, 0.155, dark, [0, -0.78, 0.06], { scale: [0.95, 0.9, 1.05], ink: 1.05 });
    armR.rotation.x = -0.5;
    armR.rotation.z = -0.16;
    parts.armR = armR;
    parts.armBase.R = -0.5;
    parts.armZ.R = -0.16;
    const sword = pivot(armR, 0, -0.86, 0.08);
    CAP(sword, 0.055, 0.86, dark, [0, 0, 0.38], { rot: [Math.PI / 2, 0, 0], ink: 1.07 });
    SPH(sword, 0.085, gold, [0, 0, -0.12]);
    RB(sword, 0.8, 0.13, 0.17, 0.055, gold, [0, 0, 0.95], { ink: 1.055 });
    for (const side of [-1, 1]) SPH(sword, 0.085, gold, [side * 0.42, 0, 0.95]);
    BLADE(sword, 2.1, 0.31, 0.022, emberGlow, [0, 0, 1.03], { taper: 0.62, ink: false, castShadow: false });
    BLADE(sword, 0.56, 0.192, 0.02, emberGlow, [0, 0, 3.13], { taper: 0.04, ink: false, castShadow: false });
    BLADE(sword, 2.1, 0.26, 0.085, blade, [0, 0, 1.035], { taper: 0.62, ink: 1.04 });
    BLADE(sword, 0.58, 0.161, 0.05, blade, [0, 0, 3.135], { taper: 0.04, ink: 1.045 });
    for (let i = 0; i < 4; i++) CONE(sword, 0.055, 0.24, gold, [0.155, 0, 1.35 + i * 0.4], { rot: [0, 0, -Math.PI / 2], seg: 8, ink: 1.08 });
    parts.sword = sword;

    // Claw arm.
    const armL = pivot(body, -0.66, 0.86, 0.0);
    SPH(armL, 0.17, armor, [0, -0.02, 0]);
    CAP(armL, 0.135, 0.18, armor, [0, -0.2, 0], { ink: 1.055 });
    SPH(armL, 0.135, plate, [0, -0.4, 0.02]);
    CAP(armL, 0.125, 0.18, plate, [0, -0.56, 0.04], { ink: 1.05 });
    TOR(armL, 0.14, 0.038, gold, [0, -0.44, 0.03], { rot: [Math.PI / 2, 0, 0], ink: 1.08 });
    SPH(armL, 0.155, dark, [0, -0.78, 0.06], { scale: [0.95, 0.9, 1.05], ink: 1.05 });
    for (let i = 0; i < 3; i++) BLADE(armL, 0.38, 0.085, 0.07, gold, [-0.085 + i * 0.085, -0.9, 0.13], { rot: [0.42, 0, 0], taper: 0.06, ink: 1.08 });
    armL.rotation.x = -0.25;
    armL.rotation.z = 0.2;
    parts.armL = armL;
    parts.armBase.L = -0.25;
    parts.armZ.L = 0.2;

    group.scale.setScalar(1.3);
  }

  const model = { group, parts, flashMats, kind, height: ENEMY_INFO[kind].height };
  // Mark the head subtree so hitscan can detect headshots.
  const headMeshes = new Set();
  if (parts.head) parts.head.traverse((o) => { if (o.isMesh && !o.userData.outline) headMeshes.add(o); });
  model.headMeshes = headMeshes;
  return model;
}

export function createEnemyModel(kind) {
  return buildModel(kind);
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

  let lean = kind === 'stalker' ? 0.08 + move * 0.14 : kind === 'choirman' ? 0.04 + move * 0.06 : kind === 'herald' ? 0.03 : 0.06 + move * 0.08;
  const t = opts.attackT;
  let armLTarget = p.armBase.L ?? 0;
  let armRTarget = p.armBase.R ?? 0;

  if (kind === 'stalker' || kind === 'husk') {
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
