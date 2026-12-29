// The Flayed Runner: the Choir's sprinter. A skinned, starved body with its ribs open
// to view, bandages at the joints, a long hanging jaw and a bone blade strapped along
// each forearm. Built with the kit enemies.js passes in as `k`; faces +Z.
import { shapes } from './bosses.js';

export function buildRunner(k, group, parts) {
  const { limb, chain } = shapes(k);
  const flesh = k.toon(0xd89478), raw = k.toon(0xb0564a), sinew = k.toon(0xf0b498), hide = k.toon(0x946056);
  const linen = k.toon(0xe6d6ae), linenDark = k.toon(0xb5a17c), bone = k.toon(0xfff0cc), iron = k.toon(0x4b434c), dark = k.toon(0x170e12);
  const eye = k.ember(0xffc04a);
  const wrap = (parent, at, r, mat = linen, tilt = 0) => k.TOR(parent, r, 0.014, mat, at, { rot: [Math.PI / 2 + tilt, tilt * 0.6, 0], ink: 1.07, tubularSegments: 14, radialSegments: 6 });

  // Long bent legs: thigh forward, shin back, up on the balls of the feet.
  for (const side of [-1, 1]) {
    const leg = k.pivot(group, side * 0.15, 1.08, 0);
    limb(leg, [0, 0, 0], [side * 0.05, -0.47, 0.17], 0.105, 0.062, hide);
    k.TUBE(leg, [[side * 0.04, -0.05, 0.07], [side * 0.06, -0.24, 0.17], [side * 0.05, -0.43, 0.21]], 0.03, flesh);
    limb(leg, [side * 0.05, -0.47, 0.17], [side * 0.07, -0.93, -0.09], 0.075, 0.038, flesh);
    k.SPH(leg, 0.062, sinew, [side * 0.05, -0.47, 0.19]);
    limb(leg, [side * 0.07, -0.93, -0.09], [side * 0.08, -1.04, 0.14], 0.045, 0.045, raw);
    for (let i = -1; i <= 1; i++) k.CONE(leg, 0.022, 0.11, bone, [side * 0.08 + i * 0.045, -1.055, 0.22], { rot: [Math.PI / 2 + 0.15, 0, -i * 0.2], ink: 1.07 });
    for (const [y, z, r] of [[-0.74, 0.015, 0.067], [-0.81, -0.025, 0.058], [-0.88, -0.065, 0.05]]) wrap(leg, [side * 0.063, y, z], r, linen, -0.45);
    parts[side < 0 ? 'legL' : 'legR'] = leg;
  }

  const body = k.pivot(group, 0, 1.08, 0);
  parts.body = body;
  parts.bodyBaseY = 1.08;

  // Pelvis, a wasted waist, then a deep rib cage hunched forward.
  k.SPH(body, 0.16, hide, [0, 0.01, -0.01], { scale: [1.15, 0.75, 0.85] });
  for (const side of [-1, 1]) k.SPH(body, 0.07, sinew, [side * 0.13, 0.05, 0.04], { scale: [0.8, 1, 1] });
  k.LATHE(body, [[0.13, 0], [0.095, 0.11], [0.1, 0.2], [0.15, 0.3]], raw, [0, 0.01, 0.01], { scale: [1, 1, 0.72], segments: 18 });
  k.SPH(body, 0.23, flesh, [0, 0.46, 0.05], { scale: [1.12, 1.02, 0.78], widthSegments: 20, heightSegments: 16 });
  k.SPH(body, 0.19, raw, [0, 0.56, -0.05], { scale: [1.25, 0.85, 0.85] });
  // Ribs wrap round from the spine to a sternum.
  for (let i = 0; i < 4; i++) {
    const y = 0.53 - i * 0.075;
    const w = 0.262 - i * 0.018;
    for (const side of [-1, 1]) k.TUBE(body, [[side * w * 0.93, y + 0.05, 0.05], [side * w * 0.72, y + 0.012, 0.18], [side * w * 0.3, y - 0.03, 0.228], [side * 0.03, y - 0.04, 0.228]], 0.0135, bone, [0, 0, 0], { ink: 1.07 });
  }
  k.TUBE(body, [[0, 0.56, 0.21], [0, 0.42, 0.236], [0, 0.29, 0.21]], 0.02, bone);
  // Spine knuckles down the back.
  for (let i = 0; i < 7; i++) k.CONE(body, 0.03, 0.09, bone, [0, 0.14 + i * 0.085, -0.12 - Math.sin((i / 6) * Math.PI) * 0.1], { rot: [-1.25, 0, 0], ink: 1.07 });
  // Collarbones, shoulder muscle and the cords of the neck.
  for (const side of [-1, 1]) {
    k.TUBE(body, [[side * 0.02, 0.62, 0.19], [side * 0.14, 0.66, 0.16], [side * 0.27, 0.64, 0.05]], 0.018, bone);
    k.SPH(body, 0.092, sinew, [side * 0.28, 0.61, 0.01], { scale: [1.05, 1.1, 1] });
    k.TUBE(body, [[side * 0.1, 0.66, 0.06], [side * 0.06, 0.74, 0.11], [side * 0.055, 0.83, 0.14]], 0.022, sinew);
  }
  limb(body, [0, 0.62, 0.02], [0, 0.82, 0.13], 0.075, 0.062, raw);
  // Bandages round the gut, a loose tail of one, and a shackle chain.
  for (let i = 0; i < 4; i++) k.TOR(body, 0.118 + i * 0.004, 0.017, i % 2 ? linenDark : linen, [0, 0.09 + i * 0.04, 0.012], { rot: [Math.PI / 2 + (i - 1.5) * 0.09, 0, 0], scale: [1.04, 0.78, 1], ink: 1.1, tubularSegments: 20 });
  k.RB(body, 0.075, 0.34, 0.018, 0.008, linenDark, [0.09, -0.12, 0.13], { rot: [0.12, 0, 0.14] });
  k.RB(body, 0.06, 0.24, 0.018, 0.008, linen, [-0.07, -0.08, 0.135], { rot: [0.16, 0, -0.1] });
  chain(body, [-0.14, 0.05, 0.12], [-0.22, -0.3, 0.1], 0, 6, iron, 0.028);

  // A long skinless head pushed forward, with the jaw hanging open.
  const head = k.pivot(body, 0, 0.86, 0.17);
  parts.head = head;
  k.SPH(head, 0.125, flesh, [0, 0.085, -0.01], { scale: [0.92, 1.02, 1.08] });
  k.SPH(head, 0.075, raw, [0, 0.0, 0.055], { scale: [1.05, 0.95, 1] });
  k.TUBE(head, [[-0.1, 0.1, 0.07], [-0.045, 0.085, 0.13], [0, 0.098, 0.135], [0.045, 0.085, 0.13], [0.1, 0.1, 0.07]], 0.022, sinew);
  for (const side of [-1, 1]) {
    k.SPH(head, 0.037, dark, [side * 0.046, 0.058, 0.108], { ink: false });
    k.SPH(head, 0.027, eye, [side * 0.046, 0.056, 0.14], { ink: false });
    k.TUBE(head, [[side * 0.1, 0.05, 0.05], [side * 0.082, -0.03, 0.09], [side * 0.05, -0.135, 0.11]], 0.019, sinew);
    k.RB(head, 0.008, 0.03, 0.01, 0.003, dark, [side * 0.012, 0.015, 0.132], { ink: false });
  }
  k.SPH(head, 0.06, dark, [0, -0.07, 0.075], { scale: [0.95, 1.35, 0.7], ink: false });
  k.SPH(head, 0.05, raw, [0, -0.16, 0.085], { scale: [1.15, 0.6, 1] });
  for (let i = 0; i < 5; i++) {
    const x = -0.042 + i * 0.021;
    k.CONE(head, 0.0095, 0.05 - Math.abs(i - 2) * 0.006, bone, [x, -0.022, 0.124], { rot: [Math.PI, 0, 0], ink: 1.07 });
    k.CONE(head, 0.0085, 0.04, bone, [x * 0.9, -0.125, 0.122], { ink: 1.07 });
  }
  for (const [y, tilt] of [[0.135, 0.12], [0.165, -0.1], [0.11, 0.2]]) wrap(head, [0, y, -0.01], 0.118, y > 0.14 ? linen : linenDark, tilt * 0.6);

  // Over-long arms with clawed hands and a bone blade lashed to each forearm.
  for (const side of [-1, 1]) {
    const arm = k.pivot(body, side * 0.29, 0.6, 0.01);
    const elbow = [side * 0.13, -0.36, -0.07];
    const wrist = [side * 0.16, -0.68, 0.13];
    limb(arm, [0, 0, 0], elbow, 0.072, 0.042, flesh);
    k.TUBE(arm, [[side * 0.02, -0.04, 0.045], [side * 0.075, -0.19, 0.035], [elbow[0], elbow[1] + 0.02, elbow[2] + 0.035]], 0.022, sinew);
    k.SPH(arm, 0.046, bone, [elbow[0], elbow[1], elbow[2] - 0.02]);
    limb(arm, elbow, wrist, 0.056, 0.03, raw);
    for (const t of [0.34, 0.6, 0.82]) wrap(arm, elbow.map((v, i) => v + (wrist[i] - v) * t), 0.063 - t * 0.022, linen, -0.55);
    k.SPH(arm, 0.045, flesh, [wrist[0], wrist[1] - 0.035, wrist[2] + 0.015], { scale: [1, 1.1, 0.7] });
    for (let i = -1; i <= 1; i++) {
      const x = wrist[0] + i * 0.027;
      k.TUBE(arm, [[x, wrist[1] - 0.06, wrist[2] + 0.02], [x + i * 0.008, wrist[1] - 0.13, wrist[2] + 0.04], [x + i * 0.012, wrist[1] - 0.17, wrist[2] + 0.09]], 0.012, flesh, [0, 0, 0], { ink: 1.07 });
      k.CONE(arm, 0.011, 0.05, bone, [x + i * 0.013, wrist[1] - 0.18, wrist[2] + 0.11], { rot: [1.95, 0, 0], ink: 1.07 });
    }
    // The blade starts near the elbow and runs well past the hand.
    const root = [elbow[0] + side * 0.055, elbow[1] - 0.04, elbow[2] + 0.02];
    k.BLADE(arm, 0.78, 0.115, 0.03, bone, root, { rot: [Math.atan2(0.9, 0.42), side * 0.08, 0], taper: 0.04 });
    k.SPH(arm, 0.035, iron, root);
    parts[side < 0 ? 'armL' : 'armR'] = arm;
    parts.armBase[side < 0 ? 'L' : 'R'] = -0.2;
    parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.1;
    arm.rotation.x = -0.2;
    arm.rotation.z = side * 0.1;
  }
}
