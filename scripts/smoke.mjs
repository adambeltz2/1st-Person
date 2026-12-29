// Browser smoke test: starts the dev server and a headless Chrome, plays a few
// scripted moments and fails on any page error. Run with `npm run smoke`.
// It talks to Chrome over the DevTools protocol, so it needs no extra packages.
// Set CHROME_BIN if Chrome or Chromium is not found on its own.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const chromePath = [process.env.CHROME_BIN, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/opt/pw-browsers/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find((p) => p && existsSync(p));
if (!chromePath) { console.error('No Chrome found. Set CHROME_BIN to its path.'); process.exit(1); }

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];

const profile = mkdtempSync(join(tmpdir(), 'smoke-'));
const chrome = spawn(chromePath, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=480,270', 'about:blank'],
{ stdio: ['ignore', 'ignore', 'pipe'] });

async function stop() {
  const exited = new Promise((r) => chrome.once('exit', r));
  if (chrome.exitCode === null) { chrome.kill(); await exited; }
  await server.close();
  // Chrome's helper processes can still be writing for a moment. A leftover
  // temporary folder must not fail a run that passed.
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (err) { /* ignore */ }
}

const endpoint = await new Promise((resolve, reject) => {
  let log = '';
  const timer = setTimeout(() => reject(new Error(`Chrome did not start:\n${log}`)), 30000);
  chrome.stderr.on('data', (d) => {
    log += d;
    const m = log.match(/DevTools listening on (ws:\S+)/);
    if (m) { clearTimeout(timer); resolve(m[1]); }
  });
});

const socket = new WebSocket(endpoint);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
const pending = new Map();
const errors = [];
let nextId = 1;
socket.onmessage = ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    errors.push(d.exception?.description || d.text);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  }
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params, sessionId }));
});

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Runtime.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
const startUrl = new URL(url);
startUrl.searchParams.set('seed', 'SMOKE LINK');
await send('Page.navigate', { url: startUrl.href }, sessionId);

// Run a function in the page and return its value.
async function page(fn, arg) {
  const res = await send('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(arg ?? null)})`, returnByValue: true, awaitPromise: true, userGesture: true }, sessionId);
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Game time runs slower than real time here, so wait on state, never on a fixed delay.
async function until(fn, what, seconds = 120) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await page(fn).catch(() => false)) return;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${what}`);
}
const gameSeconds = async (s) => {
  const t = await page(() => window.__game.state.time);
  await page((goal) => { window.__goal = goal; }, t + s);
  await until(() => window.__game.state.time >= window.__goal || window.__game.state.mode !== 'playing', `${s}s of game time`);
};
const key = async (code, k) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k }, sessionId);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k }, sessionId);
};

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : ` — ${detail}`}`);
  if (!ok) failures++;
}

// Put a still, harmless enemy somewhere.
const helpers = () => {
  window.__still = (kind, x, z) => {
    const e = window.__game.spawnEnemy(kind, x, z);
    Object.assign(e, { spawning: false, state: 'active', speed: 0, attackCooldown: 999 });
    e.group.scale.setScalar(1);
    return e;
  };
  window.__quiet = () => {
    const g = window.__game;
    g.state.floorSpawns = [];
    g.state.layout.waves = null;
    g.player.hp = g.player.maxHp = 100;
    g.player.shield = 0;
  };
};

