// Fine detail laid over each gun: screws, seams, slats over the coloured plates, grip
// stippling, barrel clamps, a feed hose, stitched leather and a bone charm. Original art.
import * as THREE from 'three';

// Where things sit on each gun, in gun space (barrel down -Z).
// side: half width of the receiver. rx: its [front, back] and height. grip: centre and lean.
const LAYOUT = {
  pistol: { side: 0.047, rx: [-0.29, 0.01], y: 0.045, h: 0.07, grip: [-0.135, 0.03, -0.24, 0.042], clamps: [-0.36, -0.405], barrel: [0.054, 0.03], hose: [[0.058, -0.05, -0.1], [0.075, -0.06, -0.19], [0.05, 0.01, -0.3], [0.03, 0.05, -0.36]] },
  smg: { side: 0.055, rx: [-0.33, 0.07], y: 0, h: 0.12, grip: [-0.135, 0.03, -0.26, 0.04], clamps: [-0.525, -0.55], barrel: [0.022, 0.03], hose: [[-0.061, -0.075, -0.19], [-0.09, -0.08, -0.29], [-0.07, -0.02, -0.42], [-0.028, 0.02, -0.52]], stock: null },
  shotgun: { side: 0.07, rx: [-0.2, 0.09], y: -0.005, h: 0.1, grip: [-0.095, 0.075, -0.2, 0.038], clamps: [-0.57, -0.73], barrel: [0.05, 0.038, 0.037], hose: [[0.088, -0.07, 0.015], [0.105, -0.085, -0.07], [0.095, -0.02, -0.18], [0.07, 0.035, -0.24]], wrap: { y: -0.068, z: [0.33, 0.43], r: 0.085, lean: 0.12, sy: 1.15, sx: 0.72 } },
  rifle: { side: 0.05, rx: [-0.3, 0.11], y: 0, h: 0.12, grip: [-0.13, 0.06, -0.26, 0.039], clamps: [-0.66, -0.78], barrel: [0.03, 0.03], hose: [[-0.059, -0.075, -0.2], [-0.085, -0.075, -0.3], [-0.065, -0.01, -0.45], [-0.03, 0.02, -0.6]], wrap: { y: -0.035, z: [0.29, 0.36], r: 0.076, lean: 0, sy: 1, sx: 0.66 } },
  sniper: { side: 0.046, rx: [-0.26, 0.1], y: 0, h: 0.11, grip: [-0.125, 0.07, -0.25, 0.039], clamps: [-0.72, -0.88, -0.99], barrel: [0.03, 0.028], hose: [[0.054, -0.075, -0.14], [0.08, -0.085, -0.27], [0.062, -0.01, -0.45], [0.026, 0.02, -0.66]], wrap: { y: -0.038, z: [0.3, 0.4], r: 0.077, lean: 0, sy: 1, sx: 0.62 } },
};

