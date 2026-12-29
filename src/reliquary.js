// The Reliquary: the Choir's pit brute. A hooded giant in sackcloth with a red apron
// and a padlock, crossed chains over its chest, a cage of skulls strapped to its back
// and a sledgehammer carried in the right hand. Built with the kit enemies.js passes
// in as `k`; faces +Z.
import { shapes } from './bosses.js';

export function buildReliquary(k, group, parts) {
  const { skull, chain, fist } = shapes(k);
  const sack = k.toon(0x6b5a48), sackDark = k.toon(0x4b3d33), sackLight = k.toon(0x8a765c);
  const hood = k.toon(0x4a3b35), hoodUp = k.cloth(0x53433c);
  const apron = k.cloth(0x8a2229), apronS = k.toon(0x76202a), apronDark = k.toon(0x55141b);
  const rope = k.toon(0xb9925a), iron = k.toon(0x46404d), ironLight = k.toon(0x655e6c), rust = k.toon(0x8a5a3a);
  const wood = k.toon(0x5d3d2a), leather = k.toon(0x3d2c25), bone = k.toon(0xdec8a4);
  const dark = k.toon(0x1e181d), gold = k.toon(0xd9a43c), eyeMat = k.ember(0xff7a2a);

  // A run of chain links draped along a curved path, alternating their facing.
  const drape = (parent, pts, mat, size, per = 5) => {
    let n = 0;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1];
      for (let i = 0; i < per; i++) {
        const t = i / per;
        k.TOR(parent, size, size * 0.32, mat, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], { rot: [0.3, (n++ % 2) * Math.PI / 2, 0.3], ink: 1.12, tubularSegments: 10, radialSegments: 5 });
      }
    }
  };

  for (const side of [-1, 1]) {
    const leg = k.pivot(group, side * 0.3, 1.0, 0);
    // Thick sackcloth thighs, iron knee plates, lashings and heavy boots.
    k.LATHE(leg, [[0.145, -0.45], [0.2, -0.38], [0.235, -0.2], [0.23, -0.04]], sackDark, [0, 0, 0], { scale: [1, 1, 0.95], segments: 18, ink: 1.045 });
    k.TOR(leg, 0.228, 0.038, rope, [0, -0.17, 0], { rot: [Math.PI / 2, 0, 0], scale: [1.02, 0.96, 1], ink: 1.075, tubularSegments: 18 });
    k.SPH(leg, 0.175, sack, [0, -0.48, 0.035], { scale: [1.02, 0.95, 1.02], ink: 1.05 });
    k.RB(leg, 0.25, 0.2, 0.11, 0.05, iron, [0, -0.48, 0.17], { rot: [0.08, 0, 0], ink: 1.05 });
    for (const x of [-0.08, 0.08]) k.SPH(leg, 0.028, ironLight, [x, -0.47, 0.235], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    k.LATHE(leg, [[0.125, -0.92], [0.165, -0.86], [0.195, -0.68], [0.185, -0.52], [0.165, -0.46]], sack, [0, 0, 0], { scale: [1, 1, 0.94], segments: 18, ink: 1.05 });
    for (const [y, mat] of [[-0.62, sackDark], [-0.76, hood], [-0.88, sackDark]]) k.TOR(leg, 0.192, 0.03, mat, [0, y, 0.015], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.98, 1], ink: 1.08, tubularSegments: 16 });
    k.RB(leg, 0.26, 0.14, 0.24, 0.055, leather, [0, -0.93, 0.03], { ink: 1.06 });
    k.RB(leg, 0.3, 0.2, 0.46, 0.085, dark, [0, -0.9, 0.09], { ink: 1.05 });
    k.SPH(leg, 0.15, iron, [0, -0.89, 0.3], { scale: [1.04, 0.82, 1.02], ink: 1.055 });
    k.RB(leg, 0.32, 0.06, 0.5, 0.025, iron, [0, -0.995, 0.08], { ink: 1.055, castShadow: false });
    parts[side < 0 ? 'legL' : 'legR'] = leg;
  }

  const body = k.pivot(group, 0, 1.0, 0);
  parts.body = body;
  parts.bodyBaseY = 1.0;

  // Hips, waist rope and the red apron with its bone eye and hanging ties.
  k.SPH(body, 0.36, sackDark, [0, 0.04, 0], { scale: [1.16, 0.74, 0.86], ink: 1.045 });
  k.TOR(body, 0.39, 0.07, rope, [0, 0.14, 0.01], { rot: [Math.PI / 2, 0, 0], scale: [1.08, 0.86, 1], ink: 1.055, tubularSegments: 24 });
  k.RB(body, 0.52, 0.88, 0.05, 0.035, apron, [0, -0.37, 0.31], { rot: [-0.1, 0, 0], ink: 1.055 });
  k.RB(body, 0.44, 0.3, 0.045, 0.03, apronDark, [0.03, -0.69, 0.365], { rot: [-0.11, 0, 0.06], ink: 1.06 });
  for (const [x, rz] of [[-0.15, 0.04], [0.15, -0.04]]) k.FOLD(body, x, -0.38, 0.342, 0.68, 0.021, apronDark, [-0.1, 0, rz]);
  k.TOR(body, 0.075, 0.018, bone, [0, -0.2, 0.36], { rot: [-0.1, 0, 0], ink: 1.08 });
  k.RB(body, 0.028, 0.13, 0.02, 0.008, bone, [0, -0.2, 0.368], { rot: [-0.1, 0, 0], ink: 1.08 });
  k.RB(body, 0.56, 0.5, 0.05, 0.035, sackDark, [0, -0.19, -0.3], { rot: [0.12, 0, 0], ink: 1.05 });
  for (const side of [-1, 1]) {
    k.RB(body, 0.3, 0.5, 0.045, 0.03, apronS, [side * 0.36, -0.16, 0.04], { rot: [0.02, 0, side * 0.16], ink: 1.055 });
    k.TUBE(body, [[side * 0.2, 0.14, 0.34], [side * 0.3, 0.02, 0.36], [side * 0.34, -0.16, 0.32]], 0.028, rope, [0, 0, 0], { ink: 1.09, segments: 10 });
  }

  // Layered sackcloth torso under a short ragged hooded mantle.
  k.LATHE(body, [[0.3, 0.05], [0.365, 0.17], [0.44, 0.36], [0.49, 0.55], [0.5, 0.72], [0.43, 0.85], [0.3, 0.93], [0.18, 0.98]], sack, [0, 0, 0], { scale: [1, 1, 0.8], segments: 22, ink: 1.04 });
  for (const y of [0.2, 0.3]) k.TOR(body, 0.31 + y * 0.16, 0.03, sackDark, [0, y, 0], { rot: [Math.PI / 2 + 0.08, 0, 0], scale: [1.3, 0.82, 1], ink: 1.075, tubularSegments: 18 });
  k.LATHE(body, [[0.5, 0.62], [0.56, 0.78], [0.52, 0.92], [0.34, 1.0], [0.2, 1.02]], hoodUp, [0, 0.04, 0.01], { scale: [1, 1, 0.86], segments: 22, ink: 1.04 });
  k.RING(body, 0.505, 0.512, 0.055, sackDark, [0, 0.665, 0.01], { seg: 22, scale: [1, 1, 0.86], ink: 1.06 });

  // Crossed chains over the chest, held by a heavy padlock and a hanging key.
  drape(body, [[-0.42, 0.84, 0.2], [-0.26, 0.66, 0.41], [-0.04, 0.48, 0.46], [0.16, 0.32, 0.42], [0.36, 0.18, 0.33]], iron, 0.05, 5);
  drape(body, [[0.42, 0.84, 0.2], [0.26, 0.66, 0.41], [0.04, 0.48, 0.47], [-0.16, 0.32, 0.42], [-0.36, 0.18, 0.33]], iron, 0.05, 5);
  k.RB(body, 0.17, 0.15, 0.075, 0.035, ironLight, [0, 0.47, 0.49], { rot: [0.12, 0, 0], ink: 1.055 });
  k.TOR(body, 0.07, 0.024, iron, [0, 0.585, 0.475], { rot: [0.12, 0, 0], arc: Math.PI, ink: 1.08 });
  k.SPH(body, 0.024, dark, [0, 0.47, 0.532], { scale: [1, 1.25, 0.4], ink: false });
  k.TOR(body, 0.04, 0.014, gold, [0.2, 0.34, 0.4], { rot: [0.1, 0, 0.25], ink: 1.09, tubularSegments: 12 });
  k.RB(body, 0.034, 0.17, 0.024, 0.01, gold, [0.22, 0.24, 0.41], { rot: [0.1, 0, 0.22], ink: 1.09 });

  // Skull cage strapped to the back: riveted iron cage, domed lid and lifting ring.
  const cageZ = -0.5;
  k.RING(body, 0.32, 0.36, 0.09, iron, [0, 0.3, cageZ], { seg: 18, open: false, scale: [1, 1, 0.95], ink: 1.05 });
  k.RING(body, 0.32, 0.34, 0.05, ironLight, [0, 0.36, cageZ], { seg: 18, open: false, scale: [1, 1, 0.95], ink: 1.065 });
  k.TOR(body, 0.32, 0.03, rust, [0, 0.72, cageZ], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.95, 1], ink: 1.075, tubularSegments: 22 });
  k.TOR(body, 0.315, 0.032, iron, [0, 1.12, cageZ], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.95, 1], ink: 1.07, tubularSegments: 22 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.RING(body, 0.018, 0.022, 0.82, iron, [Math.sin(a) * 0.315, 0.75, cageZ + Math.cos(a) * 0.3], { seg: 8, open: false, ink: 1.07 });
  }
  k.LATHE(body, [[0.32, 0], [0.295, 0.08], [0.21, 0.16], [0.1, 0.21], [0.001, 0.22]], iron, [0, 1.13, cageZ], { scale: [1, 1, 0.95], segments: 18, ink: 1.045 });
  k.TOR(body, 0.082, 0.025, gold, [0, 1.42, cageZ], { ink: 1.08, tubularSegments: 16 });
  skull(body, 0, 0.65, cageZ - 0.02, 1.35, bone, dark, Math.PI);
  skull(body, 0.16, 0.42, cageZ - 0.05, 0.78, bone, dark, Math.PI * 0.82);
  skull(body, -0.15, 0.4, cageZ - 0.04, 0.74, bone, dark, Math.PI * 1.18);
  for (const side of [-1, 1]) {
    k.RB(body, 0.075, 0.5, 0.05, 0.022, leather, [side * 0.24, 0.65, -0.43], { rot: [-0.2, side * 0.12, 0], ink: 1.07 });
    k.RB(body, 0.11, 0.1, 0.05, 0.02, ironLight, [side * 0.26, 0.83, 0.2], { rot: [0.1, 0, side * 0.1], ink: 1.07 });
  }

  // Rounded sackcloth shoulders with layered iron plates, rivets and bone spikes.
  for (const side of [-1, 1]) {
    k.SPH(body, 0.3, sack, [side * 0.56, 0.86, 0], { scale: [1.05, 0.94, 1], ink: 1.04 });
    k.SPH(body, 0.29, iron, [side * 0.6, 0.94, 0], { scale: [1.1, 0.72, 1.04], ink: 1.045 });
    k.RB(body, 0.35, 0.06, 0.31, 0.035, ironLight, [side * 0.63, 1.04, 0], { rot: [0, 0, side * 0.22], ink: 1.055 });
    for (const z of [-0.1, 0, 0.1]) k.SPH(body, 0.028, rust, [side * 0.62, 1.085, z], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    k.CLAW(body, [[side * 0.62, 1.06, -0.02], [side * 0.67, 1.24, -0.06], [side * 0.65, 1.42, -0.12]], 0.06, bone, { tip: 0.18 });
    k.CLAW(body, [[side * 0.54, 1.04, -0.1], [side * 0.55, 1.2, -0.18], [side * 0.52, 1.34, -0.28]], 0.048, bone, { tip: 0.15 });
  }

  // Rope coil and a small skull charm at the hip.
  k.TOR(body, 0.115, 0.04, rope, [0.36, 0.06, 0.1], { rot: [0.15, 0.3, 0.2], ink: 1.07, tubularSegments: 16 });
  k.TOR(body, 0.105, 0.035, rope, [-0.36, 0.05, 0.07], { rot: [0.1, -0.3, -0.15], ink: 1.07, tubularSegments: 16 });
  skull(body, -0.34, -0.12, 0.17, 0.62, bone, dark, 0.4);

  // Hood rising over the head with a bone-trimmed rim.
  k.LATHE(body, [[0.4, 0.5], [0.37, 0.72], [0.3, 0.95], [0.22, 1.16], [0.13, 1.3], [0.04, 1.36], [0.001, 1.37]], hoodUp, [0, 0.05, 0.02], { thetaStart: 1.02, thetaLength: Math.PI * 2 - 2.04, scale: [1, 1, 0.94], segments: 22, ink: 1.04 });
  for (const side of [-1, 1]) k.TUBE(body, [[side * 0.315, 0.77, 0.202], [side * 0.256, 1.0, 0.168], [side * 0.187, 1.21, 0.128], [side * 0.111, 1.35, 0.084]], 0.026, bone, [0, 0, 0], { ink: 1.08, segments: 12 });

  // The head inside the hood: a pale skull face with burning ember eyes.
  const head = k.pivot(body, 0, 1.08, 0.22);
  parts.head = head;
  k.SPH(head, 0.18, dark, [0, 0.03, -0.02], { scale: [0.95, 1.02, 0.8], ink: false });
  skull(head, 0, 0.02, 0.03, 1.14, bone, dark);
  for (const side of [-1, 1]) k.SPH(head, 0.034, eyeMat, [side * 0.055, 0.006, 0.186], { scale: [1.2, 0.85, 0.55], ink: false });

  // Massive arms: rag-wrapped shoulders, iron bracers, fists and the sledgehammer.
  for (const side of [-1, 1]) {
    const arm = k.pivot(body, side * 0.6, 0.8, 0.02);
    arm.rotation.x = -0.35;
    arm.rotation.z = side * 0.12;
    k.SPH(arm, 0.235, sack, [0, -0.03, 0], { ink: 1.045 });
    k.LATHE(arm, [[0.15, -0.4], [0.195, -0.33], [0.22, -0.18], [0.205, -0.04]], sack, [0, 0, 0], { scale: [1, 1, 0.96], segments: 18, ink: 1.045 });
    for (const [y, mat] of [[-0.16, rope], [-0.3, sackDark]]) k.TOR(arm, 0.215, 0.035, mat, [0, y, 0.01], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.98, 1], ink: 1.075, tubularSegments: 18 });
    k.SPH(arm, 0.18, sackLight, [0, -0.42, 0.025], { scale: [1, 0.96, 1.02], ink: 1.05 });
    k.RB(arm, 0.22, 0.2, 0.1, 0.04, iron, [0, -0.43, 0.17], { rot: [-0.15, 0, 0], ink: 1.05 });
    k.LATHE(arm, [[0.125, -0.77], [0.165, -0.69], [0.2, -0.52], [0.18, -0.4]], sackDark, [0, 0, 0.01], { scale: [1, 1, 0.96], segments: 18, ink: 1.045 });
    k.RING(arm, 0.175, 0.205, 0.33, iron, [0, -0.59, 0.01], { seg: 18, open: false, scale: [1, 1, 1.03], ink: 1.05 });
    for (const y of [-0.48, -0.7]) k.TOR(arm, 0.19, 0.03, rope, [0, y, 0.01], { rot: [Math.PI / 2, 0, 0], scale: [1.02, 0.98, 1], ink: 1.08, tubularSegments: 16 });
    k.RB(arm, 0.06, 0.27, 0.03, 0.012, apronS, [0, -0.59, 0.208], { ink: 1.08 });
    for (const x of [-0.09, 0.09]) for (const y of [-0.5, -0.68]) k.SPH(arm, 0.026, ironLight, [x, y, 0.195], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
    if (side > 0) {
      // Sledgehammer: wrapped haft, banded iron head, chipped faces and a red mark.
      const hammer = k.pivot(arm, 0.02, -0.86, 0.1);
      k.CAP(hammer, 0.042, 1.2, wood, [0, 0, 0.35], { rot: [Math.PI / 2, 0, 0], ink: 1.06 });
      for (const z of [-0.13, -0.07, -0.01, 0.05, 0.7, 0.77]) k.TOR(hammer, 0.055, 0.018, rope, [0, 0, z], { ink: 1.09, radialSegments: 7, tubularSegments: 14 });
      k.SPH(hammer, 0.062, ironLight, [0, 0, -0.3], { scale: [1, 1, 1.1], ink: 1.065 });
      k.RB(hammer, 0.64, 0.28, 0.3, 0.07, iron, [0, 0, 0.86], { ink: 1.04 });
      for (const x of [-0.32, 0.32]) k.RB(hammer, 0.09, 0.32, 0.34, 0.035, ironLight, [x, 0, 0.86], { ink: 1.055 });
      for (const x of [-0.14, 0.14]) k.RB(hammer, 0.13, 0.3, 0.325, 0.03, rust, [x, 0, 0.86], { ink: 1.06 });
      k.RB(hammer, 0.09, 0.295, 0.315, 0.02, apronS, [0, 0, 0.86], { ink: 1.07 });
      for (const x of [-0.2, 0.2]) for (const z of [0.72, 1.0]) k.SPH(hammer, 0.024, rust, [x * 0.5, 0.15, z], { ink: 1.12, widthSegments: 8, heightSegments: 6 });
      fist(arm, [0.02, -0.86, 0.08], 1.15, sackLight);
    } else {
      fist(arm, [0, -0.82, 0.06], 1.1, sackLight);
      chain(arm, [-0.2, -0.76, 0.12], [-0.08, -0.98, 0.16], 0.04, 6, iron, 0.036);
    }
    parts[side < 0 ? 'armL' : 'armR'] = arm;
    parts.armBase[side < 0 ? 'L' : 'R'] = -0.35;
    parts.armZ[side < 0 ? 'L' : 'R'] = side * 0.12;
  }
}
