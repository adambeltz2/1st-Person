import * as THREE from 'three';
import { toonMaterial, ink, mesh, glowMaterial, clamp, lerp, damp } from './render.js';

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

function buildModel(kind) {
  const group = new THREE.Group();
  const parts = { kind, armBase: {}, armZ: {} };
  const flashMats = [];
  const toon = (color, opts = {}) => {
    const m = toonMaterial(color, opts);
    flashMats.push(m);
    return m;
  };
  const glow = (color) => new THREE.MeshBasicMaterial({ color, fog: false });

  function add(parent, geometry, material, pos = [0, 0, 0], opts = {}) {
    const m = mesh(geometry, material, {
      pos, rot: opts.rot, scale: opts.scale, ink: opts.ink ?? 1.06, castShadow: opts.castShadow ?? true,
    });
    parent.add(m);
    return m;
  }
  const B = (parent, w, h, d, mat, pos, opts) => add(parent, new THREE.BoxGeometry(w, h, d), mat, pos, opts);
  const C = (parent, rt, rb, h, mat, pos, opts) => add(parent, new THREE.CylinderGeometry(rt, rb, h, opts?.seg || 7), mat, pos, opts);
  const D = (parent, r, mat, pos, opts) => add(parent, new THREE.DodecahedronGeometry(r, 0), mat, pos, { ...opts, scale: opts?.scale });
  const CONE = (parent, r, h, mat, pos, opts) => add(parent, new THREE.ConeGeometry(r, h, opts?.seg || 6), mat, pos, opts);
  const pivot = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  if (kind === 'stalker') {
    const pants = toon(0x2c2432);
    const wrap = toon(0x6a332e);
    const cloth = toon(0x6b1c23);
    const armor = toon(0x65443c);
    const bone = toon(0xd2bfa0);
    const bladeMat = toon(0xc2b4a2);
    const dark = toon(0x201b25);
    const eyeMat = glow(0xff8a2e);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.17, 0.98, 0);
      B(leg, 0.22, 0.78, 0.26, pants, [0, -0.39, 0], { ink: 1.07 });
      B(leg, 0.24, 0.2, 0.29, wrap, [0, -0.62, 0.01]);
      B(leg, 0.26, 0.22, 0.42, dark, [0, -0.86, 0.08], { ink: 1.07 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 0.98, 0);
    parts.body = body;
    parts.bodyBaseY = 0.98;
    B(body, 0.52, 0.62, 0.34, pants, [0, 0.36, 0]);
    B(body, 0.62, 0.3, 0.4, armor, [0, 0.55, 0.01], { ink: 1.055 });
    B(body, 0.1, 0.66, 0.37, wrap, [-0.16, 0.36, 0.0], { rot: [0, 0, 0.5] });
    B(body, 0.26, 0.5, 0.06, cloth, [0, -0.03, 0.2], { rot: [0.08, 0, 0.03] });
    B(body, 0.28, 0.08, 0.4, wrap, [0, 0.08, 0], { ink: 1.07 });
    // Patchwork shoulder pads with spikes.
    D(body, 0.22, armor, [-0.35, 0.68, 0], { scale: [1.15, 0.8, 1] });
    D(body, 0.25, armor, [0.37, 0.69, 0], { scale: [1.15, 0.9, 1] });
    CONE(body, 0.1, 0.36, bone, [0.46, 0.9, 0], { rot: [0, 0, -0.6], ink: 1.08 });
    CONE(body, 0.08, 0.26, bone, [0.32, 0.94, 0.06], { rot: [0.2, 0, -0.2], ink: 1.08 });

    const head = pivot(body, 0, 0.76, 0.04);
    parts.head = head;
    D(head, 0.27, cloth, [0, 0.08, -0.02], { scale: [1.0, 1.06, 1.0] });
    CONE(head, 0.16, 0.4, cloth, [0, 0.34, -0.1], { rot: [-0.45, 0, 0], ink: 1.07 });
    const face = B(head, 0.27, 0.34, 0.13, bone, [0, 0.06, 0.19]);
    B(head, 0.21, 0.055, 0.03, dark, [0, -0.06, 0.262], { ink: 1.1 });
    for (let i = 0; i < 4; i++) B(face, 0.015, 0.16, 0.02, dark, [-0.085 + i * 0.055, -0.03, 0.07], { ink: 1.12 });
    B(head, 0.075, 0.04, 0.035, eyeMat, [-0.065, 0.115, 0.258], { ink: false, castShadow: false });
    B(head, 0.075, 0.04, 0.035, eyeMat, [0.065, 0.115, 0.258], { ink: false, castShadow: false });

    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.36, 0.64, 0);
      arm.rotation.x = -0.35;
      arm.rotation.z = side * 0.08;
      B(arm, 0.16, 0.36, 0.18, pants, [0, -0.18, 0]);
      B(arm, 0.15, 0.34, 0.17, wrap, [0, -0.5, 0.05], { rot: [-0.22, 0, 0] });
      B(arm, 0.17, 0.11, 0.19, dark, [0, -0.64, 0.12]);
      const blades = pivot(arm, 0, -0.72, 0.18);
      const len = side < 0 ? 0.82 : 1.0;
      B(blades, 0.065, 0.18, len, bladeMat, [0, 0, len * 0.45], { ink: 1.07 });
      CONE(blades, 0.095, 0.38, bladeMat, [0, 0, len * 0.9 + 0.17], { rot: [Math.PI / 2, 0, 0], ink: 1.08 });
      B(blades, 0.24, 0.12, 0.07, dark, [0, 0, 0], { ink: 1.08 });
      B(blades, 0.05, 0.08, len * 0.5, wrap, [0.05 * side, 0.08, len * 0.3], { rot: [0, 0.1 * side, 0], ink: 1.1 });
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.35;
      parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.08;
    }
  } else if (kind === 'choirman') {
    const coat = toon(0x473650);
    const coatLight = toon(0x63506c);
    const trim = toon(0xa06a30);
    const cloth = toon(0x812329);
    const bone = toon(0xd6c5a7);
    const dark = toon(0x241e2b);
    const gunMetal = toon(0x38323f);
    const eyeMat = glow(0xffc04f);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.17, 0.98, 0);
      B(leg, 0.22, 0.56, 0.26, dark, [0, -0.28, 0]);
      B(leg, 0.24, 0.3, 0.28, coatLight, [0, -0.56, 0.01]);
      B(leg, 0.26, 0.2, 0.4, dark, [0, -0.86, 0.07], { ink: 1.07 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 0.98, 0);
    parts.body = body;
    parts.bodyBaseY = 0.98;
    B(body, 0.56, 0.68, 0.36, coat, [0, 0.4, 0]);
    B(body, 0.6, 0.12, 0.4, dark, [0, 0.1, 0], { ink: 1.07 });
    B(body, 0.13, 0.74, 0.39, trim, [0, 0.42, 0.0], { rot: [0, 0, 0.62], ink: 1.065 });
    B(body, 0.25, 0.62, 0.06, cloth, [0, -0.02, 0.2], { rot: [0.05, 0, 0] });
    B(body, 0.14, 0.14, 0.07, trim, [0, 0.14, 0.22], { rot: [0, 0, Math.PI / 4] });
    // Coat tails and bedroll.
    for (const side of [-1, 1]) B(body, 0.23, 0.62, 0.08, coatLight, [side * 0.16, -0.24, -0.2], { rot: [-0.16, 0, 0] });
    B(body, 0.36, 0.4, 0.2, dark, [0, 0.44, -0.27]);
    C(body, 0.1, 0.1, 0.44, cloth, [0, 0.7, -0.28], { rot: [0, 0, Math.PI / 2] });
    // Shoulder plates.
    for (const side of [-1, 1]) {
      B(body, 0.27, 0.19, 0.34, trim, [side * 0.4, 0.72, 0], { rot: [0, 0, side * 0.22], ink: 1.06 });
      CONE(body, 0.08, 0.28, bone, [side * 0.45, 0.9, 0], { rot: [0, 0, -side * 0.45], ink: 1.08 });
      CONE(body, 0.065, 0.22, bone, [side * 0.34, 0.9, -0.08], { rot: [-0.2, 0, -side * 0.25], ink: 1.08 });
    }
    // Shell bandolier.
    for (let i = 0; i < 4; i++) C(body, 0.03, 0.03, 0.11, trim, [-0.1 - i * 0.055, 0.62 - i * 0.1, 0.21], { rot: [0, 0, 0], seg: 6, ink: 1.1 });

    const head = pivot(body, 0, 0.86, 0.02);
    parts.head = head;
    D(head, 0.3, coat, [0, 0.07, -0.03], { scale: [1.0, 1.05, 0.98] });
    CONE(head, 0.18, 0.42, coat, [0, 0.32, -0.12], { rot: [-0.42, 0, 0], ink: 1.07 });
    B(head, 0.28, 0.33, 0.13, bone, [0, 0.05, 0.2]);
    B(head, 0.23, 0.07, 0.03, dark, [0, 0.12, 0.272], { ink: 1.1 });
    B(head, 0.055, 0.045, 0.035, eyeMat, [-0.07, 0.115, 0.282], { ink: false, castShadow: false });
    B(head, 0.055, 0.045, 0.035, eyeMat, [0.07, 0.115, 0.282], { ink: false, castShadow: false });
    C(head, 0.065, 0.075, 0.17, dark, [0, -0.09, 0.28], { rot: [Math.PI / 2, 0, 0], ink: 1.08 });
    C(head, 0.05, 0.05, 0.14, trim, [0.11, -0.1, 0.27], { rot: [Math.PI / 2, 0, 0.4], ink: 1.09 });
    C(head, 0.05, 0.05, 0.14, trim, [-0.11, -0.1, 0.27], { rot: [Math.PI / 2, 0, -0.4], ink: 1.09 });
    CONE(head, 0.075, 0.32, bone, [-0.22, 0.26, 0.02], { rot: [0, 0, 0.55], ink: 1.08 });

    // Left arm swings, right arm supports the rifle.
    const armL = pivot(body, -0.38, 0.66, 0);
    B(armL, 0.16, 0.36, 0.18, coat, [0, -0.18, 0]);
    B(armL, 0.15, 0.34, 0.17, coatLight, [0, -0.5, 0.04], { rot: [-0.18, 0, 0] });
    B(armL, 0.16, 0.15, 0.17, dark, [0, -0.7, 0.08]);
    armL.rotation.x = -0.55;
    parts.armL = armL;
    parts.armBase.L = -0.55;
    const armR = pivot(body, 0.38, 0.66, 0.02);
    B(armR, 0.16, 0.36, 0.18, coat, [0, -0.18, 0]);
    B(armR, 0.15, 0.34, 0.17, coatLight, [0, -0.5, 0.1], { rot: [-0.35, 0, 0] });
    armR.rotation.x = -1.05;
    armR.rotation.z = -0.2;
    parts.armR = armR;
    parts.armBase.R = -1.05;
    parts.armZ.R = -0.2;

    // Rifle held at chest height, pointing forward (+Z).
    const gun = pivot(body, 0.35, 0.5, 0.3);
    parts.gun = gun;
    parts.gunBaseZ = 0.3;
    B(gun, 0.11, 0.16, 0.62, gunMetal, [0, 0, 0.26]);
    B(gun, 0.1, 0.15, 0.34, coatLight, [0, -0.035, -0.22]);
    B(gun, 0.12, 0.18, 0.06, dark, [0, -0.055, -0.4]);
    C(gun, 0.036, 0.036, 0.44, dark, [0, 0.03, 0.76], { rot: [Math.PI / 2, 0, 0], seg: 7 });
    B(gun, 0.085, 0.085, 0.3, trim, [0, 0.01, 0.5]);
    B(gun, 0.07, 0.24, 0.1, dark, [0, -0.17, 0.17], { rot: [0.18, 0, 0] });
    B(gun, 0.05, 0.07, 0.2, dark, [0, 0.13, 0.24]);
    B(gun, 0.03, 0.035, 0.05, glow(0xffa03a), [0, 0.13, 0.35], { ink: false, castShadow: false });
    B(gun, 0.118, 0.035, 0.13, trim, [0, 0.0, 0.34], { ink: false });
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.03, 1.0);
    gun.add(muzzle);
    parts.muzzle = muzzle;
  } else if (kind === 'husk') {
    const hide = toon(0x5e3c33);
    const armor = toon(0x84604a);
    const dark = toon(0x2a212b);
    const iron = toon(0x433c48);
    const wrap = toon(0xa36d36);
    const bone = toon(0xd4bd99);
    const cloth = toon(0x7a1f25);
    const eyeMat = glow(0xff5a2a);

    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.31, 0.92, 0);
      B(leg, 0.35, 0.6, 0.4, dark, [0, -0.3, 0]);
      B(leg, 0.4, 0.44, 0.46, armor, [0, -0.65, 0.02], { ink: 1.055 });
      B(leg, 0.43, 0.27, 0.6, iron, [0, -0.88, 0.1], { ink: 1.06 });
      B(leg, 0.43, 0.08, 0.48, wrap, [0, -0.45, 0.02]);
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 0.92, 0);
    parts.body = body;
    parts.bodyBaseY = 0.92;
    D(body, 0.74, hide, [0, 0.54, 0], { scale: [1.02, 0.95, 0.74] });
    B(body, 0.74, 0.5, 0.14, armor, [0, 0.36, 0.48], { rot: [0.12, 0, 0], ink: 1.05 });
    B(body, 0.14, 0.66, 0.16, dark, [0, 0.46, 0.52], { rot: [0.1, 0, 0.3], ink: 1.07 });
    B(body, 0.72, 0.14, 0.54, dark, [0, 0.06, 0.02], { ink: 1.07 });
    B(body, 0.32, 0.52, 0.07, cloth, [0, -0.14, 0.34], { rot: [0.12, 0, 0] });
    C(body, 0.42, 0.46, 0.2, dark, [0, 0.95, 0.0], { seg: 8, ink: 1.05 });
    // Spine spikes.
    for (let i = 0; i < 3; i++) CONE(body, 0.12, 0.42, bone, [0, 0.72 - i * 0.22, -0.44], { rot: [-0.7, 0, 0], ink: 1.08 });
    // Massive shoulders.
    for (const side of [-1, 1]) {
      D(body, 0.4, armor, [side * 0.74, 0.92, 0], { scale: [1.1, 0.88, 1.0] });
      B(body, 0.62, 0.12, 0.62, wrap, [side * 0.74, 0.82, 0.0], { rot: [0, 0, side * 0.2] });
      CONE(body, 0.13, 0.52, bone, [side * 0.9, 1.2, 0], { rot: [0, 0, -side * 0.55], ink: 1.07 });
      CONE(body, 0.1, 0.36, bone, [side * 0.66, 1.26, -0.12], { rot: [-0.22, 0, -side * 0.2], ink: 1.07 });
    }
    const head = pivot(body, 0, 0.96, 0.3);
    parts.head = head;
    B(head, 0.34, 0.34, 0.34, hide, [0, 0, 0]);
    B(head, 0.3, 0.3, 0.09, bone, [0, -0.01, 0.18]);
    B(head, 0.4, 0.12, 0.36, iron, [0, 0.18, 0.0], { ink: 1.07 });
    B(head, 0.2, 0.075, 0.04, dark, [0, -0.09, 0.228], { ink: 1.1 });
    B(head, 0.075, 0.05, 0.04, eyeMat, [-0.075, 0.045, 0.238], { ink: false, castShadow: false });
    B(head, 0.075, 0.05, 0.04, eyeMat, [0.075, 0.045, 0.238], { ink: false, castShadow: false });
    CONE(head, 0.08, 0.34, bone, [-0.17, 0.32, 0], { rot: [0, 0, 0.5], ink: 1.08 });
    CONE(head, 0.08, 0.34, bone, [0.17, 0.32, 0], { rot: [0, 0, -0.5], ink: 1.08 });

    for (const side of [-1, 1]) {
      const arm = pivot(body, side * 0.76, 0.86, 0);
      arm.rotation.x = -0.35;
      arm.rotation.z = side * 0.12;
      B(arm, 0.31, 0.5, 0.35, hide, [0, -0.25, 0]);
      B(arm, 0.37, 0.42, 0.39, armor, [0, -0.62, 0.03], { ink: 1.055 });
      C(arm, 0.22, 0.22, 0.11, iron, [0, -0.8, 0.05], { seg: 8, ink: 1.08 });
      B(arm, 0.38, 0.28, 0.4, dark, [0, -0.92, 0.08]);
      if (side === 1) {
        // The maul.
        const maul = pivot(arm, 0, -0.96, 0.28);
        B(maul, 0.13, 0.13, 1.45, dark, [0, 0, 0.55], { ink: 1.065 });
        C(maul, 0.1, 0.1, 0.32, wrap, [0, 0, 0.05], { rot: [Math.PI / 2, 0, 0], seg: 7 });
        B(maul, 0.66, 0.46, 0.6, iron, [0, 0, 1.36], { ink: 1.05 });
        B(maul, 0.7, 0.12, 0.14, wrap, [0, 0, 1.36], { ink: 1.06 });
        for (const s of [-1, 1]) CONE(maul, 0.13, 0.38, bone, [s * 0.43, 0, 1.36], { rot: [0, 0, -s * Math.PI / 2], ink: 1.08 });
        for (let i = 0; i < 2; i++) CONE(maul, 0.11, 0.3, bone, [0, 0.24, 1.2 + i * 0.32], { rot: [-0.1, 0, 0], ink: 1.08 });
        parts.maul = maul;
      }
      parts[side < 0 ? 'armL' : 'armR'] = arm;
      parts.armBase[side < 0 ? 'L' : 'R'] = -0.35;
      parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.12;
    }
  } else {
    // Herald of Ash: the boss.
    const armor = toon(0x37232f);
    const plate = toon(0x63323a);
    const gold = toon(0xc58f38);
    const crimson = toon(0x71191f);
    const dark = toon(0x1d1721);
    const bone = toon(0xe0c590);
    const blade = toon(0xc9bec4);
    const emberGlow = glow(0xff7d26);
    const goldGlow = glow(0xffc55a);

    // Robe skirt.
    add(group, new THREE.CylinderGeometry(0.62, 1.0, 1.08, 8, 1, true), crimson, [0, 0.62, 0], { ink: 1.04 });
    B(group, 0.36, 0.9, 0.08, plate, [0, 0.56, 0.47], { rot: [0.1, 0, 0] });
    B(group, 0.16, 0.16, 0.09, gold, [0, 0.74, 0.51], { rot: [0.1, 0, Math.PI / 4] });
    for (const side of [-1, 1]) {
      const leg = pivot(group, side * 0.25, 1.0, 0);
      B(leg, 0.3, 0.58, 0.34, dark, [0, -0.29, 0]);
      B(leg, 0.36, 0.48, 0.4, plate, [0, -0.65, 0.02], { ink: 1.055 });
      B(leg, 0.38, 0.09, 0.42, gold, [0, -0.46, 0.02], { ink: 1.06 });
      B(leg, 0.37, 0.24, 0.52, armor, [0, -0.88, 0.08], { ink: 1.06 });
      parts[side < 0 ? 'legL' : 'legR'] = leg;
    }
    const body = pivot(group, 0, 1.02, 0);
    parts.body = body;
    parts.bodyBaseY = 1.02;
    // Cloak behind.
    B(body, 0.86, 1.35, 0.08, crimson, [0, 0.18, -0.34], { rot: [0.13, 0, 0], ink: 1.05 });
    B(body, 0.9, 0.16, 0.1, gold, [0, 0.82, -0.36], { rot: [0.13, 0, 0] });
    B(body, 0.86, 0.8, 0.52, armor, [0, 0.42, 0]);
    B(body, 0.62, 0.48, 0.12, plate, [0, 0.48, 0.3], { ink: 1.05 });
    B(body, 0.12, 0.56, 0.07, gold, [-0.17, 0.48, 0.37], { rot: [0, 0, 0.42], ink: 1.065 });
    B(body, 0.12, 0.56, 0.07, gold, [0.17, 0.48, 0.37], { rot: [0, 0, -0.42], ink: 1.065 });
    B(body, 0.92, 0.15, 0.6, gold, [0, 0.06, 0], { ink: 1.055 });
    B(body, 0.2, 0.2, 0.08, dark, [0, 0.06, 0.31], { rot: [0, 0, Math.PI / 4], ink: 1.07 });
    // Burning core.
    const core = add(body, new THREE.OctahedronGeometry(0.17, 0), emberGlow, [0, 0.43, 0.4], { ink: false, castShadow: false });
    add(body, new THREE.TorusGeometry(0.25, 0.045, 5, 12), gold, [0, 0.43, 0.38], { ink: 1.08 });
    parts.core = core;
    // High collar.
    B(body, 0.2, 0.5, 0.14, plate, [-0.3, 0.86, 0.08], { rot: [0, 0, 0.28], ink: 1.06 });
    B(body, 0.2, 0.5, 0.14, plate, [0.3, 0.86, 0.08], { rot: [0, 0, -0.28], ink: 1.06 });
    // Shoulders with gold spikes.
    for (const side of [-1, 1]) {
      D(body, 0.37, plate, [side * 0.64, 0.9, 0], { scale: [1.12, 0.88, 1] });
      B(body, 0.5, 0.11, 0.58, gold, [side * 0.64, 0.8, 0], { rot: [0, 0, side * 0.16], ink: 1.07 });
      CONE(body, 0.12, 0.52, gold, [side * 0.82, 1.18, 0], { rot: [0, 0, -side * 0.55], ink: 1.07 });
      CONE(body, 0.1, 0.4, gold, [side * 0.6, 1.26, -0.08], { rot: [-0.15, 0, -side * 0.25], ink: 1.07 });
    }
    // Head, bone mask and golden crown.
    const head = pivot(body, 0, 0.94, 0.08);
    parts.head = head;
    B(head, 0.42, 0.48, 0.42, plate, [0, 0, 0]);
    B(head, 0.36, 0.42, 0.09, bone, [0, -0.01, 0.22]);
    B(head, 0.44, 0.11, 0.46, gold, [0, 0.21, 0.0], { ink: 1.06 });
    B(head, 0.085, 0.045, 0.04, emberGlow, [-0.09, 0.055, 0.275], { ink: false, castShadow: false });
    B(head, 0.085, 0.045, 0.04, emberGlow, [0.09, 0.055, 0.275], { ink: false, castShadow: false });
    B(head, 0.15, 0.16, 0.04, dark, [0, -0.11, 0.255], { ink: 1.1 });
    for (let i = 0; i < 3; i++) B(head, 0.022, 0.14, 0.03, bone, [-0.045 + i * 0.045, -0.11, 0.275], { ink: false });
    // Crown spikes.
    for (let i = -2; i <= 2; i++) {
      CONE(head, 0.075, 0.32 + (2 - Math.abs(i)) * 0.1, gold, [i * 0.13, 0.43 + (2 - Math.abs(i)) * 0.04, 0.02], { ink: 1.08 });
    }
    // Antlers.
    for (const side of [-1, 1]) {
      CONE(head, 0.085, 0.95, bone, [side * 0.38, 0.5, -0.04], { rot: [-0.1, 0, -side * 0.95], ink: 1.07 });
      CONE(head, 0.065, 0.55, bone, [side * 0.57, 0.74, -0.04], { rot: [0.1, 0, -side * 0.25], ink: 1.07 });
      CONE(head, 0.055, 0.44, bone, [side * 0.47, 0.6, 0.06], { rot: [0.3, 0, -side * 0.2], ink: 1.07 });
    }
    // Halo ring.
    const halo = new THREE.Group();
    halo.position.set(0, 0.56, -0.3);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 5, 22), goldGlow);
    halo.add(haloRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.25, 4), goldGlow);
      ray.position.set(Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0);
      ray.rotation.z = a + Math.PI / 2;
      halo.add(ray);
    }
    head.add(halo);
    parts.halo = halo;

    // Sword arm.
    const armR = pivot(body, 0.66, 0.86, 0.0);
    B(armR, 0.26, 0.42, 0.3, armor, [0, -0.2, 0]);
    B(armR, 0.3, 0.42, 0.34, plate, [0, -0.56, 0.03], { ink: 1.055 });
    B(armR, 0.32, 0.1, 0.36, gold, [0, -0.4, 0.03], { ink: 1.07 });
    B(armR, 0.27, 0.25, 0.31, dark, [0, -0.84, 0.06]);
    armR.rotation.x = -0.5;
    armR.rotation.z = -0.16;
    parts.armR = armR;
    parts.armBase.R = -0.5;
    parts.armZ.R = -0.16;
    const sword = pivot(armR, 0, -0.86, 0.08);
    B(sword, 0.12, 0.12, 1.15, dark, [0, 0, 0.42], { ink: 1.065 });
    B(sword, 0.18, 0.18, 0.1, gold, [0, 0, -0.15]);
    B(sword, 0.9, 0.16, 0.18, gold, [0, 0, 0.98], { ink: 1.055 });
    B(sword, 0.22, 0.1, 2.0, blade, [0, 0, 2.02], { ink: 1.045 });
    CONE(sword, 0.14, 0.5, blade, [0, 0, 3.22], { rot: [Math.PI / 2, 0, 0], ink: 1.055 });
    B(sword, 0.035, 0.115, 1.9, emberGlow, [0.105, 0, 1.98], { ink: false, castShadow: false });
    B(sword, 0.035, 0.115, 1.9, emberGlow, [-0.105, 0, 1.98], { ink: false, castShadow: false });
    for (let i = 0; i < 4; i++) CONE(sword, 0.06, 0.22, gold, [0.2, 0, 1.35 + i * 0.4], { rot: [0, 0, -Math.PI / 2], ink: 1.08 });
    parts.sword = sword;

    // Claw arm.
    const armL = pivot(body, -0.66, 0.86, 0.0);
    B(armL, 0.26, 0.42, 0.3, armor, [0, -0.2, 0]);
    B(armL, 0.3, 0.42, 0.34, plate, [0, -0.56, 0.03], { ink: 1.055 });
    B(armL, 0.32, 0.1, 0.36, gold, [0, -0.4, 0.03], { ink: 1.07 });
    B(armL, 0.27, 0.25, 0.31, dark, [0, -0.84, 0.06]);
    for (let i = 0; i < 3; i++) CONE(armL, 0.05, 0.36, gold, [-0.08 + i * 0.08, -1.02, 0.2], { rot: [Math.PI / 2 + 0.3, 0, 0], ink: 1.08 });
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
      const s = 1 + Math.sin(time * 6 + phase) * 0.12;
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
