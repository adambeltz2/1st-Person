// Dressing for the war camp: tents, Marshal Vey's banners and a campfire on the salt flats,
// so it looks nothing like the Pit's safe room. Nothing here blocks the way or a shot.
import * as THREE from 'three';
import { toonMaterial, boxMesh, cylMesh } from './render.js';

export function buildCamp(room) {
  const camp = new THREE.Group();
  const canvas = toonMaterial(0x55607a), dark = toonMaterial(0x1c1a26), wood = toonMaterial(0x4a3326);
  const cloth = toonMaterial(0x2f5fb0), gold = toonMaterial(0xd9a43c), stone = toonMaterial(0x6d6a78);
  const flame = new THREE.MeshBasicMaterial({ color: 0xffa53a, fog: false });

  const tent = (x, z, turn) => {
    const g = new THREE.Group();
    const roof = cylMesh(0.05, 1.9, 2.1, canvas, { pos: [0, 1.05, 0], segments: 4, ink: 1.04 });
    roof.rotation.y = Math.PI / 4;
    g.add(roof);
    g.add(boxMesh(0.7, 1.05, 0.12, dark, { pos: [0, 0.52, 1.05], ink: 1.06 }));
    g.add(boxMesh(0.08, 0.5, 0.08, wood, { pos: [0, 2.3, 0], ink: 1.2 }));
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    camp.add(g);
  };
  const banner = (x, z) => {
    const g = new THREE.Group();
    g.add(cylMesh(0.07, 0.09, 4.2, wood, { pos: [0, 2.1, 0], segments: 8, ink: 1.1 }));
    g.add(boxMesh(1.15, 1.6, 0.06, cloth, { pos: [0.64, 3.2, 0], ink: 1.04 }));
    g.add(boxMesh(0.5, 0.5, 0.08, gold, { pos: [0.64, 3.3, 0], ink: 1.08 }));
    g.position.set(x, 0, z);
    camp.add(g);
  };

  // Tents behind where you arrive and one near the gate; banners on the road to it. The
  // rock ridges reach about three metres in, so everything stands well inside them.
  for (const dx of [-3.9, 3.9]) tent(room.cx + dx, room.maxZ - 4.4, Math.PI);
  tent(room.cx - 4.4, room.cz - 7.6, Math.PI / 2);
  for (const dx of [-3.2, 2.2]) banner(room.cx + dx, room.cz - 6.4);

  // A ring of stones with a fire in it.
  const fx = room.cx + 2.4, fz = room.cz + 3.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    camp.add(boxMesh(0.24, 0.16, 0.24, stone, { pos: [fx + Math.cos(a) * 0.55, 0.08, fz + Math.sin(a) * 0.55], ink: 1.1 }));
  }
  for (const turn of [0.5, 2.1]) {
    const log = boxMesh(0.9, 0.14, 0.14, wood, { pos: [fx, 0.14, fz], ink: 1.1 });
    log.rotation.y = turn;
    camp.add(log);
  }
  camp.add(cylMesh(0.02, 0.24, 0.62, flame, { pos: [fx, 0.5, fz], segments: 7, ink: 1.06 }));
  const light = new THREE.PointLight(0xff9a3a, 14, 11, 1.8);
  light.position.set(fx, 1.1, fz);
  camp.add(light);
  return camp;
}
