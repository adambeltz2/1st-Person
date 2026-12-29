import { gameStarted, guardLoop } from './crash.js'; // keep first: it catches start-up errors
import '@fontsource/bangers/latin-400.css';
import '@fontsource/rajdhani/latin-500.css';
import '@fontsource/rajdhani/latin-600.css';
import '@fontsource/rajdhani/latin-700.css';
import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { createWorld } from './world.js';
import { generateLayout, floorKind, clockGrade, clockCarry, CLOCK_CARRY_CAP, CHAMPIONS, bossFor, CELL, GRID, ORIGIN } from './dungeon.js';
import { createEchoes } from './echoes.js';
import { createRange } from './range.js';
import { generateWeapon, generateGear, claimItemId, RARITIES, ELEMENTS, rarityOf, elementOf, featuredLoot, RARITY_ORDER, LEGENDARIES, weaponIcon, GEAR_ORDER, GEAR_SLOTS, gearStatText, GEAR_SETS, activeSets, setText, salvageRefund, salvageNeedsConfirm } from './loot.js';
import { buildWeaponModel, disposeModel } from './viewmodel.js';
import { createInkPass } from './grit.js';
import { createEnemyModel, preloadEnemyModels, animateEnemy, setEnemyFlash, ENEMY_INFO } from './enemies.js';
import { AudioEngine } from './audio.js';
import { mergeStatic } from './merge.js';
import { readPad, vibratePad, touchOnlyDevice } from './gamepad.js';
import { normalizeSettings } from './settings.js';
import { BINDABLE_ACTIONS, actionKeyLabel, bindingHint, isActionDown, isBindableCode, keyLabel, normalizeBindings, setBinding } from './keys.js';
import { marketStock, MARKET_TIME } from './market.js';
import { parseSeed, randomSeed, dailySeed, floorSeed, betterDaily, bufferedClick, runSummary, readSeedLink } from './run.js';
import { refreshDot } from './status.js';
import { makeSparkTexture, toonMaterial, boxMesh, cylMesh, clamp, lerp, damp, randRange, outlineMaterial } from './render.js';
import { lootCardHTML, emptyCardHTML, incomingCardHTML, menuCardHTML, gearCardHTML, emptyGearCardHTML } from './ui.js';
import { cloudReady, onCloudChange, getCloudStatus, initCloud, signInWithGoogle, signOutCloud, pushCloudSave, mergeSave, localRecordForAccount } from './cloud.js';
import { createEffects } from './effects.js';
import { createMinimap } from './minimap.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createResume } from './resume.js';
import { createCombat } from './combat.js';
import { createBossMoves } from './bossmoves.js';
import { poseReload } from './reload.js';
import { createPickups } from './pickups.js';
import { createEndings } from './endings.js';
import { createTutorial } from './tutorial.js';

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
  bossPreacher: $('boss-preacher'), bossPreacherFill: $('boss-preacher-fill'), bossPreacherName: $('boss-preacher-name'),
  gateNote: $('gate-note'), gateSub: $('gate-sub'), minimap: $('minimap'),
  ashClock: $('ash-clock'), ashClockFill: $('ash-clock-fill'), ashClockTime: $('ash-clock-time'), ashClockLabel: $('ash-clock-label'), ashClockExtra: $('ash-clock-extra'),
  hudCredits: $('hud-credits'), hudKills: $('hud-kills'), hudBest: $('hud-best'),
  lootFeed: $('loot-feed'), enemyBars: $('enemy-bars'), floaters: $('floaters'),
  crosshair: $('crosshair'), scope: $('scope'), bomb: $('bomb-status'),
  interactPrompt: $('interact-prompt'), waveBanner: $('wave-banner'), toast: $('toast'), ammoWarning: $('ammo-warning'), reloadCue: $('reload-cue'), rangeReadout: $('range-readout'),
  weaponPanel: $('weapon-panel'), weaponSlots: $('weapon-slots'), muteIndicator: $('mute-indicator'), padIndicator: $('pad-indicator'), lookNote: $('look-note'),
  tutorialCard: $('tutorial-card'), tutTitle: $('tut-title'), tutText: $('tut-text'), tutKeys: $('tut-keys'), btnTutorialSkip: $('btn-tutorial-skip'),
  seedInput: $('seed-input'), btnSeedCopy: $('btn-seed-copy'), btnDaily: $('btn-daily'), dailyBest: $('daily-best'), seedLinkNote: $('seed-link-note'),
  invBag: $('inv-bag'), invBagHint: $('inv-bag-hint'), invSets: $('inv-sets'),
  market: $('market'), marketItems: $('market-items'), marketCredits: $('market-credits'), btnMarketLeave: $('btn-market-leave'),
  bench: $('bench'), benchItems: $('bench-items'), benchCredits: $('bench-credits'), btnBenchLeave: $('btn-bench-leave'),
  menu: $('menu'), btnStart: $('btn-start'), btnContinue: $('btn-continue'), btnManual: $('btn-manual'), menuVersion: $('menu-version'),
  menuLootCards: $('menu-loot-cards'), menuBestWave: $('menu-best-wave'), menuBestKills: $('menu-best-kills'), menuBestLegs: $('menu-best-legs'),
  accountBar: $('account-bar'), accountText: $('account-text'), accountBtn: $('btn-account'), accountDot: $('account-dot'), touchNote: $('touch-note'),
  pause: $('pause'), pauseSub: $('pause-sub'), pauseStats: $('pause-stats'),
  btnResume: $('btn-resume'), btnPauseInventory: $('btn-pause-inventory'), btnPauseRestart: $('btn-pause-restart'), btnPauseQuit: $('btn-pause-quit'),
  volumeSlider: $('volume-slider'), btnMuteToggle: $('btn-mute-toggle'),
  keybindGrid: $('keybind-grid'), btnKeyReset: $('btn-key-reset'), keybindNote: $('keybind-note'),
  inventory: $('inventory'), invKicker: $('inv-kicker'), invTitle: $('inv-title'), invSub: $('inv-sub'),
  invStats: $('inv-stats'), invGear: $('inv-gear'), invIncoming: $('inv-incoming'), invGrid: $('inv-grid'), invActions: $('inv-actions'),
  echoNote: $('echo-note'), death: $('death'), deathLine: $('death-line'), deathStats: $('death-stats'), btnRetry: $('btn-retry'), btnDeathMenu: $('btn-death-menu'),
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
// Only the scene pass needs multisampling: the scene draws into a 4x target with a depth
// texture, the ink pass reads it directly, and the composer buffers, bloom and output
// passes use plain one-sample targets. In low quality (ink and bloom off) the scene target
// is copied straight into a buffer for the output pass.
const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });

