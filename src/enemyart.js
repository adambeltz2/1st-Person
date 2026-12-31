// Enemy pictures for the Field Codex, taken from the same 3D models the player fights.
// Each kind is drawn once into a small off-screen image, one kind per idle slice, so
// opening the codex does not stall.
import * as THREE from 'three';
import { createEnemyModel } from './enemies.js';

const WIDTH = 400;
const HEIGHT = 300;
// Linear light to screen colour, since an off-screen image is not converted for us.
const SRGB = Uint8ClampedArray.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
});

const idle = typeof requestIdleCallback === 'function'
  ? (fn) => requestIdleCallback(fn, { timeout: 400 })
  : (fn) => setTimeout(fn, 60);

export function createEnemyArt(renderer) {
  const queue = []; // kinds waiting for a picture
  const cache = new Map(); // kind -> data URL, or null when it cannot be drawn
  let scheduled = false;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xa987e0, 0x4a2520, 2.2));
  const key = new THREE.DirectionalLight(0xffcb9c, 2.9);
  key.position.set(-3, 6, 6);
  const fillLight = new THREE.DirectionalLight(0x7f9bff, 1.3);
  fillLight.position.set(4, 2, -3);
  scene.add(key, fillLight);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 80);
  // From the model's front right and above, so the face and the silhouette both show.
  const view = new THREE.Vector3(0.42, 0.28, 1).normalize();

  function photograph(kind) {
    const model = createEnemyModel(kind);
    scene.add(model.group);
    model.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.group);
    const centre = box.getCenter(new THREE.Vector3());
    camera.position.copy(centre).addScaledVector(view, 40);
    camera.lookAt(centre);
    camera.updateMatrixWorld(true);
    // Fit the frame round the model as the camera sees it.
    const seen = new THREE.Box3();
    const corner = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      seen.expandByPoint(corner.applyMatrix4(camera.matrixWorldInverse));
    }
    const midX = (seen.min.x + seen.max.x) / 2, midY = (seen.min.y + seen.max.y) / 2;
    const half = Math.max((seen.max.x - seen.min.x) / 2, ((seen.max.y - seen.min.y) / 2) * (WIDTH / HEIGHT)) * 1.06;
    Object.assign(camera, { left: midX - half, right: midX + half, top: midY + half * (HEIGHT / WIDTH), bottom: midY - half * (HEIGHT / WIDTH) });
    camera.updateProjectionMatrix();

    const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { samples: 4 });
    const before = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
    renderer.setRenderTarget(before.target);
    renderer.setClearColor(before.color, before.alpha);
    target.dispose();
    // The model's geometry is shared with the enemy template, so only the scene link is removed.
    scene.remove(model.group);

    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    const image = context.createImageData(WIDTH, HEIGHT);
    for (let y = 0; y < HEIGHT; y++) { // the image comes back bottom row first
      let from = (HEIGHT - 1 - y) * WIDTH * 4, to = y * WIDTH * 4;
      for (let x = 0; x < WIDTH; x++, from += 4, to += 4) {
        const a = pixels[from + 3];
        for (let c = 0; c < 3; c++) image.data[to + c] = a ? SRGB[Math.min(255, Math.round((pixels[from + c] * 255) / a))] : 0;
        image.data[to + 3] = a;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function fill(kind) {
    const url = cache.get(kind);
    if (!url) return;
    for (const box of document.querySelectorAll(`.codex-art[data-art="${kind}"]`)) {
      if (box.querySelector('img')) continue;
      const img = document.createElement('img');
      img.className = 'codex-portrait';
      img.alt = '';
      img.src = url;
      box.appendChild(img);
    }
  }

  function draw(kind) {
    try {
      cache.set(kind, photograph(kind));
    } catch (err) {
      console.warn('enemy picture failed', err);
      cache.set(kind, null);
    }
  }

  function pump() {
    scheduled = false;
    const kind = queue.shift();
    if (kind === undefined) return;
    if (!cache.has(kind)) draw(kind);
    fill(kind);
    if (queue.length) schedule();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    idle(pump);
  }

  // Show the picture for one kind in its codex box, and queue the drawing if it is new.
  function paint(box, kind) {
    if (!box) return;
    if (cache.has(kind)) {
      fill(kind);
      return;
    }
    if (!queue.includes(kind)) queue.push(kind);
    schedule();
  }

  return { paint };
}
