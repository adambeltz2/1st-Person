// The "gritty comic" look: hand-painted grime on every cel-shaded surface, and a finishing
// pass that inks edges and roughens the picture.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// A repeating sheet of stains, pen hatching, scratches and specks, painted once on a canvas.
let grimeTexture = null;
function grime() {
  if (grimeTexture) return grimeTexture;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  let seed = 4721;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Draw everything nine times, offset by a tile, so the sheet repeats without seams.
  const wrap = (draw) => {
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) { ctx.save(); ctx.translate(dx, dy); draw(); ctx.restore(); }
    }
  };
  const gray = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  ctx.fillStyle = gray(190);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) { // soft stains, dark and pale
    const x = rnd() * size, y = rnd() * size, r = 20 + rnd() * 70, v = rnd() < 0.65 ? 95 : 245;
    wrap(() => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, gray(v, 0.45));
      g.addColorStop(1, gray(v, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 46; i++) { // clusters of pen hatching
    const x = rnd() * size, y = rnd() * size, angle = rnd() < 0.7 ? -0.8 : 0.7, lines = 4 + Math.floor(rnd() * 7);
    const strokes = Array.from({ length: lines }, (_, k) => ({ o: k * 6 + rnd() * 3, len: 14 + rnd() * 30, w: 1 + rnd() * 1.6 }));
    wrap(() => {
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = gray(45, 0.55);
      for (const s of strokes) { ctx.lineWidth = s.w; ctx.beginPath(); ctx.moveTo(0, s.o); ctx.lineTo(s.len, s.o); ctx.stroke(); }
    });
  }
  for (let i = 0; i < 90; i++) { // scratches and chips
    const x = rnd() * size, y = rnd() * size, a = rnd() * Math.PI * 2, len = 10 + rnd() * 60;
    const bend = (rnd() - 0.5) * 18, w = 0.8 + rnd() * 2, pale = rnd() < 0.35;
    wrap(() => {
      ctx.strokeStyle = pale ? gray(250, 0.7) : gray(30, 0.6);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + bend, y + Math.sin(a) * len * 0.5 - bend, x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    });
  }
  for (let i = 0; i < 2600; i++) { // grit
    ctx.fillStyle = gray(rnd() < 0.75 ? 55 : 250, 0.5);
    ctx.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  for (let i = 0; i < 16; i++) { // jagged cracks with a chipped, pale lip
    let x = rnd() * size, y = rnd() * size, a = rnd() * Math.PI * 2;
    const points = [[x, y]];
    for (let k = 4 + Math.floor(rnd() * 7); k > 0; k--) {
      a += (rnd() - 0.5) * 1.5;
      x += Math.cos(a) * (8 + rnd() * 26);
      y += Math.sin(a) * (8 + rnd() * 26);
      points.push([x, y]);
    }
    const w = 1.6 + rnd() * 2.6;
    wrap(() => {
      for (const [color, offset, width] of [[gray(245, 0.55), 2, w * 0.6], [gray(12, 0.95), 0, w]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        points.forEach(([px, py], k) => (k ? ctx.lineTo(px + offset, py + offset) : ctx.moveTo(px + offset, py + offset)));
        ctx.stroke();
      }
    });
  }
  // Green channel: where rust and filth have run. Blotches with drips falling from them.
  const mask = document.createElement('canvas');
  mask.width = mask.height = size;
  const rust = mask.getContext('2d');
  rust.fillStyle = '#000';
  rust.fillRect(0, 0, size, size);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * size, y = rnd() * size, r = 10 + rnd() * 34;
    const drips = Array.from({ length: 3 + Math.floor(rnd() * 5) }, () => ({ dx: (rnd() - 0.5) * r * 1.6, len: 20 + rnd() * 110, w: 1.5 + rnd() * 4 }));
    const dots = Array.from({ length: 26 }, () => ({ dx: (rnd() - 0.5) * r * 2, dy: (rnd() - 0.5) * r * 1.3, s: 2 + rnd() * r * 0.35 }));
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        rust.fillStyle = 'rgba(255,255,255,0.5)';
        for (const d of dots) { rust.beginPath(); rust.arc(x + ox + d.dx, y + oy + d.dy, d.s, 0, Math.PI * 2); rust.fill(); }
        for (const d of drips) {
          // Canvas down is down the wall once the texture is flipped onto it.
          const g = rust.createLinearGradient(0, y + oy, 0, y + oy + d.len);
          g.addColorStop(0, 'rgba(255,255,255,0.9)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          rust.fillStyle = g;
          rust.fillRect(x + ox + d.dx, y + oy, d.w, d.len);
        }
      }
    }
  }
  const pixels = ctx.getImageData(0, 0, size, size);
  const rustPixels = rust.getImageData(0, 0, size, size).data;
  for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i + 1] = rustPixels[i];
  ctx.putImageData(pixels, 0, 0);
  grimeTexture = new THREE.CanvasTexture(canvas);
  grimeTexture.wrapS = grimeTexture.wrapT = THREE.RepeatWrapping;
  grimeTexture.anisotropy = 4;
  return grimeTexture;
}