export function addGunDetail(type, { part, rbox, cyl, torus, mats, body }) {
  const L = LAYOUT[type] || LAYOUT.pistol;
  const { dark, steel, brass, light, wrap, bone } = mats;
  const [front, back] = L.rx;
  const length = back - front;

  // Slats and end caps over every long coloured plate, so none reads as a plain block.
  const size = new THREE.Vector3();
  for (const plate of [...body.children]) {
    if (!plate.isMesh || !(plate.material === mats.accent || plate.material === mats.glow)) continue;
    plate.geometry.computeBoundingBox();
    plate.geometry.boundingBox.getSize(size);
    if (size.z < 0.09 || Math.abs(plate.rotation.x) > 0.3) continue;
    const { x, y, z } = plate.position;
    const count = Math.max(2, Math.round(size.z / 0.038));
    for (let i = 0; i <= count; i++) {
      const at = z - size.z / 2 + (i / count) * size.z;
      const end = i === 0 || i === count;
      rbox(size.x + 0.006, size.y + (end ? 0.012 : 0.004), end ? 0.014 : 0.008, end ? steel : dark, x, y, at, 0, 0, 0, 0.002, false);
    }
  }

  for (const s of [-1, 1]) {
    const x = s * (L.side + 0.004);
    // Screws with slots at the corners of the receiver.
    for (const [u, v] of [[0.06, 0.42], [0.06, -0.42], [0.94, 0.42], [0.94, -0.42], [0.5, -0.42]]) {
      const y = L.y + v * L.h, z = front + u * length;
      cyl(0.0095, 0.01, steel, x, y, z, 0, 8, false).rotation.z = Math.PI / 2;
      rbox(0.004, 0.0035, 0.015, dark, x + s * 0.006, y, z, u * 3 + v, 0, 0, 0.001, false);
    }
    // Panel seams and worn bright edges.
    for (const u of [0.28, 0.72]) rbox(0.003, L.h * 0.9, 0.004, dark, x, L.y, front + u * length, 0.25, 0, 0, 0.001, false);
    rbox(0.004, 0.004, length * 0.7, steel, s * (L.side - 0.006), L.y + L.h * 0.55, front + length * 0.45, 0, 0, 0, 0.001, false);
    // Stippled grip.
    const [gy, gz, lean, half] = L.grip;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        const dy = 0.028 - row * 0.022 - 0.01, dz = -0.022 + col * 0.022 + (row % 2) * 0.008;
        rbox(0.007, 0.009, 0.009, row % 2 ? dark : light, s * (half + 0.003), gy + dy * Math.cos(lean) - dz * Math.sin(lean), gz + dy * Math.sin(lean) + dz * Math.cos(lean), Math.PI / 4, 0, 0, 0.001, false);
      }
    }
  }

  // Selector lever and pin, on the side you see.
  const pin = [-(L.side + 0.01), L.y - L.h * 0.12, front + length * 0.82];
  cyl(0.017, 0.012, brass, ...pin, 0, 10, false).rotation.z = Math.PI / 2;
  rbox(0.008, 0.009, 0.042, dark, pin[0] - 0.006, pin[1] + 0.008, pin[2] - 0.016, 0.45, 0, 0, 0.002, false);

  // Barrel clamps with a bolt underneath.
  const [by, br, spread = 0] = L.barrel;
  for (const z of L.clamps) {
    for (const x of spread ? [-spread, spread] : [0]) torus(br + 0.006, 0.0075, steel, x, by, z, 0, 0, 0, false);
    rbox(0.018 + spread * 2, 0.014, 0.02, dark, 0, by - br - 0.01, z, 0, 0, 0, 0.003, false);
    cyl(0.006, 0.03 + spread * 2, brass, 0, by - br - 0.014, z, 0, 8, false).rotation.z = Math.PI / 2;
  }

  // A feed hose from the element cell, with a collar at each end.
  const points = L.hose.map((p) => new THREE.Vector3(...p));
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.0085, 8, false), dark, 0, 0, 0, 0, 0, 0, false);
  for (const p of [points[0], points[points.length - 1]]) part(new THREE.SphereGeometry(0.014, 10, 8), brass, p.x, p.y, p.z, 0, 0, 0, false);

  // Stitched leather round the stock.
  if (L.wrap) {
    const { y, z: [from, to], r, lean, sx, sy } = L.wrap;
    for (let z = from, i = 0; z <= to; z += 0.019, i++) {
      const dropped = y - (z - 0.27) * Math.tan(lean);
      const band = torus(r, 0.009, wrap, 0, dropped, z, lean, 0, 0, false);
      band.scale.set(sx, sy, 1);
      rbox(0.004, 0.018, 0.005, bone, -(r * sx + 0.008), dropped, z, i % 2 ? 0.7 : -0.7, 0, 0, 0.001, false);
    }
  }

  // A bone charm on a cord, hung from the back of the grip.
  const [gy, gz, , half] = L.grip;
  const hook = new THREE.Vector3(-(half + 0.006), gy - 0.06, gz + 0.035);
  torus(0.01, 0.003, brass, hook.x, hook.y, hook.z, 0, Math.PI / 2, 0, false);
  cyl(0.0022, 0.05, dark, hook.x, hook.y - 0.033, hook.z, 0, 6, false);
  cyl(0.0065, 0.035, bone, hook.x, hook.y - 0.074, hook.z, 0.2, 8, false);
  for (const dy of [-0.057, -0.092]) part(new THREE.SphereGeometry(0.0095, 8, 6), bone, hook.x, hook.y + dy, hook.z, 0, 0, 0, false);
}
