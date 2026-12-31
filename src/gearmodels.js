// The four pieces of gear as 3D models, facing +Z and about 0.9 units tall. The same model
// lies on the floor and is photographed for the loot cards. Original art.
import * as THREE from 'three';
import { toonMaterial, mesh, roundedBoxMesh, cylMesh, sphereMesh, torusMesh, latheMesh, tubeMesh, capsuleMesh, bladeMesh } from './render.js';
import { rarityOf } from './loot.js';

export function buildGearModel(gear) {
  const group = new THREE.Group();
  const paint = (color) => toonMaterial(color, { soot: false });
  const rarity = new THREE.Color(rarityOf(gear).color);
  const steel = paint(0x8d8791), iron = paint(0x4a4450), leather = paint(0x6e4430), hide = paint(0x3d2620), brass = paint(0xb48a4a);
  const cloth = paint(rarity.clone().multiplyScalar(0.55)); // dyed to the rarity
  const glow = new THREE.MeshBasicMaterial({ color: rarity, fog: false });
  const add = (...parts) => group.add(...parts);
  const rivet = (x, y, z, r = 0.022) => add(sphereMesh(r, brass, { pos: [x, y, z], ink: 1.3, widthSegments: 8, heightSegments: 6 }));
  const both = (fn) => { fn(-1); fn(1); };

  if (gear.slot === 'plating') {
    // A cuirass: waisted, deeper at the chest, with a ridge down the front.
    add(latheMesh([[0.2, -0.32], [0.23, -0.2], [0.29, 0.02], [0.34, 0.18], [0.3, 0.3], [0.17, 0.38], [0.1, 0.39]], steel, { segments: 22, scale: [1, 1, 0.64], ink: 1.045 }));
    add(tubeMesh([[0, -0.3, 0.145], [0, -0.06, 0.17], [0, 0.16, 0.225], [0, 0.33, 0.15]], 0.016, iron, { ink: 1.02 }));
    add(torusMesh(0.12, 0.035, iron, { pos: [0, 0.39, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.66, 1] }));
    for (let i = 0; i < 3; i++) { // overlapping lames over the belly
      add(torusMesh(0.215 + i * 0.022, 0.032, i % 2 ? steel : iron, { pos: [0, -0.34 - i * 0.06, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.66, 1], radialSegments: 8, tubularSegments: 24, ink: 1.03 }));
    }
    add(torusMesh(0.225, 0.028, leather, { pos: [0, -0.22, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.66, 1], tubularSegments: 24 }));
    add(roundedBoxMesh(0.11, 0.08, 0.035, 0.012, brass, { pos: [0, -0.22, 0.158] }));
    both((s) => {
      for (let i = 0; i < 3; i++) { // shoulder plates, each a little lower and wider
        add(sphereMesh(0.15 - i * 0.012, i ? iron : steel, { pos: [s * (0.34 + i * 0.035), 0.28 - i * 0.065, 0], rot: [0, 0, -s * 0.55], scale: [1, 0.62, 0.95], thetaLength: Math.PI * 0.55, widthSegments: 16, ink: 1.05 }));
      }
      add(tubeMesh([[s * 0.11, 0.37, 0.08], [s * 0.2, 0.22, 0.2], [s * 0.25, 0.03, 0.17]], 0.024, leather));
      rivet(s * 0.34, 0.32, 0.12);
      rivet(s * 0.21, 0.17, 0.2);
      rivet(s * 0.23, -0.08, 0.15);
    });
    add(cylMesh(0.065, 0.065, 0.03, brass, { pos: [0, 0.13, 0.22], rot: [Math.PI / 2, 0, 0] }));
    add(mesh(new THREE.OctahedronGeometry(0.048), glow, { pos: [0, 0.13, 0.245], ink: false }));
  } else if (gear.slot === 'boots') {
    both((s) => {
      const x = s * 0.21;
      const piece = (m) => add(m);
      piece(latheMesh([[0.1, -0.24], [0.105, -0.1], [0.135, 0.12], [0.15, 0.3], [0.13, 0.31]], leather, { pos: [x, 0, -0.06], segments: 18, ink: 1.05 }));
      piece(torusMesh(0.146, 0.035, hide, { pos: [x, 0.31, -0.06], rot: [Math.PI / 2, 0, 0], tubularSegments: 20 }));
      piece(capsuleMesh(0.11, 0.2, leather, { pos: [x, -0.28, 0.07], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.85], radialSegments: 14 }));
      piece(sphereMesh(0.118, steel, { pos: [x, -0.29, 0.19], scale: [1.02, 0.82, 1.05], widthSegments: 16 }));
      piece(roundedBoxMesh(0.25, 0.055, 0.46, 0.022, hide, { pos: [x, -0.385, 0.06] }));
      piece(roundedBoxMesh(0.2, 0.07, 0.13, 0.02, hide, { pos: [x, -0.44, -0.1] }));
      for (const [y, r] of [[0.14, 0.14], [-0.08, 0.11]]) {
        piece(torusMesh(r, 0.022, hide, { pos: [x, y, -0.06], rot: [Math.PI / 2, 0, 0], tubularSegments: 20 }));
        piece(roundedBoxMesh(0.07, 0.058, 0.025, 0.008, brass, { pos: [x, y, -0.06 + r + 0.012] }));
      }
      piece(roundedBoxMesh(0.12, 0.26, 0.04, 0.018, steel, { pos: [x, 0.02, 0.07], rot: [0.12, 0, 0] })); // shin plate
      piece(mesh(new THREE.OctahedronGeometry(0.035), glow, { pos: [x, 0.07, 0.1], ink: false }));
      piece(torusMesh(0.045, 0.012, brass, { pos: [x, -0.33, -0.21], rot: [0, Math.PI / 2, 0] })); // spur
      rivet(x - 0.065, -0.3, 0.22, 0.014);
      rivet(x + 0.065, -0.3, 0.22, 0.014);
    });
  } else if (gear.slot === 'mask') {
    add(sphereMesh(0.32, iron, { scale: [1, 1.2, 0.62], widthSegments: 24, heightSegments: 18, ink: 1.04 }));
    add(tubeMesh([[-0.29, 0.1, 0.06], [-0.15, 0.16, 0.2], [0, 0.13, 0.225], [0.15, 0.16, 0.2], [0.29, 0.1, 0.06]], 0.035, steel, { segments: 24, radialSegments: 8 }));
    add(tubeMesh([[0, 0.37, 0.07], [0, 0.26, 0.17], [0, 0.13, 0.23], [0, -0.02, 0.24]], 0.026, steel));
    both((s) => {
      add(torusMesh(0.082, 0.024, brass, { pos: [s * 0.13, 0.04, 0.2], rot: [-0.05, s * 0.36, 0] }));
      add(sphereMesh(0.07, glow, { pos: [s * 0.13, 0.04, 0.185], scale: [1, 1, 0.4], ink: false }));
      add(cylMesh(0.085, 0.095, 0.11, steel, { pos: [s * 0.2, -0.22, 0.19], rot: [Math.PI / 2, 0, s * 0.5] })); // filters
      add(torusMesh(0.052, 0.012, hide, { pos: [s * 0.215, -0.22, 0.252], rot: [0, s * 0.12, 0] }));
      add(tubeMesh([[s * 0.2, -0.22, 0.14], [s * 0.31, -0.3, 0.02], [s * 0.2, -0.45, -0.08]], 0.032, hide, { segments: 16, radialSegments: 8 }));
      add(tubeMesh([[s * 0.29, 0.12, 0.05], [s * 0.34, 0.1, -0.12], [s * 0.2, 0.08, -0.22]], 0.035, leather));
      rivet(s * 0.24, 0.2, 0.12);
      rivet(s * 0.09, 0.3, 0.155);
      rivet(s * 0.27, -0.07, 0.11);
    });
    add(roundedBoxMesh(0.2, 0.15, 0.12, 0.045, steel, { pos: [0, -0.17, 0.2] }));
    for (let i = -1; i <= 1; i++) add(roundedBoxMesh(0.022, 0.095, 0.02, 0.006, hide, { pos: [i * 0.048, -0.17, 0.265], ink: false }));
  } else {
    // A sigil: a heavy medal on a chain, its stone held by four claws.
    add(cylMesh(0.27, 0.27, 0.07, iron, { pos: [0, -0.1, 0], rot: [Math.PI / 2, 0, 0], segments: 32 }));
    add(torusMesh(0.27, 0.035, brass, { pos: [0, -0.1, 0], radialSegments: 10, tubularSegments: 40 }));
    add(torusMesh(0.17, 0.018, steel, { pos: [0, -0.1, 0.045], tubularSegments: 32 }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spike = bladeMesh(i % 2 ? 0.08 : 0.15, 0.085, 0.04, 0.05, steel);
      spike.position.set(Math.cos(a) * 0.28, -0.1 + Math.sin(a) * 0.28, 0);
      spike.lookAt(Math.cos(a), -0.1 + Math.sin(a), 0);
      add(spike);
      rivet(Math.cos(a + 0.39) * 0.22, -0.1 + Math.sin(a + 0.39) * 0.22, 0.045, 0.018);
    }
    add(mesh(new THREE.OctahedronGeometry(0.11), glow, { pos: [0, -0.1, 0.07], scale: [0.85, 1.15, 0.6], ink: false }));
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
      add(tubeMesh([[Math.cos(a) * 0.16, -0.1 + Math.sin(a) * 0.16, 0.04], [Math.cos(a) * 0.12, -0.1 + Math.sin(a) * 0.12, 0.12], [Math.cos(a) * 0.055, -0.1 + Math.sin(a) * 0.055, 0.13]], 0.02, brass, { ink: 1.02 }));
    }
    add(torusMesh(0.055, 0.02, brass, { pos: [0, 0.21, 0] }));
    both((s) => {
      for (let i = 1; i <= 4; i++) add(torusMesh(0.045, 0.014, steel, { pos: [s * i * 0.055, 0.21 + i * 0.055, -0.01 * i], rot: [0, i % 2 ? 1.1 : 0, -s * 0.78], scale: [0.75, 1.15, 1] }));
    });
  }
  return group;
}
