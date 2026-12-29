// The "something broke" screens. These break the game on purpose.
export default async function crash({ page, send, sessionId, until, gameSeconds, key, check }) {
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
  const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: 'HTMLCanvasElement.prototype.getContext = () => null;' }, sessionId);
  await send('Page.reload', {}, sessionId);
  await until(() => !window.__game && !!document.querySelector('#crash'), 'the start-up message');
  check('a browser without 3D graphics is told why', await crashTitle() === 'THE GAME COULD NOT START');
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier }, sessionId);
}
