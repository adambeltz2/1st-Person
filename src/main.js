import '@fontsource/bangers/latin-400.css';
import '@fontsource/rajdhani/latin-500.css';
import '@fontsource/rajdhani/latin-600.css';
import '@fontsource/rajdhani/latin-700.css';
import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createWorld } from './world.js';
import { generateLayout, floorKind, clockGrade, clockCarry, CLOCK_CARRY_CAP, CHAMPIONS, CELL, GRID, ORIGIN } from './dungeon.js';
import { generateWeapon, generateGear, RARITIES, ELEMENTS, rarityOf, elementOf, featuredLoot, RARITY_ORDER, LEGENDARIES, weaponIcon, GEAR_ORDER, GEAR_SLOTS, gearStatText, GEAR_SETS, activeSets, setText } from './loot.js';
import { buildWeaponModel, disposeModel } from './viewmodel.js';
import { createInkPass } from './grit.js';
import { createEnemyModel, preloadEnemyModels, animateEnemy, setEnemyFlash, ENEMY_INFO } from './enemies.js';
import { AudioEngine } from './audio.js';
import { mergeStatic } from './merge.js';
import { readPad, touchOnlyDevice } from './gamepad.js';
import { normalizeSettings } from './settings.js';
import { marketStock, MARKET_TIME } from './market.js';
import { parseSeed, randomSeed, dailySeed, floorSeed, betterDaily, bufferedClick, runSummary } from './run.js';
import { refreshDot } from './status.js';
import { makeSparkTexture, toonMaterial, boxMesh, cylMesh, clamp, lerp, damp, randRange, outlineMaterial } from './render.js';
import { lootCardHTML, emptyCardHTML, incomingCardHTML, menuCardHTML, gearCardHTML, emptyGearCardHTML } from './ui.js';
import { cloudReady, onCloudChange, getCloudStatus, initCloud, signInWithGoogle, signOutCloud, pushCloudSave, mergeSave, localRecordForAccount } from './cloud.js';

// The build replaces __APP_VERSION__ with the version in package.json.
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const els = {
  canvas: $('game-canvas'),
  hurtFlash: $('hurt-flash'), lowHp: $('low-hp'), hud: $('hud'),
  hudLevel: $('hud-level'), hudShieldNum: $('hud-shield-num'), hudShieldFill: $('hud-shield-fill'),
  hudHealthNum: $('hud-health-num'), hudHealthFill: $('hud-health-fill'), hudXpFill: $('hud-xp-fill'),
  hudWave: $('hud-wave'), hudWaveTotal: $('hud-wave-total'), hudObjective: $('hud-objective'),
  bossBar: $('boss-bar'), bossName: $('boss-name'), bossHp: $('boss-hp'), bossFill: $('boss-fill'), bossSub: $('boss-sub'),
  gateNote: $('gate-note'), gateSub: $('gate-sub'), minimap: $('minimap'),
  ashClock: $('ash-clock'), ashClockFill: $('ash-clock-fill'), ashClockTime: $('ash-clock-time'), ashClockLabel: $('ash-clock-label'), ashClockExtra: $('ash-clock-extra'),
  hudCredits: $('hud-credits'), hudKills: $('hud-kills'), hudBest: $('hud-best'),
  lootFeed: $('loot-feed'), enemyBars: $('enemy-bars'), floaters: $('floaters'),
  crosshair: $('crosshair'), scope: $('scope'), bomb: $('bomb-status'), reloadIndicator: $('reload-indicator'), reloadFill: $('reload-fill'),
  interactPrompt: $('interact-prompt'), waveBanner: $('wave-banner'), toast: $('toast'), ammoWarning: $('ammo-warning'),
  weaponPanel: $('weapon-panel'), weaponSlots: $('weapon-slots'), muteIndicator: $('mute-indicator'), padIndicator: $('pad-indicator'), lookNote: $('look-note'),
  seedInput: $('seed-input'), btnSeedCopy: $('btn-seed-copy'), btnDaily: $('btn-daily'), dailyBest: $('daily-best'),
  invBag: $('inv-bag'), invBagHint: $('inv-bag-hint'), invSets: $('inv-sets'),
  market: $('market'), marketItems: $('market-items'), marketCredits: $('market-credits'), btnMarketLeave: $('btn-market-leave'),
  menu: $('menu'), btnStart: $('btn-start'), btnManual: $('btn-manual'), menuVersion: $('menu-version'),
  menuLootCards: $('menu-loot-cards'), menuBestWave: $('menu-best-wave'), menuBestKills: $('menu-best-kills'), menuBestLegs: $('menu-best-legs'),
  accountBar: $('account-bar'), accountText: $('account-text'), accountBtn: $('btn-account'), accountDot: $('account-dot'), touchNote: $('touch-note'),
  pause: $('pause'), pauseSub: $('pause-sub'), pauseStats: $('pause-stats'),
  btnResume: $('btn-resume'), btnPauseInventory: $('btn-pause-inventory'), btnPauseRestart: $('btn-pause-restart'), btnPauseQuit: $('btn-pause-quit'),
  volumeSlider: $('volume-slider'), btnMuteToggle: $('btn-mute-toggle'),
  inventory: $('inventory'), invKicker: $('inv-kicker'), invTitle: $('inv-title'), invSub: $('inv-sub'),
  invStats: $('inv-stats'), invGear: $('inv-gear'), invIncoming: $('inv-incoming'), invGrid: $('inv-grid'), invActions: $('inv-actions'),
  death: $('death'), deathLine: $('death-line'), deathStats: $('death-stats'), btnRetry: $('btn-retry'), btnDeathMenu: $('btn-death-menu'),
  victory: $('victory'), victoryStats: $('victory-stats'), btnEndless: $('btn-endless'), btnVictoryMenu: $('btn-victory-menu'),
  sealed: $('sealed'), sealedLine: $('sealed-line'), sealedStats: $('sealed-stats'), btnSealedRetry: $('btn-sealed-retry'), btnSealedMenu: $('btn-sealed-menu'),
  manual: $('manual'), manualScroll: document.querySelector('#manual .manual-wrap'), btnManualClose: $('btn-manual-close'), loading: $('loading'),
};

// ---------------------------------------------------------------------------
// Renderer, camera, world
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: els.canvas, antialias: true, powerPreference: 'high-performance' });
const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, 1.75);
let pixelRatio = MAX_PIXEL_RATIO;
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.045, 460);
camera.rotation.order = 'YXZ';
scene.add(camera);
const world = createWorld(scene, renderer);

// Soft bloom makes embers, flames, runes and muzzle flashes glow without washing out the ink lines.
// The composer draws off screen, so it needs its own multisampling to smooth edges.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) }));
composer.setPixelRatio(pixelRatio);
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const inkPass = createInkPass(camera);
composer.addPass(inkPass);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.24, 0.42, 0.82);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
const glowTex = world.glowTex;
const sparkTex = makeSparkTexture();

// Flat list of solid floor meshes for bullets and line-of-sight. Rebuilt each time a new floor loads.
const worldHitMeshes = [];
function refreshWorldHitMeshes() {
  worldHitMeshes.length = 0;
  for (const m of world.hitMeshes) {
    if (m.isMesh && !m.userData.outline && m.material !== outlineMaterial) worldHitMeshes.push(m);
  }
}

// The viewmodel gets a little always-on key light so guns stay readable in dark corners.
const vmLight = new THREE.PointLight(0xffe0c4, 0.55, 3.0, 2);
vmLight.position.set(0.6, 0.38, 0.35);
camera.add(vmLight);
const vmMuzzleLight = new THREE.PointLight(0xffa04a, 0, 11, 2);
vmMuzzleLight.position.set(0.25, -0.05, -1.05);
camera.add(vmMuzzleLight);

const raycaster = new THREE.Raycaster();
const losRay = new THREE.Raycaster();
const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

// ---------------------------------------------------------------------------
// Persistence + audio
// ---------------------------------------------------------------------------
const RECORD_KEY = 'dust-and-bone-record-v1';
const SETTINGS_KEY = 'dust-and-bone-settings-v1';
const DAILY_KEY = 'dust-and-bone-daily-v1';

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* private mode */ }
}
function removeStorage(key) {
  try { localStorage.removeItem(key); } catch (err) { /* private mode */ }
}

let record = Object.assign({ bestWave: 0, totalKills: 0, legendaries: 0 }, readStorage(RECORD_KEY, {}));
const savedSettings = readStorage(SETTINGS_KEY, {});
const settings = normalizeSettings(savedSettings);
const audio = new AudioEngine();
audio.volume = settings.volume;
audio.muted = settings.muted;
audio.setLevels(settings.ambience, settings.effects);

// ---------------------------------------------------------------------------
// Shared state
// ---------------------------------------------------------------------------
const state = {
  mode: 'menu', // menu | playing | paused | inventory | dead | sealed | victory
  time: 0,
  locked: false,
  pointerFallback: false,
  prevHadLock: false,
  lockedBeforePause: false,
  wave: 0,
  seed: { seed: 0, label: '', kind: 'random' },
  waveInProgress: false,
  floorCleared: false,
  prep: false,
  lentAmmo: new Map(),
  gateOpen: false,
  layout: null,
  floorSpawns: [],
  // Arena floors: wave counter, pending spawns and the timer to the next wave.
  pit: { waves: 0, waveIndex: -1, queue: [], nextWaveTimer: 0 },
  discovered: new Set(),
  flowTimer: 0,
  victoryPending: false,
  victoryTimer: 0,
  victoryShown: false,
  kills: 0,
  credits: 0,
  run: { kills: 0, legendaryFound: 0, legendarySeen: new WeakSet(), weaponDrops: 0, gearDrops: 0, damageDealt: 0, startedAt: 0, grades: { swift: 0, steady: 0, scraped: 0 } },
  // Ash Clock: the floor timer. carryNext is spare time banked for the next floor.
  clock: { active: false, limit: 0, left: 0, base: 0, carry: 0, bonus: 0, grace: 0, grade: null, lastBell: false, sealed: false, carryNext: 0 },
  runRecorded: false,
  inventoryMode: 'manage',
  inventoryReturn: 'playing',
  pendingDrop: null,
  selectedSlot: 0,
  boss: null,
  nearestPickup: null,
  rayTargets: [],
  manualOpen: false,
};

// Gear bonuses add up here. The base human never changes: 100 health, no shield, fixed legs.
function emptyGearMods() {
  return { shield: 0, health: 0, recharge: 0, delay: 0, move: 0, sprint: 0, pickup: 0, reload: 0, swap: 0, clock: 0, luck: 0, greed: 0, effects: {} };
}

const player = {
  pos: new THREE.Vector3(0, 0, 0),
  vel: new THREE.Vector3(),
  yaw: 0, pitch: 0, strafeAmt: 0,
  radius: 0.45, height: 1.68,
  hp: 100, maxHp: 100, shield: 0, maxShield: 0,
  level: 1, xp: 0, xpNext: 70,
  weapons: [null, null, null, null], slot: 0,
  gear: { plating: null, boots: null, mask: null, sigil: null },
  bag: [], // spare gear, swapped in between fights
  gearMods: emptyGearMods(),
  windstep: { stacks: 0, timer: 0 },
  fireCooldown: 0, reloading: false, reloadTimer: 0, reloadTotal: 0,
  bloom: 0, recoilPitch: 0, recoilYaw: 0, fovKick: 0,
  bobTime: 0, stepAcc: 0, grounded: true, sprinting: false, moving: 0,
  aim: 0, // 0 = from the hip, 1 = down the sights
  meleeCooldown: 0,
  bombCooldown: 0,
  lastHurt: -20, shieldRecharging: false, swapTimer: 0,
};
const input = {
  keys: Object.create(null), fireHeld: false, fireJustPressed: false, mouseFireHeld: false,
  mode: 'kbm', pad: null, padButtons: [], padNavTimer: 0, padNavX: 0, padNavY: 0,
  wheelAcc: 0, wheelAt: 0, wheelSwitched: false,
  fireBufferedAt: -1e9,
  mouseAim: false, padAim: false,
};
const enemies = [];
const pickups = [];
const bolts = [];
const tracers = [];
let nextEnemyId = 1;
let nextPickupId = 1;
let shake = 0;
let hurtFlash = 0;
let lockTimer = null;
let bannerTimeout = null;
let toastTimeout = null;
let hitmarkTimeout = null;
let muteTimeout = null;
let lastEnemyShotSound = 0;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
}
function pickRandom(list) { return list[Math.floor(Math.random() * list.length)]; }
function randInt(min, max) { return Math.floor(min + Math.random() * (max - min + 1)); }

function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
function disposeMaterials(root) {
  root.traverse((obj) => {
    if (obj.isMesh && obj.material && obj.material !== outlineMaterial) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => { if (m !== outlineMaterial) m.dispose(); });
    } else if (obj.isSprite && obj.material) {
      obj.material.dispose();
    }
  });
}
function disposeTree(root) {
  disposeMaterials(root);
  // Cached enemy geometry and the shared pickup ring stay alive for the next spawn.
  root.traverse((obj) => { if (obj.isMesh && !obj.geometry.userData.shared) obj.geometry.dispose(); });
}

