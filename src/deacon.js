// The Scrap Deacon: the Choir's gunner. A tall deacon in a ragged greatcoat under welded
// scrap plate, with a road sign bolted to one shoulder, a bandolier of shells, a welded
// face plate with one red eye, and a drum-fed double cannon. Built with the kit
// enemies.js passes in as `k`; faces +Z.
import { shapes } from './bosses.js';

export function buildDeacon(k, group, parts) {
  const { chain } = shapes(k);
  const pants = k.toon(0x28222f), coat = k.toon(0x4c415e), coatLight = k.toon(0x6a5c80), coatUp = k.cloth(0x40364e);
  const rag = k.toon(0x8a2a2e), ragDark = k.toon(0x5b1a20), leather = k.toon(0x5a3b2a);
  const iron = k.toon(0x4b434c), steel = k.toon(0x77707f), rust = k.toon(0x8a5a3a), brass = k.toon(0xc19044);
  const sign = k.toon(0xd9a83a), dark = k.toon(0x1c1620), wood = k.toon(0x5d3d2a);
  const red = k.ember(0xff2a2a), hot = k.ember(0xffb060);

  for (const side of [-1, 1]) {
    const leg = k.pivot(group, side * 0.15, 1.04, 0);
    // Trousers, iron knee cap, welder's shin plate and heavy iron-shod boots.
    k.LATHE(leg, [[0.074, -0.46], [0.095, -0.38], [0.11, -0.2], [0.105, -0.03]], pants, [0, 0, 0], { scale: [1, 1, 0.95], ink: 1.06 });
    k.SPH(leg, 0.092, coatLight, [0, -0.47, 0.025]);
    k.RB(leg, 0.15, 0.13, 0.09, 0.035, iron, [0, -0.47, 0.085], { rot: [0.12, 0, 0], ink: 1.06 });
    k.LATHE(leg, [[0.066, -0.92], [0.08, -0.88], [0.1, -0.72], [0.112, -0.54], [0.114, -0.47]], dark, [0, 0, 0], { scale: [1, 1, 0.96], ink: 1.06 });
    k.RB(leg, 0.17, 0.33, 0.085, 0.035, rust, [0, -0.7, 0.082], { rot: [0.05, 0, 0], ink: 1.055 });
    for (const y of [-0.6, -0.8]) k.SPH(leg, 0.024, brass, [side * 0.05, y, 0.13], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    for (const y of [-0.56, -0.86]) k.TOR(leg, 0.108, 0.02, rag, [0, y, 0], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.98, 1], ink: 1.08, radialSegments: 6, tubularSegments: 14 });
    k.RB(leg, 0.185, 0.12, 0.34, 0.055, dark, [0, -0.94, 0.06], { ink: 1.06 });
    k.SPH(leg, 0.09, iron, [0, -0.94, 0.225], { scale: [1, 0.8, 1.12], ink: 1.06 });
    k.RB(leg, 0.2, 0.05, 0.38, 0.022, dark, [0, -1.005, 0.065], { ink: 1.055, castShadow: false });
    k.RB(leg, 0.16, 0.05, 0.09, 0.02, rust, [0, -0.885, 0.155], { rot: [0.2, 0, 0], ink: 1.09 });
    parts[side < 0 ? 'legL' : 'legR'] = leg;
  }

  const body = k.pivot(group, 0, 1.04, 0);
  parts.body = body;
  parts.bodyBaseY = 1.04;

  // Ragged coat skirt, open at the front, with a red Choir stole down to the knees.
  k.LATHE(body, [[0.37, -0.76], [0.34, -0.56], [0.29, -0.32], [0.255, -0.08], [0.232, 0.04]], coatUp, [0, 0, 0], { thetaStart: Math.PI - 1.16, thetaLength: 2.32, scale: [1, 1, 0.86], segments: 20, ink: 1.04 });
  k.LATHE(body, [[0.365, -0.7], [0.325, -0.46], [0.285, -0.24], [0.252, -0.04], [0.236, 0.04]], coatUp, [0, 0, 0], { thetaStart: 0.46, thetaLength: 1.6, scale: [1, 1, 0.86], segments: 16, ink: 1.04 });
  k.LATHE(body, [[0.365, -0.7], [0.325, -0.46], [0.285, -0.24], [0.252, -0.04], [0.236, 0.04]], coatUp, [0, 0, 0], { thetaStart: -2.06, thetaLength: 1.6, scale: [1, 1, 0.86], segments: 16, ink: 1.04 });
  k.RB(body, 0.17, 0.74, 0.04, 0.02, rag, [0, -0.34, 0.3], { rot: [-0.07, 0, 0], ink: 1.06 });
  k.RB(body, 0.115, 0.32, 0.035, 0.015, ragDark, [0, -0.5, 0.325], { rot: [-0.07, 0, 0.04], ink: 1.07 });
  k.TOR(body, 0.05, 0.014, brass, [0, -0.16, 0.318], { rot: [-0.07, 0, 0], ink: 1.09, tubularSegments: 14 });
  k.SPH(body, 0.026, brass, [0, -0.16, 0.322], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
  for (const y of [-0.4, -0.6]) k.SPH(body, 0.02, brass, [0, y, 0.336 + (y + 0.36) * 0.07], { ink: 1.1, widthSegments: 8, heightSegments: 6 });

  // Hips, belt with a scrap buckle, and a worn leather pouch.
  k.SPH(body, 0.215, pants, [0, 0.03, 0], { scale: [1.08, 0.7, 0.82] });
  k.TOR(body, 0.23, 0.042, leather, [0, 0.075, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.05, 0.84, 1], ink: 1.065 });
  k.RB(body, 0.105, 0.105, 0.055, 0.025, brass, [0, 0.075, 0.195], { rot: [0, 0, Math.PI / 4], ink: 1.08 });
  k.RB(body, 0.12, 0.15, 0.09, 0.035, leather, [-0.21, -0.01, 0.11], { rot: [0.08, 0, 0.12], ink: 1.06 });
  k.RB(body, 0.13, 0.05, 0.1, 0.02, ragDark, [-0.21, 0.045, 0.115], { rot: [0.08, 0, 0.12], ink: 1.07 });

  // Torso under a bolted scrap breastplate with a red stripe and rivets.
  k.LATHE(body, [[0.2, 0.02], [0.215, 0.14], [0.245, 0.32], [0.27, 0.5], [0.26, 0.6], [0.16, 0.68]], coat, [0, 0, 0], { scale: [1, 1, 0.76], ink: 1.04 });
  k.RB(body, 0.34, 0.3, 0.085, 0.045, iron, [0, 0.42, 0.175], { rot: [0.08, 0, 0], ink: 1.05 });
  k.RB(body, 0.3, 0.09, 0.095, 0.03, steel, [0, 0.555, 0.165], { rot: [0.08, 0, 0], ink: 1.06 });
  k.RB(body, 0.05, 0.25, 0.02, 0.008, rag, [0.08, 0.43, 0.226], { rot: [0.08, 0, 0.05], ink: 1.08 });
  for (const x of [-0.12, 0.12]) for (const y of [0.34, 0.48]) k.SPH(body, 0.026, rust, [x, y, 0.228 - (y - 0.42) * 0.1], { ink: 1.12, widthSegments: 8, heightSegments: 6 });

  // Bandolier from the shoulder to the opposite hip, hung with brass shells.
  k.TOR(body, 0.295, 0.036, leather, [0, 0.38, 0], { rot: [0.12, 0, 0.62], scale: [1, 1.18, 0.8], ink: 1.07, tubularSegments: 24 });
  for (let i = 0; i < 6; i++) {
    const x = -0.15 + i * 0.06, y = 0.555 - i * 0.068, z = 0.248 - Math.abs(x) * 0.28;
    k.RING(body, 0.022, 0.025, 0.095, brass, [x, y, z], { rot: [0.12, 0, 0.28], seg: 8, open: false, ink: 1.085 });
    k.RING(body, 0.021, 0.021, 0.03, rag, [x, y + 0.03, z], { rot: [0.12, 0, 0.28], seg: 8, open: false, ink: 1.09 });
  }

  // Canvas pack, bedroll and straps on the back.
  k.RB(body, 0.27, 0.33, 0.15, 0.06, coat, [0, 0.42, -0.3], { ink: 1.055 });
  k.RB(body, 0.285, 0.15, 0.16, 0.05, leather, [0, 0.53, -0.305], { rot: [0.08, 0, 0], ink: 1.06 });
  k.CAP(body, 0.08, 0.26, rag, [0, 0.5, -0.39], { rot: [0, 0, Math.PI / 2], ink: 1.065 });
  for (const x of [-0.115, 0.115]) {
    k.TOR(body, 0.088, 0.018, leather, [x, 0.5, -0.39], { rot: [0, Math.PI / 2, 0], ink: 1.09 });
    k.RB(body, 0.045, 0.32, 0.04, 0.02, dark, [x, 0.42, -0.228], { rot: [0.05, 0, 0], ink: 1.08 });
  }

  // Road-sign pauldron on the right shoulder: yellow plate, black hazard bars, bolts.
  k.SPH(body, 0.155, coat, [0.31, 0.63, 0], { scale: [1.08, 0.86, 1], ink: 1.05 });
  const signPlate = k.pivot(body, 0.36, 0.77, 0.02);
  signPlate.rotation.set(0.42, 0.2, -0.36);
  k.RB(signPlate, 0.36, 0.035, 0.32, 0.03, iron, [0.04, 0, 0], { ink: 1.06 });
  k.RB(signPlate, 0.32, 0.03, 0.27, 0.025, sign, [0.04, 0.03, 0], { ink: 1.055 });
  for (let i = -1; i <= 1; i++) k.RB(signPlate, 0.055, 0.018, 0.25, 0.008, dark, [0.04 + i * 0.095, 0.049, 0], { rot: [0, 0.55, 0], ink: 1.06 });
  for (const [x, z] of [[-0.09, 0.11], [0.17, 0.11], [-0.09, -0.11], [0.17, -0.11]]) k.SPH(signPlate, 0.026, brass, [x, 0.04, z], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
  k.RB(signPlate, 0.09, 0.05, 0.09, 0.02, rust, [0.185, 0.006, 0.135], { rot: [0.2, 0.4, 0.5], ink: 1.08 });
  k.CAP(signPlate, 0.022, 0.16, steel, [-0.1, -0.09, -0.02], { rot: [0.3, 0, -0.5], ink: 1.08 });
  chain(body, [0.35, 0.66, 0.14], [0.14, 0.5, 0.22], 0.03, 5, iron, 0.022);

  // Left shoulder: riveted scrap plates over the coat, with a short hanging chain.
  k.SPH(body, 0.155, coat, [-0.31, 0.63, 0], { scale: [1.08, 0.86, 1], ink: 1.05 });
  k.RB(body, 0.23, 0.055, 0.2, 0.026, rust, [-0.35, 0.72, 0], { rot: [0, 0, 0.2], ink: 1.06 });
  k.RB(body, 0.17, 0.05, 0.16, 0.024, iron, [-0.38, 0.78, 0], { rot: [0, 0, 0.28], ink: 1.06 });
  for (const z of [-0.06, 0.06]) k.SPH(body, 0.024, brass, [-0.34, 0.79, z], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
  chain(body, [-0.42, 0.72, 0.06], [-0.37, 0.45, 0.13], 0.03, 5, iron, 0.022);

  // High torn collar and an iron gorget over the throat.
  k.RING(body, 0.23, 0.17, 0.2, coatUp, [0, 0.72, -0.015], { thetaStart: 0.95, thetaLength: Math.PI * 2 - 1.9, seg: 20, scale: [1, 1, 0.95], ink: 1.05 });
  k.RING(body, 0.185, 0.19, 0.09, iron, [0, 0.69, 0.025], { thetaStart: -1.2, thetaLength: 2.4, seg: 16, scale: [1, 1, 0.9], ink: 1.06 });
  k.SPH(body, 0.085, dark, [0, 0.69, 0.01], { scale: [1, 0.9, 1] });

  const head = k.pivot(body, 0, 0.86, 0.025);
  parts.head = head;
  // Ragged iron-brimmed cowl behind a welded face plate.
  k.LATHE(head, [[0.205, -0.1], [0.2, 0.04], [0.18, 0.2], [0.14, 0.32], [0.07, 0.4], [0.001, 0.42]], coat, [0, 0.02, -0.05], { scale: [1, 1, 1.02], segments: 18, ink: 1.045 });
  k.RB(head, 0.3, 0.05, 0.11, 0.022, steel, [0, 0.16, 0.125], { rot: [0.24, 0, 0], ink: 1.06 });
  k.RB(head, 0.275, 0.26, 0.1, 0.042, iron, [0, 0.035, 0.1], { rot: [0.03, 0, 0], ink: 1.05 });
  k.RB(head, 0.225, 0.1, 0.11, 0.036, steel, [0.01, -0.075, 0.098], { rot: [0.12, 0, 0.03], ink: 1.055 });
  // Weld beads across the brow and down the cheek.
  k.TUBE(head, [[-0.13, 0.105, 0.152], [-0.03, 0.09, 0.16], [0.06, 0.098, 0.158], [0.13, 0.12, 0.15]], 0.011, steel, [0, 0, 0], { ink: 1.08, segments: 10 });
  k.TUBE(head, [[-0.13, 0.06, 0.15], [-0.095, -0.01, 0.155], [-0.06, -0.075, 0.15]], 0.01, steel, [0, 0, 0], { ink: 1.08, segments: 8 });
  // A bolted patch covers the left eye; the right eye is a single red lens.
  k.RB(head, 0.1, 0.085, 0.03, 0.014, rust, [-0.066, 0.055, 0.155], { rot: [0.03, 0, -0.06], ink: 1.07 });
  for (const [x, y] of [[-0.1, 0.082], [-0.036, 0.032]]) k.SPH(head, 0.018, steel, [x, y, 0.172], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
  k.TOR(head, 0.056, 0.021, dark, [0.068, 0.055, 0.15], { ink: 1.07, radialSegments: 7, tubularSegments: 16 });
  k.SPH(head, 0.042, red, [0.068, 0.055, 0.148], { ink: false });
  k.SPH(head, 0.02, hot, [0.068, 0.055, 0.176], { ink: false });
  // Breathing slits in the jaw plate and rivets at the corners.
  for (let i = -1; i <= 1; i++) k.RB(head, 0.022, 0.06, 0.025, 0.008, dark, [i * 0.042, -0.072, 0.153], { rot: [0.12, 0, 0], ink: 1.08 });
  for (const [x, y] of [[-0.115, 0.14], [0.115, 0.14], [0.11, -0.03], [-0.11, -0.03]]) k.SPH(head, 0.022, rust, [x, y, 0.152], { ink: 1.12, widthSegments: 8, heightSegments: 6 });

  // Sleeve: shoulder, bent elbow, rag cuff and a strapped scrap bracer.
  const sleeve = (arm) => {
    k.SPH(arm, 0.115, coat, [0, -0.02, 0]);
    k.LATHE(arm, [[0.082, -0.28], [0.097, -0.22], [0.1, -0.12], [0.09, -0.03]], coat, [0, 0, 0], { scale: [1, 1, 0.95], ink: 1.06 });
    k.SPH(arm, 0.092, coatLight, [0, -0.31, 0.015], { ink: 1.055 });
    k.LATHE(arm, [[0.07, -0.53], [0.086, -0.47], [0.094, -0.37], [0.082, -0.27]], coat, [0, 0, 0.025], { scale: [1, 1, 0.95], ink: 1.055 });
    k.RING(arm, 0.103, 0.088, 0.09, rag, [0, -0.545, 0.04], { rot: [-0.15, 0, 0], seg: 14, open: false, ink: 1.065 });
    k.RB(arm, 0.1, 0.17, 0.095, 0.035, iron, [0, -0.4, 0.045], { rot: [-0.1, 0, 0], ink: 1.055 });
    for (const y of [-0.35, -0.45]) k.SPH(arm, 0.022, rust, [0.0, y, 0.115], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
  };

  // Left arm swings free with a gloved hand.
  const armL = k.pivot(body, -0.355, 0.62, 0);
  sleeve(armL);
  k.SPH(armL, 0.085, dark, [0, -0.62, 0.07], { scale: [0.95, 0.9, 1.08] });
  for (let i = 0; i < 3; i++) k.CAP(armL, 0.019, 0.05, dark, [-0.035 + i * 0.035, -0.665, 0.11], { rot: [0.55, 0, 0], ink: 1.1, radialSegments: 8, capSegments: 4 });
  armL.rotation.x = -0.5;
  parts.armL = armL;
  parts.armBase.L = -0.5;

  // Right arm braces the cannon under its barrels.
  const armR = k.pivot(body, 0.355, 0.62, 0.02);
  sleeve(armR);
  k.SPH(armR, 0.085, dark, [0, -0.62, 0.075], { scale: [0.95, 0.9, 1.08] });
  for (let i = 0; i < 3; i++) k.CAP(armR, 0.019, 0.052, dark, [-0.036 + i * 0.036, -0.66, 0.118], { rot: [0.8, 0, 0], ink: 1.1, radialSegments: 8, capSegments: 4 });
  armR.rotation.x = -1.0;
  armR.rotation.z = -0.2;
  parts.armR = armR;
  parts.armBase.R = -1.0;
  parts.armZ.R = -0.2;

  // Drum-fed double cannon held at chest height, pointing forward (+Z).
  const gun = k.pivot(body, 0.33, 0.5, 0.26);
  parts.gun = gun;
  parts.gunBaseZ = 0.26;
  // Receiver with a ribbed top cover, spade stock and brass butt plate.
  k.RB(gun, 0.3, 0.22, 0.44, 0.055, iron, [0, 0.02, 0.02], { ink: 1.05 });
  k.RB(gun, 0.24, 0.045, 0.3, 0.02, steel, [0, 0.15, 0.02], { ink: 1.055 });
  k.RB(gun, 0.05, 0.03, 0.22, 0.01, rag, [0, 0.176, 0.04], { ink: 1.08 });
  for (let i = 0; i < 5; i++) k.RB(gun, 0.27, 0.022, 0.025, 0.008, dark, [0, 0.12, -0.1 + i * 0.055], { ink: 1.08 });
  k.RB(gun, 0.08, 0.16, 0.2, 0.04, wood, [0, -0.03, -0.27], { rot: [0.12, 0, 0], ink: 1.06 });
  k.RB(gun, 0.11, 0.22, 0.05, 0.022, iron, [0, -0.075, -0.38], { rot: [0.1, 0, 0], ink: 1.06 });
  for (const side of [-1, 1]) {
    k.RB(gun, 0.018, 0.1, 0.24, 0.01, steel, [side * 0.153, 0.03, 0.02], { ink: 1.075 });
    for (const z of [-0.06, 0.1]) k.SPH(gun, 0.022, brass, [side * 0.165, 0.03, z], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
  }
  // Drum magazine slung under the receiver, with an iron band and a red mark.
  k.RING(gun, 0.17, 0.17, 0.17, dark, [0, -0.15, -0.02], { rot: [0, 0, Math.PI / 2], seg: 20, open: false, ink: 1.05 });
  for (const side of [-1, 1]) {
    k.RING(gun, 0.14, 0.14, 0.03, rust, [side * 0.088, -0.15, -0.02], { rot: [0, 0, Math.PI / 2], seg: 18, open: false, ink: 1.06 });
    k.SPH(gun, 0.045, brass, [side * 0.105, -0.15, -0.02], { scale: [0.55, 1, 1], ink: 1.08 });
  }
  k.TOR(gun, 0.172, 0.022, iron, [0, -0.15, -0.02], { rot: [0, Math.PI / 2, 0], ink: 1.065, tubularSegments: 22 });
  k.RB(gun, 0.16, 0.16, 0.12, 0.03, brass, [0, -0.07, 0.02], { ink: 1.06 });
  k.SPH(gun, 0.03, rag, [0.103, -0.115, 0.025], { scale: [0.35, 1, 1], ink: 1.1 });
  // Dangling spare shells under the drum.
  for (let i = 0; i < 3; i++) k.RING(gun, 0.024, 0.026, 0.1, brass, [-0.05 + i * 0.05, -0.36 - (i % 2) * 0.02, 0.03], { rot: [0.15, 0, 0.12], seg: 8, open: false, ink: 1.085 });
  // Two barrels in welded shrouds, joined by clamps and capped with iron collars.
  for (const side of [-1, 1]) {
    k.RING(gun, 0.045, 0.052, 0.66, steel, [side * 0.085, 0.07, 0.56], { rot: [Math.PI / 2, 0, 0], seg: 14, open: false, ink: 1.055 });
    k.RB(gun, 0.105, 0.105, 0.27, 0.032, iron, [side * 0.085, 0.07, 0.49], { ink: 1.05 });
    k.RING(gun, 0.06, 0.055, 0.075, rust, [side * 0.085, 0.07, 0.875], { rot: [Math.PI / 2, 0, 0], seg: 12, open: false, ink: 1.065 });
    k.RING(gun, 0.03, 0.03, 0.025, dark, [side * 0.085, 0.07, 0.905], { rot: [Math.PI / 2, 0, 0], seg: 10, open: false, ink: false });
  }
  k.RB(gun, 0.27, 0.05, 0.07, 0.02, steel, [0, 0.07, 0.68], { ink: 1.06 });
  k.RB(gun, 0.245, 0.045, 0.06, 0.018, steel, [0, 0.07, 0.33], { ink: 1.06 });
  k.RB(gun, 0.26, 0.03, 0.2, 0.012, rust, [0, 0.185, 0.5], { rot: [0.14, 0, 0], ink: 1.06 });
  for (const z of [0.44, 0.56]) k.SPH(gun, 0.022, brass, [0, 0.205, z], { ink: 1.1, widthSegments: 8, heightSegments: 6 });
  // Fore-grip and trigger guard where the right hand braces the gun.
  k.RB(gun, 0.065, 0.2, 0.075, 0.026, dark, [0, -0.12, 0.34], { rot: [-0.25, 0, 0], ink: 1.06 });
  k.TOR(gun, 0.048, 0.014, brass, [0, -0.13, 0.34], { ink: 1.09, tubularSegments: 14 });
  k.TOR(gun, 0.06, 0.013, dark, [0, -0.12, 0.17], { rot: [0, Math.PI / 2, 0], arc: 3.4, ink: 1.085, tubularSegments: 14 });
  const muzzle = k.pivot(gun, 0, 0.07, 0.94);
  parts.muzzle = muzzle;
}