class ScenePass extends Pass {
  constructor(target) {
    super();
    this.target = target;
    this.needsSwap = false; // like RenderPass, writes into readBuffer
    this.copyToBuffer = false; // set by applyGraphicsSettings when the ink pass is off
    this.copyUniforms = THREE.UniformsUtils.clone(CopyShader.uniforms);
    const material = new THREE.ShaderMaterial({
      name: 'SceneCopy',
      uniforms: this.copyUniforms,
      vertexShader: CopyShader.vertexShader,
      fragmentShader: CopyShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    material.blending = THREE.NoBlending;
    this.copyQuad = new FullScreenQuad(material);
  }

  setSize(width, height) {
    this.target.setSize(width, height);
  }

  render(renderer, writeBuffer, readBuffer) {
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.target);
    renderer.clear(renderer.autoClearColor, renderer.autoClearDepth, renderer.autoClearStencil);
    renderer.render(scene, camera);
    if (this.copyToBuffer) {
      renderer.setRenderTarget(readBuffer);
      this.copyUniforms.tDiffuse.value = this.target.texture;
      this.copyQuad.render(renderer);
    }
    renderer.autoClear = oldAutoClear;
  }
}

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
const scenePass = new ScenePass(sceneTarget);
composer.addPass(scenePass);
const inkPass = createInkPass(camera, sceneTarget);
composer.addPass(inkPass);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.24, 0.42, 0.82);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
composer.setPixelRatio(pixelRatio);
composer.setSize(window.innerWidth, window.innerHeight);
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

const record = Object.assign({ bestWave: 0, totalKills: 0, legendaries: 0 }, readStorage(RECORD_KEY, {}));
const savedSettings = readStorage(SETTINGS_KEY, {});
const settings = normalizeSettings(savedSettings);
const audio = new AudioEngine();
audio.volume = settings.volume;
audio.muted = settings.muted;
audio.setLevels(settings.ambience, settings.effects);
audio.setMusicLevel(settings.music);

// ---------------------------------------------------------------------------
// Shared state
// ---------------------------------------------------------------------------
const state = {
  mode: 'menu', // menu | playing | paused | inventory | market | bench | dead | sealed | victory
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
  salvageConfirm: null,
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
  mouseAim: false, padAim: false, sprintToggle: false,
};
const range = createRange();
const enemies = [];
const pickups = [];
const bolts = [];
let nextEnemyId = 1;
let nextPickupId = 1;
const newPickupId = () => nextPickupId++;
let shake = 0;
let hurtFlash = 0;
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

const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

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
  const rl = poseReload(vm.model, w?.type, rp, reducedMotion());
  const moving = player.grounded ? clamp(player.moving, 0, 1.3) : 0;
  const bobT = player.bobTime;
  const bobX = Math.sin(bobT) * 0.011 * moving * (player.sprinting ? 1.5 : 1);
  const bobY = Math.abs(Math.cos(bobT)) * 0.012 * moving * (player.sprinting ? 1.6 : 1);
  const px = vm.basePos.x + bobX + vm.sprintBlend * 0.05;
  const py = vm.basePos.y + bobY - vm.swap * 0.3 - vm.sprintBlend * 0.075;
  const pz = vm.basePos.z + vm.kick * 0.075;
  const rx = vm.kick * 0.1 - vm.sprintBlend * 0.24;
  const ry = 0.03 + vm.sprintBlend * 0.42;
  const rz = vm.sprintBlend * 0.18 + Math.sin(bobT * 0.5) * 0.012 * moving;
  const a = player.aim;
  const still = 1 - a * 0.8;
  vm.model.position.set(
    THREE.MathUtils.lerp(px, bobX * 0.2, a),
    THREE.MathUtils.lerp(py, vm.basePos.y - 0.015 + bobY * 0.2 - vm.swap * 0.3, a),
    pz);
  vm.model.rotation.set(rx + rl.rx, ry * still + rl.ry, rz * still + rl.rz);
  vm.model.position.x += rl.x;
  vm.model.position.y += rl.y;
  vm.model.position.z += rl.z;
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
    state: 'spawn', spawning: true, spawnT: 0, baseScale: info.scale,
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
    applyChampion(enemy, state.layout?.champion || 'plain');
    bossMoves.setup(enemy);
    state.boss = enemy;
    els.bossName.textContent = championName(enemy.champion, enemy.kind);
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

// "BELL TYRANT", or "QUICK BELL TYRANT" for an endless variant.
function championName(key, kind) {
  return `${CHAMPIONS[key].name} ${ENEMY_INFO[kind].label.toUpperCase()}`.trim();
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

// Flayed Runners step out on open floor near the champion.
function summonAdds(e) {
  for (const side of [-1, 1]) {
    let x = e.x + side * 2.2, z = e.z;
    const [gx, gz] = state.layout.cellOf(x, z);
    if (!state.layout.floorAt(gx, gz)) { x = e.x; z = e.z + side * 1.6; }
    spawnEnemy('stalker', x, z);
  }
  showBanner(`${ENEMY_INFO[e.kind].label.toUpperCase()} CALLS`, 'RUNNERS', 'Cut them down or keep moving.', 1600, true);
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
    if (e.kind === 'tyrant') e.tollPending = true;
    summonAdds(e);
  }
  return dmg;
}