// ---------------------------------------------------------------------------
// Pooled particles
// ---------------------------------------------------------------------------
class ParticlePool {
  constructor(sceneRef, max, material) {
    this.max = max;
    this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    for (let i = 0; i < max; i++) {
      this.pos[i * 3 + 1] = -999;
      this.col[i * 3] = 0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(geo, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    sceneRef.add(this.points);
    this.data = Array.from({ length: max }, () => ({
      life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, r: 1, gc: 1, b: 1,
    }));
  }
  spawn(x, y, z, opts) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const d = this.data[i];
    d.life = d.maxLife = opts.life;
    d.vx = opts.vx; d.vy = opts.vy; d.vz = opts.vz;
    d.g = opts.g ?? -9; d.drag = opts.drag ?? 0.6;
    d.r = opts.r; d.gc = opts.g; d.b = opts.b;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.col[i * 3] = d.r; this.col[i * 3 + 1] = d.gc; this.col[i * 3 + 2] = d.b;
  }
  burst(origin, hex, count, opts = {}) {
    const c = new THREE.Color(hex);
    const speedMin = opts.speedMin ?? 1.5;
    const speedMax = opts.speedMax ?? 5;
    const lifeMin = opts.lifeMin ?? 0.25;
    const lifeMax = opts.lifeMax ?? 0.55;
    const spread = opts.spread ?? 1;
    for (let i = 0; i < count; i++) {
      const speed = randRange(speedMin, speedMax);
      let vx, vy, vz;
      if (opts.dir) {
        vx = opts.dir.x * speed + (Math.random() - 0.5) * spread * speed;
        vy = opts.dir.y * speed + (Math.random() - 0.25) * spread * speed + (opts.up ?? 0);
        vz = opts.dir.z * speed + (Math.random() - 0.5) * spread * speed;
      } else {
        const theta = Math.random() * Math.PI * 2;
        const z = Math.random() * 2 - 1;
        const rr = Math.sqrt(1 - z * z);
        vx = rr * Math.cos(theta) * speed;
        vy = Math.abs(rr * Math.sin(theta)) * speed * (opts.upBias ?? 0.6) + (opts.up ?? speed * 0.25);
        vz = rr * Math.sin(theta) * speed;
      }
      const shade = 0.75 + Math.random() * 0.5;
      this.spawn(origin.x + randRange(-0.08, 0.08), origin.y + randRange(-0.06, 0.06), origin.z + randRange(-0.08, 0.08), {
        life: randRange(lifeMin, lifeMax), vx, vy, vz, g: opts.gravity ?? -8, drag: opts.drag ?? 0.8,
        r: c.r * shade, g: c.g * shade, b: c.b * shade,
      });
    }
  }
  update(dt) {
    const p = this.pos, c = this.col;
    for (let i = 0; i < this.max; i++) {
      const d = this.data[i];
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) {
        p[i * 3 + 1] = -999;
        c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 0;
        continue;
      }
      const drag = Math.max(0, 1 - d.drag * dt);
      d.vx *= drag; d.vz *= drag; d.vy = d.vy * drag + d.g * dt;
      p[i * 3] += d.vx * dt; p[i * 3 + 1] += d.vy * dt; p[i * 3 + 2] += d.vz * dt;
      if (p[i * 3 + 1] < 0.03 && d.g < 0) { p[i * 3 + 1] = 0.03; d.vy *= -0.35; d.vx *= 0.5; d.vz *= 0.5; }
      const fade = clamp(d.life / d.maxLife, 0, 1);
      c[i * 3] = d.r * fade; c[i * 3 + 1] = d.gc * fade; c[i * 3 + 2] = d.b * fade;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
  reset() {
    for (let i = 0; i < this.max; i++) {
      this.data[i].life = 0;
      this.pos[i * 3 + 1] = -999;
      this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

const sparks = new ParticlePool(scene, 520, new THREE.PointsMaterial({
  map: sparkTex, size: 0.17, vertexColors: true, transparent: true, opacity: 1, depthWrite: false,
  blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false,
}));
const dust = new ParticlePool(scene, 360, new THREE.PointsMaterial({
  map: glowTex, size: 0.62, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false,
  blending: THREE.NormalBlending, sizeAttenuation: true, fog: false,
}));

// Hitscan streaks and lightning arcs.
function spawnTracer(start, end, hex, opts = {}) {
  const life = opts.life ?? 0.055;
  const points = [];
  if (opts.jagged && start.distanceTo(end) > 1.2) {
    const segs = 5;
    for (let i = 0; i <= segs; i++) {
      const p = new THREE.Vector3().lerpVectors(start, end, i / segs);
      if (i > 0 && i < segs) {
        p.x += randRange(-0.45, 0.45);
        p.y += randRange(-0.35, 0.35);
        p.z += randRange(-0.45, 0.45);
      }
      points.push(p);
    }
  } else {
    points.push(start.clone(), end.clone());
  }
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const opacity = opts.opacity ?? 0.85;
  const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  scene.add(line);
  tracers.push({ line, life, maxLife: life, opacity });
}
function updateTracers(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.life -= dt;
    if (t.life <= 0) {
      scene.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
      tracers.splice(i, 1);
    } else {
      t.line.material.opacity = t.opacity * (t.life / t.maxLife);
    }
  }
}
function clearTracers() {
  for (const t of tracers) {
    scene.remove(t.line);
    t.line.geometry.dispose();
    t.line.material.dispose();
  }
  tracers.length = 0;
}

// ---------------------------------------------------------------------------
// First-person viewmodel
// ---------------------------------------------------------------------------
const VM_POS = {
  pistol: [0.2, -0.155, -0.72], smg: [0.2, -0.165, -0.75], shotgun: [0.21, -0.17, -0.77],
  rifle: [0.21, -0.17, -0.77], sniper: [0.2, -0.16, -0.74],
};
const VM_SCALE = { pistol: 0.76, smg: 0.7, shotgun: 0.65, rifle: 0.64, sniper: 0.56 };
const RECOIL = { pistol: 0.014, smg: 0.0045, shotgun: 0.04, rifle: 0.007, sniper: 0.055 };
const BLOOM_PER_SHOT = { pistol: 0.22, smg: 0.13, shotgun: 0.5, rifle: 0.13, sniper: 0.7 };
// Aim down sights: how far each gun zooms and how much of its spread is left.
const AIM = {
  pistol: { zoom: 1.35, spread: 0.45 }, smg: { zoom: 1.35, spread: 0.55 }, shotgun: { zoom: 1.2, spread: 0.75 },
  rifle: { zoom: 1.6, spread: 0.4 }, sniper: { zoom: 3.6, spread: 0.15 },
};
const aimStats = () => AIM[activeWeapon()?.type] || AIM.pistol;
const wantsAim = () => (input.mouseAim || input.padAim) && !player.reloading && !!activeWeapon();
const halfTan = (deg) => Math.tan(THREE.MathUtils.degToRad(deg) / 2);
// Look speed shrinks with the view, so aiming feels the same when zoomed.
const lookScale = () => Math.min(1, halfTan(camera.fov) / halfTan(settings.fov));
const vmRoot = new THREE.Group();
camera.add(vmRoot);
vmRoot.visible = false;
const vm = { model: null, basePos: new THREE.Vector3(), kick: 0, flash: 0, swap: 0, sprintBlend: 0, strike: 0 };

function setViewmodel(weapon) {
  if (vm.model) {
    vmRoot.remove(vm.model);
    disposeModel(vm.model);
    vm.model = null;
  }
  const model = buildWeaponModel(weapon, { detail: 'high', arms: true });
  const type = weapon.type;
  const p = VM_POS[type] || VM_POS.pistol;
  vm.basePos.set(p[0], p[1], p[2]);
  model.position.copy(vm.basePos);
  model.scale.setScalar(VM_SCALE[type] || 0.88);
  const el = elementOf(weapon);
  const flashMat = new THREE.MeshBasicMaterial({
    map: sparkTex, color: weapon.element === 'none' ? 0xffc35a : new THREE.Color(el.color), transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
  });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), flashMat);
  flash.position.copy(model.userData.muzzlePos);
  flash.position.z -= 0.04;
  flash.visible = false;
  flash.renderOrder = 20;
  model.add(flash);
  model.userData.flash = flash;
  vm.model = model;
  vm.kick = 0;
  vm.flash = 0;
  vm.swap = 0;
  vmRoot.add(model);
}

function updateViewmodel(dt, t) {
  if (!vm.model) return;
  const w = activeWeapon();
  vm.kick = damp(vm.kick, 0, 14, dt);
  vm.flash = Math.max(0, vm.flash - dt);
  const flashMesh = vm.model.userData.flash;
  if (flashMesh) {
    flashMesh.visible = vm.flash > 0;
    if (vm.flash > 0) flashMesh.material.opacity = clamp(vm.flash / 0.045, 0, 1);
  }
  vmMuzzleLight.intensity = vm.flash > 0 ? 28 * (vm.flash / 0.05) : 0;
  vm.swap = damp(vm.swap, 0, 11, dt);
  vm.sprintBlend = damp(vm.sprintBlend, player.sprinting ? 1 : 0, 9, dt);
  const reloading = player.reloading;
  const rp = reloading ? clamp(player.reloadTimer / Math.max(0.01, player.reloadTotal), 0, 1) : 0;
  const reloadArc = reloading ? Math.sin(Math.PI * rp) : 0;
  const moving = player.grounded ? clamp(player.moving, 0, 1.3) : 0;
  const bobT = player.bobTime;
  const bobX = Math.sin(bobT) * 0.011 * moving * (player.sprinting ? 1.5 : 1);
  const bobY = Math.abs(Math.cos(bobT)) * 0.012 * moving * (player.sprinting ? 1.6 : 1);
  const px = vm.basePos.x + bobX + vm.sprintBlend * 0.05;
  const py = vm.basePos.y + bobY - vm.swap * 0.3 - vm.sprintBlend * 0.075 - reloadArc * 0.24;
  const pz = vm.basePos.z + vm.kick * 0.075;
  const rx = vm.kick * 0.1 - vm.sprintBlend * 0.24 + reloadArc * 0.18;
  const ry = 0.03 + vm.sprintBlend * 0.42 + reloadArc * 0.26;
  const rz = reloadArc * 0.42 + vm.sprintBlend * 0.18 + Math.sin(bobT * 0.5) * 0.012 * moving;
  const a = player.aim;
  const still = 1 - a * 0.8;
  vm.model.position.set(
    THREE.MathUtils.lerp(px, bobX * 0.2, a),
    THREE.MathUtils.lerp(py, vm.basePos.y - 0.015 + bobY * 0.2 - vm.swap * 0.3 - reloadArc * 0.24, a),
    pz);
  vm.model.rotation.set(rx, ry * still, rz * still);
  // A strike throws the gun forward and across, then pulls it back.
  vm.strike = Math.max(0, vm.strike - dt);
  if (vm.strike > 0) {
    const s = Math.sin(Math.PI * (1 - vm.strike / MELEE_SWING));
    vm.model.position.x -= s * 0.16;
    vm.model.position.z -= s * 0.22;
    vm.model.rotation.y += s * 0.75;
    vm.model.rotation.x -= s * 0.2;
  }
  // The gun hangs off the camera, so undo the zoom to keep it the same size on screen.
  const k = lookScale();
  vmRoot.scale.set(k, k, 1);
  const scoped = !!w && w.type === 'sniper' && a > 0.7;
  vm.model.visible = !scoped;
  els.scope.classList.toggle('show', scoped);
  if (w && w.type === 'sniper' && reloadArc > 0) vm.model.position.z -= reloadArc * 0.04;
}

// ---------------------------------------------------------------------------
// HUD helpers: banners, toasts, floaters, loot feed, hit markers
// ---------------------------------------------------------------------------
function showBanner(kicker, title, sub, duration = 2600, isBoss = false) {
  els.waveBanner.innerHTML = `<div class="wb-kicker">${kicker}</div><div class="wb-title">${title}</div><div class="wb-sub">${sub || ''}</div>`;
  els.waveBanner.classList.toggle('boss', !!isBoss);
  els.waveBanner.classList.add('show');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => els.waveBanner.classList.remove('show'), duration);
}
function showToast(text, duration = 1900) {
  els.toast.textContent = text;
  els.toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => els.toast.classList.remove('show'), duration);
}
function spawnFloater(worldPos, text, className = '') {
  tmpV2.copy(worldPos).project(camera);
  if (tmpV2.z > 1 || tmpV2.z < -1 || Math.abs(tmpV2.x) > 1.15 || Math.abs(tmpV2.y) > 1.25) return;
  const x = (tmpV2.x * 0.5 + 0.5) * window.innerWidth + randRange(-16, 16);
  const y = (-tmpV2.y * 0.5 + 0.5) * window.innerHeight + randRange(-6, 6);
  const el = document.createElement('div');
  el.className = `floater ${className}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  els.floaters.appendChild(el);
  setTimeout(() => el.remove(), 900);
}
function spawnFloaterAtPlayer(text, className = '') {
  const p = new THREE.Vector3(player.pos.x - Math.sin(player.yaw) * 2.2, player.pos.y + 1.3, player.pos.z - Math.cos(player.yaw) * 2.2);
  spawnFloater(p, text, className);
}
function triggerHitmarker(kill = false, crit = false) {
  els.crosshair.classList.remove('hit', 'crit', 'kill');
  void els.crosshair.offsetWidth;
  els.crosshair.classList.add('hit');
  if (crit) els.crosshair.classList.add('crit');
  if (kill) els.crosshair.classList.add('kill');
  clearTimeout(hitmarkTimeout);
  hitmarkTimeout = setTimeout(() => els.crosshair.classList.remove('hit', 'crit', 'kill'), kill ? 230 : crit ? 170 : 120);
}
function addLootFeed(w) {
  const rc = rarityOf(w);
  const row = document.createElement('div');
  row.className = `feed-item ${w.rarity === 'legendary' ? 'legendary' : ''}`;
  row.style.setProperty('--rc', rc.color);
  row.innerHTML = `<span class="feed-rarity">${rc.label}</span><span class="feed-name">${w.name} · ${w.typeName} · Lv ${w.level}</span>`;
  els.lootFeed.prepend(row);
  while (els.lootFeed.children.length > 5) els.lootFeed.lastElementChild.remove();
  setTimeout(() => { row.classList.add('leaving'); setTimeout(() => row.remove(), 420); }, 6000);
}

function updateVitalsHud() {
  els.hudLevel.textContent = player.level;
  els.hudShieldNum.textContent = player.maxShield > 0 ? `${Math.ceil(player.shield)} / ${player.maxShield}` : '— / —';
  els.hudShieldFill.style.width = player.maxShield > 0 ? `${clamp((player.shield / player.maxShield) * 100, 0, 100)}%` : '0%';
  els.hudHealthNum.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
  const hpPct = clamp((player.hp / player.maxHp) * 100, 0, 100);
  els.hudHealthFill.style.width = `${hpPct}%`;
  els.hudHealthFill.classList.toggle('low', hpPct < 30);
  els.hudXpFill.style.width = `${clamp((player.xp / player.xpNext) * 100, 0, 100)}%`;
}

function updateCreditsHud() {
  els.hudCredits.textContent = state.credits;
}
function updateKillsHud() {
  els.hudKills.textContent = state.run.kills;
}

function updateHudWeapons() {
  const w = activeWeapon();
  if (w) {
    const rc = rarityOf(w);
    const el = elementOf(w);
    els.weaponPanel.style.setProperty('--rc', rc.color);
    els.weaponPanel.style.setProperty('--ec', el.color);
    const low = !w.infinite && w.mag <= Math.max(1, Math.ceil(w.stats.mag * 0.25));
    const nameLen = w.name.length;
    const nameSize = nameLen > 25 ? 14 : nameLen > 21 ? 16 : nameLen > 17 ? 19 : nameLen > 13 ? 22 : 25;
    els.weaponPanel.innerHTML = `
      <div class="wp-top"><span class="wp-rarity">${rc.label} · ${w.element === 'none' ? 'KINETIC' : el.label.toUpperCase()}</span><span class="wp-level">LV ${w.level}</span></div>
      <div class="wp-main">
        <div class="wp-icon">${weaponIconMarkup(w)}</div>
        <div class="wp-info">
          <div class="wp-name" style="font-size:${nameSize}px">${w.name}</div>
          <div class="wp-type">${w.manufacturer} · ${w.typeName}</div>
          <div class="wp-tags"><span class="tag">${w.auto ? 'Auto' : 'Semi'}</span>${w.element !== 'none' ? `<span class="tag elem" style="--ec:${el.color}">${el.label}</span>` : ''}${w.legendary ? '<span class="tag legend">Legendary</span>' : ''}</div>
        </div>
      </div>
      <div class="wp-ammo">
        <span class="wp-ammo-label">${w.infinite ? 'AMMO' : 'MAG / RESERVE'}</span>
        <span class="wp-mag ${low ? 'low' : ''}">${w.infinite ? '∞' : w.mag}</span>
        ${w.infinite ? '' : `<span class="wp-reserve">/ ${w.reserve}</span>`}
      </div>
      ${w.legendary ? `<div class="wp-effect">“${w.redText}” — ${w.desc}</div>` : ''}`;
  } else {
    els.weaponPanel.style.setProperty('--rc', '#5d4e55');
    els.weaponPanel.innerHTML = `<div class="wp-top"><span class="wp-rarity">UNARMED</span><span class="wp-level">—</span></div><div class="wp-name">NO WEAPON</div><div class="wp-type">Open the Field Arsenal with Tab to equip a gun.</div>`;
  }
  els.weaponSlots.innerHTML = player.weapons.map((slotW, i) => {
    if (!slotW) {
      return `<div class="wslot empty"><span class="wslot-num">${i + 1}</span>EMPTY</div>`;
    }
    const rc = rarityOf(slotW).color;
    return `<div class="wslot ${i === player.slot ? 'active' : ''}" style="--rc:${rc}" title="${slotW.name}"><span class="wslot-num">${i + 1}</span>${weaponIconMarkup(slotW)}<span class="wslot-ammo">${slotW.infinite ? '∞' : slotW.mag}</span></div>`;
  }).join('');
  els.crosshair.classList.toggle('no-weapon', !w);
}

const weaponIconMarkup = weaponIcon;

function updateEnemyBars() {
  camera.updateMatrixWorld(true);
  for (const e of enemies) {
    if (!e.barEl) continue;
    if (e.dead || e.spawning || e.barVisibleTimer <= 0) {
      e.barEl.classList.remove('show');
      continue;
    }
    tmpV1.set(e.x, e.y + e.height + 0.18, e.z).project(camera);
    if (tmpV1.z > 1 || tmpV1.z < -1 || Math.abs(tmpV1.x) > 1.14 || Math.abs(tmpV1.y) > 1.2) {
      e.barEl.classList.remove('show');
      continue;
    }
    const x = (tmpV1.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-tmpV1.y * 0.5 + 0.5) * window.innerHeight;
    e.barEl.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    e.barEl.classList.add('show');
    e.barFill.style.width = `${clamp((e.hp / e.maxHp) * 100, 0, 100)}%`;
    let status = '';
    const st = e.status;
    if (st.burn.time > 0) status += '<span style="color:#ff8a48">BURNING</span> ';
    if (st.corrode.time > 0) status += '<span style="color:#b6f04e">CORRODED</span> ';
    if (e.slowTimer > 0) status += '<span style="color:#bdf2ff">FROZEN</span>';
    if (e.barStatus.dataset.text !== status) {
      e.barStatus.innerHTML = status;
      e.barStatus.dataset.text = status;
    }
  }
}

// ---------------------------------------------------------------------------
// Loot drops: beams, physical pickups, auto-collected health and ammo
// ---------------------------------------------------------------------------
function createBeamTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 128;
  const ctx = c.getContext('2d');
  // Canvas top is the top of the beam in Three's cylinder UVs after the default Y flip.
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.07)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0.95)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 128);
  ctx.globalCompositeOperation = 'lighter';
  for (const x of [5, 13, 22, 27]) {
    const s = ctx.createLinearGradient(0, 20, 0, 128);
    s.addColorStop(0, 'rgba(255,255,255,0)');
    s.addColorStop(1, 'rgba(255,255,255,0.35)');
    ctx.fillStyle = s;
    ctx.fillRect(x, 20, 2, 108);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const beamTexture = createBeamTexture();
const ringGeo = new THREE.RingGeometry(0.5, 0.72, 30);
ringGeo.userData.shared = true;
const PICKUP_SCALE = { pistol: 0.64, smg: 0.56, shotgun: 0.48, rifle: 0.48, sniper: 0.36 };
const PICKUP_CENTER = { pistol: 0.2, smg: 0.32, shotgun: 0.5, rifle: 0.42, sniper: 0.72 };
const BEAM_HEIGHTS = { common: 4.2, uncommon: 5.0, rare: 6.2, epic: 7.6, legendary: 11.5 };

function spawnWeaponPickup(w, x, z, opts = {}) {
  const { arc = true, silent = false } = opts;
  const rc = rarityOf(w);
  const isLeg = w.rarity === 'legendary';

  const group = new THREE.Group();
  const holder = new THREE.Group();
  group.add(holder);
  const model = buildWeaponModel(w, { detail: 'low' });
  model.scale.setScalar(PICKUP_SCALE[w.type] || 0.5);
  model.position.z = PICKUP_CENTER[w.type] || 0.4;
  model.rotation.z = 0.12;
  mergeStatic(model);
  holder.add(model);

  const beamH = BEAM_HEIGHTS[w.rarity] || 4.5;
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTexture, color: new THREE.Color(rc.color), transparent: true, opacity: isLeg ? 0.7 : 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(isLeg ? 0.3 : 0.2, isLeg ? 0.42 : 0.3, beamH, 10, 1, true), beamMat);
  beam.position.y = beamH / 2;
  group.add(beam);

  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(rc.color), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  ring.scale.setScalar(isLeg ? 1.55 : 1);
  group.add(ring);

  const glowSpr = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: new THREE.Color(rc.color), transparent: true, opacity: isLeg ? 0.42 : 0.24,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  glowSpr.position.y = 0.55;
  glowSpr.scale.setScalar(isLeg ? 4.6 : 2.6);
  group.add(glowSpr);

  group.position.set(x, arc ? 0.8 : 0, z);
  scene.add(group);
  const p = {
    id: nextPickupId++, kind: 'weapon', manual: !!opts.manual, weapon: w, group, holder, beam, ring, ringMat, glowSpr, beamMat, ringGeo,
    x, z, y: arc ? 0.8 : 0, vx: arc ? randRange(-2.4, 2.4) : 0, vy: arc ? randRange(4.6, 6.2) : 0, vz: arc ? randRange(-2.4, 2.4) : 0,
    settled: !arc, age: 0, phase: Math.random() * Math.PI * 2,
  };
  pickups.push(p);
  state.run.weaponDrops++;
  if (!silent) {
    addLootFeed(w);
    if (isLeg) audio.legendaryDrop();
  }
  return p;
}

// Loot on the floor keeps its own colours: ground soot is for level geometry only.
function lootMaterial(color, options = {}) {
  return toonMaterial(color, { ...options, soot: false });
}

function spawnGearPickup(g, x, z, opts = {}) {
  const { arc = true, silent = false } = opts;
  const rc = rarityOf(g);
  const isLeg = g.rarity === 'legendary';
  const group = new THREE.Group();
  const holder = new THREE.Group();
  group.add(holder);
  const bodyMat = lootMaterial(0x3a333d);
  const trimMat = lootMaterial(0x6b5c70);
  const gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(rc.color), fog: false });
  if (g.slot === 'plating') {
    holder.add(boxMesh(0.62, 0.72, 0.26, bodyMat, { ink: 1.07, castShadow: true }));
    holder.add(boxMesh(0.72, 0.16, 0.32, trimMat, { pos: [0, 0.36, 0], ink: 1.07 }));
    holder.add(boxMesh(0.2, 0.2, 0.3, gemMat, { pos: [0, 0.02, 0.02], ink: false }));
  } else if (g.slot === 'boots') {
    holder.add(boxMesh(0.28, 0.5, 0.3, bodyMat, { pos: [-0.22, 0.02, 0], ink: 1.07, castShadow: true }));
    holder.add(boxMesh(0.28, 0.5, 0.3, bodyMat, { pos: [0.22, 0.02, 0], ink: 1.07, castShadow: true }));
    holder.add(boxMesh(0.44, 0.14, 0.52, trimMat, { pos: [-0.22, -0.26, 0.08], ink: 1.07 }));
    holder.add(boxMesh(0.44, 0.14, 0.52, trimMat, { pos: [0.22, -0.26, 0.08], ink: 1.07 }));
    holder.add(boxMesh(0.16, 0.12, 0.32, gemMat, { pos: [0, 0.12, 0], ink: false }));
  } else if (g.slot === 'mask') {
    holder.add(boxMesh(0.56, 0.62, 0.34, bodyMat, { ink: 1.07, castShadow: true }));
    holder.add(boxMesh(0.46, 0.12, 0.38, gemMat, { pos: [0, 0.12, 0.02], ink: false }));
    holder.add(boxMesh(0.62, 0.12, 0.4, trimMat, { pos: [0, 0.32, 0], ink: 1.07 }));
  } else {
    holder.add(boxMesh(0.46, 0.46, 0.12, bodyMat, { rot: [0, 0.6, Math.PI / 4], ink: 1.07, castShadow: true }));
    holder.add(boxMesh(0.22, 0.22, 0.18, gemMat, { rot: [0, 0.6, Math.PI / 4], ink: false }));
  }

  const beamH = BEAM_HEIGHTS[g.rarity] || 4.5;
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTexture, color: new THREE.Color(rc.color), transparent: true, opacity: isLeg ? 0.7 : 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(isLeg ? 0.3 : 0.2, isLeg ? 0.42 : 0.3, beamH, 10, 1, true), beamMat);
  beam.position.y = beamH / 2;
  group.add(beam);

  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(rc.color), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  ring.scale.setScalar(isLeg ? 1.55 : 1);
  group.add(ring);

  const glowSpr = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: new THREE.Color(rc.color), transparent: true, opacity: isLeg ? 0.42 : 0.24,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  glowSpr.position.y = 0.55;
  glowSpr.scale.setScalar(isLeg ? 4.6 : 2.6);
  group.add(glowSpr);

  group.position.set(x, arc ? 0.8 : 0, z);
  scene.add(group);
  const p = {
    id: nextPickupId++, kind: 'gear', manual: !!opts.manual, gear: g, weapon: null, group, holder, beam, ring, ringMat, glowSpr, beamMat, ringGeo,
    x, z, y: arc ? 0.8 : 0, vx: arc ? randRange(-2.4, 2.4) : 0, vy: arc ? randRange(4.6, 6.2) : 0, vz: arc ? randRange(-2.4, 2.4) : 0,
    settled: !arc, age: 0, phase: Math.random() * Math.PI * 2,
  };
  pickups.push(p);
  state.run.gearDrops++;
  if (!silent) {
    showToast(`${RARITIES[g.rarity].label} ${GEAR_SLOTS[g.slot].label} DROPPED — ${g.name}`, 1700);
    if (isLeg) audio.legendaryDrop();
  }
  return p;
}

function spawnPickup(kind, x, z, opts = {}) {
  const { arc = true } = opts;
  const isHealth = kind === 'health';
  const color = isHealth ? '#ff5f70' : '#ffd23f';
  const group = new THREE.Group();
  const holder = new THREE.Group();
  group.add(holder);
  if (isHealth) {
    holder.add(boxMesh(0.64, 0.42, 0.48, lootMaterial(0xebe1cf), { ink: 1.07, castShadow: true }));
    holder.add(boxMesh(0.36, 0.11, 0.05, lootMaterial(0xe3373f), { pos: [0, 0, 0.25], ink: 1.1 }));
    holder.add(boxMesh(0.11, 0.36, 0.05, lootMaterial(0xe3373f), { pos: [0, 0, 0.25], ink: 1.1 }));
    holder.add(boxMesh(0.36, 0.04, 0.11, lootMaterial(0xe3373f), { pos: [0, 0.22, 0], ink: 1.1 }));
    holder.add(boxMesh(0.11, 0.04, 0.36, lootMaterial(0xe3373f), { pos: [0, 0.22, 0], ink: 1.1 }));
    holder.add(boxMesh(0.66, 0.1, 0.5, lootMaterial(0x3c333d), { pos: [0, -0.17, 0], ink: 1.07 }));
    holder.add(boxMesh(0.28, 0.08, 0.1, lootMaterial(0x3c333d), { pos: [0, 0.26, 0], ink: 1.08 }));
  } else {
    holder.add(boxMesh(0.68, 0.42, 0.5, lootMaterial(0x82742f), { ink: 1.07, castShadow: true }));
    holder.add(boxMesh(0.7, 0.09, 0.52, lootMaterial(0x403a45), { pos: [0, 0.13, 0], ink: 1.07 }));
    holder.add(boxMesh(0.7, 0.09, 0.52, lootMaterial(0x403a45), { pos: [0, -0.13, 0], ink: 1.07 }));
    holder.add(boxMesh(0.3, 0.16, 0.05, lootMaterial(0xd9b23c), { pos: [0, 0, 0.26], ink: 1.1 }));
    for (let i = 0; i < 3; i++) {
      holder.add(cylMesh(0.05, 0.05, 0.26, lootMaterial(0xe0b94a), { pos: [-0.17 + i * 0.17, 0.31, 0], rot: [0, 0, 0.25], segments: 6, ink: 1.1 }));
    }
  }
  // A small colored core makes both kits readable from a distance.
  holder.add(boxMesh(0.16, 0.16, 0.54, new THREE.MeshBasicMaterial({ color: new THREE.Color(color), fog: false }), { pos: [0, -0.02, 0.0], ink: false }));

  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTexture, color: new THREE.Color(color), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 3.4, 8, 1, true), beamMat);
  beam.position.y = 1.7;
  group.add(beam);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);
  const glowSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color), transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glowSpr.position.y = 0.5;
  glowSpr.scale.setScalar(2.8);
  group.add(glowSpr);

  group.position.set(x, arc ? 0.6 : 0, z);
  scene.add(group);
  const p = {
    id: nextPickupId++, kind, weapon: null, group, holder, beam, ring, ringMat, glowSpr, beamMat, ringGeo,
    x, z, y: arc ? 0.6 : 0, vx: arc ? randRange(-1.8, 1.8) : 0, vy: arc ? randRange(3.8, 5.2) : 0, vz: arc ? randRange(-1.8, 1.8) : 0,
    settled: !arc, age: 0, phase: Math.random() * Math.PI * 2,
  };
  pickups.push(p);
  return p;
}

// --- The Ash Market --------------------------------------------------------
// A stall opens near the rune gate once a floor is cleared. Using it is optional.
function spawnMarketStall(layout, spot) {
  const portal = layout.portal;
  const spots = [
    [portal.x - portal.dx * 1.4 + portal.dz * 3.0, portal.z - portal.dz * 1.4 - portal.dx * 3.0],
    [portal.x - portal.dx * 3.4 + portal.dz * 2.0, portal.z - portal.dz * 3.4 - portal.dx * 2.0],
    [layout.exit.x - 2.4, layout.exit.z],
  ];
  const [x, z] = spot || spots.find(([sx, sz]) => layout.floorAt(...layout.cellOf(sx, sz))) || spots[2];
  const group = new THREE.Group();
  const wood = toonMaterial(0x6b422c), cloth = toonMaterial(0x8e2430), gold = toonMaterial(0xd9a43c);
  group.add(boxMesh(1.7, 0.85, 0.7, wood, { pos: [0, 0.43, 0], ink: 1.05, castShadow: true }));
  group.add(boxMesh(1.85, 0.1, 0.84, gold, { pos: [0, 0.9, 0], ink: 1.04 }));
  for (const side of [-0.8, 0.8]) group.add(boxMesh(0.1, 1.5, 0.1, wood, { pos: [side, 1.65, -0.25], ink: 1.15 }));
  group.add(boxMesh(2.0, 0.16, 1.0, cloth, { pos: [0, 2.45, 0], rot: [0.22, 0, 0], ink: 1.05 }));
  group.add(boxMesh(0.22, 0.28, 0.22, new THREE.MeshBasicMaterial({ color: 0xffc24a, fog: false }), { pos: [0.55, 1.12, 0], ink: 1.14 }));
  for (const [dx, h] of [[-0.5, 0.26], [-0.15, 0.18], [0.15, 0.32]]) group.add(boxMesh(0.24, h, 0.24, gold, { pos: [dx, 0.95 + h / 2, 0], ink: 1.1 }));
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z);
  scene.add(group);
  const stock = marketStock(state.wave, player.gearMods.effects.toll ? 0.3 : 0);
  pickups.push({ id: nextPickupId++, kind: 'market', group, x, z, y: 0, settled: true, age: 0, stock, sold: new Set() });
}

function openMarket(stall) {
  if (state.mode !== 'playing') return;
  state.mode = 'market';
  state.stall = stall;
  releaseControls();
  renderMarket();
  els.market.classList.remove('hidden');
  ensurePadFocus(true);
  audio.ui();
}

function renderMarket() {
  const stall = state.stall;
  els.marketCredits.textContent = `$${state.credits}`;
  els.marketItems.innerHTML = stall.stock.map((item) => {
    const sold = stall.sold.has(item.id);
    const full = item.id === 'heal' && player.hp >= player.maxHp;
    const note = sold ? 'SOLD' : full ? 'HEALTH FULL' : `$${item.price}`;
    const disabled = sold || full || state.credits < item.price;
    return `<button class="btn btn-ghost market-item" type="button" data-item="${item.id}"${disabled ? ' disabled' : ''}><span class="mi-name">${item.name}</span><span class="mi-desc">${item.desc}</span><b>${note}</b></button>`;
  }).join('');
}

function buyMarketItem(id) {
  const stall = state.stall;
  const item = stall?.stock.find((i) => i.id === id);
  if (state.mode !== 'market' || !item || stall.sold.has(id) || state.credits < item.price) return;
  if (id === 'heal' && player.hp >= player.maxHp) return;
  stall.sold.add(id);
  state.credits -= item.price;
  state.run.creditsSpent = (state.run.creditsSpent || 0) + item.price;
  updateCreditsHud();
  const luck = 1 + (player.gearMods.luck || 0);
  // Guns and gear drop on the player's side of the counter.
  const x = stall.x + (player.pos.x - stall.x) * 0.55, z = stall.z + (player.pos.z - stall.z) * 0.55;
  if (id === 'heal') { player.hp = player.maxHp; updateVitalsHud(); audio.heal(); }
  else if (id === 'time') { state.boughtTime = MARKET_TIME; audio.clockChime('steady'); }
  else if (id === 'gear') spawnGearPickup(generateGear({ level: lootLevel() + 1, minRarity: 'rare', luck }), x, z, { arc: false });
  else if (id === 'gun') spawnWeaponPickup(generateWeapon({ level: lootLevel() + 1, minRarity: 'rare', luck }), x, z, { arc: false });
  audio.coin();
  renderMarket();
  ensurePadFocus();
}

function closeMarket() {
  if (state.mode !== 'market') return;
  els.market.classList.add('hidden');
  state.stall = null;
  state.mode = 'playing';
  state.fireGuardUntil = state.time + 0.25;
  clearKeys();
  audio.ui();
  requestLock();
}

function removePickupAt(p) {
  const idx = pickups.indexOf(p);
  if (idx >= 0) pickups.splice(idx, 1);
  scene.remove(p.group);
  disposeTree(p.group);
  if (state.nearestPickup === p) state.nearestPickup = null;
}

function collectPickup(p) {
  if (p.kind === 'health') {
    if (player.hp >= player.maxHp) return;
    const before = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + 34);
    audio.heal();
    spawnFloaterAtPlayer(`+${Math.ceil(player.hp - before)} HEALTH`, 'heal');
    updateVitalsHud();
    removePickupAt(p);
  } else if (p.kind === 'ammo') {
    let added = 0;
    for (const w of player.weapons) {
      if (!w || w.infinite) continue;
      const add = Math.ceil(w.reserveMax * 0.34);
      const before = w.reserve;
      w.reserve = Math.min(w.reserveMax, w.reserve + add);
      added += w.reserve - before;
    }
    if (!added) return;
    audio.coin();
    audio.reloadDone();
    spawnFloaterAtPlayer('+AMMO', 'info');
    showToast('Ammo restocked for every gun.', 1200);
    updateHudWeapons();
    removePickupAt(p);
  }
}

function updateInteractPrompt(nearest) {
  const gearHere = nearest && nearest.kind === 'gear' ? nearest.gear : null;
  const key = nearest ? `${nearest.id}:${state.waveInProgress}:${gearHere ? (player.gear[gearHere.slot] ? player.gear[gearHere.slot].id : 'none') : ownedCount()}` : 'none';
  if (state.promptKey === key) return;
  state.promptKey = key;
  if (!nearest) {
    els.interactPrompt.classList.add('hidden');
    return;
  }
  if (nearest.kind === 'market') {
    els.interactPrompt.style.setProperty('--rc', '#ffc24a');
    els.interactPrompt.innerHTML = '<kbd>E</kbd><div class="ip-body"><div class="ip-top"><span class="ip-rarity">OPTIONAL</span></div><div class="ip-name">Ash Market</div></div><span class="ip-hint">TRADE</span>';
    els.interactPrompt.classList.remove('hidden');
    return;
  }
  if (nearest.kind === 'chest') {
    const live = state.waveInProgress;
    els.interactPrompt.style.setProperty('--rc', '#c04bff');
    els.interactPrompt.innerHTML = `${live ? '<kbd>E</kbd>' : ''}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">${live ? 'OPTIONAL · THE CLOCK KEEPS RUNNING' : 'THE CURSE HAS FADED'}</span></div><div class="ip-name">Cursed Chest</div><div class="ip-gear">${live ? `Wakes ${nearest.guards.length} enemies · drops a rare gun and rare gear` : 'Open it before the floor is cleared'}</div></div><span class="ip-hint">${live ? 'OPEN' : 'SEALED'}</span>`;
    els.interactPrompt.classList.remove('hidden');
    return;
  }
  if (nearest.kind === 'bench') {
    els.interactPrompt.style.setProperty('--rc', '#ffc24a');
    els.interactPrompt.innerHTML = '<kbd>E</kbd><div class="ip-body"><div class="ip-top"><span class="ip-rarity">COMPARE AND EQUIP</span></div><div class="ip-name">Arsenal Bench</div></div><span class="ip-hint">OPEN</span>';
    els.interactPrompt.classList.remove('hidden');
    return;
  }
  if (nearest.kind === 'gear') {
    const g = nearest.gear;
    const grc = rarityOf(g);
    const info = GEAR_SLOTS[g.slot];
    const has = !!player.gear[g.slot];
    const lines = info.statKeys.filter((k) => g.stats[k]).slice(0, 3).map((k) => gearStatText(k, g.stats[k])).join(' · ');
    els.interactPrompt.style.setProperty('--rc', grc.color);
    els.interactPrompt.innerHTML = `<kbd>E</kbd><div class="ip-body"><div class="ip-top"><span class="ip-rarity">${grc.label} ${info.label}</span><span class="ip-meta">LV ${g.level}${g.legendary ? ' · RED TEXT' : ''}</span></div><div class="ip-name">${g.name}</div>${lines ? `<div class="ip-gear">${lines}${g.set ? ` · ${GEAR_SETS[g.set].name} set` : ''}</div>` : ''}</div><span class="ip-hint">${has ? 'SWAP' : 'WEAR'}</span>`;
    els.interactPrompt.classList.remove('hidden');
    return;
  }
  const w = nearest.weapon;
  const rc = rarityOf(w);
  const el = elementOf(w);
  els.interactPrompt.style.setProperty('--rc', rc.color);
  els.interactPrompt.innerHTML = `<kbd>E</kbd><div class="ip-body"><div class="ip-top"><span class="ip-rarity">${rc.label} ${w.typeName.toUpperCase()}</span><span class="ip-meta">LV ${w.level}${w.element !== 'none' ? ` · ${el.label}` : ''}${w.legendary ? ' · RED TEXT' : ''}</span></div><div class="ip-name">${w.name}</div></div><span class="ip-hint">${ownedCount() >= 4 ? 'SWAP' : 'PICK UP'}</span>`;
  els.interactPrompt.classList.remove('hidden');
}

function updatePickups(dt, t) {
  let nearest = null;
  let nearestD = Infinity;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.age += dt;
    if (p.kind === 'chest') {
      p.seal.rotation.z += dt;
      const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
      if (state.mode === 'playing' && !p.opened && d < 2.6 && d < nearestD) { nearestD = d; nearest = p; }
      continue;
    }
    if (p.kind === 'market' || p.kind === 'bench') {
      const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
      if (state.mode === 'playing' && d < 2.8 && d < nearestD) { nearestD = d; nearest = p; }
      continue;
    }
    if (!p.settled) {
      p.vy -= 14 * dt;
      p.y += p.vy * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      // Bounce loot off walls and props.
      const beforeX = p.x, beforeZ = p.z;
      world.resolve(p, 0.4);
      if (Math.abs(p.x - beforeX) + Math.abs(p.z - beforeZ) > 0.0001) {
        p.vx *= -0.3; p.vz *= -0.3;
        if (p.y > 0.05) { p.vy = Math.abs(p.vy) * 0.3 + 0.5; }
      }
      if (p.y <= 0) {
        if (p.vy < -2.2) { p.y = 0; p.vy *= -0.32; p.vx *= 0.5; p.vz *= 0.5; }
        else { p.y = 0; p.vy = 0; p.vx = 0; p.vz = 0; p.settled = true; }
      }
    }
    const pd = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
    if (p.kind === 'weapon' || p.kind === 'gear') {
      const isLeg = (p.kind === 'weapon' ? p.weapon : p.gear).rarity === 'legendary';
      p.holder.position.y = 1.02 + Math.sin(p.age * 2.2 + p.phase) * 0.09;
      p.holder.rotation.y = p.age * 1.15 + p.phase;
      p.beam.rotation.y = p.age * 0.45;
      p.ring.rotation.z = p.age * 0.35;
      const pulse = 1 + Math.sin(p.age * 3 + p.phase) * 0.07;
      p.ring.scale.setScalar((isLeg ? 1.55 : 1) * pulse);
      p.ringMat.opacity = 0.68 + 0.25 * Math.sin(p.age * 3 + p.phase);
      // Additive beams bloom hard up close. Fade them out as the player walks in to read the drop.
      const proximity = 0.07 + 0.93 * Math.pow(clamp((pd - 1.7) / 4.3, 0, 1), 1.2);
      p.beamMat.opacity = (isLeg ? 0.7 : 0.6) * proximity * (0.92 + 0.08 * Math.sin(p.age * 2.6 + p.phase));
      p.glowSpr.material.opacity = (isLeg ? 0.42 : 0.24) * (0.25 + 0.75 * clamp((pd - 1.2) / 4, 0, 1));
    } else {
      p.holder.position.y = 0.3 + Math.sin(p.age * 2.6 + p.phase) * 0.08;
      p.holder.rotation.y = p.age * 0.9 + p.phase;
      p.beam.rotation.y = p.age * 0.35;
      p.ring.rotation.z = -p.age * 0.3;
      p.ring.scale.setScalar(1 + Math.sin(p.age * 3 + p.phase) * 0.07);
      p.beamMat.opacity = 0.45 + 0.12 * Math.sin(p.age * 2.4 + p.phase);
    }
    p.group.position.set(p.x, p.y, p.z);
    if (state.mode !== 'playing') continue;
    const d = pd;
    const reach = 1 + (player.gearMods.pickup || 0) / 100;
    const lootable = p.kind === 'weapon' || p.kind === 'gear';
    if (!lootable && d < 1.7 * reach && player.pos.y < 1.3) {
      collectPickup(p);
      continue;
    }
    if (lootable && d < 1.7 * reach && player.pos.y < 1.3 && canAutoTake(p)) {
      if (p.kind === 'weapon') pickupWeapon(p, true);
      else pickupGear(p);
      continue;
    }
    if (lootable && d < 3.1 * reach && d < nearestD) {
      nearestD = d;
      nearest = p;
    }
  }
  state.nearestPickup = nearest;
  updateInteractPrompt(nearest);
}

