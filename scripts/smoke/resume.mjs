// Leaving the page and coming back carries the run on.
export default async function resume({ page, until, check, reload, startRun }) {
  await startRun();
  const resumeRun = async () => {
    await page(() => document.querySelector('#btn-continue').click());
    await until(() => window.__game.state.mode === 'playing', 'the saved run to start');
  };
  const carried = () => {
    const g = window.__game, p = g.player;
    return JSON.stringify([g.state.wave, g.state.prep, g.state.credits, p.level, g.state.run.kills,
      p.weapons.map((w) => w && [w.name, w.mag, w.reserve]), Object.values(p.gear).map((x) => x && x.name), p.bag.length, g.pickups.filter((x) => x.kind === 'weapon').map((x) => x.weapon.name)]);
  };
  await page(() => {
    const g = window.__game; g.beginFloor(1, 1); window.__quiet();
    g.equipGear('plating', g.generateGear({ slot: 'plating', rarity: 'rare', level: 3 }));
    g.state.credits = 123; g.state.run.kills = 7; g.player.level = 4;
    g.beginFloor(3, 5); window.__quiet(); g.player.hp = 100;
  });
  const onFloor = await page(carried);
  await page(() => { window.__game.player.hp = 41; });
  await reload();
  check('the title screen offers to continue', await page(() => document.querySelector('#btn-continue').textContent === 'CONTINUE RUN · DEPTH 3' && !document.querySelector('#btn-continue').classList.contains('hidden')));
  await resumeRun();
  check('a reload keeps the run', await page(carried) === onFloor, `${await page(carried)} was ${onFloor}`);
  check('a reload does not heal', await page(() => window.__game.player.hp === 41));

  await page(() => {
    const g = window.__game; window.__quiet(); g.give({ legendary: false });
    g.enterPrep(); g.state.credits = 999; g.openMarket(g.pickups.find((x) => x.kind === 'market'));
  });
  await page(() => document.querySelector('#market-items button[data-item]:not([disabled])').click());
  const inPrep = await page(carried);
  await reload();
  await resumeRun();
  check('a reload in the prep room keeps the loot and purchases', await page(carried) === inPrep, `${await page(carried)} was ${inPrep}`);
  await page(() => window.__game.die());
  await reload();
  check('dying deletes the saved run', await page(() => document.querySelector('#btn-continue').classList.contains('hidden')));
}
