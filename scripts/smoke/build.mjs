// The built game, as players get it. Needs `npm run build` first. It has no
// testing hooks, so this area only uses the screen, the mouse and the keyboard.
import { existsSync } from 'node:fs';

export const production = true;

export const skip = () => (existsSync(new URL('../../dist/index.html', import.meta.url)) ? '' : 'no dist folder, run `npm run build` first');

// The title screen is ready only after the game script has booted. Waiting for #btn-start
// alone can pass while the page is still loading, before Start does anything.
const titleReady = () => !!document.querySelector('#btn-start')
  && !!document.querySelector('#loading.hidden')
  && document.querySelector('#menu-version')?.textContent.trim() !== '—';

// Count the colours in the 3D view, read just after the game has drawn a frame.
const colours = () => new Promise((done) => requestAnimationFrame(() => {
  const copy = document.createElement('canvas');
  copy.width = 64; copy.height = 36;
  const ctx = copy.getContext('2d');
  ctx.drawImage(document.querySelector('#game-canvas'), 0, 0, 64, 36);
  const { data } = ctx.getImageData(0, 0, 64, 36);
  const seen = new Set();
  for (let i = 0; i < data.length; i += 4) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
  done(seen.size);
}));

export default async function build({ page, send, sessionId, until, sleep, key, check, errors }) {
  await until(titleReady, 'the built game to load');
  check('the built game has no testing hooks', await page(() => !window.__game));
  await page(() => document.querySelector('#btn-start').click());
  await until(() => document.querySelector('#menu').classList.contains('hidden'), 'a run to start in the built game');
  await sleep(1000);
  const drawn = await page(colours);
  check('the built game draws the world', drawn > 20, `${drawn} colours`);

  // Walk and shoot, then pause.
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w' }, sessionId);
  await page(() => document.body.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true })));
  await sleep(1000);
  await page(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true })));
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w' }, sessionId);
  await key('KeyP', 'p');
  await until(() => !document.querySelector('#pause').classList.contains('hidden'), 'the pause screen', 20);
  check('the built game walks, shoots and pauses', errors.length === 0 && await page(() => !document.querySelector('#crash:not(.hidden)')), errors[0]);

  // Installable app: manifest, service worker and a cold start with the network off.
  const manifestLink = await page(() => {
    const link = document.querySelector('link[rel="manifest"]');
    return { href: link ? link.getAttribute('href') : '', touch: !!document.querySelector('link[rel="apple-touch-icon"]') };
  });
  const manifest = await page(async () => {
    const res = await fetch(document.querySelector('link[rel="manifest"]').href);
    const data = await res.json();
    return { ok: res.ok, name: data.name, display: data.display, start: data.start_url, icons: (data.icons || []).map((i) => i.sizes) };
  });
  check('the built game links a web app manifest with icons', manifestLink.href.includes('manifest.webmanifest') && manifestLink.touch && manifest.ok && manifest.name === 'DUST & BONE' && manifest.display === 'standalone' && manifest.start === '/1st-Person/' && manifest.icons.includes('192x192') && manifest.icons.includes('512x512'), JSON.stringify({ manifestLink, manifest }));
  const swReady = await page(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false, why: 'no service worker' };
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((resolve) => setTimeout(() => resolve(null), 20000))]);
    return { ok: !!reg && !!reg.active, scope: reg ? reg.scope : '' };
  });
  check('the built game registers a service worker', swReady.ok && swReady.scope.endsWith('/1st-Person/'), JSON.stringify(swReady));
  await until(() => !!navigator.serviceWorker.controller, 'the service worker to control the page', 20);
  await send('Network.enable', {}, sessionId);
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }, sessionId);
  await send('Page.reload', {}, sessionId);
  await sleep(500);
  await until(titleReady, 'the offline title screen', 30);
  await page(() => document.querySelector('#btn-start').click());
  await until(() => document.querySelector('#menu').classList.contains('hidden'), 'a run to start offline', 20);
  check('the cached game loads offline and starts a run', await page(() => !document.querySelector('#crash:not(.hidden)')));
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, sessionId);

  // The graphics test room is its own page, and visiting it must not replace the cached game.
  await page(() => document.querySelector('#btn-showroom').click());
  await until(() => !!document.querySelector('#fps') && !document.querySelector('#loading'), 'the graphics test room', 90);
  check('the graphics test room opens from the title screen', errors.length === 0, errors[0]);
  await page(() => { location.href = './'; });
  await until(titleReady, 'the game again after the test room', 30);
  check('the game page still loads after the test room', await page(() => !document.querySelector('#fps')));
}