function tryInteract() {
  if (state.mode !== 'playing') return;
  const p = state.nearestPickup;
  if (!p || !pickups.includes(p)) return;
  if (p.kind === 'weapon') pickupWeapon(p);
  else if (p.kind === 'gear') pickupGear(p);
  else if (p.kind === 'market') openMarket(p);
  else if (p.kind === 'bench') openInventory('manage');
  else if (p.kind === 'chest') openChest(p);
  else collectPickup(p);
}

// ---------------------------------------------------------------------------
// Enemies, projectiles, damage and loot drops
// ---------------------------------------------------------------------------
function rebuildRayTargets() {
  const targets = [...worldHitMeshes];
  for (const e of enemies) {
    if (!e.dead && !e.spawning) targets.push(...e.hitMeshes);
  }
  state.rayTargets = targets;
}

function createEnemyBar(e) {
  if (e.info.boss) return;
  const el = document.createElement('div');
  el.className = 'enemy-bar';
  el.innerHTML = `<div class="eb-name">${e.info.label}</div><div class="eb-track"><div class="eb-fill"></div></div><div class="eb-status"></div>`;
  els.enemyBars.appendChild(el);
  e.barEl = el;
  e.barFill = el.querySelector('.eb-fill');
  e.barStatus = el.querySelector('.eb-status');
}

function enemyScaling(wave) {
  const w = Math.max(0, wave - 1);
  return { hp: 1 + 0.16 * w + 0.012 * w * w, dmg: 1 + 0.085 * w, speed: 1 + Math.min(0.28, 0.012 * w) };
}

function spawnEnemy(kind, x, z) {
  const info = ENEMY_INFO[kind];
  if (!info) return null;
  const sc = enemyScaling(Math.max(1, state.wave));
  const model = createEnemyModel(kind);
  const group = model.group;
  const maxHp = Math.round(info.hp * sc.hp);
  const enemy = {
    id: nextEnemyId++, kind, info, model, group, x, z, y: 0,
    hp: maxHp, maxHp, radius: info.radius, height: info.height,
    speed: info.speed * sc.speed, dmgMul: sc.dmg, xpValue: Math.round(info.xp * (1 + 0.05 * (Math.max(1, state.wave) - 1))),
    state: 'spawn', spawning: true, spawnT: 0, baseScale: kind === 'herald' ? 1.3 : 1,
    phase: Math.random() * 10, flash: 0, staggerT: 0, attackCooldown: randRange(0.8, 2.0),
    attacking: false, attack: null, burstLeft: 0, burstTimer: 0, recoil: 0,
    slowTimer: 0, status: { burn: { time: 0, dps: 0, tick: 0 }, corrode: { time: 0, dps: 0, tick: 0 } },
    losTimer: Math.random() * 0.2, hasLOS: true, strafeDir: Math.random() < 0.5 ? -1 : 1, strafeTimer: randRange(1.4, 3.0),
    moveAmt: 0, barEl: null, barFill: null, barStatus: null, barVisibleTimer: 0, enraged: false,
    dead: false, removeMe: false, deathT: 0, hitMeshes: model.hitVolumes,
  };
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z);
  group.scale.setScalar(0.01);
  scene.add(group);
  for (const proxy of model.hitProxies) proxy.userData.enemy = enemy;
  enemies.push(enemy);
  createEnemyBar(enemy);
  if (info.boss) {
    applyChampion(enemy, state.layout?.champion || 'herald');
    state.boss = enemy;
    els.bossName.textContent = CHAMPIONS[enemy.champion].name;
    els.bossHp.textContent = `${enemy.hp} / ${enemy.maxHp}`;
    els.bossFill.style.width = '100%';
    els.bossFill.classList.remove('enraged');
    els.bossSub.textContent = 'CHAMPION OF THE ASHEN CHOIR';
    els.bossBar.classList.remove('hidden');
    audio.bossRoar();
    shake = Math.max(shake, 0.4);
  }
  sparks.burst(new THREE.Vector3(x, 0.6, z), '#ff7a2a', 12, { speedMin: 1, speedMax: 4.5, lifeMin: 0.25, lifeMax: 0.6, gravity: 1 });
  dust.burst(new THREE.Vector3(x, 0.3, z), '#3d2b38', 18, { speedMin: 1, speedMax: 3.4, lifeMin: 0.5, lifeMax: 1.0, gravity: -0.4, up: 0.8 });
  rebuildRayTargets();
  return enemy;
}

// --- Champion variants -----------------------------------------------------
function applyChampion(e, key) {
  e.champion = key;
  e.cooldownMul = 1;
  e.ward = 0;
  e.maxWard = 0;
  e.summonsAt = [];
  if (key === 'quick') {
    e.speed *= 1.3;
    e.cooldownMul = 0.65;
    e.hp = e.maxHp = Math.round(e.maxHp * 0.85);
  } else if (key === 'caller') {
    e.summonsAt = [0.66, 0.33];
  } else if (key === 'warded') {
    e.ward = e.maxWard = Math.round(e.maxHp * 0.35);
  }
}

// Ash Stalkers step out on open floor near the champion.
function summonAdds(e) {
  for (const side of [-1, 1]) {
    let x = e.x + side * 2.2, z = e.z;
    const [gx, gz] = state.layout.cellOf(x, z);
    if (!state.layout.floorAt(gx, gz)) { x = e.x; z = e.z + side * 1.6; }
    spawnEnemy('stalker', x, z);
  }
  showBanner('THE HERALD CALLS', 'STALKERS', 'Cut them down or keep moving.', 1600, true);
  audio.bossRoar();
}

// Take damage off an enemy: ward first, then health. Returns the health actually lost.
function damageHealth(e, amount, weapon, element) {
  if (e.dummy) return amount; // targets never lose health, so nothing feeds lifesteal
  let dmg = amount;
  if (e.ward > 0) {
    const power = element === 'shock' ? 2 : 1;
    const soaked = Math.min(e.ward, dmg * power);
    e.ward -= soaked;
    dmg = Math.round(dmg - soaked / power);
    if (e.ward <= 0) {
      showBanner('THE WARD BREAKS', 'HIT IT NOW', 'The champion is exposed.', 1500, true);
      audio.shieldBreak();
    }
  }
  applyLifesteal(weapon, Math.min(dmg, e.hp));
  e.hp -= dmg;
  if (e.summonsAt?.length && e.hp > 0 && e.hp <= e.maxHp * e.summonsAt[0]) {
    e.summonsAt.shift();
    summonAdds(e);
  }
  return dmg;
}

// --- Enemy projectiles -----------------------------------------------------
const boltGeo = new THREE.SphereGeometry(1, 8, 6);
const boltCoreMats = {
  normal: new THREE.MeshBasicMaterial({ color: 0xffb055, fog: false }),
  boss: new THREE.MeshBasicMaterial({ color: 0xff5a2a, fog: false }),
};
const boltGlowMats = {
  normal: new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a2a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  boss: new THREE.SpriteMaterial({ map: glowTex, color: 0xff3e1f, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
};

function fireEnemyBolt(origin, dir, opts) {
  const kind = opts.kind || 'normal';
  const radius = opts.radius || 0.22;
  const group = new THREE.Group();
  const core = new THREE.Mesh(boltGeo, boltCoreMats[kind] || boltCoreMats.normal);
  core.scale.setScalar(radius);
  // Add a black hull for a cel-shaded projectile edge.
  const hull = new THREE.Mesh(boltGeo, outlineMaterial);
  hull.scale.setScalar(1.14);
  hull.raycast = () => {};
  core.add(hull);
  group.add(core);
  const spr = new THREE.Sprite(boltGlowMats[kind] || boltGlowMats.normal);
  spr.scale.setScalar(radius * 7.5);
  group.add(spr);
  group.position.copy(origin);
  scene.add(group);
  const speed = opts.speed || 22;
  bolts.push({
    group, x: origin.x, y: origin.y, z: origin.z,
    vx: dir.x * speed, vy: dir.y * speed, vz: dir.z * speed,
    radius, damage: opts.damage || 8, kind, life: opts.life || 4, phase: Math.random() * 6,
  });
}

function fireChoirBolt(e, dx, dz, dist) {
  if (state.mode !== 'playing' || e.dead) return;
  e.group.updateMatrixWorld(true);
  const origin = e.model.parts.muzzle.getWorldPosition(new THREE.Vector3());
  tmpV1.set(player.pos.x, player.pos.y + 1.25, player.pos.z).sub(origin).normalize();
  tmpV1.x += randRange(-0.035, 0.035);
  tmpV1.y += randRange(-0.018, 0.025);
  tmpV1.z += randRange(-0.035, 0.035);
  tmpV1.normalize();
  if (dist > 22) tmpV1.y += 0.045;
  tmpV1.normalize();
  fireEnemyBolt(origin, tmpV1, { speed: 23, radius: 0.21, damage: 9 * e.dmgMul, kind: 'normal', life: 3.2 });
  spawnTracer(origin, origin.clone().addScaledVector(tmpV1, 6), '#ffb055', { life: 0.05, opacity: 0.6 });
  sparks.burst(origin, '#ffb055', 4, { speedMin: 1, speedMax: 3, lifeMin: 0.1, lifeMax: 0.22, gravity: -2, dir: tmpV1, spread: 0.7 });
}

function fireBossFan(e, nx, nz) {
  if (state.mode !== 'playing') return;
  const count = e.enraged ? 9 : 7;
  const totalSpread = e.enraged ? 1.3 : 1.05;
  const origin = new THREE.Vector3(e.x + nx * 0.9, 2.2, e.z + nz * 0.9);
  const baseDir = new THREE.Vector3(player.pos.x, player.pos.y + 1.15, player.pos.z).sub(origin);
  const baseAngle = Math.atan2(baseDir.x, baseDir.z);
  for (let i = 0; i < count; i++) {
    const a = baseAngle + (i / (count - 1) - 0.5) * totalSpread;
    const dir = new THREE.Vector3(Math.sin(a), -0.055 - (i % 2) * 0.02, Math.cos(a)).normalize();
    fireEnemyBolt(origin, dir, {
      speed: e.enraged ? 18.5 : 16.5, radius: 0.35, damage: 8.5 * e.dmgMul * (e.enraged ? 1.2 : 1), kind: 'boss', life: 4.6,
    });
  }
  baseDir.normalize();
  sparks.burst(origin, '#ff6a2a', 18, { speedMin: 2, speedMax: 6, lifeMin: 0.2, lifeMax: 0.5, gravity: -2, dir: baseDir, spread: 1.1 });
  audio.enemyShoot();
  shake = Math.max(shake, 0.2);
}

function updateBolts(dt) {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.life -= dt;
    if (b.life <= 0) { scene.remove(b.group); bolts.splice(i, 1); continue; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    let hit = false;
    if (b.y <= 0.06) {
      sparks.burst(new THREE.Vector3(b.x, 0.1, b.z), '#ff8a3a', 6, { speedMin: 1, speedMax: 3, lifeMin: 0.15, lifeMax: 0.3, gravity: -4 });
      hit = true;
    }
    if (!hit) {
      for (const o of world.obstacles) {
        const dx = b.x - o.x, dz = b.z - o.z;
        const minD = o.r + b.radius * 0.6;
        if (dx * dx + dz * dz < minD * minD && b.y < 5.5) {
          sparks.burst(new THREE.Vector3(b.x, b.y, b.z), '#ff9a4a', 6, { speedMin: 1, speedMax: 3, lifeMin: 0.15, lifeMax: 0.3, gravity: -4 });
          hit = true;
          break;
        }
      }
    }
    if (!hit && state.layout) {
      for (const w of state.layout.walls) {
        if (b.x > w.minX - b.radius && b.x < w.maxX + b.radius && b.z > w.minZ - b.radius && b.z < w.maxZ + b.radius && b.y < 5.4) {
          sparks.burst(new THREE.Vector3(b.x, b.y, b.z), '#ff9a4a', 6, { speedMin: 1, speedMax: 3, lifeMin: 0.15, lifeMax: 0.3, gravity: -4 });
          hit = true;
          break;
        }
      }
    }
    if (!hit) {
      const dx = b.x - player.pos.x, dz = b.z - player.pos.z;
      if (dx * dx + dz * dz < (b.radius + 0.52) * (b.radius + 0.52) && b.y > player.pos.y + 0.15 && b.y < player.pos.y + 2.05) {
        damagePlayer(b.damage, b.x, b.z);
        sparks.burst(new THREE.Vector3(b.x, b.y, b.z), b.kind === 'boss' ? '#ff6a2a' : '#ffb055', 10, { speedMin: 1.5, speedMax: 5, lifeMin: 0.15, lifeMax: 0.35, gravity: -5 });
        hit = true;
      }
    }
    if (hit) {
      scene.remove(b.group);
      bolts.splice(i, 1);
      if (state.mode !== 'playing') return;
      continue;
    }
    b.group.position.set(b.x, b.y, b.z);
    b.group.rotation.y += dt * 3.5;
    b.group.rotation.x += dt * 2.2;
  }
}

// --- Damage and elemental effects -----------------------------------------
function getProcChance(w) {
  const base = { common: 0.1, uncommon: 0.2, rare: 0.26, epic: 0.32, legendary: 0.42 }[w.rarity] || 0.2;
  return base + (w.manufacturerKey === 'malice' ? 0.08 : w.manufacturerKey === 'voidtech' ? 0.04 : 0);
}
function applyBurn(e, w, dmg) {
  refreshDot(e.status.burn, Math.max(w.stats.damage * 0.4, dmg * 0.45), w, 3.2);
}
function applyCorrode(e, w) {
  refreshDot(e.status.corrode, w.stats.damage * 0.3, w, 4.2);
}
function applySlow(e, seconds = 2.8) {
  e.slowTimer = Math.max(e.slowTimer, e.kind === 'herald' ? seconds * 0.55 : seconds);
}
function nearestOtherEnemy(target, maxDist) {
  let best = null, bestD = maxDist;
  for (const e of enemies) {
    if (e === target || e.dead || e.spawning) continue;
    const d = Math.hypot(e.x - target.x, e.z - target.z);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function explodeAt(point, damage, radius, primary, w) {
  audio.explosion();
  shake = Math.max(shake, 0.32);
  sparks.burst(point, '#ff8a3a', 30, { speedMin: 3, speedMax: 10, lifeMin: 0.24, lifeMax: 0.6, gravity: -6 });
  dust.burst(point, '#4a2f2a', 12, { speedMin: 1.5, speedMax: 4, lifeMin: 0.5, lifeMax: 0.9, gravity: 0, up: 1.1 });
  let killedAny = false;
  igniteBarrels(point.x, point.z, radius);
  for (const e of [...enemies]) {
    if (e.dead || e.spawning || e === primary) continue;
    const d = Math.hypot(point.x - e.x, point.z - e.z);
    if (d < radius + e.radius) {
      const fall = clamp(1 - (d / (radius + e.radius)) * 0.45, 0.5, 1);
      const res = applyDamage(e, Math.max(1, Math.round(damage * fall)), { element: 'fire', weapon: w, hitPoint: new THREE.Vector3(e.x, 1.35, e.z) });
      if (res.killed) killedAny = true;
    }
  }
  return killedAny;
}

// --- Melee strike ------------------------------------------------------------
const MELEE_RANGE = 2.4; // past the enemy's own radius
const MELEE_ARC = 0.5; // cosine of half the swing: about 60 degrees each side
const MELEE_DAMAGE = 40; // at depth 1; grows with enemy health
const MELEE_COOLDOWN = 0.9;
const MELEE_SWING = 0.28;

// Knock the fight out of an enemy. Big ones shrug off more of it.
function staggerEnemy(e, nx, nz) {
  if (e.kind === 'herald' || e.dummy) return;
  const heavy = e.kind === 'husk';
  e.staggerT = 1;
  if (!heavy) { e.attacking = false; e.attack = null; e.burstLeft = 0; }
  e.attackCooldown = Math.max(e.attackCooldown, heavy ? 0.4 : 0.9);
  const push = heavy ? 0.3 : 0.9;
  e.x += nx * push;
  e.z += nz * push;
  resolveEnemyCircle(e, e.radius);
}

function meleeStrike() {
  if (state.mode !== 'playing' || player.meleeCooldown > 0) return;
  player.meleeCooldown = MELEE_COOLDOWN;
  vm.strike = MELEE_SWING;
  audio.strike();
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const damage = MELEE_DAMAGE * enemyScaling(Math.max(1, state.wave)).hp;
  let landed = false, killed = false;
  for (const e of [...enemies]) {
    if (e.dead || e.spawning) continue;
    const dx = e.x - player.pos.x, dz = e.z - player.pos.z;
    const d = Math.hypot(dx, dz) || 0.0001;
    if (d > MELEE_RANGE + e.radius || (dx * fx + dz * fz) / d < MELEE_ARC) continue;
    if (wallBetween(player.pos.x, player.pos.z, e.x, e.z)) continue;
    landed = true;
    const res = applyDamage(e, damage, { hitPoint: new THREE.Vector3(e.x, 1.35, e.z) });
    if (res.killed) killed = true;
    else staggerEnemy(e, dx / d, dz / d);
  }
  if (landed) {
    audio.hit(false);
    triggerHitmarker(killed);
    shake = Math.max(shake, 0.18);
  }
}

// --- Explosive barrels -------------------------------------------------------
const BARREL_RADIUS = 4.8;
const BARREL_DAMAGE = 110; // to enemies at depth 1; grows with their health
const BARREL_SELF_DAMAGE = 34; // to the player at depth 1; grows with enemy damage

function wallBetween(x0, z0, x1, z1) {
  const walls = state.layout ? state.layout.walls : [];
  const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5);
  for (let i = 1; i < steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps, z = z0 + ((z1 - z0) * i) / steps;
    if (walls.some((w) => x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ)) return true;
  }
  return false;
}

const PILLAR_COVER = 1.15; // how much of a pillar's footprint stops blasts and bombs

// Walls and pillars both count as cover.
function coverBetween(x0, z0, x1, z1) {
  if (wallBetween(x0, z0, x1, z1)) return true;
  const dx = x1 - x0, dz = z1 - z0, len2 = dx * dx + dz * dz || 1;
  return (state.layout?.pillars || []).some((p) => {
    const t = clamp(((p.x - x0) * dx + (p.z - z0) * dz) / len2, 0, 1);
    return Math.hypot(x0 + dx * t - p.x, z0 + dz * t - p.z) < PILLAR_COVER;
  });
}

// Full damage up close, half at the rim, nothing behind cover.
function blastShare(barrel, x, z, reach) {
  const d = Math.hypot(x - barrel.x, z - barrel.z);
  if (d >= reach || coverBetween(barrel.x, barrel.z, x, z)) return 0;
  return clamp(1 - (d / reach) * 0.5, 0.5, 1);
}

// Light a fuse on every barrel a blast reaches, so a row goes off one after another.
function igniteBarrels(x, z, radius) {
  for (const barrel of world.explosives) {
    if (barrel.exploded || barrel.fuse !== undefined) continue;
    if (Math.hypot(barrel.x - x, barrel.z - z) < radius && !coverBetween(x, z, barrel.x, barrel.z)) barrel.fuse = state.time + 0.14;
  }
}

// One explosion: sparks, chain reactions, then damage to whatever is in reach.
function detonate(x, z, enemyDamage, selfDamage) {
  const point = new THREE.Vector3(x, 0.9, z);
  const at = { x, z };
  audio.explosion();
  shake = Math.max(shake, 0.5);
  sparks.burst(point, '#ffb03a', 60, { speedMin: 4, speedMax: 13, lifeMin: 0.3, lifeMax: 0.8, gravity: -6 });
  dust.burst(point, '#3a2420', 26, { speedMin: 2, speedMax: 6, lifeMin: 0.6, lifeMax: 1.3, gravity: 0, up: 1.6 });
  igniteBarrels(x, z, BARREL_RADIUS);
  const scale = enemyScaling(Math.max(1, state.wave));
  for (const e of [...enemies]) {
    if (e.dead || e.spawning) continue;
    const share = blastShare(at, e.x, e.z, BARREL_RADIUS + e.radius);
    if (share) applyDamage(e, enemyDamage * scale.hp * share, { element: 'fire', hitPoint: new THREE.Vector3(e.x, 1.35, e.z) });
  }
  const share = blastShare(at, player.pos.x, player.pos.z, BARREL_RADIUS);
  if (share) damagePlayer(selfDamage * scale.dmg * share, x, z);
}

function explodeBarrel(barrel) {
  if (barrel.exploded) return;
  barrel.exploded = true;
  world.removeExplosive(barrel);
  refreshWorldHitMeshes();
  rebuildRayTargets();
  detonate(barrel.x, barrel.z, BARREL_DAMAGE, BARREL_SELF_DAMAGE);
}

// --- Thrown bomb -------------------------------------------------------------
const BOMB_COOLDOWN = 9;
const BOMB_FUSE = 1.5;
const BOMB_DAMAGE = 90; // at depth 1; grows with enemy health
const BOMB_SELF_DAMAGE = 24;
const bombs = [];
const bombGeo = new THREE.SphereGeometry(0.17, 14, 10);
const bombBandGeo = new THREE.TorusGeometry(0.175, 0.035, 6, 18);
const bombMat = new THREE.MeshBasicMaterial({ color: 0x241820 });
const bombBandMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a });

function throwBomb() {
  if (state.mode !== 'playing' || player.bombCooldown > 0) return;
  // The prep room is safe: nothing in it may hurt you.
  if (state.prep) { showToast('No bombs in the prep room.', 1500); return; }
  player.bombCooldown = BOMB_COOLDOWN;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const mesh = new THREE.Mesh(bombGeo, bombMat);
  mesh.add(new THREE.Mesh(bombBandGeo, bombBandMat));
  mesh.position.set(player.pos.x + dir.x * 0.6, player.pos.y + 1.45, player.pos.z + dir.z * 0.6);
  // Start on the player's side of any wall they are pressed against.
  if (wallBetween(player.pos.x, player.pos.z, mesh.position.x, mesh.position.z)) mesh.position.set(player.pos.x, mesh.position.y, player.pos.z);
  scene.add(mesh);
  bombs.push({ mesh, vel: new THREE.Vector3(dir.x * 15, dir.y * 15 + 3.5, dir.z * 15), fuse: BOMB_FUSE });
  audio.strike();
}

function updateBombs(dt) {
  for (let i = bombs.length - 1; i >= 0; i--) {
    const bomb = bombs[i];
    const p = bomb.mesh.position, v = bomb.vel;
    bomb.fuse -= dt;
    v.y -= 17 * dt;
    // Bounce off walls one axis at a time, and roll to a stop on the floor.
    const nx = p.x + v.x * dt, nz = p.z + v.z * dt;
    if (wallBetween(p.x, p.z, nx, p.z)) v.x *= -0.4; else p.x = nx;
    if (wallBetween(p.x, p.z, p.x, nz)) v.z *= -0.4; else p.z = nz;
    for (const pillar of state.layout?.pillars || []) {
      const ox = p.x - pillar.x, oz = p.z - pillar.z, d = Math.hypot(ox, oz);
      if (d >= PILLAR_COVER + 0.17 || d < 0.001) continue;
      const ux = ox / d, uz = oz / d, into = v.x * ux + v.z * uz;
      if (into < 0) { v.x -= 1.4 * into * ux; v.z -= 1.4 * into * uz; }
      p.x = pillar.x + ux * (PILLAR_COVER + 0.17);
      p.z = pillar.z + uz * (PILLAR_COVER + 0.17);
    }
    p.y += v.y * dt;
    if (p.y < 0.17) { p.y = 0.17; v.y *= -0.35; v.x *= 0.7; v.z *= 0.7; }
    bomb.mesh.rotation.x += dt * 9;
    const struck = enemies.some((e) => !e.dead && !e.spawning && p.y < e.height && Math.hypot(e.x - p.x, e.z - p.z) < e.radius + 0.2);
    if (bomb.fuse > 0 && !struck) continue;
    scene.remove(bomb.mesh);
    bombs.splice(i, 1);
    detonate(p.x, p.z, BOMB_DAMAGE, BOMB_SELF_DAMAGE);
    if (state.mode !== 'playing') return;
  }
}

function clearBombs() {
  for (const bomb of bombs) scene.remove(bomb.mesh);
  bombs.length = 0;
  player.bombCooldown = 0;
}

function updateBarrels() {
  for (const barrel of world.explosives) {
    if (!barrel.exploded && barrel.fuse !== undefined && state.time >= barrel.fuse) explodeBarrel(barrel);
    if (state.mode !== 'playing') return;
  }
}

function handleOnHit(w, target, dmg, hit, opts = {}) {
  let killedAny = false;
  const el = w.element;
  const proc = Math.random() < getProcChance(w);
  if (el === 'fire' && proc) applyBurn(target, w, dmg);
  else if (el === 'corrosive' && proc) applyCorrode(target, w);
  else if (el === 'cryo' && proc) applySlow(target, 2.8);
  else if (el === 'shock' && proc) {
    const other = nearestOtherEnemy(target, 6.5);
    if (other) {
      const a = new THREE.Vector3(target.x, 1.35, target.z);
      const b = new THREE.Vector3(other.x, 1.3, other.z);
      spawnTracer(a, b, '#7fdcff', { jagged: true, life: 0.16, opacity: 1 });
      const res = applyDamage(other, Math.max(1, Math.round(dmg * 0.35)), { element: 'shock', weapon: w, hitPoint: b.clone() });
      if (res.killed) killedAny = true;
      sparks.burst(b, '#7fdcff', 8, { speedMin: 1.5, speedMax: 4.5, lifeMin: 0.15, lifeMax: 0.35, gravity: -4 });
    }
  }

  // Legendary red-text effects.
  if (w.effect === 'headhunter' && opts.isCrit) applySlow(target, 3.2);
  if (w.name === 'Grave Tide') applySlow(target, 2.8);
  if (w.effect === 'chain') {
    const other = nearestOtherEnemy(target, 7.0);
    if (other) {
      const a = new THREE.Vector3(target.x, 1.55, target.z);
      const b = new THREE.Vector3(other.x, 1.4, other.z);
      spawnTracer(a, b, '#8fe2ff', { jagged: true, life: 0.14, opacity: 1 });
      const res = applyDamage(other, Math.max(1, Math.round(dmg * 0.3)), { element: 'shock', weapon: w, hitPoint: b.clone() });
      if (res.killed) killedAny = true;
      sparks.burst(b, '#8fe2ff', 6, { speedMin: 1.2, speedMax: 4, lifeMin: 0.12, lifeMax: 0.3, gravity: -3 });
    }
  }
  if (w.effect === 'explosive' && hit && hit.point) {
    if (explodeAt(hit.point, dmg * 0.55, 3.6, target, w)) killedAny = true;
  }
  return killedAny;
}

// Lifesteal guns heal from every hit they cause, including damage over time.
// Fractions of a point add up; overkill does not count.
function applyLifesteal(w, dealt) {
  if (!w || w.effect !== 'lifesteal' || player.hp <= 0) return;
  const rate = w.name === 'Grave Tide' ? 0.1 : 0.08;
  player.hp = Math.min(player.maxHp, player.hp + dealt * rate);
}

function applyDamage(enemy, amount, opts = {}) {
  if (!enemy || enemy.dead || enemy.spawning) return { killed: false, dmg: 0 };
  const dmg = Math.max(1, Math.round(amount));
  damageHealth(enemy, dmg, opts.weapon, opts.element);
  enemy.flash = 1;
  enemy.barVisibleTimer = 4.5;
  enemy.staggerT = Math.min(1, enemy.staggerT + (opts.isCrit ? 0.4 : 0.16));
  if (!enemy.dummy) state.run.damageDealt += dmg;

  if (enemy.kind === 'herald' && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.35) {
    enemy.enraged = true;
    enemy.speed *= 1.22;
    els.bossFill.classList.add('enraged');
    els.bossSub.textContent = 'ENRAGED · KILL IT QUICKLY';
    showBanner('THE HERALD BURNS BRIGHTER', 'ENRAGED', 'Its attacks are faster. Keep moving.', 2200, true);
    audio.bossRoar();
    shake = Math.max(shake, 0.5);
    sparks.burst(new THREE.Vector3(enemy.x, 2.2, enemy.z), '#ff6a2a', 46, { speedMin: 3, speedMax: 10, lifeMin: 0.4, lifeMax: 0.9, gravity: 1 });
  }

  if (opts.hitPoint && !opts.noNumber) {
    let cls = '';
    if (opts.isCrit) cls = 'crit';
    else if (opts.element === 'fire') cls = 'fire';
    else if (opts.element === 'shock') cls = 'shock';
    else if (opts.element === 'corrosive') cls = 'corrode';
    else if (opts.element === 'cryo') cls = 'cryo';
    spawnFloater(new THREE.Vector3(opts.hitPoint.x, opts.hitPoint.y + 0.22, opts.hitPoint.z), dmg, cls);
  }
  if (enemy.hp <= 0) {
    killEnemy(enemy, opts);
    return { killed: true, dmg };
  }
  return { killed: false, dmg };
}

function tickStatuses(enemy, dt) {
  const st = enemy.status;
  for (const key of ['burn', 'corrode']) {
    const s = st[key];
    if (s.time <= 0) continue;
    s.time -= dt;
    s.tick += dt;
    if (s.tick >= 0.5) {
      s.tick -= 0.5;
      const dmg = Math.max(1, Math.round(s.dps * 0.5));
      damageHealth(enemy, dmg, s.weapon, key);
      enemy.flash = Math.max(enemy.flash, 0.35);
      if (!enemy.dummy) state.run.damageDealt += dmg;
      if (state.mode === 'playing') {
        tmpV1.set(enemy.x + randRange(-0.3, 0.3), Math.min(enemy.height * 0.66, 1.7), enemy.z + randRange(-0.25, 0.25));
        spawnFloater(tmpV1, dmg, key === 'burn' ? 'fire' : 'corrode');
        sparks.burst(new THREE.Vector3(enemy.x, 1.25, enemy.z), key === 'burn' ? '#ff7a2a' : '#9be22d', 3, { speedMin: 0.6, speedMax: 2.2, lifeMin: 0.25, lifeMax: 0.5, gravity: 1.6 });
      }
      if (enemy.hp <= 0) {
        killEnemy(enemy, {});
        return;
      }
    }
  }
}

function addCredits(n) {
  state.credits += Math.round(n * (1 + (player.gearMods ? player.gearMods.greed : 0) / 100));
  updateCreditsHud();
}

function addXp(amount) {
  if (!amount) return;
  player.xp += amount;
  let leveled = false;
  while (player.xp >= player.xpNext) {
    player.xp -= player.xpNext;
    player.level++;
    // Levels make drops better. They do not make the human tougher: gear does that.
    player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.35);
    player.shield = player.maxShield;
    player.xpNext = Math.round(70 + 48 * (player.level - 1) + 6 * (player.level - 1) ** 2);
    leveled = true;
  }
  if (leveled) {
    audio.levelUp();
    showBanner('LEVEL UP', `LEVEL ${player.level}`, 'Better drops. Shield restored. Gear is your power.', 1900, false);
    sparks.burst(new THREE.Vector3(player.pos.x, 1.2, player.pos.z - 0.8), '#ffd35a', 28, { speedMin: 2, speedMax: 6, lifeMin: 0.4, lifeMax: 0.8, gravity: 1.5 });
  }
  updateVitalsHud();
}

