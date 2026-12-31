// The three wall styles, one per depth theme (see src/themes.js): a scrap fort, gothic
// arches and broken ruins. Looks only: every wall stands on the same footprint as before.
import * as THREE from 'three';
import { toonMaterial, mesh, roundedBoxMesh } from './render.js';

export const RUIN_MIN_HEIGHT = 2.6; // above eye height, so a low stretch still hides what is behind it

// `solid` adds a box that shots and sight stop on; it is never drawn.
export function buildWalls({ style, layout, rnd, group, hits, mats }) {
  const { stone, stoneTop, dark, trim, iron } = mats;
  const rust = style === 'scrap' ? [0x6e3b26, 0x4a4248, 0x7a5430, 0x3f4a46].map((c) => toonMaterial(c)) : null;
  const wood = style === 'scrap' ? toonMaterial(0x4a2f22) : null;

  for (const w of layout.walls) {
    const alongX = w.w >= w.d, span = alongX ? w.w : w.d, thick = alongX ? w.d : w.w;
    const place = (o, across) => [w.x + (alongX ? o : across), w.z + (alongX ? across : o)];
    // Which sides of this wall anyone can stand on: detail goes only there.
    const faces = [-1, 1].filter((side) => [-0.35, 0, 0.35].some((f) => layout.floorAt(...layout.cellOf(...place(span * f, side * (thick / 2 + 0.8))))));

    // A block `len` long at `o` along the wall.
    const block = (o, y, len, h, deep, mat, { across = 0, tilt = 0, ink = 1.02, radius = 0.06 } = {}) => {
      const [x, z] = place(o, across);
      const size = [alongX ? len : deep, h, alongX ? deep : len];
      const b = ink ? roundedBoxMesh(...size, radius, mat, { pos: [x, y, z], receiveShadow: true, ink, segments: 1 })
        : mesh(new THREE.BoxGeometry(...size), mat, { pos: [x, y, z], ink: false });
      if (alongX) b.rotation.z = tilt; else b.rotation.x = tilt;
      group.add(b);
    };
    const solid = (o, len, h, deep = thick) => {
      const [x, z] = place(o, 0);
      const box = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : deep, h, alongX ? deep : len), stone);
      box.position.set(x, h / 2, z);
      box.updateMatrixWorld(true);
      hits.push(box);
    };
    const spike = (o, y, radius, h, sides, mat) => {
      const [x, z] = place(o, 0);
      group.add(mesh(new THREE.ConeGeometry(radius, h, sides), mat, { pos: [x, y + h / 2, z] }));
    };
    const inside = (o, half) => Math.max(-span / 2 + half, Math.min(span / 2 - half, o));

    if (style === 'scrap') {
      // Sheets of rusted metal between timber posts, held by two beams.
      for (let at = -span / 2; at < span / 2 - 0.01;) {
        let len = Math.min(1.1 + rnd() * 1.2, span / 2 - at);
        if (span / 2 - at - len < 0.6) len = span / 2 - at; // no slivers at the end
        const o = at + len / 2, h = 3.3 + rnd() * 1.6, mat = rust[Math.floor(rnd() * rust.length)], tilt = (rnd() - 0.5) * 0.05;
        block(o, h / 2, len, h, thick * 0.8, mat, { tilt });
        for (let r = -len / 2 + 0.22; r < len / 2 - 0.14; r += 0.34) {
          for (const side of faces) block(o + r, h / 2, 0.09, h * 0.94, 0.08, mat, { across: side * (thick * 0.4 + 0.03), tilt, ink: 0 });
        }
        const post = h + 0.35 + rnd() * 0.5, postAt = inside(at, 0.15);
        block(postAt, post / 2, 0.28, post, thick + 0.1, wood);
        spike(postAt, post, 0.17, 0.6, 6, iron);
        solid(o, len, h);
        at += len;
      }
      for (const y of [1.3, 3.0]) block(0, y, span, 0.22, thick + 0.16, wood);
    } else if (style === 'arches') {
      // Pointed arches between buttresses, with spires against the sky.
      block(0, 3.2, span, 6.4, thick, dark, { ink: 1.012 });
      solid(0, span, 6.4);
      const bays = Math.max(1, Math.round(span / 3.6)), bay = span / bays;
      for (let i = 0; i <= bays; i++) {
        const o = inside(-span / 2 + i * bay, 0.34);
        block(o, 2.3, 0.62, 4.6, thick + 0.45, stoneTop);
        block(o, 0.35, 0.68, 0.7, thick + 0.65, stone);
        block(o, 6.1, 0.4, 3.2, thick + 0.16, stone);
        spike(o, 7.7, 0.32, 1.3, 4, stoneTop);
        solid(o, 0.62, 4.6, thick + 0.45);
      }
      const half = (bay - 0.62) / 2;
      for (let i = 0; i < bays && half > 0.3; i++) {
        const centre = -span / 2 + (i + 0.5) * bay;
        for (const side of [-1, 1]) block(centre + side * half * 0.5, 4.55 + half * 0.42, half * 1.36, 0.34, thick + 0.24, stoneTop, { tilt: -side * (alongX ? 1 : -1) * 0.7 });
        block(centre, 1.5, half * 2, 0.16, thick + 0.1, trim);
      }
    } else {
      // Ruins: stacked blocks broken off at different heights, rubble at the foot.
      for (let at = -span / 2; at < span / 2 - 0.01;) {
        let len = Math.min(1.5 + rnd() * 2.4, span / 2 - at);
        if (span / 2 - at - len < 0.9) len = span / 2 - at;
        const o = at + len / 2;
        const h = rnd() < 0.22 ? RUIN_MIN_HEIGHT + rnd() * 0.4 : 3.5 + rnd() * 2.5;
        const courses = Math.round(h / 0.8), course = h / courses;
        for (let c = 0; c < courses; c++) {
          const top = c === courses - 1;
          const cut = top && h > 3.4 ? 0.4 + rnd() * 0.55 : 0.98;
          block(o + (top ? (rnd() - 0.5) * len * (1 - cut) : 0), (c + 0.5) * course, len * cut, course - 0.035, thick + rnd() * 0.14, c % 3 ? stone : stoneTop, { radius: 0.1 });
        }
        for (const side of faces) {
          const r = 0.16 + rnd() * 0.26, [x, z] = place(at + rnd() * len, side * (thick / 2 + 0.12 + rnd() * 0.25));
          group.add(roundedBoxMesh(r * 1.6, r, r * 1.2, 0.06, dark, { pos: [x, r / 2, z], rot: [0, rnd() * 3, (rnd() - 0.5) * 0.3], ink: 1.04, segments: 1 }));
        }
        solid(o, len, h - (h > 3.4 ? course : 0), thick + 0.1);
        at += len;
      }
    }
  }
}
