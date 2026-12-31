// Gun and gear pictures for the title screen, HUD and loot cards, taken from the same 3D
// models as in play. Each kind is drawn once, into a small off-screen image.
import * as THREE from 'three';
import { buildWeaponModel, disposeModel } from './viewmodel.js';
import { rarityOf, elementOf } from './loot.js';
import { buildGearModel } from './gearmodels.js';

const WIDTH = 800;
const HEIGHT = 320;
// Linear light to screen colour, since an off-screen image is not converted for us.
const SRGB = Uint8ClampedArray.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
});

export function createGunArt(renderer, { gear = false } = {}) {
  const cache = new Map();
  const [width, height] = gear ? [384, 384] : [WIDTH, HEIGHT];
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x4a3a52, 2.8));
  const key = new THREE.DirectionalLight(0xffd9a8, 3.2);
  key.position.set(-2, 2.5, -1);
  const rim = new THREE.DirectionalLight(0x7f9bff, 1.8);
  rim.position.set(1, 0.5, 2);
  scene.add(key, rim);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
  // From the gun's left, a little ahead and above, so the muzzle points left with some depth.
  // Gear is seen from the front and a little to one side.
  const view = (gear ? new THREE.Vector3(0.45, 0.22, 1) : new THREE.Vector3(-1, 0.24, -0.3)).normalize();

  function photograph(weapon) {
    const model = gear ? buildGearModel(weapon) : buildWeaponModel(weapon, { detail: 'high' });
    scene.add(model);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const centre = box.getCenter(new THREE.Vector3());
    camera.position.copy(centre).addScaledVector(view, 5);
    camera.lookAt(centre);
    camera.updateMatrixWorld(true);
    // Fit the frame round the gun as the camera sees it.
    const seen = new THREE.Box3();
    const corner = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      seen.expandByPoint(corner.applyMatrix4(camera.matrixWorldInverse));
    }
    const midX = (seen.min.x + seen.max.x) / 2, midY = (seen.min.y + seen.max.y) / 2;
    const half = Math.max((seen.max.x - seen.min.x) / 2, ((seen.max.y - seen.min.y) / 2) * (width / height)) * 1.03;
    Object.assign(camera, { left: midX - half, right: midX + half, top: midY + half * (height / width), bottom: midY - half * (height / width) });
    camera.updateProjectionMatrix();

    const target = new THREE.WebGLRenderTarget(width, height, { samples: 4 });
    const before = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    const pixels = new Uint8Array(width * height * 4);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    renderer.setRenderTarget(before.target);
    renderer.setClearColor(before.color, before.alpha);
    target.dispose();
    scene.remove(model);
    disposeModel(model);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    const image = context.createImageData(width, height);
    for (let y = 0; y < height; y++) { // the image comes back bottom row first
      let from = (height - 1 - y) * width * 4, to = y * width * 4;
      for (let x = 0; x < width; x++, from += 4, to += 4) {
        const a = pixels[from + 3];
        for (let c = 0; c < 3; c++) image.data[to + c] = a ? SRGB[Math.min(255, Math.round((pixels[from + c] * 255) / a))] : 0;
        image.data[to + 3] = a;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  }

  // The picture for a gun, or null when it cannot be drawn (the flat icon is used then).
  return function gunArt(weapon) {
    const id = gear
      ? [weapon.slot, rarityOf(weapon).color].join('|')
      : [weapon.type, weapon.rarity, weapon.element, rarityOf(weapon).color, elementOf(weapon).color].join('|');
    if (!cache.has(id)) {
      try {
        cache.set(id, photograph(weapon));
      } catch (err) {
        console.warn('loot picture failed', err);
        cache.set(id, null);
      }
    }
    return cache.get(id);
  };
}
