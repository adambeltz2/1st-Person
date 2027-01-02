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
import { createEchoes, ECHOES_KEY } from './echoes.js';
import { createChampion } from './champion.js';
import { createWar, WAR_KEY } from './war.js';
import { createPractice, PRACTICE_BEST_KEY } from './practice.js';
import { createCodex } from './codex.js';
import { createHistory, HISTORY_KEY } from './history.js';
import { createWhatsNew, PLAYED_KEYS } from './whatsnew.js';
import { createTrophies, TROPHY_KEY } from './trophies.js';
import { trophyDoc, trophiesFromDoc } from './cloudextras.js';
import { createDamage } from './damage.js';
import { createAutoQuality } from './autoquality.js';
import { createBrightnessPass } from './brightness.js';
import { createPowerDemo } from './powerdemo.js';
import { createPowerFx, knockBack, LEAP_TIME, LEAP_REACH } from './powers.js';
import { createOptions, KEYBIND_HELP, PADBIND_HELP, ACCESS_KEY } from './options.js';
import { QUALITY, pixelCap, shadowSize, PHONE } from './quality.js';
import { encodeSave, decodeSave, mergeTransfer, transferReport, normalizePractice, mergePractice } from './transfer.js';
import { RULES, twistFor, weeklyTwistFor } from './rules.js';
import { clockRunningOut } from './music.js';
import { createSlowHint, shouldSuggestLowQuality } from './slowframes.js';
import { createWakeLock } from './wakelock.js';
import { createUpdateNotice, watchForUpdate } from './update.js';
import { createRange } from './range.js';
import { generateWeapon, generateGear, claimItemId, RARITIES, elementOf, featuredLoot, setWeaponArt, setGearArt, GEAR_ORDER, GEAR_SLOTS, GEAR_SETS, activeSets, isBetterGear } from './loot.js';
import { createGunArt } from './gunart.js';
import { createEnemyArt } from './enemyart.js';
import { SIGIL_POWERS, RELIC_CLOCK_STOP, RELIC_HARE_CLOCK, RELIC_HARE_SPEED, RELIC_HARE_SPEED_TIME, createRelicState, powerForSigil, tickRelicCooldown } from './relic.js';
import { BOOT_DASH_TIME, BOOT_DASH_SPEED, BOOT_DASH_COOLDOWN, BOOT_DASH_DESC, createDashState, resetDashState } from './dash.js';
import { createExitLine, EXIT_LINE_SPEED } from './exitline.js';
import { buildWeaponModel, disposeModel } from './viewmodel.js';
import { createInkPass } from './grit.js';
import { createEnemyModel, preloadEnemyModels, ENEMY_INFO, cantorSlowFactor, CANTOR_SLOW_RADIUS } from './enemies.js';
import { dressEnemy } from './variants.js';
import { AudioEngine } from './audio.js';
import { vibratePad, vibratePhone, touchOnlyDevice } from './gamepad.js';
import { normalizeSettings } from './settings.js';
import { actionKeyLabel, isActionDown } from './keys.js';
import { parseSeed, randomSeed, dailySeed, weeklySeed, betterDaily, betterWeekly, readSeedLink, localDay, updateStreak, currentStreak, streakText, streakReward, secondsText } from './run.js';
import { BOUNTIES, chooseBounty, chooseWarBounty, applyBountyEvent, resolveBountyAtClear, bountyRewardText, bountyProgressText } from './bounties.js';
import { makeSparkTexture, clamp, lerp, damp, randRange, outlineMaterial } from './render.js';
import { menuCardHTML } from './ui.js';
import { cloudReady, onCloudChange, getCloudStatus, initCloud, signInWithGoogle, signOutCloud, pushCloudSave, mergeSave, localRecordForAccount, recordIsForeign, fetchBoard, joinBoard, leaveBoard } from './cloud.js';
import { createBoard } from './board.js';
import { CAREER_KEY, addToCareer, mergeCareer, careerLine } from './career.js';
import { createMarks } from './impacts.js';
import { createEffects } from './effects.js';
import { createMinimap } from './minimap.js';
import { hunted, pointTo } from './hunt.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createTouch } from './touch.js';
import { createResume, RUN_KEY } from './resume.js';
import { createPresets } from './presets.js';
import { createCombat } from './combat.js';
import { createBossMoves } from './bossmoves.js';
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
import { createEchoTime } from './echotime.js';
import { createTraining, LESSON } from './training.js';

// The build replaces __APP_VERSION__ with the version in package.json.
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
const APP_NEWS = typeof __APP_NEWS__ !== 'undefined' ? __APP_NEWS__ : [];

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
  gateNote: $('gate-note'), gateSub: $('gate-sub'), hudBounty: $('hud-bounty'), minimap: $('minimap'),
  ashClock: $('ash-clock'), ashClockFill: $('ash-clock-fill'), ashClockTime: $('ash-clock-time'), ashClockLabel: $('ash-clock-label'), ashClockExtra: $('ash-clock-extra'),
  hudCredits: $('hud-credits'), hudKills: $('hud-kills'), hudBest: $('hud-best'),
  lootFeed: $('loot-feed'), enemyBars: $('enemy-bars'), floaters: $('floaters'),
  crosshair: $('crosshair'), scope: $('scope'), bomb: $('bomb-status'),
  relic: $('relic-status'), relicName: $('relic-name'), relicTime: $('relic-time'), relicHints: document.querySelectorAll('.relic-hint'),
  boot: $('boot-status'), bootTime: $('boot-time'), dashHints: document.querySelectorAll('.dash-hint'),
  interactPrompt: $('interact-prompt'), waveBanner: $('wave-banner'), toast: $('toast'), ammoWarning: $('ammo-warning'), reloadCue: $('reload-cue'), rangeReadout: $('range-readout'),
  weaponPanel: $('weapon-panel'), weaponSlots: $('weapon-slots'), muteIndicator: $('mute-indicator'), padIndicator: $('pad-indicator'), lookNote: $('look-note'),
  tutorialCard: $('tutorial-card'), tutTitle: $('tut-title'), tutText: $('tut-text'), tutKeys: $('tut-keys'), btnTutorialSkip: $('btn-tutorial-skip'),
  seedInput: $('seed-input'), btnSeedCopy: $('btn-seed-copy'), btnDaily: $('btn-daily'), btnWeekly: $('btn-weekly'), dailyBest: $('daily-best'), weeklyBest: $('weekly-best'), dailyStreak: $('daily-streak'), seedLinkNote: $('seed-link-note'),
  invBag: $('inv-bag'), invBagHint: $('inv-bag-hint'), invSets: $('inv-sets'), invPresets: $('inv-presets'),
  market: $('market'), marketItems: $('market-items'), marketCredits: $('market-credits'), btnMarketLeave: $('btn-market-leave'),
  bench: $('bench'), benchItems: $('bench-items'), benchCredits: $('bench-credits'), benchUpgrades: $('bench-upgrades'), benchBulk: $('bench-bulk'), btnBenchLeave: $('btn-bench-leave'),
  menu: $('menu'), btnTraining: $('btn-training'), btnModes: $('btn-modes'), btnMore: $('btn-more'), modesPanel: $('modes-panel'), morePanel: $('more-panel'), modesButtons: $('modes-buttons'), btnStart: $('btn-start'), btnContinue: $('btn-continue'), btnManual: $('btn-manual'), menuVersion: $('menu-version'),
  menuLootCards: $('menu-loot-cards'), menuBestWave: $('menu-best-wave'), menuBestKills: $('menu-best-kills'), menuBestLegs: $('menu-best-legs'),
  endAccounts: document.querySelectorAll('.end-account'), accountBar: $('account-bar'), accountText: $('account-text'), accountBtn: $('btn-account'), accountDot: $('account-dot'), touchNote: $('touch-note'),
  pause: $('pause'), pauseSub: $('pause-sub'), pauseStats: $('pause-stats'),
  lowqHint: $('lowq-hint'), btnLowqOn: $('btn-lowq-on'), btnLowqLater: $('btn-lowq-later'),
  btnResume: $('btn-resume'), btnPauseInventory: $('btn-pause-inventory'), btnPauseTraining: $('btn-pause-training'), btnPauseRestart: $('btn-pause-restart'), btnPauseQuit: $('btn-pause-quit'),
  btnPauseCancel: $('btn-pause-confirm-cancel'), pauseConfirmNote: $('pause-confirm-note'),
  volumeSlider: $('volume-slider'), btnMuteToggle: $('btn-mute-toggle'),
  btnFullscreen: $('btn-fullscreen'), hintFullscreen: $('hint-fullscreen'), fullscreenLabel: $('fullscreen-label'),
  keybindGrid: $('keybind-grid'), btnKeyReset: $('btn-key-reset'), keybindNote: $('keybind-note'),
  padbindGrid: $('padbind-grid'), btnPadReset: $('btn-pad-reset'), padbindNote: $('padbind-note'),
  inventory: $('inventory'), invKicker: $('inv-kicker'), invTitle: $('inv-title'), invSub: $('inv-sub'),
  invStats: $('inv-stats'), invGear: $('inv-gear'), invGrid: $('inv-grid'), invCage: $('inv-cage'), invCageBlock: $('inv-cage-block'), invCageHint: $('inv-cage-hint'), invKey: $('inv-key'), lookClick: $('look-click'), lookBlocked: $('look-blocked'), invActions: $('inv-actions'),
  trainCard: $('training-card'), trainKicker: $('train-kicker'), trainFoot: $('train-foot'), trainTitle: $('train-title'), trainText: $('train-text'), trainKeys: $('train-keys'),
  pauseEcho: $('pause-echo'), echoNote: $('echo-note'), championNote: $('champion-note'), waveChip: $('wave-chip'), btnCamp: $('btn-camp'), btnVictoryCamp: $('btn-victory-camp'),
  btnPractice: $('btn-practice'), practicePanel: $('practice-panel'), practiceResult: $('practice-result'), practiceTimer: $('practice-timer'),
  warmap: $('warmap'), warmapLine: $('warmap-line'), warmapCanvas: $('warmap-canvas'), warmapMissions: $('warmap-missions'), btnWarmapClose: $('btn-warmap-close'), story: $('story'), storyKicker: $('story-kicker'), storyTitle: $('story-title'),
  storyText: $('story-text'), storyDots: $('story-dots'), storyNext: $('btn-story-next'), storySkip: $('btn-story-skip'), death: $('death'), deathLine: $('death-line'), deathStats: $('death-stats'), btnRetry: $('btn-retry'), btnDeathMenu: $('btn-death-menu'),
  victory: $('victory'), victoryStats: $('victory-stats'), btnEndless: $('btn-endless'), btnVictoryMenu: $('btn-victory-menu'),
  echo: $('echo-offer'), echoTitle: $('echo-title'), echoLeft: $('echo-left'), btnEchoRise: $('btn-echo-rise'), btnEchoEnd: $('btn-echo-end'),
  sealed: $('sealed'), sealedLine: $('sealed-line'), sealedStats: $('sealed-stats'), btnSealedRetry: $('btn-sealed-retry'), btnSealedMenu: $('btn-sealed-menu'),
  manual: $('manual'), manualScroll: document.querySelector('#manual .manual-wrap'), btnManualClose: $('btn-manual-close'), loading: $('loading'),
  codex: $('codex'), codexScroll: document.querySelector('#codex .codex-wrap'), codexPages: $('codex-pages'), codexCount: $('codex-count'), bestiaryPages: $('bestiary-pages'), bestiaryCount: $('bestiary-count'), lootPages: $('loot-pages'), lootCount: $('loot-count'), legendaryPages: $('legendary-pages'), legendaryCount: $('legendary-count'),
  history: $('history'), historyScroll: document.querySelector('#history .codex-wrap'), historyTotals: $('history-totals'), historyRuns: $('history-runs'),
  btnHistory: $('btn-history'), btnHistoryClose: $('btn-history-close'), btnHistoryClear: $('btn-history-clear'), btnHistoryCopy: $('btn-history-copy'),
  transfer: $('transfer'), transferScroll: document.querySelector('#transfer .overlay-card'), transferCode: $('transfer-code'), transferStatus: $('transfer-status'),
  btnExportSave: $('btn-export-save'), btnImportSave: $('btn-import-save'), btnTransferCopy: $('btn-transfer-copy'), btnTransferDownload: $('btn-transfer-download'),
  btnTransferImport: $('btn-transfer-import'), btnTransferClose: $('btn-transfer-close'),
  btnCodex: $('btn-codex'), btnPauseCodex: $('btn-pause-codex'), btnCodexClose: $('btn-codex-close'),
  whatsNew: $('whats-new'), whatsNewVersion: $('whats-new-version'), whatsNewList: $('whats-new-list'), btnWhatsNewClose: $('btn-whats-new-close'),
  btnTrophies: $('btn-trophies'), btnTrophiesClose: $('btn-trophies-close'), trophies: $('trophies'), trophiesScroll: document.querySelector('#trophies .codex-wrap'), trophyList: $('trophy-list'), trophyCount: $('trophy-count'), trophyBanner: $('trophy-banner'),
  updateNote: $('update-note'), btnUpdateReload: $('btn-update-reload'),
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
setWeaponArt(createGunArt(renderer));
setGearArt(createGunArt(renderer, { gear: true }));
const enemyArt = createEnemyArt(renderer);
const exitLine = createExitLine(scene);

