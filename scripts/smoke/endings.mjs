// The death screen, the music, the champion story and echoes.
export default async function endings({ page, until, sleep, key, check, startRun, reload }) {
  await startRun();
  await page(() => window.__game.die());
  check('dying shows the run stats', await page(() => window.__game.state.mode === 'dead' && document.querySelector('#death-stats').children.length >= 8));
  await page(() => {
    window.__smokeClip = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__smokeClip = t; return Promise.resolve(); } } });
  });
  await page(() => document.querySelector('#death .btn-seed-link').click());
  await sleep(50);
  const seedLink = await page(() => ({ clip: window.__smokeClip, label: document.querySelector('#death .btn-seed-link').textContent }));
  check('the end screen copies a seed link', seedLink.clip.endsWith('?seed=SMOKE+LINK') && seedLink.label === 'LINK COPIED', JSON.stringify(seedLink));
  await sleep(1200); // results screens ignore input for a moment
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'playing', 'a new run after dying');
  check('Enter starts again', true);

  // Replay seed: a new run on the seed that just ended. The Daily Pit hides it.
  const replay = await page(() => {
    const g = window.__game;
    g.die();
    const button = document.querySelector('#death .btn-replay-seed');
    const shown = !!button && !button.classList.contains('hidden');
    if (button) button.click();
    return { shown, text: button ? button.textContent : '' };
  });
  await until(() => window.__game.state.mode === 'playing', 'a run replayed from the death screen');
  const replayed = await page(() => ({ label: window.__game.state.seed.label, kind: window.__game.state.seed.kind, depth: window.__game.state.wave }));
  check('Replay seed starts a new run on the same seed', replay.shown && replay.text === 'REPLAY SEED' && replayed.label === 'SMOKE LINK' && replayed.kind === 'seeded' && replayed.depth === 1, JSON.stringify({ replay, replayed }));
  const dailyReplay = await page(() => {
    const g = window.__game;
    g.die();
    g.quitToTitle();
    document.querySelector('#btn-daily').click();
    g.die();
    return { kind: g.state.seed.kind, hidden: document.querySelector('#death .btn-replay-seed').classList.contains('hidden') };
  });
  check('Replay seed is hidden for the Daily Pit', dailyReplay.kind === 'daily' && dailyReplay.hidden, JSON.stringify(dailyReplay));

  // Daily streak: one count per local day that clears a Daily Pit floor, kept on this device.
  await page(() => { localStorage.removeItem('dust-and-bone-streak-v1'); window.__game.quitToTitle(); });
  const noStreak = await page(() => ({ hidden: document.querySelector('#daily-streak').classList.contains('hidden'), text: document.querySelector('#daily-streak').textContent }));
  check('the title hides the Daily streak before one is earned', noStreak.hidden && noStreak.text === '', JSON.stringify(noStreak));
  const startDaily = async () => {
    await page(() => document.querySelector('#btn-daily').click());
    await until(() => window.__game.state.mode === 'playing' && window.__game.state.seed.kind === 'daily', 'a Daily Pit run');
  };
  const localDayInPage = () => page(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const today = await localDayInPage();
  await startDaily();
  await page(() => window.__game.nextFloor());
  const firstStored = await page(() => JSON.parse(localStorage.getItem('dust-and-bone-streak-v1') || 'null'));
  check('clearing a Daily Pit floor starts the streak', !!firstStored && firstStored.last === today && firstStored.count === 1, JSON.stringify(firstStored));
  await page(() => window.__game.nextFloor());
  await page(() => window.__game.quitToTitle());
  const shown = await page(() => ({ hidden: document.querySelector('#daily-streak').classList.contains('hidden'), text: document.querySelector('#daily-streak').textContent, stored: JSON.parse(localStorage.getItem('dust-and-bone-streak-v1') || 'null') }));
  check('the title shows the streak and a second floor the same day counts once', !shown.hidden && shown.text === 'Daily streak: 1 day' && shown.stored.count === 1 && shown.stored.last === today, JSON.stringify(shown));

  const yesterday = await page(() => {
    const d = new Date(); d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  await page((key) => localStorage.setItem('dust-and-bone-streak-v1', JSON.stringify({ last: key, count: 2 })), yesterday);
  await reload();
  const carried = await page(() => ({ hidden: document.querySelector('#daily-streak').classList.contains('hidden'), text: document.querySelector('#daily-streak').textContent }));
  check('a streak from yesterday still shows on the title', !carried.hidden && carried.text === 'Daily streak: 2 days', JSON.stringify(carried));
  await startDaily();
  await page(() => window.__game.nextFloor());
  await page(() => window.__game.quitToTitle());
  const raised = await page(() => ({ hidden: document.querySelector('#daily-streak').classList.contains('hidden'), text: document.querySelector('#daily-streak').textContent, stored: JSON.parse(localStorage.getItem('dust-and-bone-streak-v1') || 'null') }));
  check('clearing a floor today raises yesterday streak by one', !raised.hidden && raised.text === 'Daily streak: 3 days' && raised.stored.last === today && raised.stored.count === 3, JSON.stringify(raised));

  const twoDaysAgo = await page(() => {
    const d = new Date(); d.setDate(d.getDate() - 2);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  await page((key) => localStorage.setItem('dust-and-bone-streak-v1', JSON.stringify({ last: key, count: 5 })), twoDaysAgo);
  await reload();
  const missed = await page(() => ({ hidden: document.querySelector('#daily-streak').classList.contains('hidden'), text: document.querySelector('#daily-streak').textContent }));
  check('a missed day hides the old streak on the title', missed.hidden && missed.text === '', JSON.stringify(missed));
  await startDaily();
  await page(() => window.__game.nextFloor());
  await page(() => window.__game.quitToTitle());
  const reset = await page(() => ({ hidden: document.querySelector('#daily-streak').classList.contains('hidden'), text: document.querySelector('#daily-streak').textContent, stored: JSON.parse(localStorage.getItem('dust-and-bone-streak-v1') || 'null') }));
  check('clearing a floor after a missed day resets the streak to one', !reset.hidden && reset.text === 'Daily streak: 1 day' && reset.stored.last === today && reset.stored.count === 1, JSON.stringify(reset));

  // The music calms down on a results screen and drops in volume while paused.
  await startRun();
  await page(() => { window.__game.spawnAt('stalker', 12); });
  await until(() => window.__game.audio.mood === 'fight', 'the fight track');
  await page(() => window.__game.openPause());
  await until(() => window.__game.audio.musicDuck < 1, 'the music to turn down');
  check('pausing turns the music down', true);
  await page(() => window.__game.resumeGame());
  await until(() => window.__game.audio.musicDuck === 1, 'the music to come back');
  await page(() => window.__game.die());
  await until(() => window.__game.audio.mood === 'calm', 'the calm track');
  check('the death screen plays the calm track', true);
  await page(() => window.__game.restartRun());

  // Becoming champion: the story comes before the results, and keys turn its pages.
  const story = await page(() => {
    const g = window.__game;
    localStorage.removeItem('dust-and-bone-champion-v1');
    g.resetRun();
    g.showVictory();
    const shown = (sel) => document.querySelector(sel).getClientRects().length > 0;
    const first = { story: shown('#story'), results: shown('#victory-stats'), saved: !!localStorage.getItem('dust-and-bone-champion-v1') };
    g.continueEndless(); // a key press during the story only turns the page
    const after = { mode: g.state.mode, dots: document.querySelector('#story-dots').textContent };
    for (let i = 0; i < 3; i++) document.querySelector('#btn-story-next').click();
    return { first, after, done: { story: shown('#story'), results: shown('#victory-stats') } };
  });
  check('beating The Pulpit tells the champion story before the results', story.first.story && !story.first.results && story.first.saved && story.after.mode === 'victory' && story.after.dots === '◇ ◆ ◇ ◇' && !story.done.story && story.done.results, JSON.stringify(story));
  await page(() => window.__game.quitToTitle());
  check('the title screen remembers the champion', await page(() => document.querySelector('#champion-note').textContent.includes('CHAMPION')));
  await page(() => window.__game.startGame());
  await until(() => window.__game.state.mode === 'playing', 'a run after the champion story');

  // Echoes: a finished run leaves its best gun behind, and beating the echo wins it back.
  const left = await page(() => {
    const g = window.__game;
    localStorage.removeItem('dust-and-bone-echoes-v1');
    g.restartRun();
    g.beginFloor(2, 7);
    g.state.run.kills = 9;
    const gun = g.player.weapons[0].name;
    g.die();
    return { gun, list: g.echoes.list().map((e) => [e.depth, e.gun.name]), line: document.querySelector('#death-line').textContent };
  });
  check('a finished run leaves an echo with its best gun', left.list.length === 1 && left.list[0][0] === 2 && left.list[0][1] === left.gun && left.line.includes(left.gun), JSON.stringify(left));
  const reclaim = await page(() => {
    const g = window.__game;
    g.restartRun();
    g.beginFloor(2, 8);
    const remains = g.pickups.find((p) => p.kind === 'echo');
    if (!remains) return { found: false };
    g.state.nearestPickup = remains;
    g.tryInteract();
    const shade = g.enemies.find((e) => e.kind === 'shade');
    if (!shade) return { found: true };
    g.killEnemy(shade); // it is still rising, so shots would not land yet
    const gun = g.pickups.some((p) => p.kind === 'weapon' && p.weapon.name === remains.gun.name);
    g.enterPrep();
    return { found: true, woke: true, gun, left: g.echoes.list().length };
  });
  check('waking and beating your echo gives the gun back once', reclaim.woke && reclaim.gun && reclaim.left === 0, JSON.stringify(reclaim));
  await page(() => { localStorage.removeItem('dust-and-bone-echoes-v1'); window.__game.resetRun(); }); // leaves the prep room

  // Run history: a finished run adds one line, and the screen opens from the title.
  await page(() => { localStorage.removeItem('dust-and-bone-history-v1'); window.__game.quitToTitle(); });
  await page(() => localStorage.removeItem('dust-and-bone-history-v1'));
  await startRun();
  await page(() => { const g = window.__game; g.resumeGame(); g.state.run.kills = 3; g.state.run.floors = [{ d: 1, s: 42, g: 'swift' }]; g.die(); }); // a paused run cannot die
  await page(() => window.__game.quitToTitle());
  await page(() => document.querySelector('#btn-history').click());
  const history = await page(() => ({ open: !document.querySelector('#history').classList.contains('hidden'), runs: document.querySelectorAll('.history-run').length, text: document.querySelector('.history-run')?.textContent || '', floors: document.querySelectorAll('.history-floors li').length }));
  check('a finished run is listed once in Run History with its floor times', history.open && history.runs === 1 && history.text.includes('FELL AT DEPTH 1') && history.text.includes('3 kills') && history.floors === 1, JSON.stringify(history));
  await key('Escape', 'Escape');
  check('Esc closes Run History back to the title', await page(() => window.__game.state.mode === 'menu' && !window.__game.state.historyOpen && !document.querySelector('#menu').classList.contains('hidden')));
  await page(() => document.querySelector('#btn-history').click());
  await page(() => {
    window.__smokeClip = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__smokeClip = t; return Promise.resolve(); } } });
    document.querySelector('#btn-history-copy').click();
  });
  await sleep(50);
  const report = await page(() => ({ clip: window.__smokeClip, label: document.querySelector('#btn-history-copy').textContent }));
  check('Copy report copies the listed runs with floor times', report.label === 'REPORT COPIED' && report.clip.includes('fell at depth 1') && report.clip.includes('floors 1:0:42 swift'), JSON.stringify(report));
  const armed = await page(() => { const b = document.querySelector('#btn-history-clear'); b.click(); return { text: b.textContent, runs: window.__game.history.list().length }; });
  const cleared = await page(() => { document.querySelector('#btn-history-clear').click(); return window.__game.history.list().length; });
  check('clearing the history takes two presses', armed.runs === 1 && armed.text === 'PRESS AGAIN TO CLEAR' && cleared === 0, JSON.stringify({ armed, cleared }));
  await page(() => document.querySelector('#btn-history-close').click());
}
