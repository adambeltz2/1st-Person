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
import { generateLayout, floorKind, clockGrade, clockCarry, CHAMPIONS } from './dungeon.js';
import { createEchoes } from './echoes.js';
import { createChampion } from './champion.js';
import { createWar } from './war.js';
import { createPractice } from './practice.js';
import { createCodex } from './codex.js';
import { createHistory } from './history.js';
import { encodeSave, decodeSave, mergeTransfer, transferReport } from './transfer.js';
import { RULES, twistFor } from './rules.js';
import { createCaptions } from './captions.js';
import { applyPalette } from './palette.js';
import { clockRunningOut } from './music.js';
import { createSlowHint, shouldSuggestLowQuality } from './slowframes.js';
import { createRange } from './range.js';
import { generateWeapon, generateGear, claimItemId, RARITIES, elementOf, featuredLoot, GEAR_ORDER, GEAR_SLOTS, GEAR_SETS, activeSets } from './loot.js';
import { buildWeaponModel, disposeModel } from './viewmodel.js';
import { createInkPass } from './grit.js';
import { createEnemyModel, preloadEnemyModels, ENEMY_INFO, cantorSlowFactor, CANTOR_SLOW_RADIUS } from './enemies.js';
import { AudioEngine } from './audio.js';
import { vibratePad, touchOnlyDevice } from './gamepad.js';
import { normalizeSettings } from './settings.js';
import { BINDABLE_ACTIONS, actionKeyLabel, bindingHint, isActionDown, isBindableCode, keyLabel, normalizeBindings, setBinding } from './keys.js';
import { parseSeed, randomSeed, dailySeed, betterDaily, readSeedLink, localDay, updateStreak, currentStreak, streakText } from './run.js';
import { refreshDot } from './status.js';
import { makeSparkTexture, clamp, lerp, damp, randRange, outlineMaterial } from './render.js';
import { menuCardHTML } from './ui.js';
import { cloudReady, onCloudChange, getCloudStatus, initCloud, signInWithGoogle, signOutCloud, pushCloudSave, mergeSave, localRecordForAccount } from './cloud.js';
import { createEffects } from './effects.js';
import { createMinimap } from './minimap.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createResume } from './resume.js';
import { createPresets } from './presets.js';
import { createCombat } from './combat.js';
import { createBossMoves } from './bossmoves.js';
import { ARMOUR } from './rigmoves.js';
import { poseReload } from './reload.js';
import { createPickups } from './pickups.js';
import { createEndings } from './endings.js';
import { createTutorial } from './tutorial.js';
import { createBolts } from './bolts.js';
import { createFoes } from './foes.js';
import { createClock } from './clock.js';
import { createWeapons } from './weapons.js';
import { createInventory } from './inventory.js';
import { createFloors } from './floors.js';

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
  seedInput: $('seed-input'), btnSeedCopy: $('btn-seed-copy'), btnDaily: $('btn-daily'), dailyBest: $('daily-best'), dailyStreak: $('daily-streak'), seedLinkNote: $('seed-link-note'),
  invBag: $('inv-bag'), invBagHint: $('inv-bag-hint'), invSets: $('inv-sets'), invPresets: $('inv-presets'),
  market: $('market'), marketItems: $('market-items'), marketCredits: $('market-credits'), btnMarketLeave: $('btn-market-leave'),
  bench: $('bench'), benchItems: $('bench-items'), benchCredits: $('bench-credits'), benchBulk: $('bench-bulk'), btnBenchLeave: $('btn-bench-leave'),
  menu: $('menu'), btnStart: $('btn-start'), btnContinue: $('btn-continue'), btnManual: $('btn-manual'), menuVersion: $('menu-version'),
  menuLootCards: $('menu-loot-cards'), menuBestWave: $('menu-best-wave'), menuBestKills: $('menu-best-kills'), menuBestLegs: $('menu-best-legs'),
  accountBar: $('account-bar'), accountText: $('account-text'), accountBtn: $('btn-account'), accountDot: $('account-dot'), touchNote: $('touch-note'),
  pause: $('pause'), pauseSub: $('pause-sub'), pauseStats: $('pause-stats'),
  lowqHint: $('lowq-hint'), btnLowqOn: $('btn-lowq-on'), btnLowqLater: $('btn-lowq-later'),
  btnResume: $('btn-resume'), btnPauseInventory: $('btn-pause-inventory'), btnPauseRestart: $('btn-pause-restart'), btnPauseQuit: $('btn-pause-quit'),
  volumeSlider: $('volume-slider'), btnMuteToggle: $('btn-mute-toggle'),
  btnFullscreen: $('btn-fullscreen'), hintFullscreen: $('hint-fullscreen'), fullscreenLabel: $('fullscreen-label'),
  keybindGrid: $('keybind-grid'), btnKeyReset: $('btn-key-reset'), keybindNote: $('keybind-note'),
  inventory: $('inventory'), invKicker: $('inv-kicker'), invTitle: $('inv-title'), invSub: $('inv-sub'),
  invStats: $('inv-stats'), invGear: $('inv-gear'), invIncoming: $('inv-incoming'), invGrid: $('inv-grid'), invActions: $('inv-actions'),
  echoNote: $('echo-note'), championNote: $('champion-note'), waveChip: $('wave-chip'), btnCamp: $('btn-camp'), btnVictoryCamp: $('btn-victory-camp'),
  btnPractice: $('btn-practice'), practicePanel: $('practice-panel'), practiceResult: $('practice-result'), practiceTimer: $('practice-timer'),
  warmap: $('warmap'), warmapLine: $('warmap-line'), warmapCanvas: $('warmap-canvas'), warmapMissions: $('warmap-missions'), btnWarmapClose: $('btn-warmap-close'), story: $('story'), storyKicker: $('story-kicker'), storyTitle: $('story-title'),
  storyText: $('story-text'), storyDots: $('story-dots'), storyNext: $('btn-story-next'), storySkip: $('btn-story-skip'), death: $('death'), deathLine: $('death-line'), deathStats: $('death-stats'), btnRetry: $('btn-retry'), btnDeathMenu: $('btn-death-menu'),
  victory: $('victory'), victoryStats: $('victory-stats'), btnEndless: $('btn-endless'), btnVictoryMenu: $('btn-victory-menu'),
  sealed: $('sealed'), sealedLine: $('sealed-line'), sealedStats: $('sealed-stats'), btnSealedRetry: $('btn-sealed-retry'), btnSealedMenu: $('btn-sealed-menu'),
  manual: $('manual'), manualScroll: document.querySelector('#manual .manual-wrap'), btnManualClose: $('btn-manual-close'), loading: $('loading'),
  codex: $('codex'), codexScroll: document.querySelector('#codex .codex-wrap'), codexPages: $('codex-pages'), codexCount: $('codex-count'),
  history: $('history'), historyScroll: document.querySelector('#history .codex-wrap'), historyTotals: $('history-totals'), historyRuns: $('history-runs'),
  btnHistory: $('btn-history'), btnHistoryClose: $('btn-history-close'), btnHistoryClear: $('btn-history-clear'), btnHistoryCopy: $('btn-history-copy'),
  transfer: $('transfer'), transferScroll: document.querySelector('#transfer .overlay-card'), transferCode: $('transfer-code'), transferStatus: $('transfer-status'),
  btnExportSave: $('btn-export-save'), btnImportSave: $('btn-import-save'), btnTransferCopy: $('btn-transfer-copy'), btnTransferDownload: $('btn-transfer-download'),
  btnTransferImport: $('btn-transfer-import'), btnTransferClose: $('btn-transfer-close'),
  btnCodex: $('btn-codex'), btnPauseCodex: $('btn-pause-codex'), btnCodexClose: $('btn-codex-close'),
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
const STREAK_KEY = 'dust-and-bone-streak-v1';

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

