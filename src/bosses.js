// The two boss models: the Bell Tyrant (depth 5) and The Pulpit (depth 10). They are
// built with the same mesh kit as the other creatures in enemies.js, which passes it
// in as `k`. Models face +Z and stand on y = 0.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

// Shapes both bosses share.
export function shapes(k) {
  // A tapered limb from a to b, thickest a third of the way down, like a muscle.
  const limb = (parent, a, b, r0, r1, mat) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    const m = k.LATHE(parent, [[r1 * 0.9, 0], [r1, len * 0.12], [(r0 + r1) * 0.5, len * 0.4], [r0 * 1.22, len * 0.68], [r0, len * 0.92], [r0 * 0.6, len]], mat, b);
    m.quaternion.setFromUnitVectors(UP, d.negate().normalize());
    k.SPH(parent, r0 * 0.95, mat, a);
    k.SPH(parent, r1 * 1.04, mat, b);
  };
  const skull = (parent, x, y, z, s, bone, hole, ry = 0) => {
    const g = k.pivot(parent, x, y, z);
    g.rotation.y = ry;
    k.SPH(g, 0.12 * s, bone, [0, 0, 0], { scale: [1, 1.05, 0.9] });
    k.RB(g, 0.12 * s, 0.08 * s, 0.11 * s, 0.025 * s, bone, [0, -0.11 * s, 0.015 * s]);
    for (const side of [-1, 1]) k.SPH(g, 0.034 * s, hole, [side * 0.048 * s, -0.012 * s, 0.096 * s], { ink: false });
  };
  // A run of links, alternating their facing.
  const chain = (parent, a, b, sag, count, mat, size = 0.07) => {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      k.TOR(parent, size, size * 0.3, mat, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t], { rot: [0.3, (i % 2) * Math.PI / 2, 0], ink: 1.12, tubularSegments: 10, radialSegments: 5 });
    }
  };
  const fist = (parent, pos, s, mat) => {
    k.RB(parent, 0.42 * s, 0.34 * s, 0.4 * s, 0.13 * s, mat, pos);
    for (let i = 0; i < 4; i++) k.CAP(parent, 0.055 * s, 0.1 * s, mat, [pos[0] + (i - 1.5) * 0.1 * s, pos[1] - 0.17 * s, pos[2] + 0.11 * s], { rot: [0.5, 0, 0], ink: 1.08 });
  };
  return { limb, skull, chain, fist };
}

