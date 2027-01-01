import * as THREE from 'three';
import { makeGlowTexture, clamp, outlineMaterial } from './render.js';
import { buildDungeon } from './dungeon.js';
import { createSaltMood } from './saltflats.js';
import { THEMES } from './themes.js';

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createMoonTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(100, 90, 10, 128, 128, 128);
  g.addColorStop(0, '#ffd8a6');
  g.addColorStop(0.45, '#f58f4f');
  g.addColorStop(0.85, '#b6452b');
  g.addColorStop(1, '#7d2a22');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(90, 28, 24, 0.34)';
  const craters = [[72, 82, 24], [150, 70, 15], [176, 132, 28], [104, 158, 21], [62, 142, 13], [138, 116, 10], [192, 90, 9], [92, 52, 9]];
  for (const [x, y, r] of craters) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.78, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(40, 12, 18, 0.75)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 119, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    const a = i * 0.9;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
    ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeFloor(root) {
  const seen = new Set();
  root.traverse((obj) => {
    if (obj.geometry && !seen.has(obj.geometry)) {
      seen.add(obj.geometry);
      if (!obj.userData.sharedGeometry) obj.geometry.dispose();
    }
    if (obj.material && obj.material !== outlineMaterial) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && m !== outlineMaterial && !seen.has(m)) {
          seen.add(m);
          if (m.map && m.map.userData.sharedTexture) { /* shared textures stay alive */ } else if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    }
  });
}