function healPlayer(amount, silent = false) {
  if (player.hp <= 0) return;
  const before = player.hp;
  player.hp = Math.min(player.maxHp, player.hp + amount);
  if (!silent && player.hp > before) {
    audio.heal();
    spawnFloaterAtPlayer(`+${Math.round(player.hp - before)} HEALTH`, 'heal');
  }
  updateVitalsHud();
}

function damagePlayer(amount, srcX, srcZ) {
  if (state.mode !== 'playing') return;
  let dmg = Math.max(1, Math.round(amount));
  let shieldBroken = false;
  if (player.shield > 0) {
    const absorbed = Math.min(player.shield, dmg);
    player.shield -= absorbed;
    dmg -= absorbed;
    if (player.shield <= 0.01) { player.shield = 0; shieldBroken = true; }
  }
  if (shieldBroken) {
    audio.shieldBreak();
    shake = Math.max(shake, 0.38);
    spawnFloaterAtPlayer('SHIELD BROKEN', 'crit');
  }
  if (dmg > 0) {
    player.hp -= dmg;
    if (dmg > 2) audio.hurt();
    hurtFlash = Math.min(1, hurtFlash + 0.35 + dmg * 0.022);
    shake = Math.max(shake, 0.18 + Math.min(0.38, dmg * 0.016));
  } else {
    hurtFlash = Math.max(hurtFlash, 0.22);
    shake = Math.max(shake, 0.12);
  }
  player.lastHurt = state.time;
  player.shieldRecharging = false;
  updateVitalsHud();
  if (shieldBroken && player.hp > 0 && player.gearMods.effects.thorns) thornBurst();
  if (player.hp <= 0) {
    player.hp = 0;
    updateVitalsHud();
    die();
  }
}

// Ribcage of Thorns: hurt everything close when the shield breaks.
function thornBurst() {
  sparks.burst(new THREE.Vector3(player.pos.x, 1, player.pos.z), '#f3e8d0', 40, { speedMin: 4, speedMax: 11, lifeMin: 0.25, lifeMax: 0.6, gravity: -3 });
  for (const e of [...enemies]) {
    if (e.dead || Math.hypot(e.x - player.pos.x, e.z - player.pos.z) > 6) continue;
    applyDamage(e, 40 + 8 * state.wave, { hitPoint: new THREE.Vector3(e.x, 1.3, e.z) });
  }
}

// --- Loot on death ---------------------------------------------------------
function lootLevel() {
  return Math.max(1, Math.round(1 + (state.wave - 1) * 1.1 + (player.level - 1) * 0.25));
}

function spawnDrops(enemy) {
  const px = enemy.x, pz = enemy.z;
  const lvl = lootLevel();
  const info = enemy.info;
  const gearLuck = player.gearMods ? (player.gearMods.luck || 0) : 0;
  const dropWeapon = (opts, ox = 0, oz = 0) => {
    const w = generateWeapon({
      level: opts.level ?? lvl, luck: (opts.luck ?? 0) + gearLuck, minRarity: opts.minRarity ?? 'common', forceLegendary: !!opts.forceLegendary, type: opts.type || null,
    });
    const p = spawnWeaponPickup(w, px + ox, pz + oz, { arc: true });
    p.vy += 0.8;
    return w;
  };
  const dropGear = (opts, ox = 0, oz = 0) => {
    const g = generateGear({
      level: opts.level ?? lvl, luck: (opts.luck ?? 0) + gearLuck, minRarity: opts.minRarity ?? 'common', forceLegendary: !!opts.forceLegendary, slot: opts.slot || null,
    });
    const p = spawnGearPickup(g, px + ox, pz + oz, { arc: true });
    p.vy += 0.8;
    return g;
  };
  if (enemy.kind === 'herald') {
    const forceLeg = Math.random() < 0.6;
    dropWeapon({ forceLegendary: forceLeg, minRarity: forceLeg ? 'common' : 'epic', luck: 5, level: lvl + 1 }, randRange(-1.0, -0.4), randRange(-0.7, 0.7));
    dropWeapon({ minRarity: 'rare', luck: 1.5, level: lvl }, randRange(0.4, 1.0), randRange(-0.7, 0.7));
    dropGear({ minRarity: 'rare', luck: 4, level: lvl + 1 }, randRange(-0.9, 0.9), randRange(0.4, 1.0));
    spawnPickup('health', px + randRange(-1.2, 1.2), pz + 1.2);
    spawnPickup('ammo', px + randRange(-1.2, 1.2), pz - 1.0);
  } else if (enemy.kind === 'husk') {
    dropWeapon({ minRarity: 'uncommon', luck: info.lootLuck + 1, level: lvl + (Math.random() < 0.3 ? 1 : 0) }, randRange(-0.5, 0.5), randRange(-0.5, 0.5));
    if (Math.random() < 0.5) dropGear({ minRarity: 'uncommon', luck: 1, level: lvl + (Math.random() < 0.25 ? 1 : 0) }, randRange(-0.6, 0.6), randRange(-0.6, 0.6));
    if (Math.random() < 0.55) spawnPickup('health', px + randRange(-1, 1), pz + randRange(-1, 1));
    if (Math.random() < 0.6) spawnPickup('ammo', px + randRange(-1, 1), pz + randRange(-1, 1));
  } else {
    let chance = info.lootChance;
    // The first two kills always drop a gun so the loot loop starts right away.
    if (state.run.weaponDrops < 2) chance = 1;
    if (Math.random() < chance) dropWeapon({ luck: info.lootLuck, level: lvl }, randRange(-0.5, 0.5), randRange(-0.5, 0.5));
    if (Math.random() < 0.13) dropGear({ luck: 0, level: lvl }, randRange(-0.5, 0.5), randRange(-0.5, 0.5));
    if (Math.random() < 0.15) spawnPickup('health', px + randRange(-0.8, 0.8), pz + randRange(-0.8, 0.8));
    if (Math.random() < 0.23) spawnPickup('ammo', px + randRange(-0.8, 0.8), pz + randRange(-0.8, 0.8));
  }
}

function killEnemy(enemy, opts = {}) {
  if (enemy.dead) return;
  enemy.dead = true;
  enemy.hp = 0;
  enemy.state = 'dying';
  enemy.deathT = 0;
  enemy.attacking = false;
  enemy.attack = null;
  if (enemy.barEl) { enemy.barEl.remove(); enemy.barEl = null; }
  if (state.boss === enemy) {
    state.boss = null;
    els.bossBar.classList.add('hidden');
  }
  state.run.kills++;
  state.kills = state.run.kills;
  updateKillsHud();
  // Gear effects on kill: Windstep stacks speed, Hare's Heart feeds the clock.
  if (player.gearMods.effects.windstep) { player.windstep.stacks = Math.min(3, player.windstep.stacks + 1); player.windstep.timer = 4; }
  if (player.gearMods.effects.hare && state.clock.active) state.clock.left = Math.min(state.clock.limit, state.clock.left + 0.6);
  addCredits(randInt(enemy.info.credits[0], enemy.info.credits[1]));
  addXp(enemy.xpValue);
  audio.kill();
  triggerHitmarker(true, !!opts.isCrit);
  const p = new THREE.Vector3(enemy.x, Math.min(1.4, enemy.height * 0.55), enemy.z);
  sparks.burst(p, '#ffb060', 14, { speedMin: 1.5, speedMax: 5.5, lifeMin: 0.25, lifeMax: 0.55, gravity: -6 });
  dust.burst(p, '#3a2a36', 16, { speedMin: 1, speedMax: 3, lifeMin: 0.5, lifeMax: 0.95, gravity: -0.2, up: 0.9 });
  spawnDrops(enemy);
  rebuildRayTargets();
  // A Penitent's keg goes off however it dies.
  if (enemy.kind === 'bomber') detonate(enemy.x, enemy.z, BOMBER_BLAST, enemy.info.damage * (enemy.dmgMul / enemyScaling(Math.max(1, state.wave)).dmg));
  maybeEndFloor();
}

// Powder Penitent: how close it gets before lighting up, and how long you have.
const BOMBER_TRIGGER = 2.8;
const BOMBER_FUSE = 0.9;
const BOMBER_BLAST = 60; // to other enemies at depth 1

// --- Enemy AI --------------------------------------------------------------
function startEnemyAttack(e, type, duration, strikeAt, radius, cooldown) {
  e.attacking = true;
  e.attack = { type, t: 0, duration, strikeAt, radius, cooldown, hitDone: false };
  audio.swing();
}

function checkLOS(e) {
  const ox = e.x, oy = e.kind === 'herald' ? 2.0 : 1.35, oz = e.z;
  const tx = player.pos.x, ty = player.pos.y + 1.35, tz = player.pos.z;
  const dx = tx - ox, dy = ty - oy, dz = tz - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.2) return true;
  tmpV1.set(dx / dist, dy / dist, dz / dist);
  tmpV2.set(ox, oy, oz);
  losRay.set(tmpV2, tmpV1);
  losRay.near = 0;
  losRay.far = dist;
  const hits = losRay.intersectObjects(worldHitMeshes, false);
  return !(hits.length && hits[0].distance < dist - 0.7);
}

function resolveEnemyCircle(e, radius) {
  world.resolve(e, radius);
}

function steerAround(e, dx, dz) {
  let ax = dx, az = dz;
  // Slide around cover.
  for (const o of world.obstacles) {
    const ox = e.x - o.x, oz = e.z - o.z;
    const od = Math.hypot(ox, oz) || 0.001;
    const limit = o.r + e.radius + 1.2;
    if (od < limit) {
      const w = 1 - od / limit;
      ax += (ox / od) * w * 2.2;
      az += (oz / od) * w * 2.2;
      const sign = (dx * oz - dz * ox) >= 0 ? -1 : 1;
      ax += (-oz / od) * sign * w * 1.1;
      az += (ox / od) * sign * w * 1.1;
    }
  }
  // Do not crowd other enemies.
  for (const o of enemies) {
    if (o === e || o.dead || o.spawning) continue;
    const sx = e.x - o.x, sz = e.z - o.z;
    const sd = Math.hypot(sx, sz) || 0.001;
    const lim = e.radius + o.radius + 0.85;
    if (sd < lim) {
      const w = 1 - sd / lim;
      ax += (sx / sd) * w * 1.5;
      az += (sz / sd) * w * 1.5;
    }
  }
  const l = Math.hypot(ax, az) || 1;
  return [ax / l, az / l];
}

function updateEnemyDeath(e, dt) {
  e.deathT += dt;
  const k = clamp(e.deathT / 0.5, 0, 1);
  e.group.rotation.x = -(k * k) * 1.35;
  if (e.deathT > 0.62) {
    const s = clamp(1 - (e.deathT - 0.62) / 0.38, 0, 1);
    e.group.scale.setScalar(e.baseScale * Math.max(0.001, s));
    if (Math.random() < 0.2) dust.burst(new THREE.Vector3(e.x + randRange(-0.4, 0.4), 0.3, e.z + randRange(-0.4, 0.4)), '#2c2029', 1, { speedMin: 0.2, speedMax: 1, lifeMin: 0.4, lifeMax: 0.8, gravity: 0, up: 0.4 });
  }
  if (e.deathT >= 1.02) e.removeMe = true;
}

function removeEnemyAt(index) {
  const e = enemies[index];
  scene.remove(e.group);
  disposeTree(e.group);
  enemies.splice(index, 1);
}

function updateEnemies(dt, t) {
  for (const e of enemies) {
    if (state.mode !== 'playing') break;
    if (e.dead) { updateEnemyDeath(e, dt); continue; }
    if (e.spawning) {
      e.spawnT += dt;
      const k = clamp(e.spawnT / 0.45, 0, 1);
      const ease = 1 - Math.pow(1 - k, 3);
      e.group.scale.setScalar(e.baseScale * (0.15 + 0.85 * ease));
      e.group.position.set(e.x, 0, e.z);
      if (k >= 1) {
        e.spawning = false;
        e.state = 'active';
        e.group.scale.setScalar(e.baseScale);
        rebuildRayTargets();
      }
      continue;
    }
    e.flash = Math.max(0, e.flash - dt * 5.5);
    setEnemyFlash(e.model, e.flash);
    e.staggerT = Math.max(0, e.staggerT - dt * 1.8);
    e.barVisibleTimer -= dt;
    e.slowTimer = Math.max(0, e.slowTimer - dt);
    e.attackCooldown -= dt;
    e.recoil = damp(e.recoil, 0, 16, dt);
    e.losTimer -= dt;
    tickStatuses(e, dt);
    if (e.dead) continue;
    if (e.dummy) {
      e.staggerT = Math.max(0, e.staggerT - dt * 2);
      e.group.rotation.y = Math.atan2(player.pos.x - e.x, player.pos.z - e.z);
      animateEnemy(e.model, dt, t, { move: 0, phase: e.phase, stagger: e.staggerT });
      e.group.position.set(e.x, 0, e.z);
      continue;
    }

    const info = e.info;
    const dx = player.pos.x - e.x, dz = player.pos.z - e.z;
    const dist = Math.hypot(dx, dz) || 0.0001;
    const nx = dx / dist, nz = dz / dist;
    let gx = nx, gz = nz;
    e.group.rotation.y = angleLerp(e.group.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
    if (e.losTimer <= 0) {
      e.hasLOS = checkLOS(e);
      e.losTimer = 0.22 + Math.random() * 0.14;
    }
    // When a wall hides the player, chase along the dungeon path instead of pushing into stone.
    if (!e.hasLOS && state.layout) {
      const fd = state.layout.flowDir(e.x, e.z, player.pos.x, player.pos.z);
      if (fd) { gx = fd[0]; gz = fd[1]; }
    }
    const slowMul = e.slowTimer > 0 ? (e.kind === 'herald' ? 0.62 : 0.45) : 1;
    let moveX = 0, moveZ = 0, moveSpeed = 0;
    let attackT = null;

    if (e.kind === 'bomber') {
      if (e.lit === undefined && dist <= BOMBER_TRIGGER && e.hasLOS) e.lit = state.time + BOMBER_FUSE;
      if (e.lit === undefined) {
        moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul;
      } else {
        // Planted and blinking: the warning to run, or to shoot it from range.
        e.flash = Math.sin(state.time * 38) > 0 ? 0.9 : 0;
        setEnemyFlash(e.model, e.flash);
        if (state.time >= (e.beepAt || 0)) { e.beepAt = state.time + 0.16; audio.fuse(); }
        if (state.time >= e.lit) { killEnemy(e, {}); continue; }
      }
    } else if (e.attacking && e.attack) {
      const a = e.attack;
      a.t += dt / a.duration;
      attackT = Math.min(1, a.t);
      if (!a.hitDone && a.t >= a.strikeAt) {
        a.hitDone = true;
        if (a.type === 'melee') {
          if (dist < a.radius + 0.5) {
            damagePlayer(info.damage * e.dmgMul, e.x, e.z);
            if (state.mode !== 'playing') break;
          }
        } else if (a.type === 'slam') {
          audio.slam();
          shake = Math.max(shake, e.kind === 'herald' ? 0.65 : 0.45);
          const gp = new THREE.Vector3(e.x, 0.25, e.z);
          dust.burst(gp, '#7a5846', 26, { speedMin: 2.5, speedMax: 7, lifeMin: 0.4, lifeMax: 0.85, gravity: 0, up: 0.8 });
          sparks.burst(gp, '#ff8a3a', 22, { speedMin: 3, speedMax: 9, lifeMin: 0.22, lifeMax: 0.55, gravity: -4 });
          if (dist < a.radius) {
            damagePlayer(info.damage * e.dmgMul, e.x, e.z);
            if (state.mode !== 'playing') break;
          }
        } else if (a.type === 'fan') {
          fireBossFan(e, nx, nz);
        }
      }
      if (e.kind === 'stalker' && a.type === 'melee' && a.t > 0.34 && a.t < 0.64) {
        moveX = nx; moveZ = nz; moveSpeed = e.speed * 2.15 * slowMul;
      }
      if (a.t >= 1) {
        e.attacking = false;
        e.attack = null;
        e.attackCooldown = a.cooldown * (e.enraged ? 0.65 : 1) * (e.cooldownMul || 1);
      }
    } else if (e.kind === 'stalker') {
      if (e.attackCooldown <= 0 && dist <= 2.5) {
        startEnemyAttack(e, 'melee', 0.62, 0.46, 3.0, 1.0 + Math.random() * 0.35);
      } else if (dist > 1.55) {
        moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul;
      } else {
        moveX = -nz * e.strafeDir * 0.55; moveZ = nx * e.strafeDir * 0.55; moveSpeed = e.speed * slowMul * 0.6;
      }
    } else if (e.kind === 'choirman') {
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) { e.strafeTimer = randRange(1.6, 3.6); e.strafeDir = Math.random() < 0.5 ? -1 : 1; }
      if (!e.hasLOS) { moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul; }
      else if (dist > 19) { moveX = nx * 0.85 - nz * e.strafeDir * 0.3; moveZ = nz * 0.85 + nx * e.strafeDir * 0.3; moveSpeed = e.speed * slowMul; }
      else if (dist < 9) { moveX = -nx * 0.9 - nz * e.strafeDir * 0.55; moveZ = -nz * 0.9 + nx * e.strafeDir * 0.55; moveSpeed = e.speed * slowMul; }
      else { moveX = -nz * e.strafeDir; moveZ = nx * e.strafeDir; moveSpeed = e.speed * slowMul * 0.8; }
      if (e.attackCooldown <= 0 && e.burstLeft <= 0 && e.hasLOS && dist < 34) {
        e.burstLeft = 3;
        e.burstTimer = 0.12;
      }
    } else if (e.kind === 'husk') {
      if (e.attackCooldown <= 0 && dist <= 3.7) {
        startEnemyAttack(e, 'slam', 0.95, 0.62, 5.0, 1.9 + Math.random() * 0.4);
      } else if (dist > 2.9) {
        moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul;
      }
    } else if (e.kind === 'herald') {
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) { e.strafeTimer = randRange(1.5, 2.8); e.strafeDir = Math.random() < 0.5 ? -1 : 1; }
      if (e.attackCooldown <= 0 && dist <= 4.9) {
        startEnemyAttack(e, 'slam', 1.0, 0.64, 6.2, 2.0 + Math.random() * 0.3);
      } else if (e.attackCooldown <= 0 && e.hasLOS && dist <= 32 && dist > 3.6) {
        startEnemyAttack(e, 'fan', 1.05, 0.6, 0, 2.5 + Math.random() * 0.45);
      }
      if (!e.attacking) {
        if (!e.hasLOS || dist > 15) { moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul; }
        else if (dist < 7) { moveX = -nx * 0.9 - nz * e.strafeDir * 0.5; moveZ = -nz * 0.9 + nx * e.strafeDir * 0.5; moveSpeed = e.speed * slowMul * 0.8; }
        else { moveX = -nz * e.strafeDir; moveZ = nx * e.strafeDir; moveSpeed = e.speed * slowMul * 0.55; }
      }
    }

    // Choir gunners fire short bursts while they move.
    if (e.kind === 'choirman' && e.burstLeft > 0) {
      e.burstTimer -= dt;
      if (e.burstTimer <= 0 && e.hasLOS && dist < 40 && state.mode === 'playing') {
        fireChoirBolt(e, dx, dz, dist);
        e.burstLeft--;
        e.burstTimer = 0.23;
        e.recoil = 1;
        if (state.time - lastEnemyShotSound > 0.07) {
          lastEnemyShotSound = state.time;
          audio.enemyShoot();
        }
      }
      if (e.burstLeft <= 0) {
        e.burstLeft = 0;
        e.attackCooldown = 2.0 + Math.random() * 0.9;
      }
    }

    if (moveSpeed > 0 && (moveX !== 0 || moveZ !== 0)) {
      const [ax, az] = steerAround(e, moveX, moveZ);
      e.x += ax * moveSpeed * dt;
      e.z += az * moveSpeed * dt;
      resolveEnemyCircle(e, e.radius);
      e.moveAmt = damp(e.moveAmt, 1, 10, dt);
    } else {
      e.moveAmt = damp(e.moveAmt, 0, 10, dt);
    }
    animateEnemy(e.model, dt, t, { move: e.moveAmt, phase: e.phase, attackT, stagger: e.staggerT, recoil: e.recoil, lit: e.lit !== undefined });
    e.group.position.set(e.x, 0, e.z);
  }
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].removeMe) removeEnemyAt(i);
  }
}

// ---------------------------------------------------------------------------
// Player movement, camera and weapons
// ---------------------------------------------------------------------------
const GEAR_BAG_SIZE = 4;
const shotRay = new THREE.Raycaster();
shotRay.camera = camera;
losRay.camera = camera;

function activeWeapon() {
  return player.weapons[player.slot] || null;
}
function ownedCount() {
  return player.weapons.reduce((n, w) => n + (w ? 1 : 0), 0);
}

// --- Gear: stat totals, equip and pickup ------------------------------------
// Walking over a gun or gear takes it when there is a free slot for it. Anything the
// player put down themselves stays put until they press E.
function canAutoTake(p) {
  if (p.manual || !p.settled || p.age < 0.5) return false;
  return p.kind === 'weapon' ? player.weapons.some((w) => !w) : !player.gear[p.gear.slot];
}

// Re-add all worn gear into player.gearMods and resize health and shield.
function refreshGearMods() {
  const m = emptyGearMods();
  for (const slot of GEAR_ORDER) {
    const g = player.gear[slot];
    if (!g) continue;
    for (const key in g.stats) {
      if (typeof g.stats[key] === 'number') m[key] = (m[key] || 0) + g.stats[key];
    }
    if (g.effect) m.effects[g.effect] = true;
  }
  for (const set of activeSets(player.gear)) {
    for (const [key, value] of Object.entries(GEAR_SETS[set].stats)) m[key] += value;
  }
  player.gearMods = m;
  player.maxHp = 100 + Math.round(m.health || 0);
  player.maxShield = Math.max(0, Math.round(m.shield || 0));
  if (player.hp > player.maxHp) player.hp = player.maxHp;
  if (player.shield > player.maxShield) player.shield = player.maxShield;
  return m;
}

function equipGear(slot, g) {
  if (!GEAR_SLOTS[slot]) return;
  player.gear[slot] = g || null;
  refreshGearMods();
  // A fresh plating comes up charged, so the upgrade shows at once.
  if (slot === 'plating') player.shield = player.maxShield;
  if (state.mode !== 'menu') updateVitalsHud();
}

// A legendary piece counts once per run, even when it is dropped and picked up again.
function countLegendary(item) {
  if (!state.run.legendarySeen) state.run.legendarySeen = new WeakSet();
  if (state.run.legendarySeen.has(item)) return;
  state.run.legendarySeen.add(item);
  state.run.legendaryFound++;
}

function onGearPicked(g) {
  if (g.rarity === 'legendary') {
    countLegendary(g);
    audio.legendaryDrop();
    sparks.burst(new THREE.Vector3(player.pos.x, 1.15, player.pos.z - 0.8), RARITIES.legendary.color, 26, { speedMin: 1.5, speedMax: 5, lifeMin: 0.4, lifeMax: 0.9, gravity: 1.2 });
    showToast(`LEGENDARY GEAR — ${g.name}`, 2500);
  } else {
    audio.pickup(RARITIES[g.rarity].tier);
    showToast(`Wearing ${g.name}`, 1500);
  }
}

function pickupGear(pickup) {
  if (!pickup || pickup.kind !== 'gear' || !pickups.includes(pickup)) return;
  const g = pickup.gear;
  const old = player.gear[g.slot];
  const x = pickup.x, z = pickup.z;
  removePickupAt(pickup);
  equipGear(g.slot, g);
  onGearPicked(g);
  // The old piece goes in the gear bag. With a full bag it drops where the new one lay.
  if (old && player.bag.length < GEAR_BAG_SIZE) player.bag.push(old);
  else if (old) spawnGearPickup(old, x, z, { arc: true, silent: true, manual: true });
  state.promptKey = '';
  if (state.mode === 'inventory') renderInventory();
}

// Bag swaps are for quiet moments: no enemy may be awake. Practice targets never count.
function inCombat() {
  return enemies.some((e) => !e.dead && !e.dummy) || state.pit.queue.length > 0;
}
function wearFromBag(i) {
  const g = player.bag[i];
  if (!g || inCombat()) return;
  const old = player.gear[g.slot];
  if (old) player.bag[i] = old;
  else player.bag.splice(i, 1);
  equipGear(g.slot, g);
  audio.pickup(RARITIES[g.rarity].tier);
  renderInventory();
}
function dropFromBag(i) {
  const g = player.bag[i];
  if (!g) return;
  player.bag.splice(i, 1);
  const x = player.pos.x - Math.sin(player.yaw) * 1.8, z = player.pos.z - Math.cos(player.yaw) * 1.8;
  spawnGearPickup(g, x, z, { arc: true, silent: true, manual: true });
  renderInventory();
  audio.ui();
}

function resolvePlayerObstacles() {
  world.resolve(player.pos, player.radius);
}

function updateCamera(dt) {
  const moving = player.grounded ? Math.min(1.2, player.moving) : 0;
  const bobY = Math.abs(Math.sin(player.bobTime)) * 0.035 * moving * (player.sprinting ? 1.25 : 1);
  player.aim = damp(player.aim, wantsAim() ? 1 : 0, 14, dt);
  const hipFov = settings.fov + (player.sprinting ? 5 : 0) + (settings.reduceShake ? 0 : player.fovKick);
  const zoom = 1 + (aimStats().zoom - 1) * (wantsAim() ? 1 : 0);
  const targetFov = THREE.MathUtils.radToDeg(2 * Math.atan(halfTan(hipFov) / zoom));
  const shaking = settings.reduceShake ? shake * 0.15 : shake;
  camera.fov = damp(camera.fov, targetFov, zoom > 1 ? 14 : 8, dt);
  camera.updateProjectionMatrix();
  camera.position.set(player.pos.x, player.pos.y + 1.68 + bobY, player.pos.z);
  const shakePitch = (Math.random() - 0.5) * shaking * 0.035;
  const shakeYaw = (Math.random() - 0.5) * shaking * 0.035;
  const roll = -player.strafeAmt * 0.016 * Math.min(1, player.moving) + (Math.random() - 0.5) * shaking * 0.05;
  camera.rotation.set(
    clamp(player.pitch + player.recoilPitch + shakePitch, -1.52, 1.52),
    player.yaw + player.recoilYaw + shakeYaw,
    roll
  );
}

