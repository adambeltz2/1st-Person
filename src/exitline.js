// Exit line: when a floor is clear, a gold line on the ground leads from the
// player to the gate. Walking on the line moves you faster.
import * as THREE from 'three';

export const EXIT_LINE_SPEED = 1.35;     // speed multiplier while on the line
export const EXIT_LINE_REACH = 1.25;     // how close to the line counts, in metres
export const EXIT_LINE_WIDTH = 0.62;     // band width, in metres
const TILE = 1.6;                        // metres of line per chevron tile
const NAV = 0.7;                         // navigation node spacing, in metres
const PROP_PAD = 0.35;                   // gap kept from props along the line
const SAMPLE = 0.4;                      // step used to test a straight run of floor

// True when the straight segment stays clear of props.
function clearProps(layout, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SAMPLE));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = ax + dx * t, z = az + dz * t;
    for (const o of layout.obstacles) {
      if (Math.hypot(x - o.x, z - o.z) < o.r + PROP_PAD) return false;
    }
  }
  return true;
}

// True when the straight segment stays on floor and clear of props.
function clearLine(layout, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SAMPLE));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = ax + dx * t, z = az + dz * t;
    if (!layout.floorAt(...layout.cellOf(x, z))) return false;
  }
  return clearProps(layout, ax, az, bx, bz);
}

// Join as many waypoints as a straight clear run allows.
function straighten(layout, points) {
  const out = [];
  for (const p of points) {
    if (!out.length || Math.hypot(p.x - out[out.length - 1].x, p.z - out[out.length - 1].z) > 0.05) out.push(p);
  }
  if (out.length < 2) return out;
  const path = [out[0]];
  let i = 0;
  while (i < out.length - 1) {
    let j = out.length - 1;
    while (j > i + 1 && !clearLine(layout, out[i].x, out[i].z, out[j].x, out[j].z)) j--;
    path.push(out[j]);
    i = j;
  }
  return path;
}

// Route on a fine grid over the floor, around props. Returns [] if no way through.
function navPath(layout, fromX, fromZ, toX, toZ) {
  const N = Math.round(layout.span / NAV);
  const size = N * N;
  const walk = new Uint8Array(size);
  const at = (i) => layout.origin + (i + 0.5) * NAV;
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x = at(ix), z = at(iz);
      if (!layout.floorAt(...layout.cellOf(x, z))) continue;
      if (layout.obstacles.every((o) => Math.hypot(x - o.x, z - o.z) >= o.r + PROP_PAD)) walk[iz * N + ix] = 1;
    }
  }
  // Nearest walkable node the line can reach straight from this point.
  const nearest = (x, z) => {
    const ci = Math.floor((x - layout.origin) / NAV), cz = Math.floor((z - layout.origin) / NAV);
    let best = null, bestD = Infinity;
    for (let r = 0; r <= 12 && !best; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const ix = ci + dx, iz = cz + dz;
          if (ix < 0 || iz < 0 || ix >= N || iz >= N || !walk[iz * N + ix]) continue;
          const wx = at(ix), wz = at(iz);
          const d = Math.hypot(wx - x, wz - z);
          if (d >= bestD || !clearLine(layout, x, z, wx, wz)) continue;
          bestD = d;
          best = iz * N + ix;
        }
      }
    }
    return best;
  };
  const startKey = nearest(fromX, fromZ), endKey = nearest(toX, toZ);
  if (startKey == null || endKey == null) return [];

  // Breadth-first from the gate node back to the player node.
  const prev = new Int32Array(size).fill(-1);
  const queue = new Int32Array(size);
  let head = 0, tail = 0;
  prev[endKey] = endKey;
  queue[tail++] = endKey;
  while (head < tail) {
    const cur = queue[head++];
    if (cur === startKey) break;
    const cx = cur % N, cz = (cur / N) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
      const k = nz * N + nx;
      if (!walk[k] || prev[k] >= 0) continue;
      prev[k] = cur;
      queue[tail++] = k;
    }
  }
  if (prev[startKey] < 0) return [];
  const points = [{ x: fromX, z: fromZ }];
  for (let cur = startKey; ; cur = prev[cur]) {
    points.push({ x: at(cur % N), z: at((cur / N) | 0) });
    if (cur === endKey) break;
  }
  points.push({ x: toX, z: toZ });
  return straighten(layout, points);
}

// Floor-cell route with no prop check. Used only if no prop-clear route exists.
function cellPath(layout, fromX, fromZ, toX, toZ) {
  const { grid, origin, cell } = layout;
  const idx = (x, z) => z * grid + x;
  const [tx, tz] = layout.cellOf(toX, toZ);
  const [sx, sz] = layout.cellOf(fromX, fromZ);
  if (!layout.floorAt(tx, tz) || !layout.floorAt(sx, sz)) return [];
  const prev = new Int32Array(grid * grid).fill(-1);
  const queue = new Int32Array(grid * grid);
  let head = 0, tail = 0;
  const startKey = idx(sx, sz), endKey = idx(tx, tz);
  prev[endKey] = endKey;
  queue[tail++] = endKey;
  while (head < tail) {
    const cur = queue[head++];
    if (cur === startKey) break;
    const cx = cur % grid, cz = (cur / grid) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, nz = cz + dz;
      if (!layout.floorAt(nx, nz)) continue;
      const k = idx(nx, nz);
      if (prev[k] >= 0) continue;
      prev[k] = cur;
      queue[tail++] = k;
    }
  }
  if (prev[startKey] < 0) return [];
  const points = [{ x: fromX, z: fromZ }];
  for (let cur = startKey; ; cur = prev[cur]) {
    const cx = cur % grid, cz = (cur / grid) | 0;
    if (cur !== startKey) points.push({ x: origin + (cx + 0.5) * cell, z: origin + (cz + 0.5) * cell });
    if (cur === endKey) break;
  }
  points.push({ x: toX, z: toZ });
  return straighten(layout, points);
}

