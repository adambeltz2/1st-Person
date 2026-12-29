// The Fuse Pilgrim: the Choir's walking bomb. A thin pilgrim in a long robe and dark
// shawl, a pale mask with painted tears, a vest and back bundle of dynamite with a lit
// fuse, and a burning torch in the right hand. Built with the kit enemies.js passes in
// as `k`; faces +Z.
export function buildPilgrim(k, group, parts) {
  const robe = k.toon(0x8a6a44), robeDark = k.toon(0x5c452e), robeUp = k.cloth(0x7a5c3c);
  const shawl = k.toon(0x3a2e2c), shawlUp = k.cloth(0x42332f);
  const rope = k.toon(0xb9925a), wrap = k.toon(0xcbb894), mask = k.toon(0xe8dcc0), maskDark = k.toon(0xb9a98c);
  const dyn = k.toon(0xc4231c), band = k.toon(0xf0b21e), wood = k.toon(0x6b432d), iron = k.toon(0x4b454e);
  const dark = k.toon(0x1f1a22), char = k.toon(0x2a2328);
  const flame = k.ember(0xff8a24), hot = k.ember(0xffe08a), eyeMat = k.ember(0xffb84a), coreMat = k.ember(0xffd23a);

  for (const side of [-1, 1]) {
    const leg = k.pivot(group, side * 0.16, 1.0, 0);
    // Thin wrapped legs and rope sandals under the robe.
    k.LATHE(leg, [[0.07, -0.44], [0.09, -0.34], [0.1, -0.18], [0.09, -0.03]], robeDark, [0, 0, 0], { scale: [1, 1, 0.96], ink: 1.06 });
    k.SPH(leg, 0.08, robe, [0, -0.45, 0.03], { ink: 1.055 });
    k.LATHE(leg, [[0.055, -0.88], [0.068, -0.82], [0.08, -0.64], [0.07, -0.5]], shawl, [0, 0, 0], { scale: [1, 1, 0.96], ink: 1.06 });
    for (const [y, mat] of [[-0.6, robeDark], [-0.7, rope], [-0.8, robeDark]]) k.TOR(leg, 0.072 - (y + 0.6) * 0.05, 0.018, mat, [0, y, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.08, tubularSegments: 14 });
    k.RB(leg, 0.145, 0.1, 0.3, 0.05, dark, [0, -0.92, 0.06], { ink: 1.06 });
    k.SPH(leg, 0.078, robe, [0, -0.925, 0.2], { scale: [1, 0.8, 1.05], ink: 1.06 });
    k.RB(leg, 0.16, 0.04, 0.34, 0.02, dark, [0, -0.975, 0.065], { ink: 1.055, castShadow: false });
    k.RB(leg, 0.15, 0.035, 0.08, 0.015, rope, [0, -0.885, 0.11], { rot: [0.35, 0, 0], ink: 1.08 });
    parts[side < 0 ? 'legL' : 'legR'] = leg;
  }

  const body = k.pivot(group, 0, 1.0, 0);
  parts.body = body;
  parts.bodyBaseY = 1.0;

  // Long ragged pilgrim robe, flaring to the ankles, with raised folds.
  k.LATHE(body, [[0.36, -0.78], [0.34, -0.62], [0.3, -0.44], [0.255, -0.24], [0.22, -0.06], [0.2, 0.05]], robeUp, [0, 0, 0], { scale: [1, 1, 0.84], segments: 20, ink: 1.04 });
  k.RING(body, 0.366, 0.358, 0.055, robeDark, [0, -0.765, 0], { seg: 20, scale: [1, 1, 0.84], ink: 1.06 });
  for (const [x, rz] of [[-0.19, 0.06], [-0.065, 0.02], [0.065, -0.02], [0.19, -0.06]]) {
    const z = Math.sqrt(Math.max(0, 0.25 * 0.25 - x * x)) + 0.012;
    k.FOLD(body, x, -0.38, z, 0.6, 0.02, robeDark, [-0.09, 0, rz]);
  }

  // Waist rope with a knot, hanging cords and a powder horn on the hip.
  k.TOR(body, 0.228, 0.036, rope, [0, 0.03, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.03, 0.84, 1], ink: 1.065, tubularSegments: 20 });
  k.SPH(body, 0.055, rope, [0.1, 0.01, 0.2], { scale: [1.1, 0.9, 0.9], ink: 1.08 });
  k.CAP(body, 0.022, 0.3, rope, [0.08, -0.16, 0.21], { rot: [0.08, 0, 0.12], ink: 1.09 });
  k.CAP(body, 0.02, 0.22, rope, [0.13, -0.11, 0.2], { rot: [0.06, 0, -0.1], ink: 1.09 });
  k.LATHE(body, [[0.012, -0.17], [0.05, -0.1], [0.075, 0], [0.055, 0.1], [0.02, 0.14]], shawl, [-0.23, 0.02, 0.11], { rot: [0.1, 0, 0.5], segments: 12, ink: 1.06 });

  // Narrow chest under the robe, a dark shawl down the back, and a dynamite vest.
  k.LATHE(body, [[0.2, 0.02], [0.215, 0.16], [0.24, 0.34], [0.235, 0.5], [0.15, 0.62]], robe, [0, 0, 0], { scale: [1, 1, 0.8], ink: 1.04 });
  k.LATHE(body, [[0.39, -0.34], [0.36, -0.12], [0.32, 0.08], [0.3, 0.24], [0.21, 0.42], [0.1, 0.52]], shawlUp, [0, 0.42, -0.02], { thetaStart: 1.5, thetaLength: 3.28, scale: [1, 1, 0.86], segments: 20, ink: 1.04 });
  k.RING(body, 0.395, 0.388, 0.045, shawl, [0, 0.085, -0.02], { thetaStart: 1.5, thetaLength: 3.28, seg: 20, scale: [1, 1, 0.86], ink: 1.06 });
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.3;
    const x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.195 + 0.02;
    k.RING(body, 0.034, 0.036, 0.25, dyn, [x, 0.33, z], { seg: 10, open: false, ink: 1.06 });
    k.RING(body, 0.03, 0.034, 0.04, dark, [x, 0.46, z], { seg: 10, open: false, ink: 1.07 });
    for (const y of [0.27, 0.38]) k.TOR(body, 0.038, 0.011, band, [x, y, z], { rot: [Math.PI / 2, 0, 0], radialSegments: 5, tubularSegments: 10, ink: 1.09 });
    k.TUBE(body, [[x, 0.47, z], [x * 0.9, 0.52, z * 0.9], [x * 0.6, 0.56, z * 0.8]], 0.011, dark, [0, 0, 0], { ink: 1.1, segments: 6 });
  }
  for (const side of [-1, 1]) {
    k.RING(body, 0.034, 0.036, 0.25, dyn, [side * 0.235, 0.33, 0.04], { rot: [0, 0, side * 0.1], seg: 10, open: false, ink: 1.06 });
    k.RING(body, 0.034, 0.036, 0.25, dyn, [side * 0.2, 0.33, -0.13], { rot: [0, 0, side * 0.08], seg: 10, open: false, ink: 1.06 });
    k.TOR(body, 0.038, 0.011, band, [side * 0.233, 0.38, 0.04], { rot: [Math.PI / 2, 0, side * 0.1], radialSegments: 5, tubularSegments: 10, ink: 1.09 });
    k.TUBE(body, [[side * 0.13, 0.6, 0.16], [side * 0.15, 0.53, -0.05], [side * 0.13, 0.4, -0.2]], 0.022, dark, [0, 0, 0], { ink: 1.09, segments: 8 });
  }
  k.TOR(body, 0.245, 0.028, dark, [0, 0.4, 0.01], { rot: [Math.PI / 2, 0, 0], scale: [1.05, 1.0, 0.85], ink: 1.075, tubularSegments: 22 });

  // Dynamite bundle on the back, a fuse curling up, and the lit spark on top.
  for (const [y, len] of [[0.36, 0.4], [0.45, 0.44], [0.54, 0.4]]) {
    k.RING(body, 0.048, 0.048, len, dyn, [0, y, -0.285], { rot: [0, 0, Math.PI / 2], seg: 12, open: false, ink: 1.06 });
    for (const x of [-0.11, 0.11]) k.TOR(body, 0.05, 0.012, band, [x, y, -0.285], { rot: [0, Math.PI / 2, 0], radialSegments: 5, tubularSegments: 12, ink: 1.09 });
  }
  k.RB(body, 0.07, 0.34, 0.014, 0.006, dark, [0, 0.45, -0.334], { ink: 1.08 });
  k.TUBE(body, [[0, 0.58, -0.285], [0.06, 0.68, -0.29], [0.16, 0.74, -0.27], [0.2, 0.8, -0.25]], 0.016, dark, [0, 0, 0], { ink: 1.1, segments: 10 });
  const spark = k.pivot(body, 0.21, 0.82, -0.25);
  k.GEM(spark, 0.075, coreMat, [0, 0, 0], { scale: [0.85, 1.35, 0.85] });
  parts.core = spark;

  const head = k.pivot(body, 0, 0.7, 0.12);
  parts.head = head;
  // Deep hood, open at the front, over a dark cowl.
  k.LATHE(head, [[0.29, -0.22], [0.29, -0.04], [0.27, 0.12], [0.22, 0.26], [0.14, 0.36], [0.05, 0.41], [0.001, 0.42]], shawlUp, [0, 0, -0.025], { thetaStart: 0.82, thetaLength: Math.PI * 2 - 1.64, scale: [1, 1, 0.98], segments: 20, ink: 1.04 });
  k.SPH(head, 0.16, dark, [0, 0.04, -0.01], { scale: [0.92, 1.04, 0.9], ink: false });
  // Pale mask: long oval, dark eye holes, painted red tears and a crack.
  k.SPH(head, 0.155, mask, [0, 0.05, 0.055], { scale: [0.88, 1.1, 0.62], widthSegments: 18, heightSegments: 14, ink: 1.06 });
  k.SPH(head, 0.07, dark, [0, -0.075, 0.07], { scale: [0.9, 0.85, 0.7], ink: false });
  for (const side of [-1, 1]) {
    k.SPH(head, 0.043, dark, [side * 0.05, 0.084, 0.15], { scale: [1.1, 0.82, 0.35], ink: false });
    k.SPH(head, 0.017, eyeMat, [side * 0.05, 0.082, 0.164], { ink: false });
    k.RB(head, 0.015, 0.08, 0.012, 0.005, dyn, [side * 0.056, 0.012, 0.151], { rot: [0.05, 0, side * 0.06], ink: 1.08 });
  }
  k.RB(head, 0.016, 0.075, 0.016, 0.006, dark, [0, -0.035, 0.145], { rot: [0.12, 0, 0], ink: 1.08 });
  k.TUBE(head, [[0.02, 0.125, 0.148], [0.046, 0.16, 0.138], [0.036, 0.19, 0.122]], 0.008, maskDark, [0, 0, 0], { ink: 1.08, segments: 6 });
  k.TOR(head, 0.2, 0.024, rope, [0, -0.16, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.05, 0.92, 1], ink: 1.07, tubularSegments: 18 });

  // Left arm: a wide sleeve and a wrapped hand, swinging with the stride.
  const armL = k.pivot(body, -0.27, 0.55, 0.03);
  k.SPH(armL, 0.11, robe, [0, -0.01, 0]);
  k.LATHE(armL, [[0.1, -0.36], [0.105, -0.25], [0.095, -0.1], [0.085, -0.02]], robe, [0, 0, 0], { scale: [1, 1, 0.95], ink: 1.05 });
  k.RB(armL, 0.14, 0.2, 0.035, 0.015, robeDark, [-0.075, -0.28, 0], { rot: [0, 0, 0.16], ink: 1.06 });
  k.RING(armL, 0.085, 0.098, 0.07, shawl, [0, -0.38, 0.01], { rot: [-0.08, 0, 0], seg: 14, open: false, ink: 1.06 });
  k.SPH(armL, 0.068, wrap, [0, -0.46, 0.02], { ink: 1.06 });
  for (let i = -1; i <= 1; i++) k.CAP(armL, 0.018, 0.045, wrap, [i * 0.032, -0.5, 0.055], { rot: [0.55, 0, 0], ink: 1.09, radialSegments: 8, capSegments: 4 });
  armL.rotation.x = -0.42;
  armL.rotation.z = -0.2;
  parts.armL = armL;
  parts.armBase.L = -0.42;
  parts.armZ.L = -0.2;

  // Right arm bent to carry the torch upright in front.
  const armR = k.pivot(body, 0.27, 0.55, 0.03);
  k.SPH(armR, 0.11, robe, [0, -0.01, 0]);
  k.LATHE(armR, [[0.085, -0.3], [0.095, -0.22], [0.095, -0.1], [0.085, -0.02]], robe, [0, 0, 0], { ink: 1.05 });
  k.SPH(armR, 0.082, robeDark, [0, -0.31, 0.06], { ink: 1.055 });
  k.CAP(armR, 0.07, 0.26, robe, [0, -0.315, 0.19], { rot: [Math.PI / 2 - 0.1, 0, 0], ink: 1.055 });
  k.RING(armR, 0.085, 0.076, 0.075, shawl, [0, -0.305, 0.3], { rot: [Math.PI / 2 - 0.1, 0, 0], seg: 14, open: false, ink: 1.065 });
  k.SPH(armR, 0.068, wrap, [0.005, -0.3, 0.37], { scale: [1, 1.05, 1.1], ink: 1.06 });
  // Torch: a wrapped haft, iron cup, charred head and a two-tone flame.
  const torch = k.pivot(armR, 0.01, -0.3, 0.39);
  k.CAP(torch, 0.026, 0.86, wood, [0, 0.16, 0], { ink: 1.07 });
  for (const y of [-0.2, -0.12, -0.04, 0.04, 0.12]) k.TOR(torch, 0.036, 0.012, rope, [0, y, 0], { rot: [Math.PI / 2, 0, 0], radialSegments: 6, tubularSegments: 12, ink: 1.09 });
  k.RING(torch, 0.07, 0.045, 0.1, iron, [0, 0.63, 0], { seg: 14, open: false, ink: 1.06 });
  k.TOR(torch, 0.075, 0.016, dark, [0, 0.68, 0], { rot: [Math.PI / 2, 0, 0], ink: 1.08, tubularSegments: 14 });
  k.SPH(torch, 0.075, char, [0, 0.72, 0], { scale: [0.95, 0.7, 0.95], ink: 1.07 });
  k.GEM(torch, 0.1, flame, [0, 0.86, 0], { scale: [0.8, 1.55, 0.8], ink: false });
  k.GEM(torch, 0.06, hot, [0, 0.82, 0.02], { scale: [0.75, 1.45, 0.75], ink: false });
  armR.rotation.z = 0.12;
  parts.armR = armR;
  parts.armBase.R = 0;
  parts.armZ.R = 0.12;
}