function updatePlayer(dt, t) {
  const keys = input.keys;
  if (player.windstep.timer > 0) {
    player.windstep.timer -= dt;
    if (player.windstep.timer <= 0) { player.windstep.timer = 0; player.windstep.stacks = 0; }
  }
  let fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  let str = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const pad = input.pad;
  if (pad) { fwd += -pad.moveY; str += pad.moveX; }
  const len = Math.hypot(fwd, str);
  if (len > 1) { fwd /= len; str /= len; }
  const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
  const moveX = -sinY * fwd + cosY * str;
  const moveZ = -cosY * fwd - sinY * str;
  player.strafeAmt = str;
  const wantSprint = (keys.ShiftLeft || keys.ShiftRight || (pad && pad.sprint)) && fwd > 0.1 && player.grounded && !player.reloading && !input.fireHeld && !wantsAim();
  if (player.sprinting && !wantSprint) player.sprinting = false;
  else if (wantSprint) player.sprinting = true;
  // Boots move the legs; Windstep stacks add more speed for a few seconds after kills.
  const gm = player.gearMods;
  let speed = player.sprinting ? 8.4 * (1 + ((gm.move || 0) + (gm.sprint || 0)) / 100) : 5.3 * (1 + (gm.move || 0) / 100);
  if (player.windstep.timer > 0) speed *= 1 + 0.08 * player.windstep.stacks;
  speed *= 1 - 0.3 * player.aim;
  const c = state.clock;
  if (gm.effects.lastmile && c.active && c.left < c.limit / 3) speed *= 1.25;
  const accel = player.grounded ? (player.sprinting ? 11 : 15) : 4;
  player.vel.x = damp(player.vel.x, moveX * speed, accel, dt);
  player.vel.z = damp(player.vel.z, moveZ * speed, accel, dt);
  if (!player.grounded) player.vel.y -= 19 * dt;
  player.pos.x += player.vel.x * dt;
  player.pos.y += player.vel.y * dt;
  player.pos.z += player.vel.z * dt;
  if (player.pos.y <= 0) {
    if (!player.grounded && player.vel.y < -4.5) { shake = Math.max(shake, 0.16); audio.step(); }
    player.pos.y = 0;
    player.vel.y = 0;
    player.grounded = true;
  }
  resolvePlayerObstacles();
  const hSpeed = Math.hypot(player.vel.x, player.vel.z);
  player.moving = clamp(hSpeed / 5.3, 0, 1.6);
  if (player.grounded && hSpeed > 0.6) {
    player.bobTime += dt * (player.sprinting ? 12.5 : 9.5) * (0.7 + hSpeed / 8);
    player.stepAcc += dt * hSpeed;
    if (player.stepAcc > (player.sprinting ? 3.7 : 3.0)) { player.stepAcc = 0; audio.step(); }
  } else {
    player.bobTime += dt * 1.1;
  }
  // Shield recharge: only plating gives a shield. Gear can shorten the wait and speed the refill.
  const shieldDelay = 3.4 * (1 - clamp((gm.delay || 0) / 100, 0, 0.6));
  if (player.maxShield > 0 && state.time - player.lastHurt > shieldDelay && player.shield < player.maxShield && player.hp > 0) {
    if (!player.shieldRecharging) { player.shieldRecharging = true; audio.shieldRecharge(); }
    player.shield = Math.min(player.maxShield, player.shield + 20 * (1 + (gm.recharge || 0) / 100) * dt);
  } else if (player.maxShield <= 0 || state.time - player.lastHurt <= shieldDelay) {
    player.shieldRecharging = false;
  }
  player.recoilPitch = damp(player.recoilPitch, 0, 9, dt);
  player.recoilYaw = damp(player.recoilYaw, 0, 9, dt);
  player.fovKick = damp(player.fovKick, 0, 12, dt);
  player.bloom = damp(player.bloom, 0, 5.5, dt);
  updateCamera(dt);
}

function fireWeapon(w) {
  if (!w) return;
  if (!w.infinite) w.mag = Math.max(0, w.mag - 1);
  camera.updateMatrixWorld(true);
  const muzzlePos = tmpV1;
  if (vm.model && vm.model.userData.muzzle) vm.model.userData.muzzle.getWorldPosition(muzzlePos);
  else camera.getWorldPosition(muzzlePos);
  const origin = camera.position;
  const baseDir = new THREE.Vector3();
  camera.getWorldDirection(baseDir);
  const right = new THREE.Vector3().crossVectors(baseDir, camera.up).normalize();
  if (right.lengthSq() < 0.001) right.set(1, 0, 0);
  const up = new THREE.Vector3().crossVectors(right, baseDir).normalize();
  const spreadBase = w.stats.spread * (1 + player.bloom * 0.9 + (player.sprinting ? 0.7 : 0) + (player.grounded ? 0 : 0.8))
    * THREE.MathUtils.lerp(1, aimStats().spread, player.aim);
  const pellets = w.stats.pellets;
  const el = elementOf(w);
  const tracerColor = w.element === 'none' ? rarityOf(w).color : el.color;
  const targets = state.rayTargets;
  let anyHit = false, anyCrit = false, anyKill = false;

  for (let i = 0; i < pellets; i++) {
    const dir = baseDir.clone();
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * spreadBase;
    dir.addScaledVector(right, Math.cos(ang) * rad).addScaledVector(up, Math.sin(ang) * rad).normalize();
    shotRay.set(origin, dir);
    shotRay.near = 0;
    shotRay.far = 140;
    const hits = shotRay.intersectObjects(targets, true);
    let hit = null;
    for (const h of hits) {
      if (h.object.userData.outline || h.object.userData.barrel?.exploded) continue;
      hit = h;
      break;
    }
    const endPoint = hit ? hit.point.clone() : origin.clone().addScaledVector(dir, 75);
    spawnTracer(muzzlePos, endPoint, tracerColor, { life: w.type === 'sniper' ? 0.1 : pellets > 1 ? 0.045 : 0.06, opacity: w.type === 'sniper' ? 1 : 0.85 });
    if (!hit) continue;
    const enemy = hit.object.userData.enemy;
    const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : dir.clone().negate();
    if (enemy && !enemy.dead) {
      anyHit = true;
      let dmg = w.stats.damage;
      if (w.stats.falloff > 0) dmg *= clamp(1.15 - hit.distance / 34, 0.32, 1);
      const isHead = !!hit.object.userData.head;
      const isCrit = isHead || Math.random() < 0.055;
      if (isCrit) { dmg *= w.stats.crit; anyCrit = true; }
      if (enemy.status.corrode.time > 0) dmg *= 1.25;
      dmg = Math.max(1, Math.round(dmg));
      const res = applyDamage(enemy, dmg, { isCrit, isHead, element: w.element, weapon: w, hitPoint: hit.point, normal });
      if (res.killed) anyKill = true;
      if (res.killed && isHead && player.gearMods.effects.headreload && !w.infinite) {
        w.mag = w.stats.mag;
        cancelReload();
      }
      if (handleOnHit(w, enemy, dmg, hit, { isCrit, isHead })) anyKill = true;
      sparks.burst(hit.point, w.element === 'none' ? '#ffd08a' : el.color, isCrit ? 9 : 5, {
        speedMin: 1.5, speedMax: 5, lifeMin: 0.18, lifeMax: 0.4, gravity: -8, dir: normal.clone().multiplyScalar(0.7), spread: 2.4,
      });
    } else if (hit.object.userData.barrel) {
      explodeBarrel(hit.object.userData.barrel);
    } else {
      sparks.burst(hit.point, '#ffd9a6', 4, { speedMin: 1, speedMax: 3.5, lifeMin: 0.15, lifeMax: 0.32, gravity: -8, dir: normal.clone().multiplyScalar(0.7), spread: 2.2 });
    }
  }
  if (anyHit) triggerHitmarker(anyKill, anyCrit);

  // Recoil, feedback, sound.
  player.fireCooldown = 1 / w.stats.fireRate;
  player.bloom = Math.min(1.25, player.bloom + (BLOOM_PER_SHOT[w.type] || 0.2));
  player.recoilPitch += (RECOIL[w.type] || 0.01) * (1 + player.bloom * 0.15);
  player.recoilYaw += (Math.random() - 0.5) * (RECOIL[w.type] || 0.01) * 0.7;
  player.fovKick = Math.max(player.fovKick, w.type === 'shotgun' || w.type === 'sniper' ? 0.9 : 0.25);
  vm.kick = 1;
  vm.flash = 0.05;
  const fl = vm.model && vm.model.userData.flash;
  if (fl) {
    fl.rotation.z = Math.random() * Math.PI * 2;
    fl.scale.setScalar(w.type === 'shotgun' || w.type === 'sniper' ? 1.4 : w.type === 'pistol' ? 1.0 : 0.8);
  }
  shake = Math.max(shake, w.type === 'shotgun' ? 0.24 : w.type === 'sniper' ? 0.22 : 0.07);
  audio.shoot(w.type);
  if (!w.infinite && w.mag <= 0 && w.reserve > 0) startReload();
  updateHudWeapons();
}

function tryJump() {
  if (state.mode !== 'playing' || !player.grounded) return;
  player.vel.y = 6.5;
  player.grounded = false;
  player.sprinting = false;
}

function startReload() {
  const w = activeWeapon();
  if (!w || player.reloading || player.swapTimer > 0) return;
  if (w.infinite) return;
  if (w.mag >= w.stats.mag) return;
  if (w.reserve <= 0) {
    if (w.mag <= 0) showToast('No reserve ammo for this gun. Switch weapons.', 1500);
    return;
  }
  player.reloading = true;
  player.reloadTimer = 0;
  player.reloadTotal = w.stats.reload / (1 + (player.gearMods.reload || 0) / 100);
  audio.reloadStart(w.type);
}
function finishReload() {
  if (!player.reloading) return;
  player.reloading = false;
  player.reloadTimer = 0;
  const w = activeWeapon();
  if (w) {
    const need = w.stats.mag - w.mag;
    if (need > 0) {
      const take = Math.min(need, w.reserve);
      w.mag += take;
      w.reserve -= take;
    }
  }
  audio.reloadDone();
  updateHudWeapons();
}
function cancelReload() {
  player.reloading = false;
  player.reloadTimer = 0;
}

function updateWeapon(dt, t) {
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  player.meleeCooldown = Math.max(0, player.meleeCooldown - dt);
  player.bombCooldown = Math.max(0, player.bombCooldown - dt);
  if (player.swapTimer > 0) player.swapTimer -= dt;
  // A click that captures the mouse or leaves a menu must not fire a round.
  if (state.time < (state.fireGuardUntil || 0)) { input.fireJustPressed = false; return; }
  if (input.fireJustPressed) input.fireBufferedAt = performance.now();
  if (player.reloading) {
    player.reloadTimer += dt;
    if (player.reloadTimer >= player.reloadTotal) finishReload();
    input.fireJustPressed = false;
    return;
  }
  const w = activeWeapon();
  if (!w) { input.fireJustPressed = false; return; }
  // A semi-automatic gun keeps a click for a moment if the gun is not ready yet.
  const want = w.auto ? input.fireHeld : bufferedClick(performance.now(), input.fireBufferedAt, input.fireJustPressed);
  if (want && player.fireCooldown <= 0 && player.swapTimer <= 0) {
    input.fireBufferedAt = -1e9;
    if (!w.infinite && w.mag <= 0) {
      if (w.reserve > 0) startReload();
      else {
        audio.empty();
        player.fireCooldown = 0.25;
        if (input.fireJustPressed) showToast('Out of ammo. Switch weapons with 1–4 or the mouse wheel.', 1500);
      }
    } else {
      fireWeapon(w);
    }
  }
  input.fireJustPressed = false;
}

function equipWeapon(index, animate = true) {
  const w = player.weapons[index];
  if (!w) return;
  if (player.reloading) cancelReload();
  player.slot = index;
  setViewmodel(w);
  vm.swap = animate ? 1 : 0;
  vm.sprintBlend = 0;
  player.swapTimer = animate ? 0.28 / (1 + (player.gearMods.swap || 0) / 100) : 0;
  player.fireCooldown = Math.max(player.fireCooldown, 0.16);
  updateHudWeapons();
}

function switchWeapon(index) {
  if (index === player.slot) return;
  if (!player.weapons[index]) {
    if (state.mode === 'playing') { audio.empty(); }
    return;
  }
  equipWeapon(index, true);
  audio.ui();
}

function cycleWeapon(dir) {
  for (let step = 1; step <= 4; step++) {
    const i = (player.slot + dir * step + 8) % 4;
    if (player.weapons[i]) { switchWeapon(i); return; }
  }
}

function onWeaponPicked(w) {
  const tier = RARITIES[w.rarity].tier;
  if (w.rarity === 'legendary') {
    countLegendary(w);
    audio.legendaryDrop();
    sparks.burst(new THREE.Vector3(player.pos.x - Math.sin(player.yaw) * 1.2, 1.15, player.pos.z - Math.cos(player.yaw) * 1.2), RARITIES.legendary.color, 30, { speedMin: 1.5, speedMax: 5, lifeMin: 0.4, lifeMax: 0.9, gravity: 1.2 });
    showToast(`LEGENDARY ACQUIRED — ${w.name}`, 2500);
  } else {
    audio.pickup(tier);
    showToast(`Picked up ${w.name}`, 1500);
  }
}

// `auto` is a walk-over pickup: the gun goes in a free slot without changing what you hold.
function pickupWeapon(pickup, auto = false) {
  if (!pickup || pickup.kind !== 'weapon' || !pickups.includes(pickup)) return;
  const w = pickup.weapon;
  const free = player.weapons.findIndex((x) => !x);
  if (free !== -1) {
    removePickupAt(pickup);
    player.weapons[free] = w;
    lendAmmo(w);
    if (!auto || !activeWeapon()) equipWeapon(free, false);
    else updateHudWeapons();
    onWeaponPicked(w);
    state.promptKey = '';
  } else {
    openInventory('swap', pickup);
  }
}

// ---------------------------------------------------------------------------
// Record, settings, pause
// ---------------------------------------------------------------------------
function refreshRecordUI() {
  els.menuBestWave.textContent = record.bestWave > 0 ? record.bestWave : '—';
  els.menuBestKills.textContent = record.totalKills || 0;
  els.menuBestLegs.textContent = record.legendaries || 0;
  els.hudBest.textContent = record.bestWave > 0 ? record.bestWave : '—';
}
// When the settings last changed. Records merge by maximum, so only settings need it.
let saveStamp = Number(savedSettings.updatedAt) || 0;
// The Google account that earned the local records, or '' for a fresh guest browser.
let recordOwner = String(readStorage('dust-and-bone-record-owner-v1', '') || '');
// Volume and mute live in the audio engine; everything else lives in `settings`.
function currentSettings() {
  return { ...settings, volume: audio.volume, muted: audio.muted };
}
function writeSettings() {
  writeStorage(SETTINGS_KEY, { ...currentSettings(), updatedAt: saveStamp });
}
function localSaveData() {
  const uid = getCloudStatus().user?.uid || '';
  // A browser tied to another account must not hand its records to the next account that
  // signs in. Guest records on a fresh browser still merge into the first account.
  return localRecordForAccount({
    record: { bestWave: record.bestWave, totalKills: record.totalKills, legendaries: record.legendaries },
    daily: readStorage(DAILY_KEY, null),
    settings: currentSettings(),
    updatedAt: saveStamp,
  }, recordOwner, uid);
}
// Take a merged cloud save from sign-in: records keep the best of both, settings come
// from the newer copy. Writes straight to local storage so it does not echo back up.
function applyCloudSave(save) {
  const uid = getCloudStatus().user?.uid || '';
  // syncNow already merged this device with the cloud, leaving out records that belong
  // to another account, so the merged record can be taken as it is.
  record.bestWave = save.record.bestWave;
  record.totalKills = save.record.totalKills;
  record.legendaries = save.record.legendaries;
  if (uid) {
    recordOwner = uid;
    writeStorage('dust-and-bone-record-owner-v1', recordOwner);
  }
  saveStamp = Math.max(saveStamp, save.updatedAt || 0);
  Object.assign(settings, normalizeSettings(save.settings));
  audio.setVolume(settings.volume);
  audio.setMuted(settings.muted);
  audio.setLevels(settings.ambience, settings.effects);
  writeStorage(RECORD_KEY, record);
  if (save.daily) writeStorage(DAILY_KEY, save.daily); else removeStorage(DAILY_KEY);
  writeSettings();
  refreshRecordUI();
  refreshDailyUI();
  syncSettingsUI(false);
}
function saveRecord() {
  writeStorage(RECORD_KEY, record);
  pushCloudSave();
}
// Add whatever this run has not yet counted toward the lifetime totals.
function bankRunTotals() {
  const run = state.run;
  record.totalKills += run.kills - (run.bankedKills || 0);
  record.legendaries += run.legendaryFound - (run.bankedLegendaries || 0);
  run.bankedKills = run.kills;
  run.bankedLegendaries = run.legendaryFound;
}

// A closed tab must not lose the run. The run can still go on if the page comes back.
function saveOnLeave() {
  if (state.mode === 'menu' || state.runRecorded || !state.run.startedAt) return;
  bankRunTotals();
  record.bestWave = Math.max(record.bestWave, state.wave);
  saveDailyResult();
  saveRecord();
}

// The Daily Pit keeps the best run for each day; it syncs with the cloud save too.
function saveDailyResult() {
  const s = state.seed;
  if (s.kind !== 'daily' || !state.run.startedAt) return;
  const result = { date: s.date, depth: state.wave, kills: state.run.kills };
  writeStorage(DAILY_KEY, betterDaily(readStorage(DAILY_KEY, null), result));
}
function refreshDailyUI() {
  const best = readStorage(DAILY_KEY, null);
  const today = dailySeed().date;
  els.dailyBest.textContent = best && best.date === today ? `TODAY'S BEST: DEPTH ${best.depth} · ${best.kills} KILLS` : 'NOT PLAYED TODAY';
}

function commitRunRecord(final = true) {
  if (final) {
    if (state.runRecorded || !state.run.startedAt) return;
    state.runRecorded = true;
    bankRunTotals();
  }
  record.bestWave = Math.max(record.bestWave, state.wave);
  saveDailyResult();
  saveRecord();
  refreshRecordUI();
  refreshDailyUI();
}

function saveSettings() {
  saveStamp = Date.now();
  writeSettings();
  pushCloudSave();
}
// Comfort controls on the pause screen: [element id, setting, slider units per 1.0].
const SETTING_SLIDERS = [['set-sensitivity', 'sensitivity', 100], ['set-fov', 'fov', 1], ['set-ambience', 'ambience', 100], ['set-effects', 'effects', 100]];
const SETTING_TOGGLES = [['set-invert', 'invertY'], ['set-shake', 'reduceShake'], ['set-flash', 'reduceFlash'], ['set-grain', 'grain'], ['set-lowq', 'lowQuality']];

function registerSettingControls() {
  for (const [id, key, scale] of SETTING_SLIDERS) {
    const el = document.getElementById(id);
    el.addEventListener('input', () => {
      settings[key] = Number(el.value) / scale;
      audio.setLevels(settings.ambience, settings.effects);
      saveSettings();
      syncSettingsUI(false);
    });
  }
  for (const [id, key] of SETTING_TOGGLES) {
    document.getElementById(id).addEventListener('click', () => {
      settings[key] = !settings[key];
      saveSettings();
      syncSettingsUI(false);
      applyGraphicsSettings();
      audio.ui();
    });
  }
}

// The low-quality preset caps resolution. Normal play can use up to MAX_PIXEL_RATIO.
function maxPixelRatio() {
  return settings.lowQuality ? Math.min(MAX_PIXEL_RATIO, 1) : MAX_PIXEL_RATIO;
}

// Film grain and hatching are part of the ink pass; the low-quality preset turns the
// whole pass and bloom off. Both are applied from settings whenever the UI syncs.
function applyGraphicsSettings() {
  const low = !!settings.lowQuality;
  document.body.classList.toggle('no-grain', low || !settings.grain);
  inkPass.uniforms.uGrain.value = settings.grain ? 1 : 0;
  inkPass.uniforms.uHatch.value = settings.grain ? 1 : 0;
  inkPass.enabled = !low;
  bloomPass.enabled = !low;
  const cap = maxPixelRatio();
  if (pixelRatio > cap) {
    pixelRatio = cap;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
}

function syncSettingsUI(showIndicator = false) {
  for (const [id, key, scale] of SETTING_SLIDERS) {
    const el = document.getElementById(id);
    el.value = String(Math.round(settings[key] * scale));
    el.nextElementSibling.textContent = key === 'fov' ? `${el.value}°` : `${el.value}%`;
  }
  for (const [id, key] of SETTING_TOGGLES) {
    const el = document.getElementById(id);
    el.textContent = settings[key] ? 'ON' : 'OFF';
    el.setAttribute('aria-pressed', String(settings[key]));
  }
  els.volumeSlider.value = String(Math.round(audio.volume * 100));
  els.btnMuteToggle.textContent = audio.muted ? 'SOUND OFF' : 'SOUND ON';
  if (showIndicator) {
    els.muteIndicator.textContent = audio.muted ? 'SOUND OFF' : 'SOUND ON';
    els.muteIndicator.classList.remove('hidden');
    clearTimeout(muteTimeout);
    muteTimeout = setTimeout(() => els.muteIndicator.classList.add('hidden'), 1300);
  }
  applyGraphicsSettings();
}
function toggleMute() {
  audio.init();
  audio.setMuted(!audio.muted);
  saveSettings();
  syncSettingsUI(true);
}

// ---------------------------------------------------------------------------
// Account bar: Google sign-in for cloud saves (hidden when cloud save is off)
// ---------------------------------------------------------------------------
function renderAccountUI(snapshot) {
  if (!els.accountBar) return;
  const s = snapshot || getCloudStatus();
  if (!s.ready) {
    els.accountBar.classList.add('hidden');
    return;
  }
  els.accountBar.classList.remove('hidden');
  const signedIn = !!s.user;
  const isError = s.status === 'error';
  els.accountBar.classList.toggle('signed-in', signedIn);
  els.accountBar.classList.toggle('is-error', isError);
  els.accountDot.classList.toggle('on', signedIn && !isError);
  let text, btn, disabled = false;
  if (signedIn) {
    const who = s.user.email || s.user.name || 'your Google account';
    if (s.status === 'syncing') text = `SYNCING ${who}…`;
    else if (s.status === 'saving') text = `SIGNED IN AS ${who} · SAVING…`;
    else if (isError) text = `${s.message || 'Sync failed. Your local save is safe.'} (${who})`;
    else text = `SIGNED IN AS ${who} · SAVES SYNCED`;
    btn = 'SIGN OUT';
  } else {
    if (s.status === 'connecting') { text = 'CHECKING GOOGLE SIGN-IN…'; btn = 'SIGN IN WITH GOOGLE'; disabled = true; }
    else if (s.message) { text = s.message; btn = 'TRY GOOGLE SIGN-IN AGAIN'; }
    else { text = 'PLAYING AS A GUEST · SIGN IN TO KEEP RECORDS ON EVERY DEVICE'; btn = 'SIGN IN WITH GOOGLE'; }
  }
  if (els.accountText.textContent !== text) els.accountText.textContent = text;
  if (els.accountBtn.textContent !== btn) els.accountBtn.textContent = btn;
  els.accountBtn.disabled = disabled;
}
function initAccount() {
  if (!cloudReady) return;
  renderAccountUI();
  onCloudChange(renderAccountUI);
  initCloud({ getLocalSave: localSaveData, applySave: applyCloudSave });
}

function renderPauseStats() {
  els.pauseSub.textContent = state.wave >= 10 ? 'The Pit waits. It always does.' : 'Catch your breath. They will not.';
  els.pauseStats.innerHTML = `
    <div class="ps-cell"><span>DEPTH</span><b>${state.wave}</b></div>
    <div class="ps-cell"><span>KILLS</span><b>${state.run.kills}</b></div>
    <div class="ps-cell"><span>CREDITS</span><b>${state.credits}</b></div>
    <div class="ps-cell"><span>LEVEL</span><b>${player.level}</b></div>
    <div class="ps-cell seed"><span>SEED</span><b>${escapeHTML(state.seed.label)}</b></div>`;
}

// Stop shooting and walking, and free the mouse for a menu.
function releaseControls() {
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  state.pointerFallback = false;
  state.prevHadLock = false;
  els.lookNote.classList.add('hidden');
  if (document.pointerLockElement === els.canvas) {
    try { document.exitPointerLock(); } catch (err) { /* ignore */ }
  }
  state.locked = false;
  document.body.classList.remove('playing-cursor');
  els.interactPrompt.classList.add('hidden');
  els.reloadIndicator.classList.add('hidden');
  els.ammoWarning.classList.add('hidden');
  state.promptKey = '';
}

function openPause() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  state.pointerFallback = false;
  els.lookNote.classList.add('hidden');
  state.prevHadLock = false;
  if (document.pointerLockElement === els.canvas) {
    try { document.exitPointerLock(); } catch (err) { /* ignore */ }
  }
  state.locked = false;
  document.body.classList.remove('playing-cursor');
  els.interactPrompt.classList.add('hidden');
  els.reloadIndicator.classList.add('hidden');
  els.ammoWarning.classList.add('hidden');
  renderPauseStats();
  els.pause.classList.remove('hidden');
  ensurePadFocus();
  audio.ui();
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  els.pause.classList.add('hidden');
  state.mode = 'playing';
  state.fireGuardUntil = state.time + 0.25;
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  audio.ui();
  requestLock();
}

// ---------------------------------------------------------------------------
// Field arsenal and backpack swaps
// ---------------------------------------------------------------------------
function openInventory(mode = 'manage', pickup = null) {
  if (mode === 'manage') {
    if (state.mode !== 'playing' && state.mode !== 'paused') return;
  } else if (mode === 'swap') {
    if (state.mode !== 'playing' || !pickup) return;
  }
  state.inventoryMode = mode;
  state.pendingDrop = pickup;
  state.selectedSlot = player.slot;
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  if (state.mode === 'playing') {
    state.inventoryReturn = 'playing';
    state.mode = 'inventory';
    state.pointerFallback = false;
    state.prevHadLock = false;
    els.lookNote.classList.add('hidden');
    if (document.pointerLockElement === els.canvas) {
      try { document.exitPointerLock(); } catch (err) { /* ignore */ }
    }
    state.locked = false;
    document.body.classList.remove('playing-cursor');
  } else {
    state.inventoryReturn = 'paused';
    state.mode = 'inventory';
    els.pause.classList.add('hidden');
  }
  els.interactPrompt.classList.add('hidden');
  els.reloadIndicator.classList.add('hidden');
  els.ammoWarning.classList.add('hidden');
  els.inventory.classList.remove('hidden');
  els.inventory.scrollTop = 0;
  renderInventory();
  ensurePadFocus();
  audio.ui();
}

function closeInventory() {
  if (state.mode !== 'inventory') return;
  state.inventoryMode = 'manage';
  state.pendingDrop = null;
  state.promptKey = '';
  els.inventory.classList.add('hidden');
  if (state.inventoryReturn === 'paused') {
    state.mode = 'paused';
    els.pause.classList.remove('hidden');
  } else {
    state.mode = 'playing';
    state.fireGuardUntil = state.time + 0.25;
    input.fireHeld = false;
  input.mouseFireHeld = false;
    input.fireJustPressed = false;
    requestLock();
  }
  ensurePadFocus();
  audio.ui();
}