// --- Enemy projectiles -----------------------------------------------------
const boltGeo = new THREE.SphereGeometry(1, 8, 6);
const boltCoreMats = {
  normal: new THREE.MeshBasicMaterial({ color: 0xffb055, fog: false }),
  boss: new THREE.MeshBasicMaterial({ color: 0xff5a2a, fog: false }),
  echo: new THREE.MeshBasicMaterial({ color: 0xbdf3ff, fog: false }),
};
const boltGlowMats = {
  normal: new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a2a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  echo: new THREE.SpriteMaterial({ map: glowTex, color: 0x4fd0ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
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
  fireEnemyBolt(origin, tmpV1, { speed: 23, radius: 0.21, damage: e.info.damage * e.dmgMul, kind: e.kind === 'shade' ? 'echo' : 'normal', life: 3.2 });
  const color = e.boltColor || '#ffb055';
  spawnTracer(origin, origin.clone().addScaledVector(tmpV1, 6), color, { life: 0.05, opacity: 0.6 });
  sparks.burst(origin, color, 4, { speedMin: 1, speedMax: 3, lifeMin: 0.1, lifeMax: 0.22, gravity: -2, dir: tmpV1, spread: 0.7 });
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
  e.slowTimer = Math.max(e.slowTimer, e.info.boss ? seconds * 0.55 : seconds);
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
  // A dazed giant takes half again as much.
  const dmg = Math.max(1, Math.round(amount * (enemy.charge?.phase === 'stall' ? 1.5 : 1)));
  if (opts.preacher && enemy.preacher?.hp > 0 && !(enemy.ward > 0)) return bossMoves.hurtPreacher(enemy, dmg, opts);
  damageHealth(enemy, dmg, opts.weapon, opts.element);
  enemy.flash = 1;
  enemy.barVisibleTimer = 4.5;
  enemy.staggerT = Math.min(1, enemy.staggerT + (opts.isCrit ? 0.4 : 0.16));
  if (!enemy.dummy) state.run.damageDealt += dmg;
  else range.hit(enemy, dmg, performance.now());

  if (enemy.info.boss && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.35) {
    enemy.enraged = true;
    enemy.speed *= 1.22;
    els.bossFill.classList.add('enraged');
    els.bossSub.textContent = 'ENRAGED · KILL IT QUICKLY';
    showBanner(`${ENEMY_INFO[enemy.kind].label.toUpperCase()} BURNS BRIGHTER`, 'ENRAGED', 'Its attacks are faster. Keep moving.', 2200, true);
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
      else range.hit(enemy, dmg, performance.now());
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
  vibratePad(input.pad, settings, 'hurt');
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
  if (enemy.info.boss) {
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
  if (enemy.warn) enemy.warn.visible = false;
  enemy.charge = null;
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
  if (enemy.kind === 'shade') echoes.defeated(enemy); // gives back your gun and nothing else
  else spawnDrops(enemy);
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
  const ox = e.x, oy = e.info.boss ? 2.4 : 1.35, oz = e.z;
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
    const committed = e.attack?.type === 'sweep' || (e.charge && e.charge.phase !== 'windup');
    if (!committed) e.group.rotation.y = angleLerp(e.group.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
    if (e.losTimer <= 0) {
      e.hasLOS = checkLOS(e);
      e.losTimer = 0.22 + Math.random() * 0.14;
    }
    // When a wall hides the player, chase along the dungeon path instead of pushing into stone.
    if (!e.hasLOS && state.layout) {
      const fd = state.layout.flowDir(e.x, e.z, player.pos.x, player.pos.z);
      if (fd) { gx = fd[0]; gz = fd[1]; }
    }
    const slowMul = e.slowTimer > 0 ? (e.info.boss ? 0.62 : 0.45) : 1;
    let moveX = 0, moveZ = 0, moveSpeed = 0;
    let attackT = null, attackType = null;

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
    } else if (e.info.boss) {
      ({ moveX, moveZ, moveSpeed, attackT, attackType } = bossMoves.update(e, dt, { dist, nx, nz, gx, gz, slowMul }));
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
          shake = Math.max(shake, e.info.boss ? 0.65 : 0.45);
          const gp = new THREE.Vector3(e.x, 0.25, e.z);
          dust.burst(gp, '#7a5846', 26, { speedMin: 2.5, speedMax: 7, lifeMin: 0.4, lifeMax: 0.85, gravity: 0, up: 0.8 });
          sparks.burst(gp, '#ff8a3a', 22, { speedMin: 3, speedMax: 9, lifeMin: 0.22, lifeMax: 0.55, gravity: -4 });
          if (dist < a.radius) {
            damagePlayer(info.damage * e.dmgMul, e.x, e.z);
            if (state.mode !== 'playing') break;
          }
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
    } else if (e.kind === 'choirman' || e.kind === 'shade') {
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) { e.strafeTimer = randRange(1.6, 3.6); e.strafeDir = Math.random() < 0.5 ? -1 : 1; }
      if (!e.hasLOS) { moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul; }
      else if (dist > 19) { moveX = nx * 0.85 - nz * e.strafeDir * 0.3; moveZ = nz * 0.85 + nx * e.strafeDir * 0.3; moveSpeed = e.speed * slowMul; }
      else if (dist < 9) { moveX = -nx * 0.9 - nz * e.strafeDir * 0.55; moveZ = -nz * 0.9 + nx * e.strafeDir * 0.55; moveSpeed = e.speed * slowMul; }
      else { moveX = -nz * e.strafeDir; moveZ = nx * e.strafeDir; moveSpeed = e.speed * slowMul * 0.8; }
      if (e.attackCooldown <= 0 && e.burstLeft <= 0 && e.hasLOS && dist < 34) {
        e.burstLeft = e.kind === 'shade' ? 5 : 3;
        e.burstTimer = 0.12;
      }
    } else if (e.kind === 'husk') {
      if (e.attackCooldown <= 0 && dist <= 3.7) {
        startEnemyAttack(e, 'slam', 0.95, 0.62, 5.0, 1.9 + Math.random() * 0.4);
      } else if (dist > 2.9) {
        moveX = gx; moveZ = gz; moveSpeed = e.speed * slowMul;
      }
    }

    // Choir gunners, and your echo, fire short bursts while they move.
    if (e.burstLeft > 0 && !e.info.boss) {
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
        e.attackCooldown = (e.kind === 'shade' ? 1.3 : 2.0) + Math.random() * 0.9;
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
    animateEnemy(e.model, dt, t, { move: e.moveAmt, phase: e.phase, attackT, stagger: e.staggerT, recoil: e.recoil, lit: e.lit !== undefined, attackType, preacherDead: e.preacher?.hp <= 0 });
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

// Screen shake only ever grows to the strongest recent hit; the camera damps it.
function addShake(amount) {
  shake = Math.max(shake, amount);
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
  let fwd = (isActionDown(keys, settings.bindings, 'forward') ? 1 : 0) - (isActionDown(keys, settings.bindings, 'back') ? 1 : 0);
  let str = (isActionDown(keys, settings.bindings, 'right') ? 1 : 0) - (isActionDown(keys, settings.bindings, 'left') ? 1 : 0);
  const pad = input.pad;
  if (pad) { fwd += -pad.moveY; str += pad.moveX; }
  const len = Math.hypot(fwd, str);
  if (len > 1) { fwd /= len; str /= len; }
  const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
  const moveX = -sinY * fwd + cosY * str;
  const moveZ = -cosY * fwd - sinY * str;
  player.strafeAmt = str;
  const sprintHeld = isActionDown(keys, settings.bindings, 'sprint') || (settings.toggleSprint && input.sprintToggle) || (pad && pad.sprint);
  const wantSprint = sprintHeld && fwd > 0.1 && player.grounded && !player.reloading && !input.fireHeld && !wantsAim();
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
  tutorial.note('shoot');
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
      const res = applyDamage(enemy, dmg, { isCrit, isHead, preacher: !!hit.object.userData.preacher, element: w.element, weapon: w, hitPoint: hit.point, normal });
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
  vibratePad(input.pad, settings, anyKill ? 'kill' : anyHit ? 'hit' : 'shoot');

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
  tutorial.note('reload');
  player.reloading = true;
  player.reloadTimer = 0;
  player.reloadTotal = w.stats.reload / (1 + (player.gearMods.reload || 0) / 100);
  audio.reloadStart(w.type, player.reloadTotal);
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
  audio.reloadCancel();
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
  const echoNote = echoes.note();
  els.echoNote.textContent = echoNote;
  els.echoNote.classList.toggle('hidden', !echoNote);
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
  audio.setMusicLevel(settings.music);
  writeStorage(RECORD_KEY, record);
  if (save.daily) writeStorage(DAILY_KEY, save.daily); else removeStorage(DAILY_KEY);
  writeSettings();
  refreshRecordUI();
  refreshDailyUI();
  syncSettingsUI(false);
  keyCapture = null;
  renderKeybinds();
  updateHudWeapons();
}
function saveRecord() {
  writeStorage(RECORD_KEY, record);
  pushCloudSave();
}
// Add whatever this run has not yet counted toward the lifetime totals.
function bankRunTotals() {
  const run = state.run;
  // A resumed floor replays kills that were banked when the tab closed, so never count back.
  const kills = run.bankedKills || 0, legendaries = run.bankedLegendaries || 0;
  record.totalKills += Math.max(0, run.kills - kills);
  record.legendaries += Math.max(0, run.legendaryFound - legendaries);
  run.bankedKills = Math.max(kills, run.kills);
  run.bankedLegendaries = Math.max(legendaries, run.legendaryFound);
}

// A closed tab must not lose the run. The run can still go on if the page comes back.
function saveOnLeave() {
  if (state.mode === 'menu' || state.runRecorded || !state.run.startedAt) return;
  bankRunTotals();
  record.bestWave = Math.max(record.bestWave, state.wave);
  saveDailyResult();
  saveRecord();
  resume.saveOnLeave();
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
    resume.clear();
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
const SETTING_SLIDERS = [['set-sensitivity', 'sensitivity', 100], ['set-fov', 'fov', 1], ['set-ambience', 'ambience', 100], ['set-effects', 'effects', 100], ['set-music', 'music', 100], ['set-deadzone', 'deadzone', 100], ['set-controller-aim', 'controllerAim', 100]];
const SETTING_TOGGLES = [['set-invert', 'invertY'], ['set-shake', 'reduceShake'], ['set-flash', 'reduceFlash'], ['set-grain', 'grain'], ['set-lowq', 'lowQuality'], ['set-vibration', 'vibration'], ['set-toggle-aim', 'toggleAim'], ['set-toggle-sprint', 'toggleSprint']];
const TEXT_SIZES = ['SMALL', 'NORMAL', 'LARGE'];
const TEXT_SCALE = [0.9, 1, 1.15];

function registerSettingControls() {
  for (const [id, key, scale] of SETTING_SLIDERS) {
    const el = document.getElementById(id);
    el.addEventListener('input', () => {
      settings[key] = Number(el.value) / scale;
      audio.setLevels(settings.ambience, settings.effects);
      audio.setMusicLevel(settings.music);
      saveSettings();
      syncSettingsUI(false);
    });
  }
  for (const [id, key] of SETTING_TOGGLES) {
    document.getElementById(id).addEventListener('click', () => {
      settings[key] = !settings[key];
      if (key === 'toggleAim' && !settings.toggleAim) input.mouseAim = false;
      if (key === 'toggleSprint' && !settings.toggleSprint) input.sprintToggle = false;
      if (key === 'toggleAim') renderKeybinds();
      saveSettings();
      syncSettingsUI(false);
      applyGraphicsSettings();
      audio.ui();
    });
  }
  const textBtn = document.getElementById('set-textsize');
  if (textBtn) {
    textBtn.addEventListener('click', () => {
      settings.textSize = (Math.round(settings.textSize) + 1) % TEXT_SIZES.length;
      saveSettings();
      syncSettingsUI(false);
      audio.ui();
    });
  }
}

function applyTextSize() {
  const size = Math.max(0, Math.min(TEXT_SIZES.length - 1, Math.round(settings.textSize)));
  document.documentElement.style.setProperty('--text-scale', String(TEXT_SCALE[size]));
  const btn = document.getElementById('set-textsize');
  if (btn) {
    btn.textContent = TEXT_SIZES[size];
    btn.setAttribute('aria-label', `Text size: ${TEXT_SIZES[size]}`);
  }
}

// Key bindings on the pause screen. Click a key, press the new key, and the
// hints across the HUD and Field Manual update. ESC cancels the change.
const KEYBIND_HELP = 'Click a key, then press the new key. ESC cancels.';
let keyCapture = null;

function applyKeyLabels() {
  for (const el of document.querySelectorAll('[data-key]')) {
    const text = bindingHint(settings.bindings, el.dataset.key);
    if (el.textContent !== text) el.textContent = text;
  }
}

function renderKeybinds() {
  if (!els.keybindGrid) return;
  const rows = BINDABLE_ACTIONS.map(({ id, label }) => {
    const capturing = keyCapture === id;
    return `<div><button type="button" class="keybind-btn${capturing ? ' capturing' : ''}" data-action="${id}" aria-label="Change the key for ${label}">${capturing ? 'PRESS A KEY' : keyLabel(settings.bindings[id])}</button><span>${label}</span></div>`;
  });
  rows.push(
    '<div><kbd>MOUSE</kbd><span>Aim</span></div>',
    '<div><kbd>LMB</kbd><span>Shoot</span></div>',
    `<div><kbd>${settings.toggleAim ? 'RMB' : 'HOLD RMB'}</kbd><span>Aim down sights</span></div>`,
    '<div><kbd>1–4 / WHEEL</kbd><span>Swap gun</span></div>'
  );
  els.keybindGrid.innerHTML = rows.join('');
}

function focusKeybind(action) {
  if (!els.keybindGrid) return;
  const btn = els.keybindGrid.querySelector(`[data-action="${action}"]`);
  if (btn) btn.focus({ preventScroll: true });
}

function startKeyCapture(action) {
  keyCapture = action;
  renderKeybinds();
  if (els.keybindNote) els.keybindNote.textContent = 'Press the new key now. ESC cancels.';
  focusKeybind(action);
}

function onKeyCapture(e) {
  if (!keyCapture || state.mode !== 'paused') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.repeat || e.isComposing) return;
  const code = e.code || '';
  const action = keyCapture;
  if (code === 'Escape') {
    keyCapture = null;
    if (els.keybindNote) els.keybindNote.textContent = KEYBIND_HELP;
    renderKeybinds();
    focusKeybind(action);
    return;
  }
  if (!isBindableCode(code)) {
    if (els.keybindNote) els.keybindNote.textContent = 'That key cannot be used. Press another key, or ESC to cancel.';
    return;
  }
  settings.bindings = setBinding(settings.bindings, action, code);
  keyCapture = null;
  if (els.keybindNote) els.keybindNote.textContent = KEYBIND_HELP;
  saveSettings();
  syncSettingsUI(false);
  renderKeybinds();
  updateHudWeapons();
  focusKeybind(action);
  audio.ui();
}

function resetKeybindings() {
  settings.bindings = normalizeBindings({});
  keyCapture = null;
  saveSettings();
  syncSettingsUI(false);
  renderKeybinds();
  updateHudWeapons();
  if (els.keybindNote) els.keybindNote.textContent = 'Keys reset to defaults.';
  if (els.btnKeyReset) els.btnKeyReset.focus({ preventScroll: true });
  audio.ui();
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
  scenePass.copyToBuffer = low;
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
  applyKeyLabels();
  applyGraphicsSettings();
  applyTextSize();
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
  els.ammoWarning.classList.add('hidden');
  els.reloadCue.classList.add('hidden');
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
  audio.reloadCancel();
  els.ammoWarning.classList.add('hidden');
  els.reloadCue.classList.add('hidden');
  renderPauseStats();
  keyCapture = null;
  renderKeybinds();
  if (els.keybindNote) els.keybindNote.textContent = KEYBIND_HELP;
  tutorial.refreshSkipButton();
  els.pause.classList.remove('hidden');
  ensurePadFocus();
  audio.ui();
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  keyCapture = null;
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
  tutorial.note('arsenal');
  state.inventoryMode = mode;
  state.pendingDrop = pickup;
  state.salvageConfirm = null;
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
  els.ammoWarning.classList.add('hidden');
  els.reloadCue.classList.add('hidden');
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
  state.salvageConfirm = null;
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
    : `Click a gun to inspect and equip it. Your worn gear is shown above. Press ${actionKeyLabel(settings, 'interact')} on new gear to wear it; the old piece goes in your gear bag.`;
  els.invStats.innerHTML = `<span>DEPTH<b>${state.wave}</b></span><span>KILLS<b>${state.run.kills}</b></span><span>CREDITS<b>${state.credits}</b></span><span>LEVEL<b>${player.level}</b></span>`;
  if (els.invGear) {
    els.invGear.innerHTML = GEAR_ORDER.map((slot) => (player.gear[slot] ? gearCardHTML(player.gear[slot], { active: true }) : emptyGearCardHTML(slot))).join('');
  }
  const sets = activeSets(player.gear);
  els.invSets.textContent = sets.length ? `ACTIVE: ${sets.map(setText).join(' · ')}` : 'Wear two pieces from one set for a bonus.';
  const locked = inCombat();
  els.invBag.innerHTML = player.bag.map((g, i) => {
    const refund = salvageRefund(g);
    const confirming = state.salvageConfirm === salvageKey(g);
    const salvageBtns = confirming
      ? `<button class="chip-btn" type="button" data-salvage="${i}" data-pad-key="bag-salvage-${i}">CONFIRM SALVAGE $${refund}</button><button class="chip-btn" type="button" data-salvage-cancel="1" data-pad-key="bag-salvage-${i}">CANCEL</button>`
      : `<button class="chip-btn" type="button" data-salvage="${i}" data-pad-key="bag-salvage-${i}">SALVAGE $${refund}</button>`;
    return `<div class="bag-item">${gearCardHTML(g, { compare: player.gear[g.slot] })}<div class="bag-actions"><button class="chip-btn" type="button" data-wear="${i}" data-pad-key="bag-wear-${i}"${locked ? ' disabled' : ''}>WEAR</button><button class="chip-btn" type="button" data-drop="${i}" data-pad-key="bag-drop-${i}">DROP</button>${salvageBtns}</div></div>`;
  }).join('');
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
    const confirming = selW && state.salvageConfirm === salvageKey(selW);
    const salvageBtn = selW && !isActive ? (confirming
      ? `<button id="inv-salvage" class="btn btn-ghost danger" type="button">CONFIRM SALVAGE $${salvageRefund(selW)}</button><button id="inv-salvage-cancel" class="btn btn-ghost" type="button">CANCEL</button>`
      : `<button id="inv-salvage" class="btn btn-ghost" type="button">SALVAGE $${salvageRefund(selW)}</button>`) : '';
    els.invActions.innerHTML = `<span class="inv-hint">Stats are compared to your equipped gun.</span><button id="inv-equip" class="btn btn-primary" ${(!selW || isActive) ? 'disabled' : ''}>${isActive ? 'EQUIPPED' : 'EQUIP SELECTED'}</button>${salvageBtn}<button id="inv-drop" class="btn btn-ghost danger" ${(!selW || n <= 1) ? 'disabled' : ''}>DROP</button><button id="inv-close" class="btn btn-ghost">CLOSE [${actionKeyLabel(settings, 'arsenal')}]</button>`;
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
  else if (id === 'inv-salvage') salvageGun(state.selectedSlot);
  else if (id === 'inv-salvage-cancel') cancelSalvage();
}

// Salvage spare gear and spare guns for credits. Worn gear and the held gun are never offered.
function salvageKey(item) {
  return `${item.kind === 'gear' ? 'gear' : 'weapon'}:${item.id}`;
}
function refreshSalvageScreens() {
  if (state.mode === 'inventory') renderInventory();
  else if (state.mode === 'bench') renderBench();
}
function cancelSalvage() {
  state.salvageConfirm = null;
  refreshSalvageScreens();
  audio.ui();
}
function grantSalvage(item) {
  const refund = salvageRefund(item);
  state.credits += refund;
  updateCreditsHud();
  state.promptKey = '';
  audio.coin();
  showToast(`Salvaged ${item.name} for $${refund}.`, 1900);
  return refund;
}
function salvageBagGear(i) {
  const g = player.bag[i];
  if (!g) return;
  const key = salvageKey(g);
  if (salvageNeedsConfirm(g) && state.salvageConfirm !== key) {
    state.salvageConfirm = key;
    refreshSalvageScreens();
    audio.ui();
    return;
  }
  state.salvageConfirm = null;
  player.bag.splice(i, 1);
  grantSalvage(g);
  refreshSalvageScreens();
}
function salvageGun(slot) {
  if (slot === player.slot) return; // the held gun stays with you
  if (state.mode === 'inventory' && state.inventoryMode === 'swap') return;
  const w = player.weapons[slot];
  if (!w) return;
  const key = salvageKey(w);
  if (salvageNeedsConfirm(w) && state.salvageConfirm !== key) {
    state.salvageConfirm = key;
    refreshSalvageScreens();
    audio.ui();
    return;
  }
  state.salvageConfirm = null;
  player.weapons[slot] = null;
  grantSalvage(w);
  updateHudWeapons();
  if (state.mode === 'inventory') state.selectedSlot = player.slot;
  refreshSalvageScreens();
}

// The prep room bench: a salvage list for spare gear and spare guns.
function openBench() {
  if (state.mode !== 'playing' || !state.prep) return;
  state.mode = 'bench';
  state.salvageConfirm = null;
  releaseControls();
  renderBench();
  els.bench.classList.remove('hidden');
  ensurePadFocus(true);
  audio.ui();
}
function closeBench() {
  if (state.mode !== 'bench') return;
  state.salvageConfirm = null;
  els.bench.classList.add('hidden');
  state.mode = 'playing';
  state.fireGuardUntil = state.time + 0.25;
  clearKeys();
  audio.ui();
  requestLock();
}
function benchSalvageHTML(source, index, item) {
  const refund = salvageRefund(item);
  const rc = rarityOf(item);
  const kind = source === 'gear' ? GEAR_SLOTS[item.slot].label : item.typeName.toUpperCase();
  const key = `bench-${source}-${index}`;
  const confirming = state.salvageConfirm === salvageKey(item);
  const buttons = confirming
    ? `<button class="btn btn-ghost danger" type="button" data-bench-salvage="${source}:${index}" data-pad-key="${key}">CONFIRM SALVAGE $${refund}</button><button class="btn btn-ghost" type="button" data-bench-cancel="1" data-pad-key="${key}">CANCEL</button>`
    : `<button class="btn btn-ghost" type="button" data-bench-salvage="${source}:${index}" data-pad-key="${key}">SALVAGE $${refund}</button>`;
  return `<div class="bench-row" style="--rc:${rc.color}"><div class="bench-info"><span class="bench-name">${item.name}</span><span class="bench-meta">${rc.label} ${kind} · LV ${item.level}</span></div><div class="bench-actions">${buttons}</div></div>`;
}
function renderBench() {
  if (!els.bench) return;
  updateCreditsHud();
  const rows = [];
  player.bag.forEach((g, i) => rows.push(benchSalvageHTML('gear', i, g)));
  player.weapons.forEach((w, i) => { if (w && i !== player.slot) rows.push(benchSalvageHTML('gun', i, w)); });
  els.benchItems.innerHTML = rows.length
    ? rows.join('')
    : '<p class="bench-empty">No spare gear or guns to salvage. Swap a worn piece or carry an extra gun and it will show here.</p>';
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
const FLOOR_TITLES = ['FIRST BLOOD', 'THE CHOIR WAKES', 'DUST AND SCREAMING', 'NO GODS LEFT', 'SOMETHING BIGGER', 'ASH AND IRON', 'THEY KEEP COMING', 'THE PIT HUNGERS', 'NO WAY OUT', 'THE PULPIT'];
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
  els.ammoWarning.classList.add('hidden');
  els.reloadCue.classList.add('hidden');
  els.bossBar.classList.add('hidden');
  els.gateNote.classList.add('hidden');
  updateClockHud();
  const left = echoes.leave();
  commitRunRecord(true);
  const lines = [
    'The Ash Clock hit zero. The gate turned to stone.',
    'You did not fall to the Choir. You simply ran out of time.',
    `Depth ${state.wave} did not fall in time.`,
    'The Pit only opens for the quick.',
  ];
  els.sealedLine.textContent = left ? `Your echo stays at depth ${left.depth} with your ${left.gun.name}.` : pickRandom(lines);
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
  els.ammoWarning.classList.add('hidden');
  els.reloadCue.classList.add('hidden');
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
  const echo = echoes.place(layout);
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
    if (n === 10) showBanner('DEPTH 10 · FINAL CHAMPION', 'THE PULPIT', 'Kill the champion. Break the Choir.', 3200, true);
    else showBanner(`DEPTH ${n} · CHAMPION`, championName(layout.champion, bossFor(n)), CHAMPIONS[layout.champion].rule, 3000, true);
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
  if (echo) showToast(`Your echo waits on this depth with your ${echo.gun.name}.`, 3600);
  audio.waveStart();
  updateVitalsHud();
  updateHudDynamic(0);
  resume.save();
}

// --- Prep room ---------------------------------------------------------------
// The safe room between depths: no clock, targets to try guns on, the loot you
// carried in, the Ash Market and an arsenal bench. Its gate leads down.
function enterPrep() {
  if (state.mode !== 'playing' || state.prep) return;
  const loot = pickups.filter((p) => p.kind === 'weapon' || p.kind === 'gear').map((p) => ({ weapon: p.weapon, gear: p.gear, manual: p.manual }));
  clearFloorEntities();
  echoes.commit();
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
  resume.save();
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
  pickups.push({ id: newPickupId(), kind: 'bench', group, x, z, y: 0, settled: true, age: 0 });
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
  pickups.push({ id: newPickupId(), kind: 'chest', group, lid, seal, guards: chest.guards, room: chest.room, x: chest.x, z: chest.z, y: 0, settled: true, age: 0, opened: false });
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

// Champion check: the boss is sleeping in a pack, waiting in a wave queue, or alive.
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
  return enemies.some((e) => !e.dead && e.info.boss);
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

// Breaking the boss ends the floor. Any enemy still awake falls with it, without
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
  echoes.reset();
  rebuildRayTargets();
}

function maybeEndFloor() {
  if (state.mode !== 'playing' || !state.waveInProgress) return;
  const layout = state.layout;
  // Champion floors: breaking the boss ends the floor. Leftover enemies fall with it.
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
  clearHudTimers();
  els.toast.classList.remove('show');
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
  state.salvageConfirm = null;
  state.selectedSlot = 0;
  state.victoryShown = false;
  state.victoryPending = false;
  state.victoryTimer = 0;
  state.promptKey = '';
  input.fireHeld = false;
  input.mouseFireHeld = false;
  input.fireJustPressed = false;
  clearKeys();
  tutorial.resetRun();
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

// A seed link opens the title screen with that seed ready to start.
function applySeedLink() {
  const link = readSeedLink(window.location.search);
  if (!link) return;
  if (link.ok) {
    els.seedInput.value = link.label;
    els.btnStart.focus({ preventScroll: true });
    return;
  }
  els.seedLinkNote.textContent = 'SEED LINK NOT VALID — USING RANDOM FLOORS';
  els.seedLinkNote.classList.remove('hidden');
}

function startGame(opts = {}) {
  audio.init();
  keyCapture = null;
  const saved = opts.saved || null;
  state.seed = saved ? saved.seed : chooseSeed(!!opts.daily);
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
  if (saved) resume.restore(saved);
  syncSettingsUI(false);
  requestLock();
}

function restartRun() {
  if (state.mode !== 'paused' && state.mode !== 'dead' && state.mode !== 'sealed') return;
  keyCapture = null;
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
  keyCapture = null;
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
  resume.refreshButton();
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
  const noAmmo = !!w && !w.infinite && w.mag <= 0 && w.reserve <= 0;
  els.ammoWarning.classList.toggle('hidden', !(noAmmo && !player.reloading));
  els.reloadCue.classList.toggle('hidden', !player.reloading);
  const rangeNow = state.prep ? range.read(performance.now()) : null;
  if (rangeNow) {
    const txt = `DPS ${rangeNow.dps} · TOTAL ${rangeNow.total}`;
    if (els.rangeReadout.textContent !== txt) els.rangeReadout.textContent = txt;
    els.rangeReadout.classList.remove('hidden');
  } else {
    els.rangeReadout.classList.add('hidden');
  }

  const boss = state.boss;
  if (boss && !boss.dead) {
    els.bossBar.classList.remove('hidden');
    els.bossHp.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
    els.bossFill.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
    bossMoves.drawBar(boss);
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
      const championStanding = bossStanding();
      objective = championStanding ? `SLAY THE CHAMPION · ${alive + asleep + pitPending()} LEFT` : `CHOIR REMAINING · ${alive + pitPending()}`;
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

// The soundtrack's mood: quiet between floors, harder while something is after you.
let fightUntil = 0;
function musicMood() {
  const over = ['dead', 'victory', 'sealed'].includes(state.mode); // the run has stopped: results screens
  if (over || state.mode === 'menu' || state.mode === 'manual' || state.prep) return 'calm';
  if (enemies.some((e) => !e.dead && !e.dummy)) fightUntil = sceneTime + 3;
  if (state.boss) return 'boss';
  return sceneTime < fightUntil ? 'fight' : 'explore';
}

const animate = guardLoop((now) => {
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
  tutorial.update(dt);
  audio.setMood(musicMood());
  audio.setMusicDuck(state.mode === 'paused' || state.mode === 'inventory' ? 0.3 : 1);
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
});

















function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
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
  for (const button of document.querySelectorAll('.btn-seed-link')) button.addEventListener('click', () => copySeedLink(button));
  els.seedInput.addEventListener('input', () => els.seedLinkNote.classList.add('hidden'));
  els.btnContinue.addEventListener('click', () => { const saved = resume.read(); if (saved) startGame({ saved }); });
  els.btnDaily.addEventListener('click', () => { startGame({ daily: true }); });
  els.btnSeedCopy.addEventListener('click', copySeed);
  els.btnManual.addEventListener('click', () => { openManual(); });
  els.btnManualClose.addEventListener('click', () => { closeManual(); });
  els.btnResume.addEventListener('click', () => { resumeGame(); });
  els.btnPauseInventory.addEventListener('click', () => { openInventory('manage'); });
  els.btnPauseRestart.addEventListener('click', () => { restartRun(); });
  els.btnPauseQuit.addEventListener('click', () => { quitToTitle(); });
  if (els.btnTutorialSkip) els.btnTutorialSkip.addEventListener('click', () => { tutorial.skip(); audio.ui(); });
  els.volumeSlider.addEventListener('input', () => {
    audio.init();
    audio.setVolume(Number(els.volumeSlider.value) / 100);
    saveSettings();
    syncSettingsUI(false);
  });
  els.btnMuteToggle.addEventListener('click', () => { toggleMute(); });
  if (els.keybindGrid) {
    els.keybindGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (btn) startKeyCapture(btn.dataset.action);
    });
  }
  if (els.btnKeyReset) els.btnKeyReset.addEventListener('click', resetKeybindings);
  document.addEventListener('keydown', onKeyCapture, true);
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
    else if (btn.dataset.salvage !== undefined) { salvageBagGear(Number(btn.dataset.salvage)); return; }
    else if (btn.dataset.salvageCancel !== undefined) { cancelSalvage(); return; }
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
  els.btnBenchLeave.addEventListener('click', () => { closeBench(); });
  els.benchItems.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    if (btn.dataset.benchCancel !== undefined) { cancelSalvage(); return; }
    const raw = btn.dataset.benchSalvage;
    if (!raw) return;
    const [source, index] = raw.split(':');
    if (source === 'gear') salvageBagGear(Number(index));
    else if (source === 'gun') salvageGun(Number(index));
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

const {
  sparks, dust, spawnTracer, clearTracers, updateTracers,
} = createEffects({
  scene, sparkTex, glowTex,
});

const {
  drawMinimap, mapPoint,
} = createMinimap({
  els, state, enemies, player, pickups,
});

const {
  addLootFeed, showToast, updateCreditsHud, updateVitalsHud, spawnFloaterAtPlayer, updateHudWeapons, showBanner, triggerHitmarker, spawnFloater, updateKillsHud, clearHudTimers, updateEnemyBars,
} = createHud({
  els, tmpV2, camera, player, state, activeWeapon, enemies, tmpV1, settings,
});

const resume = createResume({
  els, state, player, pickups, readStorage, writeStorage, removeStorage, claimItemId,
  refreshGearMods, equipWeapon, beginFloor, enterPrep, clearFloorEntities,
  spawnWeaponPickup: (...args) => spawnWeaponPickup(...args), spawnGearPickup: (...args) => spawnGearPickup(...args),
  updateVitalsHud: () => updateVitalsHud(), updateCreditsHud: () => updateCreditsHud(), updateKillsHud: () => updateKillsHud(), showToast: (...args) => showToast(...args),
});
// Enter on the title screen carries on a saved run, so one key press cannot replace it.
function enterFromTitle() {
  const saved = els.seedInput.value.trim() ? null : resume.read(); // a typed seed asks for a new run
  startGame(saved ? { saved } : {});
}

// The input module is created last; these two reach it through small wrappers.
const {
  spawnWeaponPickup, spawnGearPickup, spawnPickup, removePickupAt, spawnMarketStall, updatePickups, closeMarket, buyMarketItem, tryInteract, openMarket,
} = createPickups({
  glowTex, scene, newPickupId, pickups, state, addLootFeed, audio, showToast, player, releaseControls, els, ensurePadFocus: (...args) => ensurePadFocus(...args), updateCreditsHud, updateVitalsHud, lootLevel, clearKeys: (...args) => clearKeys(...args), requestLock: (...args) => requestLock(...args), disposeTree, spawnFloaterAtPlayer, updateHudWeapons, ownedCount, world, canAutoTake, pickupWeapon, pickupGear, openBench, openChest, wakeEcho: (p) => echoes.wake(p), interactKey: () => actionKeyLabel(settings, 'interact'),
});

const {
  die, renderEndStats, showVictory, copySummary, copySeedLink, continueEndless, endScreenReady,
} = createEndings({
  player, state, escapeHTML, input, clearKeys: (...args) => clearKeys(...args), els, commitRunRecord, pickRandom, ensurePadFocus: (...args) => ensurePadFocus(...args), record, saveRecord, refreshRecordUI, audio, enterPrep, requestLock: (...args) => requestLock(...args),
  leaveEcho: () => echoes.leave(),
});

const {
  MELEE_SWING, igniteBarrels, detonate, explodeBarrel, clearBombs, wallBetween, updateBarrels, updateBombs, meleeStrike, throwBomb, bombs,
} = createCombat({
  resolveEnemyCircle, state, player, vm, audio, enemyScaling, enemies, applyDamage, triggerHitmarker, addShake, world, sparks, dust, damagePlayer, refreshWorldHitMeshes, rebuildRayTargets, showToast, camera, scene,
});

const echoes = createEchoes({
  state, player, pickups, scene, glowTex, newPickupId, readStorage, writeStorage, removePickupAt,
  spawnEnemy, spawnWeaponPickup, spawnPickup, addCredits, wallBetween, world, sparks, audio, showBanner, showToast,
});

const bossMoves = createBossMoves({
  state, player, audio, els, sparks, dust, damagePlayer, fireEnemyBolt, startEnemyAttack, resolveEnemyCircle,
  showBanner, addShake, applyLifesteal, spawnFloater,
});

const {
  ensurePadFocus, clearKeys, requestLock, pollGamepad, onKeyDown, onKeyUp, onMouseUp, showPadIndicator, handlePointerLockChange, lockUnavailable, onMouseMove, onMouseDown, onWheel,
} = createInput({
  els, state, input, settings, lookScale, player, meleeStrike, throwBomb, cycleWeapon, tryInteract, startReload, tryJump, openPause, openInventory, closeManual, resumeGame, closeMarket, closeBench, closeInventory, endScreenReady, quitToTitle, showToast, toggleMute, switchWeapon, doSwap, renderInventory, audio, restartRun, continueEndless, startGame: enterFromTitle,
});

const tutorial = createTutorial({
  els, settings, state, player, pickups, enemies, activeWeapon, saveSettings: () => saveSettings(),
});

// ---------------------------------------------------------------------------
// Hidden debug helpers for automated checks
// ---------------------------------------------------------------------------
if (import.meta.env.DEV) window.__game = {
  audio, state, player, input, enemies, pickups, bolts, world, camera, scene, renderer, composer, scenePass, sceneTarget, tutorial,
  startGame, resetRun, spawnEnemy, applyDamage, killEnemy, handleOnHit, explodeBarrel, meleeStrike, throwBomb, bombs, beginFloor, endFloor, descendFloor, generateLayout, floorKind,
  renderAccountUI, wearFromBag, dropFromBag, damagePlayer, openMarket, buyMarketItem, closeMarket,   tryInteract, localSaveData, applyCloudSave, getCloudStatus, mergeSave, inkPass, bloomPass, applyGraphicsSettings,
  startPitWave, updatePitFloor, bossStanding, pitPending, echoes,
  enterPrep, openInventory, closeInventory, equipWeapon, pickupWeapon, spawnWeaponPickup, spawnPickup,
  generateGear, equipGear, pickupGear, spawnGearPickup, spawnDrops, sealFloor, startFloorClock, updateClock, settleClockOnClear, refreshGearMods, updateClockHud, clockGrade, clockCarry,
  updateHudWeapons, renderInventory, renderEndStats, showVictory, die, continueEndless,
  restartRun, quitToTitle, openPause, resumeGame, fireWeapon, startReload, updateFloor, updateEnemies, drawMinimap, minimapPoint: mapPoint, openBench, closeBench, salvageBagGear, salvageGun, renderBench,
  // How far a gun's reload moves it, halfway through and once finished; `calm` uses the reduce-motion pose.
  reloadMotion(type, calm = false) {
    const model = buildWeaponModel({ type, rarity: 'common', element: 'none' }, { arms: true });
    const measure = (t) => {
      const body = poseReload(model, type, t, calm);
      let total = Object.values(body).reduce((sum, v) => sum + Math.abs(v), 0);
      model.traverse((o) => { if (o.userData.home) total += o.position.distanceTo(o.userData.home); });
      return total;
    };
    const result = { mid: measure(0.4), end: measure(1) };
    disposeModel(model);
    return result;
  },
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
  resume.refreshButton();
  syncSettingsUI(false);
  renderKeybinds();
  tutorial.refreshSkipButton();
  showTouchNote();
  registerEvents();
  applySeedLink();
  initAccount();
  lastTime = performance.now();
  requestAnimationFrame(animate);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => els.loading.classList.add('hidden'));
  });
}

boot();
gameStarted(() => { openPause(); audio.suspend(); });

