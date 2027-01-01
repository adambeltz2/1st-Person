// Melee, bombs, the Fuse Pilgrim and the safe prep room.
export default async function combat({ page, send, sessionId, until, gameSeconds, key, check, startRun, sleep }) {
  await startRun();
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

  // A lit Fuse Pilgrim goes off.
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
  check('a Fuse Pilgrim explodes and hurts', popped);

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
  check('a practice bomb in the safe room cannot hurt you', prep.mode === 'playing' && prep.hp === 1 && prep.bombs === 0, JSON.stringify(prep));

  // The Training Post runs the lesson; finishing each move brings up the next.
  await page(() => {
    const g = window.__game;
    const post = g.pickups.find((p) => p.kind === 'training');
    g.player.pos.set(post.x, 0, post.z + 1.2);
    g.player.pitch = 0;
  });
  await until(() => document.querySelector('#interact-prompt').textContent.includes('Training Post'), 'the training post prompt');
  await key('KeyE', 'e');
  await until(() => document.querySelector('#train-title').textContent === 'LOOK', 'the first lesson card');
  // Do each move by setting what the game would set.
  const doStep = (title) => page((t) => {
    const g = window.__game, p = g.player;
    if (t === 'LOOK') p.yaw += 0.8;
    if (t === 'MOVE') p.pos.x += p.pos.x > g.state.layout.entry.x ? -2.5 : 2.5;
    if (t === 'JUMP') { p.grounded = false; p.vel.y = 6; }
    if (t === 'SHOOT') { const w = p.weapons[p.slot]; if (w.mag > 0) w.mag -= 1; }
    if (t === 'AIM') p.aim = 1;
    if (t === 'SPRINT') { p.yaw = g.state.layout.entry.yaw; p.grounded = true; p.pos.y = 0; }
    if (t === 'RELOAD' && !p.reloading) { const w = p.weapons[p.slot]; if (w.mag >= w.stats.mag) w.mag -= 1; g.startReload(); }
    if (t === 'BOMBS') { p.bombCooldown = 0; g.throwBomb(); }
    if (t === 'BOOT DASH') p.dash.timer = 0.2;
    if (t === 'SIGIL POWER') g.useRelic();
  }, title);
  const seen = [];
  for (let i = 0; i < 80 && seen[seen.length - 1] !== 'TRAINED'; i++) {
    const title = await page(() => document.querySelector('#train-title').textContent);
    if (seen[seen.length - 1] !== title) seen.push(title);
    await doStep(title);
    // The game works out sprinting from the keys every frame, so hold them for real.
    const held = title === 'SPRINT' ? [['KeyW', 'w'], ['ShiftLeft', 'Shift']] : [];
    for (const [code, k] of held) await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k }, sessionId);
    await gameSeconds(0.25);
    for (const [code, k] of held) await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k }, sessionId);
  }
  check('the lesson covers every move', seen.join() === 'LOOK,MOVE,JUMP,SPRINT,SHOOT,AIM,RELOAD,BOMBS,BOOT DASH,SIGIL POWER,TRAINED', seen.join());
  await page(() => { window.__game.player.reloading = false; window.__game.descendFloor(); });
  await gameSeconds(0.3);
  check('training ends when you leave the safe room', await page(() => document.querySelector('#training-card').classList.contains('hidden')));

  // Level 0 from the title screen: a lesson outside any run, and its gate starts one.
  await page(() => { window.__game.quitToTitle(); document.querySelector('#btn-training').click(); });
  await until(() => window.__game.state.mode === 'playing' && document.querySelector('#train-kicker').textContent.startsWith('LEVEL 0'), 'level 0');
  check('level 0 is a lesson that does not count as a run', await page(() => window.__game.state.practice === 'lesson' && window.__game.state.prep));
  await page(() => { const g = window.__game, p = g.state.layout.portal; g.player.pos.set(p.x, 0, p.z); });
  await until(() => !window.__game.state.practice && !window.__game.state.prep && window.__game.state.wave === 1, 'a real run through the gate');
  check('walking into the level 0 gate starts a run', true);

  // Sigil powers: no sigil means no HUD prompt and no power. A worn sigil gives one power.
  await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(2, 3);
    window.__quiet();
    g.equipGear('sigil', null);
  });
  await gameSeconds(0.15);
  const noSigil = await page(() => ({
    hudHidden: document.querySelector('#relic-status').classList.contains('hidden'),
    hintsHidden: [...document.querySelectorAll('.relic-hint')].every((el) => el.classList.contains('hidden')),
    cooldown: window.__game.player.relic.cooldown,
    left: window.__game.state.clock.left,
  }));
  await key('KeyQ', 'q');
  const noSigilAfter = await page(() => ({ cooldown: window.__game.player.relic.cooldown, left: window.__game.state.clock.left }));
  check('no sigil means no HUD prompt and no power', noSigil.hudHidden && noSigil.hintsHidden && noSigilAfter.cooldown === 0 && noSigilAfter.left <= noSigil.left, JSON.stringify({ noSigil, noSigilAfter }));

  await page(() => {
    const g = window.__game;
    g.equipGear('sigil', g.generateGear({ slot: 'sigil', rarity: 'common', level: 1 }));
    g.setClockLeft(30);
  });
  await gameSeconds(0.1);
  const plainHud = await page(() => ({
    hidden: document.querySelector('#relic-status').classList.contains('hidden'),
    name: document.querySelector('#relic-name').textContent,
    time: document.querySelector('#relic-time').textContent,
    hints: [...document.querySelectorAll('.relic-hint')].every((el) => !el.classList.contains('hidden')),
  }));
  check('a worn sigil shows its power on the HUD', !plainHud.hidden && plainHud.name === 'HOLD THE BELL' && plainHud.time === 'READY' && plainHud.hints, JSON.stringify(plainHud));
  await page(() => document.querySelector('#set-captions').click());
  await key('KeyQ', 'q');
  await until(() => window.__game.player.relic.cooldown > 0, 'Hold the Bell to start its cooldown', 10);
  const sigilCaptionFire = await page(() => document.querySelector('#caption').textContent);
  check('a sigil power shows its caption when captions are on', sigilCaptionFire === '[Sigil power fires]', sigilCaptionFire);
  const bell = await page(() => ({
    cooldown: window.__game.player.relic.cooldown,
    stop: window.__game.player.relic.clockStop,
    time: document.querySelector('#relic-time').textContent,
    left: window.__game.state.clock.left,
  }));
  check('Q uses Hold the Bell and starts its cooldown', bell.cooldown > 44 && bell.cooldown <= 45 && bell.stop > 2.7 && bell.stop <= 3 && bell.time.endsWith('s'), JSON.stringify(bell));
  await gameSeconds(0.6);
  const bellLater = await page(() => ({ left: window.__game.state.clock.left, cooldown: window.__game.player.relic.cooldown }));
  check('Hold the Bell stops the Ash Clock while its timer runs', Math.abs(bellLater.left - bell.left) < 0.05 && bellLater.cooldown < bell.cooldown, JSON.stringify({ bell, bellLater }));
  const clockStopHud = await page(() => {
    const el = document.getElementById('ash-clock');
    return { stopped: el.classList.contains('stopped'), label: document.getElementById('ash-clock-label').textContent, stop: window.__game.player.relic.clockStop };
  });
  check('the Ash Clock shows STOPPED while Hold the Bell stops it', clockStopHud.stop > 0 && clockStopHud.stopped && clockStopHud.label === 'ASH CLOCK · STOPPED', JSON.stringify(clockStopHud));
  await page(() => { const g = window.__game; g.player.relic.clockStop = 0; g.player.relic.cooldown = 0.05; g.updateClockHud(); });
  const clockStopEnd = await page(() => ({ stopped: document.getElementById('ash-clock').classList.contains('stopped'), label: document.getElementById('ash-clock-label').textContent }));
  check('the STOPPED label clears when Hold the Bell ends', !clockStopEnd.stopped && clockStopEnd.label === 'ASH CLOCK', JSON.stringify(clockStopEnd));
  await gameSeconds(0.15);
  const sigilCaptionReady = await page(() => ({ cooldown: window.__game.player.relic.cooldown, caption: document.querySelector('#caption').textContent }));
  check('a sigil cooldown end shows its caption when captions are on', sigilCaptionReady.cooldown === 0 && sigilCaptionReady.caption === '[Sigil power ready]', JSON.stringify(sigilCaptionReady));
  await page(() => document.querySelector('#set-captions').click());

  await key('KeyP', 'p');
  await until(() => window.__game.state.mode === 'paused', 'pause for the sigil cooldown check');
  const pausedStart = await page(() => window.__game.player.relic.cooldown);
  await sleep(300);
  const pausedAfter = await page(() => ({ mode: window.__game.state.mode, cooldown: window.__game.player.relic.cooldown }));
  await key('Escape', 'Escape');
  await until(() => window.__game.state.mode === 'playing', 'resume after the sigil pause check');
  check('sigil cooldown stops while paused', pausedAfter.mode === 'paused' && pausedAfter.cooldown === pausedStart, JSON.stringify({ pausedStart, pausedAfter }));
  await key('Tab', 'Tab');
  await until(() => window.__game.state.mode === 'inventory', 'arsenal for the sigil cooldown check');
  const arsenalStart = await page(() => window.__game.player.relic.cooldown);
  await sleep(300);
  const arsenalAfter = await page(() => window.__game.player.relic.cooldown);
  await key('Escape', 'Escape');
  await until(() => window.__game.state.mode === 'playing', 'close the arsenal after the sigil check');
  check('sigil cooldown stops in the Field Arsenal', arsenalAfter === arsenalStart, JSON.stringify({ arsenalStart, arsenalAfter }));

  await page(() => {
    const g = window.__game;
    g.enterPrep();
    g.openMarket(g.pickups.find((p) => p.kind === 'market'));
  });
  await until(() => window.__game.state.mode === 'market', 'market for the sigil cooldown check');
  const marketStart = await page(() => window.__game.player.relic.cooldown);
  await sleep(300);
  const marketAfter = await page(() => window.__game.player.relic.cooldown);
  await page(() => window.__game.closeMarket());
  await until(() => window.__game.state.mode === 'playing', 'close the market after the sigil check');
  check('sigil cooldown stops in the Ash Market', marketAfter === marketStart, JSON.stringify({ marketStart, marketAfter }));

  await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(2, 3);
    window.__quiet();
    g.equipGear('sigil', g.generateGear({ slot: 'sigil', key: 'hare', forceLegendary: true, level: 1 }));
    g.setClockLeft(20);
    g.useRelic();
  });
  const hare = await page(() => ({
    name: document.querySelector('#relic-name').textContent,
    cooldown: window.__game.player.relic.cooldown,
    speed: window.__game.player.relic.speedTimer,
    left: window.__game.state.clock.left,
  }));
  check("Hare's Heart gives Hare's Leap and its cooldown", hare.name === "HARE'S LEAP" && hare.cooldown > 59 && hare.cooldown <= 60 && hare.speed > 1.8 && hare.speed <= 2 && hare.left > 23.5 && hare.left <= 24.1, JSON.stringify(hare));

  await page(() => { const g = window.__game; g.state.prep = false; g.beginFloor(2, 3); });
  const floorReset = await page(() => ({ cooldown: window.__game.player.relic.cooldown, stop: window.__game.player.relic.clockStop, speed: window.__game.player.relic.speedTimer }));
  check('a new floor readies the sigil power', floorReset.cooldown === 0 && floorReset.stop === 0 && floorReset.speed === 0, JSON.stringify(floorReset));
  // Boots: Spur Dash shows on the HUD only with boots, dashes on F and cools down.
  await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(2, 3, 'arena');
    window.__quiet();
    g.equipGear('boots', null);
  });
  await gameSeconds(0.1);
  const noBoots = await page(() => ({
    hidden: document.querySelector('#boot-status').classList.contains('hidden'),
    hintsHidden: [...document.querySelectorAll('.dash-hint')].every((el) => el.classList.contains('hidden')),
    cooldown: window.__game.player.dash.cooldown,
  }));
  check('no boots means no Spur Dash HUD and no dash', noBoots.hidden && noBoots.hintsHidden && noBoots.cooldown === 0, JSON.stringify(noBoots));
  await page(() => {
    const g = window.__game;
    g.equipGear('boots', g.generateGear({ slot: 'boots', rarity: 'common', level: 1 }));
    const layout = g.state.layout;
    const dx = layout.portal.x - g.player.pos.x, dz = layout.portal.z - g.player.pos.z;
    g.player.yaw = Math.atan2(-dx, -dz);
  });
  await gameSeconds(0.1);
  const bootHud = await page(() => ({
    hidden: document.querySelector('#boot-status').classList.contains('hidden'),
    name: document.querySelector('#boot-name').textContent,
    time: document.querySelector('#boot-time').textContent,
    hints: [...document.querySelectorAll('.dash-hint')].every((el) => !el.classList.contains('hidden')),
  }));
  check('worn boots show SPUR DASH on the HUD like a sigil power', !bootHud.hidden && bootHud.name === 'SPUR DASH' && bootHud.time === 'READY' && bootHud.hints, JSON.stringify(bootHud));
  await key('KeyF', 'f');
  await until(() => window.__game.player.dash.cooldown > 0, 'Spur Dash to start its cooldown', 10);
  const dashStart = await page(() => ({
    cooldown: window.__game.player.dash.cooldown,
    timer: window.__game.player.dash.timer,
    speed: Math.hypot(window.__game.player.vel.x, window.__game.player.vel.z),
    time: document.querySelector('#boot-time').textContent,
  }));
  check('F uses Spur Dash, moves fast and starts its cooldown', dashStart.cooldown > 9.5 && dashStart.cooldown <= 10 && dashStart.speed > 10 && dashStart.time.endsWith('s'), JSON.stringify(dashStart));
  await gameSeconds(0.35);
  const dashDone = await page(() => ({ timer: window.__game.player.dash.timer, cooldown: window.__game.player.dash.cooldown }));
  check('Spur Dash ends quickly and its cooldown keeps counting down', dashDone.timer === 0 && dashDone.cooldown < 9.8, JSON.stringify(dashDone));
  await page(() => window.__game.useRelic());

  // Exit line: once the floor is clear, a gold line leads to the gate and walking on it is faster.
  await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(2, 3, 'arena');
    window.__quiet();
    g.endFloor();
  });
  const line = await page(() => {
    const g = window.__game, L = g.state.layout, path = g.exitLine.path;
    return {
      cleared: g.state.floorCleared && g.state.gateOpen,
      active: g.exitLine.active,
      visible: g.exitLine.mesh.visible,
      points: path.length,
      length: +g.exitLine.length.toFixed(2),
      onFloor: path.length >= 2 && path.every((p) => L.floorAt(...L.cellOf(p.x, p.z))),
      atPlayer: path.length >= 2 && Math.hypot(path[0].x - g.player.pos.x, path[0].z - g.player.pos.z) < 0.01,
      atGate: path.length >= 2 && Math.hypot(path.at(-1).x - L.portal.x, path.at(-1).z - L.portal.z) < 0.01,
      nearStart: g.exitLine.near(g.player.pos.x, g.player.pos.z),
      nearFar: g.exitLine.near(L.entry.x + 100, L.entry.z + 100),
    };
  });
  check('a cleared floor draws a gold line on the ground to the gate', line.cleared && line.active && line.visible && line.points >= 2 && line.points <= 30 && line.length > 2 && line.onFloor && line.atPlayer && line.atGate && line.nearStart && !line.nearFar, JSON.stringify(line));

  // Walk the line with no sprint and no boots: the line itself is the boost.
  await page(() => {
    const g = window.__game, path = g.exitLine.path;
    const a = path[0], b = path[1];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    g.player.yaw = Math.atan2(-dx / l, -dz / l);
    g.player.sprinting = false;
    g.player.relic.speedTimer = 0;
    g.player.windstep.timer = 0;
    g.equipGear('boots', null);
  });
  const hold = (type, code, k) => send('Input.dispatchKeyEvent', { type, code, key: k }, sessionId);
  await hold('keyDown', 'KeyW', 'w');
  await gameSeconds(0.35);
  const onLine = await page(() => ({
    speed: Math.hypot(window.__game.player.vel.x, window.__game.player.vel.z),
    near: window.__game.exitLine.near(window.__game.player.pos.x, window.__game.player.pos.z),
  }));
  await hold('keyUp', 'KeyW', 'w');
  check('walking on the exit line moves you faster', onLine.near && onLine.speed > 6.2 && onLine.speed < 8, JSON.stringify(onLine));
  await page(() => { const g = window.__game; g.state.prep = false; g.beginFloor(2, 3, 'arena'); });
  check('a new floor removes the exit line', await page(() => !window.__game.exitLine.active && !window.__game.exitLine.mesh.visible));

  // A killed enemy topples the way the blow went, bleeds on the floor and is cleared away.
  await page(() => {
    const g = window.__game; g.state.prep = false; g.beginFloor(1, 1); window.__quiet();
    const { x, z } = g.player.pos;
    const e = window.__still('stalker', x, z - 3);
    e.group.rotation.y = 0; // facing the player, so the blow knocks it backwards
    window.__fallen = e;
    g.applyDamage(e, 999999, { hitPoint: e.group.position.clone().setY(1.2) });
  });
  await until(() => window.__fallen.group.rotation.x < -1, 'the enemy to fall');
  const fell = await page(() => ({ x: window.__fallen.group.rotation.x, splats: window.__game.marks.count().splats }));
  check('a shot enemy falls away from the shooter and leaves blood', fell.x < -1 && fell.splats > 0, JSON.stringify(fell));
  await until(() => !window.__game.enemies.includes(window.__fallen), 'the body to sink away');
  await page(() => window.__game.enterPrep());
  check('leaving a floor clears the marks', await page(() => window.__game.marks.count().splats === 0));

  // Both powers can be tried in the safe room with nothing worn.
  const tried = await page(() => {
    const g = window.__game; g.enterPrep(); g.player.gear.boots = null; g.player.gear.sigil = null;
    g.player.gearMods.sigilPower = null;
    g.useBootDash();
    const dash = { moving: g.player.dash.timer > 0, cooldown: g.player.dash.cooldown, card: document.querySelector('#wave-banner').textContent };
    g.useRelic();
    const card = document.querySelector('#power-demo');
    return { dash, power: card.classList.contains('hidden') ? '' : card.textContent };
  });
  check('the safe room lets you try the dash and the sigil power', tried.dash.moving && tried.dash.cooldown === 0 && /SPUR DASH/.test(tried.dash.card) && /HOLD THE BELL|HARE/.test(tried.power) && /PRACTICE CLOCK/.test(tried.power), JSON.stringify(tried));

  await page(() => window.__game.resetRun());
  const runReset = await page(() => ({
    cooldown: window.__game.player.relic.cooldown,
    hidden: document.querySelector('#relic-status').classList.contains('hidden'),
    hintsHidden: [...document.querySelectorAll('.relic-hint')].every((el) => el.classList.contains('hidden')),
    bootHidden: document.querySelector('#boot-status').classList.contains('hidden'),
    dashCooldown: window.__game.player.dash.cooldown,
    dashHintsHidden: [...document.querySelectorAll('.dash-hint')].every((el) => el.classList.contains('hidden')),
  }));
  check('a new run resets the sigil and dash cooldowns and hides their prompts', runReset.cooldown === 0 && runReset.hidden && runReset.hintsHidden && runReset.bootHidden && runReset.dashCooldown === 0 && runReset.dashHintsHidden, JSON.stringify(runReset));
}
