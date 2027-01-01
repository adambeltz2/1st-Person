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

  // TRAINING on the pause screen in a safe room runs the lesson where you stand.
  await page(() => window.__game.openPause());
  check('the pause screen offers TRAINING in the safe room', await page(() => window.__game.state.mode === 'paused' && !document.querySelector('#btn-pause-training').classList.contains('hidden')));
  await page(() => document.querySelector('#btn-pause-training').click());
  await until(() => window.__game.state.mode === 'playing' && document.querySelector('#train-title').textContent === 'LOOK' && !document.querySelector('#training-card').classList.contains('hidden'), 'the lesson from pause in the safe room', 20);
  const prepLesson = await page(() => ({ hidden: document.querySelector('#training-card').classList.contains('hidden'), kicker: document.querySelector('#train-kicker').textContent, prep: window.__game.state.prep, practice: window.__game.state.practice }));
  check('TRAINING on pause starts the lesson in the safe room and keeps the run', !prepLesson.hidden && prepLesson.kicker === 'TRAINING · OPTIONAL' && prepLesson.prep && !prepLesson.practice, JSON.stringify(prepLesson));
  await page(() => window.__game.quitToTitle());

  // On a floor the pause button saves the run first, then opens Level 0.
  await page(() => document.querySelector('#btn-start').click());
  await until(() => window.__game.state.mode === 'playing', 'a fresh run for the pause training check');
  await page(() => { const g = window.__game; g.beginFloor(4, 9); window.__quiet(); });
  const beforeTrain = await page(() => ({ wave: window.__game.state.wave, seed: window.__game.state.seed.label }));
  await page(() => window.__game.openPause());
  await page(() => document.querySelector('#btn-pause-training').click());
  await until(() => window.__game.state.mode === 'playing' && window.__game.state.practice === 'lesson', 'Level 0 from the pause screen', 20);
  const floorLesson = await page(() => ({ prep: window.__game.state.prep, kicker: document.querySelector('#train-kicker').textContent, saved: !!localStorage.getItem('dust-and-bone-run-v1') }));
  check('TRAINING on pause from a floor saves the run and opens Level 0', floorLesson.prep && floorLesson.kicker.startsWith('LEVEL 0') && floorLesson.saved, JSON.stringify(floorLesson));
  await page(() => window.__game.quitToTitle());
  const continueAfter = await page(() => ({ hidden: document.querySelector('#btn-continue').classList.contains('hidden'), text: document.querySelector('#btn-continue').textContent }));
  check('the saved run is still on the title screen after Level 0', !continueAfter.hidden && continueAfter.text === 'CONTINUE RUN · DEPTH 4', JSON.stringify(continueAfter));
  await page(() => document.querySelector('#btn-continue').click());
  await until(() => window.__game.state.mode === 'playing' && !window.__game.state.practice && window.__game.state.wave === 4, 'the saved run again after Level 0', 20);
  check('CONTINUE brings back the run you left', await page((seed) => !window.__game.state.practice && window.__game.state.wave === 4 && window.__game.state.seed.label === seed, beforeTrain.seed));

  await page(() => window.__game.die());
  await reload();
  check('dying deletes the saved run', await page(() => document.querySelector('#btn-continue').classList.contains('hidden')));
}
