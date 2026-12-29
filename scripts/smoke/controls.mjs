// Keyboard, changing keys, mouse aim and a stand-in controller.
export default async function controls({ page, send, sessionId, until, gameSeconds, key, check, startRun }) {
  await startRun();
  // Keyboard, mouse and controller.
  await page(() => { window.__game.beginFloor(1, 1); window.__quiet(); window.__still('husk', 60, 60); window.__from = window.__game.player.pos.clone(); });
  const hold = (type, code, k) => send('Input.dispatchKeyEvent', { type, code, key: k }, sessionId);
  await hold('keyDown', 'KeyW', 'w');
  await gameSeconds(0.4);
  await hold('keyUp', 'KeyW', 'w');
  check('W walks', await page(() => window.__game.player.pos.distanceTo(window.__from) > 0.3));
  await key('KeyP', 'p');
  check('P pauses', await page(() => window.__game.state.mode === 'paused'));
  const fullscreenButton = await page(() => {
    const b = document.getElementById('btn-fullscreen');
    const hint = document.getElementById('hint-fullscreen');
    const label = document.getElementById('fullscreen-label');
    const supported = !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
    return {
      exists: !!b && !!hint && !!label,
      supported,
      hidden: b?.classList.contains('hidden'), hintHidden: hint?.classList.contains('hidden'), labelHidden: label?.classList.contains('hidden'),
      text: b?.textContent, pressed: b?.getAttribute('aria-pressed'), hint: hint?.textContent || '',
    };
  });
  check('the pause screen has a fullscreen toggle with an F11 hint, hidden when unsupported', fullscreenButton.exists && fullscreenButton.hidden === !fullscreenButton.supported && fullscreenButton.hintHidden === !fullscreenButton.supported && fullscreenButton.labelHidden === !fullscreenButton.supported && fullscreenButton.text === 'OFF' && fullscreenButton.pressed === 'false' && fullscreenButton.hint.includes('F11'), JSON.stringify(fullscreenButton));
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
}
