// Boss practice: each fight starts straight away, and none of it counts.
export default async function practice({ page, until, check, gameSeconds, reload, startRun, draw }) {
  // A Pit run is waiting to be continued; practice must leave it alone.
  await startRun();
  await page(() => window.__game.beginFloor(2, 5));
  await reload();
  const saved = () => page(() => ({ run: localStorage.getItem('dust-and-bone-run-v1'), record: localStorage.getItem('dust-and-bone-record-v1'), champion: localStorage.getItem('dust-and-bone-champion-v1') }));
  const before = await saved();

  const fight = async (id) => {
    await page((f) => {
      if (document.querySelector('#practice-panel').classList.contains('hidden')) document.querySelector('#btn-practice').click();
      document.querySelector(`#practice-panel [data-fight="${f}"]`).click();
    }, id);
    await until(() => window.__game.enemies.some((e) => e.info.boss && !e.spawning), 'the boss', 40);
    return page(() => {
      const g = window.__game;
      return {
        boss: g.enemies.find((e) => e.info.boss).kind, depth: g.state.wave, guns: g.player.weapons.filter(Boolean).length,
        timer: document.querySelector('#practice-timer').textContent, timerShown: !document.querySelector('#practice-timer').classList.contains('hidden'),
      };
    });
  };
  const beat = async () => {
    await page(() => { const g = window.__game, e = g.enemies.find((x) => x.info.boss); g.player.hp = g.player.maxHp = 100000; g.applyDamage(e, 1e7, { weak: true }); });
    await gameSeconds(0.2);
    await until(() => window.__game.state.mode === 'menu', 'the title screen', 40);
    return page(() => document.querySelector('#practice-result').textContent);
  };

  for (const [id, kind, depth] of [['tyrant', 'tyrant', 5], ['pulpit', 'pulpit', 10], ['mother', 'ironmother', 9], ['wyrm', 'wyrm', 9]]) {
    const started = await fight(id);
    check(`practice starts ${id} at depth ${depth} with three guns and a timer`, started.boss === kind && started.depth === depth && started.guns === 3 && started.timerShown && /^PRACTICE \d+:\d\d · DAMAGE TAKEN \d+$/.test(started.timer), JSON.stringify(started));
    await draw();
    const text = await beat();
    check(`winning against ${id} returns to the title with a result`, text.startsWith('You beat'), text);
  }

  // The fight timer counts health damage; a win shows the time and damage and keeps the best.
  await fight('tyrant');
  await page(() => { const g = window.__game; g.player.shield = 0; g.damagePlayer(12); });
  const hurt = await page(() => document.querySelector('#practice-timer').textContent);
  check('practice counts damage to health', hurt.includes('DAMAGE TAKEN 12'), hurt);
  const win = await beat();
  const bests = await page(() => ({
    stored: JSON.parse(localStorage.getItem('dust-and-bone-practice-v1') || 'null'),
    labels: [...document.querySelectorAll('#practice-panel [data-best]')].map((el) => el.textContent),
    panelShown: !document.querySelector('#practice-panel').classList.contains('hidden'),
  }));
  check('a practice win shows the time and damage taken', /in \d+:\d\d\. Damage taken: 12\./.test(win), win);
  check('each champion keeps its own best time on the device', bests.panelShown && !!bests.stored && ['tyrant', 'pulpit', 'mother', 'wyrm'].every((k) => typeof bests.stored[k] === 'number') && Object.keys(bests.stored).length === 4 && bests.labels.length === 4 && bests.labels.every((t) => /^BEST \d+:\d\d$/.test(t)), JSON.stringify(bests));
  const cloud = await page(() => JSON.stringify(window.__game.localSaveData()));
  check('practice bests are not part of the cloud save', !cloud.includes('practice'), cloud);

  await fight('tyrant');
  await page(() => window.__game.die());
  check('dying in practice returns to the title, not the death screen', await page(() => window.__game.state.mode === 'menu' && document.querySelector('#death').classList.contains('hidden') && document.querySelector('#practice-result').textContent.includes('killed you')));
  const after = await saved();
  check('practice leaves the saved run, records and title alone', !!before.run && JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ before: before.record, after: after.record }));
}