// MeshToonMaterial plus grime, projected from three sides so no model needs texture
// coordinates. It follows the object's own space, so it sticks to things that move.
// A subclass, not a patched instance, so material.clone() keeps the effect.
export class GrittyToonMaterial extends THREE.MeshToonMaterial {
  // Level geometry gets ground soot by default. Creatures, hands, guns and loot turn it off.
  soot = true;

  copy(source) {
    super.copy(source);
    this.soot = source.soot;
    return this;
  }

  onBeforeCompile(shader) {
    shader.uniforms.uGrime = { value: grime() };
    shader.uniforms.uSoot = { value: this.soot ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGritPos;\nvarying vec3 vGritNormal;\nvarying float vGritHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGritPos = position;\nvGritNormal = normal;\nvGritHeight = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uGrime;
uniform float uSoot;
varying vec3 vGritPos;
varying vec3 vGritNormal;
varying float vGritHeight;
vec2 gritAt(vec3 p, vec3 w) {
  return texture2D(uGrime, p.zy).rg * w.x + texture2D(uGrime, p.xz).rg * w.y + texture2D(uGrime, p.xy).rg * w.z;
}`)
      // Part colours must be applied before grime and rust, as a material colour would be.
      .replace('#include <color_fragment>', '')
      .replace('#include <map_fragment>', `#include <map_fragment>
#include <color_fragment>
vec3 gritW = pow(abs(normalize(vGritNormal)), vec3(4.0));
gritW /= gritW.x + gritW.y + gritW.z;
vec2 gritBig = gritAt(vGritPos * 0.31, gritW);
vec2 gritSmall = gritAt(vGritPos * 1.43 + 0.37, gritW);
float gritShade = gritBig.r * 0.6 + gritSmall.r * 0.4;
diffuseColor.rgb *= clamp((gritShade - 0.71) * 2.7 + 0.98, 0.16, 1.6);
float rustAmount = clamp(gritBig.g * 0.85 + gritSmall.g * 0.3, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.055, 0.018), rustAmount * 0.62);
// Soot and splashed mud climb from the ground on level geometry only.
diffuseColor.rgb *= 1.0 - 0.42 * uSoot * (1.0 - smoothstep(0.0, 1.5, vGritHeight + (gritShade - 0.7) * 1.6)) * (1.0 - gritW.y);`);
  }

  customProgramCacheKey() { return this.soot ? 'gritty-toon' : 'gritty-toon-clean'; }
}

// Ink lines wherever the depth buffer breaks or folds, then a washed-out, grainy grade.
// 1 / distance changes evenly across a flat surface, and so does the stored depth value,
// so its second difference is zero on walls and floors and jumps at edges and corners.
const InkShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    texel: { value: new THREE.Vector2() },
    near: { value: 0.1 },
    far: { value: 400 },
    time: { value: 0 },
    uGrain: { value: 1 },
    uHatch: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 texel;
    uniform float near;
    uniform float far;
    uniform float time;
    uniform float uGrain;
    uniform float uHatch;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec2 wobble;
    float depthAt(vec2 offset) { return texture2D(tDepth, vUv + (offset + wobble) * texel).x; }
    void main() {
      vec3 color = texture2D(tDiffuse, vUv).rgb;
      // A hand never draws a ruled line: nudge the samples in small patches.
      // Smooth waves, not random blocks, so lines waver without breaking into squares.
      vec2 px = vUv / texel;
      wobble = vec2(sin(px.y * 0.19) + sin(px.y * 0.057 + px.x * 0.02), sin(px.x * 0.17) + sin(px.x * 0.063 + px.y * 0.02)) * 0.6;
      // Whole pixels only: in-between samples read unevenly and ink flat floors by mistake.
      wobble = floor(wobble + 0.5);
      float c = depthAt(vec2(0.0));
      float w = floor(2.0 + 0.6 * sin(px.x * 0.031 + px.y * 0.047) + 0.5); // line weight in pixels, swelling and thinning
      float across = abs(depthAt(vec2(w, 0.0)) + depthAt(vec2(-w, 0.0)) - 2.0 * c);
      float up = abs(depthAt(vec2(0.0, w)) + depthAt(vec2(0.0, -w)) - 2.0 * c);
      float dist = near * far / (far - c * (far - near));
      float edge = (across + up) * (far - near) / (near * far) * dist;
      float ink = smoothstep(0.005, 0.016, edge) * (1.0 - smoothstep(35.0, 80.0, dist));
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(vec3(luma), color, 0.8);
      color = 0.18 * pow(max(color, 0.0) / 0.18, vec3(1.13));
      // Pen hatching in the shadows.
      float stroke = smoothstep(0.55, 0.72, fract((px.x + px.y + 2.0 * sin(px.x * 0.05)) / 6.0));
      color *= 1.0 - 0.3 * uHatch * stroke * (1.0 - smoothstep(0.008, 0.07, luma));
      color *= 1.0 - 0.96 * ink;
      float grain = hash(px + time);
      color *= mix(1.0, 0.9 + grain * 0.2, uGrain);
      vec2 fromCentre = vUv - 0.5;
      color *= 1.0 - 0.5 * smoothstep(0.12, 0.5, dot(fromCentre, fromCentre));
      gl_FragColor = vec4(color, 1.0);
    }`,
};

// Place it straight after the scene pass. When sceneTarget is given, the pass reads both
// colour and depth from that render target instead of the composer's read buffer, so the
// multisampled scene does not need to be copied first.
export function createInkPass(camera, sceneTarget = null) {
  const pass = new Pass();
  const uniforms = THREE.UniformsUtils.clone(InkShader.uniforms);
  const material = new THREE.ShaderMaterial({
    name: InkShader.name || 'InkShader',
    uniforms,
    vertexShader: InkShader.vertexShader,
    fragmentShader: InkShader.fragmentShader,
  });
  const quad = new FullScreenQuad(material);
  pass.uniforms = uniforms;
  pass.render = (renderer, writeBuffer, readBuffer) => {
    const u = uniforms;
    const source = sceneTarget || readBuffer;
    u.tDiffuse.value = source.texture;
    u.tDepth.value = source.depthTexture;
    u.texel.value.set(1 / source.width, 1 / source.height);
    u.near.value = camera.near;
    u.far.value = camera.far;
    u.time.value = (performance.now() % 1000) / 41;
    renderer.setRenderTarget(pass.renderToScreen ? null : writeBuffer);
    if (pass.clear) renderer.clear(renderer.autoClearColor, renderer.autoClearDepth, renderer.autoClearStencil);
    quad.render(renderer);
  };
  return pass;
}