try {
  await until(() => !!window.__game, 'the game to load');
  const linked = await page(() => ({ seed: document.querySelector('#seed-input').value, active: document.activeElement?.id }));
  check('a seed link fills the seed field and focuses Start', linked.seed === 'SMOKE LINK' && linked.active === 'btn-start', JSON.stringify(linked));
  await page(helpers);
  await page(() => document.querySelector('#btn-start').click());
  await until(() => window.__game.state.mode === 'playing', 'a run to start');
  check('a run starts', true);

  // First-run tips: the first tip shows, and Skip tutorial turns tips off for good.
  await until(() => !document.querySelector('#tutorial-card').classList.contains('hidden'), 'the first tutorial tip', 10);
  const firstTip = await page(() => ({
    title: document.querySelector('#tut-title').textContent,
    keys: [...document.querySelectorAll('#tut-keys kbd')].map((k) => k.textContent),
  }));
  check('a new player sees the first tutorial tip', firstTip.title === 'MOVE' && firstTip.keys.includes('W A S D'), JSON.stringify(firstTip));
  await key('KeyP', 'p');
  const skipOffered = await page(() => window.__game.state.mode === 'paused' && !document.querySelector('#btn-tutorial-skip').classList.contains('hidden'));
  check('the pause screen offers to skip the tutorial', skipOffered);
  await page(() => document.querySelector('#btn-tutorial-skip').click());
  const skipped = await page(() => ({
    hidden: document.querySelector('#tutorial-card').classList.contains('hidden'),
    skipHidden: document.querySelector('#btn-tutorial-skip').classList.contains('hidden'),
    cloud: window.__game.localSaveData().settings.tutorialDone,
    stored: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}').tutorialDone,
    mode: window.__game.state.mode,
  }));
  check('Skip tutorial turns tips off and saves the choice', skipped.hidden && skipped.skipHidden && skipped.cloud === true && skipped.stored === true && skipped.mode === 'paused', JSON.stringify(skipped));
  await key('Escape', 'Escape');
  await until(() => window.__game.state.mode === 'playing', 'the game to resume after skipping tips');

  // Melee: hits what is in front, not what is behind.
  await page(() => {
    const g = window.__game; window.__quiet();
    const fx = -Math.sin(g.player.yaw), fz = -Math.cos(g.player.yaw), p = g.player.pos;
    window.__front = window.__still('stalker', p.x + fx * 1.8, p.z + fz * 1.8);
    window.__back = window.__still('stalker', p.x - fx * 1.8, p.z - fz * 1.8);
  });
  await key('KeyV', 'v');
  const melee = await page(() => [window.__front.hp < window.__front.maxHp, window.__back.hp === window.__back.maxHp]);
  check('a strike hits in front only', melee[0] && melee[1], JSON.stringify(melee));

  // A bomb thrown at a pillar stays on this side of it, and its blast does not reach past.
  const found = await page(() => {
    const g = window.__game;
    for (let seed = 1; seed < 200; seed++) {
      g.beginFloor(2, seed);
      const L = g.state.layout;
      for (const pl of L.pillars) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ok = [3, -2.4].every((d) => L.floorAt(...L.cellOf(pl.x + dx * d, pl.z + dz * d)));
        if (!ok) continue;
        window.__quiet();
        g.player.pos.set(pl.x + dx * 3, 0, pl.z + dz * 3);
        g.player.yaw = Math.atan2(dx, dz);
        g.player.pitch = 0;
        window.__behind = window.__still('husk', pl.x - dx * 2.4, pl.z - dz * 2.4);
        window.__side = () => g.bombs.every((b) => (b.mesh.position.x - pl.x) * dx + (b.mesh.position.z - pl.z) * dz > 0);
        return true;
      }
    }
    return false;
  });
  check('a floor with a pillar exists', found);
  await gameSeconds(0.3);
  await page(() => {
    window.__passed = false;
    window.__game.throwBomb();
    window.__thrown = window.__game.bombs.length;
    (function watch() { if (!window.__side()) window.__passed = true; if (window.__game.bombs.length) requestAnimationFrame(watch); })();
  });
  await until(() => window.__game.bombs.length === 0, 'the bomb to go off');
  const pillar = await page(() => ({ thrown: window.__thrown, passed: window.__passed, hp: window.__behind.hp, max: window.__behind.maxHp }));
  check('a bomb does not pass through a pillar', pillar.thrown === 1 && !pillar.passed, JSON.stringify(pillar));
  check('a blast does not reach behind a pillar', pillar.hp === pillar.max, JSON.stringify(pillar));

  // A lit Powder Penitent goes off.
  await page(() => {
    const g = window.__game; g.beginFloor(1, 1); window.__quiet();
    // Its random drops can land on the player and heal the blast away.
    // Hold pickups until the check so only the blast changes health.
    window.__oldPickups = new Set(g.pickups);
    window.__pickupReach = g.player.gearMods.pickup;
    g.player.gearMods.pickup = -100;
    const fx = -Math.sin(g.player.yaw), fz = -Math.cos(g.player.yaw), p = g.player.pos;
    window.__keg = window.__still('bomber', p.x + fx * 2.2, p.z + fz * 2.2);
    window.__still('husk', p.x + 30, p.z + 30);
  });
  await until(() => window.__keg.dead, 'the keg to blow');
  const popped = await page(() => {
    const g = window.__game;
    const hurt = g.player.hp < 100;
    // Let pickups work again and clear the loot dropped by the kill.
    g.player.gearMods.pickup = window.__pickupReach;
    for (const p of g.pickups.filter((q) => !window.__oldPickups.has(q))) {
      g.pickups.splice(g.pickups.indexOf(p), 1);
      g.scene.remove(p.group);
    }
    return hurt;
  });
  check('a Powder Penitent explodes and hurts', popped);

  // Run several floors, including champion floors, with enemies awake.
  for (const [depth, seed] of [[3, 3], [4, 2], [5, 12], [8, 5], [10, 4]]) {
    await page(([d, s]) => {
      const g = window.__game;
      g.beginFloor(d, s);
      g.player.hp = g.player.maxHp = 100000;
      g.wakeRoom(1);
      g.wakeRoom(2);
    }, [depth, seed]);
    await gameSeconds(0.5);
    await page(() => window.__game.killAll());
    await gameSeconds(0.2);
    check(`floor ${depth} seed ${seed} runs`, errors.length === 0, errors[0]);
  }

  // Nothing in the prep room can hurt you.
  await page(() => {
    const g = window.__game;
    g.beginFloor(1, 1);
    g.enterPrep();
    g.player.hp = 1;
    g.player.shield = 0;
    g.player.pitch = -1.45;
  });
  await gameSeconds(0.3); // the camera has to look down before the throw
  await page(() => window.__game.throwBomb());
  await gameSeconds(2);
  const prep = await page(() => ({ mode: window.__game.state.mode, hp: window.__game.player.hp, bombs: window.__game.bombs.length }));
  check('no bomb in the prep room', prep.mode === 'playing' && prep.hp === 1 && prep.bombs === 0, JSON.stringify(prep));

  // Keyboard, mouse and controller.
  await page(() => { window.__game.beginFloor(1, 1); window.__quiet(); window.__still('husk', 60, 60); window.__from = window.__game.player.pos.clone(); });
  const hold = (type, code, k) => send('Input.dispatchKeyEvent', { type, code, key: k }, sessionId);
  await hold('keyDown', 'KeyW', 'w');
  await gameSeconds(0.4);
  await hold('keyUp', 'KeyW', 'w');
  check('W walks', await page(() => window.__game.player.pos.distanceTo(window.__from) > 0.3));
  await key('KeyP', 'p');
  check('P pauses', await page(() => window.__game.state.mode === 'paused'));
  await page(() => document.querySelector('#keybind-grid button[data-action="jump"]').click());
  await key('Escape', 'Escape');
  const captureCancel = await page(() => ({ mode: window.__game.state.mode, label: document.querySelector('#keybind-grid button[data-action="jump"]').textContent }));
  check('Esc cancels a key change and keeps the pause screen', captureCancel.mode === 'paused' && captureCancel.label === 'SPACE', JSON.stringify(captureCancel));
  await page(() => document.querySelector('#keybind-grid button[data-action="jump"]').click());
  await key('KeyJ', 'j');
  const rebound = await page(() => ({
    mode: window.__game.state.mode,
    button: document.querySelector('#keybind-grid button[data-action="jump"]').textContent,
    hud: document.querySelector('#kbm-mini [data-key="jump"]').textContent,
    manual: document.querySelector('#manual [data-key="jump"]').textContent,
    stored: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}').bindings?.jump,
    cloud: window.__game.localSaveData().settings.bindings.jump,
  }));
  check('a key can be changed and the hints follow it', rebound.mode === 'paused' && rebound.button === 'J' && rebound.hud === 'J' && rebound.manual === 'J' && rebound.stored === 'KeyJ' && rebound.cloud === 'KeyJ', JSON.stringify(rebound));
  await key('Escape', 'Escape');
  check('Esc resumes', await page(() => window.__game.state.mode === 'playing'));
  await gameSeconds(0.1);
  await key('Space', ' ');
  await gameSeconds(0.1);
  check('the old jump key stops working', await page(() => window.__game.player.grounded && window.__game.player.pos.y === 0));
  await key('KeyJ', 'j');
  await until(() => window.__game.player.pos.y > 0.02 || !window.__game.player.grounded, 'a jump with the new key', 20);
  check('the new key works in play', true);
  await key('KeyP', 'p');
  await page(() => document.querySelector('#btn-key-reset').click());
  const keyReset = await page(() => ({
    button: document.querySelector('#keybind-grid button[data-action="jump"]').textContent,
    hud: document.querySelector('#kbm-mini [data-key="jump"]').textContent,
    manual: document.querySelector('#manual [data-key="jump"]').textContent,
    stored: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}').bindings?.jump,
  }));
  check('Reset keys restores the defaults', keyReset.button === 'SPACE' && keyReset.hud === 'SPACE' && keyReset.manual === 'SPACE' && keyReset.stored === 'Space', JSON.stringify(keyReset));
  await key('Escape', 'Escape');
  await until(() => window.__game.state.mode === 'playing', 'the game to resume after resetting keys');
  await key('Tab', 'Tab');
  check('Tab opens the arsenal', await page(() => window.__game.state.mode === 'inventory'));
  await key('Escape', 'Escape');
  await until(() => window.__game.state.mode === 'playing', 'the arsenal to close');
  await gameSeconds(0.5);
  const mouse = (type, button) => page(([t, b]) => document.body.dispatchEvent(new MouseEvent(t, { button: b, bubbles: true })), [type, button]);
  await mouse('mousedown', 2);
  await gameSeconds(0.4);
  check('right mouse aims', await page(() => window.__game.player.aim > 0.5));
  await mouse('mouseup', 2);
  await gameSeconds(0.4);
  check('letting go stops aiming', await page(() => window.__game.player.aim < 0.5));

  // A stand-in controller: press a button for one moment.
  await page(() => {
    window.__pad = { id: 'Test pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  });
  // The game reads the pad once per frame, so wait for frames: a slow machine
  // can miss a button that is only held for a set time.
  const frames = () => page(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  const press = async (i) => {
    await frames();
    await page((n) => { window.__pad.buttons[n] = { pressed: true, value: 1 }; }, i);
    await frames();
    await page((n) => { window.__pad.buttons[n] = { pressed: false, value: 0 }; }, i);
    await frames();
  };
  await press(9); // START
  check('controller START pauses', await page(() => window.__game.state.mode === 'paused'));
  await press(9);
  await until(() => window.__game.state.mode === 'playing', 'the controller to resume');
  check('controller START resumes', true);
  await press(11); // R3
  await gameSeconds(0.4);
  check('controller R3 aims', await page(() => window.__game.player.aim > 0.5));
  await page(() => { navigator.getGamepads = () => []; });

  // Loot on the floor, the chest, the Ash Market and the end screen.
  await page(() => {
    const g = window.__game;
    g.beginFloor(1, 1); window.__quiet(); window.__still('husk', 60, 60);
    g.player.weapons[2] = g.player.weapons[3] = null;
    window.__guns = g.player.weapons.filter(Boolean).length;
    const drop = g.give({ legendary: false });
    Object.assign(drop, { x: g.player.pos.x, z: g.player.pos.z, y: 0, vx: 0, vz: 0, vy: 0, settled: true });
  });
  await until(() => window.__game.player.weapons.filter(Boolean).length > window.__guns, 'a gun to be picked up');
  check('walking over a gun picks it up', true);

  const chest = await page(() => {
    const g = window.__game;
    for (let seed = 1; seed < 100; seed++) {
      g.beginFloor(3, seed);
      const c = g.state.layout.chest;
      if (!c) continue;
      window.__quiet();
      window.__chestPos = { x: c.x, z: c.z };
      g.player.pos.set(c.x + 1.2, 0, c.z);
      return true;
    }
    return false;
  });
  await until(() => document.querySelector('#interact-prompt').textContent.includes('Cursed Chest'), 'the chest prompt');
  const chestSample = () => page(() => {
    const g = window.__game;
    const p0 = { x: g.player.pos.x, z: g.player.pos.z };
    g.player.pos.x = -999; g.player.pos.z = -999; // keep the player arrow off the mark
    g.drawMinimap(1);
    const pt = g.minimapPoint(window.__chestPos.x, window.__chestPos.z);
    const d = document.getElementById('minimap').getContext('2d').getImageData(Math.floor(pt.x), Math.floor(pt.y), 1, 1).data;
    g.player.pos.x = p0.x; g.player.pos.z = p0.z;
    return [d[0], d[1], d[2]];
  });
  const chestMark = await chestSample();
  await key('KeyE', 'e');
  check('a cursed chest opens', chest && await page(() => window.__game.enemies.length >= 3));
  const chestMarkAfter = await chestSample();
  check('the minimap marks the chest in purple until it opens', chestMark.join() === '192,75,255' && chestMarkAfter.join() !== '192,75,255', `${chestMark} -> ${chestMarkAfter}`);

  await page(() => { const g = window.__game; g.beginFloor(1, 1); g.enterPrep(); g.state.credits = 9999; g.openMarket(g.pickups.find((p) => p.kind === 'market')); });
  check('the Ash Market opens', await page(() => window.__game.state.mode === 'market'));
  await page(() => document.querySelector('#market-items button[data-item]:not([disabled])')?.click());
  check('the Ash Market sells', await page(() => window.__game.state.credits < 9999));
  await key('Escape', 'Escape');
  check('the Ash Market closes', await page(() => window.__game.state.mode === 'playing'));

  // The prep room bench lists spares, pays salvage and keeps worn gear and the held gun out.
  await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    g.enterPrep();
    g.state.credits = 50;
    g.player.bag.length = 0;
    g.player.weapons[1] = g.player.weapons[2] = g.player.weapons[3] = null;
    window.__benchGear = g.generateGear({ slot: 'mask', rarity: 'common', level: 1 });
    g.player.bag.push(window.__benchGear);
    g.openBench();
  });
  const benchOpen = await page(() => ({
    mode: window.__game.state.mode,
    shown: !document.getElementById('bench').classList.contains('hidden'),
    rows: [...document.querySelectorAll('#bench-items .bench-row .bench-name')].map((n) => n.textContent),
    button: document.querySelector('#bench-items [data-bench-salvage="gear:0"]')?.textContent || '',
    gearName: window.__benchGear.name,
  }));
  const benchRefund = Number((benchOpen.button.match(/\$(\d+)/) || [])[1] || 0);
  check('the bench lists only the spare gear with its salvage price', benchOpen.mode === 'bench' && benchOpen.shown && benchOpen.rows.length === 1 && benchOpen.rows[0] === benchOpen.gearName && benchRefund > 0 && benchOpen.button.startsWith('SALVAGE $'), JSON.stringify(benchOpen));
  await page(() => document.querySelector('#bench-items [data-bench-salvage="gear:0"]').click());
  const benchPaid = await page(() => ({
    credits: window.__game.state.credits,
    bag: window.__game.player.bag.length,
    rows: document.querySelectorAll('#bench-items .bench-row').length,
    empty: document.querySelector('#bench-items').textContent.includes('No spare gear'),
  }));
  check('salvaging a common spare pays its price and clears the row', benchPaid.credits === 50 + benchRefund && benchPaid.bag === 0 && benchPaid.rows === 0 && benchPaid.empty, JSON.stringify({ benchPaid, benchRefund }));
  await page(() => {
    const g = window.__game;
    g.player.bag.push(g.generateGear({ slot: 'mask', rarity: 'rare', level: 1 }));
    g.renderBench();
  });
  await page(() => document.querySelector('#bench-items [data-bench-salvage="gear:0"]').click());
  const benchConfirm = await page(() => ({
    text: document.querySelector('#bench-items [data-bench-salvage="gear:0"]')?.textContent || '',
    cancel: !!document.querySelector('#bench-items [data-bench-cancel]'),
    bag: window.__game.player.bag.length,
    credits: window.__game.state.credits,
  }));
  const rareRefund = Number((benchConfirm.text.match(/\$(\d+)/) || [])[1] || 0);
  check('rare bench gear asks to confirm before it pays', benchConfirm.text.startsWith('CONFIRM SALVAGE $') && benchConfirm.cancel && benchConfirm.bag === 1 && benchConfirm.credits === 50 + benchRefund && rareRefund > 0, JSON.stringify(benchConfirm));
  await page(() => document.querySelector('#bench-items [data-bench-salvage="gear:0"]').click());
  const benchDone = await page(() => ({ bag: window.__game.player.bag.length, credits: window.__game.state.credits }));
  check('confirming the salvage pays the rare price', benchDone.bag === 0 && benchDone.credits === 50 + benchRefund + rareRefund, JSON.stringify({ benchDone, rareRefund }));
  await key('Escape', 'Escape');
  check('Esc closes the bench', await page(() => window.__game.state.mode === 'playing' && document.getElementById('bench').classList.contains('hidden')));

  // The minimap marks the seen bench, market and gear, and drops each mark when it is gone.
  const mapMarks = await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    g.enterPrep();
    const ctx = document.getElementById('minimap').getContext('2d');
    const p0 = { x: g.player.pos.x, z: g.player.pos.z };
    const enemies0 = g.enemies.splice(0, g.enemies.length);
    g.player.pos.x = -999; g.player.pos.z = -999; // keep the player arrow off the marks
    const sample = (x, z) => {
      g.drawMinimap(1);
      const p = g.minimapPoint(x, z);
      const d = ctx.getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const bench = g.pickups.find((p) => p.kind === 'bench');
    const market = g.pickups.find((p) => p.kind === 'market');
    const out = { bench: sample(bench.x, bench.z), market: sample(market.x, market.z) };
    market.sold = new Set(market.stock.map((item) => item.id));
    out.marketSold = sample(market.x, market.z);
    const gear = g.generateGear({ slot: 'mask', rarity: 'rare', level: 1 });
    const drop = g.spawnGearPickup(gear, bench.x - 2.2, bench.z, { arc: false, silent: true });
    out.gear = sample(drop.x, drop.z);
    g.pickupGear(drop);
    out.gearTaken = sample(drop.x, drop.z);
    g.player.pos.x = p0.x; g.player.pos.z = p0.z;
    g.enemies.push(...enemies0);
    return out;
  });
  // The coin's centre is a dark gold dot over gold, so allow a blend from pixel rounding.
  const coinShade = (rgb) => rgb[2] < rgb[1] && rgb[1] < rgb[0] && rgb[0] >= 95 && rgb[0] <= 175 && rgb[1] <= 120 && rgb[2] <= 50;
  check('the minimap marks the bench as a gold square and the market as a gold coin', mapMarks.bench.join() === '255,194,74' && coinShade(mapMarks.market), JSON.stringify(mapMarks));
  check('the market and gear marks vanish when the stall sells out or the gear is taken', mapMarks.marketSold.join() !== '255,194,74' && !coinShade(mapMarks.marketSold) && mapMarks.gear.join() === '66,184,255' && mapMarks.gearTaken.join() !== '66,184,255', JSON.stringify(mapMarks));

  await page(() => window.__game.die());
  check('dying shows the run stats', await page(() => window.__game.state.mode === 'dead' && document.querySelector('#death-stats').children.length >= 8));
  await page(() => {
    window.__smokeClip = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__smokeClip = t; return Promise.resolve(); } } });
  });
  await page(() => document.querySelector('#death .btn-seed-link').click());
  await sleep(50);
  const seedLink = await page(() => ({ clip: window.__smokeClip, label: document.querySelector('#death .btn-seed-link').textContent }));
  check('the end screen copies a seed link', seedLink.clip.endsWith('?seed=SMOKE+LINK') && seedLink.label === 'LINK COPIED', JSON.stringify(seedLink));
  await sleep(1200); // results screens ignore input for a moment
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'playing', 'a new run after dying');
  check('Enter starts again', true);

  // The music calms down on a results screen and drops in volume while paused.
  await page(() => { const g = window.__game; g.restartRun(); g.spawnAt('stalker', 12); });
  await until(() => window.__game.audio.mood === 'fight', 'the fight track');
  await page(() => window.__game.openPause());
  await until(() => window.__game.audio.musicDuck < 1, 'the music to turn down');
  check('pausing turns the music down', true);
  await page(() => window.__game.resumeGame());
  await until(() => window.__game.audio.musicDuck === 1, 'the music to come back');
  await page(() => window.__game.die());
  await until(() => window.__game.audio.mood === 'calm', 'the calm track');
  check('the death screen plays the calm track', true);
  await page(() => window.__game.restartRun());

  // Becoming champion: the story comes before the results, and keys turn its pages.
  const story = await page(() => {
    const g = window.__game;
    localStorage.removeItem('dust-and-bone-champion-v1');
    g.resetRun();
    g.showVictory();
    const shown = (sel) => document.querySelector(sel).getClientRects().length > 0;
    const first = { story: shown('#story'), results: shown('#victory-stats'), saved: !!localStorage.getItem('dust-and-bone-champion-v1') };
    g.continueEndless(); // a key press during the story only turns the page
    const after = { mode: g.state.mode, dots: document.querySelector('#story-dots').textContent };
    for (let i = 0; i < 3; i++) document.querySelector('#btn-story-next').click();
    return { first, after, done: { story: shown('#story'), results: shown('#victory-stats') } };
  });
  check('beating The Pulpit tells the champion story before the results', story.first.story && !story.first.results && story.first.saved && story.after.mode === 'victory' && story.after.dots === '◇ ◆ ◇ ◇' && !story.done.story && story.done.results, JSON.stringify(story));
  await page(() => window.__game.quitToTitle());
  check('the title screen remembers the champion', await page(() => document.querySelector('#champion-note').textContent.includes('CHAMPION')));
  await page(() => window.__game.startGame());
  await until(() => window.__game.state.mode === 'playing', 'a run after the champion story');

  // Echoes: a finished run leaves its best gun behind, and beating the echo wins it back.
  const left = await page(() => {
    const g = window.__game;
    localStorage.removeItem('dust-and-bone-echoes-v1');
    g.restartRun();
    g.beginFloor(2, 7);
    g.state.run.kills = 9;
    const gun = g.player.weapons[0].name;
    g.die();
    return { gun, list: g.echoes.list().map((e) => [e.depth, e.gun.name]), line: document.querySelector('#death-line').textContent };
  });
  check('a finished run leaves an echo with its best gun', left.list.length === 1 && left.list[0][0] === 2 && left.list[0][1] === left.gun && left.line.includes(left.gun), JSON.stringify(left));
  const reclaim = await page(() => {
    const g = window.__game;
    g.restartRun();
    g.beginFloor(2, 8);
    const remains = g.pickups.find((p) => p.kind === 'echo');
    if (!remains) return { found: false };
    g.state.nearestPickup = remains;
    g.tryInteract();
    const shade = g.enemies.find((e) => e.kind === 'shade');
    if (!shade) return { found: true };
    g.killEnemy(shade); // it is still rising, so shots would not land yet
    const gun = g.pickups.some((p) => p.kind === 'weapon' && p.weapon.name === remains.gun.name);
    g.enterPrep();
    return { found: true, woke: true, gun, left: g.echoes.list().length };
  });
  check('waking and beating your echo gives the gun back once', reclaim.woke && reclaim.gun && reclaim.left === 0, JSON.stringify(reclaim));
  await page(() => { localStorage.removeItem('dust-and-bone-echoes-v1'); window.__game.resetRun(); }); // leaves the prep room

  // Reloading moves the gun's own parts and puts them back when it ends.
  await page(() => { window.__game.killAll(); window.__game.beginFloor(1, 3); window.__game.player.hp = window.__game.player.maxHp = 100000; });
  for (const type of ['pistol', 'smg', 'rifle', 'shotgun', 'sniper']) {
    const moved = await page((kind) => window.__game.reloadMotion(kind), type);
    check(`the ${type} reload animates and comes to rest`, moved.mid > 0.05 && moved.end < 0.001, JSON.stringify(moved));
  }
  const fullReload = await page(() => window.__game.reloadMotion('pistol'));
  const calmReload = await page(() => window.__game.reloadMotion('pistol', true));
  check('the reduce-motion reload only dips and comes to rest', calmReload.mid > 0.01 && calmReload.mid < fullReload.mid / 3 && calmReload.end < 0.001, JSON.stringify({ calmReload, fullReload }));
  const reloadCue = await page(async () => {
    const g = window.__game;
    const w = g.activeWeapon;
    if (!w || w.infinite) return { error: 'no finite gun' };
    const cue = document.querySelector('#reload-cue');
    const waitFor = async (ok) => {
      const end = performance.now() + 5000;
      while (performance.now() < end) {
        if (ok()) return true;
        await new Promise((done) => requestAnimationFrame(done));
      }
      return false;
    };
    w.mag = 1; w.reserve = 5;
    g.startReload();
    const shown = await waitFor(() => g.player.reloading && !cue.classList.contains('hidden'));
    g.player.reloadTimer = g.player.reloadTotal;
    const hidden = await waitFor(() => !g.player.reloading && cue.classList.contains('hidden'));
    return { shown, hidden };
  });
  check('the RELOADING note shows during a reload and hides after it', reloadCue.shown && reloadCue.hidden, JSON.stringify(reloadCue));

  // Both champions turn up on their floors and can be beaten.
  for (const [depth, kind, name] of [[5, 'tyrant', 'BELL TYRANT'], [10, 'pulpit', 'THE PULPIT']]) {
    await page((d) => { window.__game.killAll(); window.__game.beginFloor(d, 3); window.__game.player.hp = window.__game.player.maxHp = 100000; }, depth);
    await page((k) => { window.__boss = k; }, kind);
    await until(() => window.__game.enemies.some((e) => e.kind === window.__boss && !e.spawning && !e.dead), `the ${name}`);
    check(`depth ${depth} brings ${name}`, await page(() => document.querySelector('#boss-name').textContent) === name);
    // Clear the adds, park the boss and stand in front of it.
    await page(() => {
      const g = window.__game, e = g.enemies.find((x) => x.kind === window.__boss);
      g.state.pit.queue.length = 0;
      for (const o of g.enemies) if (o !== e) { o.x = o.z = 500; o.speed = 0; o.attackCooldown = 999; }
      window.__e = e;
      window.__at = { x: e.x, z: e.z };
      e.speed = 0; e.attackCooldown = 999; e.chargeCooldown = 999;
      g.player.pos.set(e.x, 0, e.z + 6); g.player.yaw = 0;
      e.group.rotation.y = 0;
    });
    const hurt = () => page(() => { const p = window.__game.player; return p.maxHp - p.hp; });
    const heal = () => page(() => { const p = window.__game.player; p.hp = p.maxHp; p.shield = 0; });
    if (kind === 'tyrant') {
      for (const [label, height, hit] of [['the bell sweep hits a grounded player', 0, true], ['a jump clears the bell sweep', 1, false]]) {
        await heal();
        // Held in the air (or on the ground) while the swing comes round.
        await page((h) => {
          const g = window.__game, e = window.__e;
          window.__hold = setInterval(() => { g.player.pos.y = h; g.player.vel.y = 0; g.player.grounded = h === 0; g.player.shield = 0; }, 5);
          e.attacking = true; e.attack = { type: 'sweep', t: 0.6, duration: 1.45, strikeAt: 0.7, radius: 7.5, cooldown: 999, hitDone: false };
        }, height);
        await until(() => window.__e.attack === null || window.__e.attack.hitDone, 'the sweep');
        await page(() => clearInterval(window.__hold));
        check(label, (await hurt() > 0) === hit, String(await hurt()));
      }
      await page(() => { const e = window.__e; window.__game.applyDamage(e, e.hp - Math.floor(e.maxHp * 0.6), {}); });
      await until(() => window.__e.attack?.type === 'toll', 'the toll');
      check('the Bell Tyrant tolls as it weakens, and calls Stalkers', await page(() => window.__game.enemies.filter((o) => o.kind === 'stalker' && o.x < 400).length >= 2));
    } else {
      const giant = await page(() => window.__e.hp);
      await page(() => { const e = window.__e; window.__game.applyDamage(e, e.preacher.maxHp * 0.5, { preacher: true }); });
      check('the preacher has his own health', await page((hp) => window.__e.hp === hp && window.__e.preacher.hp < window.__e.preacher.maxHp, giant));
      await page(() => window.__game.applyDamage(window.__e, 1e7, { preacher: true }));
      check('killing the preacher sends the giant berserk', await page(() => window.__e.berserk === true && !window.__e.dead));
      // Charge at a wall: face away from the player and run until something stops it.
      await page(() => { const e = window.__e; e.attacking = false; e.attack = null; e.attackCooldown = 999; e.charge = { phase: 'run', t: 30, dx: 0, dz: -1, hit: true }; });
      await until(() => window.__e.charge?.phase === 'stall', 'the charge to hit something');
      check('a wall stuns the charging giant', true);
    }
    await page(() => { const g = window.__game, e = g.enemies.find((x) => x.kind === window.__boss); g.applyDamage(e, 1e7, { hitPoint: e.group.position.clone() }); });
    await gameSeconds(0.3);
    check(`${name} can be killed`, await page(() => !window.__game.enemies.some((e) => e.kind === window.__boss && !e.dead)));
  }

  await page(() => { window.__game.openPause(); window.__game.restartRun(); }); // clear the champions' loot away

  // Leaving the page and coming back carries the run on.
  const reload = async () => {
    await send('Page.reload', {}, sessionId);
    await sleep(300);
    await until(() => !!window.__game && window.__game.state.mode === 'menu', 'the game to reload');
    await page(helpers);
  };
  const resumeRun = async () => {
    await page(() => document.querySelector('#btn-continue').click());
    await until(() => window.__game.state.mode === 'playing', 'the saved run to start');
  };
  const carried = () => {
    const g = window.__game, p = g.player;
    return JSON.stringify([g.state.wave, g.state.prep, g.state.credits, p.level, g.state.run.kills,
      p.weapons.map((w) => w && [w.name, w.mag, w.reserve]), Object.values(p.gear).map((x) => x && x.name), p.bag.length, g.pickups.filter((x) => x.kind === 'weapon').map((x) => x.weapon.name)]);
  };
  await page(() => {
    const g = window.__game; g.beginFloor(1, 1); window.__quiet();
    g.equipGear('plating', g.generateGear({ slot: 'plating', rarity: 'rare', level: 3 }));
    g.state.credits = 123; g.state.run.kills = 7; g.player.level = 4;
    g.beginFloor(3, 5); window.__quiet(); g.player.hp = 100;
  });
  const onFloor = await page(carried);
  await page(() => { window.__game.player.hp = 41; });
  await reload();
  check('the title screen offers to continue', await page(() => document.querySelector('#btn-continue').textContent === 'CONTINUE RUN · DEPTH 3' && !document.querySelector('#btn-continue').classList.contains('hidden')));
  const tipsAfterReload = await page(() => ({
    hidden: document.querySelector('#tutorial-card').classList.contains('hidden'),
    skipHidden: document.querySelector('#btn-tutorial-skip').classList.contains('hidden'),
    done: window.__game.localSaveData().settings.tutorialDone,
  }));
  check('skipped tutorial tips stay off after a reload', tipsAfterReload.hidden && tipsAfterReload.skipHidden && tipsAfterReload.done === true, JSON.stringify(tipsAfterReload));
  await resumeRun();
  check('a reload keeps the run', await page(carried) === onFloor, `${await page(carried)} was ${onFloor}`);
  check('a reload does not heal', await page(() => window.__game.player.hp === 41));

  await page(() => {
    const g = window.__game; window.__quiet(); g.give({ legendary: false });
    g.enterPrep(); g.state.credits = 999; g.openMarket(g.pickups.find((x) => x.kind === 'market'));
  });
  await page(() => document.querySelector('#market-items button[data-item]:not([disabled])').click());
  const inPrep = await page(carried);
  await reload();
  await resumeRun();
  check('a reload in the prep room keeps the loot and purchases', await page(carried) === inPrep, `${await page(carried)} was ${inPrep}`);

  await page(() => window.__game.die());
  await reload();
  check('dying deletes the saved run', await page(() => document.querySelector('#btn-continue').classList.contains('hidden')));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  // The "something broke" screen. These break the game on purpose, so they come last.
  await page(() => document.querySelector('#btn-start').click());
  await until(() => window.__game.state.mode === 'playing', 'a run for the crash checks');
  const crashTitle = () => page(() => { const s = document.querySelector('#crash:not(.hidden) h2'); return s ? s.textContent : ''; });
  await page(() => { window.__lose = window.__game.renderer.getContext().getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
  await until(() => !!document.querySelector('#crash:not(.hidden)'), 'the graphics message');
  check('losing the graphics shows a message and pauses', await crashTitle() === 'THE GRAPHICS STOPPED' && await page(() => window.__game.state.mode === 'paused'));
  await key('Escape', 'Escape');
  check('keys do nothing behind the message', await page(() => window.__game.state.mode === 'paused'));
  await page(() => window.__lose.restoreContext());
  await until(() => !document.querySelector('#crash:not(.hidden)'), 'the graphics to come back');
  await key('Escape', 'Escape');
  check('the run carries on when the graphics return', await page(() => window.__game.state.mode === 'playing'));
  await gameSeconds(0.3);

  await page(() => { window.__game.world.update = () => { throw new Error('smoke: broken frame'); }; });
  await until(() => !!document.querySelector('#crash:not(.hidden)'), 'the broken game message');
  check('a game that keeps failing shows a message', await crashTitle() === 'THE GAME STOPPED');

  // A browser with no 3D graphics.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'HTMLCanvasElement.prototype.getContext = () => null;' }, sessionId);
  await send('Page.reload', {}, sessionId);
  await until(() => !window.__game && !!document.querySelector('#crash'), 'the start-up message');
  check('a browser without 3D graphics is told why', await crashTitle() === 'THE GAME COULD NOT START');
} catch (err) {
  check('the script finishes', false, `${err.message}${errors.length ? ` | page: ${errors[0]}` : ''}`);
} finally {
  socket.close();
  await stop();
}
console.log(failures ? `smoke test failed: ${failures} problem(s)` : 'smoke test passed');
process.exit(failures ? 1 : 0);
