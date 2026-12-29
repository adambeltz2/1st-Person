// The Crusher: the Iron Mother's war engine. A spiked roller out front, a cab with
// red eyes, burning stacks, and the Mother herself standing on top. Built with the
// kit enemies.js passes in as `k`; faces +Z.
// Shots hit three kinds of part: `weak` (the Mother), `preacher` (the wheels, which
// have their own health) and everything else, which is armour.
import * as THREE from 'three';

export function buildWarRig(k, group, parts) {
  const rust = k.toon(0xb25b34), rust2 = k.toon(0xd07a40), iron = k.toon(0x8b8494), dark = k.toon(0x4a3c42);
  const steel = k.toon(0xcbc6d0), bone = k.toon(0xf0e0b8), red = k.toon(0xc0302a), hide = k.toon(0x8a5a40);
  const skin = k.toon(0xc88a66), tyre = k.toon(0x34282c);
  const eye = k.ember(0xff3b20), fire = k.ember(0xff8a20), hot = k.ember(0xffd060);

  const box = (p, w, h, d, mat, pos, opts = {}) => k.RB(p, w, h, d, 0.04, mat, pos, { ink: 1.025, ...opts });
  // A cylinder (or cone, when `top` is tiny) along +Y unless rotated.
  const tube = (p, top, bottom, h, mat, pos, opts = {}) => k.RING(p, top, bottom, h, mat, pos, { open: false, ink: 1.05, ...opts });
  const skull = (p, pos, s) => {
    k.SPH(p, 0.18 * s, bone, pos, { ink: 1.08 });
    box(p, 0.2 * s, 0.12 * s, 0.14 * s, bone, [pos[0], pos[1] - 0.14 * s, pos[2] + 0.05 * s]);
    for (const x of [-0.07, 0.07]) k.SPH(p, 0.045 * s, dark, [pos[0] + x * s, pos[1] - 0.01 * s, pos[2] + 0.155 * s], { ink: false });
  };

  // --- Wheels ------------------------------------------------------------------
  let n = 0;
  for (const side of [-1, 1]) {
    for (const z of [-1.55, 0.15]) {
      const wheel = k.pivot(group, side * 1.55, 1.0, z);
      tube(wheel, 1.0, 1.0, 0.65, tyre, [0, 0, 0], { rot: [0, 0, Math.PI / 2], seg: 20, ink: 1.03 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        box(wheel, 0.68, 0.14, 0.14, tyre, [0, Math.cos(a), Math.sin(a)], { rot: [a, 0, 0] });
      }
      tube(wheel, 0.55, 0.55, 0.72, rust, [0, 0, 0], { rot: [0, 0, Math.PI / 2] });
      tube(wheel, 0.01, 0.13, 0.5, steel, [side * 0.6, 0, 0], { rot: [0, 0, -side * Math.PI / 2], ink: 1.1 });
      // A glowing hub marks the weak spot on each wheel.
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        k.SPH(wheel, 0.07, hot, [side * 0.38, Math.cos(a) * 0.34, Math.sin(a) * 0.34], { ink: false });
      }
      wheel.traverse((o) => { if (o.isMesh) o.userData.preacher = true; });
      parts[`wheel${n++}`] = wheel;
    }
  }

  // --- Chassis, armour and cab -------------------------------------------------
  box(group, 2.3, 0.65, 3.6, dark, [0, 1.6, -0.6]);
  for (const side of [-1, 1]) {
    [[-2.05, rust], [-1.2, iron], [-0.4, rust2], [0.45, rust]].forEach(([z, mat], i) => {
      box(group, 0.12, 0.95 - (i % 2) * 0.14, 0.78, mat, [side * 1.2, 2.3 - (i % 2) * 0.06, z], { rot: [(i % 2 ? 1 : -1) * 0.04, 0, 0] });
      for (const y of [1.98, 2.6]) k.SPH(group, 0.05, steel, [side * 1.28, y - (i % 2) * 0.1, z], { ink: false });
    });
  }
  box(group, 2.1, 1.0, 1.4, rust2, [0, 2.9, 0.45]);
  box(group, 1.55, 0.34, 0.08, dark, [0, 3.05, 1.18]);
  for (const x of [-0.42, 0.42]) k.SPH(group, 0.13, eye, [x, 3.05, 1.2], { ink: false });
  for (let x = -0.8; x <= 0.8; x += 0.4) skull(group, [x, 2.3, 1.28], 1.05);

  // Burning stacks behind the Mother.
  for (const x of [-0.95, 0.95]) {
    for (const z of [-2.2, -1.6]) {
      tube(group, 0.14, 0.17, 1.9, dark, [x, 2.8, z]);
      tube(group, 0.2, 0.2, 0.12, iron, [x, 3.75, z]);
      k.CONE(group, 0.17, 0.75, fire, [x, 4.15, z], { seg: 7, ink: false });
      k.CONE(group, 0.09, 0.5, hot, [x, 4.1, z + 0.08], { seg: 7, ink: false });
    }
  }

  // --- The roller --------------------------------------------------------------
  for (const x of [-1.75, 1.75]) box(group, 0.18, 0.22, 2.3, dark, [x, 1.4, 1.6], { rot: [0.28, 0, 0] });
  const drum = k.pivot(group, 0, 0.95, 2.55);
  tube(drum, 0.85, 0.85, 3.4, iron, [0, 0, 0], { rot: [0, 0, Math.PI / 2], seg: 20, ink: 1.03 });
  const spike = new THREE.Vector3(0, 1, 0);
  for (let x = -1.5; x <= 1.5; x += 0.5) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + x;
      const out = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
      const s = k.CONE(drum, 0.11, 0.4, steel, [x, out.y * 0.98, out.z * 0.98], { seg: 6, ink: 1.1 });
      s.quaternion.setFromUnitVectors(spike, out);
    }
  }
  parts.drum = drum;

  // --- The Mother --------------------------------------------------------------
  box(group, 1.6, 0.22, 1.5, iron, [0, 3.5, -0.75]);
  const body = k.pivot(group, 0, 3.62, -0.75);
  parts.body = body;
  parts.bodyBaseY = 3.62;
  for (const x of [-0.24, 0.24]) {
    tube(body, 0.18, 0.16, 0.8, hide, [x, 0.45, 0]);
    box(body, 0.32, 0.2, 0.48, dark, [x, 0.1, 0.06]);
  }
  tube(body, 0.5, 0.34, 0.9, rust, [0, 1.35, 0]);
  tube(body, 0.42, 0.6, 0.65, red, [0, 0.78, -0.04]);
  for (let i = 0; i < 3; i++) box(body, 0.8 - i * 0.1, 0.12, 0.18, iron, [0, 1.62 - i * 0.24, 0.36]);
  for (const side of [-1, 1]) {
    tube(body, 0.29, 0.29, 0.36, tyre, [side * 0.66, 1.75, 0], { rot: [0, 0, Math.PI / 2] });
    k.CONE(body, 0.1, 0.42, steel, [side * 0.72, 2.07, 0], { rot: [0, 0, -side * 0.4] });
    tube(body, 0.14, 0.12, 0.72, skin, [side * 0.72, 1.32, 0.14], { rot: [-0.5, 0, side * 0.25] });
    box(body, 0.26, 0.4, 0.26, iron, [side * 0.82, 0.98, 0.42]);
  }
  // Her spear, with a skull on it.
  tube(body, 0.035, 0.035, 3.1, hide, [0.88, 1.45, 0.5], { rot: [0.15, 0, -0.1] });
  k.CONE(body, 0.13, 0.6, steel, [1.04, 3.14, 0.73], { rot: [0.15, 0, -0.1] });
  skull(body, [1.0, 2.72, 0.69], 0.95);
  const head = k.pivot(body, 0, 2.08, 0);
  parts.head = head;
  tube(head, 0.24, 0.3, 0.5, iron, [0, 0, 0]);
  box(head, 0.36, 0.08, 0.1, dark, [0, 0.05, 0.25]);
  for (const x of [-0.09, 0.09]) k.SPH(head, 0.035, eye, [x, 0.05, 0.31], { ink: false });
  for (const side of [-1, 1]) k.TUBE(head, [[side * 0.2, 0.2, 0], [side * 0.55, 0.3, 0], [side * 0.68, 0.66, 0.1]], 0.065, bone, [0, 0, 0], { ink: false });
  body.traverse((o) => { if (o.isMesh) o.userData.weak = true; });
}
