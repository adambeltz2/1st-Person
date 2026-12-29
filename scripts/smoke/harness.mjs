// Chrome, the dev server and the helpers every smoke area uses.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, preview } from 'vite';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Run inside the page.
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
  // Drawing every frame without a graphics card is most of the run time, and few
  // checks look at the picture. `__draw` draws one frame when a check wants it.
  const composer = window.__game.composer;
  if (!window.__draw) {
    window.__draw = composer.render.bind(composer);
    composer.render = () => {};
  }
};

export async function launch() {
  const chromePath = [process.env.CHROME_BIN, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/opt/pw-browsers/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find((p) => p && existsSync(p));
  if (!chromePath) { console.error('No Chrome found. Set CHROME_BIN to its path.'); process.exit(1); }

  const server = await createServer({ server: { port: 0, host: '127.0.0.1', forwardConsole: false }, logLevel: 'error' });
  await server.listen();
  let built = null;

  const profile = mkdtempSync(join(tmpdir(), 'smoke-'));
  const chrome = spawn(chromePath, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=480,270', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });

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
  const sessions = new Map(); // sessionId -> that tab's page errors
  const pending = new Map();
  let nextId = 1;
  socket.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    const errors = sessions.get(msg.sessionId);
    if (msg.id) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    } else if (errors && msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push(d.exception?.description || d.text);
    } else if (errors && msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
    }
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

  // A new tab in its own empty profile. The game starts loaded, on the title screen.
  async function open({ production = false, tips = false } = {}) {
    if (production) built ||= await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
    const url = new URL((production ? built : server).resolvedUrls.local[0]);
    url.searchParams.set('seed', 'SMOKE LINK');
    const { browserContextId } = await send('Target.createBrowserContext');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const errors = [];
    sessions.set(sessionId, errors);
    await send('Runtime.enable', {}, sessionId);
    await send('Page.enable', {}, sessionId);
    if (!tips) {
      const source = "if (!localStorage.getItem('dust-and-bone-settings-v1')) localStorage.setItem('dust-and-bone-settings-v1', JSON.stringify({ tutorialDone: true }));";
      await send('Page.addScriptToEvaluateOnNewDocument', { source }, sessionId);
    }
    await send('Page.navigate', { url: url.href }, sessionId);

    // Run a function in the page and return its value.
    async function page(fn, arg) {
      const res = await send('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(arg ?? null)})`, returnByValue: true, awaitPromise: true, userGesture: true }, sessionId);
      if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
      return res.result.value;
    }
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

    const load = async () => {
      await until(() => !!window.__game && window.__game.state.mode === 'menu', 'the game to load');
      await page(helpers);
    };
    const reload = async () => {
      await send('Page.reload', {}, sessionId);
      await sleep(300);
      await load();
    };
    const draw = () => page(() => window.__draw());
    const startRun = async () => {
      await page(() => document.querySelector('#btn-start').click());
      await until(() => window.__game.state.mode === 'playing', 'a run to start');
    };
    const close = async () => {
      sessions.delete(sessionId);
      await send('Target.disposeBrowserContext', { browserContextId });
    };
    if (!production) await load();
    return { page, send, sessionId, errors, sleep, until, gameSeconds, key, reload, draw, startRun, close };
  }

  async function close() {
    const exited = new Promise((r) => chrome.once('exit', r));
    socket.close();
    if (chrome.exitCode === null) { chrome.kill(); await exited; }
    await server.close();
    await built?.close();
    // Chrome's helper processes can still be writing for a moment. A leftover
    // temporary folder must not fail a run that passed.
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (err) { /* ignore */ }
  }

  return { open, close };
}
