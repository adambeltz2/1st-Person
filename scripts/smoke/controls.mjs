// Keyboard, changing keys, mouse aim and a stand-in controller.
export default async function controls({ page, send, sessionId, until, gameSeconds, key, check, startRun, reload, sleep }) {
  await startRun();

  // The screen wake lock: held while playing, let go on pause, back on resume.
  await page(() => {
    window.__wake = { requests: 0, releases: 0, type: '' };
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: async (type) => {
          window.__wake.requests += 1;
          window.__wake.type = type;
          return { addEventListener() {}, release: async () => { window.__wake.releases += 1; } };
        },
      },
    });
    // Let go of any lock the real browser gave, then ask again through the stand-in.
    window.__game.wakeLock.hide();
    window.__game.wakeLock.sync();
  });
  await until(() => window.__wake.requests === 1, 'the screen wake lock request', 20);
  check('the screen wake lock is held while playing', await page(() => window.__wake.type === 'screen' && window.__game.wakeLock.held));
  await page(() => window.__game.openPause());
  await until(() => window.__wake.releases === 1 && !window.__game.wakeLock.held, 'the screen wake lock to let go on pause', 20);
  check('pausing lets the screen wake lock go', true);
  await page(() => window.__game.resumeGame());
  await until(() => window.__wake.requests === 2, 'the screen wake lock again after resume', 20);
  check('resuming asks for the screen wake lock again', await page(() => window.__game.wakeLock.held));

  // Keyboard, mouse and controller.
  await page(() => { window.__game.beginFloor(1, 1); window.__quiet(); window.__still('husk', 60, 60); window.__from = window.__game.player.pos.clone(); });
  const hold = (type, code, k) => send('Input.dispatchKeyEvent', { type, code, key: k }, sessionId);
  await hold('keyDown', 'KeyW', 'w');
  await gameSeconds(0.4);
  await hold('keyUp', 'KeyW', 'w');
  check('W walks', await page(() => window.__game.player.pos.distanceTo(window.__from) > 0.3));

  // Phone vibration: the VIBRATION switch turns it on, and it pulses on hurt and on kills.
  await page(() => {
    window.__buzz = [];
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => { window.__buzz.push(Array.isArray(p) ? [...p] : [p]); return true; } });
  });
  await page(() => { window.__game.openPause(); document.querySelector('#set-vibration').click(); });
  check('the VIBRATION switch turns on', await page(() => document.querySelector('#set-vibration').textContent === 'ON' && window.__game.localSaveData().settings.vibration === true));
  await page(() => window.__game.resumeGame());
  await page(() => window.__game.damagePlayer(5, 0, 0));
  check('phone vibration pulses when hurt', await page(() => window.__buzz.length === 1 && window.__buzz[0].length === 3), JSON.stringify(await page(() => window.__buzz)));
  await page(() => { const g = window.__game; const e = window.__still('stalker', g.player.pos.x + 30, g.player.pos.z + 30); g.killEnemy(e); });
  check('phone vibration pulses on a kill', await page(() => window.__buzz.length === 2 && window.__buzz[1].length === 1), JSON.stringify(await page(() => window.__buzz)));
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

  // Controller button remapping on the pause screen.
  await press(9); // START pauses
  await until(() => window.__game.state.mode === 'paused', 'pause for controller remap');
  await page(() => document.querySelector('#padbind-grid button[data-pad-action="melee"]').click());
  const padCapturing = await page(() => document.querySelector('#padbind-grid button[data-pad-action="melee"]').textContent);
  await press(1); // B cancels
  const padCancel = await page(() => ({ mode: window.__game.state.mode, label: document.querySelector('#padbind-grid button[data-pad-action="melee"]').textContent }));
  check('B cancels a controller button change and keeps the pause screen', padCapturing === 'PRESS A BUTTON' && padCancel.mode === 'paused' && padCancel.label === 'LB', JSON.stringify({ padCapturing, padCancel }));
  await page(() => document.querySelector('#padbind-grid button[data-pad-action="jump"]').click());
  await press(2); // X takes jump; A becomes reload
  const padRebound = await page(() => ({
    mode: window.__game.state.mode,
    button: document.querySelector('#padbind-grid button[data-pad-action="jump"]').textContent,
    pauseHint: document.querySelector('#pause [data-pad="jump"]').textContent,
    manual: document.querySelector('#manual [data-pad="jump"]').textContent,
    stored: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}').padBindings?.jump,
    cloud: window.__game.localSaveData().settings.padBindings.jump,
  }));
  check('a controller button can be changed and the hints follow it', padRebound.mode === 'paused' && padRebound.button === 'X' && padRebound.pauseHint === 'X' && padRebound.manual === 'X' && padRebound.stored === 2 && padRebound.cloud === 2, JSON.stringify(padRebound));
  await press(1); // B resumes
  await until(() => window.__game.state.mode === 'playing', 'the game to resume after a controller change');
  await press(0); // old jump button (A) now reloads
  await gameSeconds(0.1);
  check('the old controller jump button stops jumping', await page(() => window.__game.player.grounded && window.__game.player.pos.y === 0));
  await press(2); // new jump button (X)
  await until(() => window.__game.player.pos.y > 0.02 || !window.__game.player.grounded, 'a jump with the new controller button', 20);
  check('the new controller button works in play', true);

  // Move pause to LB, then use it in play and in the pause menu.
  await press(9);
  await until(() => window.__game.state.mode === 'paused', 'pause before moving the pause button');
  await page(() => document.querySelector('#padbind-grid button[data-pad-action="pause"]').click());
  await press(4); // LB takes pause; START becomes melee
  await press(1); // B resumes, not the old pause button
  await until(() => window.__game.state.mode === 'playing', 'resume with B after moving pause');
  await press(9); // old START no longer pauses
  await until(() => window.__game.state.mode === 'playing', 'a frame after the old pause button');
  await gameSeconds(0.1);
  check('the old controller pause button no longer pauses', await page(() => window.__game.state.mode === 'playing'));
  await press(4); // LB pauses from play
  await until(() => window.__game.state.mode === 'paused', 'pause with the new controller button');
  check('the new controller pause button works in play', true);
  await press(4); // LB resumes from the pause screen
  await until(() => window.__game.state.mode === 'playing', 'resume with the new controller pause button');
  check('the new controller pause button works in the pause menu', true);

  // The choice is saved across a page reload.
  await reload();
  const afterReload = await page(() => ({
    stored: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}').padBindings,
    cloud: window.__game.localSaveData().settings.padBindings,
  }));
  check('controller buttons stay changed after a reload', afterReload.stored?.jump === 2 && afterReload.stored?.pause === 4 && afterReload.cloud?.jump === 2 && afterReload.cloud?.pause === 4, JSON.stringify(afterReload));
  await page(() => {
    window.__pad = { id: 'Test pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  });
  await startRun();
  await press(4); // LB pauses with the saved layout
  await until(() => window.__game.state.mode === 'paused', 'pause with the saved controller button after reload');
  check('the saved controller button still works after a reload', true);
  await page(() => document.querySelector('#btn-pad-reset').click());
  const padReset = await page(() => ({
    jump: document.querySelector('#padbind-grid button[data-pad-action="jump"]').textContent,
    pause: document.querySelector('#padbind-grid button[data-pad-action="pause"]').textContent,
    stored: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}').padBindings,
  }));
  check('Reset controller restores the defaults', padReset.jump === 'A' && padReset.pause === 'START' && padReset.stored?.jump === 0 && padReset.stored?.pause === 9, JSON.stringify(padReset));
  await press(1); // B resumes after the pause-screen test
  await until(() => window.__game.state.mode === 'playing', 'resume before the sigil power check');
  await page(() => {
    const g = window.__game;
    g.beginFloor(2, 3);
    g.equipGear('sigil', g.generateGear({ slot: 'sigil', rarity: 'common', level: 1 }));
  });
  await frames();
  await press(13); // D-pad down
  const padRelic = await page(() => ({
    cooldown: window.__game.player.relic.cooldown,
    name: document.querySelector('#relic-name').textContent,
    hidden: document.querySelector('#relic-status').classList.contains('hidden'),
  }));
  check('controller D-pad down uses the sigil power', padRelic.cooldown > 0 && padRelic.name === 'HOLD THE BELL' && !padRelic.hidden, JSON.stringify(padRelic));
  await page(() => { navigator.getGamepads = () => []; });

  // Without mouse capture, a cursor resting at either side keeps turning that way.
  const turns = await page(async () => {
    const g = window.__game;
    g.resumeGame();
    const at = async (x) => {
      g.state.locked = false;
      g.state.pointerFallback = true;
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: 300 }));
      const before = g.player.yaw;
      await new Promise((done) => setTimeout(done, 600));
      return g.player.yaw - before;
    };
    return { right: await at(window.innerWidth - 1), middle: await at(window.innerWidth / 2), left: await at(0) };
  });
  check('a cursor at a screen edge keeps turning, both ways', turns.right < -0.05 && turns.left > 0.05 && Math.abs(turns.middle) < 0.001, JSON.stringify(turns));

  // A phone gets on-screen controls: the left stick walks and fire shoots.
  await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true }, sessionId);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 3 }, sessionId);
  await reload();
  await page(() => { document.querySelector('#seed-input').value = 'TOUCH'; document.querySelector('#btn-start').click(); });
  await until(() => window.__game.state.mode !== 'menu', 'a run on a phone');
  await page(() => { const g = window.__game; g.state.slowHint = true; if (g.state.mode !== 'playing') g.resumeGame(); });
  await until(() => !document.querySelector('#touch-controls').classList.contains('hidden'), 'the touch controls');
  const finger = (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points }, sessionId);
  // Left-handed layout: a switch mirrors the buttons and puts the stick under the right thumb.
  const mirror = await page(() => {
    const button = document.querySelector('#set-lefthanded');
    const rect = () => document.querySelector('.tb-fire').getBoundingClientRect();
    const note = () => document.querySelector('#touch-note').textContent;
    const half = window.innerWidth / 2;
    const before = { x: rect().x, note: note(), half };
    button.click();
    const on = { label: button.textContent, cls: document.querySelector('#touch-controls').classList.contains('left-handed'), x: rect().x, note: note(), stored: JSON.parse(localStorage.getItem('dust-and-bone-access-v1') || 'null')?.leftHanded };
    return { before, on };
  });
  check('the left-handed touch switch mirrors the buttons and the note', mirror.on.label === 'ON' && mirror.on.cls && mirror.on.stored === true && mirror.before.x > mirror.before.half && mirror.on.x < mirror.before.half && mirror.before.note.includes('left thumb, drag on the right') && mirror.on.note.includes('right thumb, drag on the left'), JSON.stringify(mirror));
  const fromHand = await page(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  await finger('touchStart', [{ x: 700, y: 260, id: 3 }]);
  await finger('touchMove', [{ x: 700, y: 200, id: 3 }]);
  await sleep(800);
  await finger('touchEnd', []);
  const toHand = await page(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  check('with the left-handed layout the right thumb walks', Math.hypot(toHand.x - fromHand.x, toHand.z - fromHand.z) > 0.3, JSON.stringify({ fromHand, toHand }));
  const restored = await page(() => {
    document.querySelector('#set-lefthanded').click();
    const button = document.querySelector('#set-lefthanded');
    return { label: button.textContent, cls: document.querySelector('#touch-controls').classList.contains('left-handed'), x: document.querySelector('.tb-fire').getBoundingClientRect().x, half: window.innerWidth / 2, stored: JSON.parse(localStorage.getItem('dust-and-bone-access-v1') || 'null')?.leftHanded };
  });
  check('the left-handed touch switch turns off again', restored.label === 'OFF' && !restored.cls && restored.x > restored.half && restored.stored === false, JSON.stringify(restored));
  const from = await page(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z, mag: window.__game.player.weapons[window.__game.player.slot].mag }));
  await finger('touchStart', [{ x: 130, y: 260, id: 1 }]);
  await finger('touchMove', [{ x: 130, y: 200, id: 1 }]);
  await sleep(1200);
  await finger('touchEnd', []);
  const fire = await page(() => { const r = document.querySelector('.tb-fire').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await finger('touchStart', [{ ...fire, id: 2 }]);
  await sleep(800);
  await finger('touchEnd', []);
  const after = await page(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z, mag: window.__game.player.weapons[window.__game.player.slot].mag }));
  check('on a phone the stick walks and fire shoots', Math.hypot(after.x - from.x, after.z - from.z) > 0.5 && after.mag < from.mag, JSON.stringify({ from, after }));
  // With no thumb on fire, an enemy under the crosshair is shot.
  await page(() => {
    const g = window.__game;
    // A practice target in the safe room, five metres ahead with nothing in between.
    g.enterPrep();
    g.player.weapons[g.player.slot].mag = 8;
    g.player.yaw = 0;
    g.player.pitch = -0.08;
    const target = g.enemies.find((e) => e.dummy);
    target.x = g.player.pos.x;
    target.z = g.player.pos.z - 5;
    target.group.position.set(target.x, 0, target.z);
  });
  await until(() => window.__game.player.weapons[window.__game.player.slot].mag < 8, 'the gun to fire by itself');
  check('on a phone the gun fires when the crosshair is on an enemy', true);
  await send('Emulation.setTouchEmulationEnabled', { enabled: false }, sessionId);
  await send('Emulation.clearDeviceMetricsOverride', {}, sessionId);
  await reload();
}
