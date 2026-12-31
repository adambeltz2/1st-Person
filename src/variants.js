// So a pack is not the same figure copied: each ordinary enemy gets its own dye and a few
// trophies. Looks only: hit boxes, health and speed are exactly the same. Original art.
import * as THREE from 'three';
import { toonMaterial, mesh, outlineMaterial } from './render.js';
import { mergeStatic } from './merge.js';

const DRESSED = new Set(['stalker', 'choirman', 'husk', 'bomber', 'cantor']); // never bosses or your echo

// Each dye multiplies the figure's own colours, so its shape still reads as its kind.
export const DYES = {
  ash: [1, 1, 1],
  rust: [1.55, 0.78, 0.55],
  bile: [0.8, 1.3, 0.62],
  bruise: [1.05, 0.72, 1.55],
  bone: [1.6, 1.5, 1.2],
  char: [0.55, 0.55, 0.62],
  tide: [0.62, 1.05, 1.5],
  blood: [1.6, 0.55, 0.55],
};
export const HATS = ['none', 'horns', 'crest', 'hood', 'halo', 'mask'];
export const KITS = ['none', 'spikes', 'banner', 'skulls', 'sash'];

const share = (g) => { g.userData.shared = true; return g; };
const GEO = {
  cone: share(new THREE.ConeGeometry(1, 1, 7)),
  ball: share(new THREE.SphereGeometry(1, 10, 8)),
  dome: share(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
  ring: share(new THREE.TorusGeometry(1, 0.11, 6, 20)),
  box: share(new THREE.BoxGeometry(1, 1, 1)),
};

// The space a joint's own meshes fill, in the joint's coordinates.
function reach(joint) {
  const box = new THREE.Box3();
  const one = new THREE.Box3();
  joint.updateWorldMatrix(true, true);
  const back = joint.matrixWorld.clone().invert();
  for (const child of joint.children) {
    if (!child.isMesh || child.material === outlineMaterial) continue;
    child.geometry.computeBoundingBox();
    box.union(one.copy(child.geometry.boundingBox).applyMatrix4(child.matrixWorld).applyMatrix4(back));
  }
  return box.isEmpty() ? null : box;
}

const pick = (list, roll) => list[Math.floor(roll * list.length) % list.length];

export function dressEnemy(model, random = Math.random) {
  if (!DRESSED.has(model.kind)) return null;
  const look = { dye: pick(Object.keys(DYES), random()), hat: pick(HATS, random()), kit: pick(KITS, random()) };
  const [r, g, b] = DYES[look.dye];
  for (const mat of model.flashMats) mat.color.setRGB(mat.color.r * r, mat.color.g * g, mat.color.b * b);

  const paint = (color) => {
    const m = toonMaterial(color, { soot: false });
    model.flashMats.push(m); // flashes and is thrown away with the rest of the figure
    return m;
  };
  const horn = paint(0xd8c8a4), iron = paint(0x55505c);
  const trim = paint(new THREE.Color(0x8a5a40).multiply(new THREE.Color(r, g, b)));
  const add = (parent, geo, mat, [x, y, z], [sx, sy, sz], [rx, ry, rz] = [0, 0, 0]) => {
    const m = mesh(geo, mat, { pos: [x, y, z], rot: [rx, ry, rz], scale: [sx, sy, sz], ink: 1.14 });
    parent.add(m);
    return m;
  };

  const added = [];
  // Each joint's extras go in one group, so they merge into a mesh or two that moves with it.
  const holder = (joint) => { const group = new THREE.Group(); joint.add(group); added.push(group); return group; };

  let head = model.parts.head;
  const h = head && reach(head);
  if (head) head = holder(head);
  if (h) {
    const size = h.getSize(new THREE.Vector3()), mid = h.getCenter(new THREE.Vector3());
    const w = size.x / 2, top = h.max.y, face = h.max.z;
    if (look.hat === 'horns') {
      for (const s of [-1, 1]) add(head, GEO.cone, horn, [mid.x + s * w * 0.85, top + w * 0.25, mid.z], [w * 0.28, w * 1.5, w * 0.28], [0, 0, -s * 0.7]);
    } else if (look.hat === 'crest') {
      for (let i = 0; i < 5; i++) add(head, GEO.cone, trim, [mid.x, top + w * 0.2 - Math.abs(i - 2) * w * 0.12, mid.z + (i - 2) * w * 0.4], [w * 0.16, w * (1.1 - Math.abs(i - 2) * 0.2), w * 0.3], [(i - 2) * 0.25, 0, 0]);
    } else if (look.hat === 'hood') {
      add(head, GEO.dome, trim, [mid.x, mid.y + size.y * 0.08, mid.z - w * 0.12], [w * 1.28, size.y * 0.66, Math.max(w, size.z / 2) * 1.22], [-0.3, 0, 0]);
    } else if (look.hat === 'halo') {
      add(head, GEO.ring, iron, [mid.x, mid.y + size.y * 0.15, h.min.z - w * 0.2], [w * 1.7, w * 1.7, w * 0.9]);
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * Math.PI;
        add(head, GEO.cone, iron, [mid.x + Math.cos(a) * w * 1.95, mid.y + size.y * 0.15 + Math.sin(a) * w * 1.95, h.min.z - w * 0.2], [w * 0.12, w * 0.7, w * 0.12], [0, 0, a - Math.PI / 2]);
      }
    } else if (look.hat === 'mask') {
      add(head, GEO.ball, horn, [mid.x, mid.y - size.y * 0.1, face - w * 0.06], [w * 0.8, size.y * 0.3, w * 0.22]);
      for (const s of [-1, 0, 1]) add(head, GEO.box, iron, [mid.x + s * w * 0.3, mid.y - size.y * 0.2, face + w * 0.14], [w * 0.09, size.y * 0.18, w * 0.06]);
    }
  }

  let body = model.parts.body;
  const t = body && reach(body);
  if (body) body = holder(body);
  if (t) {
    const size = t.getSize(new THREE.Vector3()), mid = t.getCenter(new THREE.Vector3());
    const w = size.x / 2;
    if (look.kit === 'spikes') {
      const side = random() < 0.5 ? -1 : 1; // one armoured shoulder
      const x = mid.x + side * w * 0.8, y = t.max.y - size.y * 0.1;
      add(body, GEO.dome, iron, [x, y, mid.z], [w * 0.42, w * 0.34, w * 0.42], [0, 0, -side * 0.45]);
      for (let i = -1; i <= 1; i++) add(body, GEO.cone, horn, [x + side * w * 0.2, y + w * 0.38, mid.z + i * w * 0.22], [w * 0.07, w * 0.42, w * 0.07], [i * 0.3, 0, -side * 0.55]);
    } else if (look.kit === 'banner') {
      const z = t.min.z - 0.04;
      add(body, GEO.box, iron, [mid.x, t.max.y + size.y * 0.2, z], [0.045, size.y * 0.9, 0.045]);
      add(body, GEO.box, trim, [mid.x + w * 0.36, t.max.y + size.y * 0.42, z], [w * 0.7, size.y * 0.34, 0.025], [0, 0, -0.06]);
      add(body, GEO.ball, horn, [mid.x, t.max.y + size.y * 0.68, z], [0.075, 0.085, 0.075]);
    } else if (look.kit === 'skulls') {
      for (let i = -1; i <= 1; i++) {
        const x = mid.x + i * w * 0.46, y = t.min.y + size.y * 0.16 - (i ? 0 : 0.05);
        add(body, GEO.ball, horn, [x, y, t.max.z * 0.86], [w * 0.15, w * 0.17, w * 0.13]);
        for (const s of [-1, 1]) add(body, GEO.ball, iron, [x + s * w * 0.055, y + w * 0.02, t.max.z * 0.86 + w * 0.12], [w * 0.035, w * 0.04, w * 0.025]);
      }
    } else if (look.kit === 'sash') {
      add(body, GEO.box, trim, [mid.x, mid.y + size.y * 0.06, t.max.z * 0.92], [Math.min(w * 0.14, 0.08), size.y * 0.55, 0.03], [0, 0, 0.62]);
      add(body, GEO.ball, iron, [mid.x + w * 0.22, mid.y + size.y * 0.14, t.max.z * 0.92 + 0.04], [w * 0.11, w * 0.11, w * 0.06]);
    }
  }
  for (const group of added) mergeStatic(group, new Set([group]), { tint: true, flash: model.flashMats });
  return look;
}
