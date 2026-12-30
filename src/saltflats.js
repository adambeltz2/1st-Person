// The Salt Graves: the look of Korrag's land. A cold moonlit night over cracked salt,
// ringed by rock, lit by burning drums. Floors with `layout.land === 'salt'` use it.
import * as THREE from 'three';
import { toonMaterial, mesh } from './render.js';

let texture = null;

// A small repeatable random stream, so the ground looks the same every time.
function seeded(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function saltTexture(renderer) {
  if (texture) return texture;
  const rnd = seeded(9107);
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const k = c.getContext('2d');
  k.fillStyle = '#8d8894';
  k.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 7000; i++) {
    k.fillStyle = `rgba(${rnd() < 0.55 ? '25,20,30' : '225,230,255'},${0.02 + rnd() * 0.1})`;
    k.beginPath();
    k.ellipse(rnd() * 1024, rnd() * 1024, 1 + rnd() * 12, 1 + rnd() * 8, rnd() * 3, 0, 7);
    k.fill();
  }
  // Cracked plates. The edge points repeat, so the tiles join up.
  const n = 8, step = 1024 / n;
  const jitter = Array.from({ length: n * n }, () => [(rnd() - 0.5) * 56, (rnd() - 0.5) * 56]);
  const point = (x, y) => {
    const j = jitter[(((y % n) + n) % n) * n + (((x % n) + n) % n)];
    return [x * step + j[0], y * step + j[1]];
  };
  k.strokeStyle = 'rgba(22,18,30,0.7)';
  k.lineWidth = 4;
  for (let y = -1; y <= n; y++) {
    for (let x = -1; x <= n; x++) {
      for (const [bx, by] of [[x + 1, y], [x, y + 1]]) {
        const a = point(x, y), b = point(bx, by);
        k.beginPath();
        k.moveTo(a[0], a[1]);
        k.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 9);
        k.lineTo(b[0], b[1]);
        k.stroke();
      }
    }
  }
  texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(9, 9);
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.userData.sharedTexture = true;
  return texture;
}

// A jagged crag standing on the ground: `width` across, `height` tall.
export function crag(rnd, width, height, material) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const v = geo.attributes.position;
  const k = rnd() * 90;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i), y = v.getY(i), z = v.getZ(i);
    const n = 1 + 0.24 * Math.sin(x * 4.1 + k) * Math.sin(z * 3.7 - k) + 0.14 * Math.sin(y * 6.3 + x * 3 + k);
    v.setXYZ(i, x * n, Math.round(y * n * 5) / 5, z * n);
  }
  geo.computeVertexNormals();
  const rock = mesh(geo, material, { pos: [0, height * 0.3, 0], ink: 1.02, castShadow: true });
  rock.scale.set(width * 0.5, height * 0.7, width * 0.5);
  rock.rotation.y = rnd() * 6;
  rock.receiveShadow = true;
  return rock;
}

export const rockMaterials = () => [toonMaterial(0x5c4f58), toonMaterial(0x6d5a58), toonMaterial(0x473f4e)];

// The Pit's sky and lights are swapped for the salt night and back again.
export function createSaltMood({ scene, skyUniforms, hidden, moon, moonHalo, hemi, keyLight, rimLight, rnd }) {
  const read = () => ({
    fog: scene.fog.color.getHex(), density: scene.fog.density,
    top: skyUniforms.topColor.value.getHex(), mid: skyUniforms.midColor.value.getHex(),
    low: skyUniforms.horizonColor.value.getHex(), sun: skyUniforms.sunColor.value.getHex(),
    halo: moonHalo.material.color.getHex(),
    sky: hemi.color.getHex(), ground: hemi.groundColor.getHex(),
    key: keyLight.color.getHex(), rim: rimLight.color.getHex(),
    skyI: hemi.intensity, keyI: keyLight.intensity, rimI: rimLight.intensity,
  });
  const pit = read();
  const night = {
    fog: 0x161b2c, density: 0.014,
    top: 0x02030a, mid: 0x121831, low: 0x3a4570, sun: 0x8fa6ff,
    halo: 0x7f9cff,
    sky: 0x9db0e8, ground: 0x3a2c34,
    key: 0xd4deff, rim: 0xff8a40,
    skyI: 2.1, keyI: 3.4, rimI: 2.2, // brighter than the Pit, so dark shapes still read at night
  };
  // Far mesas in place of the Choir's spires.
  const mesas = new THREE.Group();
  const stone = new THREE.MeshBasicMaterial({ color: 0x0b0d17, fog: false });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.15;
    const r = 80 + rnd() * 22;
    const h = 5 + rnd() * 15;
    const block = new THREE.Mesh(new THREE.CylinderGeometry(4 + rnd() * 6, 8 + rnd() * 7, h, 6), stone);
    block.position.set(Math.cos(a) * r, h / 2 - 1.5, Math.sin(a) * r);
    block.rotation.y = rnd() * 3;
    mesas.add(block);
  }
  // A pale moon of its own, where the blood moon hangs.
  const disc = new THREE.Mesh(new THREE.CircleGeometry(11, 40), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, fog: false }));
  disc.position.copy(moon.position);
  disc.quaternion.copy(moon.quaternion);
  mesas.add(disc);
  mesas.visible = false;
  scene.add(mesas);

  // `theme` is a depth theme's colours; anything it leaves out stays as the Pit has it.
  return function setMood(salt, theme) {
    const m = salt ? night : { ...pit, ...theme };
    scene.fog.color.setHex(m.fog);
    scene.fog.density = m.density;
    skyUniforms.topColor.value.setHex(m.top);
    skyUniforms.midColor.value.setHex(m.mid);
    skyUniforms.horizonColor.value.setHex(m.low);
    skyUniforms.sunColor.value.setHex(m.sun);
    moon.visible = !salt;
    moonHalo.material.color.setHex(m.halo);
    hemi.color.setHex(m.sky);
    hemi.groundColor.setHex(m.ground);
    keyLight.color.setHex(m.key);
    rimLight.color.setHex(m.rim);
    hemi.intensity = m.skyI;
    keyLight.intensity = m.keyI;
    rimLight.intensity = m.rimI;
    for (const thing of hidden) thing.visible = !salt;
    mesas.visible = salt;
  };
}
