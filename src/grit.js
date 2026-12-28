// The "gritty comic" look: hand-painted grime on every cel-shaded surface, and a finishing
// pass that inks edges and roughens the picture.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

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
  grimeTexture = new THREE.CanvasTexture(canvas);
  grimeTexture.wrapS = grimeTexture.wrapT = THREE.RepeatWrapping;
  grimeTexture.anisotropy = 4;
  return grimeTexture;
}

// MeshToonMaterial plus grime, projected from three sides so no model needs texture
// coordinates. It follows the object's own space, so it sticks to things that move.
// A subclass, not a patched instance, so material.clone() keeps the effect.
export class GrittyToonMaterial extends THREE.MeshToonMaterial {
  onBeforeCompile(shader) {
    shader.uniforms.uGrime = { value: grime() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGritPos;\nvarying vec3 vGritNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGritPos = position;\nvGritNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uGrime;
varying vec3 vGritPos;
varying vec3 vGritNormal;
float gritAt(vec3 p, vec3 w) {
  return texture2D(uGrime, p.zy).r * w.x + texture2D(uGrime, p.xz).r * w.y + texture2D(uGrime, p.xy).r * w.z;
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 gritW = pow(abs(normalize(vGritNormal)), vec3(4.0));
gritW /= gritW.x + gritW.y + gritW.z;
float gritShade = gritAt(vGritPos * 0.31, gritW) * 0.6 + gritAt(vGritPos * 1.43 + 0.37, gritW) * 0.4;
diffuseColor.rgb *= clamp((gritShade - 0.71) * 1.9 + 1.0, 0.3, 1.45);`);
  }

  customProgramCacheKey() { return 'gritty-toon'; }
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
    varying vec2 vUv;
    float depthAt(vec2 offset) { return texture2D(tDepth, vUv + offset * texel).x; }
    void main() {
      vec3 color = texture2D(tDiffuse, vUv).rgb;
      float c = depthAt(vec2(0.0));
      float w = 1.25; // line weight in pixels
      float across = abs(depthAt(vec2(w, 0.0)) + depthAt(vec2(-w, 0.0)) - 2.0 * c);
      float up = abs(depthAt(vec2(0.0, w)) + depthAt(vec2(0.0, -w)) - 2.0 * c);
      float dist = near * far / (far - c * (far - near));
      float edge = (across + up) * (far - near) / (near * far) * dist;
      float ink = smoothstep(0.006, 0.02, edge) * (1.0 - smoothstep(35.0, 80.0, dist));
      color *= 1.0 - 0.9 * ink;
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(vec3(luma), color, 0.9);
      color = 0.18 * pow(max(color, 0.0) / 0.18, vec3(1.07));
      float grain = fract(sin(dot(vUv / texel + time, vec2(12.9898, 78.233))) * 43758.5453);
      color *= 0.94 + grain * 0.12;
      gl_FragColor = vec4(color, 1.0);
    }`,
};

// Place it straight after the RenderPass, on a composer whose target has a depth texture.
export function createInkPass(camera) {
  const pass = new ShaderPass(InkShader);
  const draw = pass.render.bind(pass);
  pass.render = (renderer, writeBuffer, readBuffer, ...rest) => {
    const u = pass.uniforms;
    u.tDepth.value = readBuffer.depthTexture;
    u.texel.value.set(1 / readBuffer.width, 1 / readBuffer.height);
    u.near.value = camera.near;
    u.far.value = camera.far;
    u.time.value = (performance.now() % 1000) / 41;
    draw(renderer, writeBuffer, readBuffer, ...rest);
  };
  return pass;
}
