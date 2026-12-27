import * as THREE from 'three';

// Shared cel-shading kit. A tiny 4-step gradient map gives every surface hard light bands.
const gradientData = new Uint8Array([26, 74, 150, 255]);
export const toonGradient = new THREE.DataTexture(gradientData, gradientData.length, 1, THREE.RedFormat);
toonGradient.minFilter = THREE.NearestFilter;
toonGradient.magFilter = THREE.NearestFilter;
toonGradient.generateMipmaps = false;
toonGradient.needsUpdate = true;

export const outlineMaterial = new THREE.MeshBasicMaterial({
  color: 0x070509,
  side: THREE.BackSide,
});

export function toonMaterial(color, options = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradient,
    ...options,
  });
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

export function boxMesh(w, h, d, material, options = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), material, options);
}

export function cylMesh(rTop, rBottom, h, material, options = {}) {
  return mesh(new THREE.CylinderGeometry(rTop, rBottom, h, options.segments || 8, 1, options.open || false), material, options);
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