export function buildTyrant(k, group, parts) {
  const { limb, skull, chain, fist } = shapes(k);
  const flesh = k.toon(0xb07258), fleshDark = k.toon(0x8a5442), hide = k.toon(0x5c4448);
  const iron = k.toon(0x574e57), ironDark = k.toon(0x2c252b), bone = k.toon(0xd9c9a5);
  const brass = k.toon(0xf0c264), crimson = k.cloth(0x8a3026), dark = k.toon(0x1a1216);
  const fire = k.ember(0xff7a22), hot = k.ember(0xffe2a0), eye = k.ember(0xff4a26);

  for (const side of [-1, 1]) {
    const leg = k.pivot(group, side * 0.46, 1.5, 0);
    limb(leg, [0, 0, 0], [side * 0.14, -0.68, 0.14], 0.31, 0.2, hide);
    limb(leg, [side * 0.14, -0.68, 0.14], [side * 0.18, -1.3, -0.02], 0.22, 0.14, hide);
    k.TOR(leg, 0.19, 0.05, iron, [side * 0.16, -1.02, 0.07], { rot: [Math.PI / 2, 0, 0] });
    k.RB(leg, 0.46, 0.26, 0.66, 0.11, ironDark, [side * 0.18, -1.37, 0.1]);
    parts[side < 0 ? 'legL' : 'legR'] = leg;
  }

  const body = k.pivot(group, 0, 1.5, 0);
  parts.body = body;
  parts.bodyBaseY = 1.5;
  // Belly, hunched chest and the hump behind it.
  k.LATHE(body, [[0.34, -0.14], [0.46, 0.12], [0.44, 0.42], [0.58, 0.72]], fleshDark, [0, 0, 0], { scale: [1.1, 1, 0.85], segments: 20 });
  k.SPH(body, 0.62, flesh, [0, 1.02, -0.06], { scale: [1.32, 0.92, 0.86], widthSegments: 22, heightSegments: 16 });
  k.SPH(body, 0.5, fleshDark, [0, 1.38, -0.3], { scale: [1.3, 0.9, 0.9] });
  for (const side of [-1, 1]) k.SPH(body, 0.34, flesh, [side * 0.66, 1.3, -0.02], { scale: [1.05, 0.95, 1] });
  // Open ribcage with a furnace inside.
  k.SPH(body, 0.34, dark, [0, 0.86, 0.34], { scale: [1, 1.15, 0.6] });
  const core = k.pivot(body, 0, 0.86, 0.52);
  parts.core = core;
  k.SPH(core, 0.2, fire, [0, 0, 0], { ink: false });
  k.SPH(core, 0.11, hot, [0, 0, 0.13], { ink: false });
  for (let i = 0; i < 4; i++) {
    const y = 1.14 - i * 0.18;
    for (const side of [-1, 1]) k.TUBE(body, [[side * 0.44, y + 0.04, 0.34], [side * 0.3, y, 0.6], [side * 0.08, y - 0.08, 0.66]], 0.042, bone);
  }
  // Belt, skull buckle and a torn apron.
  k.TOR(body, 0.46, 0.085, dark, [0, 0.1, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.12, 0.88, 1] });
  skull(body, 0, 0.1, 0.5, 1.3, bone, dark);
  for (let i = 0; i < 5; i++) k.RB(body, 0.17, 0.62 - Math.abs(i - 2) * 0.09 + (i % 2) * 0.1, 0.05, 0.02, crimson, [(i - 2) * 0.165, -0.3, 0.4 - Math.abs(i - 2) * 0.03], { rot: [0.08, 0, (i - 2) * 0.05] });
  chain(body, [-0.78, 1.42, 0.3], [0.5, 0.18, 0.46], -0.1, 14, iron, 0.075);
  // Cage of skulls strapped to the hump.
  for (let x = -2; x <= 2; x++) k.CAP(body, 0.035, 1.1, iron, [x * 0.27, 2.02, -0.52], { rot: [-0.12, 0, x * -0.04] });
  for (const y of [1.55, 2.6]) k.RB(body, 1.28, 0.09, 0.42, 0.03, ironDark, [0, y, -0.56]);
  for (const [x, y] of [[-0.4, 1.74], [0, 1.78], [0.4, 1.72], [-0.22, 2.06], [0.24, 2.08], [-0.42, 2.36], [0.02, 2.38], [0.42, 2.34]]) skull(body, x, y, -0.46, 1.35, bone, dark, x * 0.4);
  for (const side of [-1, 1]) k.CONE(body, 0.11, 0.52, bone, [side * 0.7, 2.82, -0.56], { rot: [0, 0, side * -0.55] });

  // Head hangs low and forward.
  const head = k.pivot(body, 0, 1.5, 0.42);
  parts.head = head;
  k.SPH(head, 0.25, flesh, [0, 0.02, 0], { scale: [1, 1.05, 0.95] });
  k.RB(head, 0.5, 0.13, 0.3, 0.05, iron, [0, 0.15, 0.1], { rot: [0.15, 0, 0] });
  k.SPH(head, 0.26, ironDark, [0, 0.1, -0.05], { scale: [1.02, 0.85, 1] });
  for (const side of [-1, 1]) {
    k.SPH(head, 0.04, eye, [side * 0.1, 0.04, 0.23], { ink: false });
    k.TUBE(head, [[side * 0.2, 0.18, 0], [side * 0.46, 0.3, 0.02], [side * 0.56, 0.54, 0.12]], 0.06, bone);
    k.CONE(head, 0.055, 0.18, bone, [side * 0.58, 0.63, 0.15], { rot: [0.3, 0, side * -0.2] });
  }
  k.RB(head, 0.3, 0.14, 0.14, 0.04, dark, [0, -0.15, 0.17]);
  for (let i = 0; i < 4; i++) k.CONE(head, 0.028, 0.1, bone, [-0.096 + i * 0.064, -0.1, 0.25], { rot: [Math.PI, 0, 0], ink: 1.1 });
  k.RB(head, 0.34, 0.09, 0.2, 0.04, fleshDark, [0, -0.25, 0.14]);

  // Left arm: a huge iron-shod fist that nearly drags. Right arm: the bell on its chain.
  const armL = k.pivot(body, -0.82, 1.3, 0.02);
  limb(armL, [0, 0, 0], [-0.3, -0.72, 0.06], 0.3, 0.2, flesh);
  limb(armL, [-0.3, -0.72, 0.06], [-0.34, -1.5, 0.32], 0.27, 0.19, flesh);
  k.TOR(armL, 0.23, 0.06, iron, [-0.33, -1.34, 0.27], { rot: [1.25, 0, 0] });
  fist(armL, [-0.34, -1.72, 0.4], 1.35, iron);
  for (let i = 0; i < 3; i++) k.CONE(armL, 0.06, 0.2, bone, [-0.5 + i * 0.16, -1.7, 0.72], { rot: [Math.PI / 2, 0, 0] });
  const armR = k.pivot(body, 0.82, 1.3, 0.02);
  limb(armR, [0, 0, 0], [0.44, -0.46, 0.14], 0.27, 0.18, flesh);
  limb(armR, [0.44, -0.46, 0.14], [0.42, -0.3, 0.78], 0.22, 0.14, fleshDark);
  fist(armR, [0.42, -0.26, 0.9], 0.9, dark);
  chain(armR, [0.42, -0.36, 0.94], [0.5, -0.98, 1.02], 0, 7, iron, 0.08);
  k.LATHE(armR, [[0.001, 0.6], [0.14, 0.58], [0.23, 0.48], [0.26, 0.22], [0.33, 0.07], [0.42, 0]], brass, [0.5, -1.62, 1.02], { segments: 20 });
  k.TOR(armR, 0.4, 0.04, ironDark, [0.5, -1.6, 1.02], { rot: [Math.PI / 2, 0, 0] });
  k.TOR(armR, 0.25, 0.025, ironDark, [0.5, -1.33, 1.02], { rot: [Math.PI / 2, 0, 0] });
  k.SPH(armR, 0.11, fire, [0.5, -1.64, 1.02], { ink: false });
  skull(armR, 0.5, -1.3, 1.31, 1, bone, dark);
  parts.armL = armL;
  parts.armR = armR;
  parts.armBase.L = 0;
  parts.armBase.R = 0;
  parts.armZ.L = 0;
  parts.armZ.R = 0;
}

