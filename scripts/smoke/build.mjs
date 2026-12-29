// The built game, as players get it. Needs `npm run build` first. It has no
// testing hooks, so this area only uses the screen, the mouse and the keyboard.
import { existsSync } from 'node:fs';

export const production = true;

export const skip = () => (existsSync(new URL('../../dist/index.html', import.meta.url)) ? '' : 'no dist folder, run `npm run build` first');

// Count the colours in the 3D view, read just after the game has drawn a frame.
const colours = () => new Promise((done) => requestAnimationFrame(() => {
  const copy = document.createElement('canvas');
  copy.width = 64; copy.height = 36;
  const ctx = copy.getContext('2d');
  ctx.drawImage([...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0], 0, 0, 64, 36);
  const { data } = ctx.getImageData(0, 0, 64, 36);
  const seen = new Set();
  for (let i = 0; i < data.length; i += 4) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
  done(seen.size);
}));

export default async function build({ page, send, sessionId, until, sleep, key, check, errors }) {
  await until(() => !!document.querySelector('#btn-start') && document.querySelector('#loading')?.classList.contains('hidden') !== false, 'the built game to load');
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
}