// ---------------------------------------------------------------------------
// World: sky, lights, ambience, and the currently loaded dungeon floor.
// ---------------------------------------------------------------------------
export function createWorld(scene, renderer) {
  scene.fog = new THREE.FogExp2(0x1a0c16, 0.013);

  const glowTex = makeGlowTexture();
  const rnd = seededRandom(424242);

  // --- Sky dome, blood moon, stars -----------------------------------------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x07040f) },
      midColor: { value: new THREE.Color(0x24102b) },
      horizonColor: { value: new THREE.Color(0x6b2a24) },
      sunDir: { value: new THREE.Vector3(-0.24, 0.2, -1).normalize() },
      sunColor: { value: new THREE.Color(0xff7038) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vDir = normalize(world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 midColor; uniform vec3 horizonColor; uniform vec3 sunDir; uniform vec3 sunColor;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.22, h));
        col = mix(col, topColor, smoothstep(0.12, 0.62, h));
        float glow = pow(max(dot(normalize(vDir), sunDir), 0.0), 9.0);
        col += sunColor * glow * 0.5;
        float band = pow(max(dot(normalize(vDir), sunDir), 0.0), 2.0) * 0.08;
        col += vec3(0.9, 0.35, 0.2) * band * (1.0 - smoothstep(0.05, 0.5, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), skyMat);
  scene.add(sky);

  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(15, 40),
    new THREE.MeshBasicMaterial({ map: createMoonTexture(), fog: false, transparent: true })
  );
  moon.position.set(-42, 40, -158);
  moon.lookAt(0, 8, 0);
  scene.add(moon);

  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xff6b33, transparent: true, opacity: 0.38, fog: false,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  moonHalo.position.copy(moon.position).multiplyScalar(0.98);
  moonHalo.scale.setScalar(105);
  scene.add(moonHalo);

  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  const starCol = [];
  for (let i = 0; i < 420; i++) {
    const theta = rnd() * Math.PI * 2;
    const phi = Math.acos(0.08 + rnd() * 0.9);
    const r = 185;
    starPos.push(Math.sin(phi) * Math.cos(theta) * r, Math.cos(phi) * r, Math.sin(phi) * Math.sin(theta) * r);
    const warm = 0.55 + rnd() * 0.45;
    starCol.push(warm, warm * (0.72 + rnd() * 0.2), warm * (0.62 + rnd() * 0.3));
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.Float32BufferAttribute(starCol, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 1.5, vertexColors: true, transparent: true, opacity: 0.85, fog: false, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(stars);

  // --- Far skyline: ruined spires and broken arches cut into the blood-red horizon --
  const spireDark = new THREE.MeshBasicMaterial({ color: 0x120915, fog: false });
  const spireMid = new THREE.MeshBasicMaterial({ color: 0x1c0e1f, fog: false });
  const spireWarm = new THREE.MeshBasicMaterial({ color: 0x331420, fog: false });
  const skyline = new THREE.Group();
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
    const r = 74 + rnd() * 28;
    const h = 9 + rnd() * 22;
    const base = 3.2 + rnd() * 4.2;
    const mat = i % 7 === 0 ? spireWarm : i % 2 ? spireMid : spireDark;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * r, -1.5, Math.sin(a) * r);
    g.rotation.y = rnd() * 3;
    const main = new THREE.Mesh(new THREE.CylinderGeometry(base * (0.16 + rnd() * 0.16), base, h, 5, 1), mat);
    main.position.y = h / 2;
    main.rotation.z = (rnd() - 0.5) * 0.16;
    g.add(main);
    // A broken shard or needle spire next to the main tower.
    if (i % 3 === 0) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(base * 0.42, h * (0.55 + rnd() * 0.3), 4), mat);
      shard.position.set(base * 0.8, h * 0.28, base * 0.2);
      shard.rotation.z = -0.32 - rnd() * 0.3;
      g.add(shard);
    } else if (i % 4 === 1) {
      const top = new THREE.Mesh(new THREE.ConeGeometry(base * 0.7, h * 0.42, 5), mat);
      top.position.set(0, h + h * 0.15, 0);
      top.rotation.z = (rnd() - 0.5) * 0.4;
      g.add(top);
    }
    // A few distant beacon fires glow on the tallest ruins.
    if (i % 6 === 2) {
      const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a30, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      beacon.position.set(0, h * (0.55 + rnd() * 0.3), base * 0.4);
      beacon.scale.setScalar(7 + rnd() * 5);
      g.add(beacon);
    }
    skyline.add(g);
  }
  for (let i = 0; i < 4; i++) {
    const a = 0.7 + i * 1.57 + (rnd() - 0.5) * 0.3;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(7 + rnd() * 3, 1.3, 5, 10, Math.PI), spireDark);
    arch.position.set(Math.cos(a) * 82, 1.5, Math.sin(a) * 82);
    arch.rotation.y = -a + Math.PI / 2;
    arch.scale.y = 1.1 + rnd() * 0.4;
    skyline.add(arch);
  }
  scene.add(skyline);

  // --- Lighting --------------------------------------------------------------
  const HEMI = 1.3;
  const BOSS_HEMI = 2.3; // boss arenas must stay readable while you move and aim
  const hemi = new THREE.HemisphereLight(0xa987e0, 0x4a2520, HEMI);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffcb9c, 2.9);
  keyLight.position.set(-20, 30, -14);
  keyLight.target.position.set(0, 0, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -42;
  keyLight.shadow.camera.right = 42;
  keyLight.shadow.camera.top = 42;
  keyLight.shadow.camera.bottom = -42;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 95;
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.normalBias = 0.035;
  scene.add(keyLight, keyLight.target);

  const fillLight = new THREE.DirectionalLight(0x587bff, 0.9);
  fillLight.position.set(22, 12, 20);
  scene.add(fillLight);

  // Warm rim light from behind separates silhouettes from the dark walls.
  const rimLight = new THREE.DirectionalLight(0xff7040, 1.05);
  rimLight.position.set(14, 9, -26);
  scene.add(rimLight);

  // --- Drifting embers --------------------------------------------------------
  const EMBER_COUNT = 220;
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberVel = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    emberPos[i * 3] = (rnd() - 0.5) * 56;
    emberPos[i * 3 + 1] = 0.4 + rnd() * 12;
    emberPos[i * 3 + 2] = (rnd() - 0.5) * 56;
    emberVel.push({ x: (rnd() - 0.5) * 0.35, y: 0.35 + rnd() * 0.85, z: (rnd() - 0.5) * 0.35, phase: rnd() * 10 });
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
    map: glowTex, color: 0xff8738, size: 0.26, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false,
  }));
  scene.add(embers);

  // Ground haze sprites add depth under the moon.
  const mist = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0x7b3d67, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    const a = rnd() * Math.PI * 2, r = 8 + rnd() * 22;
    s.position.set(Math.cos(a) * r, 1.2 + rnd() * 1.4, Math.sin(a) * r);
    s.scale.set(15 + rnd() * 11, 4.5 + rnd() * 3, 1);
    scene.add(s);
    mist.push({ sprite: s, x: s.position.x, z: s.position.z, phase: rnd() * 9, speed: 0.06 + rnd() * 0.08 });
  }

  const setMood = createSaltMood({
    scene, skyUniforms: skyMat.uniforms, hidden: [skyline, stars], moon, moonHalo, hemi, keyLight, rimLight, rnd: seededRandom(777),
  });
  for (const m of mist) m.tint = m.sprite.material.color.getHex();

  // --- Loaded floor state -----------------------------------------------------
  const colliders = [];
  const obstacles = [];
  const hitMeshes = [];
  let layout = null;
  let built = null;
  let detail = true; // lit floor stones: off on Low quality
  function setDetail(rich) {
    detail = rich;
    built?.setDetail(rich);
  }

  function clearFloor() {
    if (!built) return;
    scene.remove(built.group);
    disposeFloor(built.group);
    built = null;
    layout = null;
    colliders.length = 0;
    obstacles.length = 0;
    hitMeshes.length = 0;
  }

  function setFloor(nextLayout) {
    hemi.intensity = nextLayout?.kind === 'boss' ? BOSS_HEMI : HEMI;
    clearFloor();
    layout = nextLayout;
    const salt = nextLayout.land === 'salt';
    const theme = THEMES[salt ? 'ash' : nextLayout.theme] || THEMES.ash;
    setMood(salt, theme.mood);
    for (const m of mist) m.sprite.material.color.setHex(salt ? 0x5a6c9a : theme.mist ?? m.tint);
    built = buildDungeon(nextLayout, renderer);
    built.setDetail(detail);
    scene.add(built.group);
    for (const g of built.colliderGroups) colliders.push(g);
    for (const o of nextLayout.obstacles) obstacles.push(o);
    for (const m of built.hitMeshes) hitMeshes.push(m);
    for (const m of hitMeshes) m.userData.floorMesh = true;
    return built;
  }

  // Push a circle (object with x/z) out of walls and round props. Mutates pos.x / pos.z.
  function resolve(pos, radius) {
    for (let pass = 0; pass < 2; pass++) {
      for (const o of obstacles) {
        const dx = pos.x - o.x, dz = pos.z - o.z;
        const minD = radius + o.r;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2) || 0.0001;
          pos.x = o.x + (dx / d) * minD;
          pos.z = o.z + (dz / d) * minD;
        }
      }
      if (!layout) break;
      for (const b of layout.walls) {
        const cx = clamp(pos.x, b.minX, b.maxX);
        const cz = clamp(pos.z, b.minZ, b.maxZ);
        const dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          pos.x = cx + (dx / d) * radius;
          pos.z = cz + (dz / d) * radius;
        } else {
          // Centre is inside the wall box: leave by the nearest face.
          const left = pos.x - b.minX, right = b.maxX - pos.x;
          const top = pos.z - b.minZ, bottom = b.maxZ - pos.z;
          const m = Math.min(left, right, top, bottom);
          if (m === left) pos.x = b.minX - radius;
          else if (m === right) pos.x = b.maxX + radius;
          else if (m === top) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
  }

  // Take an exploded barrel out of the floor: model, collision and bullet target.
  function removeExplosive(barrel) {
    if (!built) return;
    built.group.remove(barrel.group);
    barrel.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    const post = obstacles.findIndex((o) => o.x === barrel.x && o.z === barrel.z);
    if (post >= 0) obstacles.splice(post, 1);
    for (let i = hitMeshes.length - 1; i >= 0; i--) if (hitMeshes[i].userData.barrel === barrel) hitMeshes.splice(i, 1);
  }

  function update(dt, time, focus) {
    if (built) built.update(dt, time, focus);
    const p = embers.geometry.attributes.position;
    for (let i = 0; i < EMBER_COUNT; i++) {
      const v = emberVel[i];
      let x = p.getX(i) + (v.x + Math.sin(time * 0.7 + v.phase) * 0.3) * dt;
      let y = p.getY(i) + v.y * dt;
      let z = p.getZ(i) + v.z * dt;
      if (y > 14) {
        y = 0.2;
        x = (Math.random() - 0.5) * 56;
        z = (Math.random() - 0.5) * 56;
      }
      p.setXYZ(i, x, y, z);
    }
    p.needsUpdate = true;
    for (const m of mist) {
      m.sprite.position.x = m.x + Math.sin(time * m.speed + m.phase) * 3.5;
      m.sprite.position.z = m.z + Math.cos(time * m.speed * 0.8 + m.phase) * 2.5;
    }
    moonHalo.material.opacity = 0.34 + 0.05 * Math.sin(time * 0.8);
    if (stars.material) stars.material.opacity = 0.75 + 0.1 * Math.sin(time * 1.4);
  }

  return {
    colliders, obstacles, hitMeshes, update, glowTex, keyLight, sky, moon,
    setFloor, clearFloor, setDetail, resolve, removeExplosive,
    get explosives() { return built ? built.explosives : []; },
    get layout() { return layout; },
    get built() { return built; },
    setPortalOpen(open) { if (built) built.setPortalOpen(open); },
  };
}
