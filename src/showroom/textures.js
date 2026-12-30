// Surface textures for the graphics test room, painted in code: colour, bumps (as a
// normal map) and roughness from one height field, so light catches the edges.
import * as THREE from 'three';

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// Smooth noise on a repeating grid, so the texture tiles without a seam.
function noise(size, cell, rnd) {
  const n = Math.max(1, Math.round(size / cell));
  const grid = Array.from({ length: n * n }, rnd);
  const at = (x, y) => grid[((y + n) % n) * n + ((x + n) % n)];
  const fade = (t) => t * t * (3 - 2 * t);
  return (px, py) => {
    const x = (px / size) * n, y = (py / size) * n;
    const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi);
    const top = at(xi, yi) * (1 - u) + at(xi + 1, yi) * u;
    const bottom = at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u;
    return top * (1 - v) + bottom * v;
  };
}

// `rows` courses of stone, each `cols` blocks wide, offset like masonry.
export function stoneTextures({ size = 1024, rows = 4, cols = 4, base = [92, 82, 76], seed = 7, anisotropy = 8 } = {}) {
  const rnd = seeded(seed);
  const [big, mid, fine] = [noise(size, 128, rnd), noise(size, 32, rnd), noise(size, 6, rnd)];
  const tone = Array.from({ length: rows * cols }, () => 0.75 + rnd() * 0.45);
  const height = new Float32Array(size * size);
  const albedo = new ImageData(size, size);
  const rough = new ImageData(size, size);
  const rowH = size / rows, colW = size / cols;
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / rowH);
    for (let x = 0; x < size; x++) {
      const shifted = (x + (row % 2) * colW * 0.5 + (mid(y, x) - 0.5) * 14 + size) % size;
      const col = Math.floor(shifted / colW) % cols;
      // Distance to the nearest joint, roughened so the edges look broken.
      const edge = Math.min(shifted % colW, colW - (shifted % colW), y % rowH, rowH - (y % rowH)) - mid(x, y) * 14;
      const face = Math.max(0, Math.min(1, edge / 16));
      const crack = Math.abs(big(x + mid(x, y) * 60, y) - 0.5) < 0.008 ? 0.35 : 0;
      const h = face * (0.7 + big(x, y) * 0.3 + mid(x, y) * 0.22 + fine(x, y) * 0.08 - crack);
      const i = y * size + x, p = i * 4;
      height[i] = h;
      const dirt = 0.55 + mid(x + 300, y) * 0.5 + fine(x, y) * 0.25;
      const shade = face > 0.2 ? tone[row * cols + col] * dirt * (1 - crack) : 0.28;
      albedo.data[p] = base[0] * shade; albedo.data[p + 1] = base[1] * shade; albedo.data[p + 2] = base[2] * shade; albedo.data[p + 3] = 255;
      // Damp patches are smoother and pick up the fire.
      const r = big(x + 512, y + 512) > 0.66 ? 150 : 215 + fine(x, y) * 40;
      rough.data[p] = rough.data[p + 1] = rough.data[p + 2] = r; rough.data[p + 3] = 255;
    }
  }
  const normal = new ImageData(size, size);
  const h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x - 1, y) - h(x + 1, y)) * 6, dy = (h(x, y + 1) - h(x, y - 1)) * 6;
      const len = Math.hypot(dx, dy, 1), p = (y * size + x) * 4;
      normal.data[p] = (dx / len) * 127 + 128; normal.data[p + 1] = (dy / len) * 127 + 128; normal.data[p + 2] = (1 / len) * 127 + 128; normal.data[p + 3] = 255;
    }
  }
  const texture = (data, color) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d').putImageData(data, 0, 0);
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: texture(albedo, true), normalMap: texture(normal), roughnessMap: texture(rough) };
}

// A soft round dot, for flames, sparks and dust.
export function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