// Kept apart from the synced settings: captions are about this player on this screen.
const ACCESS_KEY = 'dust-and-bone-access-v1';
let access = null; // read once storage helpers exist
const captions = createCaptions({ el: document.getElementById('caption'), enabled: () => !!access?.captions });
audio.onCue = (cue) => captions.show(cue);
audio.volume = settings.volume;
audio.muted = settings.muted;
audio.setLevels(settings.ambience, settings.effects);
audio.setMusicLevel(settings.music);

// ---------------------------------------------------------------------------
// Shared state
// ---------------------------------------------------------------------------
const state = {
  mode: 'menu', // menu | playing | paused | inventory | market | bench | dead | sealed | victory | warmap
  war: null, // { mission, cleared, failed } while in the war camp or on a mission
  slowHint: false, // the low-quality hint is on the pause screen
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
  codexOpen: false,
  historyOpen: false,
  transferOpen: false,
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
  presets: [null, null, null], // saved loadouts, see presets.js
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
  const rule = RULES[state.layout?.rule]; // an endless floor's extra rule, if any
  const maxHp = Math.round(info.hp * sc.hp * (rule?.hp || 1));
  const enemy = {
    id: nextEnemyId++, kind, info, model, group, x, z, y: 0,
    hp: maxHp, maxHp, radius: info.radius, height: info.height,
    speed: info.speed * sc.speed * (rule?.speed || 1), dmgMul: sc.dmg,
    xpValue: Math.round(info.xp * (1 + 0.05 * (Math.max(1, state.wave) - 1)) * (rule?.xp || 1)),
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
  if (kind === 'cantor') {
    // The cyan ring on the floor shows the slow zone; it is not part of the hit shape.
    const aura = new THREE.Group();
    const auraMat = new THREE.MeshBasicMaterial({ color: 0x6ce8ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(CANTOR_SLOW_RADIUS - 0.14, CANTOR_SLOW_RADIUS, 64), auraMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.07;
    ring.renderOrder = 1;
    aura.add(ring);
    // Three bright motes drift around the ring so the song reads at a glance.
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xaef6ff, fog: false });
    for (let i = 0; i < 3; i++) {
      const mote = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), moteMat);
      const a = (i / 3) * Math.PI * 2;
      mote.position.set(Math.cos(a) * CANTOR_SLOW_RADIUS, 0.12, Math.sin(a) * CANTOR_SLOW_RADIUS);
      aura.add(mote);
    }
    group.add(aura);
    enemy.aura = aura;
    enemy.auraMat = auraMat;
  }
  if (info.boss) {
    applyChampion(enemy, state.layout?.champion || 'plain');
    bossMoves.setup(enemy);
    state.boss = enemy;
    els.bossName.textContent = championName(enemy.champion, enemy.kind);
    els.bossHp.textContent = `${enemy.hp} / ${enemy.maxHp}`;
    els.bossFill.style.width = '100%';
    els.bossFill.classList.remove('enraged');
    els.bossSub.textContent = info.rig ? 'WARLORD OF THE SALT GRAVES' : 'CHAMPION OF THE ASHEN CHOIR';
    els.bossBar.classList.remove('hidden');
    audio.bossRoar();
    addShake(0.4);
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

// Flayed Runners step out on open floor near the champion (the Mother drops Pilgrims).
function summonAdds(e) {
  const add = e.info.adds || 'stalker';
  for (const side of [-1, 1]) {
    let x = e.x + side * (e.radius + 0.8), z = e.z;
    const [gx, gz] = state.layout.cellOf(x, z);
    if (!state.layout.floorAt(gx, gz)) { x = e.x; z = e.z + side * 1.6; }
    spawnEnemy(add, x, z);
  }
  showBanner(`${ENEMY_INFO[e.kind].label.toUpperCase()} CALLS`, add === 'bomber' ? 'FUSE PILGRIMS' : 'RUNNERS', 'Cut them down or keep moving.', 1600, true);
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
  if (!e.info.prop) applyLifesteal(weapon, Math.min(dmg, e.hp));
  e.hp -= dmg;
  if (e.summonsAt?.length && e.hp > 0 && e.hp <= e.maxHp * e.summonsAt[0]) {
    e.summonsAt.shift();
    if (e.kind === 'tyrant') e.tollPending = true;
    summonAdds(e);
  }
  return dmg;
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
  addShake(0.32);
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

const RAM_SHOVE = 0.28; // metres for each pellet that lands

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
  // The Ram shoves what it hits. Bosses and targets do not budge.
  if (w.effect === 'ram' && !target.dead && !target.dummy && !target.info.boss && !target.info.prop) {
    const dx = target.x - player.pos.x, dz = target.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
    target.x += (dx / d) * RAM_SHOVE;
    target.z += (dz / d) * RAM_SHOVE;
    resolveEnemyCircle(target, target.radius);
  }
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
  // A dazed giant takes half again as much. A rig's plating turns most of a shot
  // that misses its rider, until its wheels are gone.
  const plated = enemy.info.rig && opts.weak === false && !opts.preacher && enemy.preacher?.hp > 0;
  const dmg = Math.max(1, Math.round(amount * (enemy.charge?.phase === 'stall' ? 1.5 : 1) * (plated ? ARMOUR : 1)));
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
    addShake(0.5);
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
    addShake(0.38);
    spawnFloaterAtPlayer('SHIELD BROKEN', 'crit');
  }
  if (dmg > 0) {
    player.hp -= dmg;
    if (state.practice) practice.noteDamage(dmg);
    if (dmg > 2) audio.hurt();
    hurtFlash = Math.min(1, hurtFlash + 0.35 + dmg * 0.022);
    addShake(0.18 + Math.min(0.38, dmg * 0.016));
  } else {
    hurtFlash = Math.max(hurtFlash, 0.22);
    addShake(0.12);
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
  const dropHealth = (x, z) => { if (!RULES[state.layout?.rule]?.noHealth) spawnPickup('health', x, z); };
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
    // A warlord's relic comes from no other source.
    if (enemy.kind === 'ironmother') spawnWeaponPickup(generateWeapon({ relic: 'Mother’s Ram', level: lvl + 1 }), px, pz + 2, { arc: true });
    dropHealth(px + randRange(-1.2, 1.2), pz + 1.2);
    spawnPickup('ammo', px + randRange(-1.2, 1.2), pz - 1.0);
  } else if (enemy.kind === 'husk') {
    dropWeapon({ minRarity: 'uncommon', luck: info.lootLuck + 1, level: lvl + (Math.random() < 0.3 ? 1 : 0) }, randRange(-0.5, 0.5), randRange(-0.5, 0.5));
    if (Math.random() < 0.5) dropGear({ minRarity: 'uncommon', luck: 1, level: lvl + (Math.random() < 0.25 ? 1 : 0) }, randRange(-0.6, 0.6), randRange(-0.6, 0.6));
    if (Math.random() < 0.55) dropHealth(px + randRange(-1, 1), pz + randRange(-1, 1));
    if (Math.random() < 0.6) spawnPickup('ammo', px + randRange(-1, 1), pz + randRange(-1, 1));
  } else {
    let chance = info.lootChance;
    // The first two kills always drop a gun so the loot loop starts right away.
    if (state.run.weaponDrops < 2) chance = 1;
    if (Math.random() < chance) dropWeapon({ luck: info.lootLuck, level: lvl }, randRange(-0.5, 0.5), randRange(-0.5, 0.5));
    if (Math.random() < 0.13) dropGear({ luck: 0, level: lvl }, randRange(-0.5, 0.5), randRange(-0.5, 0.5));
    if (Math.random() < 0.15) dropHealth(px + randRange(-0.8, 0.8), pz + randRange(-0.8, 0.8));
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
  if (enemy.info.prop) { burnStores(enemy); return; }
  state.run.kills++;
  state.kills = state.run.kills;
  updateKillsHud();
  // Gear effects on kill: Windstep stacks speed, Hare's Heart feeds the clock.
  if (player.gearMods.effects.windstep) { player.windstep.stacks = Math.min(3, player.windstep.stacks + 1); player.windstep.timer = 4; }
  if (player.gearMods.effects.hare && state.clock.active) state.clock.left = Math.min(state.clock.limit, state.clock.left + 0.6);
  addCredits(randInt(enemy.info.credits[0], enemy.info.credits[1]) * (RULES[state.layout?.rule]?.credits || 1));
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

 // to other enemies at depth 1

// A supply pile burns: no kill, loot or pay. The wreck is charred and stays put.
function burnStores(pile) {
  for (const mat of pile.model.flashMats) mat.color.multiplyScalar(0.3);
  audio.explosion();
  addShake(0.4);
  const p = new THREE.Vector3(pile.x, 1.1, pile.z);
  sparks.burst(p, '#ffb03a', 50, { speedMin: 2, speedMax: 9, lifeMin: 0.4, lifeMax: 1.0, gravity: -5 });
  dust.burst(p, '#2c2029', 30, { speedMin: 1, speedMax: 4, lifeMin: 0.7, lifeMax: 1.5, gravity: 0, up: 1.8 });
  rebuildRayTargets();
  const left = war.storesLeft();
  if (left > 0) showToast(`STORES BURNING · ${left} ${left === 1 ? 'pile' : 'piles'} left`, 2200);
  maybeEndFloor();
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
  return enemies.some((e) => !e.dead && !e.dummy && !e.info.prop) || state.pit.queue.length > 0;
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
  const cantorSlow = cantorSlowFactor(enemies, player.pos.x, player.pos.z);
  if (cantorSlow < 1) speed *= cantorSlow;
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
    if (!player.grounded && player.vel.y < -4.5) { addShake(0.16); audio.step(); }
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

// ---------------------------------------------------------------------------
// Record, settings, pause
// ---------------------------------------------------------------------------
function refreshRecordUI() {
  const championNote = champion.note();
  els.championNote.textContent = championNote;
  els.championNote.classList.toggle('hidden', !championNote);
  els.btnCamp.classList.toggle('hidden', !champion.isChampion());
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
    champion: champion.profile(),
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
  champion.adopt(save.champion);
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
  if (state.practice) return;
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
  if (state.mode === 'menu' || state.practice || state.runRecorded || !state.run.startedAt) return;
  bankRunTotals();
  if (state.war) {
    war.saveOnLeave();
    saveRecord();
    return;
  }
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
// A cleared Daily Pit floor counts once for the player's local day. Device only.
function saveDailyStreak() {
  const s = state.seed;
  if (s.kind !== 'daily' || !state.run.startedAt) return;
  writeStorage(STREAK_KEY, updateStreak(readStorage(STREAK_KEY, null), localDay()));
}
function refreshDailyUI() {
  const best = readStorage(DAILY_KEY, null);
  const today = dailySeed().date;
  const played = best && best.date === today ? `TODAY'S BEST: DEPTH ${best.depth} · ${best.kills} KILLS` : 'NOT PLAYED TODAY';
  els.dailyBest.textContent = `TWIST: ${RULES[twistFor(today)].name} · ${played}`;
  els.dailyBest.title = RULES[twistFor(today)].text;
  const streak = currentStreak(readStorage(STREAK_KEY, null), localDay());
  els.dailyStreak.textContent = streakText(streak);
  els.dailyStreak.classList.toggle('hidden', !streak);
}

function commitRunRecord(final = true) {
  if (state.practice) return; // practice never counts
  if (final) {
    if (state.runRecorded || !state.run.startedAt) return;
    state.runRecorded = true;
    bankRunTotals();
    if (!state.war) resume.clear(); // the war camp must not delete a saved Pit run
  }
  // Mission depths are not Pit depths.
  if (!state.war) {
    if (final) history.record();
    record.bestWave = Math.max(record.bestWave, state.wave);
    saveDailyResult();
  }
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
  access = { captions: false, colorblind: false, ...readStorage(ACCESS_KEY, null) };
  applyPalette(access.colorblind);
  const colorButton = document.getElementById('set-colorblind');
  const showColorSetting = () => { colorButton.textContent = access.colorblind ? 'ON' : 'OFF'; };
  showColorSetting();
  colorButton.addEventListener('click', () => {
    access.colorblind = !access.colorblind;
    applyPalette(access.colorblind);
    writeStorage(ACCESS_KEY, access);
    showColorSetting();
    updateHudWeapons();
    audio.ui();
  });
  const captionButton = document.getElementById('set-captions');
  const showCaptionSetting = () => { captionButton.textContent = access.captions ? 'ON' : 'OFF'; };
  showCaptionSetting();
  captionButton.addEventListener('click', () => {
    access.captions = !access.captions;
    if (!access.captions) captions.hide();
    writeStorage(ACCESS_KEY, access);
    showCaptionSetting();
    audio.ui();
  });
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
  if (els.btnFullscreen) els.btnFullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenUI);
}

// Fullscreen toggle on the pause screen. The browser keeps the state, so nothing is
// saved. The row is hidden where the browser has no fullscreen.
const fullscreenSupported = !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
function isFullscreen() {
  return !!document.fullscreenElement;
}
function syncFullscreenUI() {
  if (!els.btnFullscreen) return;
  for (const el of [els.fullscreenLabel, els.btnFullscreen, els.hintFullscreen]) {
    if (el) el.classList.toggle('hidden', !fullscreenSupported);
  }
  const on = isFullscreen();
  els.btnFullscreen.textContent = on ? 'ON' : 'OFF';
  els.btnFullscreen.setAttribute('aria-pressed', String(on));
}
function toggleFullscreen() {
  if (!fullscreenSupported) return;
  const req = isFullscreen()
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  if (req && req.catch) req.catch(() => {}); // a refused request leaves fullscreen off
  audio.ui();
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
  syncFullscreenUI();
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
    else if (s.status === 'offline') text = `SIGNED IN AS ${who} · OFFLINE · SAVES ON THIS DEVICE`;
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
  if (!state.slowHint) els.lowqHint.classList.add('hidden');
  els.btnPauseRestart.textContent = state.war ? 'ABANDON MISSION' : state.practice ? 'RESTART FIGHT' : 'RESTART RUN';
  els.btnPauseRestart.classList.toggle('hidden', !!state.war && !state.war.mission);
  els.btnPauseQuit.textContent = state.war || state.practice ? 'RETURN TO TITLE' : 'ABANDON RUN';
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

// Slow frames in play: offer the low-quality preset once, paused so the buttons can
// be clicked. It never turns the preset on by itself.
function offerLowQuality() {
  if (state.mode !== 'playing' || state.slowHint || !shouldSuggestLowQuality(settings)) return;
  state.slowHint = true;
  els.lowqHint.classList.remove('hidden');
  openPause(); // releases the mouse and puts focus on Turn on (the first primary button)
}

function finishSlowHint(turnOn) {
  if (!state.slowHint) return;
  state.slowHint = false;
  els.lowqHint.classList.add('hidden');
  settings.lowQualitySuggested = true;
  if (turnOn) settings.lowQuality = true;
  saveSettings();
  syncSettingsUI(false);
  audio.ui();
  resumeGame();
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  // Leaving the hint with Esc or Backspace counts as "not now".
  if (state.slowHint) {
    state.slowHint = false;
    els.lowqHint.classList.add('hidden');
    settings.lowQualitySuggested = true;
    saveSettings();
  }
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
}

// ---------------------------------------------------------------------------
// Field codex
// ---------------------------------------------------------------------------
// The Field Codex opens from the title screen and the pause screen.
function openCodex() {
  if (state.codexOpen) return;
  if (state.mode === 'menu' && !state.manualOpen) codex.open('menu');
  else if (state.mode === 'paused') codex.open('paused');
}
function closeCodex() { codex.close(); }

// ---------------------------------------------------------------------------
// Save transfer
// ---------------------------------------------------------------------------
function setTransferStatus(text, error = false) {
  els.transferStatus.textContent = text;
  els.transferStatus.classList.toggle('error', error);
}

function openTransfer(mode) {
  if (state.mode !== 'menu' || state.transferOpen || state.historyOpen || state.codexOpen || state.manualOpen) return;
  state.transferOpen = true;
  els.menu.classList.add('hidden');
  els.transfer.classList.remove('hidden');
  if (mode === 'export') {
    els.transferCode.value = encodeSave({ record, settings: currentSettings() });
    setTransferStatus('Code ready. Copy or download it.');
  } else {
    els.transferCode.value = '';
    setTransferStatus('Paste a save code, then press Import code.');
  }
  els.transferScroll.scrollTop = 0;
  ensurePadFocus();
  audio.ui();
}

function closeTransfer() {
  if (!state.transferOpen) return;
  state.transferOpen = false;
  els.transfer.classList.add('hidden');
  if (state.mode === 'menu') els.menu.classList.remove('hidden');
  audio.ui();
}

function resetTransfer() {
  state.transferOpen = false;
  els.transfer.classList.add('hidden');
}

function copyTransferCode() {
  const code = els.transferCode.value.trim();
  if (!code) { setTransferStatus('Press EXPORT SAVE to make a code first.', true); return; }
  const failed = () => {
    els.transferCode.focus();
    els.transferCode.select();
    setTransferStatus('Copy failed. Select the code and copy it.', true);
  };
  if (!navigator.clipboard) { failed(); return; }
  navigator.clipboard.writeText(code).then(() => { setTransferStatus('Save code copied.'); audio.ui(); }, failed);
}

function downloadTransferCode() {
  const code = els.transferCode.value.trim();
  if (!code) { setTransferStatus('Press EXPORT SAVE to make a code first.', true); return; }
  try {
    const url = URL.createObjectURL(new Blob([`${code}\n`], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dust-and-bone-save.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setTransferStatus('Downloaded dust-and-bone-save.txt.');
    audio.ui();
  } catch (err) {
    setTransferStatus('Download failed. Select the code and copy it instead.', true);
  }
}

function importTransferCode() {
  const decoded = decodeSave(els.transferCode.value);
  if (!decoded.ok) { setTransferStatus(decoded.error, true); return; }
  const merged = mergeTransfer({ record, settings: currentSettings() }, decoded);
  record.bestWave = merged.record.bestWave;
  record.totalKills = merged.record.totalKills;
  record.legendaries = merged.record.legendaries;
  Object.assign(settings, merged.settings);
  audio.setVolume(settings.volume);
  audio.setMuted(settings.muted);
  audio.setLevels(settings.ambience, settings.effects);
  audio.setMusicLevel(settings.music);
  saveStamp = Date.now();
  writeSettings();
  writeStorage(RECORD_KEY, record);
  pushCloudSave();
  refreshRecordUI();
  syncSettingsUI(false);
  renderKeybinds();
  updateHudWeapons();
  tutorial.refreshSkipButton();
  setTransferStatus(transferReport(record));
  audio.ui();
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
  player.presets = [null, null, null];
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
  codex.reset();
  history.reset();
  resetTransfer();
  els.pause.classList.add('hidden');
  els.inventory.classList.add('hidden');
  els.death.classList.add('hidden');
  els.victory.classList.add('hidden');
  els.sealed.classList.add('hidden');
  els.market.classList.add('hidden');
  els.loading.classList.add('hidden');
  els.hud.classList.remove('hidden');
  els.warmap.classList.add('hidden');
  state.war = opts.war ? { mission: null, cleared: false, failed: '' } : null;
  state.practice = opts.practice || null;
  state.slowHint = false;
  els.lowqHint.classList.add('hidden');
  slowFrames.reset();
  els.practicePanel.classList.add('hidden');
  resetRun();
  if (saved) resume.restore(saved);
  if (opts.war) war.arrive();
  if (opts.practice) practice.begin();
  syncSettingsUI(false);
  requestLock();
}

function restartRun() {
  if (state.mode !== 'paused' && state.mode !== 'dead' && state.mode !== 'sealed') return;
  keyCapture = null;
  state.slowHint = false;
  els.lowqHint.classList.add('hidden');
  slowFrames.reset();
  if (state.war) { war.abandon(); return; }
  if (state.practice) { startGame({ practice: state.practice }); return; }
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

// Start a new run on the seed that just ended. Same as typing it on the title screen.
function replaySeed() {
  if (!state.seed.label || state.seed.kind === 'daily') return;
  els.seedInput.value = state.seed.label;
  startGame();
}

function quitToTitle() {
  if (state.mode === 'menu') return;
  keyCapture = null;
  war.saveOnLeave();
  commitRunRecord(true);
  state.war = null;
  state.practice = null;
  state.slowHint = false;
  els.lowqHint.classList.add('hidden');
  slowFrames.reset();
  state.mode = 'menu';
  els.warmap.classList.add('hidden');
  els.pause.classList.add('hidden');
  els.inventory.classList.add('hidden');
  els.death.classList.add('hidden');
  els.victory.classList.add('hidden');
  els.sealed.classList.add('hidden');
  els.market.classList.add('hidden');
  els.manual.classList.add('hidden');
  codex.reset();
  history.reset();
  resetTransfer();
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
      : boss.enraged ? 'ENRAGED · KILL IT QUICKLY' : boss.info.rig ? 'WARLORD OF THE SALT GRAVES' : 'CHAMPION OF THE ASHEN CHOIR';
  } else {
    els.bossBar.classList.add('hidden');
  }

  let objective = '';
  const layoutHud = state.layout;
  if (state.victoryPending) objective = 'THE PIT FALLS SILENT';
  else if (state.war) objective = war.objective();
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
  const ruleName = !state.prep && RULES[layoutHud?.rule]?.name;
  if (ruleName) objective = `${objective} · ${ruleName}`;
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
const slowFrames = createSlowHint();
// Dynamic resolution: if frames run slow for a moment, render fewer pixels so weaker GPUs stay playable.
function adaptResolution(raw) {
  if (raw > 0.5) { slowFrames.reset(); return; } // Ignore stalls after a hidden tab or a breakpoint.
  perfFrames++;
  perfTime += raw;
  if (perfFrames < 16) return;
  const avg = perfTime / perfFrames;
  const block = perfTime;
  perfFrames = 0;
  perfTime = 0;
  if (slowFrames.add(block, avg, state.mode === 'playing')) offerLowQuality();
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
  if (enemies.some((e) => !e.dead && !e.dummy && !e.info.prop)) fightUntil = sceneTime + 3;
  if (clockRunningOut(state.clock, state.waveInProgress)) return 'last';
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
  for (const button of document.querySelectorAll('.btn-replay-seed')) button.addEventListener('click', () => replaySeed());
  els.seedInput.addEventListener('input', () => els.seedLinkNote.classList.add('hidden'));
  els.btnContinue.addEventListener('click', () => { const saved = resume.read(); if (saved) startGame({ saved }); });
  els.btnDaily.addEventListener('click', () => { startGame({ daily: true }); });
  els.btnSeedCopy.addEventListener('click', copySeed);
  els.btnManual.addEventListener('click', () => { openManual(); });
  els.btnManualClose.addEventListener('click', () => { closeManual(); });
  els.btnHistory.addEventListener('click', () => { history.open(); });
  els.btnHistoryClose.addEventListener('click', () => { history.close(); });
  els.btnHistoryClear.addEventListener('click', () => { history.clear(); });
  els.btnHistoryCopy.addEventListener('click', () => { history.copy(); });
  els.btnExportSave.addEventListener('click', () => { openTransfer('export'); });
  els.btnImportSave.addEventListener('click', () => { openTransfer('import'); });
  els.btnTransferCopy.addEventListener('click', copyTransferCode);
  els.btnTransferDownload.addEventListener('click', downloadTransferCode);
  els.btnTransferImport.addEventListener('click', importTransferCode);
  els.btnTransferClose.addEventListener('click', closeTransfer);
  els.btnCodex.addEventListener('click', () => { openCodex(); });
  els.btnPauseCodex.addEventListener('click', () => { openCodex(); });
  els.btnCodexClose.addEventListener('click', () => { closeCodex(); });
  els.btnResume.addEventListener('click', () => { resumeGame(); });
  els.btnLowqOn.addEventListener('click', () => { finishSlowHint(true); });
  els.btnLowqLater.addEventListener('click', () => { finishSlowHint(false); });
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
    const lock = e.target.closest('button[data-lock]');
    if (lock) { e.stopPropagation(); toggleItemLock(lock.dataset.lock); ensurePadFocus(); return; }
    const card = e.target.closest('.loot-card');
    if (!card || card.classList.contains('empty')) return;
    const slot = Number(card.dataset.slot);
    if (Number.isNaN(slot)) return;
    state.selectedSlot = slot;
    renderInventory();
    audio.ui();
  });
  if (els.invGear) els.invGear.addEventListener('click', (e) => {
    const lock = e.target.closest('button[data-lock]');
    if (!lock) return;
    toggleItemLock(lock.dataset.lock);
    ensurePadFocus();
  });
  els.invBag.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    if (btn.dataset.lock !== undefined) { toggleItemLock(btn.dataset.lock); ensurePadFocus(); return; }
    if (btn.dataset.wear !== undefined) wearFromBag(Number(btn.dataset.wear));
    else if (btn.dataset.drop !== undefined) dropFromBag(Number(btn.dataset.drop));
    else if (btn.dataset.salvage !== undefined) { salvageBagGear(Number(btn.dataset.salvage)); return; }
    else if (btn.dataset.salvageCancel !== undefined) { cancelSalvage(); return; }
    ensurePadFocus();
  });
  if (els.invPresets) els.invPresets.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    if (btn.dataset.presetSave !== undefined) presets.save(Number(btn.dataset.presetSave));
    else if (btn.dataset.presetWear !== undefined) presets.wear(Number(btn.dataset.presetWear));
    else if (btn.dataset.presetDelete !== undefined) presets.remove(Number(btn.dataset.presetDelete));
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
  els.storyNext.addEventListener('click', () => { champion.next(); ensurePadFocus(true); });
  els.storySkip.addEventListener('click', () => { champion.finish(); audio.ui(); ensurePadFocus(true); });
  els.btnVictoryMenu.addEventListener('click', () => { quitToTitle(); });
  els.btnCamp.addEventListener('click', () => { startGame({ war: true }); });
  els.btnPractice.addEventListener('click', () => {
    els.practiceResult.textContent = '';
    els.practicePanel.classList.toggle('hidden');
    ensurePadFocus();
  });
  for (const btn of els.practicePanel.querySelectorAll('[data-fight]')) btn.addEventListener('click', () => { startGame({ practice: btn.dataset.fight }); });
  els.btnVictoryCamp.addEventListener('click', () => { quitToTitle(); startGame({ war: true }); });
  els.btnWarmapClose.addEventListener('click', () => { war.closeMap(); });
  els.warmapMissions.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mission]');
    if (btn) war.launch(btn.dataset.mission);
  });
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
    if (btn.dataset.lock !== undefined) { toggleItemLock(btn.dataset.lock); ensurePadFocus(); return; }
    if (btn.dataset.benchCancel !== undefined) { cancelSalvage(); return; }
    const raw = btn.dataset.benchSalvage;
    if (!raw) return;
    const [source, index] = raw.split(':');
    if (source === 'gear') salvageBagGear(Number(index));
    else if (source === 'gun') salvageGun(Number(index));
  });
  if (els.benchBulk) els.benchBulk.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    if (btn.dataset.benchBulkCancel !== undefined) { cancelSalvage(); ensurePadFocus(); return; }
    if (btn.dataset.benchBulk !== undefined) { salvageAllCommon(); ensurePadFocus(); }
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
  fireEnemyBolt, fireChoirBolt, updateBolts,
} = createBolts({
  glowTex, scene, bolts, state, tmpV1, player, spawnTracer, sparks, world, damagePlayer,
});