// Soft bloom makes embers, flames, runes and muzzle flashes glow without washing out the ink lines.
// Only the scene pass needs multisampling: the scene draws into a 4x target with a depth
// texture, the ink pass reads it directly, and the composer buffers, bloom and output
// passes use plain one-sample targets. In low quality (ink and bloom off) the scene target
// is copied straight into a buffer for the output pass.
const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: PHONE ? 2 : 4, depthTexture: new THREE.DepthTexture(1, 1) });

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
const brightnessPass = createBrightnessPass();
composer.addPass(brightnessPass);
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
const WEEKLY_KEY = 'dust-and-bone-weekly-v1';
const STREAK_KEY = 'dust-and-bone-streak-v1';
const STREAK_REWARD_KEY = 'dust-and-bone-streak-reward-v1'; // highest streak milestone paid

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
  run: { kills: 0, legendaryFound: 0, legendarySeen: new WeakSet(), weaponDrops: 0, gearDrops: 0, damageDealt: 0, startedAt: 0, grades: { swift: 0, steady: 0, scraped: 0 }, headshots: 0, meleeKills: 0, floorHurt: false },
  // Ash Clock: the floor timer. carryNext is spare time banked for the next floor.
  clock: { active: false, limit: 0, left: 0, base: 0, carry: 0, bonus: 0, grace: 0, grade: null, lastBell: false, sealed: false, carryNext: 0 },
  runRecorded: false,
  echoBank: 0,
  echoDeclined: false,
  graceUntil: 0,
  inventoryReturn: 'playing',
  salvageConfirm: null,
  pauseConfirm: null, // 'restart' | 'quit' while the pause screen waits for a second press
  upgradesFloor: 0, // bench upgrades used in this prep room (cap UPGRADE_CAP)
  bounty: null, // the current floor's optional bounty and its progress
  selectedSlot: 0,
  stash: [], // guns left in the cage, kept for the next safe room
  boss: null,
  nearestPickup: null,
  rayTargets: [],
  manualOpen: false,
  codexOpen: false,
  historyOpen: false,
  transferOpen: false,
  whatsNewOpen: false,
  trophiesOpen: false,
  boardOpen: false,
};

const trophies = createTrophies({
  els, state, readStorage, writeStorage: (key, value) => writeAndSync(key, value), audio,
  ensurePadFocus: (...args) => ensurePadFocus(...args),
});

