// The death screen, the music, the champion story and echoes.
export default async function endings({ page, until, sleep, key, check, startRun, reload }) {
  await startRun();
  // Echo time: a bank lets you rise where you fell; without one the run ends.
  await page(() => { const g = window.__game; g.beginFloor(3); g.state.echoBank = 45; g.player.pos.x += 1; g.die(); });
  check('a banked run offers echo time', await page(() => window.__game.state.mode === 'echo' && document.querySelector('#echo-left').textContent === '0:45'));
  await sleep(1000);
  await page(() => document.querySelector('#btn-echo-rise').click());
  const risen = await page(() => { const g = window.__game; return { mode: g.state.mode, hp: g.player.hp, max: g.player.maxHp, left: g.state.clock.left, bank: g.state.echoBank, depth: g.state.wave, label: document.querySelector('#ash-clock-label').textContent }; });
  check('rising keeps the floor and runs the banked clock', risen.mode === 'playing' && risen.hp === risen.max && risen.left <= 45 && risen.left > 30 && risen.bank === 0 && risen.depth === 3, JSON.stringify(risen));
  await page(() => { const g = window.__game; g.die(); });
  check('Run History keeps the echo time spent and the trophy unlocks', await page(() => {
    const run = JSON.parse(localStorage.getItem('dust-and-bone-history-v1'))[0];
    return run.echoSpent === 45 && !!JSON.parse(localStorage.getItem('dust-and-bone-trophies-v1')).unlocked['second-wind'];
  }));
  check('an empty bank ends the run', await page(() => window.__game.state.mode === 'dead'));
  await sleep(1000);
  await page(() => document.querySelector('#btn-retry').click());
  await until(() => window.__game.state.mode === 'playing', 'a new run');
  await page(() => { const g = window.__game; g.beginFloor(2); g.state.echoBank = 30; g.sealFloor(); });
  check('running out of time offers echo time too', await page(() => window.__game.state.mode === 'echo'));
  await sleep(1000);
  await page(() => document.querySelector('#btn-echo-end').click());
  check('letting go seals the run', await page(() => window.__game.state.mode === 'sealed'));
  await sleep(1000);
  await page(() => document.querySelector('#btn-sealed-retry').click());
  await until(() => window.__game.state.mode === 'playing', 'a new run');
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
  const creditsBefore = await page(() => window.__game.state.credits);
  await page(() => window.__game.nextFloor());
  const creditsAfter = await page(() => window.__game.state.credits);
  await page(() => window.__game.quitToTitle());
  const raised = await page(() => ({ hidden: document.querySelector('#daily-streak').classList.contains('hidden'), text: document.querySelector('#daily-streak').textContent, stored: JSON.parse(localStorage.getItem('dust-and-bone-streak-v1') || 'null'), reward: Number(localStorage.getItem('dust-and-bone-streak-reward-v1') || 0), trophy: !!JSON.parse(localStorage.getItem('dust-and-bone-trophies-v1') || '{}').unlocked?.['three-days'] }));
  check('clearing a floor today raises yesterday streak by one, pays 50 credits once and unlocks Three Days Running', !raised.hidden && raised.text === 'Daily streak: 3 days' && raised.stored.last === today && raised.stored.count === 3 && raised.reward === 3 && raised.trophy && creditsAfter >= creditsBefore + 50, JSON.stringify({ raised, creditsBefore, creditsAfter }));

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

  // The music turns to a dirge on a death screen and drops in volume while paused.
  await startRun();
  await page(() => { window.__game.spawnAt('stalker', 12); });
  await until(() => window.__game.audio.mood === 'fight', 'the fight track');
  await page(() => window.__game.openPause());
  await until(() => window.__game.audio.musicDuck < 1, 'the music to turn down');
  check('pausing turns the music down', true);
  await page(() => window.__game.resumeGame());
  await until(() => window.__game.audio.musicDuck === 1, 'the music to come back');
  await page(() => window.__game.die());
  await until(() => window.__game.audio.mood === 'dead', 'the death dirge');
  check('the death screen plays the dirge', true);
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
  check('Copy report copies the listed runs with floor times and per-depth totals', report.label === 'REPORT COPIED' && report.clip.includes('fell at depth 1') && report.clip.includes('floors 1:0:42 swift') && report.clip.includes('depth totals') && report.clip.includes('depth 1: 1 floor · clear time 0:42 · avg 0:42 · swift 1 / steady 0 / scraped 0 · 1 run ended here'), JSON.stringify(report));
  const card = await page(() => new Promise((resolve) => {
    let name = '', type = '', size = 0;
    const create = URL.createObjectURL;
    const origClick = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = (blob) => { type = blob.type; size = blob.size; return create.call(URL, blob); };
    HTMLAnchorElement.prototype.click = function () { name = this.download; };
    const button = document.querySelector('.history-card-btn');
    button.click();
    const started = Date.now();
    const wait = () => {
      if (name || Date.now() - started > 2000) {
        HTMLAnchorElement.prototype.click = origClick;
        URL.createObjectURL = create;
        resolve({ name, type, size, label: button.textContent });
        return;
      }
      setTimeout(wait, 30);
    };
    wait();
  }));
  check('Run History saves a run as a PNG card', card.name.startsWith('dust-and-bone-run-') && card.name.endsWith('.png') && card.type === 'image/png' && card.size > 1000 && card.label === 'CARD SAVED', JSON.stringify(card));
  const armed = await page(() => { const b = document.querySelector('#btn-history-clear'); b.click(); return { text: b.textContent, runs: window.__game.history.list().length }; });
  const cleared = await page(() => { document.querySelector('#btn-history-clear').click(); return window.__game.history.list().length; });
  check('clearing the history takes two presses', armed.runs === 1 && armed.text === 'PRESS AGAIN TO CLEAR' && cleared === 0, JSON.stringify({ armed, cleared }));
  await page(() => document.querySelector('#btn-history-close').click());

  // Save transfer: export a code, copy and download it, then import it into a fresh save.
  await page(() => {
    localStorage.setItem('dust-and-bone-record-v1', JSON.stringify({ bestWave: 4, totalKills: 120, legendaries: 2 }));
    localStorage.setItem('dust-and-bone-daily-v1', JSON.stringify({ date: '2099-01-02', depth: 7, kills: 77 }));
    localStorage.setItem('dust-and-bone-weekly-v1', JSON.stringify({ week: '2099-01-05', depth: 5, kills: 44 }));
    localStorage.setItem('dust-and-bone-streak-v1', JSON.stringify({ last: '2099-01-02', count: 4 }));
    localStorage.setItem('dust-and-bone-practice-v1', JSON.stringify({ tyrant: 42.4 }));
    localStorage.setItem('dust-and-bone-access-v1', JSON.stringify({ colorblind: true, captions: true }));
    localStorage.setItem('dust-and-bone-settings-v1', JSON.stringify({ tutorialDone: true, volume: 0.2, sensitivity: 2, invertY: true }));
    const gun = window.__game.generateWeapon({ type: 'pistol', rarity: 'rare', level: 2 });
    localStorage.setItem('smoke-gun-name', gun.name);
    localStorage.setItem('dust-and-bone-trophies-v1', JSON.stringify({ unlocked: { 'first-blood': true, 'second-wind': true }, counters: { scrapped: 7, deaths: 2 } }));
    localStorage.setItem('dust-and-bone-echoes-v1', JSON.stringify([{ depth: 3, gun, at: 1760000000000 }]));
    localStorage.setItem('dust-and-bone-history-v1', JSON.stringify([{ id: 1760000000001, seed: 'SMOKE LINK', outcome: 'fell', depth: 3, kills: 12, seconds: 100, grades: { swift: 1, steady: 0, scraped: 0 }, gun: 'Test Gun', floors: [{ d: 1, s: 42, g: 'swift' }] }]));
  });
  await reload();
  await page(() => document.querySelector('#btn-export-save').click());
  const exported = await page(() => ({ open: !document.querySelector('#transfer').classList.contains('hidden'), hidden: document.querySelector('#menu').classList.contains('hidden'), code: document.querySelector('#transfer-code').value, status: document.querySelector('#transfer-status').textContent }));
  check('Export save opens a save code on the title', exported.open && exported.hidden && exported.code.startsWith('DB1-') && exported.code.length > 800 && exported.code.length < 40000 && exported.status === 'Code ready. Copy or download it.', JSON.stringify({ ...exported, code: `${exported.code.length} chars` }));
  await page(() => {
    window.__smokeClip = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__smokeClip = t; return Promise.resolve(); } } });
    document.querySelector('#btn-transfer-copy').click();
  });
  await sleep(50);
  const copiedCode = await page(() => ({ clip: window.__smokeClip, status: document.querySelector('#transfer-status').textContent }));
  check('Copy code puts the save code on the clipboard', copiedCode.clip === exported.code && copiedCode.status === 'Save code copied.', JSON.stringify(copiedCode));
  const downloadedCode = await page(() => {
    let name = '', size = 0;
    const create = URL.createObjectURL;
    const origClick = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = (blob) => { size = blob.size; return create.call(URL, blob); };
    HTMLAnchorElement.prototype.click = function () { name = this.download; };
    document.querySelector('#btn-transfer-download').click();
    HTMLAnchorElement.prototype.click = origClick;
    URL.createObjectURL = create;
    return { name, size, status: document.querySelector('#transfer-status').textContent };
  });
  check('Download code saves the code as a text file', downloadedCode.name === 'dust-and-bone-save.txt' && downloadedCode.size > 10 && downloadedCode.status === 'Downloaded dust-and-bone-save.txt.', JSON.stringify(downloadedCode));
  await page(() => document.querySelector('#btn-transfer-close').click());
  check('Closing Save Transfer returns to the title', await page(() => !window.__game.state.transferOpen && !document.querySelector('#menu').classList.contains('hidden') && document.querySelector('#transfer').classList.contains('hidden')));

  await page(() => {
    localStorage.setItem('dust-and-bone-record-v1', JSON.stringify({ bestWave: 1, totalKills: 10, legendaries: 0 }));
    localStorage.setItem('dust-and-bone-settings-v1', JSON.stringify({ tutorialDone: true }));
    localStorage.setItem('dust-and-bone-daily-v1', JSON.stringify({ date: '2099-01-01', depth: 30, kills: 1 }));
    localStorage.setItem('dust-and-bone-weekly-v1', JSON.stringify({ week: '2099-01-05', depth: 9, kills: 1 }));
    localStorage.setItem('dust-and-bone-streak-v1', JSON.stringify({ last: '2099-01-01', count: 9 }));
    localStorage.setItem('dust-and-bone-practice-v1', JSON.stringify({ tyrant: 50, mother: 70 }));
    localStorage.setItem('dust-and-bone-access-v1', JSON.stringify({ colorblind: false, captions: false }));
    localStorage.setItem('dust-and-bone-trophies-v1', JSON.stringify({ unlocked: { champion: true }, counters: { scrapped: 80, deaths: 1 } }));
    localStorage.removeItem('dust-and-bone-echoes-v1');
    localStorage.removeItem('dust-and-bone-history-v1');
  });
  await reload();
  await page(() => document.querySelector('#btn-import-save').click());
  const importOpen = await page(() => ({ open: !document.querySelector('#transfer').classList.contains('hidden'), empty: document.querySelector('#transfer-code').value === '', status: document.querySelector('#transfer-status').textContent }));
  await page((code) => { document.querySelector('#transfer-code').value = code; document.querySelector('#btn-transfer-import').click(); }, exported.code);
  const imported = await page(() => ({
    record: JSON.parse(localStorage.getItem('dust-and-bone-record-v1') || '{}'),
    settings: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}'),
    daily: JSON.parse(localStorage.getItem('dust-and-bone-daily-v1') || 'null'),
    weekly: JSON.parse(localStorage.getItem('dust-and-bone-weekly-v1') || 'null'),
    streak: JSON.parse(localStorage.getItem('dust-and-bone-streak-v1') || 'null'),
    practice: JSON.parse(localStorage.getItem('dust-and-bone-practice-v1') || 'null'),
    access: JSON.parse(localStorage.getItem('dust-and-bone-access-v1') || 'null'),
    colorblind: document.querySelector('#set-colorblind').textContent,
    captions: document.querySelector('#set-captions').textContent,
    trophies: JSON.parse(localStorage.getItem('dust-and-bone-trophies-v1') || '{}'),
    echoes: JSON.parse(localStorage.getItem('dust-and-bone-echoes-v1') || '[]'),
    history: JSON.parse(localStorage.getItem('dust-and-bone-history-v1') || '[]'),
    gunName: localStorage.getItem('smoke-gun-name'),
    echoNote: document.querySelector('#echo-note').textContent,
    title: { wave: document.querySelector('#menu-best-wave').textContent, kills: document.querySelector('#menu-best-kills').textContent, legs: document.querySelector('#menu-best-legs').textContent, sensitivity: document.querySelector('#set-sensitivity').value, invert: document.querySelector('#set-invert').textContent },
    status: document.querySelector('#transfer-status').textContent,
    error: document.querySelector('#transfer-status').classList.contains('error'),
  }));
  check('Import save opens an empty code box', importOpen.open && importOpen.empty && importOpen.status === 'Paste a save code, then press Import code.', JSON.stringify(importOpen));
  check('Import restores records and settings and merges the Daily and Weekly bests and streak', imported.record.bestWave === 4 && imported.record.totalKills === 120 && imported.record.legendaries === 2 && imported.settings.volume === 0.2 && imported.settings.sensitivity === 2 && imported.settings.invertY === true && imported.title.wave === '4' && imported.title.kills === '120' && imported.title.legs === '2' && imported.title.sensitivity === '200' && imported.title.invert === 'ON' && imported.daily?.date === '2099-01-02' && imported.daily?.depth === 7 && imported.daily?.kills === 77 && imported.weekly?.week === '2099-01-05' && imported.weekly?.depth === 9 && imported.streak?.last === '2099-01-02' && imported.streak?.count === 4 && imported.status === 'Imported. Best depth 4, 120 kills, 2 legendaries. Settings restored.' && !imported.error, JSON.stringify(imported));
  check('Import keeps the faster practice times and takes the colorblind and captions switches', imported.practice?.tyrant === 42.4 && imported.practice?.mother === 70 && imported.access?.colorblind === true && imported.access?.captions === true && imported.colorblind === 'ON' && imported.captions === 'ON', JSON.stringify({ practice: imported.practice, access: imported.access, colorblind: imported.colorblind, captions: imported.captions }));
  await page(() => document.querySelector('#btn-practice').click());
  const practiceBests = await page(() => ({ tyrant: document.querySelector('#practice-panel [data-best="tyrant"]').textContent, mother: document.querySelector('#practice-panel [data-best="mother"]').textContent }));
  check('Import shows the imported practice best times on the title panel', practiceBests.tyrant === 'BEST 0:42' && practiceBests.mother === 'BEST 1:10', JSON.stringify(practiceBests));
  await page(() => document.querySelector('#btn-practice').click());
  check('Import merges trophies, echoes and run history', imported.trophies.unlocked['first-blood'] === true && imported.trophies.unlocked['second-wind'] === true && imported.trophies.unlocked.champion === true && imported.trophies.counters.scrapped === 80 && imported.trophies.counters.deaths === 2 && imported.echoes.length === 1 && imported.echoes[0].depth === 3 && imported.echoes[0].gun.name === imported.gunName && imported.echoes[0].gun.rarity === 'rare' && imported.history.length === 1 && imported.history[0].id === 1760000000001 && imported.history[0].kills === 12 && imported.echoNote.includes('DEPTH 3'), JSON.stringify({ trophies: imported.trophies, echoes: imported.echoes.length, history: imported.history.length, note: imported.echoNote }));
  await page(() => { document.querySelector('#transfer-code').value = 'not a save'; document.querySelector('#btn-transfer-import').click(); });
  const rejectedCode = await page(() => ({ status: document.querySelector('#transfer-status').textContent, error: document.querySelector('#transfer-status').classList.contains('error'), record: JSON.parse(localStorage.getItem('dust-and-bone-record-v1') || '{}') }));
  check('a bad save code is rejected and changes nothing', rejectedCode.error && rejectedCode.status === 'That is not a DUST & BONE save code.' && rejectedCode.record.bestWave === 4 && rejectedCode.record.totalKills === 120, JSON.stringify(rejectedCode));
  await key('Escape', 'Escape');
  check('Esc closes Save Transfer back to the title', await page(() => window.__game.state.mode === 'menu' && !window.__game.state.transferOpen && !document.querySelector('#menu').classList.contains('hidden') && document.querySelector('#transfer').classList.contains('hidden')));
}