function renderInventory() {
  const isSwap = state.inventoryMode === 'swap' && !!state.pendingDrop;
  const incoming = isSwap ? state.pendingDrop.weapon : null;
  if (isSwap && !player.weapons[state.selectedSlot]) state.selectedSlot = player.slot;
  const selected = state.selectedSlot;
  els.invKicker.textContent = isSwap ? 'BACKPACK FULL' : 'FIELD ARSENAL';
  els.invTitle.textContent = isSwap ? 'MAKE ROOM' : 'YOUR LOADOUT';
  els.invSub.textContent = isSwap
    ? `You found ${incoming.name}. Choose one of your guns to throw away, or leave it in the dust.`
    : 'Click a gun to inspect and equip it. Your worn gear is shown above. Press E on new gear to wear it; the old piece goes in your gear bag.';
  els.invStats.innerHTML = `<span>DEPTH<b>${state.wave}</b></span><span>KILLS<b>${state.run.kills}</b></span><span>CREDITS<b>${state.credits}</b></span><span>LEVEL<b>${player.level}</b></span>`;
  if (els.invGear) {
    els.invGear.innerHTML = GEAR_ORDER.map((slot) => (player.gear[slot] ? gearCardHTML(player.gear[slot], { active: true }) : emptyGearCardHTML(slot))).join('');
  }
  const sets = activeSets(player.gear);
  els.invSets.textContent = sets.length ? `ACTIVE: ${sets.map(setText).join(' · ')}` : 'Wear two pieces from one set for a bonus.';
  const locked = inCombat();
  els.invBag.innerHTML = player.bag.map((g, i) => `<div class="bag-item">${gearCardHTML(g, { compare: player.gear[g.slot] })}<div class="bag-actions"><button class="chip-btn" type="button" data-wear="${i}"${locked ? ' disabled' : ''}>WEAR</button><button class="chip-btn" type="button" data-drop="${i}">DROP</button></div></div>`).join('');
  els.invBagHint.textContent = `GEAR BAG ${player.bag.length}/${GEAR_BAG_SIZE} · ${locked ? 'Clear the fight to swap spares in.' : 'Spares you can swap in now.'}`;
  els.invIncoming.innerHTML = isSwap ? incomingCardHTML(incoming, player.weapons[selected]) : '';
  els.invGrid.innerHTML = player.weapons.map((w, i) => {
    if (!w) return emptyCardHTML(i);
    let cmp = null;
    if (isSwap) cmp = incoming;
    else if (i !== player.slot) cmp = player.weapons[player.slot];
    return lootCardHTML(w, { slot: i, selected: i === selected, active: !isSwap && i === player.slot, compare: cmp });
  }).join('');

  if (isSwap) {
    const old = player.weapons[selected];
    els.invActions.innerHTML = `<span class="inv-hint">Slot ${selected + 1}: ${old ? old.name : 'empty'}. ${old ? 'The old gun drops on the ground.' : ''}</span><button id="inv-swap" class="btn btn-primary">SWAP FOR INCOMING</button><button id="inv-leave" class="btn btn-ghost">LEAVE IT [ESC]</button>`;
  } else {
    const selW = player.weapons[selected];
    const isActive = selected === player.slot;
    const n = ownedCount();
    els.invActions.innerHTML = `<span class="inv-hint">Stats are compared to your equipped gun.</span><button id="inv-equip" class="btn btn-primary" ${(!selW || isActive) ? 'disabled' : ''}>${isActive ? 'EQUIPPED' : 'EQUIP SELECTED'}</button><button id="inv-drop" class="btn btn-ghost danger" ${(!selW || n <= 1) ? 'disabled' : ''}>DROP</button><button id="inv-close" class="btn btn-ghost">CLOSE [TAB]</button>`;
  }
}

function dropSelectedFromInventory() {
  const idx = state.selectedSlot;
  const w = player.weapons[idx];
  if (!w || ownedCount() <= 1) return;
  player.weapons[idx] = null;
  const dx = -Math.sin(player.yaw) * 2.0 + Math.cos(player.yaw) * 0.9;
  const dz = -Math.cos(player.yaw) * 2.0 - Math.sin(player.yaw) * 0.9;
  spawnWeaponPickup(w, player.pos.x + dx, player.pos.z + dz, { arc: true, silent: true, manual: true });
  if (idx === player.slot) {
    cancelReload();
    const next = player.weapons.findIndex((x) => x);
    if (next >= 0) equipWeapon(next, false);
    else { player.slot = 0; updateHudWeapons(); }
  } else {
    updateHudWeapons();
  }
  state.selectedSlot = player.slot;
  state.promptKey = '';
  renderInventory();
  showToast(`Dropped ${w.name}. It is on the ground in front of you.`, 1800);
  audio.ui();
}

function doSwap() {
  if (state.inventoryMode !== 'swap' || !state.pendingDrop) return;
  const inc = state.pendingDrop.weapon;
  const idx = state.selectedSlot;
  const old = player.weapons[idx];
  removePickupAt(state.pendingDrop);
  player.weapons[idx] = inc;
  lendAmmo(inc);
  state.inventoryMode = 'manage';
  state.pendingDrop = null;
  state.promptKey = '';
  equipWeapon(idx, true);
  onWeaponPicked(inc);
  if (old) {
    const dx = -Math.sin(player.yaw) * 2.0 + Math.cos(player.yaw) * 0.9;
    const dz = -Math.cos(player.yaw) * 2.0 - Math.sin(player.yaw) * 0.9;
    spawnWeaponPickup(old, player.pos.x + dx, player.pos.z + dz, { arc: true, silent: true, manual: true });
  }
  closeInventory();
}

function handleInventoryAction(id) {
  if (state.mode !== 'inventory') return;
  if (id === 'inv-close' || id === 'inv-leave') closeInventory();
  else if (id === 'inv-equip') {
    if (state.selectedSlot !== player.slot && player.weapons[state.selectedSlot]) {
      equipWeapon(state.selectedSlot, true);
      closeInventory();
    }
  } else if (id === 'inv-drop') dropSelectedFromInventory();
  else if (id === 'inv-swap') doSwap();
}

// ---------------------------------------------------------------------------
// End states
// ---------------------------------------------------------------------------
function findBestWeapon() {
  let best = null, bestTier = -1;
  for (const w of player.weapons) {
    if (!w) continue;
    const tier = RARITIES[w.rarity].tier;
    if (tier > bestTier || (tier === bestTier && best && w.score > best.score)) { best = w; bestTier = tier; }
  }
  return best;
}

function gradesText(g) {
  const gr = g || { swift: 0, steady: 0, scraped: 0 };
  return `${gr.swift || 0} / ${gr.steady || 0} / ${gr.scraped || 0}`;
}

function renderEndStats(container) {
  const best = findBestWeapon();
  const elapsed = Math.max(0, performance.now() - state.run.startedAt);
  const mins = Math.floor(elapsed / 60000);
  const secs = Math.floor(elapsed / 1000) % 60;
  const cells = [
    ['DEPTH REACHED', state.wave, ''],
    ['KILLS', state.run.kills, ''],
    ['CREDITS EARNED', state.credits + (state.run.creditsSpent || 0), ''],
    ['LEGENDARIES FOUND', state.run.legendaryFound, 'legendary'],
    ['LEVEL', player.level, ''],
    ['BEST GUN', best ? best.name : '—', 'best'],
    ['TIME IN THE PIT', `${mins}:${String(secs).padStart(2, '0')}`, ''],
    ['DAMAGE DEALT', Math.round(state.run.damageDealt).toLocaleString('en-US'), ''],
    ['SWIFT / STEADY / SCRAPED', gradesText(state.run.grades), ''],
    ['SEED', escapeHTML(state.seed.label), 'seed'],
  ];
  container.innerHTML = cells.map(([label, val, cls]) => `<div class="es-cell ${cls}"><span>${label}</span><b>${val}</b></div>`).join('');
  state.summary = runSummary({
    outcome: state.mode === 'victory' ? 'Won' : state.mode === 'sealed' ? 'Sealed in' : 'Fell',
    depth: state.wave, kills: state.run.kills, seed: state.seed.label,
    dailyDate: state.seed.kind === 'daily' ? state.seed.date : null,
    gun: best ? best.name : null, seconds: elapsed / 1000, grades: state.run.grades,
  });
  for (const button of document.querySelectorAll('.btn-summary')) button.textContent = 'COPY SUMMARY';
}

function copySummary(button) {
  const done = (ok) => { button.textContent = ok ? 'COPIED' : 'COULD NOT COPY'; };
  if (!navigator.clipboard || !state.summary) { done(false); return; }
  navigator.clipboard.writeText(state.summary).then(() => done(true), () => done(false));
}

// Results screens ignore keys and pad buttons briefly, so a reload or jump pressed
// as the run ends does not skip past them.
const END_SCREEN_GRACE_MS = 800;
function endScreenReady() {
  return performance.now() - state.endedAt >= END_SCREEN_GRACE_MS;
}

function die() {
  if (state.mode !== 'playing') return;
  state.endedAt = performance.now();
  state.clock.active = false;
  state.mode = 'dead';
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  state.pointerFallback = false;
  state.prevHadLock = false;
  els.lookNote.classList.add('hidden');
  if (document.pointerLockElement === els.canvas) {
    try { document.exitPointerLock(); } catch (err) { /* ignore */ }
  }
  state.locked = false;
  document.body.classList.remove('playing-cursor');
  els.interactPrompt.classList.add('hidden');
  els.reloadIndicator.classList.add('hidden');
  els.ammoWarning.classList.add('hidden');
  els.bossBar.classList.add('hidden');
  els.gateNote.classList.add('hidden');
  commitRunRecord(true);
  const lines = [
    'The Ashen Choir drags another name into the dust.',
    `Depth ${state.wave} kept its promise.`,
    'The Pit remembers everything. Especially this.',
    'Another gun. Another ghost.',
  ];
  els.deathLine.textContent = pickRandom(lines);
  renderEndStats(els.deathStats);
  els.death.classList.remove('hidden');
  ensurePadFocus();
}

function showVictory() {
  if (state.mode !== 'playing') return;
  state.mode = 'victory';
  state.endedAt = performance.now();
  state.victoryPending = false;
  state.victoryTimer = 0;
  state.victoryShown = true;
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  state.pointerFallback = false;
  state.prevHadLock = false;
  els.lookNote.classList.add('hidden');
  if (document.pointerLockElement === els.canvas) {
    try { document.exitPointerLock(); } catch (err) { /* ignore */ }
  }
  state.locked = false;
  document.body.classList.remove('playing-cursor');
  els.interactPrompt.classList.add('hidden');
  els.reloadIndicator.classList.add('hidden');
  els.ammoWarning.classList.add('hidden');
  els.gateNote.classList.add('hidden');
  els.bossBar.classList.add('hidden');
  record.bestWave = Math.max(record.bestWave, 10);
  saveRecord();
  refreshRecordUI();
  renderEndStats(els.victoryStats);
  els.victory.classList.remove('hidden');
  ensurePadFocus();
  audio.waveClear();
}

function continueEndless() {
  if (state.mode !== 'victory') return;
  els.victory.classList.add('hidden');
  state.mode = 'playing';
  state.victoryPending = false;
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  audio.ui();
  enterPrep();
  requestLock();
}

// ---------------------------------------------------------------------------
// Field manual
// ---------------------------------------------------------------------------
function openManual() {
  if (state.mode !== 'menu' || state.manualOpen) return;
  state.manualOpen = true;
  els.menu.classList.add('hidden');
  els.manual.classList.remove('hidden');
  if (els.manualScroll) els.manualScroll.scrollTop = 0;
  ensurePadFocus();
}
function closeManual() {
  if (!state.manualOpen) return;
  state.manualOpen = false;
  els.manual.classList.add('hidden');
  els.menu.classList.remove('hidden');
  ensurePadFocus();
}

// ---------------------------------------------------------------------------
// Floors: random dungeons, room ambushes and the rune gate
// ---------------------------------------------------------------------------
const FLOOR_TITLES = ['FIRST BLOOD', 'THE CHOIR WAKES', 'DUST AND SCREAMING', 'NO GODS LEFT', 'SOMETHING BIGGER', 'ASH AND IRON', 'THEY KEEP COMING', 'THE PIT HUNGERS', 'NO WAY OUT', 'THE HERALD'];
const MENU_SEED = 20261227;

function setGateNote(show, label, sub) {
  if (!show) { els.gateNote.classList.add('hidden'); return; }
  const labelEl = els.gateNote.querySelector('.int-label');
  if (labelEl && label != null) labelEl.textContent = label;
  if (sub != null) els.gateSub.textContent = sub;
  els.gateNote.classList.remove('hidden');
}

// ---------------------------------------------------------------------------
// Ash Clock: the floor timer. It runs until the floor is cleared or it seals.
// ---------------------------------------------------------------------------
const GRADE_LABEL = { swift: 'SWIFT', steady: 'STEADY', scraped: 'SCRAPED' };
const GRADE_CREDIT_MULT = { swift: 1.6, steady: 1.25, scraped: 1 };

function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function resetClock() {
  state.clock = { active: false, started: false, limit: 0, left: 0, base: 0, carry: 0, bonus: 0, grace: 0, grade: null, lastBell: false, sealed: false, carryNext: 0 };
}

// Build the timer for a fresh floor: floor limit + carried time + sigil seconds.
function startFloorClock(layout) {
  const base = layout && layout.clockLimit ? layout.clockLimit : 0;
  const carryNext = state.clock ? (state.clock.carryNext || 0) : 0;
  const carry = Math.min(CLOCK_CARRY_CAP, carryNext);
  const bonus = Math.round(player.gearMods.clock || 0);
  const bought = state.boughtTime || 0;
  state.boughtTime = 0;
  const limit = base + carry + bonus + bought;
  // Dungeon floors give the entry room as a safe starting space: the clock does
  // not start until the player steps out of it.
  const dungeon = !!(layout && layout.kind === 'dungeon');
  const started = base > 0 && !dungeon;
  state.clock = {
    active: started, started, limit, left: limit, base, carry, bonus, grace: started ? 0.9 : 0,
    grade: null, lastBell: false, sealed: false, carryNext: 0, bought,
  };
}

function playerLeftEntryRoom() {
  const layout = state.layout;
  if (!layout || layout.kind !== 'dungeon') return true;
  const r = layout.rooms && layout.rooms[0];
  if (!r) return true;
  const x = player.pos.x, z = player.pos.z;
  if (x < r.minX - 0.6 || x > r.maxX + 0.6 || z < r.minZ - 0.6 || z > r.maxZ + 0.6) return true;
  return Math.hypot(x - layout.entry.x, z - layout.entry.z) > 4.5;
}

function updateClock(dt) {
  const c = state.clock;
  if (!c || !c.limit || c.sealed) return;
  if (state.mode !== 'playing') return;
  if (!c.started) {
    if (state.waveInProgress && playerLeftEntryRoom()) {
      c.started = true;
      c.active = true;
      c.grace = 0.9;
    } else {
      return;
    }
  }
  if (!c.active || !state.waveInProgress) return;
  if (c.grace > 0) { c.grace = Math.max(0, c.grace - dt); return; }
  const before = c.left;
  c.left = Math.max(0, c.left - dt);
  // One tick a second for the last ten, two a second for the last five.
  if (c.left > 0 && c.left <= 10) {
    const step = c.left <= 5 ? 2 : 1;
    if (Math.ceil(c.left * step) < Math.ceil(before * step)) audio.clockTick(c.left <= 5);
  }
  if (!c.lastBell && c.left <= 10) {
    c.lastBell = true;
    showBanner('LAST BELL', '10 SECONDS', 'Clear the floor. The gate is about to seal.', 1700, true);
    audio.waveStart();
  }
  if (c.left <= 0) sealFloor();
}

// Stop the clock on a cleared floor. Returns the grade, time used and carried time.
function settleClockOnClear() {
  const c = state.clock;
  if (!c.active) return null;
  c.active = false;
  c.left = Math.max(0, c.left);
  c.grade = clockGrade(c.left, c.limit);
  c.carryNext = clockCarry(c.left);
  if (state.run.grades) state.run.grades[c.grade] = (state.run.grades[c.grade] || 0) + 1;
  return { grade: c.grade, used: Math.max(0, c.limit - c.left), left: c.left, limit: c.limit, carry: c.carryNext, cache: false };
}

// One gear piece waits near the gate for a STEADY or SWIFT clear. The faster the clear,
// the better the piece: rare+ for SWIFT, epic+ from depth 8.
function spawnTimeCache(res, layout) {
  if (!layout || !layout.portal) return;
  const minRarity = res.grade === 'swift' ? (state.wave >= 8 ? 'epic' : 'rare') : 'uncommon';
  const g = generateGear({ level: lootLevel() + 1, minRarity, luck: 1 + (player.gearMods.luck || 0) });
  const portal = layout.portal;
  const candidates = [
    [portal.x - portal.dx * 2.0 - portal.dz * 1.4, portal.z - portal.dz * 2.0 + portal.dx * 1.4],
    [portal.x - portal.dx * 2.0, portal.z - portal.dz * 2.0],
    [layout.exit.x, layout.exit.z],
  ];
  let px = candidates[2][0], pz = candidates[2][1];
  for (const [x, z] of candidates) {
    const [gx, gz] = layout.cellOf(x, z);
    if (layout.floorAt(gx, gz)) { px = x; pz = z; break; }
  }
  spawnGearPickup(g, px, pz, { arc: false });
  res.cache = true;
}

function updateClockHud() {
  const c = state.clock;
  const el = els.ashClock;
  if (!el) return;
  el.classList.toggle('hidden', !c.limit);
  if (!c.limit) return;
  const frac = clamp(c.left / c.limit, 0, 1);
  els.ashClockFill.style.width = `${(frac * 100).toFixed(1)}%`;
  const warn = c.active && c.left <= 15;
  el.classList.toggle('warn', warn);
  el.classList.toggle('done', !c.active && !c.sealed);
  el.classList.toggle('sealed', !!c.sealed);
  if (c.sealed) {
    el.dataset.grade = 'sealed';
    els.ashClockLabel.textContent = 'ASH CLOCK · SEALED';
    els.ashClockTime.textContent = '0:00';
  } else if (!c.started) {
    el.dataset.grade = '';
    els.ashClockLabel.textContent = 'ASH CLOCK · STANDBY';
    els.ashClockTime.textContent = formatDuration(c.left);
  } else if (!c.active) {
    el.dataset.grade = c.grade || '';
    els.ashClockLabel.textContent = `ASH CLOCK · ${GRADE_LABEL[c.grade] || 'CLEARED'}`;
    els.ashClockTime.textContent = formatDuration(c.left);
  } else {
    el.dataset.grade = '';
    els.ashClockLabel.textContent = 'ASH CLOCK';
    els.ashClockTime.textContent = formatDuration(c.left);
  }
  const extra = (c.carry || 0) + (c.bonus || 0) + (c.bought || 0);
  const extraText = c.active ? (extra > 0 ? `+${extra}s` : '') : (c.carryNext > 0 ? `+${Math.min(CLOCK_CARRY_CAP, c.carryNext)}s next` : '');
  if (els.ashClockExtra.textContent !== extraText) els.ashClockExtra.textContent = extraText;
}

// Time is up: the gate turns to stone and the run ends. The player does not die.
function sealFloor() {
  if (state.mode !== 'playing' || state.floorCleared) return;
  const c = state.clock;
  c.active = false;
  c.sealed = true;
  c.left = 0;
  state.mode = 'sealed';
  state.endedAt = performance.now();
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  state.pointerFallback = false;
  state.prevHadLock = false;
  els.lookNote.classList.add('hidden');
  if (document.pointerLockElement === els.canvas) {
    try { document.exitPointerLock(); } catch (err) { /* ignore */ }
  }
  state.locked = false;
  document.body.classList.remove('playing-cursor');
  els.interactPrompt.classList.add('hidden');
  els.reloadIndicator.classList.add('hidden');
  els.ammoWarning.classList.add('hidden');
  els.bossBar.classList.add('hidden');
  els.gateNote.classList.add('hidden');
  updateClockHud();
  commitRunRecord(true);
  const lines = [
    'The Ash Clock hit zero. The gate turned to stone.',
    'You did not fall to the Choir. You simply ran out of time.',
    `Depth ${state.wave} did not fall in time.`,
    'The Pit only opens for the quick.',
  ];
  els.sealedLine.textContent = pickRandom(lines);
  renderEndStats(els.sealedStats);
  els.sealed.classList.remove('hidden');
  ensurePadFocus();
  audio.gateSealed();
}

function clearFloorEntities() {
  returnAmmo();
  state.prep = false;
  for (const e of enemies) {
    scene.remove(e.group);
    disposeTree(e.group);
    if (e.barEl) e.barEl.remove();
  }
  enemies.length = 0;
  for (const p of [...pickups]) removePickupAt(p);
  pickups.length = 0;
  for (const b of bolts) scene.remove(b.group);
  bolts.length = 0;
  clearBombs();
  clearTracers();
  sparks.reset();
  dust.reset();
  els.enemyBars.innerHTML = '';
  els.floaters.innerHTML = '';
  els.lootFeed.innerHTML = '';
  state.boss = null;
  els.bossBar.classList.add('hidden');
  els.bossFill.classList.remove('enraged');
  state.nearestPickup = null;
  state.promptKey = '';
  state.floorSpawns = [];
  state.pit = { waves: 0, waveIndex: -1, queue: [], nextWaveTimer: 0 };
  state.waveInProgress = false;
  state.floorCleared = false;
  state.gateOpen = false;
  state.victoryPending = false;
  state.victoryTimer = 0;
  els.gateNote.classList.add('hidden');
  els.interactPrompt.classList.add('hidden');
  els.reloadIndicator.classList.add('hidden');
  els.ammoWarning.classList.add('hidden');
  state.rayTargets = [];
}

// Build a fresh random floor, move the player to its entry pad and arm the ambushes.
function beginFloor(n, seed) {
  const layout = generateLayout({ depth: n, seed: seed ?? floorSeed(state.seed.seed, n) });
  state.layout = layout;
  state.wave = n;
  state.waveInProgress = true;
  state.floorCleared = false;
  state.gateOpen = false;
  state.discovered = new Set();
  state.flowTimer = 0;
  state.pit = { waves: 0, waveIndex: -1, queue: [], nextWaveTimer: 0 };
  state.floorSpawns = layout.waves ? [] : layout.spawns.map((s) => ({ ...s, awake: false }));
  if (layout.waves) {
    state.pit.waves = layout.waves.length;
    state.pit.nextWaveTimer = 0.9;
  }
  world.setFloor(layout);
  refreshWorldHitMeshes();
  rebuildRayTargets();
  layout.updateFlow(layout.entry.x, layout.entry.z);
  if (layout.chest) spawnChest(layout.chest);
  player.pos.set(layout.entry.x, 0, layout.entry.z);
  player.vel.set(0, 0, 0);
  player.yaw = layout.entry.yaw;
  player.pitch = 0;
  player.grounded = true;
  player.sprinting = false;
  player.strafeAmt = 0;
  cancelReload();
  revealAroundPlayer();
  els.hudWave.textContent = n;
  els.hudWaveTotal.textContent = '∞';
  if (layout.kind === 'boss') {
    if (n === 10) showBanner('DEPTH 10 · FINAL CHAMPION', 'HERALD OF ASH', 'Kill the champion. Break the Choir.', 3200, true);
    else showBanner(`DEPTH ${n} · CHAMPION`, CHAMPIONS[layout.champion].name, CHAMPIONS[layout.champion].rule, 3000, true);
  } else if (layout.kind === 'arena') {
    showBanner(`DEPTH ${n} · THE PIT`, 'ARENA · HOLD THE PIT', `Survive ${layout.waves.length} waves. The gate opens when the pit is empty.`, 2800, false);
  } else {
    showBanner(`DEPTH ${n}`, FLOOR_TITLES[n - 1] || 'DEEPER STILL', n === 1 ? 'Gear up. Beat the Ash Clock. Go down.' : 'New ground. Same hunger.', 2500, false);
  }
  // Arm the Ash Clock and fire floor-start gear effects.
  startFloorClock(layout);
  if (player.gearMods.effects.warden) player.shield = player.maxShield;
  // Depth 1 always hands over a Plating and Boots so the gear system shows up at once.
  if (n === 1) {
    const dx = layout.exit.x - layout.entry.x, dz = layout.exit.z - layout.entry.z;
    const dl = Math.hypot(dx, dz) || 1;
    const fx = layout.entry.x + (dx / dl) * 3.2, fz = layout.entry.z + (dz / dl) * 3.2;
    spawnGearPickup(generateGear({ slot: 'plating', rarity: 'common', level: 1 }), fx + 1.1, fz, { arc: false, silent: true });
    spawnGearPickup(generateGear({ slot: 'boots', rarity: 'common', level: 1 }), fx - 1.1, fz, { arc: false, silent: true });
    showToast('You are only human. Your gear is the difference. Walk over the plating and boots.', 3200);
  }
  audio.waveStart();
  updateVitalsHud();
  updateHudDynamic(0);
}

// --- Prep room ---------------------------------------------------------------
// The safe room between depths: no clock, targets to try guns on, the loot you
// carried in, the Ash Market and an arsenal bench. Its gate leads down.
function enterPrep() {
  if (state.mode !== 'playing' || state.prep) return;
  const loot = pickups.filter((p) => p.kind === 'weapon' || p.kind === 'gear').map((p) => ({ weapon: p.weapon, gear: p.gear, manual: p.manual }));
  clearFloorEntities();
  state.prep = true;
  const layout = generateLayout({ depth: state.wave, seed: floorSeed(state.seed.seed, state.wave), prep: true });
  state.layout = layout;
  state.waveInProgress = false;
  state.floorCleared = true;
  state.gateOpen = true;
  state.discovered = new Set();
  // Stop the Ash Clock but keep the time it carries to the next depth.
  state.clock.active = false;
  state.clock.limit = 0;
  world.setFloor(layout);
  world.setPortalOpen(true);
  refreshWorldHitMeshes();
  player.pos.set(layout.entry.x, 0, layout.entry.z);
  player.vel.set(0, 0, 0);
  player.yaw = layout.entry.yaw;
  player.pitch = 0;
  player.grounded = true;
  cancelReload();
  revealAroundPlayer();

  const room = layout.rooms[0];
  // Targets down the right side, near to far.
  for (const z of [room.cz + 3, room.cz - 2.5, room.cz - 8]) spawnDummy(room.cx + 6.5, z);
  // Loot carried from the floor, laid out in rows on the left. When there are more
  // than six rows, the rows squeeze together instead of putting two items on one spot.
  const cols = 3;
  const rows = Math.max(1, Math.ceil(loot.length / cols));
  const stepZ = Math.min(2.4, 11.5 / Math.max(1, rows - 1));
  loot.forEach((item, i) => {
    const x = room.minX + 2.2 + (i % cols) * 2.4;
    const z = room.cz - 7 + Math.floor(i / cols) * stepZ;
    if (item.weapon) spawnWeaponPickup(item.weapon, x, z, { arc: false, silent: true, manual: item.manual });
    else spawnGearPickup(item.gear, x, z, { arc: false, silent: true, manual: item.manual });
  });
  spawnMarketStall(layout, [room.minX + 3.2, room.maxZ - 4]);
  spawnBench(room.maxX - 3.2, room.maxZ - 4);
  for (const w of player.weapons) lendAmmo(w);
  rebuildRayTargets();
  updateHudWeapons();
  state.fireGuardUntil = state.time + 0.3;
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  showBanner(`DEPTH ${state.wave} CLEARED`, 'PREP ROOM', 'No clock. Try your guns, then take the gate down.', 3000, false);
}

// A practice target: takes hits and shows damage, never fights back or dies.
function spawnDummy(x, z) {
  const e = spawnEnemy('choirman', x, z);
  e.dummy = true;
  const name = e.barEl && e.barEl.querySelector('.eb-name');
  if (name) name.textContent = 'PRACTICE TARGET';
}

function spawnBench(x, z) {
  const group = new THREE.Group();
  const wood = toonMaterial(0x5a3b2c), iron = toonMaterial(0x4b454e), gold = toonMaterial(0xd9a43c);
  group.add(boxMesh(2.2, 0.16, 0.9, wood, { pos: [0, 0.95, 0], ink: 1.04, castShadow: true }));
  for (const side of [-0.95, 0.95]) group.add(boxMesh(0.14, 0.9, 0.7, iron, { pos: [side, 0.45, 0], ink: 1.08 }));
  group.add(boxMesh(2.2, 1.0, 0.1, wood, { pos: [0, 1.55, -0.4], ink: 1.04 }));
  for (const dx of [-0.7, 0, 0.7]) group.add(boxMesh(0.5, 0.14, 0.12, iron, { pos: [dx, 1.55, -0.3], ink: 1.12 }));
  group.add(boxMesh(0.4, 0.12, 0.3, gold, { pos: [0.6, 1.09, 0.1], ink: 1.1 }));
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z);
  scene.add(group);
  pickups.push({ id: nextPickupId++, kind: 'bench', group, x, z, y: 0, settled: true, age: 0 });
}