// Gear bonuses add up here. The base human never changes: 100 health, no shield, fixed legs.
function emptyGearMods() {
  return { shield: 0, health: 0, recharge: 0, delay: 0, move: 0, sprint: 0, pickup: 0, reload: 0, swap: 0, clock: 0, luck: 0, greed: 0, sigilPower: null, effects: {} };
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
  relic: createRelicState(),
  dash: createDashState(), moveDirX: 0, moveDirZ: -1,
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

// A hit on an enemy: it flinches, remembers which way to fall, and bleeds on the floor.
function onImpact(enemy, opts) {
  if (enemy.info.prop) return;
  let dx = enemy.x - player.pos.x, dz = enemy.z - player.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d; dz /= d;
  const head = !!opts.isHead;
  const across = opts.hitPoint ? (opts.hitPoint.x - enemy.x) * -dz + (opts.hitPoint.z - enemy.z) * dx : 0;
  enemy.blow = { dx, dz, head, melee: !!opts.melee };
  enemy.kick = Math.min(1, (enemy.kick || 0) + (opts.isCrit ? 0.9 : 0.55));
  enemy.kickHead = head;
  enemy.kickSide = Math.sign(across);
  if (enemy.dummy || enemy.info.rig || sceneTime < (enemy.bledAt || 0) + 0.12) return;
  enemy.bledAt = sceneTime;
  const reach = 0.5 + Math.random() * 0.9;
  marks.splat(enemy.x + dx * reach, enemy.z + dz * reach, (opts.isCrit ? 1.1 : 0.65) * (enemy.info.boss ? 2 : 1));
}

function spawnEnemy(kind, x, z) {
  const info = ENEMY_INFO[kind];
  if (!info) return null;
  codex.meet(kind);
  const sc = enemyScaling(Math.max(1, state.wave));
  const model = createEnemyModel(kind);
  dressEnemy(model); // its own dye and trophies: looks only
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
  group.rotation.order = 'YXZ'; // so a fall tips forward, back or sideways from where it faces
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
    els.bossSub.textContent = info.wyrm ? 'TERROR OF THE ASH FLATS' : info.rig ? 'WARLORD OF THE SALT GRAVES' : 'CHAMPION OF THE ASHEN CHOIR';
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
    // A level-up is not a chosen heal, so it does not fail the no-healing bounty.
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
  if (player.hp > before) {
    bountyEvent({ type: 'heal' });
    if (!silent) {
      audio.heal();
      spawnFloaterAtPlayer(`+${Math.round(player.hp - before)} HEALTH`, 'heal');
    }
  }
  updateVitalsHud();
}

function damagePlayer(amount, srcX, srcZ) {
  if (state.mode !== 'playing' || state.time < state.graceUntil) return;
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
  if (state.mode === 'playing' && state.waveInProgress) state.run.floorHurt = true;
  bountyEvent({ type: 'damage' });
  vibratePad(input.pad, settings, 'hurt');
  vibratePhone(navigator, settings, 'hurt');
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
  if (opts.isHead) state.run.headshots = (state.run.headshots || 0) + 1;
  if (opts.melee) state.run.meleeKills = (state.run.meleeKills || 0) + 1;
  trophies.event({ type: 'kill', kind: enemy.kind, headshots: state.run.headshots || 0, meleeKills: state.run.meleeKills || 0 });
  bountyEvent({ type: 'kill', melee: !!opts.melee });
  // Gear effects on kill: Windstep stacks speed, Hare's Heart feeds the clock.
  if (player.gearMods.effects.windstep) { player.windstep.stacks = Math.min(3, player.windstep.stacks + 1); player.windstep.timer = 4; }
  if (player.gearMods.effects.hare && state.clock.active) state.clock.left = Math.min(state.clock.limit, state.clock.left + 0.6);
  addCredits(randInt(enemy.info.credits[0], enemy.info.credits[1]) * (RULES[state.layout?.rule]?.credits || 1));
  addXp(enemy.xpValue);
  audio.kill();
  vibratePhone(navigator, settings, 'kill');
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

 // --- Floor bounties ----------------------------------------------------------
// The floor picks a bounty from its seed; these helpers show it, track it and pay it.
function refreshBountyHud() {
  const el = els.hudBounty;
  if (!el) return;
  const b = state.bounty;
  const show = !!b && state.mode === 'playing' && !state.prep;
  el.classList.toggle('hidden', !show);
  if (!show) return;
  el.classList.toggle('done', !!b.done);
  el.classList.toggle('failed', !!b.failed);
  const reward = bountyRewardText(b);
  const progress = bountyProgressText(b);
  const text = `BOUNTY · ${b.title}${progress ? ` · ${progress}` : ''}${reward ? ` · ${reward}` : ''}${b.done ? ' · DONE' : b.failed ? ' · FAILED' : ''}`;
  if (el.textContent !== text) el.textContent = text;
}
function startBounty(layout, depth) {
  const warMission = !!(state.war && state.war.mission);
  const input = { depth, kind: layout?.kind, clockLimit: layout?.clockLimit || 0 };
  const picked = warMission
    ? chooseWarBounty({ ...input, seed: state.war.missionSeed >>> 0 })
    : chooseBounty({ ...input, seed: state.seed.seed });
  state.bounty = picked ? { ...picked, done: false, failed: false, paid: false, kills: 0, timer: 0, healed: false } : null;
  refreshBountyHud();
}
function clearBounty() {
  state.bounty = null;
  refreshBountyHud();
}
function bountyEvent(event) {
  const b = state.bounty;
  if (!b || b.done || b.failed || b.paid || !state.waveInProgress || state.mode !== 'playing' || state.prep || state.practice) return;
  applyBountyEvent(b, event);
  if (b.done) showToast(`BOUNTY DONE · ${b.title}`, 1900);
  else if (b.failed) showToast(`BOUNTY FAILED · ${b.title}`, 1900);
  refreshBountyHud();
}
function bountyTick(dt) {
  if (state.bounty && state.bounty.id === 'untouched') bountyEvent({ type: 'tick', dt });
}
function finishBounty(res) {
  const b = state.bounty;
  if (!b || b.paid) return null;
  resolveBountyAtClear(b, res ? { left: res.left, limit: res.limit } : null);
  if (b.done) {
    const reward = (b.reward || (BOUNTIES[b.id] && BOUNTIES[b.id].reward)) || {};
    if (state.war && state.war.mission) {
      // War bounties pay glory through war.complete when the mission clears.
      b.glory = reward.glory || 0;
    } else {
      if (reward.credits) addCredits(reward.credits);
      if (reward.carry) {
        state.clock.carryNext = (state.clock.carryNext || 0) + reward.carry;
        updateClockHud();
      }
    }
    b.paid = true;
    showToast(`BOUNTY COMPLETE · ${bountyRewardText(b)}`, 2600);
  } else {
    b.failed = true;
    showToast(`BOUNTY FAILED · ${b.title}`, 2200);
  }
  refreshBountyHud();
  return b;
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
  if (p.kind === 'weapon') return true;
  const worn = player.gear[p.gear.slot];
  // A better piece goes on by itself, as long as the old one has room in the bag.
  return !worn || (player.bag.length < GEAR_BAG_SIZE && isBetterGear(p.gear, worn, player.gear));
}

// In the safe room: wear the best of the bag and the floor loot, and hang the spares in
// the Gear Cage. Returns the pieces that did not fit, and the names of what went on.
function sortGear(found) {
  const on = [], rest = [];
  const tryWear = (g) => {
    const old = player.gear[g.slot];
    if (!isBetterGear(g, old, player.gear)) return null;
    equipGear(g.slot, g);
    codex.find(g);
    on.push(g.name);
    return { old };
  };
  for (let i = 0; i < player.bag.length; i++) {
    const worn = tryWear(player.bag[i]);
    if (!worn) continue;
    if (worn.old) player.bag[i] = worn.old; else player.bag.splice(i--, 1);
  }
  for (const item of found) {
    // A piece the player dropped on purpose stays on the floor.
    const worn = !item.manual && player.bag.length < GEAR_BAG_SIZE ? tryWear(item.gear) : null;
    const spare = worn ? worn.old : item.gear;
    if (!spare) continue;
    if (!item.manual && player.bag.length < GEAR_BAG_SIZE) player.bag.push(spare);
    else rest.push({ gear: spare, manual: item.manual });
  }
  return { rest, on };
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
  const sigil = powerForSigil(player.gear.sigil);
  m.sigilPower = sigil ? sigil.id : null;
  player.gearMods = m;
  player.maxHp = 100 + Math.round(m.health || 0);
  player.maxShield = Math.max(0, Math.round(m.shield || 0));
  if (player.hp > player.maxHp) player.hp = player.maxHp;
  if (player.shield > player.maxShield) player.shield = player.maxShield;
  trophies.event({ type: 'loadout', worn: player.gear, weapons: player.weapons });
  return m;
}

function equipGear(slot, g) {
  if (!GEAR_SLOTS[slot]) return;
  player.gear[slot] = g || null;
  refreshGearMods();
  // A fresh plating comes up charged, so the upgrade shows at once.
  if (slot === 'plating') player.shield = player.maxShield;
  if (state.mode !== 'menu') updateVitalsHud();
  updateRelicHud();
  updateBootHud();
}

// A legendary piece counts once per run, even when it is dropped and picked up again.
function countLegendary(item) {
  codex.find(item);
  if (!state.run.legendarySeen) state.run.legendarySeen = new WeakSet();
  if (state.run.legendarySeen.has(item)) return;
  state.run.legendarySeen.add(item);
  state.run.legendaryFound++;
  trophies.event({ type: 'legendary' });
}

function onGearPicked(g) {
  codex.find(g);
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
  if (input.touch) { fwd += -input.touch.moveY; str += input.touch.moveX; }
  const len = Math.hypot(fwd, str);
  if (len > 1) { fwd /= len; str /= len; }
  const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
  const moveX = -sinY * fwd + cosY * str;
  const moveZ = -cosY * fwd - sinY * str;
  const mlen = Math.hypot(moveX, moveZ);
  if (mlen > 0.05) { player.moveDirX = moveX / mlen; player.moveDirZ = moveZ / mlen; }
  player.strafeAmt = str;
  const sprintHeld = isActionDown(keys, settings.bindings, 'sprint') || (settings.toggleSprint && input.sprintToggle) || (pad && pad.sprint) || input.touch?.sprint;
  const wantSprint = sprintHeld && fwd > 0.1 && player.grounded && !player.reloading && !input.fireHeld && !wantsAim();
  if (player.sprinting && !wantSprint) player.sprinting = false;
  else if (wantSprint) player.sprinting = true;
  // Boots move the legs; Windstep stacks add more speed for a few seconds after kills.
  const gm = player.gearMods;
  let speed = player.sprinting ? 8.4 * (1 + ((gm.move || 0) + (gm.sprint || 0)) / 100) : 5.3 * (1 + (gm.move || 0) / 100);
  if (player.windstep.timer > 0) speed *= 1 + 0.08 * player.windstep.stacks;
  if (player.relic.speedTimer > 0) speed *= 1 + RELIC_HARE_SPEED;
  if (exitLine.near(player.pos.x, player.pos.z)) speed *= EXIT_LINE_SPEED;
  const cantorSlow = cantorSlowFactor(enemies, player.pos.x, player.pos.z);
  if (cantorSlow < 1) speed *= cantorSlow;
  speed *= 1 - 0.3 * player.aim;
  const c = state.clock;
  if (gm.effects.lastmile && c.active && c.left < c.limit / 3) speed *= 1.25;
  const accel = player.grounded ? (player.sprinting ? 11 : 15) : 4;
  if (player.dash.timer > 0) {
    player.vel.x = player.dash.dirX * BOOT_DASH_SPEED;
    player.vel.z = player.dash.dirZ * BOOT_DASH_SPEED;
  } else {
    player.vel.x = damp(player.vel.x, moveX * speed, accel, dt);
    player.vel.z = damp(player.vel.z, moveZ * speed, accel, dt);
  }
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
  // NO RECHARGE stops the refill for the floor; clearing a floor still fills it again.
  const shieldDelay = 3.4 * (1 - clamp((gm.delay || 0) / 100, 0, 0.6));
  const noRecharge = !!RULES[state.layout?.rule]?.noRecharge;
  if (player.maxShield > 0 && !noRecharge && state.time - player.lastHurt > shieldDelay && player.shield < player.maxShield && player.hp > 0) {
    if (!player.shieldRecharging) { player.shieldRecharging = true; audio.shieldRecharge(); }
    player.shield = Math.min(player.maxShield, player.shield + 20 * (1 + (gm.recharge || 0) / 100) * dt);
  } else if (player.maxShield <= 0 || noRecharge || state.time - player.lastHurt <= shieldDelay) {
    player.shieldRecharging = false;
  }
  player.recoilPitch = damp(player.recoilPitch, 0, 9, dt);
  player.recoilYaw = damp(player.recoilYaw, 0, 9, dt);
  player.fovKick = damp(player.fovKick, 0, 12, dt);
  player.bloom = damp(player.bloom, 0, 5.5, dt);
  updateCamera(dt);
}

// ---------------------------------------------------------------------------
// Sigil active power
// ---------------------------------------------------------------------------
// Use the worn sigil's power once, then start its cooldown.
// In the safe room both powers can be tried, worn or not, with a card saying what they do.
let demoPower = 0;
const powerDemo = createPowerDemo();
const powerFx = createPowerFx(scene);
// What the power does to the world, in a fight and on the safe room's dummies alike.
function unleash(id) {
  const { x, z } = player.pos;
  if (id === 'hare') {
    player.relic.speedTimer = RELIC_HARE_SPEED_TIME;
    knockBack(enemies, x, z);
    powerFx.ring(x, z, 0xffc24a, LEAP_REACH);
    player.dash.dirX = -Math.sin(player.yaw);
    player.dash.dirZ = -Math.cos(player.yaw);
    // No lunge in the safe room: it could carry you through the gate and start the fight.
    if (!state.prep) player.dash.timer = LEAP_TIME;
  } else {
    player.relic.freeze = RELIC_CLOCK_STOP;
    powerFx.ring(x, z, 0x8fd0ff, 16);
  }
  addShake(0.25);
}
function tryRelic() {
  const worn = SIGIL_POWERS[player.gearMods.sigilPower];
  // With no sigil on, take turns showing the two powers there are.
  const power = worn || Object.values(SIGIL_POWERS)[demoPower++ % 2];
  unleash(power.id);
  powerDemo.show(power, !!worn);
  audio.sigilPower(power.id);
  training.note('relic');
}

function useRelic() {
  if (state.mode !== 'playing') return;
  if (state.prep) { tryRelic(); return; }
  const power = SIGIL_POWERS[player.gearMods.sigilPower];
  if (!power || player.relic.cooldown > 0) return; // no sigil: no prompt and no action
  const c = state.clock;
  if (!c || !c.active || !state.waveInProgress || c.sealed || c.left <= 0) {
    showToast('The Ash Clock is not running.', 1400);
    return;
  }
  player.relic.cooldown = power.cooldown;
  if (power.id === 'hare') {
    c.left = Math.min(c.limit, c.left + RELIC_HARE_CLOCK);
    showToast("HARE'S LEAP", 1300);
  } else {
    player.relic.clockStop = RELIC_CLOCK_STOP;
    showToast('HOLD THE BELL', 1300);
  }
  unleash(power.id);
  updateRelicHud();
  audio.sigilPower(power.id);
}

// Cooldowns run only while updatePlaying does, so pause, the Field Arsenal and the market freeze them.
function updateRelicTimers(dt) {
  const r = player.relic;
  if (!r) return;
  const was = r.cooldown;
  r.cooldown = tickRelicCooldown(r.cooldown, dt);
  if (was > 0 && r.cooldown <= 0 && SIGIL_POWERS[player.gearMods.sigilPower]) audio.sigilReady();
  if (r.clockStop > 0) r.clockStop = Math.max(0, r.clockStop - dt);
  if (r.speedTimer > 0) r.speedTimer = Math.max(0, r.speedTimer - dt);
  if (r.freeze > 0) r.freeze = Math.max(0, r.freeze - dt);
}

function updateRelicHud() {
  const el = els.relic;
  if (!el) return;
  const power = SIGIL_POWERS[player.gearMods.sigilPower];
  const show = !!power;
  el.classList.toggle('hidden', !show);
  for (const hint of els.relicHints) hint.classList.toggle('hidden', !show);
  if (!show) return;
  const cooldown = player.relic.cooldown;
  const ready = cooldown <= 0;
  el.classList.toggle('ready', ready);
  el.classList.toggle('cooldown', !ready);
  const name = power.name.toUpperCase();
  if (els.relicName.textContent !== name) els.relicName.textContent = name;
  const time = ready ? 'READY' : `${Math.ceil(cooldown)}s`;
  if (els.relicTime.textContent !== time) els.relicTime.textContent = time;
  const pct = ready ? 100 : Math.round(Math.max(0, 1 - cooldown / power.cooldown) * 100);
  if (el.dataset.fill !== String(pct)) {
    el.dataset.fill = String(pct);
    el.style.setProperty('--relic-fill', `${pct}%`);
  }
  const label = `${power.name}. ${power.desc} ${ready ? 'Ready.' : `${Math.ceil(cooldown)} seconds left.`}`;
  if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
  if (el.title !== power.desc) el.title = power.desc;
}

// ---------------------------------------------------------------------------
// Boots active ability: Spur Dash (#305)
// ---------------------------------------------------------------------------
// Dash along the way you are moving, or along your view when standing still.
function useBootDash() {
  if (state.mode !== 'playing') return;
  if (!player.gear.boots && !state.prep) return;
  const d = player.dash;
  if ((d.cooldown > 0 && !state.prep) || d.timer > 0) return; // no waiting while you practise
  let dx = player.moveDirX, dz = player.moveDirZ;
  if (Math.hypot(dx, dz) < 0.1) { dx = -Math.sin(player.yaw); dz = -Math.cos(player.yaw); }
  const len = Math.hypot(dx, dz) || 1;
  d.dirX = dx / len;
  d.dirZ = dz / len;
  d.timer = BOOT_DASH_TIME;
  d.cooldown = state.prep ? 0 : BOOT_DASH_COOLDOWN;
  if (state.prep) {
    showBanner(player.gear.boots ? 'YOUR BOOTS' : 'BOOT POWER · TRY IT', 'SPUR DASH',
      `A burst the way you are moving. In a fight: once every ${BOOT_DASH_COOLDOWN}s.${player.gear.boots ? '' : ' Wear boots to get it.'}`, 3200, false);
  }
  player.vel.x = d.dirX * BOOT_DASH_SPEED;
  player.vel.z = d.dirZ * BOOT_DASH_SPEED;
  audio.swing();
  updateBootHud();
}

// Cooldowns run only while updatePlaying does, so they freeze in menus and the prep room.
function updateBootTimers(dt) {
  const d = player.dash;
  if (!d) return;
  if (d.timer > 0) d.timer = Math.max(0, d.timer - dt);
  d.cooldown = tickRelicCooldown(d.cooldown, dt);
}

function updateBootHud() {
  const el = els.boot;
  if (!el) return;
  const show = !!player.gear.boots;
  el.classList.toggle('hidden', !show);
  for (const hint of els.dashHints) hint.classList.toggle('hidden', !show);
  if (!show) return;
  const d = player.dash;
  const ready = d.cooldown <= 0 && d.timer <= 0;
  el.classList.toggle('ready', ready);
  el.classList.toggle('cooldown', !ready);
  const time = ready ? 'READY' : `${Math.ceil(d.cooldown)}s`;
  if (els.bootTime.textContent !== time) els.bootTime.textContent = time;
  const pct = ready ? 100 : Math.round(Math.max(0, 1 - d.cooldown / BOOT_DASH_COOLDOWN) * 100);
  if (el.dataset.fill !== String(pct)) {
    el.dataset.fill = String(pct);
    el.style.setProperty('--relic-fill', `${pct}%`);
  }
  const label = `Spur Dash. ${BOOT_DASH_DESC} ${ready ? 'Ready.' : `${Math.ceil(d.cooldown)} seconds left.`}`;
  if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
  if (el.title !== BOOT_DASH_DESC) el.title = BOOT_DASH_DESC;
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
  cancelKeyCapture();
  renderKeybinds();
  updateHudWeapons();
}
// Play stats. A browser that has run history but no stats yet starts from that history.
function localCareer() {
  const stored = readStorage(CAREER_KEY, null);
  if (stored) return stored;
  return (readStorage('dust-and-bone-history-v1', []) || []).slice().reverse().reduce((c, run) => addToCareer(c, run), {});
}
// As with records, another account's stats never follow into this one.
function careerForAccount() {
  return recordIsForeign(recordOwner, getCloudStatus().user?.uid || '') ? {} : localCareer();
}
function applyCareer(merged) {
  writeStorage(CAREER_KEY, { ...merged, last: localCareer().last || null });
  renderAccountUI();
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
  saveWeeklyResult();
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
// The Weekly Challenge keeps this week's best run on this device only.
function saveWeeklyResult() {
  const s = state.seed;
  if (s.kind !== 'weekly' || !state.run.startedAt) return;
  const result = { week: s.week, depth: state.wave, kills: state.run.kills };
  writeStorage(WEEKLY_KEY, betterWeekly(readStorage(WEEKLY_KEY, null), result));
}
// A cleared Daily Pit floor counts once for the player's local day. Device only.
// The 3, 7 and 30-day milestones unlock trophies and pay credits once.
function saveDailyStreak() {
  const s = state.seed;
  if (s.kind !== 'daily' || !state.run.startedAt) return;
  const next = updateStreak(readStorage(STREAK_KEY, null), localDay());
  writeStorage(STREAK_KEY, next);
  trophies.event({ type: 'streak', days: next.count });
  const paid = Number(readStorage(STREAK_REWARD_KEY, 0)) || 0;
  const reward = streakReward(paid, next.count);
  if (reward.paid !== paid) writeStorage(STREAK_REWARD_KEY, reward.paid);
  if (reward.credits > 0) {
    addCredits(reward.credits);
    showToast(`DAILY STREAK · ${next.count} DAYS · +${reward.credits} CREDITS`, 3200);
  }
}
// Best practice times on the title, read from storage. The practice panel keeps its
// own copy in memory, so an imported best is shown from here.
function refreshPracticeBests() {
  const bests = normalizePractice(readStorage(PRACTICE_BEST_KEY, null));
  for (const el of els.practicePanel.querySelectorAll('[data-best]')) {
    const t = bests[el.dataset.best];
    el.textContent = typeof t === 'number' ? `BEST ${secondsText(t)}` : 'BEST —';
  }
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
  const week = weeklySeed().week;
  const weeklyRule = RULES[weeklyTwistFor(week)];
  const weekBest = readStorage(WEEKLY_KEY, null);
  const playedWeek = weekBest && weekBest.week === week ? `BEST: DEPTH ${weekBest.depth} · ${weekBest.kills} KILLS` : 'NOT PLAYED THIS WEEK';
  if (els.weeklyBest) {
    els.weeklyBest.textContent = `WEEKLY TWIST: ${weeklyRule.name} · ${playedWeek}`;
    els.weeklyBest.title = weeklyRule.text;
  }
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
    if (final) {
      const stored = localCareer(); // read first, so a fresh browser does not count this run twice
      const run = history.record();
      if (run) writeStorage(CAREER_KEY, addToCareer(stored, run, player.level));
    }
    record.bestWave = Math.max(record.bestWave, state.wave);
    saveDailyResult();
    saveWeeklyResult();
  }
  saveRecord();
  refreshRecordUI();
  if (final) renderAccountUI();
  refreshDailyUI();
}

function saveSettings() {
  saveStamp = Date.now();
  writeSettings();
  pushCloudSave();
}
// Each graphics level caps the resolution.
function maxPixelRatio() {
  return pixelCap(quality(), window.devicePixelRatio);
}

// Film grain and hatching are part of the ink pass; Low turns the whole pass, bloom and
// shadows off. Max draws finer shadows. Applied from settings whenever the UI syncs.
let shownQuality = null;
function applyShadows(size) {
  renderer.shadowMap.enabled = size > 0;
  scene.traverse((o) => {
    if (o.isDirectionalLight && o.castShadow && size && o.shadow.mapSize.x !== size) {
      o.shadow.mapSize.set(size, size);
      o.shadow.map?.dispose();
      o.shadow.map = null;
    }
    if (o.material) for (const m of [o.material].flat()) m.needsUpdate = true; // shaders change with shadows
  });
}

function applyGraphicsSettings() {
  const level = quality();
  const low = !QUALITY[level].effects;
  document.body.classList.toggle('no-grain', low || !settings.grain);
  inkPass.uniforms.uGrain.value = settings.grain ? 1 : 0;
  inkPass.uniforms.uHatch.value = settings.grain ? 1 : 0;
  inkPass.enabled = !low;
  world.setDetail(!low);
  bloomPass.enabled = !low && (!PHONE || level === 'max'); // the glow costs a phone too much
  scenePass.copyToBuffer = low;
  const changed = level !== shownQuality;
  if (changed) {
    shownQuality = level;
    applyShadows(shadowSize(level));
  }
  // A new level starts at its own resolution; otherwise only come down to the cap.
  const cap = maxPixelRatio();
  if (changed || pixelRatio > cap) {
    pixelRatio = cap;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
}

// ---------------------------------------------------------------------------
// Account bar: Google sign-in for cloud saves (hidden when cloud save is off)
// ---------------------------------------------------------------------------
function renderAccountUI(snapshot) {
  if (!els.accountBar) return;
  const s = snapshot || getCloudStatus();
  renderEndAccount(s);
  if (!s.ready) {
    els.accountBar.classList.add('hidden');
    return;
  }
  els.accountBar.classList.remove('hidden');
  const signedIn = !!s.user;
  const isError = s.status === 'error';
  els.accountBar.classList.toggle('signed-in', signedIn);
  els.accountBar.classList.toggle('is-guest', !signedIn && s.status !== 'connecting');
  els.accountBar.classList.toggle('is-error', isError);
  els.accountDot.classList.toggle('on', signedIn && !isError);
  let text, btn, disabled = false;
  if (signedIn) {
    const who = s.user.email || s.user.name || 'your Google account';
    if (s.status === 'syncing') text = `SYNCING ${who}…`;
    else if (s.status === 'saving') text = `SIGNED IN AS ${who} · SAVING…`;
    else if (s.status === 'offline') text = `SIGNED IN AS ${who} · OFFLINE · SAVES ON THIS DEVICE`;
    else if (isError) text = `${s.message || 'Sync failed. Your local save is safe.'} (${who})`;
    else if (s.extras === 'failed') text = `SIGNED IN AS ${who} · RECORDS SYNCED. TROPHIES AND RUNS NEED NEW DATABASE RULES`;
    else text = `SIGNED IN AS ${who} · SAVES SYNCED`;
    btn = 'SIGN OUT';
  } else {
    if (s.status === 'connecting') { text = 'CHECKING GOOGLE SIGN-IN…'; btn = 'SIGN IN WITH GOOGLE'; disabled = true; }
    else if (s.message) { text = s.message; btn = 'TRY GOOGLE SIGN-IN AGAIN'; }
    else { text = 'NOT SIGNED IN · YOU MAY LOSE YOUR PROGRESS'; btn = 'SIGN IN WITH GOOGLE'; }
  }
  if (els.accountText.textContent !== text) els.accountText.textContent = text;
  if (els.accountBtn.textContent !== btn) els.accountBtn.textContent = btn;
  els.accountBtn.disabled = disabled;
}
// The death and sealed screens: a warning for guests, lifetime stats for a signed-in player.
function renderEndAccount(s) {
  const show = s.ready && s.status !== 'connecting';
  for (const box of els.endAccounts) {
    box.classList.toggle('hidden', !show);
    if (!show) continue;
    box.classList.toggle('is-guest', !s.user);
    box.querySelector('.ea-title').textContent = s.user
      ? (s.stats === 'synced' ? 'SAVED TO YOUR ACCOUNT' : s.stats === 'failed' ? 'ON THIS DEVICE · ACCOUNT STATS COULD NOT SAVE' : 'SAVING TO YOUR ACCOUNT…')
      : 'NOT SIGNED IN · YOU MAY LOSE YOUR PROGRESS';
    box.querySelector('.ea-text').textContent = s.user
      ? careerLine(localCareer())
      : 'Your records and stats are kept only in this browser. Sign in to keep them.';
    box.querySelector('button').classList.toggle('hidden', !!s.user);
  }
}
// --- Trophies, the saved run and the war party on the account (src/cloudextras.js) ---
const RUN_CLEARED_KEY = 'dust-and-bone-run-cleared-v1';

function writeAndSync(key, value) {
  writeStorage(key, value);
  pushCloudSave();
}

const savedSlot = (key, clearedAt = 0) => {
  const saved = readStorage(key, null);
  return saved ? { at: saved.savedAt || 0, data: JSON.stringify(saved) } : { at: clearedAt, data: '' };
};

// As with records, a browser tied to another account hands nothing to the next one.
function localExtras() {
  if (recordIsForeign(recordOwner, getCloudStatus().user?.uid || '')) {
    return { foreign: true, trophies: trophyDoc(null), run: { at: 0, data: '' }, war: { at: 0, data: '' } };
  }
  return {
    trophies: trophyDoc(readStorage(TROPHY_KEY, null)),
    run: savedSlot(RUN_KEY, Number(readStorage(RUN_CLEARED_KEY, 0)) || 0),
    war: savedSlot(WAR_KEY),
  };
}

// Writes straight to storage so nothing echoes back up. A run or war party from another
// device is only put in place on the title screen, never under someone's feet.
function applyExtra(name, merged) {
  if (name === 'trophies') { writeStorage(TROPHY_KEY, trophiesFromDoc(merged)); return; }
  if (state.mode !== 'menu') return;
  const key = name === 'run' ? RUN_KEY : WAR_KEY;
  if (merged.data) {
    try { writeStorage(key, { ...JSON.parse(merged.data), savedAt: merged.at }); } catch (err) { return; }
  } else {
    removeStorage(key);
    if (name === 'run') writeStorage(RUN_CLEARED_KEY, merged.at);
  }
  resume.refreshButton();
  refreshTrainingButton();
}

function initAccount() {
  if (!cloudReady) return;
  renderAccountUI();
  onCloudChange(renderAccountUI);
  initCloud({ getLocalSave: localSaveData, getLocalWeekly: () => readStorage(WEEKLY_KEY, null), applySave: applyCloudSave, getLocalCareer: careerForAccount, applyCareer, getLocalExtras: localExtras, applyExtra });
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

// RESTART RUN and ABANDON RUN end the run, so both ask for a second press first.
// A war mission, boss practice and training keep their single-press labels.
const pauseAsksToConfirm = () => !state.war && !state.practice;

// TRAINING on the pause screen: in a safe room it starts the lesson where you stand.
// On a floor the run is saved first, then Level 0 opens, so the run is not lost.
// A war mission, a boss practice and a Daily or Weekly run cannot be saved mid-floor.
const canPauseTrain = () => (state.prep && state.practice !== LESSON) || (!state.war && !state.practice && state.seed.kind !== 'daily' && state.seed.kind !== 'weekly');

function trainingFromPause() {
  if (state.mode !== 'paused' || !canPauseTrain()) return;
  cancelKeyCapture();
  state.pauseConfirm = null;
  if (state.prep) {
    if (training.step === null) training.start();
    resumeGame();
    return;
  }
  resume.save();
  startGame({ practice: LESSON });
}

function renderPauseActions() {
  const restartLabel = state.war ? 'ABANDON MISSION' : state.practice === LESSON ? 'RESTART TRAINING' : state.practice ? 'RESTART FIGHT' : 'RESTART RUN';
  const quitLabel = state.war || state.practice ? 'RETURN TO TITLE' : 'ABANDON RUN';
  const armed = pauseAsksToConfirm() ? state.pauseConfirm : null;
  els.btnPauseRestart.textContent = armed === 'restart' ? 'CONFIRM RESTART' : restartLabel;
  els.btnPauseQuit.textContent = armed === 'quit' ? 'CONFIRM ABANDON' : quitLabel;
  els.btnPauseRestart.classList.toggle('hidden', (!!state.war && !state.war.mission) || armed === 'quit');
  els.btnPauseQuit.classList.toggle('hidden', armed === 'restart');
  els.btnPauseCancel.classList.toggle('hidden', !armed);
  els.pauseConfirmNote.classList.toggle('hidden', !armed);
  els.btnPauseTraining.classList.toggle('hidden', !canPauseTrain());
}

// The second press on RESTART RUN or ABANDON RUN leaves this pause screen.
function setPauseConfirm(which) {
  state.pauseConfirm = which;
  renderPauseActions();
  audio.ui();
}

// Go back to the plain pause buttons. Returns true when a confirm was waiting.
function cancelPauseConfirm() {
  const which = state.pauseConfirm;
  if (!which) return false;
  state.pauseConfirm = null;
  renderPauseActions();
  if (state.mode === 'paused') {
    const back = which === 'restart' ? els.btnPauseRestart : els.btnPauseQuit;
    if (back.getClientRects().length) back.focus({ preventScroll: true });
  }
  audio.ui();
  return true;
}

function openPause() {
  if (!state.slowHint) els.lowqHint.classList.add('hidden');
  state.pauseConfirm = null;
  renderPauseActions();
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  els.pauseEcho.textContent = state.echoBank > 0 ? `ECHO TIME ${formatDuration(state.echoBank)} banked: spare seconds to rise again. Not your echo, which holds your gun.` : '';
  els.pauseEcho.classList.toggle('hidden', !(state.echoBank > 0));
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
  cancelKeyCapture();
  renderKeybinds();
  if (els.keybindNote) els.keybindNote.textContent = KEYBIND_HELP;
  if (els.padbindNote) els.padbindNote.textContent = PADBIND_HELP;
  tutorial.refreshSkipButton();
  els.pause.classList.remove('hidden');
  ensurePadFocus();
  audio.ui();
}

// Slow frames in play: offer the low-quality preset once, paused so the buttons can
// be clicked. It never turns the preset on by itself.
function offerLowQuality() {
  if (state.mode !== 'playing' || state.slowHint || !shouldSuggestLowQuality({ ...settings, lowQuality: quality() === 'low' })) return;
  state.slowHint = true;
  els.lowqHint.classList.remove('hidden');
  openPause(); // releases the mouse and puts focus on Turn on (the first primary button)
}

function finishSlowHint(turnOn) {
  if (!state.slowHint) return;
  state.slowHint = false;
  els.lowqHint.classList.add('hidden');
  settings.lowQualitySuggested = true;
  if (turnOn) setQuality('low');
  saveSettings();
  syncSettingsUI(false);
  audio.ui();
  resumeGame();
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  state.pauseConfirm = null;
  // Leaving the hint with Esc or Backspace counts as "not now".
  if (state.slowHint) {
    state.slowHint = false;
    els.lowqHint.classList.add('hidden');
    settings.lowQualitySuggested = true;
    saveSettings();
  }
  cancelKeyCapture();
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
  if (state.mode !== 'menu' || state.manualOpen || state.trophiesOpen || state.boardOpen) return;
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
  if (state.mode === 'menu' && !state.manualOpen && !state.trophiesOpen) codex.open('menu');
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
  if (state.mode !== 'menu' || state.transferOpen || state.historyOpen || state.codexOpen || state.manualOpen || state.trophiesOpen) return;
  state.transferOpen = true;
  els.menu.classList.add('hidden');
  els.transfer.classList.remove('hidden');
  if (mode === 'export') {
    els.transferCode.value = encodeSave({
      record,
      settings: currentSettings(),
      trophies: readStorage(TROPHY_KEY, null),
      echoes: readStorage(ECHOES_KEY, null),
      history: readStorage(HISTORY_KEY, []),
      daily: readStorage(DAILY_KEY, null),
      weekly: readStorage(WEEKLY_KEY, null),
      streak: readStorage(STREAK_KEY, null),
      practice: readStorage(PRACTICE_BEST_KEY, null),
      access: readStorage(ACCESS_KEY, null),
    });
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
  const merged = mergeTransfer({
    record,
    settings: currentSettings(),
    trophies: readStorage(TROPHY_KEY, null),
    echoes: readStorage(ECHOES_KEY, null),
    history: readStorage(HISTORY_KEY, []),
    daily: readStorage(DAILY_KEY, null),
    weekly: readStorage(WEEKLY_KEY, null),
    streak: readStorage(STREAK_KEY, null),
    practice: readStorage(PRACTICE_BEST_KEY, null),
    access: readStorage(ACCESS_KEY, null),
  }, decoded);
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
  writeStorage(TROPHY_KEY, merged.trophies);
  writeStorage(ECHOES_KEY, merged.echoes);
  writeStorage(HISTORY_KEY, merged.history);
  if (merged.daily) writeStorage(DAILY_KEY, merged.daily);
  if (merged.weekly) writeStorage(WEEKLY_KEY, merged.weekly);
  if (merged.streak) writeStorage(STREAK_KEY, merged.streak);
  if (Object.keys(merged.practice).length) writeStorage(PRACTICE_BEST_KEY, merged.practice);
  applyAccess(merged.access);
  pushCloudSave();
  trophies.render();
  refreshRecordUI();
  refreshDailyUI();
  refreshPracticeBests();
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
  player.relic = createRelicState();
  resetDashState(player.dash);
  player.moveDirX = 0; player.moveDirZ = -1;
  refreshGearMods();
  updateBootHud();
  resetClock();

  state.mode = 'playing';
  state.fireGuardUntil = state.time + 0.35;
  state.wave = 0;
  state.layout = null;
  state.discovered = new Set();
  state.kills = 0;
  state.credits = 0;
  state.stash = [];
  state.run = { kills: 0, legendaryFound: 0, legendarySeen: new WeakSet(), weaponDrops: 0, gearDrops: 0, damageDealt: 0, startedAt: performance.now(), grades: { swift: 0, steady: 0, scraped: 0 }, headshots: 0, meleeKills: 0, floorHurt: false };
  state.runRecorded = false;
  state.echoBank = 0;
  state.echoDeclined = false;
  state.graceUntil = 0;
  state.boughtTime = 0;
  state.stall = null;
  state.inventoryReturn = 'playing';
  state.salvageConfirm = null;
  state.upgradesFloor = 0;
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

// The seed for a new run: the Daily Pit, the Weekly Challenge, whatever is typed
// on the title screen, or random.
function chooseSeed(mode = '') {
  if (mode === 'daily') return { ...dailySeed(), kind: 'daily' };
  if (mode === 'weekly') return { ...weeklySeed(), kind: 'weekly' };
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
  cancelKeyCapture();
  const saved = opts.saved || null;
  state.seed = saved ? saved.seed : chooseSeed(opts.daily ? 'daily' : opts.weekly ? 'weekly' : '');
  document.activeElement?.blur();
  els.menu.classList.add('hidden');
  els.manual.classList.add('hidden');
  codex.reset();
  history.reset();
  whatsNew.reset();
  trophies.reset();
  board.reset();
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
  state.war = opts.war ? { mission: null, cleared: false, failed: '', missionSeed: 0, missionDepth: 0 } : null;
  state.practice = opts.practice || null;
  state.slowHint = false;
  els.lowqHint.classList.add('hidden');
  slowFrames.reset();
  els.practicePanel.classList.add('hidden');
  els.modesPanel.classList.add('hidden');
  els.morePanel.classList.add('hidden');
  resetRun();
  if (saved) resume.restore(saved);
  if (opts.war) war.arrive();
  training.stop();
  if (opts.practice === LESSON) training.begin();
  else if (opts.practice) practice.begin();
  syncSettingsUI(false);
  requestLock();
}

function restartRun() {
  if (state.mode !== 'paused' && state.mode !== 'dead' && state.mode !== 'sealed') return;
  cancelKeyCapture();
  state.pauseConfirm = null;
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
  // A chosen, daily or weekly seed replays the same floors; a random run rolls new ones.
  if (state.seed.kind === 'random') state.seed = { ...randomSeed(), kind: 'random' };
  resetRun();
  requestLock();
}

// Start a new run on the seed that just ended. Same as typing it on the title screen.
function replaySeed() {
  if (!state.seed.label || state.seed.kind === 'daily' || state.seed.kind === 'weekly') return;
  els.seedInput.value = state.seed.label;
  startGame();
}

// A player with no finished run is pointed at the lesson; skipping it is just Start.
function refreshTrainingButton() {
  const fresh = !localCareer().runs && !resume.read();
  els.btnTraining.textContent = fresh ? 'NEW HERE? LEVEL 0 · TRAINING' : 'LEVEL 0 · TRAINING';
  // It sits beside Play for a new player, and under Modes after that.
  if (fresh) els.btnModes.before(els.btnTraining);
  else els.modesButtons.prepend(els.btnTraining);
}

function quitToTitle() {
  powerDemo.hide();
  pushCloudSave(); // back on the title screen, so another device's run or war party can land
  if (state.mode === 'menu') return;
  cancelKeyCapture();
  state.pauseConfirm = null;
  war.saveOnLeave();
  commitRunRecord(true);
  state.war = null;
  state.practice = null;
  training.stop();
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
  whatsNew.reset();
  trophies.reset();
  board.reset();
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
  state.stash = [];
  state.run = { kills: 0, legendaryFound: 0, legendarySeen: new WeakSet(), weaponDrops: 0, gearDrops: 0, damageDealt: 0, startedAt: 0, grades: { swift: 0, steady: 0, scraped: 0 }, headshots: 0, meleeKills: 0, floorHurt: false };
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
  refreshTrainingButton();
}

// ---------------------------------------------------------------------------
// Frame updates
// ---------------------------------------------------------------------------
function updateHudDynamic(dt) {
  updateClockHud();
  updateRelicHud();
  updateBootHud();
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
      : boss.enraged ? 'ENRAGED · KILL IT QUICKLY' : boss.info.wyrm ? 'TERROR OF THE ASH FLATS' : boss.info.rig ? 'WARLORD OF THE SALT GRAVES' : 'CHAMPION OF THE ASHEN CHOIR';
  } else {
    els.bossBar.classList.add('hidden');
  }

  let objective = '';
  const layoutHud = state.layout;
  if (state.victoryPending) objective = 'THE PIT FALLS SILENT';
  else if (state.war) objective = war.objective();
  else if (state.prep) {
    const keys = state.touch ? 'DASH AND POWER' : `${actionKeyLabel(settings, 'dash')} DASH AND ${actionKeyLabel(settings, 'relic')} POWER`;
    objective = `PREP ROOM · GUN CAGE · TRY ${keys} · GOLD GATE WHEN READY`;
  }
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
      const where = state.war ? '' : pointTo(player.pos, player.yaw, hunted(enemies, state.floorSpawns));
      objective = `CHOIR REMAINING · ${alive + asleep}${where ? ` · ${where}` : ''}`;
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
  updateRelicTimers(dt);
  updateBootTimers(dt);
  updateEnemies(dt, t);
  if (state.mode !== 'playing') return;
  if (!(player.relic.freeze > 0)) updateBolts(dt); // Hold the Bell hangs shots in the air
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
  exitLine.hide();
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
  // Never below one pixel per point: softer than that and the guns look blocky.
  const floor = Math.min(1, cap);
  // A phone steps down sooner, before the drop is felt.
  if (avg > (PHONE ? 0.025 : 0.034) && pixelRatio > floor) next = Math.max(floor, pixelRatio - 0.18);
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
  if (state.mode === 'dead' || state.mode === 'sealed' || state.mode === 'echo') return 'dead';
  if (state.mode === 'menu' || state.mode === 'manual' || state.war) return 'calm';
  if (state.mode === 'victory' || state.prep || (state.floorCleared && !enemies.some((e) => !e.dead && !e.dummy && !e.info.prop))) return 'cleared';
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
  touch?.update(dt);
  const t = state.time;
  // Menus, pause and death screens drop the sights.
  if (state.mode !== 'playing') dropAim();
  if (state.mode === 'playing') {
    edgeTurn(dt);
    updatePlaying(dt, t);
  } else if (state.mode === 'menu' || state.mode === 'manual') {
    updateMenuCamera(sceneTime, dt);
  }
  tutorial.update(dt);
  training.update(dt);
  if (state.prep) powerDemo.update(dt); else powerDemo.hide();
  wakeLock.sync();
  updateNotice.sync();
  audio.setMood(musicMood());
  // No music on the title screen; it starts with the run.
  const titleScreen = state.mode === 'menu' || state.mode === 'manual';
  audio.setMusicDuck(titleScreen ? 0 : state.mode === 'paused' || state.mode === 'inventory' ? 0.3 : 1);
  vmRoot.visible = ['playing', 'paused', 'inventory', 'market'].includes(state.mode);
  world.update(dt, sceneTime, state.mode === 'menu' ? null : player.pos);
  exitLine.update(dt, sceneTime, settings.reduceFlash);
  sparks.update(dt);
  dust.update(dt);
  updateTracers(dt);
  powerFx.update(dt, state.mode === 'playing' && player.relic.freeze > 0);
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
  els.btnWeekly.addEventListener('click', () => { startGame({ weekly: true }); });
  els.btnSeedCopy.addEventListener('click', copySeed);
  els.btnManual.addEventListener('click', () => { openManual(); });
  els.btnManualClose.addEventListener('click', () => { closeManual(); });
  els.btnHistory.addEventListener('click', () => { history.open(); });
  els.btnHistoryClose.addEventListener('click', () => { history.close(); });
  if (els.btnWhatsNewClose) els.btnWhatsNewClose.addEventListener('click', () => { whatsNew.close(); });
  if (els.btnTrophies) els.btnTrophies.addEventListener('click', () => { trophies.open(); });
  if (els.btnTrophiesClose) els.btnTrophiesClose.addEventListener('click', () => { trophies.close(); });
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
  els.btnPauseInventory.addEventListener('click', () => { openInventory(); });
  els.btnPauseRestart.addEventListener('click', () => {
    if (pauseAsksToConfirm() && state.pauseConfirm !== 'restart') { setPauseConfirm('restart'); return; }
    restartRun();
  });
  els.btnPauseQuit.addEventListener('click', () => {
    if (pauseAsksToConfirm() && state.pauseConfirm !== 'quit') { setPauseConfirm('quit'); return; }
    quitToTitle();
  });
  els.btnPauseCancel.addEventListener('click', () => { cancelPauseConfirm(); });
  els.btnPauseTraining.addEventListener('click', () => { trainingFromPause(); });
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
  if (els.padbindGrid) {
    els.padbindGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-pad-action]');
      if (btn) startPadCapture(btn.dataset.padAction);
    });
  }
  if (els.btnPadReset) els.btnPadReset.addEventListener('click', resetPadbindings);
  document.addEventListener('keydown', onKeyCapture, true);
  registerSettingControls();
  for (const box of els.endAccounts) box.querySelector('button').addEventListener('click', () => { signInWithGoogle(); });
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
  if (els.invCage) els.invCage.addEventListener('click', (e) => {
    const take = e.target.closest('button[data-take]');
    if (take) takeFromCage(Number(take.dataset.take));
    const scrap = e.target.closest('button[data-scrap]');
    if (scrap) scrapFromCage(scrap.dataset.scrap === 'all' ? 'all' : Number(scrap.dataset.scrap));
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
    else     if (btn.dataset.upgrade !== undefined) { upgradeBagGear(Number(btn.dataset.upgrade)); ensurePadFocus(); return; }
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
  $('inv-x').addEventListener('click', () => handleInventoryAction('inv-close'));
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
  // The title keeps everything but Play behind two buttons; one panel is open at a time.
  for (const [button, panel, other] of [[els.btnModes, els.modesPanel, els.morePanel], [els.btnMore, els.morePanel, els.modesPanel]]) {
    button.addEventListener('click', () => {
      other.classList.add('hidden');
      panel.classList.toggle('hidden');
      audio.ui();
      ensurePadFocus();
    });
  }
  els.btnPractice.addEventListener('click', () => {
    els.practiceResult.textContent = '';
    els.practicePanel.classList.toggle('hidden');
    refreshPracticeBests();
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
    if (btn.dataset.benchUpgrade) {
      const [source, index] = btn.dataset.benchUpgrade.split(':');
      if (source === 'gear') upgradeBagGear(Number(index));
      else if (source === 'gun') upgradeGun(Number(index));
      return;
    }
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
  // A cursor that leaves the window, or a window that loses focus, stops edge turning.
  document.addEventListener('mouseleave', forgetCursor);
  window.addEventListener('blur', forgetCursor);
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('contextmenu', (e) => { if (state.mode === 'playing') e.preventDefault(); });
  document.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.suspend();
      wakeLock.hide();
      if (state.mode === 'playing') openPause();
    } else {
      audio.resume();
    }
  });
}

const {
  handleOnHit, applyLifesteal, applyDamage, tickStatuses,
} = createDamage({
  state, player, enemies, els, audio, tmpV1, randRange, spawnEnemy, killEnemy, addShake, onImpact,
  onBountyEvent: (...args) => bountyEvent(...args),
  // The particle systems are made just below.
  sparks: { burst: (...args) => sparks.burst(...args) }, dust: { burst: (...args) => dust.burst(...args) },
  showBanner: (...args) => showBanner(...args), spawnFloater: (...args) => spawnFloater(...args), spawnTracer: (...args) => spawnTracer(...args),
  igniteBarrels: (...args) => igniteBarrels(...args), resolveEnemyCircle: (...args) => resolveEnemyCircle(...args),
  hurtPreacher: (...args) => bossMoves.hurtPreacher(...args), rangeHit: (...args) => range.hit(...args),
});

const {
  preview, suggestQuality, needsQuietCheck,
  registerSettingControls, renderKeybinds, startKeyCapture, onKeyCapture, resetKeybindings, startPadCapture, onPadCapturePress, resetPadbindings, syncSettingsUI, toggleMute, cancelKeyCapture, quality, setQuality, applyAccess,
} = createOptions({
  els, state, settings, input, audio, readStorage, writeStorage, saveSettings, applyGraphicsSettings, setBrightness: (value) => brightnessPass.set(value),
  updateHudWeapons: (...args) => updateHudWeapons(...args),
});

const autoQuality = createAutoQuality({
  button: document.querySelector('#btn-optimize'), output: document.querySelector('#optimize-result'), state, renderer,
  draw: () => composer.render(), preview: (level) => preview(level), suggest: (level) => { suggestQuality(level); applyGraphicsSettings(); syncSettingsUI(false); },
  choose: (level) => { setQuality(level); saveSettings(); applyGraphicsSettings(); syncSettingsUI(false); },
  needsQuietCheck: () => needsQuietCheck(),
});

const board = createBoard({
  els, state, audio, ensurePadFocus: (...args) => ensurePadFocus(...args), today: () => dailySeed().date, thisWeek: () => weeklySeed().week,
  fetchBoard, joinBoard, leaveBoard, signIn: () => signInWithGoogle(),
  onJoin: () => trophies.event({ type: 'board' }),
});
// No database in this build means no scoreboard.
document.querySelector('#btn-board').classList.toggle('hidden', !cloudReady);

const {
  sparks, dust, spawnTracer, clearTracers, updateTracers,
} = createEffects({
  scene, sparkTex, glowTex,
});
const marks = createMarks(scene);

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
  damagePlayer, addShake, sparks, fireChoirBolt, settings, marks,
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
  addLootFeed, showToast, updateCreditsHud: drawCreditsHud, updateVitalsHud, spawnFloaterAtPlayer, updateHudWeapons: drawHudWeapons, showBanner, triggerHitmarker, spawnFloater, updateKillsHud, clearHudTimers, updateEnemyBars,
} = createHud({
  els, tmpV2, camera, player, state, activeWeapon, enemies, tmpV1, settings,
});
// Trophies listen to the same HUD readouts, so every credit or gun change is seen once.
function updateCreditsHud() {
  drawCreditsHud();
  trophies.event({ type: 'credits', amount: state.credits });
}
function updateHudWeapons() {
  drawHudWeapons();
  trophies.event({ type: 'loadout', worn: player.gear, weapons: player.weapons });
}

const resume = createResume({
  els, state, player, pickups, readStorage,
  // Stamped with the time, so the newest copy wins between devices.
  writeStorage: (key, value) => writeAndSync(key, { ...value, savedAt: Date.now() }),
  removeStorage: (key) => { removeStorage(key); writeAndSync(RUN_CLEARED_KEY, Date.now()); }, claimItemId,
  refreshGearMods, equipWeapon: (...args) => equipWeapon(...args), beginFloor: (...args) => beginFloor(...args), enterPrep: (...args) => enterPrep(...args), clearFloorEntities: (...args) => clearFloorEntities(...args),
  spawnWeaponPickup: (...args) => spawnWeaponPickup(...args), spawnGearPickup: (...args) => spawnGearPickup(...args),
  updateVitalsHud: () => updateVitalsHud(), updateCreditsHud: () => updateCreditsHud(), updateKillsHud: () => updateKillsHud(), showToast: (...args) => showToast(...args),
});
// Enter on the title screen carries on a saved run, so one key press cannot replace it.
// On a phone, the browser's bars take much of a sideways screen. Ask for the whole
// screen and hold it sideways; where the browser says no, the game carries on as it is.
function fillPhoneScreen() {
  if (!window.matchMedia?.('(pointer: coarse) and (max-width: 1100px)').matches) return;
  const full = document.fullscreenElement ? Promise.resolve() : document.documentElement.requestFullscreen?.();
  full?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
// The big button shown while the phone is upright. It works with auto-rotate off too.
for (const button of document.querySelectorAll('.turn-button')) button.addEventListener('click', fillPhoneScreen);

function enterFromTitle() {
  fillPhoneScreen();
  const saved = els.seedInput.value.trim() ? null : resume.read(); // a typed seed asks for a new run
  startGame(saved ? { saved } : {});
}

// The input module is created last; these two reach it through small wrappers.
const {
  spawnCage, spawnWeaponPickup, spawnGearPickup, spawnPickup, removePickupAt, spawnMarketStall, updatePickups, closeMarket, buyMarketItem, tryInteract, openMarket,
} = createPickups({
  glowTex, scene, newPickupId, pickups, state, addLootFeed, audio, showToast, player, releaseControls, els, ensurePadFocus: (...args) => ensurePadFocus(...args), updateCreditsHud, updateVitalsHud, lootLevel, clearKeys: (...args) => clearKeys(...args), requestLock: (...args) => requestLock(...args), disposeTree, spawnFloaterAtPlayer, updateHudWeapons, ownedCount, world, canAutoTake, pickupWeapon: (p, auto) => { codex.find(p.weapon); pickupWeapon(p, auto); }, pickupGear, openBench: (...args) => openBench(...args), useTraining: () => training.toggle(), openChest: (...args) => openChest(...args), wakeEcho: (p) => echoes.wake(p), openWarMap: () => war.openMap(), interactKey: () => (state.touch ? 'USE' : actionKeyLabel(settings, 'interact')), openCage: () => openInventory(),
  onBountyEvent: (...args) => bountyEvent(...args),
});

const { findBestWeapon,
  die, renderEndStats, showVictory, copySummary, copySeedLink, continueEndless, endScreenReady,
} = createEndings({
  player, state, escapeHTML, input, clearKeys: (...args) => clearKeys(...args), els, commitRunRecord, pickRandom, ensurePadFocus: (...args) => ensurePadFocus(...args), record, saveRecord, refreshRecordUI, audio, enterPrep: (...args) => enterPrep(...args), requestLock: (...args) => requestLock(...args),
  leaveEcho: () => echoes.leave(), offerEchoTime: (how) => echoTime.offer(how), onDeath: () => trophies.event({ type: 'death' }), failMission: () => {
    if (state.practice) { practice.lost('fell'); return true; }
    if (!state.war) return false;
    war.fail('fell');
    return true;
  }, champion: { begin: (d) => { champion.begin(d); trophies.event({ type: 'champion' }); }, next: () => champion.next(), telling: () => champion.telling() },
});

const {
  MELEE_SWING, igniteBarrels, detonate, explodeBarrel, clearBombs, wallBetween, updateBarrels, updateBombs, meleeStrike, throwBomb, bombs,
} = createCombat({
  resolveEnemyCircle, state, player, vm, audio, enemyScaling, enemies, applyDamage, triggerHitmarker, addShake, world, sparks, dust, damagePlayer, refreshWorldHitMeshes, rebuildRayTargets, showToast, camera, scene, onBarrelKills: (n) => trophies.event({ type: 'kill', barrelKills: n }),
});

const echoes = createEchoes({
  state, player, pickups, scene, glowTex, newPickupId, readStorage, writeStorage, removePickupAt,
  spawnEnemy, spawnWeaponPickup, spawnPickup, addCredits, wallBetween, world, sparks, audio, showBanner, showToast,
});

const champion = createChampion({ els, readStorage, writeStorage, removeStorage, record, audio, onChange: () => pushCloudSave() });

const practice = createPractice({
  els, state, player, beginFloor: (...args) => beginFloor(...args), clearFloorEntities: (...args) => clearFloorEntities(...args), equipWeapon: (...args) => equipWeapon(...args), refreshGearMods,
  updateHud: () => { updateHudWeapons(); updateVitalsHud(); updateCreditsHud(); },
  quitToTitle, showBanner, readStorage,
  // Keep the practice panel's memory equal to the saved bests, so an imported best
  // time or a later slower win never replaces a faster time.
  writeStorage: (key, value) => {
    if (key === PRACTICE_BEST_KEY && value && typeof value === 'object') {
      const merged = mergePractice(readStorage(key, null), value);
      for (const id of Object.keys(value)) delete value[id];
      Object.assign(value, merged);
      writeStorage(key, merged);
      return;
    }
    writeStorage(key, value);
  },
});

const war = createWar({
  els, state, player, enemies, pickups, scene, newPickupId, readStorage, writeStorage: (key, value) => writeAndSync(key, { ...value, savedAt: Date.now() }),
  loadout: resume.loadout, applyLoadout: resume.applyLoadout, enterPrep: (...args) => enterPrep(...args), beginFloor: (...args) => beginFloor(...args), clearFloorEntities: (...args) => clearFloorEntities(...args), equipWeapon: (...args) => equipWeapon(...args), refreshGearMods,
  updateHud: () => { updateVitalsHud(); updateCreditsHud(); updateKillsHud(); updateHudWeapons(); },
  releaseControls, requestLock: (...args) => requestLock(...args), clearKeys: (...args) => clearKeys(...args), ensurePadFocus: (...args) => ensurePadFocus(...args),
  audio, showBanner, endScreenReady, champion,
  onWin: (info) => { trophies.event({ type: 'mission', mission: info.mission }); trophies.event({ type: 'rank', rank: info.rank }); },
});

const history = createHistory({
  els, state, readStorage, writeStorage, audio,
  ensurePadFocus: (...args) => ensurePadFocus(...args), bestGun: () => findBestWeapon(), version: APP_VERSION,
});

const whatsNew = createWhatsNew({
  els, state, version: APP_VERSION, notes: APP_NEWS, readStorage, writeStorage, audio,
  played: () => PLAYED_KEYS.some((key) => { try { return localStorage.getItem(key) !== null; } catch (err) { return false; } }),
  ensurePadFocus: (...args) => ensurePadFocus(...args),
});

const codex = createCodex({
  els, state, champion, warWins: () => war.won(), audio, readStorage, writeStorage, enemyArt,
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
  ensurePadFocus, clearKeys, requestLock, pollGamepad, onKeyDown, onKeyUp, onMouseUp, showPadIndicator, handlePointerLockChange, lockUnavailable, onMouseMove, onMouseDown, onWheel, edgeTurn, forgetCursor,
} = createInput({
  els, state, input, settings, lookScale, player, closeBoard: () => board.close(), meleeStrike, throwBomb, useRelic, useBootDash, cycleWeapon: (...args) => cycleWeapon(...args), tryInteract, startReload: (...args) => startReload(...args), tryJump: (...args) => tryJump(...args), openPause, openInventory: (...args) => openInventory(...args), closeManual, closeCodex, closeHistory: () => history.close(), closeTransfer, closeWhatsNew: () => whatsNew.close(), closeTrophies: () => trophies.close(), resumeGame, closeMarket, closeBench: (...args) => closeBench(...args), closeInventory: (...args) => closeInventory(...args), closeWarMap: () => war.closeMap(), endScreenReady, quitToTitle, cancelPauseConfirm, showToast, toggleMute, switchWeapon: (...args) => switchWeapon(...args), dropHeld: (...args) => dropHeld(...args), renderInventory: (...args) => renderInventory(...args), audio, restartRun, continueEndless, startGame: enterFromTitle, onPadCapturePress,
});

// The screen stays on while you play; it lets go on pause, the title, the end screens
// and a hidden tab.
const wakeLock = createWakeLock({ canPlay: () => state.mode === 'playing' && !document.hidden });
const updateNotice = createUpdateNotice({ el: els.updateNote, button: els.btnUpdateReload, state });
const tutorial = createTutorial({
  els, settings, state, player, pickups, enemies, activeWeapon, saveSettings: () => saveSettings(),
});
const training = createTraining({
  els, settings, state, player, bombs, activeWeapon, enterPrep: () => enterPrep(), clearFloorEntities: () => clearFloorEntities(), showBanner: (...args) => showBanner(...args), updateHudWeapons: () => updateHudWeapons(),
});
els.btnTraining.addEventListener('click', () => { audio.init(); startGame({ practice: LESSON }); });

// ---------------------------------------------------------------------------
// Hidden debug helpers for automated checks
const {
  fireWeapon, tryJump, startReload, cancelReload, updateWeapon, equipWeapon, switchWeapon, cycleWeapon,
  onWeaponPicked, pickupWeapon,
} = createWeapons({
  tutorial, camera, tmpV1, vm, player, aimStats, state, shotRay, spawnTracer, applyDamage, handleOnHit, sparks,
  explodeBarrel, triggerHitmarker, input, settings, BLOOM_PER_SHOT, RECOIL, addShake, audio, updateHudWeapons,
  activeWeapon, showToast, setViewmodel, countLegendary, pickups, removePickupAt,
  lendAmmo: (...args) => lendAmmo(...args), updateCreditsHud: (...args) => updateCreditsHud(...args),
  onWallHit: (point, normal) => marks.hole(point, normal),
});

const {
  openInventory, closeInventory, renderInventory, takeFromCage, scrapFromCage, dropHeld, handleInventoryAction, cancelSalvage, salvageBagGear,
  salvageGun, upgradeBagGear, upgradeGun, toggleItemLock, salvageAllCommon, openBench, closeBench, renderBench,
} = createInventory({
  state, tutorial, player, input, clearKeys, els, ensurePadFocus, audio, requestLock, settings, inCombat,
  GEAR_BAG_SIZE, ownedCount, spawnWeaponPickup, cancelReload, equipWeapon, updateHudWeapons, showToast,
  removePickupAt, lendAmmo: (...args) => lendAmmo(...args), onWeaponPicked, updateCreditsHud, releaseControls,
  saveRun: () => resume.save(), onScrap: (n) => trophies.event({ type: 'scrap', count: n }),
  pickups,
});

const {
  MENU_SEED, sealFloor, clearFloorEntities, beginFloor, enterPrep, openChest, lendAmmo, descendFloor,
  revealAroundPlayer, wakeRoom, bossStanding, pitPending, startPitWave, updatePitFloor, endFloor, maybeEndFloor,
  updateFloor,
} = createFloors({
  els, state, war, practice, input, clearKeys, updateClockHud, echoes, commitRunRecord, pickRandom,
  renderEndStats, ensurePadFocus, audio, enemies, scene, disposeTree, pickups, removePickupAt, bolts, clearBombs,
  clearTracers: () => { clearTracers(); marks.clear(); }, sparks, dust, world, refreshWorldHitMeshes, rebuildRayTargets, player, cancelReload, showBanner, sortGear, spawnCage: (...args) => spawnCage(...args),
  championName, echoTime: () => echoTime, startRun: () => startGame(), startFloorClock, spawnGearPickup, showToast, updateVitalsHud, updateHudDynamic, resume,
  spawnWeaponPickup, spawnMarketStall, updateHudWeapons, spawnEnemy, newPickupId, lootLevel, wallBetween,
  addShake, settleClockOnClear, GRADE_CREDIT_MULT, addCredits, addXp, spawnTimeCache, GRADE_LABEL,
  formatDuration, spawnPickup, saveRecord, record, saveDailyResult, saveDailyStreak, refreshRecordUI, showVictory,
  exitLine, preloadEnemyModels,
  bounty: {
    start: startBounty, clear: clearBounty, event: (...args) => bountyEvent(...args), tick: bountyTick,
    finish: finishBounty,
  },
  trophyFloor: (data) => trophies.event({ type: 'floor', ...data }), trophyDepth: (depth) => trophies.event({ type: 'depth', depth }),
});

const echoTime = createEchoTime({
  state, player, els, input, audio, resume, updateClockHud, updateVitalsHud, showToast, clearKeys: (...args) => clearKeys(...args),
  requestLock: (...args) => requestLock(...args), ensurePadFocus: (...args) => ensurePadFocus(...args), formatDuration, die: () => die(), sealFloor: () => sealFloor(), onRise: () => trophies.event({ type: 'rise' }),
});
els.btnEchoRise.addEventListener('click', echoTime.rise);
els.btnEchoEnd.addEventListener('click', echoTime.decline);

// ---------------------------------------------------------------------------
if (import.meta.env.DEV) window.__game = {
  audio, state, player, input, enemies, pickups, bolts, world, exitLine, camera, scene, renderer, composer, scenePass, sceneTarget, tutorial, wakeLock, updateNotice,
  startGame, resetRun, spawnEnemy, applyDamage, killEnemy, handleOnHit, explodeBarrel, meleeStrike, throwBomb, useRelic, useBootDash, updateRelicTimers, updateBootTimers, bombs, beginFloor, endFloor, descendFloor, generateLayout, floorKind,
  bounty: { event: (...args) => bountyEvent(...args), tick: bountyTick },
  renderAccountUI, localCareer, wearFromBag, dropFromBag, damagePlayer, openMarket, buyMarketItem, closeMarket,   tryInteract, localSaveData, applyCloudSave, getCloudStatus, mergeSave, inkPass, bloomPass, applyGraphicsSettings,
  startPitWave, updatePitFloor, bossStanding, pitPending, war, echoes, history, whatsNew, trophies, champion, presets, savePreset: (i) => presets.save(i), wearPreset: (i) => presets.wear(i), deletePreset: (i) => presets.remove(i),
  enterPrep, openInventory, closeInventory, equipWeapon, pickupWeapon, spawnWeaponPickup, spawnPickup,
  generateWeapon, generateGear, equipGear, pickupGear, spawnGearPickup, spawnDrops, addXp, sealFloor, startFloorClock, updateClock, settleClockOnClear, refreshGearMods, updateClockHud, clockGrade, clockCarry,
  updateHudWeapons, renderInventory, renderEndStats, showVictory, die, continueEndless,
  restartRun, quitToTitle, openPause, resumeGame, offerLowQuality, fireWeapon, startReload, updateFloor, updateEnemies, drawMinimap, minimapPoint: mapPoint, marks, openBench, closeBench, salvageBagGear, salvageGun, upgradeBagGear, upgradeGun, renderBench,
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
// What touch controls need to know about enemies: one under the crosshair, and those nearby.
const sightRay = new THREE.Raycaster();
const sightDir = new THREE.Vector3();
function firstSolid(from, dir, far) {
  sightRay.set(from, dir);
  sightRay.far = far;
  return sightRay.intersectObjects(state.rayTargets, true).find((h) => !h.object.userData.outline && !h.object.userData.barrel?.exploded);
}
const BARREL_DWELL = 0.6; // seconds
let aimedBarrel = null, aimedSince = 0;
// The ray tests run about 12 times a second, not on every frame and finger move: they
// walk the whole level, and the garbage they left made a phone stutter.
const SIGHT_MS = 80;
function every(ms, read) {
  let at = -Infinity, value;
  return () => {
    const now = performance.now();
    if (now - at >= ms) { at = now; value = read(); }
    return value;
  };
}
const crosshairOnEnemy = every(SIGHT_MS, readCrosshair);
const enemiesInSight = every(SIGHT_MS, readSight);
function readCrosshair() {
  camera.getWorldDirection(sightDir);
  // A shotgun is wasted at long range, so it waits until the enemy is close.
  const seen = firstSolid(camera.position, sightDir, activeWeapon()?.type === 'shotgun' ? 14 : 60)?.object.userData;
  const barrel = seen?.barrel;
  // Auto-fire also takes a barrel, when you are clear of the blast: at once with enemies
  // beside it, otherwise after the crosshair has rested on it a moment.
  if (barrel) {
    if (barrel !== aimedBarrel) { aimedBarrel = barrel; aimedSince = state.time; }
    return Math.hypot(barrel.x - player.pos.x, barrel.z - player.pos.z) > 5.5
      && (state.time - aimedSince > BARREL_DWELL || enemies.some((e) => !e.dead && !e.dummy && Math.hypot(e.x - barrel.x, e.z - barrel.z) < 4));
  }
  aimedBarrel = null;
  return !!seen?.enemy && !seen.enemy.dead;
}
// Enemies in sight, as offsets from the eye to their chest, nearest the crosshair first.
function readSight() {
  camera.getWorldDirection(sightDir);
  const seen = [];
  for (const e of enemies) {
    if (e.dead || e.spawning || e.info.prop) continue;
    const to = new THREE.Vector3(e.x, e.y + e.height * 0.62, e.z).sub(camera.position);
    const far = to.length();
    if (far > 40 || far < 0.5) continue;
    to.divideScalar(far);
    const facing = to.dot(sightDir);
    if (facing < 0.98 || firstSolid(camera.position, to, far + 1)?.object.userData.enemy !== e) continue;
    seen.push({ facing, dx: to.x * far, dy: to.y * far, dz: to.z * far });
  }
  return seen.sort((a, b) => b.facing - a.facing);
}
const enemyInReach = () => enemies.some((e) => !e.dead && !e.spawning && Math.hypot(e.x - player.pos.x, e.z - player.pos.z) < 2.6 + e.radius);

// Phones and tablets get on-screen controls. They never capture the mouse.
let touch = null;
function setupTouch() {
  if (!touchOnlyDevice((q) => !!(window.matchMedia && window.matchMedia(q).matches))) return;
  state.touch = true;
  document.body.classList.add('touch');
  touch = createTouch({
    root: document.querySelector('#touch-controls'), state, input, player, settings, lookScale, clamp,
    actions: {
      jump: () => tryJump(),
      reload: () => startReload(),
      use: () => tryInteract(),
      next: () => cycleWeapon(1),
      bomb: () => throwBomb(),
      strike: () => meleeStrike(),
      dash: () => useBootDash(),
      power: () => useRelic(),
      aim: () => { input.mouseAim = !input.mouseAim; },
      bag: () => openInventory(),
      pause: () => openPause(),
    },
    onTarget: crosshairOnEnemy,
    nearTargets: enemiesInSight,
    autoButton: document.querySelector('#btn-auto-fire'),
    leftHanded: () => !!readStorage(ACCESS_KEY, null)?.leftHanded,
    ammo: () => { const w = activeWeapon(); return !w ? '' : w.infinite ? '∞' : w.mag; },
    available: {
      use: () => !!state.nearestPickup,
      dash: () => state.prep || (!!player.gear.boots && player.dash.cooldown <= 0),
      power: () => state.prep || (!!player.gear.sigil && player.relic.cooldown <= 0 && state.clock.active),
      next: () => ownedCount() > 1,
      bomb: () => player.bombCooldown <= 0 && (state.prep || state.waveInProgress),
      strike: enemyInReach,
      // In a fight only when it is running low; in the safe room whenever a shot is missing.
      reload: () => { const w = activeWeapon(); return !!w && !w.infinite && !player.reloading && w.reserve > 0 && w.mag < w.stats.mag * (state.prep ? 1 : 0.4); },
      bag: () => state.prep,
    },
  });
}

function showTouchNote() {
  if (!els.touchNote) return;
  const touchOnly = touchOnlyDevice((q) => !!(window.matchMedia && window.matchMedia(q).matches));
  els.touchNote.classList.toggle('hidden', !touchOnly);
  els.menu.classList.toggle('touch-only', touchOnly);
}

// After the title screen is ready, start cloud sign-in in idle time so the Firebase
// files do not hold up the first visit. Enemy models are built when a floor loads.
function afterTitle() {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 120));
  idle(() => initAccount(), { timeout: 400 });
  // Automated browsers draw in software and would always be marked slow.
  if (!navigator.webdriver && !/HeadlessChrome/.test(navigator.userAgent)) autoQuality.quietCheck();
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
function boot() {
  if (els.menuVersion) els.menuVersion.textContent = `v${APP_VERSION}`;
  camera.fov = 66;
  camera.updateProjectionMatrix();
  loadMenuFloor();
  els.hudWaveTotal.textContent = '∞';
  refreshMenuLootCards();
  refreshRecordUI();
  refreshDailyUI();
  resume.refreshButton();
  refreshTrainingButton();
  syncSettingsUI(false);
  renderKeybinds();
  tutorial.refreshSkipButton();
  setupTouch();
  showTouchNote();
  registerEvents();
  applySeedLink();
  whatsNew.showIfNeeded();
  lastTime = performance.now();
  requestAnimationFrame(animate);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => { els.loading.classList.add('hidden'); afterTitle(); });
  });
}

boot();
// Installable app: the production build registers its service worker for offline play.
function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    watchForUpdate({
      sw: navigator.serviceWorker,
      register: navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }),
      onReady: () => updateNotice.markReady(),
    });
  });
}
registerServiceWorker();
gameStarted(() => { openPause(); audio.suspend(); });