const {
  BOMBER_BLAST, startEnemyAttack, resolveEnemyCircle, updateEnemies,
} = createFoes({
  audio, player, tmpV1, tmpV2, losRay, worldHitMeshes, world, enemies, dust, scene, disposeTree, state,
  rebuildRayTargets, tickStatuses, angleLerp, killEnemy, bossMoves: { update: (...args) => bossMoves.update(...args) }, // made below, from these
  damagePlayer, addShake, sparks, fireChoirBolt,
});

const {
  GRADE_LABEL, GRADE_CREDIT_MULT, formatDuration, resetClock, startFloorClock, updateClock, settleClockOnClear,
  spawnTimeCache, updateClockHud,
} = createClock({
  state, player, audio, showBanner: (...args) => showBanner(...args), sealFloor: (...args) => sealFloor(...args), lootLevel,
  spawnGearPickup: (...args) => spawnGearPickup(...args), els,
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
  refreshGearMods, equipWeapon: (...args) => equipWeapon(...args), beginFloor: (...args) => beginFloor(...args), enterPrep: (...args) => enterPrep(...args), clearFloorEntities: (...args) => clearFloorEntities(...args),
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
  glowTex, scene, newPickupId, pickups, state, addLootFeed, audio, showToast, player, releaseControls, els, ensurePadFocus: (...args) => ensurePadFocus(...args), updateCreditsHud, updateVitalsHud, lootLevel, clearKeys: (...args) => clearKeys(...args), requestLock: (...args) => requestLock(...args), disposeTree, spawnFloaterAtPlayer, updateHudWeapons, ownedCount, world, canAutoTake, pickupWeapon: (...args) => pickupWeapon(...args), pickupGear, openBench: (...args) => openBench(...args), openChest: (...args) => openChest(...args), wakeEcho: (p) => echoes.wake(p), openWarMap: () => war.openMap(), interactKey: () => actionKeyLabel(settings, 'interact'),
});