// Cursed chest: opening it wakes its guards and throws out rare loot.
function spawnChest(chest) {
  const group = new THREE.Group();
  const wood = toonMaterial(0x3b2440), iron = toonMaterial(0x4b454e), gold = toonMaterial(0xd9a43c);
  group.add(boxMesh(1.3, 0.62, 0.8, wood, { pos: [0, 0.31, 0], ink: 1.05, castShadow: true }));
  for (const x of [-0.46, 0.46]) group.add(boxMesh(0.12, 0.66, 0.84, iron, { pos: [x, 0.32, 0], ink: 1.06 }));
  const lid = new THREE.Group();
  lid.position.set(0, 0.62, -0.4);
  lid.add(boxMesh(1.34, 0.26, 0.84, wood, { pos: [0, 0.13, 0.4], ink: 1.05, castShadow: true }));
  for (const x of [-0.46, 0.46]) lid.add(boxMesh(0.12, 0.3, 0.88, iron, { pos: [x, 0.13, 0.4], ink: 1.06 }));
  lid.add(boxMesh(0.2, 0.22, 0.08, gold, { pos: [0, 0.04, 0.84], ink: 1.12 }));
  group.add(lid);
  const seal = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 28), new THREE.MeshBasicMaterial({ color: 0xc04bff, fog: false }));
  seal.rotation.x = -Math.PI / 2;
  seal.position.y = 1.35;
  group.add(seal);
  group.position.set(chest.x, 0, chest.z);
  scene.add(group);
  pickups.push({ id: nextPickupId++, kind: 'chest', group, lid, seal, guards: chest.guards, room: chest.room, x: chest.x, z: chest.z, y: 0, settled: true, age: 0, opened: false });
}

function openChest(p) {
  // The curse is only live while the floor still is.
  if (p.opened || !state.waveInProgress) return;
  p.opened = true;
  p.seal.visible = false;
  p.lid.rotation.x = -1.9;
  state.promptKey = null;
  const level = lootLevel();
  spawnWeaponPickup(generateWeapon({ minRarity: 'rare', luck: 2, level: level + 1 }), p.x - 0.5, p.z + 0.2, { arc: true });
  spawnGearPickup(generateGear({ minRarity: 'rare', luck: 2, level: level + 1 }), p.x + 0.5, p.z + 0.2, { arc: true });
  // Guards step out around the chest, on open floor, never on top of the player.
  let placed = 0;
  for (let i = 0; i < 16 && placed < p.guards.length; i++) {
    const a = (i / 16) * Math.PI * 2 * 3 + 0.4;
    const x = p.x + Math.cos(a) * 3.2, z = p.z + Math.sin(a) * 3.2;
    const [gx, gz] = state.layout.cellOf(x, z);
    if (!state.layout.floorAt(gx, gz) || wallBetween(p.x, p.z, x, z) || Math.hypot(x - player.pos.x, z - player.pos.z) < 3) continue;
    spawnEnemy(p.guards[placed++], x, z);
  }
  // A cramped corner still owes the fight.
  for (; placed < p.guards.length; placed++) spawnEnemy(p.guards[placed], p.x, p.z);
  audio.bossRoar();
  shake = Math.max(shake, 0.3);
  sparks.burst(new THREE.Vector3(p.x, 1, p.z), '#c04bff', 40, { speedMin: 2, speedMax: 8, lifeMin: 0.3, lifeMax: 0.8, gravity: -3 });
  showBanner('THE CURSE WAKES', 'CURSED CHEST', 'Its guards want it back.', 1800);
}

// Practice shots are free: fill each gun in the prep room, then put its ammo back on the way out.
function lendAmmo(w) {
  if (!state.prep || !w || w.infinite || state.lentAmmo.has(w)) return;
  state.lentAmmo.set(w, { mag: w.mag, reserve: w.reserve });
  w.mag = w.stats.mag;
  w.reserve = Math.max(w.reserve, w.stats.mag * 5);
}

function returnAmmo() {
  if (!state.lentAmmo.size) return;
  for (const [w, ammo] of state.lentAmmo) Object.assign(w, ammo);
  state.lentAmmo.clear();
  updateHudWeapons();
}

// Leave the cleared floor through the rune gate and generate the next one.
function descendFloor() {
  if (state.mode !== 'playing') return;
  const next = state.wave + 1;
  clearFloorEntities();
  beginFloor(next);
  state.fireGuardUntil = state.time + 0.3;
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  if (next === 11) showToast('Endless descent. The Choir has no bottom.', 2600);
}

// Mark the player's cell (and the room around it) as mapped.
function revealAroundPlayer() {
  const layout = state.layout;
  if (!layout) return;
  const [cx, cz] = layout.cellOf(player.pos.x, player.pos.z);
  if (!layout.floorAt(cx, cz)) return;
  const key = layout.index(cx, cz);
  if (state.discovered.has(key)) return;
  state.discovered.add(key);
  const ri = layout.roomAt[key];
  if (ri >= 0) {
    const r = layout.rooms[ri];
    for (let z = r.z; z < r.z + r.h; z++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (layout.floorAt(x, z)) state.discovered.add(layout.index(x, z));
      }
    }
  }
}

function wakeRoom(roomId) {
  for (const s of state.floorSpawns) {
    if (s.awake || s.room !== roomId) continue;
    s.awake = true;
    spawnEnemy(s.kind, s.x, s.z);
  }
}

// Champion check: the Herald is sleeping in a pack, waiting in a wave queue, or alive.
function bossStanding() {
  const layout = state.layout;
  if (!layout || !layout.isBoss) return false;
  if (state.floorSpawns.some((s) => s.boss)) return true;
  const pit = state.pit;
  if (pit.queue.some((s) => s.boss)) return true;
  if (layout.waves) {
    for (let i = Math.max(0, pit.waveIndex + 1); i < layout.waves.length; i++) {
      if (layout.waves[i].some((s) => s.boss)) return true;
    }
  }
  return enemies.some((e) => !e.dead && e.kind === 'herald');
}

// Enemies still to come on the current arena floor (queued plus later waves).
function pitPending() {
  const layout = state.layout, pit = state.pit;
  let n = pit.queue.length;
  if (layout && layout.waves) {
    for (let i = Math.max(0, pit.waveIndex + 1); i < layout.waves.length; i++) n += layout.waves[i].length;
  }
  return n;
}

// Send one arena wave into the pit, one enemy after another.
function startPitWave(i) {
  const layout = state.layout;
  if (!layout || !layout.waves || !layout.waves[i]) return;
  const pit = state.pit;
  pit.waveIndex = i;
  pit.nextWaveTimer = 1.6;
  pit.queue = layout.waves[i].map((s, k) => ({ ...s, spawnAt: state.time + 0.12 + k * 0.34 }));
  if (i > 0) {
    showBanner(`PIT WAVE ${i + 1} / ${pit.waves}`, 'THEY COME', i + 1 === pit.waves ? 'Last wave. Empty the pit.' : 'Hold your ground.', 1300, false);
    audio.waveStart();
  }
}

function updatePitFloor(dt) {
  const layout = state.layout, pit = state.pit;
  // Release queued enemies when their turn comes.
  if (pit.queue.length > 0) {
    for (let i = pit.queue.length - 1; i >= 0; i--) {
      if (pit.queue[i].spawnAt > state.time) continue;
      const s = pit.queue[i];
      pit.queue.splice(i, 1);
      // Never drop an enemy on top of the player: push the spawn point away.
      let x = s.x, z = s.z;
      const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz);
      if (d < 3.0) {
        const nx = player.pos.x + (dx / (d || 1)) * 3.6, nz = player.pos.z + (dz / (d || 1)) * 3.6;
        const [gx, gz] = layout.cellOf(nx, nz);
        if (layout.floorAt(gx, gz)) { x = nx; z = nz; }
      }
      spawnEnemy(s.kind, x, z);
    }
  }
  // Start the first wave, then the next one once the pit is empty again.
  if (enemies.some((e) => !e.dead)) return;
  if (pit.queue.length > 0) return;
  if (pit.waveIndex + 1 >= pit.waves) return;
  pit.nextWaveTimer -= dt;
  if (pit.nextWaveTimer <= 0) startPitWave(pit.waveIndex + 1);
}

function endFloor() {
  const cleared = state.wave;
  const layout = state.layout;
  const flat = !!(layout && layout.waves);
  state.waveInProgress = false;
  state.floorCleared = true;
  state.gateOpen = true;
  world.setPortalOpen(true);
  audio.waveClear();
  player.shield = player.maxShield;
  player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.15));

  // Settle the Ash Clock first: the grade scales the pay and banks spare time.
  const res = settleClockOnClear();
  let creditPay = 30 + cleared * 12;
  let xpPay = 25 + cleared * 8;
  // Arena floors pay a tribute: bonus credits, extra XP and a supply drop in the centre.
  if (flat) {
    creditPay += 20 + cleared * 8;
    xpPay += 15 + cleared * 4;
  }
  if (layout && layout.kind === 'boss') {
    creditPay += 60 + cleared * 15;
    xpPay += 20 + cleared * 6;
  }
  const gradeMult = res ? GRADE_CREDIT_MULT[res.grade] : 1;
  addCredits(Math.round(creditPay * gradeMult));
  addXp(xpPay);
  if (res) {
    audio.clockChime(res.grade);
    spawnTimeCache(res, layout);
    showToast(`ASH CLOCK · ${GRADE_LABEL[res.grade]} · cleared in ${formatDuration(res.used)}${res.carry > 0 ? ` · +${res.carry}s carried` : ''}`, 2800);
  }
  if (flat) {
    const cx = layout.exit.x, cz = layout.exit.z;
    spawnPickup('health', cx - 1.4, cz, { arc: false });
    spawnPickup('ammo', cx + 1.4, cz, { arc: false });
  }
  updateVitalsHud();
  updateClockHud();
  record.bestWave = Math.max(record.bestWave, cleared);
  saveDailyResult();
  saveRecord();
  refreshRecordUI();

  if (cleared >= 10 && !state.victoryShown) {
    state.victoryPending = true;
    state.victoryTimer = 1.4;
    showBanner('THE PIT FALLS SILENT', 'CHAMPION SLAIN', 'Depth 10 cleared. The Choir is broken.', 2400, false);
    return;
  }
  let sub;
  if (res) {
    sub = `Cleared in ${formatDuration(res.used)} — ${GRADE_LABEL[res.grade]}.`;
    if (res.carry > 0) sub += ` +${res.carry}s carried to the next floor.`;
    if (res.cache) sub += ' A time cache waits by the gate.';
  } else if (flat) sub = 'The rune gate is open. Grab the tribute, then walk into the gold gate to go down.';
  else sub = 'The rune gate is open. Take the loot, then walk into the gold gate to go down.';
  setGateNote(true, flat ? 'PIT CLEARED' : 'DEPTH CLEARED', sub);
  showBanner('DEPTH CLEARED', res ? `${GRADE_LABEL[res.grade]} · THE GATE IS OPEN` : 'THE GATE IS OPEN', 'Walk into the gold gate to go down.', 2300, false);
}

// Breaking the Herald ends the floor. Any enemy still awake falls with it, without
// loot or kill credit, and shots in the air are wiped so the cleared floor is safe.
function clearBossLeftovers() {
  for (const e of enemies) {
    if (e.dead || e.dummy) continue;
    e.dead = true;
    e.hp = 0;
    e.state = 'dying';
    e.deathT = 0;
    e.attacking = false;
    e.attack = null;
    if (e.barEl) { e.barEl.remove(); e.barEl = null; }
  }
  for (const b of bolts) scene.remove(b.group);
  bolts.length = 0;
  rebuildRayTargets();
}

function maybeEndFloor() {
  if (state.mode !== 'playing' || !state.waveInProgress) return;
  const layout = state.layout;
  // Champion floors: breaking the Herald ends the floor. Leftover enemies fall with it.
  if (layout && layout.isBoss) {
    if (bossStanding()) return;
    state.floorSpawns = [];
    state.pit.queue.length = 0;
    clearBossLeftovers();
    endFloor();
    return;
  }
  // Arena floors: more waves or queued enemies mean the pit is not empty yet.
  if (layout && layout.waves) {
    if (pitPending() > 0) return;
    if (enemies.some((e) => !e.dead)) return;
    endFloor();
    return;
  }
  if (state.floorSpawns.length > 0) return;
  if (enemies.some((e) => !e.dead)) return;
  endFloor();
}

function updateFloor(dt) {
  if (state.victoryPending) {
    state.victoryTimer -= dt;
    if (state.victoryTimer <= 0 && state.mode === 'playing') showVictory();
    return;
  }
  const layout = state.layout;
  if (!layout) return;

  // Arena floors run on waves; dungeon floors wake packs when the player walks in.
  if (layout.waves) {
    updatePitFloor(dt);
  } else if (state.floorSpawns.length > 0) {
    const px = player.pos.x, pz = player.pos.z;
    const wakeRooms = new Set();
    for (const s of state.floorSpawns) {
      if (s.awake) continue;
      const room = layout.rooms[s.room];
      const inRoom = px > room.minX - 1.0 && px < room.maxX + 1.0 && pz > room.minZ - 1.0 && pz < room.maxZ + 1.0;
      if (inRoom || Math.hypot(px - s.x, pz - s.z) < 9) wakeRooms.add(s.room);
    }
    if (wakeRooms.size > 0) {
      for (const roomId of wakeRooms) wakeRoom(roomId);
      state.floorSpawns = state.floorSpawns.filter((s) => !s.awake);
    }
  }

  // Keep the path field fresh so enemies can follow the player through corridors.
  state.flowTimer -= dt;
  if (state.flowTimer <= 0) {
    state.flowTimer = 0.22;
    layout.updateFlow(player.pos.x, player.pos.z);
  }
  if (state.mode !== 'playing') return;

  if (state.waveInProgress) return;
  // Gate is open: walk into it to go deeper.
  const portal = layout.portal;
  if (Math.hypot(player.pos.x - portal.x, player.pos.z - portal.z) < 1.5) {
    if (state.prep) descendFloor();
    else enterPrep();
  }
}

// ---------------------------------------------------------------------------
// Run lifecycle
// ---------------------------------------------------------------------------
function clearRunWorld() {
  clearFloorEntities();
  els.waveBanner.classList.remove('show');
  clearTimeout(bannerTimeout);
  clearTimeout(toastTimeout);
  els.toast.classList.remove('show');
  clearTimeout(hitmarkTimeout);
  els.crosshair.classList.remove('hit', 'crit', 'kill', 'no-weapon');
  if (vm.model) { vmRoot.remove(vm.model); disposeModel(vm.model); vm.model = null; }
  state.rayTargets = [];
  hurtFlash = 0;
  shake = 0;
  els.hurtFlash.style.opacity = '0';
  els.lowHp.classList.remove('active');
  state.locked = false;
  state.prevHadLock = false;
  state.pointerFallback = false;
  els.lookNote.classList.add('hidden');
  document.body.classList.remove('playing-cursor');
}

function resetRun() {
  clearRunWorld();
  player.pos.set(0, 0, 0);
  player.vel.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = 0;
  player.strafeAmt = 0;
  player.hp = 100; player.maxHp = 100;
  player.shield = 0; player.maxShield = 0;
  player.level = 1; player.xp = 0; player.xpNext = 70;
  const starter = generateWeapon({ type: 'pistol', rarity: 'common', level: 1 });
  starter.mag = starter.stats.mag;
  starter.reserve = starter.reserveMax;
  player.weapons = [starter, null, null, null];
  player.slot = 0;
  player.fireCooldown = 0; player.reloading = false; player.reloadTimer = 0; player.reloadTotal = 0;
  player.bloom = 0; player.recoilPitch = 0; player.recoilYaw = 0; player.fovKick = 0;
  player.bobTime = 0; player.stepAcc = 0; player.grounded = true; player.sprinting = false; player.moving = 0;
  player.lastHurt = -20; player.shieldRecharging = false; player.swapTimer = 0;
  player.gear = { plating: null, boots: null, mask: null, sigil: null };
  player.bag = [];
  player.windstep.stacks = 0; player.windstep.timer = 0;
  refreshGearMods();
  resetClock();

  state.mode = 'playing';
  state.fireGuardUntil = state.time + 0.35;
  state.wave = 0;
  state.layout = null;
  state.discovered = new Set();
  state.kills = 0;
  state.credits = 0;
  state.run = { kills: 0, legendaryFound: 0, legendarySeen: new WeakSet(), weaponDrops: 0, gearDrops: 0, damageDealt: 0, startedAt: performance.now(), grades: { swift: 0, steady: 0, scraped: 0 } };
  state.runRecorded = false;
  state.boughtTime = 0;
  state.stall = null;
  state.inventoryMode = 'manage';
  state.inventoryReturn = 'playing';
  state.pendingDrop = null;
  state.selectedSlot = 0;
  state.victoryShown = false;
  state.victoryPending = false;
  state.victoryTimer = 0;
  state.promptKey = '';
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  camera.fov = settings.fov;
  camera.updateProjectionMatrix();
  vmRoot.visible = true;
  equipWeapon(0, false);
  updateVitalsHud();
  updateCreditsHud();
  updateKillsHud();
  els.hudWaveTotal.textContent = '∞';
  refreshRecordUI();
  beginFloor(1);
}

// The seed for a new run: the Daily Pit, whatever is typed on the title screen, or random.
function chooseSeed(daily = false) {
  if (daily) return { ...dailySeed(), kind: 'daily' };
  const typed = parseSeed(els.seedInput.value);
  return typed ? { ...typed, kind: 'seeded' } : { ...randomSeed(), kind: 'random' };
}

function copySeed() {
  const text = els.seedInput.value.trim() || state.seed.label;
  if (!text) return;
  const done = (ok) => {
    els.btnSeedCopy.textContent = ok ? 'COPIED' : 'COPY FAILED';
    setTimeout(() => { els.btnSeedCopy.textContent = 'COPY'; }, 1400);
  };
  if (!navigator.clipboard) { done(false); return; }
  navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
}

function startGame(opts = {}) {
  audio.init();
  state.seed = chooseSeed(!!opts.daily);
  document.activeElement?.blur();
  els.menu.classList.add('hidden');
  els.manual.classList.add('hidden');
  els.pause.classList.add('hidden');
  els.inventory.classList.add('hidden');
  els.death.classList.add('hidden');
  els.victory.classList.add('hidden');
  els.sealed.classList.add('hidden');
  els.market.classList.add('hidden');
  els.loading.classList.add('hidden');
  els.hud.classList.remove('hidden');
  resetRun();
  syncSettingsUI(false);
  requestLock();
}

function restartRun() {
  if (state.mode !== 'paused' && state.mode !== 'dead' && state.mode !== 'sealed') return;
  commitRunRecord(true);
  els.pause.classList.add('hidden');
  els.inventory.classList.add('hidden');
  els.death.classList.add('hidden');
  els.victory.classList.add('hidden');
  els.sealed.classList.add('hidden');
  els.market.classList.add('hidden');
  els.hud.classList.remove('hidden');
  // A chosen or daily seed replays the same floors; a random run rolls new ones.
  if (state.seed.kind === 'random') state.seed = { ...randomSeed(), kind: 'random' };
  resetRun();
  requestLock();
}

function quitToTitle() {
  if (state.mode === 'menu') return;
  commitRunRecord(true);
  state.mode = 'menu';
  els.pause.classList.add('hidden');
  els.inventory.classList.add('hidden');
  els.death.classList.add('hidden');
  els.victory.classList.add('hidden');
  els.sealed.classList.add('hidden');
  els.market.classList.add('hidden');
  els.manual.classList.add('hidden');
  resetClock();
  if (document.pointerLockElement === els.canvas) {
    state.prevHadLock = false;
    try { document.exitPointerLock(); } catch (err) { /* ignore */ }
  }
  clearRunWorld();
  loadMenuFloor();
  els.hud.classList.add('hidden');
  els.menu.classList.remove('hidden');
  state.manualOpen = false;
  state.wave = 0;
  state.run = { kills: 0, legendaryFound: 0, legendarySeen: new WeakSet(), weaponDrops: 0, gearDrops: 0, damageDealt: 0, startedAt: 0, grades: { swift: 0, steady: 0, scraped: 0 } };
  state.kills = 0;
  state.credits = 0;
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  vmRoot.visible = false;
  camera.fov = 66;
  camera.updateProjectionMatrix();
  refreshRecordUI();
  refreshDailyUI();
  els.seedInput.placeholder = state.seed.label ? `LAST: ${state.seed.label}` : 'SEED (OPTIONAL)';
  ensurePadFocus();
}

// ---------------------------------------------------------------------------
// Frame updates
// ---------------------------------------------------------------------------
function updateHudDynamic(dt) {
  updateClockHud();
  updateVitalsHud();
  const w = activeWeapon();
  const gap = w ? clamp(5 + w.stats.spread * 560 + player.bloom * w.stats.spread * 560 * 0.9 + (player.sprinting ? 4 : 0), 4, 34) * THREE.MathUtils.lerp(1, aimStats().spread, player.aim) : 8;
  els.crosshair.style.setProperty('--gap', `${gap.toFixed(1)}px`);
  const bombText = player.bombCooldown > 0 ? `BOMB ${Math.ceil(player.bombCooldown)}s` : 'BOMB READY';
  if (els.bomb.textContent !== bombText) {
    els.bomb.textContent = bombText;
    els.bomb.classList.toggle('ready', player.bombCooldown <= 0);
  }
  if (player.reloading) {
    els.reloadIndicator.classList.remove('hidden');
    els.reloadFill.style.width = `${clamp((player.reloadTimer / Math.max(0.01, player.reloadTotal)) * 100, 0, 100)}%`;
  } else {
    els.reloadIndicator.classList.add('hidden');
  }
  const noAmmo = !!w && !w.infinite && w.mag <= 0 && w.reserve <= 0;
  els.ammoWarning.classList.toggle('hidden', !(noAmmo && !player.reloading));

  const boss = state.boss;
  if (boss && !boss.dead) {
    els.bossBar.classList.remove('hidden');
    els.bossHp.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
    els.bossFill.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
    els.bossFill.classList.toggle('enraged', !!boss.enraged);
    els.bossSub.textContent = boss.ward > 0 ? `WARD ${Math.ceil(boss.ward)} · SHOCK BREAKS IT FASTER`
      : boss.enraged ? 'ENRAGED · KILL IT QUICKLY' : 'CHAMPION OF THE ASHEN CHOIR';
  } else {
    els.bossBar.classList.add('hidden');
  }

  let objective = '';
  const layoutHud = state.layout;
  if (state.victoryPending) objective = 'THE PIT FALLS SILENT';
  else if (state.prep) objective = 'PREP ROOM · TAKE THE GOLD GATE WHEN READY';
  else if (state.floorCleared) objective = layoutHud && layoutHud.waves ? 'THE PIT IS EMPTY · WALK INTO THE GOLD GATE' : 'THE GATE IS OPEN · WALK INTO IT TO GO DOWN';
  else if (state.waveInProgress) {
    let alive = 0;
    for (const e of enemies) if (!e.dead) alive++;
    let asleep = 0;
    for (const s of state.floorSpawns) if (!s.awake) asleep++;
    if (layoutHud && layoutHud.isBoss) {
      const heraldStanding = bossStanding();
      objective = heraldStanding ? `SLAY THE HERALD · ${alive + asleep + pitPending()} LEFT` : `CHOIR REMAINING · ${alive + pitPending()}`;
    } else if (layoutHud && layoutHud.waves) {
      const pit = state.pit;
      if (pit.waveIndex < 0) objective = 'THE PIT OPENS · GET READY';
      else {
        const left = alive + pit.queue.length;
        objective = left > 0 ? `PIT WAVE ${pit.waveIndex + 1}/${pit.waves} · ${left} LEFT` : `WAVE ${pit.waveIndex + 1} CLEARED · NEXT INCOMING`;
      }
    } else {
      objective = `CHOIR REMAINING · ${alive + asleep}`;
    }
  }
  if (els.hudObjective.textContent !== objective) els.hudObjective.textContent = objective;
}

function dropAim() {
  input.mouseAim = false;
  input.padAim = false;
  player.aim = 0;
  els.scope.classList.remove('show');
}

function updatePlaying(dt, t) {
  updatePlayer(dt, t);
  updateViewmodel(dt, t);
  camera.updateMatrixWorld(true);
  updateWeapon(dt, t);
  if (state.mode !== 'playing') return;
  revealAroundPlayer();
  updateFloor(dt);
  if (state.mode !== 'playing') return;
  updateClock(dt);
  if (state.mode !== 'playing') return;
  updateEnemies(dt, t);
  if (state.mode !== 'playing') return;
  updateBolts(dt);
  if (state.mode !== 'playing') return;
  updateBarrels();
  if (state.mode !== 'playing') return;
  updateBombs(dt);
  if (state.mode !== 'playing') return;
  updatePickups(dt, t);
  shake = damp(shake, 0, 10, dt);
  hurtFlash = Math.max(0, hurtFlash - dt * 2.3);
  els.hurtFlash.style.opacity = (hurtFlash * (settings.reduceFlash ? 0.25 : 0.9)).toFixed(3);
  els.lowHp.classList.toggle('active', player.hp > 0 && player.hp / player.maxHp < 0.3);
  updateHudDynamic(dt);
}

// Title-screen backdrop: one fixed dungeon, slowly orbited from the entry room.
function loadMenuFloor() {
  const layout = generateLayout({ depth: 3, seed: MENU_SEED, menu: true });
  state.layout = layout;
  layout.updateFlow(layout.entry.x, layout.entry.z);
  world.setFloor(layout);
  refreshWorldHitMeshes();
  state.rayTargets = [...worldHitMeshes];
}

function updateMenuCamera(t, dt) {
  const layout = state.layout;
  if (!layout) return;
  const cx = layout.entry.x, cz = layout.entry.z;
  const ang = 0.6 + t * 0.06;
  const r = 2.9;
  camera.position.set(cx + Math.cos(ang) * r, 2.55 + Math.sin(t * 0.23) * 0.28, cz + Math.sin(ang) * r);
  const ex = layout.exit.x - cx, ez = layout.exit.z - cz;
  const el = Math.hypot(ex, ez) || 1;
  camera.lookAt(cx + (ex / el) * 1.8, 2.0 + Math.sin(t * 0.31) * 0.1, cz + (ez / el) * 1.8);
  if (Math.abs(camera.fov - 66) > 0.05) {
    camera.fov = damp(camera.fov, 66, 4, dt);
    camera.updateProjectionMatrix();
  }
}

