// Floor bounties, the Field Codex unlocking as enemies and legendaries are met.
export default async function codex({ page, check, reload, startRun }) {
  await startRun();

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
