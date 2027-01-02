// The war camp: the champion's button, the war map, both missions and failing one.
export default async function war({ page, until, key, check, gameSeconds, reload, startRun, draw }) {
  check('the war camp is hidden until you are champion', await page(() => document.querySelector('#btn-camp').classList.contains('hidden')));

  // The Field Codex: story pages open from the title and the pause screen, locked until met.
  await page(() => document.querySelector('#btn-codex').click());
  const lockedCodex = await page(() => ({
    open: window.__game.state.codexOpen,
    menuHidden: document.querySelector('#menu').classList.contains('hidden'),
    count: document.querySelector('#codex-count').textContent,
    locked: [...document.querySelectorAll('#codex-pages .codex-page.locked')].map((el) => el.dataset.page).join(),
    found: document.querySelectorAll('#codex-pages .codex-page.unlocked').length,
    hint: document.querySelector('#codex-pages .codex-page.locked .codex-hint')?.textContent || '',
  }));
  check('the field codex opens from the title with every page locked', lockedCodex.open && lockedCodex.menuHidden && lockedCodex.found === 0 && lockedCodex.count === '0 / 4 PAGES FOUND' && lockedCodex.locked === 'vey,ironmother,titheking,cinder' && /champion/i.test(lockedCodex.hint), JSON.stringify(lockedCodex));
  await page(() => document.querySelector('#btn-codex-close').click());
  check('the codex close button returns to the title', await page(() => !window.__game.state.codexOpen && document.querySelector('#codex').classList.contains('hidden') && !document.querySelector('#menu').classList.contains('hidden')));

  // A Pit run is waiting to be continued; the war must leave it alone.
  await startRun();
  await page(() => window.__game.beginFloor(2, 5));
  await page(() => localStorage.setItem('dust-and-bone-champion-v1', JSON.stringify({ since: '2026-01-01' })));
  await reload();
  const pitSave = await page(() => localStorage.getItem('dust-and-bone-run-v1'));
  const best = await page(() => document.querySelector('#menu-best-wave').textContent);

  await page(() => document.querySelector('#btn-codex').click());
  const veyPage = await page(() => ({
    count: document.querySelector('#codex-count').textContent,
    unlocked: [...document.querySelectorAll('#codex-pages .codex-page.unlocked')].map((el) => el.dataset.page).join(),
    name: document.querySelector('#codex-pages [data-page="vey"] h3')?.textContent || '',
  }));
  check('becoming champion unlocks the Marshal Vey page', veyPage.count === '1 / 4 PAGES FOUND' && veyPage.unlocked === 'vey' && veyPage.name === 'MARSHAL VEY', JSON.stringify(veyPage));
  await key('Escape', 'Escape');
  check('Esc closes the codex back to the title', await page(() => !window.__game.state.codexOpen && !document.querySelector('#menu').classList.contains('hidden')));

  await page(() => document.querySelector('#btn-camp').click());
  await until(() => window.__game.state.mode === 'playing' && window.__game.state.prep, 'the war camp');
  const camp = await page(() => {
    const g = window.__game;
    return { guns: g.player.weapons.filter(Boolean).map((w) => w.type), kinds: ['wartable', 'market', 'bench', 'training'].map((k) => g.pickups.some((p) => p.kind === k)) };
  });
  check('the champion arrives in camp with a war kit, table, market, bench and Training Post', camp.guns.join() === 'pistol,rifle' && camp.kinds.every(Boolean), JSON.stringify(camp));

  // The camp Training Post runs the same optional lesson as the safe room.
  const campPost = await page(() => {
    const g = window.__game, post = g.pickups.find((p) => p.kind === 'training');
    if (post) g.player.pos.set(post.x, 0, post.z + 1.2);
    return !!post;
  });
  await until(() => document.querySelector('#interact-prompt').textContent.includes('Training Post'), 'the camp Training Post prompt', 20);
  await key('KeyE', 'e');
  await until(() => document.querySelector('#train-title').textContent === 'LOOK' && !document.querySelector('#training-card').classList.contains('hidden'), 'the camp lesson card', 20);
  const campLesson = await page((hasPost) => ({
    post: hasPost,
    hidden: document.querySelector('#training-card').classList.contains('hidden'),
    kicker: document.querySelector('#train-kicker').textContent,
    foot: document.querySelector('#train-foot').textContent,
    practice: window.__game.state.practice,
    mode: window.__game.state.mode,
  }), campPost);
  check('the war camp Training Post runs the lesson and keeps the camp', campLesson.post && !campLesson.hidden && campLesson.kicker === 'TRAINING · OPTIONAL' && campLesson.foot.includes('Training Post') && !campLesson.practice && campLesson.mode === 'playing', JSON.stringify(campLesson));
  await key('KeyE', 'e');
  await until(() => document.querySelector('#training-card').classList.contains('hidden'), 'the camp lesson to stop', 20);
  await draw();

  const openMap = async () => {
    await page(() => {
      const g = window.__game, table = g.pickups.find((p) => p.kind === 'wartable');
      g.state.nearestPickup = table;
      g.tryInteract();
    });
  };
  await openMap();
  const map = await page(() => {
    const c = document.querySelector('#warmap-canvas');
    const seen = new Set(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((_, i) => i % 4001 === 0));
    return { mode: window.__game.state.mode, shades: seen.size, open: document.querySelectorAll('#warmap-missions button:not([disabled])').length };
  });
  check('the war table opens the painted map with two missions', map.mode === 'warmap' && map.shades > 20 && map.open === 2, JSON.stringify(map));
  await key('Escape', 'Escape');
  check('Esc puts the map away', await page(() => window.__game.state.mode === 'playing' && document.querySelector('#warmap').classList.contains('hidden')));

  const launch = async (id) => {
    await openMap();
    await page((m) => document.querySelector(`#warmap-missions [data-mission="${m}"]`).click(), id);
  };

  // Hunt: only the captain matters. The mission also carries one optional bounty.
  const gloryBeforeHunt = await page(() => window.__game.war.glory());
  await launch('hunt');
  const warBounty = await page(() => {
    const g = window.__game;
    const b = g.state.bounty;
    if (!b) return null;
    const text = document.querySelector('#hud-bounty').textContent;
    const hidden = document.querySelector('#hud-bounty').classList.contains('hidden');
    const seed = g.state.war.missionSeed;
    if (b.id === 'hunter') { g.bounty.event({ type: 'kill' }); g.bounty.event({ type: 'kill' }); g.bounty.event({ type: 'kill' }); }
    else if (b.id === 'brawler') g.bounty.event({ type: 'kill', melee: true });
    else if (b.id === 'chest') g.bounty.event({ type: 'chest' });
    else if (b.id === 'untouched') g.bounty.tick(20);
    return { id: b.id, text, hidden, seed, reward: b.reward };
  });
  check('a war mission shows one bounty with a small glory reward from its seed', !!warBounty && !warBounty.hidden && warBounty.text.includes('BOUNTY ·') && warBounty.text.includes('+20 glory') && !warBounty.text.includes('+$') && typeof warBounty.seed === 'number' && warBounty.reward && warBounty.reward.glory === 20 && !warBounty.reward.credits, JSON.stringify(warBounty));
  const hunt = await page(() => {
    const g = window.__game;
    g.player.hp = g.player.maxHp = 100000;
    // A dungeon mission's clock starts when you leave the entry room, so it is
    // running by the time the captain is found. Start it here for a clock bounty.
    g.state.clock.started = true;
    g.state.clock.active = true;
    const marked = g.state.floorSpawns.find((s) => s.captain);
    if (!marked) return { marked: false };
    g.wakeRoom(marked.room);
    const marn = g.enemies.find((e) => e.captain);
    return { marked: true, name: marn.barEl.querySelector('.eb-name').textContent, big: marn.maxHp > marn.info.hp * 4, others: g.state.floorSpawns.filter((s) => !s.awake).length };
  });
  check('a hunt has one tough, named captain', hunt.marked && hunt.name === 'RIG BOSS MARN' && hunt.big, JSON.stringify(hunt));
  await gameSeconds(1);
  await page(() => window.__game.killEnemy(window.__game.enemies.find((e) => e.captain)));
  check('killing the captain completes the mission', await page(() => window.__game.state.war.cleared && window.__game.state.gateOpen));
  check('winning a war mission unlocks War Party', await page(() => !!JSON.parse(localStorage.getItem('dust-and-bone-trophies-v1') || '{}').unlocked?.['war-party']));
  const bountyPaid = await page((beforeGlory) => {
    const g = window.__game;
    return { paid: g.state.bounty?.paid === true, done: g.state.bounty?.done === true, bonus: g.state.bounty?.glory, gained: g.war.glory() - beforeGlory, saved: JSON.parse(localStorage.getItem('dust-and-bone-war-v1')).glory, gate: document.querySelector('#gate-sub').textContent };
  }, gloryBeforeHunt);
  check('meeting the war bounty pays its small glory reward with the mission', bountyPaid.paid && bountyPaid.done && bountyPaid.bonus === 20 && bountyPaid.gained >= 100 + 20 + 3 && bountyPaid.saved === gloryBeforeHunt + bountyPaid.gained && bountyPaid.gate.includes('glory'), JSON.stringify(bountyPaid));
  const through = () => page(() => { const g = window.__game, p = g.state.layout.portal; g.player.pos.set(p.x, 0, p.z); });
  await through();
  await until(() => window.__game.state.prep, 'the ride back to camp');
  check('the gate leads back to camp and counts the win', await page(() => JSON.parse(localStorage.getItem('dust-and-bone-war-v1')).won.hunt === 1 && window.__game.pickups.some((p) => p.kind === 'wartable')));

  // Hold: every wave must die.
  await launch('hold');
  const waves = await page(() => window.__game.state.pit.waves);
  for (let i = 0; i < waves; i++) {
    await page((n) => { const g = window.__game; g.player.hp = g.player.maxHp = 100000; g.startPitWave(n); }, i);
    await until(() => window.__game.state.pit.queue.length === 0, 'the wave to arrive', 30);
    // Enemies still rising cannot be shot yet, so end them directly.
    await page(() => { const g = window.__game; for (const e of [...g.enemies]) if (!e.dead) g.killEnemy(e); });
    await gameSeconds(0.2);
  }
  check('holding the post through every wave completes it', waves >= 3 && await page(() => window.__game.state.war.cleared), String(waves));
  await through();
  await until(() => window.__game.state.prep, 'the ride back to camp');

  // Both missions won: the Iron Mother comes out.
  await page(() => window.__game.openPause());
  await page(() => document.querySelector('#btn-pause-codex').click());
  const metCodex = await page(() => ({
    open: window.__game.state.codexOpen,
    pauseHidden: document.querySelector('#pause').classList.contains('hidden'),
    count: document.querySelector('#codex-count').textContent,
    unlocked: [...document.querySelectorAll('#codex-pages .codex-page.unlocked')].map((el) => el.dataset.page).join(),
    locked: [...document.querySelectorAll('#codex-pages .codex-page.locked')].map((el) => el.dataset.page).join(),
    text: document.querySelector('#codex-pages [data-page="ironmother"] p')?.textContent || '',
  }));
  check('the pause screen opens the codex and both wins unlock the Iron Mother', metCodex.open && metCodex.pauseHidden && metCodex.count === '2 / 4 PAGES FOUND' && metCodex.unlocked === 'vey,ironmother' && metCodex.locked === 'titheking,cinder' && metCodex.text.length > 40, JSON.stringify(metCodex));
  await key('Escape', 'Escape');
  check('Esc returns from the codex to the pause screen', await page(() => !window.__game.state.codexOpen && window.__game.state.mode === 'paused' && !document.querySelector('#pause').classList.contains('hidden')));
  await page(() => window.__game.resumeGame());
  await openMap();
  check('winning both missions opens the Iron Mother', await page(() => !!document.querySelector('#warmap-missions [data-mission="mother"]')));
  await page(() => document.querySelector('#warmap-missions [data-mission="mother"]').click());
  await until(() => window.__game.enemies.some((e) => e.kind === 'ironmother' && !e.spawning), 'the Crusher to arrive', 30);
  const rig = await page(() => {
    const g = window.__game, e = g.enemies.find((x) => x.kind === 'ironmother');
    window.__rig = e;
    g.player.hp = g.player.maxHp = 100000;
    const parts = (flag) => e.model.hitProxies.filter((m) => m.userData[flag]).length;
    const lost = (opts) => { const before = e.hp; g.applyDamage(e, 100, opts); return before - e.hp; };
    const rider = lost({ weak: true }), plate = lost({ weak: false });
    const wheels = e.preacher.hp;
    g.applyDamage(e, 100, { preacher: true, weak: false });
    return { land: g.state.layout.land, boss: g.state.boss === e, parts: [parts('weak'), parts('preacher')], rider, plate, wheels: wheels - e.preacher.hp };
  });
  check('she is fought on the salt, with a rider and wheels to aim at', rig.land === 'salt' && rig.boss && rig.parts.every(Boolean), JSON.stringify(rig));
  check('the plating turns shots that the rider and wheels take', rig.rider === 100 && rig.plate < 50 && rig.wheels === 100, JSON.stringify(rig));

  // Aim it at a crag: it must stop there, stunned.
  await page(() => {
    const e = window.__rig, rock = window.__game.state.layout.pillars[0];
    e.x = rock.x - 8;
    e.z = rock.z;
    Object.assign(e.rig, { mode: 'charge', t: 2, heading: Math.PI / 2 });
  });
  await until(() => window.__rig.rig.mode === 'stall', 'the Crusher to hit the rock', 30);
  check('ramming a rock stuns it', await page(() => window.__rig.charge?.phase === 'stall'));
  await page(() => window.__game.applyDamage(window.__rig, 1e6, { preacher: true }));
  check('broken wheels strand it and loosen the plating', await page(() => {
    const g = window.__game, e = window.__rig, before = e.hp;
    g.applyDamage(e, 100, { weak: false });
    return e.preacher.hp === 0 && before - e.hp >= 100;
  }));
  await draw();
  const beforeMother = await page(() => ({ credits: window.__game.state.credits, glory: window.__game.war.glory(), paid: JSON.parse(localStorage.getItem('dust-and-bone-champion-v1') || '{}').rankRewards || 0 }));
  await page(() => window.__game.applyDamage(window.__rig, 1e6, { weak: true }));
  await gameSeconds(0.3);
  check('killing her completes the mission', await page(() => window.__game.state.war.cleared && window.__game.state.gateOpen));
  const spoils = await page(() => ({ glory: window.__game.war.glory(), ram: window.__game.pickups.some((p) => p.weapon?.name === 'Mother’s Ram'), saved: JSON.parse(localStorage.getItem('dust-and-bone-war-v1')).glory }));
  check('she drops her relic, and three wins have banked glory', spoils.ram && spoils.glory >= 600 && spoils.saved === spoils.glory, JSON.stringify(spoils));
  const rank = await page((b) => {
    const g = window.__game;
    const glory = g.war.glory();
    const tiers = [[300, 100], [800, 250], [1600, 500], [3000, 1000]];
    const crossed = tiers.filter(([at]) => b.glory < at && glory >= at);
    const reward = crossed.reduce((n, [, c]) => n + c, 0);
    const profile = JSON.parse(localStorage.getItem('dust-and-bone-champion-v1') || 'null') || {};
    const banner = document.querySelector('#wave-banner').textContent;
    return {
      glory, crossed: crossed.length, reward, creditsUp: g.state.credits - b.credits,
      paid: profile.rankRewards || 0, paidBefore: b.paid, expectedPaid: tiers.filter(([at]) => glory >= at).length,
      bannerUp: banner.includes('YOU ARE NOW'), bannerRank: banner.includes('YOU ARE NOW') || banner.includes('THE IRON MOTHER FALLS'),
      gate: document.querySelector('#gate-sub').textContent,
    };
  }, beforeMother);
  check('a rank-up pays its credits once and saves the paid ranks in the champion profile', rank.paid === rank.expectedPaid && rank.paid === rank.paidBefore + rank.crossed && (rank.reward > 0 ? rank.creditsUp >= rank.reward && rank.bannerUp && rank.gate.includes(`+${rank.reward} credits`) : rank.creditsUp >= 0 && rank.bannerRank), JSON.stringify(rank));
  // The Ram shoves an ordinary enemy away.
  check('the relic shoves what it hits', await page(() => {
    const g = window.__game, p = g.player.pos;
    const target = g.spawnEnemy('stalker', p.x, p.z - 5);
    target.spawning = false;
    target.hp = target.maxHp = 100000;
    const w = { name: 'Mother’s Ram', effect: 'ram', element: 'none', rarity: 'legendary', stats: { damage: 1 } };
    const before = Math.hypot(target.x - p.x, target.z - p.z);
    g.handleOnHit(w, target, 1, null);
    const moved = Math.hypot(target.x - p.x, target.z - p.z) - before;
    g.killEnemy(target);
    return moved > 0.2;
  }));
  await through();
  await until(() => window.__game.state.prep, 'the ride back to camp');

  // Raid: only the supply piles matter.
  await launch('raid');
  await gameSeconds(1);
  const raid = await page(() => {
    const g = window.__game, piles = g.enemies.filter((e) => e.info.prop);
    g.player.hp = g.player.maxHp = 100000;
    const kills = g.state.run.kills, hp = piles[0].hp;
    g.applyDamage(piles[0], 10);
    const hit = piles[0].hp < hp;
    g.applyDamage(piles[0], 1e7);
    return { piles: piles.length, hit, noKill: g.state.run.kills === kills, open: g.state.war.cleared, rays: g.state.rayTargets.length > 0 };
  });
  check('a raid has three supply piles that take damage and count as no kill', raid.piles === 3 && raid.hit && raid.noKill && !raid.open, JSON.stringify(raid));
  await gameSeconds(1);
  check('a burned pile leaves its wreck standing', await page(() => window.__game.enemies.filter((e) => e.info.prop).length === 3));
  await page(() => { const g = window.__game; for (const e of g.enemies.filter((x) => x.info.prop)) g.applyDamage(e, 1e7); });
  check('burning every pile completes the raid with guards unfought', await page(() => window.__game.state.war.cleared && window.__game.state.gateOpen && !window.__game.enemies.some((e) => !e.dead)));
  await through();
  await until(() => window.__game.state.prep, 'the ride back to camp');

  // Falling costs nothing but the mission.
  const before = await page(() => window.__game.player.weapons.map((w) => w && w.name).join());
  await launch('hunt');
  await page(() => { window.__game.player.weapons[2] = window.__game.player.weapons[0]; window.__game.die(); });
  check('falling on a mission shows the map, not the death screen', await page(() => window.__game.state.mode === 'warmap' && document.querySelector('#warmap-line').textContent.includes('You fell')));
  await new Promise((done) => setTimeout(done, 1000));
  await page(() => document.querySelector('#btn-warmap-close').click());
  check('you return to camp with what you rode out with', await page((guns) => window.__game.state.prep && window.__game.player.hp === window.__game.player.maxHp && window.__game.player.weapons.map((w) => w && w.name).join() === guns, before));

  await launch('hold');
  await page(() => window.__game.openPause());
  await page(() => document.querySelector('#btn-pause-restart').click());
  check('a mission can be given up from the pause screen', await page(() => window.__game.state.prep && window.__game.state.mode === 'playing' && !window.__game.state.war.mission));

  await page(() => { window.__game.openPause(); window.__game.quitToTitle(); });
  const after = await page(() => ({ pit: localStorage.getItem('dust-and-bone-run-v1'), best: document.querySelector('#menu-best-wave').textContent }));
  check('the war leaves the saved Pit run and best depth alone', !!pitSave && after.pit === pitSave && after.best === best, JSON.stringify({ same: after.pit === pitSave, best, now: after.best }));
  await reload();
  await page(() => document.querySelector('#btn-camp').click());
  await until(() => window.__game.state.mode === 'playing' && window.__game.state.prep, 'the war camp again');
  check('the camp remembers your gear after a reload', await page((guns) => window.__game.player.weapons.map((w) => w && w.name).join() === guns, before));
}
