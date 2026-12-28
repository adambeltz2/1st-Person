import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GrittyToonMaterial } from './grit.js';

// Shared cel-shading kit. A tiny 4-step gradient map gives every surface hard light bands.
const gradientData = new Uint8Array([34, 88, 168, 255]);
export const toonGradient = new THREE.DataTexture(gradientData, gradientData.length, 1, THREE.RedFormat);
toonGradient.minFilter = THREE.NearestFilter;
toonGradient.magFilter = THREE.NearestFilter;
toonGradient.generateMipmaps = false;
toonGradient.needsUpdate = true;

export const outlineMaterial = new THREE.MeshBasicMaterial({
  color: 0x070509,
  side: THREE.BackSide,
});

export function toonMaterial(color, { soot = true, ...options } = {}) {
  const material = new GrittyToonMaterial({
    color,
    gradientMap: toonGradient,
    ...options,
  });
  material.soot = soot;
  return material;
}

// Inverted-hull ink line. The outline shares geometry and is scaled from the parent's centre.
export function ink(mesh, thickness = 1.055) {
  const outline = new THREE.Mesh(mesh.geometry, outlineMaterial);
  outline.scale.setScalar(thickness);
  outline.raycast = () => {};
  outline.userData.outline = true;
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return mesh;
}

export function mesh(geometry, material, options = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (options.pos) m.position.set(...options.pos);
  if (options.rot) m.rotation.set(...options.rot);
  if (options.scale) {
    if (Array.isArray(options.scale)) m.scale.set(...options.scale);
    else m.scale.setScalar(options.scale);
  }
  if (options.ink !== false) ink(m, options.ink || 1.055);
  m.castShadow = options.castShadow ?? false;
  m.receiveShadow = options.receiveShadow ?? false;
  return m;
}

// Boxes have rounded edges so the world does not read as stacked blocks.
export function softBox(w, h, d, segments = 2) {
  const radius = Math.min(0.16, Math.min(w, h, d) * 0.3);
  return new RoundedBoxGeometry(w, h, d, segments, radius);
}

export function boxMesh(w, h, d, material, options = {}) {
  return mesh(softBox(w, h, d), material, options);
}

export function cylMesh(rTop, rBottom, h, material, options = {}) {
  return mesh(new THREE.CylinderGeometry(rTop, rBottom, h, Math.max(18, options.segments || 0), 1, options.open || false), material, options);
}

// Soft-edged kit for creatures and hands: rounded blocks, capsules, spheres, rings and lathe profiles.
export function roundedBoxMesh(w, h, d, radius, material, options = {}) {
  const r = Math.max(0.002, Math.min(radius, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
  return mesh(new RoundedBoxGeometry(w, h, d, options.segments || 3, r), material, options);
}

// Alias used by the sculpted model code: a rounded box with a smooth edge.
export function bevelBoxMesh(w, h, d, radius, material, options = {}) {
  return roundedBoxMesh(w, h, d, radius, material, options);
}

export function capsuleMesh(radius, length, material, options = {}) {
  return mesh(new THREE.CapsuleGeometry(radius, length, options.capSegments || 3, options.radialSegments || 8), material, options);
}

export function sphereMesh(radius, material, options = {}) {
  return mesh(new THREE.SphereGeometry(
    radius, options.widthSegments || 10, options.heightSegments || 8,
    options.phiStart ?? 0, options.phiLength ?? Math.PI * 2, options.thetaStart ?? 0, options.thetaLength ?? Math.PI
  ), material, options);
}

export function torusMesh(radius, tube, material, options = {}) {
  return mesh(new THREE.TorusGeometry(radius, tube, options.radialSegments || 6, options.tubularSegments || 14, options.arc ?? Math.PI * 2), material, options);
}

// Revolve a [[radius, y], ...] profile around Y. Points run bottom to top.
export function latheMesh(points, material, options = {}) {
  const pts = points.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  return mesh(new THREE.LatheGeometry(
    pts, options.segments || 12, options.thetaStart ?? 0, options.thetaLength ?? Math.PI * 2
  ), material, options);
}

// Smooth tube through 3D points, for bent horns, antlers, hoses and straps.
export function tubeMesh(points, radius, material, options = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return mesh(new THREE.TubeGeometry(curve, options.segments || 8, radius, options.radialSegments || 5, false), material, options);
}

// Flat diamond-section blade along +Z with its base at the origin. `wide` is corner to corner across X, `thick` across Y.
export function bladeMesh(len, wide, thick, taper, material, options = {}) {
  const g = new THREE.CylinderGeometry(Math.max(0.001, taper), 1, len, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(wide / Math.SQRT2, 1, thick / Math.SQRT2);
  g.translate(0, len / 2, 0);
  g.rotateX(Math.PI / 2);
  return mesh(g, material, options);
}

export function glowMaterial(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    fog: false,
  });
}

// Soft radial sprite texture used for glows, embers, muzzle flashes and sky halos.
export function makeGlowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Painted cartoon flame used by braziers. It has a dark ink border and a hot core,
// so it reads as a drawn flame instead of a plain cone.
export function makeFlameTexture() {
  const w = 128, h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tongue = (sx, sy, dx, dy, sway) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(sx, sy);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-34, -4, -38, -34, -20, -58);
    ctx.bezierCurveTo(-22, -42, -11, -40, -10, -50);
    ctx.bezierCurveTo(-14, -82, 6 + sway, -108, 2 + sway, -138);
    ctx.bezierCurveTo(16 + sway, -103, 40, -80, 29, -46);
    ctx.bezierCurveTo(38, -52, 43, -62, 42, -70);
    ctx.bezierCurveTo(55, -34, 38, 0, 0, 0);
    ctx.closePath();
    ctx.restore();
  };
  const paint = (fillTop, fillBottom, stroke, lw) => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    // Outer silhouette: main tongue and two smaller side tongues.
    tongue(1.0, 1.32, 68, 184, 0);
    ctx.fillStyle = fillTop; ctx.stroke(); ctx.fill();
    tongue(0.58, 0.92, 34, 182, -6);
    ctx.fillStyle = fillBottom; ctx.stroke(); ctx.fill();
    tongue(0.52, 0.8, 101, 183, 5);
    ctx.fillStyle = fillBottom; ctx.stroke(); ctx.fill();
  };
  const outer = ctx.createLinearGradient(0, 20, 0, 190);
  outer.addColorStop(0, '#ffb238');
  outer.addColorStop(0.45, '#ff6a1c');
  outer.addColorStop(1, '#c3331a');
  paint(outer, outer, '#1b0a0d', 7);
  // Inner flame.
  const inner = ctx.createLinearGradient(0, 70, 0, 188);
  inner.addColorStop(0, '#fff3b0');
  inner.addColorStop(0.45, '#ffd65a');
  inner.addColorStop(1, '#ff8a24');
  tongue(0.56, 0.88, 67, 183, -2);
  ctx.fillStyle = inner; ctx.fill();
  tongue(0.3, 0.55, 66, 182, 0);
  ctx.fillStyle = '#fffbe0'; ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSparkTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 28 : 9;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function randRange(min, max) {
  return min + Math.random() * (max - min);
}

export function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}
