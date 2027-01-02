// Floors of every kind with their enemies awake, and every enemy drawn once.
import { ENEMY_INFO } from '../../src/enemies.js';

export default async function floors({ page, until, gameSeconds, check, errors, draw, startRun, reload }) {
  await startRun();
  // Several floors, including champion floors.
  for (const [depth, seed] of [[3, 3], [4, 2], [5, 12], [8, 5], [10, 4]]) {
    await page(([d, s]) => {
      const g = window.__game;
      g.beginFloor(d, s);
      g.player.hp = g.player.maxHp = 100000;
      g.wakeRoom(1);
      g.wakeRoom(2);
    }, [depth, seed]);
    await gameSeconds(0.5);
    await draw();
    await page(() => window.__game.killAll());
    await gameSeconds(0.2);
    check(`floor ${depth} seed ${seed} runs`, errors.length === 0, errors[0]);
  }

  // Still scenery is merged to save draw calls; shots must still test it where it stands.
  const floor = await page(() => {
    const g = window.__game;
    g.beginFloor(3, 3);
    let drawn = 0;
    g.world.built.group.traverse((o) => { if (o.isMesh) drawn++; });
    const solid = g.world.hitMeshes.filter((m) => m.isMesh);
    const atOrigin = solid.filter((m) => Math.hypot(m.matrixWorld.elements[12], m.matrixWorld.elements[14]) < 0.01).length;
    return { drawn, solid: solid.length, atOrigin };
  });
  check('a floor is drawn in few pieces and keeps its solid shapes in place', floor.drawn < 450 && floor.solid > 100 && floor.atOrigin <= 2, JSON.stringify(floor));

  // A new enemy is covered as soon as it has an ENEMY_INFO entry.
  for (const kind of Object.keys(ENEMY_INFO)) {
    const before = errors.length;
    const there = await page((k) => {
      const g = window.__game;
      g.beginFloor(1, 1);
      window.__quiet();
      g.player.hp = g.player.maxHp = 100000;
      g.player.yaw = 0;
      g.player.pitch = 0;
      window.__one = g.spawnEnemy(k, g.player.pos.x, g.player.pos.z - 6);
      return !!window.__one;
    }, kind);
    await gameSeconds(1.2); // long enough to rise and start acting
    await draw();
    check(`the ${kind} enemy draws and acts`, there && errors.length === before, errors[before] || 'it did not spawn');
  }

  // Endless floor rules: none on the story floors, one past depth 10, felt in play.
  await startRun();
  const rules = await page(() => {
    const g = window.__game;
    g.player.hp = g.player.maxHp = 100000;
    g.beginFloor(3, 1, 'arena');
    const early = g.state.layout.rule;
    const seen = {};
    for (let n = 11; n < 200 && Object.keys(seen).length < 9; n++) {
      if (n % 5 === 0) continue;
      g.beginFloor(n, 1, 'arena');
      const rule = g.state.layout.rule;
      if (!rule || seen[rule]) continue;
      g.spawnEnemy('choirman', g.player.pos.x + 3, g.player.pos.z);
      const e = g.enemies.at(-1);
      g.updateHudDynamic?.(0);
      seen[rule] = { banner: document.body.textContent.includes('FLOOR RULE'), enemy: !!e };
    }
    return { early, names: Object.keys(seen).sort(), banners: Object.values(seen).every((v) => v.banner && v.enemy) };
  });
  check('story floors have no floor rule and endless floors announce one of nine', rules.early === null && rules.names.length === 9 && rules.banners, JSON.stringify(rules));

  // The Daily Pit's twist, and the music as the clock runs out.
  await page(() => window.__game.quitToTitle());
  const title = await page(() => document.querySelector('#daily-best').textContent);
  await page(() => document.querySelector('#btn-daily').click());
  await until(() => window.__game.state.mode === 'playing', 'a Daily Pit run');
  const daily = await page(() => ({ kind: window.__game.state.seed.kind, rule: window.__game.state.layout.rule }));
  check('the Daily Pit shows its twist on the title and applies it from depth 1', title.startsWith('TWIST: ') && daily.kind === 'daily' && !!daily.rule, JSON.stringify({ title, daily }));
  await page(() => { const g = window.__game; g.resumeGame(); g.player.hp = g.player.maxHp = 100000; g.beginFloor(2, 1, 'arena'); g.state.clock.left = 8; });
  await until(() => window.__game.audio.mood === 'last', 'the last-seconds music');
  check('the music changes when the Ash Clock is nearly out', true);
  await page(() => window.__game.resetRun());

  // The Weekly Challenge: one seed and twist for the week, best kept on the device.
  await page(() => window.__game.quitToTitle());
  const weeklyTitle = await page(() => document.querySelector('#weekly-best').textContent);
  await page(() => document.querySelector('#btn-weekly').click());
  await until(() => window.__game.state.mode === 'playing', 'a Weekly Challenge run');
  const weekly = await page(() => ({ kind: window.__game.state.seed.kind, week: window.__game.state.seed.week, rule: window.__game.state.layout.rule }));
  check('the Weekly Challenge shows its twist on the title and applies it from depth 1', weeklyTitle.startsWith('WEEKLY TWIST: ') && weeklyTitle.includes('NOT PLAYED THIS WEEK') && weekly.kind === 'weekly' && typeof weekly.week === 'string' && !!weekly.rule, JSON.stringify({ weeklyTitle, weekly }));
  const weeklyBest = await page(() => {
    const g = window.__game;
    g.state.wave = 2; g.state.run.kills = 4; g.quitToTitle();
    return { best: JSON.parse(localStorage.getItem('dust-and-bone-weekly-v1') || 'null'), title: document.querySelector('#weekly-best').textContent };
  });
  check('the Weekly Challenge keeps the best result on the device', weeklyBest.best && weeklyBest.best.week === weekly.week && weeklyBest.best.depth === 2 && weeklyBest.best.kills === 4 && weeklyBest.title.includes('BEST: DEPTH 2'), JSON.stringify(weeklyBest));
  await page(() => document.querySelector('#btn-start').click());
  await until(() => window.__game.state.mode === 'playing', 'a normal run after the weekly');

  // Captions are off until asked for, then name a warning sound.
  const caption = await page(() => {
    const g = window.__game;
    const line = document.querySelector('#caption');
    g.audio.clockTick(true);
    const off = line.textContent;
    document.querySelector('#set-captions').click();
    g.audio.gateSealed();
    const on = line.textContent;
    document.querySelector('#set-captions').click();
    return { off, on, after: line.textContent };
  });
  check('captions show warning sounds only when turned on', caption.off === '' && caption.on.includes('gate seals') && caption.after === '', JSON.stringify(caption));

  // Colorblind colours: switch on, drop loot, switch off.
  const colors = await page(() => {
    const g = window.__game;
    const button = document.querySelector('#set-colorblind');
    const read = () => getComputedStyle(document.documentElement).getPropertyValue('--legendary').trim();
    const before = read();
    button.click();
    g.beginFloor(2, 1, 'arena');
    g.spawnPickup('health', g.player.pos.x + 2, g.player.pos.z);
    const on = read();
    button.click();
    return { before, on, after: read() };
  });
  check('colorblind colours switch the rarity colours and back', colors.on === '#f0e442' && colors.after === colors.before && colors.on !== colors.before, JSON.stringify(colors));

  // A level-up heals, but the player did not choose it, so NO HEALING survives it.
  const clean = await page(() => {
    const g = window.__game;
    g.resumeGame();
    g.beginFloor(2, 1, 'dungeon');
    g.state.bounty = { id: 'clean', title: 'NO HEALING', done: false, failed: false, paid: false, healed: false };
    g.player.hp = 10;
    g.addXp(g.player.xpNext - g.player.xp);
    return { healed: g.player.hp > 10, failed: g.state.bounty.failed };
  });
  check('a level-up heals without failing the no-healing bounty', clean.healed && !clean.failed, JSON.stringify(clean));

  // Bounty progress updates on the HUD as kills and seconds come in.
  const live = await page(() => {
    const g = window.__game;
    g.resumeGame();
    g.beginFloor(2, 1, 'dungeon');
    g.state.prep = false; g.state.waveInProgress = true; g.state.clock.active = true; g.state.clock.started = true;
    g.state.bounty = { id: 'hunter', title: 'KILL 3 ENEMIES', goal: 3, reward: { credits: 25 }, done: false, failed: false, paid: false, kills: 0, timer: 0, healed: false };
    g.bounty.event({ type: 'kill' });
    const killText = document.querySelector('#hud-bounty').textContent;
    g.state.bounty = { id: 'untouched', title: 'NO DAMAGE FOR 20s', reward: { carry: 5 }, done: false, failed: false, paid: false, kills: 0, timer: 0, healed: false };
    g.bounty.tick(5.2);
    const timerText = document.querySelector('#hud-bounty').textContent;
    g.bounty.event({ type: 'damage' });
    const resetText = document.querySelector('#hud-bounty').textContent;
    return { killText, timerText, resetText };
  });
  check('the bounty HUD shows live kill progress and seconds left', live.killText.includes('KILL 3 ENEMIES') && live.killText.includes('1/3') && live.timerText.includes('NO DAMAGE FOR 20s') && live.timerText.includes('15s left') && live.resetText.includes('20s left'), JSON.stringify(live));
  await page(() => window.__game.resetRun());

  // Meeting an enemy unlocks its codex page, and it stays unlocked after a reload.
  const unlocked = () => page(() => {
    window.__game.spawnEnemy('husk', window.__game.player.pos.x + 4, window.__game.player.pos.z);
    return JSON.parse(localStorage.getItem('dust-and-bone-bestiary-v1') || '[]');
  });
  check('meeting an enemy records it once', (await unlocked()).filter((k) => k === 'husk').length === 1);
  await reload();
  const shown = await page(() => {
    document.querySelector('#btn-codex').click();
    return { husk: document.querySelector('[data-enemy="husk"]')?.classList.contains('unlocked'), count: document.querySelector('#bestiary-count').textContent };
  });
  check('the codex shows the enemy after a reload', shown.husk === true && /^\d+ \/ 10 MET$/.test(shown.count), JSON.stringify(shown));

  // A met enemy page draws its model picture in idle time; only met pages hold a picture frame.
  // Earlier floors may have met every enemy, so this does not assume a locked page is left.
  const art = await page(() => new Promise((done) => {
    const end = Date.now() + 8000;
    const tick = () => {
      const img = document.querySelector('[data-enemy="husk"] .codex-art img');
      const pages = document.querySelector('#bestiary-pages');
      const counts = {
        unlocked: pages.querySelectorAll('.codex-page.unlocked').length,
        frames: pages.querySelectorAll('.codex-art').length,
        lockedFrames: pages.querySelectorAll('.codex-page.locked .codex-art').length,
      };
      if (img && img.src.startsWith('data:image/png') && img.naturalWidth > 0) done({ ok: true, ...counts });
      else if (Date.now() > end) done({ ok: false, timedOut: true, ...counts });
      else setTimeout(tick, 100);
    };
    tick();
  }));
  check('a met enemy shows its model picture in the codex and only met pages hold pictures', art.ok && art.unlocked > 0 && art.frames === art.unlocked && art.lockedFrames === 0, JSON.stringify(art));

  // Picking up a legendary unlocks its page.
  const legendary = await page(() => {
    const g = window.__game;
    document.querySelector('#btn-codex-close').click();
    document.querySelector('#btn-start').click();
    return new Promise((done) => setTimeout(() => {
      g.resumeGame();
      const gear = g.generateGear({ rarity: 'legendary', slot: 'boots', level: 3 });
      g.spawnGearPickup(gear, g.player.pos.x, g.player.pos.z, { arc: false });
      g.pickupGear(g.pickups.find((p) => p.gear === gear));
      done(JSON.parse(localStorage.getItem('dust-and-bone-found-v1') || '[]'));
    }, 1500));
  });
  check('picking up a legendary records it for the codex', legendary.length === 1, JSON.stringify(legendary));
}