// The shortest walk from a point to the gate, as corner points from the player
// to the gate. Returns [] when there is no way through.
export function buildExitPath(layout, fromX, fromZ) {
  if (!layout || !layout.floorAt || !layout.portal) return [];
  const portalOnFloor = layout.floorAt(...layout.cellOf(layout.portal.x, layout.portal.z));
  const target = portalOnFloor ? layout.portal : layout.exit;
  if (!target) return [];
  const nav = navPath(layout, fromX, fromZ, target.x, target.z);
  return nav.length >= 2 ? nav : cellPath(layout, fromX, fromZ, target.x, target.z);
}

// True when a point is within reach of the line.
export function exitLineNear(path, x, z, reach = EXIT_LINE_REACH) {
  if (!path || path.length < 2) return false;
  const r2 = reach * reach;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    const px = a.x + dx * t, pz = a.z + dz * t;
    if ((x - px) * (x - px) + (z - pz) * (z - pz) <= r2) return true;
  }
  return false;
}

// A tile with one chevron pointing toward the gate (increasing u).
function makeLineTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const k = c.getContext('2d');
  k.lineCap = 'round';
  k.lineJoin = 'round';
  k.strokeStyle = 'rgba(255, 196, 100, 0.8)';
  k.lineWidth = 4;
  k.beginPath();
  k.moveTo(0, 32);
  k.lineTo(64, 32);
  k.stroke();
  k.strokeStyle = 'rgba(255, 224, 150, 1)';
  k.lineWidth = 11;
  k.beginPath();
  k.moveTo(16, 9);
  k.lineTo(46, 32);
  k.lineTo(16, 55);
  k.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// A flat ribbon along the path, at floor height.
function ribbonGeometry(points) {
  const y = 0.065;
  const pos = [], uv = [], index = [];
  let run = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
    let ax = next.x - prev.x, az = next.z - prev.z;
    const al = Math.hypot(ax, az) || 1;
    ax /= al; az /= al;
    let scale = 1;
    if (i > 0 && i < points.length - 1) {
      // Miter scale: a corner keeps the same band width.
      const d1x = p.x - prev.x, d1z = p.z - prev.z, l1 = Math.hypot(d1x, d1z) || 1;
      const d2x = next.x - p.x, d2z = next.z - p.z, l2 = Math.hypot(d2x, d2z) || 1;
      const dot = (d1x / l1) * (d2x / l2) + (d1z / l1) * (d2z / l2);
      scale = Math.min(2.2, 1 / Math.max(0.35, Math.sqrt(Math.max(0.06, (1 + dot) / 2))));
      run += Math.hypot(p.x - prev.x, p.z - prev.z);
    }
    const w = (EXIT_LINE_WIDTH / 2) * scale;
    const nx = -az, nz = ax;
    pos.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w);
    const u = run / TILE;
    uv.push(u, 1, u, 0);
    if (i > 0) {
      const b = (i - 1) * 2;
      index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

// The line mesh and its state. Lives outside the floor group so it can change
// whenever a floor is cleared, and is hidden on every floor change.
export function createExitLine(scene) {
  const tex = makeLineTexture();
  const mat = new THREE.MeshBasicMaterial({
    map: tex, color: 0xffc24a, transparent: true, opacity: 0.92,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.name = 'exit-line';
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.userData.noHit = true; // light on the ground, not a solid object
  scene.add(mesh);
  let path = [];
  let length = 0;

  function hide() {
    path = [];
    length = 0;
    mesh.visible = false;
  }

  // Draw the line from the player's current spot to the gate. Returns true when it is shown.
  function show(layout, fromX, fromZ) {
    hide();
    if (!layout || layout.kind === 'prep') return false;
    const pts = buildExitPath(layout, fromX, fromZ);
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (pts.length < 2 || total < 0.6) return false;
    mesh.geometry.dispose();
    mesh.geometry = ribbonGeometry(pts);
    mesh.visible = true;
    path = pts;
    length = total;
    return true;
  }

  function update(dt, time) {
    if (!mesh.visible) return;
    tex.offset.x -= dt * 1.1; // chevrons march toward the gate
    mat.opacity = 0.8 + 0.14 * Math.sin(time * 4.2);
  }

  return {
    show, hide, update, near: (x, z) => exitLineNear(path, x, z), mesh,
    get active() { return mesh.visible; },
    get path() { return path; },
    get length() { return length; },
  };
}
