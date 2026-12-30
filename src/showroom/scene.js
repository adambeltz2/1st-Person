// The graphics test room: one crypt hall built to show how good the game could look.
// Nothing here is used by the game.
import * as THREE from 'three';
import { createEnemyModel } from '../enemies.js';
import { stoneTextures, glowTexture } from './textures.js';

export const HALL = { width: 26, depth: 40, height: 11 };

export function buildScene(anisotropy) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07060a);
  scene.fog = new THREE.FogExp2(0x140d12, 0.032);
  const { width: W, depth: D, height: H } = HALL;
  const solids = []; // circles the walker cannot enter
  let seed = 11;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

  const floorTex = stoneTextures({ rows: 4, cols: 4, base: [104, 92, 84], seed: 3, anisotropy });
  const wallTex = stoneTextures({ rows: 6, cols: 3, base: [112, 96, 88], seed: 9, anisotropy });
  const material = (tex, repeatX, repeatY, extra = {}) => {
    const maps = Object.fromEntries(Object.entries(tex).map(([k, t]) => { const c = t.clone(); c.repeat.set(repeatX, repeatY); return [k, c]; }));
    return new THREE.MeshStandardMaterial({ ...maps, roughness: 1, metalness: 0.02, ...extra });
  };
  const add = (geometry, mat, x, y, z, { cast = true, receive = true } = {}) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    scene.add(mesh);
    return mesh;
  };

  add(new THREE.PlaneGeometry(W, D), material(floorTex, W / 7, D / 7), 0, 0, 0, { cast: false }).rotation.x = -Math.PI / 2;
  const sideWall = material(wallTex, D / 8, H / 8);
  const endWall = material(wallTex, W / 8, H / 8);
  add(new THREE.PlaneGeometry(D, H), sideWall, -W / 2, H / 2, 0).rotation.y = Math.PI / 2;
  add(new THREE.PlaneGeometry(D, H), sideWall, W / 2, H / 2, 0).rotation.y = -Math.PI / 2;
  add(new THREE.PlaneGeometry(W, H), endWall, 0, H / 2, -D / 2);
  add(new THREE.PlaneGeometry(W, H), endWall, 0, H / 2, D / 2).rotation.y = Math.PI;

  // Columns: a turned shaft on a stepped plinth, with arches spanning the hall.
  const stone = material(wallTex, 1.5, 2.5);
  const trim = material(floorTex, 1, 0.4, { color: 0xbfa890 });
  const profile = [[0.95, 0], [0.95, 0.35], [0.72, 0.55], [0.6, 0.9], [0.52, 3.6], [0.56, 6.4], [0.74, 6.8], [0.66, 7.1], [0.98, 7.5]].map(([r, y]) => new THREE.Vector2(r, y));
  const column = new THREE.LatheGeometry(profile, 24);
  const arch = new THREE.TorusGeometry(W / 2 - 5.5, 0.42, 10, 48, Math.PI);
  for (const z of [-14, -7, 0, 7, 14]) {
    for (const x of [-(W / 2 - 5.5), W / 2 - 5.5]) {
      add(column, stone, x, 0, z);
      add(new THREE.BoxGeometry(2.1, 0.5, 2.1), trim, x, 7.7, z);
      solids.push({ x, z, r: 1.05 });
    }
    add(arch, trim, 0, 7.9, z).scale.y = 0.42;
  }

  // Braziers with flickering fire.
  const iron = new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.42, metalness: 0.85 });
  const glow = glowTexture();
  const bowl = new THREE.LatheGeometry([[0.05, 0], [0.34, 0.02], [0.12, 0.18], [0.1, 0.95], [0.3, 1.1], [0.55, 1.35], [0.5, 1.4]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  const fires = [];
  for (const [x, z] of [[-5, -10.5], [5, -10.5], [-5, 3.5], [5, 3.5], [-11, -3.5], [11, 10.5]]) {
    add(bowl, iron, x, 0, z);
    solids.push({ x, z, r: 0.7 });
    const light = new THREE.PointLight(0xff8a35, 46, 17, 1.7);
    light.position.set(x, 2.15, z);
    light.shadow.bias = -0.004;
    light.shadow.radius = 4;
    scene.add(light);
    const flames = Array.from({ length: 5 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(i < 2 ? 0xffd08a : 0xff5a14).multiplyScalar(i < 2 ? 2.4 : 1.6), blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(s);
      return { sprite: s, phase: rnd() * 6, speed: 1.2 + rnd() };
    });
    fires.push({ x, z, light, flames, phase: rnd() * 6 });
  }

  // Cold light from a high window, the main shadow caster.
  const moon = new THREE.DirectionalLight(0x8fa8d8, 1.25);
  moon.position.set(-9, 19, 6);
  moon.shadow.camera.left = moon.shadow.camera.bottom = -24;
  moon.shadow.camera.right = moon.shadow.camera.top = 24;
  moon.shadow.camera.far = 55;
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.04;
  scene.add(moon, new THREE.HemisphereLight(0x3a4666, 0x241410, 0.55));
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 3.4, 15, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x6d86b8, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  shaft.position.set(-2.4, 6.4, -13);
  shaft.rotation.z = -0.35;
  scene.add(shaft);

  // Rubble and bone litter: many copies of a few shapes, drawn in one call each.
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), position = new THREE.Vector3(), scale = new THREE.Vector3(), euler = new THREE.Euler();
  const scatter = (geometry, mat, count, place) => {
    const mesh = new THREE.InstancedMesh(geometry, mat, count);
    for (let i = 0; i < count; i++) {
      const { x, y, z, s, sx = 1, sy = 1, rx = rnd() * 3, rz = rnd() * 3 } = place();
      mesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), rotation.setFromEuler(euler.set(rx, rnd() * 6.3, rz)), scale.set(s * sx, s * sy, s)));
    }
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  };
  const nearWall = () => {
    const side = rnd() < 0.5 ? -1 : 1;
    return { x: side * (W / 2 - Math.pow(rnd(), 2) * 4.5), z: (rnd() - 0.5) * D };
  };
  scatter(new THREE.DodecahedronGeometry(1, 1), material(wallTex, 0.6, 0.6), 520, () => { const s = 0.06 + Math.pow(rnd(), 3) * 0.55; return { ...nearWall(), y: s * 0.4, s, sy: 0.7 }; });
  const bone = new THREE.MeshStandardMaterial({ color: 0x8d7c64, roughness: 0.85 });
  // A long bone: a waisted shaft with knuckled ends.
  const longBone = new THREE.LatheGeometry([[0, -0.2], [0.042, -0.19], [0.048, -0.16], [0.018, -0.11], [0.015, 0], [0.018, 0.11], [0.044, 0.16], [0.034, 0.2], [0, 0.19]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  scatter(longBone, bone, 260, () => ({ ...(rnd() < 0.7 ? nearWall() : { x: (rnd() - 0.5) * (W - 2), z: (rnd() - 0.5) * (D - 2) }), y: 0.035, s: 0.7 + rnd() * 0.5, rx: Math.PI / 2, rz: rnd() * 6 }));
  scatter(new THREE.SphereGeometry(0.17, 20, 14), bone, 90, () => ({ ...nearWall(), y: 0.13, s: 0.8 + rnd() * 0.4, sy: 0.85 }));

  // An altar at the far end.
  add(new THREE.BoxGeometry(7, 0.4, 4), trim, 0, 0.2, -17);
  add(new THREE.BoxGeometry(5.6, 0.4, 3), trim, 0, 0.6, -17);
  add(new THREE.BoxGeometry(2.6, 1.1, 1.3), stone, 0, 1.35, -17.2);
  solids.push({ x: 0, z: -17, r: 3.2 });
  const ember = new THREE.PointLight(0xff2d18, 30, 12, 1.8);
  ember.position.set(0, 3, -16.4);
  scene.add(ember);
  add(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshStandardMaterial({ color: 0x220404, emissive: 0xff3a1e, emissiveIntensity: 3.2 }), 0, 2.5, -17.2);

  // Some of the Choir, to judge today's characters under this light.
  const enemies = [['choirman', -2.2, -11.5], ['husk', 2.6, -12.5], ['bomber', 0.4, -9], ['stalker', -3.4, -6]].map(([kind, x, z]) => {
    const { group } = createEnemyModel(kind);
    group.position.set(x, 0, z);
    group.rotation.y = Math.atan2(-x, 18 - z);
    group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(group);
    solids.push({ x, z, r: 0.8 });
    return { group, phase: rnd() * 6 };
  });

  // Drifting ash.
  const count = 700;
  const points = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) points.set([(rnd() - 0.5) * W, rnd() * H, (rnd() - 0.5) * D], i * 3);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  scene.add(new THREE.Points(dustGeometry, new THREE.PointsMaterial({ map: glow, color: 0xffb080, size: 0.05, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })));

  function update(t, dt) {
    for (const f of fires) {
      f.light.intensity = 46 + Math.sin(t * 11 + f.phase) * 5 + Math.sin(t * 27 + f.phase * 2) * 4;
      for (const fl of f.flames) {
        const k = (t * fl.speed + fl.phase) % 1;
        fl.sprite.position.set(f.x + Math.sin(k * 7 + fl.phase) * 0.14 * k, 1.4 + k * 0.95, f.z + Math.cos(k * 5 + fl.phase) * 0.14 * k);
        const size = 0.6 * (1 - k) + 0.06;
        fl.sprite.scale.set(size * 0.7, size * 1.55, 1); // tongues, not balls
      }
    }
    for (const e of enemies) e.group.position.y = Math.sin(t * 1.6 + e.phase) * 0.025;
    const p = dustGeometry.attributes.position;
    for (let i = 0; i < count; i++) {
      let y = p.getY(i) - dt * 0.12;
      if (y < 0) y += H;
      p.setY(i, y);
    }
    p.needsUpdate = true;
  }

  // Which lights cast shadows at each quality level.
  function setShadows({ size, fires: lit }) {
    const casters = [moon, ...fires.map((f) => f.light)];
    casters.forEach((light, i) => {
      const on = size > 0 && (i === 0 || i <= lit);
      light.castShadow = on;
      const want = i === 0 ? size : size / 2;
      if (on && light.shadow.mapSize.x !== want) {
        light.shadow.mapSize.set(want, want);
        light.shadow.map?.dispose();
        light.shadow.map = null;
      }
    });
    scene.traverse((o) => { if (o.material) for (const m of [o.material].flat()) m.needsUpdate = true; });
  }

  return { scene, solids, update, setShadows };
}
