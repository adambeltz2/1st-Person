// Graphics test room page: walk around, switch quality with 1, 2 and 3, read the
// frame rate. See docs/GRAPHICS.md.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildScene, HALL } from './scene.js';
import { QUALITY, frameStats, graphicsReport } from './stats.js';

const $ = (id) => document.getElementById(id);

function start() {
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;

  const { scene, solids, update, setShadows } = buildScene(renderer.capabilities.getMaxAnisotropy());
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.12;

  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 100);
  camera.rotation.order = 'YXZ';
  camera.position.set(0, 1.7, 15);

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let level = 'high';
  const frames = [];
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, QUALITY[level].pixelRatio);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    composer.setPixelRatio(ratio);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  function setQuality(name) {
    level = name;
    const q = QUALITY[name];
    renderer.shadowMap.enabled = q.shadows.size > 0;
    setShadows(q.shadows);
    resize();
    frames.length = 0;
    for (const button of document.querySelectorAll('[data-quality]')) button.classList.toggle('on', button.dataset.quality === name);
  }

  const gl = renderer.getContext();
  const gpuInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = gpuInfo ? gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL) : 'unknown';

  // Walking and looking: keyboard and mouse, or a gamepad.
  const keys = new Set();
  let yaw = 0, pitch = 0;
  const locked = () => document.pointerLockElement === canvas;
  document.addEventListener('pointerlockchange', () => document.body.classList.toggle('walking', locked()));
  canvas.addEventListener('click', () => canvas.requestPointerLock?.());
  $('walk').addEventListener('click', () => canvas.requestPointerLock?.());
  document.addEventListener('mousemove', (e) => {
    if (!locked()) return;
    yaw -= e.movementX * 0.0022;
    pitch = Math.max(-1.4, Math.min(1.4, pitch - e.movementY * 0.0022));
  });
  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    const level = { Digit1: 'low', Digit2: 'high', Digit3: 'max' }[e.code];
    if (level) setQuality(level);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  for (const button of document.querySelectorAll('[data-quality]')) button.addEventListener('click', () => setQuality(button.dataset.quality));
  window.addEventListener('resize', resize);

  let report = '';
  $('copy').addEventListener('click', () => {
    const done = (ok) => { $('copy').textContent = ok ? 'COPIED' : 'COPY FAILED'; };
    if (!navigator.clipboard) { done(false); return; }
    navigator.clipboard.writeText(report).then(() => done(true), () => done(false));
  });

  function walk(dt) {
    const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
    const stick = (i) => (pad && Math.abs(pad.axes[i] || 0) > 0.18 ? pad.axes[i] : 0);
    yaw -= stick(2) * dt * 2.6;
    pitch = Math.max(-1.4, Math.min(1.4, pitch - stick(3) * dt * 2));
    const ahead = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) - stick(1);
    const side = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + stick(0);
    const speed = (keys.has('ShiftLeft') ? 9 : 5) * dt / Math.max(1, Math.hypot(ahead, side));
    const p = camera.position;
    p.x += (-Math.sin(yaw) * ahead + Math.cos(yaw) * side) * speed;
    p.z += (-Math.cos(yaw) * ahead - Math.sin(yaw) * side) * speed;
    p.x = Math.max(-HALL.width / 2 + 0.6, Math.min(HALL.width / 2 - 0.6, p.x));
    p.z = Math.max(-HALL.depth / 2 + 0.6, Math.min(HALL.depth / 2 - 0.6, p.z));
    for (const s of solids) {
      const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
      if (d > 0 && d < s.r) { p.x = s.x + (dx / d) * s.r; p.z = s.z + (dz / d) * s.r; }
    }
    camera.rotation.set(pitch, yaw, 0);
  }

  let last = performance.now(), shown = 0;
  renderer.setAnimationLoop((now) => {
    const ms = now - last;
    last = now;
    const dt = Math.min(0.05, ms / 1000);
    walk(dt);
    update(now / 1000, dt);
    renderer.info.reset();
    if (QUALITY[level].bloom) composer.render();
    else renderer.render(scene, camera);
    if (ms > 0 && ms < 1000) frames.push(ms);
    if (frames.length > 600) frames.shift();
    if (now - shown < 500) return;
    shown = now;
    const info = {
      quality: QUALITY[level].label, ...frameStats(frames), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      width: renderer.domElement.width, height: renderer.domElement.height, gpu,
    };
    report = graphicsReport(info, __APP_VERSION__);
    $('fps').textContent = `${info.fps} FPS`;
    $('detail').textContent = `slowest ${info.low} FPS · ${info.calls} draws · ${Math.round(info.triangles / 1000)}k triangles · ${info.width}×${info.height}`;
  });

  setQuality('high');
  $('loading').remove();
}

// Let the loading line paint before the textures are built.
requestAnimationFrame(() => setTimeout(() => {
  try {
    start();
  } catch (err) {
    $('loading').textContent = `The test room could not start: ${err.message}`;
  }
}, 0));