export function buildPulpit(k, group, parts) {
  const { limb, skull, chain, fist } = shapes(k);
  const hide = k.toon(0xa08072), hideDark = k.toon(0x775a56), iron = k.toon(0x5e555e), ironDark = k.toon(0x2c252b);
  const bone = k.toon(0xd9c9a5), wood = k.toon(0x6a442c), brass = k.toon(0xb59a50), dark = k.toon(0x150f13);
  const robe = k.toon(0xbc2e34), robeDark = k.toon(0x7c1e26), pale = k.toon(0xbfa48e);
  const eye = k.ember(0xffb03c), rage = k.ember(0xff5a26);

  // The giant's hind legs: short and bent.
  for (const side of [-1, 1]) {
    const leg = k.pivot(group, side * 0.62, 1.2, -0.62);
    limb(leg, [0, 0, 0], [side * 0.22, -0.55, 0.34], 0.36, 0.23, hideDark);
    limb(leg, [side * 0.22, -0.55, 0.34], [side * 0.2, -1.02, -0.02], 0.24, 0.16, hideDark);
    k.RB(leg, 0.46, 0.24, 0.6, 0.1, ironDark, [side * 0.2, -1.08, 0.08]);
    parts[side < 0 ? 'legL' : 'legR'] = leg;
  }

  const body = k.pivot(group, 0, 1.2, 0);
  parts.body = body;
  parts.bodyBaseY = 1.2;
  // A sloping back: low hips, huge shoulders.
  k.SPH(body, 0.56, hideDark, [0, 0.2, -0.56], { scale: [1.18, 0.9, 1] });
  k.SPH(body, 0.72, hide, [0, 0.62, -0.1], { scale: [1.24, 0.96, 1.05], widthSegments: 24, heightSegments: 18 });
  k.SPH(body, 0.6, hide, [0, 0.86, 0.22], { scale: [1.45, 0.86, 0.9] });
  for (const side of [-1, 1]) k.SPH(body, 0.42, hide, [side * 0.82, 0.92, 0.2]);
  k.TOR(body, 0.8, 0.075, ironDark, [0, 0.56, -0.1], { rot: [Math.PI / 2 - 0.3, 0, 0], scale: [1.12, 0.94, 1], tubularSegments: 30 });
  for (const [x, y, z] of [[-0.5, 1.3, -0.3], [0.52, 1.28, -0.34], [-0.66, 0.86, -0.62], [0.68, 0.84, -0.6]]) k.CONE(body, 0.09, 0.34, bone, [x, y, z], { rot: [-0.7, 0, -x * 0.7] });
  // Blind head slung low between the shoulders, iron band over the eyes.
  k.SPH(body, 0.36, hide, [0, 0.46, 0.82], { scale: [1.05, 1, 0.95] });
  k.RB(body, 0.74, 0.17, 0.5, 0.07, iron, [0, 0.56, 0.95]);
  k.RB(body, 0.05, 0.12, 0.05, 0.01, rage, [0.1, 0.55, 1.21], { ink: false });
  for (const x of [-0.26, 0, 0.26]) k.SPH(body, 0.035, brass, [x, 0.6, 1.2]);
  k.RB(body, 0.42, 0.2, 0.22, 0.06, dark, [0, 0.29, 1.03]);
  k.RB(body, 0.5, 0.13, 0.34, 0.06, hideDark, [0, 0.14, 0.98]);
  for (let i = 0; i < 5; i++) k.CONE(body, 0.038, 0.14, bone, [-0.16 + i * 0.08, 0.35, 1.14], { rot: [Math.PI, 0, 0], ink: 1.1 });
  for (let i = 0; i < 3; i++) k.CONE(body, 0.04, 0.13, bone, [-0.11 + i * 0.11, 0.23, 1.15], { ink: 1.1 });
  for (const side of [-1, 1]) chain(body, [side * 0.34, 0.6, 1.14], [side * 0.3, 1.92, 0.34], 0.28, 12, iron, 0.065);

  // Front arms: it walks on its knuckles.
  for (const side of [-1, 1]) {
    const arm = k.pivot(body, side * 1.0, 0.86, 0.24);
    limb(arm, [0, 0, 0], [side * 0.36, -0.82, -0.04], 0.36, 0.24, hide);
    limb(arm, [side * 0.36, -0.82, -0.04], [side * 0.26, -1.58, 0.42], 0.34, 0.23, hide);
    k.TOR(arm, 0.3, 0.085, iron, [side * 0.28, -1.42, 0.33], { rot: [1.05, 0, 0] });
    chain(arm, [side * 0.34, -1.5, 0.12], [side * 0.5, -1.96, -0.2], 0, 5, iron, 0.08);
    fist(arm, [side * 0.26, -1.82, 0.54], 1.55, hideDark);
    parts[side < 0 ? 'armL' : 'armR'] = arm;
    parts.armBase[side < 0 ? 'L' : 'R'] = 0;
    parts.armZ[side < 0 ? 'L' : 'R'] = 0;
  }

  // The pulpit, bolted to the giant's back.
  k.LATHE(body, [[0.36, 0], [0.42, 0.1], [0.52, 0.56]], wood, [0, 1.3, -0.12], { segments: 8 });
  k.TOR(body, 0.52, 0.055, brass, [0, 1.86, -0.12], { rot: [Math.PI / 2, 0, 0], tubularSegments: 8 });
  skull(body, 0, 1.6, 0.36, 1.3, bone, dark);
  // The preacher has his own joint: shots can tell him from the giant, and he slumps when killed.
  // Everything on him is placed in the giant's coordinates and then re-parented.
  const before = body.children.length;
  k.LATHE(body, [[0.3, 0], [0.24, 0.3], [0.2, 0.58], [0.24, 0.72], [0.09, 0.86]], robe, [0, 1.74, -0.14], { segments: 16, scale: [1, 1, 0.8] });
  k.RB(body, 0.1, 0.7, 0.04, 0.015, brass, [0, 2.14, 0.07], { rot: [-0.08, 0, 0] });
  limb(body, [-0.22, 2.42, -0.14], [-0.56, 2.3, 0.02], 0.09, 0.06, robeDark);
  limb(body, [-0.56, 2.3, 0.02], [-0.62, 2.74, 0.12], 0.075, 0.05, robeDark);
  k.SPH(body, 0.075, pale, [-0.63, 2.82, 0.13]);
  limb(body, [0.22, 2.42, -0.14], [0.52, 2.2, 0.1], 0.09, 0.06, robeDark);
  limb(body, [0.52, 2.2, 0.1], [0.62, 2.42, 0.32], 0.075, 0.05, robeDark);
  k.SPH(body, 0.075, pale, [0.63, 2.44, 0.34]);
  k.CAP(body, 0.032, 1.5, ironDark, [0.66, 2.56, 0.34], { rot: [0, 0, -0.06] });
  const core = k.pivot(body, 0.71, 3.38, 0.34);
  parts.core = core;
  k.SPH(core, 0.12, rage, [0, 0, 0], { ink: false });
  k.TOR(core, 0.16, 0.025, brass, [0, 0, 0]);

  const preacher = k.pivot(body, 0, 1.78, -0.14);
  parts.preacher = preacher;
  for (const piece of body.children.slice(before, -1)) preacher.attach(piece);

  // The preacher's head is the weak spot: shots there hit hardest.
  const head = k.pivot(preacher, 0, 0.94, 0.04);
  parts.head = head;
  k.SPH(head, 0.2, bone, [0, 0, 0], { scale: [0.95, 1.12, 0.95] });
  for (const side of [-1, 1]) k.SPH(head, 0.034, eye, [side * 0.075, 0.02, 0.19], { ink: false });
  k.RB(head, 0.09, 0.11, 0.06, 0.03, dark, [0, -0.12, 0.17]);
  k.CONE(head, 0.19, 0.5, robe, [0, 0.4, -0.02], { seg: 4 });
  k.RB(head, 0.028, 0.2, 0.03, 0.008, brass, [0, 0.36, 0.14], { rot: [-0.3, 0, 0], ink: false });
  k.RB(head, 0.12, 0.028, 0.03, 0.008, brass, [0, 0.38, 0.135], { rot: [-0.3, 0, 0], ink: false });
  preacher.traverse((o) => { o.userData.preacher = true; });
}