const { findBestWeapon,
  die, renderEndStats, showVictory, copySummary, copySeedLink, continueEndless, endScreenReady,
} = createEndings({
  player, state, escapeHTML, input, clearKeys: (...args) => clearKeys(...args), els, commitRunRecord, pickRandom, ensurePadFocus: (...args) => ensurePadFocus(...args), record, saveRecord, refreshRecordUI, audio, enterPrep: (...args) => enterPrep(...args), requestLock: (...args) => requestLock(...args),
  leaveEcho: () => echoes.leave(), failMission: () => {
    if (state.practice) { practice.lost('fell'); return true; }
    if (!state.war) return false;
    war.fail('fell');
    return true;
  }, champion: { begin: (d) => champion.begin(d), next: () => champion.next(), telling: () => champion.telling() },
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

const champion = createChampion({ els, readStorage, writeStorage, removeStorage, record, audio, onChange: () => pushCloudSave() });

const practice = createPractice({
  els, state, player, beginFloor: (...args) => beginFloor(...args), clearFloorEntities: (...args) => clearFloorEntities(...args), equipWeapon: (...args) => equipWeapon(...args), refreshGearMods,
  updateHud: () => { updateHudWeapons(); updateVitalsHud(); updateCreditsHud(); },
  quitToTitle, showBanner, readStorage, writeStorage,
});

const war = createWar({
  els, state, player, enemies, pickups, scene, newPickupId, readStorage, writeStorage,
  loadout: resume.loadout, applyLoadout: resume.applyLoadout, enterPrep: (...args) => enterPrep(...args), beginFloor: (...args) => beginFloor(...args), clearFloorEntities: (...args) => clearFloorEntities(...args), equipWeapon: (...args) => equipWeapon(...args), refreshGearMods,
  updateHud: () => { updateVitalsHud(); updateCreditsHud(); updateKillsHud(); updateHudWeapons(); },
  releaseControls, requestLock: (...args) => requestLock(...args), clearKeys: (...args) => clearKeys(...args), ensurePadFocus: (...args) => ensurePadFocus(...args),
  audio, showBanner, endScreenReady, champion,
});

const history = createHistory({
  els, state, readStorage, writeStorage, audio,
  ensurePadFocus: (...args) => ensurePadFocus(...args), bestGun: () => findBestWeapon(), version: APP_VERSION,
});

const codex = createCodex({
  els, state, champion, warWins: () => war.won(), audio,
  ensurePadFocus: (...args) => ensurePadFocus(...args),
});

const presets = createPresets({
  player, gearOrder: GEAR_ORDER, bagSize: GEAR_BAG_SIZE, pickups, refreshGearMods, updateVitalsHud, saveRun: () => resume.save(),
  audio, showToast, spawnGearPickup: (...args) => spawnGearPickup(...args), inCombat, render: () => { if (state.mode === 'inventory') renderInventory(); },
});

const bossMoves = createBossMoves({
  state, player, audio, els, sparks, dust, damagePlayer, fireEnemyBolt, startEnemyAttack, resolveEnemyCircle,
  showBanner, addShake, applyLifesteal, spawnFloater,
  resolvePlayer: (pos) => world.resolve(pos, player.radius),
});

const {
  ensurePadFocus, clearKeys, requestLock, pollGamepad, onKeyDown, onKeyUp, onMouseUp, showPadIndicator, handlePointerLockChange, lockUnavailable, onMouseMove, onMouseDown, onWheel,
} = createInput({
  els, state, input, settings, lookScale, player, meleeStrike, throwBomb, cycleWeapon: (...args) => cycleWeapon(...args), tryInteract, startReload: (...args) => startReload(...args), tryJump: (...args) => tryJump(...args), openPause, openInventory: (...args) => openInventory(...args), closeManual, closeCodex, closeHistory: () => history.close(), closeTransfer, resumeGame, closeMarket, closeBench: (...args) => closeBench(...args), closeInventory: (...args) => closeInventory(...args), closeWarMap: () => war.closeMap(), endScreenReady, quitToTitle, showToast, toggleMute, switchWeapon: (...args) => switchWeapon(...args), doSwap: (...args) => doSwap(...args), renderInventory: (...args) => renderInventory(...args), audio, restartRun, continueEndless, startGame: enterFromTitle,
});

const tutorial = createTutorial({
  els, settings, state, player, pickups, enemies, activeWeapon, saveSettings: () => saveSettings(),
});

// ---------------------------------------------------------------------------
// Hidden debug helpers for automated checks
const {
  fireWeapon, tryJump, startReload, cancelReload, updateWeapon, equipWeapon, switchWeapon, cycleWeapon,
  onWeaponPicked, pickupWeapon,
} = createWeapons({
  tutorial, camera, tmpV1, vm, player, aimStats, state, shotRay, spawnTracer, applyDamage, handleOnHit, sparks,
  explodeBarrel, triggerHitmarker, input, settings, BLOOM_PER_SHOT, RECOIL, addShake, audio, updateHudWeapons,
  activeWeapon, showToast, setViewmodel, countLegendary, pickups, removePickupAt,
  lendAmmo: (...args) => lendAmmo(...args), openInventory: (...args) => openInventory(...args),
});

const {
  openInventory, closeInventory, renderInventory, doSwap, handleInventoryAction, cancelSalvage, salvageBagGear,
  salvageGun, toggleItemLock, salvageAllCommon, openBench, closeBench, renderBench,
} = createInventory({
  state, tutorial, player, input, clearKeys, els, ensurePadFocus, audio, requestLock, settings, inCombat,
  GEAR_BAG_SIZE, ownedCount, spawnWeaponPickup, cancelReload, equipWeapon, updateHudWeapons, showToast,
  removePickupAt, lendAmmo: (...args) => lendAmmo(...args), onWeaponPicked, updateCreditsHud, releaseControls,
  saveRun: () => resume.save(),
});

const {
  MENU_SEED, sealFloor, clearFloorEntities, beginFloor, enterPrep, openChest, lendAmmo, descendFloor,
  revealAroundPlayer, wakeRoom, bossStanding, pitPending, startPitWave, updatePitFloor, endFloor, maybeEndFloor,
  updateFloor,
} = createFloors({
  els, state, war, practice, input, clearKeys, updateClockHud, echoes, commitRunRecord, pickRandom,
  renderEndStats, ensurePadFocus, audio, enemies, scene, disposeTree, pickups, removePickupAt, bolts, clearBombs,
  clearTracers, sparks, dust, world, refreshWorldHitMeshes, rebuildRayTargets, player, cancelReload, showBanner,
  championName, startFloorClock, spawnGearPickup, showToast, updateVitalsHud, updateHudDynamic, resume,
  spawnWeaponPickup, spawnMarketStall, updateHudWeapons, spawnEnemy, newPickupId, lootLevel, wallBetween,
  addShake, settleClockOnClear, GRADE_CREDIT_MULT, addCredits, addXp, spawnTimeCache, GRADE_LABEL,
  formatDuration, spawnPickup, saveRecord, record, saveDailyResult, saveDailyStreak, refreshRecordUI, showVictory,
});

// ---------------------------------------------------------------------------
if (import.meta.env.DEV) window.__game = {
  audio, state, player, input, enemies, pickups, bolts, world, camera, scene, renderer, composer, scenePass, sceneTarget, tutorial,
  startGame, resetRun, spawnEnemy, applyDamage, killEnemy, handleOnHit, explodeBarrel, meleeStrike, throwBomb, bombs, beginFloor, endFloor, descendFloor, generateLayout, floorKind,
  renderAccountUI, wearFromBag, dropFromBag, damagePlayer, openMarket, buyMarketItem, closeMarket,   tryInteract, localSaveData, applyCloudSave, getCloudStatus, mergeSave, inkPass, bloomPass, applyGraphicsSettings,
  startPitWave, updatePitFloor, bossStanding, pitPending, war, echoes, history, champion, presets, savePreset: (i) => presets.save(i), wearPreset: (i) => presets.wear(i), deletePreset: (i) => presets.remove(i),
  enterPrep, openInventory, closeInventory, equipWeapon, pickupWeapon, spawnWeaponPickup, spawnPickup,
  generateGear, equipGear, pickupGear, spawnGearPickup, spawnDrops, sealFloor, startFloorClock, updateClock, settleClockOnClear, refreshGearMods, updateClockHud, clockGrade, clockCarry,
  updateHudWeapons, renderInventory, renderEndStats, showVictory, die, continueEndless,
  restartRun, quitToTitle, openPause, resumeGame, offerLowQuality, fireWeapon, startReload, updateFloor, updateEnemies, drawMinimap, minimapPoint: mapPoint, openBench, closeBench, salvageBagGear, salvageGun, renderBench,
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
// Installable app: the production build registers its service worker for offline play.
function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
  });
}
registerServiceWorker();
gameStarted(() => { openPause(); audio.suspend(); });