// ---------------------------------------------------------------------------
// Minimap
// ---------------------------------------------------------------------------
let mapAccum = 0;
function drawMinimap(dt) {
  const canvas = els.minimap;
  const layout = state.layout;
  if (!canvas || !layout) return;
  mapAccum -= dt;
  if (mapAccum > 0) return;
  mapAccum = 0.06;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const pad = 8;
  const s = Math.min((W - pad * 2) / GRID, (H - pad * 2) / GRID);
  const ox = (W - GRID * s) / 2, oz = (H - GRID * s) / 2;
  const mx = (wx) => ox + ((wx - ORIGIN) / CELL) * s;
  const mz = (wz) => oz + ((wz - ORIGIN) / CELL) * s;

  // Explored rooms and corridors.
  for (let z = 0; z < GRID; z++) {
    for (let x = 0; x < GRID; x++) {
      const key = layout.index(x, z);
      if (!state.discovered.has(key)) continue;
      ctx.fillStyle = layout.roomAt[key] >= 0 ? '#5b4552' : '#3c2e39';
      ctx.fillRect(ox + x * s, oz + z * s, s + 0.5, s + 0.5);
    }
  }
  // Room outlines for explored rooms.
  ctx.lineWidth = 1;
  for (const r of layout.rooms) {
    let seen = false, total = 0;
    for (let z = r.z; z < r.z + r.h; z++) {
      for (let x = r.x; x < r.x + r.w; x++) { total++; if (state.discovered.has(layout.index(x, z))) seen = true; }
    }
    if (!seen || r.isArena) continue;
    ctx.strokeStyle = 'rgba(225, 190, 150, 0.4)';
    ctx.strokeRect(ox + r.x * s + 0.5, oz + r.z * s + 0.5, r.w * s - 1, r.h * s - 1);
  }

  // Rune gate marker.
  const portal = layout.portal;
  const px = mx(portal.x), pz = mz(portal.z);
  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(Math.PI / 4);
  const ps = state.gateOpen ? 3.2 + Math.sin(state.time * 6) * 0.8 : 2.6;
  ctx.fillStyle = state.gateOpen ? '#ffc24a' : '#82443a';
  ctx.fillRect(-ps, -ps, ps * 2, ps * 2);
  ctx.strokeStyle = '#120b10';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-ps, -ps, ps * 2, ps * 2);
  ctx.restore();

  // Awake enemies.
  for (const e of enemies) {
    if (e.dead) continue;
    ctx.fillStyle = e.info.boss ? '#ff3417' : '#ff7a5a';
    ctx.beginPath();
    ctx.arc(mx(e.x), mz(e.z), e.info.boss ? 3.8 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player arrow.
  const ax = mx(player.pos.x), az = mz(player.pos.z);
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const sx = -fz, sz = fx;
  ctx.beginPath();
  ctx.moveTo(ax + fx * 6, az + fz * 6);
  ctx.lineTo(ax - fx * 3 + sx * 3.4, az - fz * 3 + sz * 3.4);
  ctx.lineTo(ax - fx * 3 - sx * 3.4, az - fz * 3 - sz * 3.4);
  ctx.closePath();
  ctx.fillStyle = '#ffe7b8';
  ctx.fill();
  ctx.strokeStyle = '#120b10';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

let lastTime = performance.now();
let sceneTime = 0; // drives ambient animation, which keeps moving behind menus
let perfFrames = 0;
let perfTime = 0;
// Dynamic resolution: if frames run slow for a moment, render fewer pixels so weaker GPUs stay playable.
function adaptResolution(raw) {
  if (raw > 0.5) return; // Ignore stalls after a hidden tab or a breakpoint.
  perfFrames++;
  perfTime += raw;
  if (perfFrames < 16) return;
  const avg = perfTime / perfFrames;
  perfFrames = 0;
  perfTime = 0;
  const cap = maxPixelRatio();
  let next = Math.min(pixelRatio, cap);
  if (avg > 0.034 && pixelRatio > 0.62) next = Math.max(0.62, pixelRatio - 0.18);
  else if (avg < 0.02 && pixelRatio < cap) next = Math.min(cap, pixelRatio + 0.1);
  if (next !== pixelRatio) {
    pixelRatio = next;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const raw = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(0.05, raw > 0.0001 ? raw : 1 / 60);
  adaptResolution(raw);
  // Game time stops while paused, so queued waves and shield delays wait too.
  if (state.mode !== 'paused' && state.mode !== 'inventory' && state.mode !== 'market') state.time += dt;
  sceneTime += dt;
  pollGamepad(dt);
  const t = state.time;
  // Menus, pause and death screens drop the sights.
  if (state.mode !== 'playing') dropAim();
  if (state.mode === 'playing') {
    updatePlaying(dt, t);
  } else if (state.mode === 'menu' || state.mode === 'manual') {
    updateMenuCamera(sceneTime, dt);
  }
  vmRoot.visible = ['playing', 'paused', 'inventory', 'market'].includes(state.mode);
  world.update(dt, sceneTime);
  sparks.update(dt);
  dust.update(dt);
  updateTracers(dt);
  if (state.mode === 'playing' || state.mode === 'paused' || state.mode === 'inventory') {
    updateEnemyBars();
    drawMinimap(dt);
  }
  composer.render();
}

// ---------------------------------------------------------------------------
// Input and pointer lock (with a fallback for embedded browsers)
// ---------------------------------------------------------------------------
let padIndicatorTimeout = null;
function showPadIndicator(text, ms = 2200) {
  if (!els.padIndicator) return;
  els.padIndicator.textContent = text;
  els.padIndicator.classList.remove('hidden');
  clearTimeout(padIndicatorTimeout);
  padIndicatorTimeout = setTimeout(() => els.padIndicator.classList.add('hidden'), ms);
}

// The overlay that currently takes input, or null while playing.
function visibleScreen() {
  switch (state.mode) {
    case 'menu': return state.manualOpen ? els.manual : els.menu;
    case 'paused': return els.pause;
    case 'inventory': return els.inventory;
    case 'market': return els.market;
    case 'dead': return els.death;
    case 'sealed': return els.sealed;
    case 'victory': return els.victory;
    default: return null;
  }
}

// Buttons, gun cards and the volume slider that a controller can reach on the active screen.
function padFocusable(root = visibleScreen()) {
  if (!root) return [];
  return [...root.querySelectorAll('button:not([disabled]), .loot-card[data-slot], input[type="range"]')]
    .filter((el) => el.getClientRects().length > 0);
}

function ensurePadFocus(force = false) {
  const root = visibleScreen();
  if (!root) return;
  const cands = padFocusable(root);
  if (!cands.length) return;
  if (!force && cands.includes(document.activeElement)) return;
  const pick = (state.mode === 'inventory' && root.querySelector('.loot-card.selected'))
    || root.querySelector('.btn-primary:not([disabled])') || cands[0];
  if (pick) pick.focus({ preventScroll: true });
}

// Move the focus ring with the stick or D-pad. Left and right adjust a focused slider.
function movePadFocus(dx, dy) {
  const root = visibleScreen();
  if (!root) return;
  const list = padFocusable(root);
  if (!list.length) return;
  const cur = document.activeElement;
  if (!list.includes(cur)) { ensurePadFocus(); return; }
  if (cur.matches('input[type="range"]') && dx !== 0) {
    // Use the slider's own limits: Aim Speed runs 20..300, while volume stops at 100.
    const min = Number(cur.min) || 0;
    const max = Number(cur.max) || 100;
    cur.value = String(clamp(Number(cur.value) + dx * 5, min, max));
    cur.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const cr = cur.getBoundingClientRect();
  const ccx = cr.left + cr.width / 2, ccy = cr.top + cr.height / 2;
  const inDir = (r) => (dx > 0 ? r.left >= cr.right - 4 : dx < 0 ? r.right <= cr.left + 4 : dy > 0 ? r.top >= cr.bottom - 4 : r.bottom <= cr.top + 4);
  let pool = list.filter((el) => el !== cur && inDir(el.getBoundingClientRect()));
  if (!pool.length) pool = list.filter((el) => el !== cur);
  let best = null, bestScore = Infinity;
  for (const el of pool) {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const mainD = dx !== 0 ? Math.abs(cx - ccx) : Math.abs(cy - ccy);
    const crossD = dx !== 0 ? Math.abs(cy - ccy) : Math.abs(cx - ccx);
    const score = mainD + crossD * 2.4;
    if (score < bestScore) { best = el; bestScore = score; }
  }
  if (best) {
    best.focus({ preventScroll: true });
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

// Press the focused element. After a re-render, put the focus back on the same control or card.
function padActivate() {
  const root = visibleScreen();
  if (!root) return;
  let cands = padFocusable(root);
  if (!cands.includes(document.activeElement)) { ensurePadFocus(true); cands = padFocusable(root); }
  const el = document.activeElement;
  if (!el || !cands.includes(el) || el.matches('input[type="range"]')) return;
  const key = el.id ? `#${el.id}` : el.dataset.slot !== undefined ? `.loot-card[data-slot="${el.dataset.slot}"]` : null;
  el.click();
  if (key) {
    requestAnimationFrame(() => {
      const r2 = visibleScreen();
      const next = r2 && r2.querySelector(key);
      if (next && !next.disabled && next.getClientRects().length) next.focus({ preventScroll: true });
      else ensurePadFocus(true);
    });
  }
}

function padMenuNav(dt, pad) {
  let dx = 0, dy = 0;
  if (pad.navY) dy = pad.navY;
  else if (pad.navX) dx = pad.navX;
  if (!dx && !dy) { input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0; return; }
  const changed = dx !== input.padNavX || dy !== input.padNavY;
  input.padNavX = dx; input.padNavY = dy;
  if (changed) { movePadFocus(dx, dy); input.padNavTimer = 0.36; return; }
  input.padNavTimer -= dt;
  if (input.padNavTimer <= 0) { movePadFocus(dx, dy); input.padNavTimer = 0.13; }
}

function padModeOn() {
  if (input.mode === 'gamepad') return;
  input.mode = 'gamepad';
  document.body.classList.add('pad-active');
  state.pointerFallback = false;
  els.lookNote.classList.add('hidden');
  if (state.mode === 'playing') {
    // Controller play never takes pointer lock. Drop the mouse lock without pausing.
    state.prevHadLock = false;
    if (document.pointerLockElement === els.canvas) {
      try { document.exitPointerLock(); } catch (err) { /* ignore */ }
    }
    state.locked = false;
    document.body.classList.remove('playing-cursor');
    input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0;
  } else {
    ensurePadFocus();
  }
}

function padModeOff() {
  if (input.mode !== 'gamepad') return;
  input.mode = 'kbm';
  document.body.classList.remove('pad-active');
}

function handlePadInput(dt, pad) {
  if (state.mode === 'playing') {
    if (pad.aim) input.padAim = !input.padAim;
    if (pad.sprint) input.padAim = false;
    const look = settings.sensitivity * lookScale() * dt;
    if (pad.lookX) player.yaw -= pad.lookX * 2.7 * look;
    if (pad.lookY) player.pitch = clamp(player.pitch - pad.lookY * (settings.invertY ? -1.9 : 1.9) * look, -1.48, 1.48);
    if (pad.melee) meleeStrike();
    if (pad.bomb) throwBomb();
    if (pad.next) cycleWeapon(1);
    if (pad.prev) cycleWeapon(-1);
    if (pad.interact) tryInteract();
    if (pad.reload) startReload();
    if (pad.jump) tryJump();
    if (pad.fire) {
      if (pad.fireJust) input.fireJustPressed = true;
      input.fireHeld = true;
    } else if (!input.mouseFireHeld) {
      input.fireHeld = false;
    }
    if (state.mode !== 'playing') return;
    if (pad.pause) { openPause(); return; }
    if (pad.arsenal) { openInventory('manage'); return; }
    return;
  }
  // Field manual: the stick or D-pad scrolls the text. A presses the Close button, B or START goes back.
  if (state.mode === 'menu' && state.manualOpen) {
    if (pad && (pad.back || pad.pause)) { closeManual(); return; }
    if (pad && pad.navY && els.manualScroll) els.manualScroll.scrollTop += pad.navY * 640 * dt;
    if (pad && pad.confirm) padActivate();
    input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0;
    return;
  }
  if (pad && (pad.navX || pad.navY)) padMenuNav(dt, pad);
  else { input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0; }
  if (state.mode === 'menu') {
    if (pad && pad.confirm) padActivate();
    return;
  }
  if (state.mode === 'paused') {
    if (pad && (pad.pause || pad.back)) { resumeGame(); return; }
    if (pad && pad.confirm) padActivate();
    return;
  }
  if (state.mode === 'market') {
    if (pad && (pad.back || pad.pause)) { closeMarket(); return; }
    if (pad && pad.confirm) padActivate();
    return;
  }
  if (state.mode === 'inventory') {
    if (pad && (pad.arsenal || pad.pause || pad.back)) { closeInventory(); return; }
    if (pad && pad.confirm) padActivate();
    return;
  }
  if (state.mode === 'dead' || state.mode === 'sealed' || state.mode === 'victory') {
    if (!endScreenReady()) return;
    if (pad && pad.back) { quitToTitle(); return; }
    if (pad && pad.confirm) padActivate();
  }
}

function pollGamepad(dt) {
  let pads = null;
  try { pads = navigator.getGamepads ? navigator.getGamepads() : null; } catch (err) { pads = null; }
  const pad = readPad(pads, input.padButtons);
  if (!pad) {
    if (input.pad) { if (!input.mouseFireHeld) input.fireHeld = false; }
    input.pad = null;
    input.padButtons = [];
    return;
  }
  if (pad.any) padModeOn();
  input.padButtons = pad.buttons;
  if (input.mode === 'gamepad') {
    input.pad = pad;
    handlePadInput(dt, pad);
  } else {
    input.pad = null;
  }
}

function clearKeys() {
  for (const k in input.keys) delete input.keys[k];
}

function lockUnavailable() {
  if (state.mode !== 'playing' || state.locked || state.pointerFallback) return;
  clearTimeout(lockTimer);
  state.pointerFallback = true;
  els.lookNote.classList.remove('hidden');
  document.body.classList.add('playing-cursor');
  showToast('Mouse capture is blocked here. Move the mouse over the screen to aim. Press P to pause.', 3500);
}

function requestLock() {
  if (state.mode !== 'playing' || input.mode === 'gamepad') return;
  state.pointerFallback = false;
  els.lookNote.classList.add('hidden');
  let promise = null;
  try {
    promise = els.canvas.requestPointerLock();
  } catch (err) {
    lockUnavailable();
    return;
  }
  if (promise && typeof promise.catch === 'function') {
    promise.catch(() => lockUnavailable());
  }
  clearTimeout(lockTimer);
  lockTimer = setTimeout(() => {
    if (state.mode === 'playing' && !state.locked) lockUnavailable();
  }, 800);
}

// In fallback aim mode, a click on the game view tries the mouse lock again. If the
// browser still refuses, the fallback stays on and the click still fires.
function retryPointerLock() {
  if (state.mode !== 'playing' || state.locked || input.mode === 'gamepad') return;
  try {
    const promise = els.canvas.requestPointerLock();
    if (promise && typeof promise.catch === 'function') promise.catch(() => {});
  } catch (err) { /* stay in fallback aim mode */ }
}

function handlePointerLockChange() {
  const isLocked = document.pointerLockElement === els.canvas;
  state.locked = isLocked;
  if (isLocked) {
    if (state.mode !== 'playing') {
      document.body.classList.remove('playing-cursor');
      try { document.exitPointerLock(); } catch (err) { /* ignore */ }
      return;
    }
    clearTimeout(lockTimer);
    state.pointerFallback = false;
    state.prevHadLock = true;
    els.lookNote.classList.add('hidden');
    document.body.classList.add('playing-cursor');
  } else if (state.mode === 'playing' && state.prevHadLock) {
    state.prevHadLock = false;
    // A controller takes over without pausing: it never uses pointer lock.
    if (input.mode === 'gamepad') {
      state.locked = false;
      document.body.classList.remove('playing-cursor');
      return;
    }
    openPause();
  } else if (state.mode !== 'playing') {
    state.prevHadLock = false;
  }
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function onMouseMove(e) {
  if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 0.5) padModeOff();
  if (state.mode !== 'playing') return;
  if (!state.locked && !state.pointerFallback) return;
  const sens = 0.0021 * (state.locked ? 1 : 1.2) * settings.sensitivity * lookScale();
  player.yaw -= (e.movementX || 0) * sens;
  player.pitch = clamp(player.pitch - (e.movementY || 0) * sens * (settings.invertY ? -1 : 1), -1.48, 1.48);
}

function onMouseDown(e) {
  padModeOff();
  if (state.mode !== 'playing' || state.time < (state.fireGuardUntil || 0)) return;
  const onGui = e.target === els.canvas || e.target === document.body;
  const active = state.locked || (state.pointerFallback && onGui);
  if (!active) {
    // A click on the game view takes the mouse back after controller play.
    if (onGui) requestLock();
    return;
  }
  // A refused lock request (often just after Esc) must not turn capture off for good.
  if (state.pointerFallback && onGui) retryPointerLock();
  if (e.button === 0) {
    input.mouseFireHeld = true;
    input.fireHeld = true;
    input.fireJustPressed = true;
    e.preventDefault();
  } else if (e.button === 2) {
    input.mouseAim = true;
    e.preventDefault();
  }
}

function onMouseUp(e) {
  if (e.button === 2) input.mouseAim = false;
  if (e.button === 0) {
    input.mouseFireHeld = false;
    input.fireHeld = !!(input.pad && input.pad.fire);
  }
}

function onWheel(e) {
  padModeOff();
  if (state.mode !== 'playing') return;
  // Normalise to pixels (lines and pages become a pixel amount).
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  const dy = e.deltaY * unit;
  const dx = e.deltaX * unit;
  // Trackpads also send sideways swipes, which must not change the gun.
  if (Math.abs(dy) < 0.5 || Math.abs(dy) <= Math.abs(dx)) return;
  e.preventDefault();
  const now = performance.now();
  // One gesture (or one mouse notch) moves one gun: a short quiet gap starts a new gesture,
  // and the rest of the same swipe, including its inertial tail, is ignored.
  if (now - input.wheelAt > 180) { input.wheelAcc = 0; input.wheelSwitched = false; }
  input.wheelAt = now;
  if (input.wheelSwitched) return;
  input.wheelAcc += dy;
  if (Math.abs(input.wheelAcc) < 20) return;
  const dir = input.wheelAcc > 0 ? 1 : -1;
  input.wheelAcc = 0;
  input.wheelSwitched = true;
  cycleWeapon(dir);
}

function keyCodeOf(e) {
  if (e.code) return e.code;
  const k = e.key || '';
  if (k.length === 1) {
    if (k >= '0' && k <= '9') return `Digit${k}`;
    if (k >= 'a' && k <= 'z') return `Key${k.toUpperCase()}`;
    if (k >= 'A' && k <= 'Z') return `Key${k}`;
    if (k === ' ') return 'Space';
  }
  if (k === 'Esc') return 'Escape';
  return k;
}

function onKeyDown(e) {
  padModeOff();
  const code = keyCodeOf(e);
  if (state.mode === 'playing') {
    if (code === 'Tab') { e.preventDefault(); openInventory('manage'); return; }
    if (code === 'Escape') {
      if (document.pointerLockElement === els.canvas) { try { document.exitPointerLock(); } catch (err) { /* ignore */ } }
      else { e.preventDefault(); openPause(); }
      return;
    }
    if (code === 'KeyP') { e.preventDefault(); if (!e.repeat) openPause(); return; }
    if (code === 'KeyM') { if (!e.repeat) toggleMute(); return; }
    if (code === 'KeyR') { e.preventDefault(); if (!e.repeat) startReload(); return; }
    if (code === 'KeyE') { e.preventDefault(); if (!e.repeat) tryInteract(); return; }
    if (code === 'KeyV') { e.preventDefault(); if (!e.repeat) meleeStrike(); return; }
    if (code === 'KeyG') { e.preventDefault(); if (!e.repeat) throwBomb(); return; }
    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= 4 && !e.repeat) switchWeapon(n - 1);
      return;
    }
    if (code === 'Space') {
      e.preventDefault();
      if (!e.repeat) tryJump();
      return;
    }
    if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') e.preventDefault();
    input.keys[code] = true;
    return;
  }
  if (state.mode === 'paused') {
    if (code === 'Escape' || code === 'KeyP') { e.preventDefault(); resumeGame(); return; }
    if (code === 'Tab') { e.preventDefault(); openInventory('manage'); return; }
    if (code === 'KeyM') { if (!e.repeat) toggleMute(); return; }
    return;
  }
  if (state.mode === 'market') {
    if (code === 'Escape' || (code === 'KeyE' && !e.repeat)) { e.preventDefault(); closeMarket(); }
    return;
  }
  if (state.mode === 'inventory') {
    if (code === 'Escape') { e.preventDefault(); closeInventory(); return; }
    if (code === 'Tab') { e.preventDefault(); if (state.inventoryMode === 'manage') closeInventory(); return; }
    if (code === 'KeyE' && state.inventoryMode === 'swap') { e.preventDefault(); doSwap(); return; }
    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= 4 && player.weapons[n - 1]) {
        state.selectedSlot = n - 1;
        renderInventory();
        audio.ui();
      }
    }
    return;
  }
  const onEndScreen = state.mode === 'dead' || state.mode === 'sealed' || state.mode === 'victory';
  if (onEndScreen && (e.repeat || !endScreenReady())) {
    e.preventDefault(); // also stops Space or Enter from pressing the focused button
    return;
  }
  if (state.mode === 'dead') {
    if (code === 'Enter' || code === 'KeyR') { e.preventDefault(); restartRun(); return; }
    if (code === 'Escape') quitToTitle();
    return;
  }
  if (state.mode === 'sealed') {
    if (code === 'Enter' || code === 'KeyR') { e.preventDefault(); restartRun(); return; }
    if (code === 'Escape') quitToTitle();
    return;
  }
  if (state.mode === 'victory') {
    if (code === 'Enter') { e.preventDefault(); continueEndless(); return; }
    if (code === 'Escape') quitToTitle();
    return;
  }
  // Title screen and field manual.
  if (state.manualOpen) {
    if (code === 'Escape') { e.preventDefault(); closeManual(); return; }
    // Let readers scroll the manual. Space would otherwise click the focused Close button.
    if (els.manualScroll) {
      const page = els.manualScroll.clientHeight * 0.85;
      let delta = 0;
      if (code === 'ArrowDown') delta = 70;
      else if (code === 'ArrowUp') delta = -70;
      else if (code === 'PageDown' || code === 'Space') delta = e.shiftKey ? -page : page;
      else if (code === 'PageUp') delta = -page;
      else if (code === 'Home') delta = -Infinity;
      else if (code === 'End') delta = Infinity;
      if (delta !== 0) {
        e.preventDefault();
        if (delta === -Infinity) els.manualScroll.scrollTop = 0;
        else if (delta === Infinity) els.manualScroll.scrollTop = els.manualScroll.scrollHeight;
        else els.manualScroll.scrollTop += delta;
      }
    }
    return;
  }
  if (code === 'Enter' && state.mode === 'menu' && (document.activeElement === document.body || document.activeElement === els.seedInput)) {
    startGame();
  }
}

function onKeyUp(e) {
  delete input.keys[keyCodeOf(e)];
}

function refreshMenuLootCards() {
  try {
    const featured = featuredLoot();
    els.menuLootCards.innerHTML = featured.map(menuCardHTML).join('');
  } catch (err) {
    els.menuLootCards.innerHTML = '';
  }
}

function registerEvents() {
  els.btnStart.addEventListener('click', () => { audio.init(); startGame(); });
  for (const button of document.querySelectorAll('.btn-summary')) button.addEventListener('click', () => copySummary(button));
  els.btnDaily.addEventListener('click', () => { startGame({ daily: true }); });
  els.btnSeedCopy.addEventListener('click', copySeed);
  els.btnManual.addEventListener('click', () => { openManual(); });
  els.btnManualClose.addEventListener('click', () => { closeManual(); });
  els.btnResume.addEventListener('click', () => { resumeGame(); });
  els.btnPauseInventory.addEventListener('click', () => { openInventory('manage'); });
  els.btnPauseRestart.addEventListener('click', () => { restartRun(); });
  els.btnPauseQuit.addEventListener('click', () => { quitToTitle(); });
  els.volumeSlider.addEventListener('input', () => {
    audio.init();
    audio.setVolume(Number(els.volumeSlider.value) / 100);
    saveSettings();
    syncSettingsUI(false);
  });
  els.btnMuteToggle.addEventListener('click', () => { toggleMute(); });
  registerSettingControls();
  if (els.accountBtn) {
    els.accountBtn.addEventListener('click', () => {
      audio.init();
      const s = getCloudStatus();
      if (s.user) signOutCloud();
      else signInWithGoogle();
    });
  }
  els.invGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.loot-card');
    if (!card || card.classList.contains('empty')) return;
    const slot = Number(card.dataset.slot);
    if (Number.isNaN(slot)) return;
    state.selectedSlot = slot;
    renderInventory();
    audio.ui();
  });
  els.invBag.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    if (btn.dataset.wear !== undefined) wearFromBag(Number(btn.dataset.wear));
    else if (btn.dataset.drop !== undefined) dropFromBag(Number(btn.dataset.drop));
    ensurePadFocus();
  });
  els.invActions.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    handleInventoryAction(btn.id);
  });
  els.btnRetry.addEventListener('click', () => { restartRun(); });
  els.btnDeathMenu.addEventListener('click', () => { quitToTitle(); });
  els.btnEndless.addEventListener('click', () => { continueEndless(); });
  els.btnVictoryMenu.addEventListener('click', () => { quitToTitle(); });
  els.btnSealedRetry.addEventListener('click', () => { restartRun(); });
  els.btnSealedMenu.addEventListener('click', () => { quitToTitle(); });
  els.btnMarketLeave.addEventListener('click', () => { closeMarket(); });
  els.marketItems.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-item]');
    if (btn) buyMarketItem(btn.dataset.item);
  });

  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', () => { clearKeys(); input.mouseAim = false; input.fireHeld = false; input.mouseFireHeld = false; });
  window.addEventListener('gamepadconnected', (e) => {
    const name = (e.gamepad && e.gamepad.id) ? e.gamepad.id.replace(/\(.*$/, '').trim() : 'Controller';
    showPadIndicator(`GAMEPAD CONNECTED — ${name}`);
  });
  window.addEventListener('gamepaddisconnected', () => {
    input.pad = null;
    input.fireHeld = false;
    showPadIndicator('GAMEPAD DISCONNECTED');
  });
  window.addEventListener('pagehide', saveOnLeave);
  document.addEventListener('pointerlockchange', handlePointerLockChange);
  document.addEventListener('pointerlockerror', lockUnavailable);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('contextmenu', (e) => { if (state.mode === 'playing') e.preventDefault(); });
  document.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.suspend();
      if (state.mode === 'playing') openPause();
    } else {
      audio.resume();
    }
  });
}

// ---------------------------------------------------------------------------
// Hidden debug helpers for automated checks
// ---------------------------------------------------------------------------
if (import.meta.env.DEV) window.__game = {
  state, player, input, enemies, pickups, bolts, world, camera, scene, renderer,
  startGame, resetRun, spawnEnemy, applyDamage, killEnemy, handleOnHit, explodeBarrel, meleeStrike, throwBomb, bombs, beginFloor, endFloor, descendFloor, generateLayout, floorKind,
  renderAccountUI, wearFromBag, dropFromBag, damagePlayer, openMarket, buyMarketItem, closeMarket,   tryInteract, localSaveData, applyCloudSave, getCloudStatus, mergeSave, inkPass, bloomPass, applyGraphicsSettings,
  startPitWave, updatePitFloor, bossStanding, pitPending,
  enterPrep, openInventory, closeInventory, equipWeapon, pickupWeapon, spawnWeaponPickup, spawnPickup,
  generateGear, equipGear, pickupGear, spawnGearPickup, spawnDrops, sealFloor, startFloorClock, updateClock, settleClockOnClear, refreshGearMods, updateClockHud, clockGrade, clockCarry,
  updateHudWeapons, renderInventory, renderEndStats, showVictory, die, continueEndless,
  restartRun, quitToTitle, openPause, resumeGame, fireWeapon, updateFloor, updateEnemies, drawMinimap,
  get activeWeapon() { return activeWeapon(); },
  spawnAt(kind, dist = 9) {
    const x = player.pos.x - Math.sin(player.yaw) * dist;
    const z = player.pos.z - Math.cos(player.yaw) * dist;
    return spawnEnemy(kind, x, z);
  },
  give(opts = {}) {
    const w = generateWeapon({ forceLegendary: opts.legendary !== false, level: opts.level ?? lootLevel(), type: opts.type || null, rarity: opts.rarity || null });
    const dx = -Math.sin(player.yaw) * 2.2 + Math.cos(player.yaw) * 0.9;
    const dz = -Math.cos(player.yaw) * 2.2 - Math.sin(player.yaw) * 0.9;
    return spawnWeaponPickup(w, player.pos.x + dx, player.pos.z + dz, { arc: true });
  },
  giveGear(opts = {}) {
    const g = generateGear({ forceLegendary: opts.legendary === true, level: opts.level ?? lootLevel(), slot: opts.slot || null, rarity: opts.rarity || null, minRarity: opts.minRarity || 'common' });
    const dx = -Math.sin(player.yaw) * 2.2 + Math.cos(player.yaw) * 0.9;
    const dz = -Math.cos(player.yaw) * 2.2 - Math.sin(player.yaw) * 0.9;
    return spawnGearPickup(g, player.pos.x + dx, player.pos.z + dz, { arc: true, silent: true });
  },
  setClockLeft(sec) { state.clock.left = Math.max(0, sec); state.clock.grace = 0; },
  killAll() {
    for (const e of [...enemies]) {
      if (!e.dead) applyDamage(e, 999999, { isCrit: true, hitPoint: new THREE.Vector3(e.x, 1.35, e.z) });
    }
  },
  wakeRoom(roomId) {
    wakeRoom(roomId);
    state.floorSpawns = state.floorSpawns.filter((s) => !s.awake);
  },
  nextFloor() {
    state.floorSpawns = [];
    state.pit.queue.length = 0;
    state.pit.waveIndex = Math.max(0, state.pit.waves - 1);
    for (const e of [...enemies]) if (!e.dead) killEnemy(e, {});
    if (state.waveInProgress) endFloor();
    if (state.mode === 'playing' && !state.victoryPending) descendFloor();
  },
  startNextWave() { this.nextFloor(); },
};

// Phones and tablets have no way to aim or move yet, so the title screen says so.
function showTouchNote() {
  if (!els.touchNote) return;
  const touchOnly = touchOnlyDevice((q) => !!(window.matchMedia && window.matchMedia(q).matches));
  els.touchNote.classList.toggle('hidden', !touchOnly);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
function boot() {
  if (els.menuVersion) els.menuVersion.textContent = `v${APP_VERSION}`;
  camera.fov = 66;
  camera.updateProjectionMatrix();
  loadMenuFloor();
  preloadEnemyModels();
  els.hudWaveTotal.textContent = '∞';
  refreshMenuLootCards();
  refreshRecordUI();
  refreshDailyUI();
  syncSettingsUI(false);
  showTouchNote();
  registerEvents();
  initAccount();
  lastTime = performance.now();
  requestAnimationFrame(animate);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => els.loading.classList.add('hidden'));
  });
}

boot();

