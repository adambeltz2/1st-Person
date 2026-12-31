// Exit line: when a floor is clear, a gold line on the ground leads from the
// player to the gate. Walking on the line moves you faster.
import * as THREE from 'three';

export const EXIT_LINE_SPEED = 1.35;     // speed multiplier while on the line
export const EXIT_LINE_REACH = 1.25;     // how close to the line counts, in metres
export const EXIT_LINE_WIDTH = 0.82;     // band width, in metres
const TILE = 1.25;                       // metres of line per arrow tile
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

// One tile of the band: bright edge rails and a bold arrow pointing toward the gate
// (increasing u), outlined in black so it reads on pale floors too.
function makeLineTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const k = c.getContext('2d');
  k.fillStyle = 'rgba(190, 110, 20, 0.2)';
  k.fillRect(0, 0, 128, 128);
  for (const y of [4, 112]) {
    k.fillStyle = '#c9801a';
    k.fillRect(0, y, 128, 12);
  }
  k.beginPath();
  k.moveTo(22, 24);
  k.lineTo(66, 24);
  k.lineTo(114, 64);
  k.lineTo(66, 104);
  k.lineTo(22, 104);
  k.lineTo(70, 64);
  k.closePath();
  k.lineJoin = 'round';
  k.strokeStyle = '#1a0c02';
  k.lineWidth = 10;
  k.stroke();
  k.fillStyle = '#e9a92c';
  k.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// A small solid arrow, flat, pointing along +x. It floats above the line.
function arrowGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.2, 0.22);
  shape.lineTo(0, 0.22);
  shape.lineTo(0.24, 0);
  shape.lineTo(0, -0.22);
  shape.lineTo(-0.2, -0.22);
  shape.lineTo(0.04, 0);
  shape.closePath();
  // Flat, then nose-up, so it is not seen edge-on from eye height.
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).rotateZ(0.75);
}

// Where a distance along the path lands, and which way the path runs there.
function pointAt(points, distance) {
  let left = distance;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= len || i === points.length - 1) {
      const t = len ? Math.min(1, left / len) : 0;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(-(b.z - a.z), b.x - a.x) };
    }
    left -= len;
  }
  return null;
}

// A flat ribbon along the path, at floor height.
function ribbonGeometry(points, width, y) {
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
    const w = (width / 2) * scale;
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

// The line and its state. Lives outside the floor group so it can change whenever a
// floor is cleared, and is hidden on every floor change. Four cheap layers: a dark strip
// for contrast, a soft glow, the arrow band, and small arrows floating above it.
const MAX_ARROWS = 48;
const ARROW_GAP = 3.2;    // metres between floating arrows
const ARROW_START = 2.2;  // none right under the player
const ARROW_HEIGHT = 0.55; // knee height, so enemies and loot stay in view

export function createExitLine(scene) {
  const tex = makeLineTexture();
  const flat = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false };
  const shadeMat = new THREE.MeshBasicMaterial({ ...flat, color: 0x100703, opacity: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ ...flat, color: 0xff9a1f, opacity: 0.08, blending: THREE.AdditiveBlending });
  const bandMat = new THREE.MeshBasicMaterial({ ...flat, map: tex });
  const arrowMat = new THREE.MeshBasicMaterial({ ...flat, color: 0xffd86a });
  const shade = new THREE.Mesh(new THREE.BufferGeometry(), shadeMat);
  const glow = new THREE.Mesh(new THREE.BufferGeometry(), glowMat);
  const band = new THREE.Mesh(new THREE.BufferGeometry(), bandMat);
  const arrows = new THREE.InstancedMesh(arrowGeometry(), arrowMat, MAX_ARROWS);
  const layers = [[shade, 1.15, 0.05], [glow, 1.7, 0.056], [band, EXIT_LINE_WIDTH, 0.065]];
  const group = new THREE.Group();
  group.name = 'exit-line';
  group.visible = false;
  [shade, glow, band, arrows].forEach((m, i) => {
    m.frustumCulled = false;
    m.renderOrder = 1 + i;
    m.userData.noHit = true; // light on the ground, not a solid object
    m.raycast = () => {};
    group.add(m);
  });
  scene.add(group);
  const dummy = new THREE.Object3D();
  let path = [];
  let length = 0;

  function hide() {
    path = [];
    length = 0;
    group.visible = false;
  }

  // Draw the line from the player's current spot to the gate. Returns true when it is shown.
  function show(layout, fromX, fromZ) {
    hide();
    if (!layout || layout.kind === 'prep') return false;
    const pts = buildExitPath(layout, fromX, fromZ);
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (pts.length < 2 || total < 0.6) return false;
    for (const [mesh, width, y] of layers) {
      mesh.geometry.dispose();
      mesh.geometry = ribbonGeometry(pts, width, y);
    }
    group.visible = true;
    path = pts;
    length = total;
    placeArrows(0, false);
    return true;
  }

  // Arrows drift toward the gate. Unless `calm`, a swell of size runs along them.
  function placeArrows(time, calm) {
    const drift = (time * 1.4) % ARROW_GAP;
    let n = 0;
    for (let d = ARROW_START + drift; d < length - 0.5 && n < MAX_ARROWS; d += ARROW_GAP) {
      const p = pointAt(path, d);
      const wave = calm ? 0 : Math.max(0, Math.sin(d * 0.55 - time * 5)) ** 4;
      dummy.position.set(p.x, ARROW_HEIGHT + (calm ? 0 : Math.sin(time * 3 + d) * 0.05), p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.setScalar(1 + wave * 0.6);
      dummy.updateMatrix();
      arrows.setMatrixAt(n++, dummy.matrix);
    }
    arrows.count = n;
    arrows.instanceMatrix.needsUpdate = true;
  }

  // `calm` (the reduce flash setting) stops the pulsing; the arrows still march.
  function update(dt, time, calm = false) {
    if (!group.visible) return;
    tex.offset.x -= dt * 1.1; // the band's arrows march toward the gate
    glowMat.opacity = calm ? 0.08 : 0.08 + 0.05 * Math.sin(time * 4.2);
    placeArrows(time, calm);
  }

  return {
    show, hide, update, near: (x, z) => exitLineNear(path, x, z), mesh: group,
    get active() { return group.visible; },
    get path() { return path; },
    get length() { return length; },
  };
}
