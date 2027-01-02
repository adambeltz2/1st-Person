// Picking up guns, the Cursed Chest, the Ash Market, the bench and the minimap marks.
export default async function loot({ page, until, key, check, startRun }) {
  await startRun();
  // Loot on the floor, the chest, the Ash Market and the end screen.
  await page(() => {
    const g = window.__game;
    g.beginFloor(1, 1); window.__quiet(); window.__still('husk', 60, 60);
    g.player.weapons[2] = g.player.weapons[3] = null;
    g.state.stash = [];
    const drop = g.give({ legendary: false });
    window.__walked = drop.weapon;
    Object.assign(drop, { x: g.player.pos.x, z: g.player.pos.z, y: 0, vx: 0, vz: 0, vy: 0, settled: true });
  });
  await until(() => window.__game.player.weapons.includes(window.__walked) || window.__game.state.stash.includes(window.__walked), 'a gun to be picked up');
  check('walking over a gun picks it up', true);

  const chest = await page(() => {
    const g = window.__game;
    for (let seed = 1; seed < 100; seed++) {
      g.beginFloor(3, seed);
      const c = g.state.layout.chest;
      if (!c) continue;
      window.__quiet();
      window.__chestPos = { x: c.x, z: c.z };
      g.player.pos.set(c.x + 1.2, 0, c.z);
      return true;
    }
    return false;
  });
  await until(() => document.querySelector('#interact-prompt').textContent.includes('Cursed Chest'), 'the chest prompt');
  const chestSample = () => page(() => {
    const g = window.__game;
    const p0 = { x: g.player.pos.x, z: g.player.pos.z };
    g.player.pos.x = -999; g.player.pos.z = -999; // keep the player arrow off the mark
    g.drawMinimap(1);
    const pt = g.minimapPoint(window.__chestPos.x, window.__chestPos.z);
    const d = document.getElementById('minimap').getContext('2d').getImageData(Math.floor(pt.x), Math.floor(pt.y), 1, 1).data;
    g.player.pos.x = p0.x; g.player.pos.z = p0.z;
    return [d[0], d[1], d[2]];
  });
  const chestMark = await chestSample();
  await key('KeyE', 'e');
  check('the chest stays sealed while the floor is not clear', await page(() => (({ opened, foes }) => !opened && !foes)(window.__game.pickups.find((p) => p.kind === 'chest'))));
  await page(() => { const g = window.__game, s = g.state; s.floorSpawns = []; for (const e of g.enemies) e.dead = true; s.waveInProgress = false; s.floorCleared = true; });
  await until(() => /Risk it/.test(document.querySelector('#interact-prompt').textContent), 'the open-chest prompt');
  await key('KeyE', 'e');
  check('a cursed chest opens after the floor is clear', chest && await page(() => window.__game.enemies.filter((e) => !e.dead).length >= 3));
  const loot = await page(() => window.__game.pickups.filter((p) => p.kind === 'gear').length);
  const chestMarkAfter = await chestSample();
  check('the minimap marks the chest in purple until it opens', chestMark.join() === '192,75,255' && chestMarkAfter.join() !== '192,75,255', `${chestMark} -> ${chestMarkAfter}`);
  await page(() => { for (const e of window.__game.enemies) e.dead = true; });
  await page((before) => new Promise((done) => { const t = setInterval(() => { if (window.__game.pickups.filter((p) => p.kind === 'gear').length > before) { clearInterval(t); done(); } }, 100); setTimeout(() => { clearInterval(t); done(); }, 8000); }), loot);
  check('the chest loot drops once its guards are dead', await page((before) => window.__game.pickups.filter((p) => p.kind === 'gear').length > before, loot));

  await page(() => { const g = window.__game; g.beginFloor(1, 1); g.enterPrep(); g.state.credits = 9999; g.openMarket(g.pickups.find((p) => p.kind === 'market')); });
  check('the Ash Market opens', await page(() => window.__game.state.mode === 'market'));
  await page(() => document.querySelector('#market-items button[data-item]:not([disabled])')?.click());
  check('the Ash Market sells', await page(() => window.__game.state.credits < 9999));
  await key('Escape', 'Escape');
  check('the Ash Market closes', await page(() => window.__game.state.mode === 'playing'));

  // The prep room bench lists spares, pays salvage and keeps worn gear and the held gun out.
  await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    g.enterPrep();
    g.state.credits = 50;
    g.player.bag.length = 0;
    g.player.weapons[1] = g.player.weapons[2] = g.player.weapons[3] = null;
    g.player.slot = 0; // the pistol is in hand, so it is not a spare
    window.__benchGear = g.generateGear({ slot: 'mask', rarity: 'common', level: 1 });
    g.player.bag.push(window.__benchGear);
    g.openBench();
  });
  const benchOpen = await page(() => ({
    mode: window.__game.state.mode,
    shown: !document.getElementById('bench').classList.contains('hidden'),
    rows: [...document.querySelectorAll('#bench-items .bench-row .bench-name')].map((n) => n.textContent),
    button: document.querySelector('#bench-items [data-bench-salvage="gear:0"]')?.textContent || '',
    gearName: window.__benchGear.name,
  }));
  const benchRefund = Number((benchOpen.button.match(/\$(\d+)/) || [])[1] || 0);
  check('the bench lists only the spare gear with its salvage price', benchOpen.mode === 'bench' && benchOpen.shown && benchOpen.rows.length === 1 && benchOpen.rows[0] === benchOpen.gearName && benchRefund > 0 && benchOpen.button.startsWith('SALVAGE $'), JSON.stringify(benchOpen));
  await page(() => document.querySelector('#bench-items [data-bench-salvage="gear:0"]').click());
  const benchPaid = await page(() => ({
    credits: window.__game.state.credits,
    bag: window.__game.player.bag.length,
    rows: document.querySelectorAll('#bench-items .bench-row').length,
    empty: document.querySelector('#bench-items').textContent.includes('No spare gear'),
  }));
  check('salvaging a common spare pays its price and clears the row', benchPaid.credits === 50 + benchRefund && benchPaid.bag === 0 && benchPaid.rows === 0 && benchPaid.empty, JSON.stringify({ benchPaid, benchRefund }));
  await page(() => {
    const g = window.__game;
    g.player.bag.push(g.generateGear({ slot: 'mask', rarity: 'rare', level: 1 }));
    g.renderBench();
  });
  await page(() => document.querySelector('#bench-items [data-bench-salvage="gear:0"]').click());
  const benchConfirm = await page(() => ({
    text: document.querySelector('#bench-items [data-bench-salvage="gear:0"]')?.textContent || '',
    cancel: !!document.querySelector('#bench-items [data-bench-cancel]'),
    bag: window.__game.player.bag.length,
    credits: window.__game.state.credits,
  }));
  const rareRefund = Number((benchConfirm.text.match(/\$(\d+)/) || [])[1] || 0);
  check('rare bench gear asks to confirm before it pays', benchConfirm.text.startsWith('CONFIRM SALVAGE $') && benchConfirm.cancel && benchConfirm.bag === 1 && benchConfirm.credits === 50 + benchRefund && rareRefund > 0, JSON.stringify(benchConfirm));
  await page(() => document.querySelector('#bench-items [data-bench-salvage="gear:0"]').click());
  const benchDone = await page(() => ({ bag: window.__game.player.bag.length, credits: window.__game.state.credits }));
  check('confirming the salvage pays the rare price', benchDone.bag === 0 && benchDone.credits === 50 + benchRefund + rareRefund, JSON.stringify({ benchDone, rareRefund }));
  await key('Escape', 'Escape');
  check('Esc closes the bench', await page(() => window.__game.state.mode === 'playing' && document.getElementById('bench').classList.contains('hidden')));

  // Sigil cards, bench rows and loot prompts name the power and cooldown (#307).
  await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    g.enterPrep();
    g.state.credits = 100;
    g.player.bag.length = 0;
    const bell = g.generateGear({ slot: 'sigil', rarity: 'common', level: 1 });
    const hare = g.generateGear({ slot: 'sigil', key: 'hare', forceLegendary: true, level: 1 });
    g.equipGear('sigil', bell);
    g.player.bag.push(hare);
    window.__sigilHare = hare;
    g.openBench();
  });
  const sigilBench = await page(() => document.querySelector('#bench-items .bench-row .bench-meta')?.textContent || '');
  await key('Escape', 'Escape');
  const sigilCards = await page(() => {
    const g = window.__game;
    g.openInventory();
    const cards = [...document.querySelectorAll('#inventory .gear-card .lc-power')].map((n) => n.textContent);
    g.closeInventory();
    return cards;
  });
  check('sigil cards and bench rows name the power and cooldown', sigilBench.includes("POWER: Hare's Leap · 60s cooldown") && sigilCards.includes('POWER: Hold the Bell · 45s cooldown') && sigilCards.includes("POWER: Hare's Leap · 60s cooldown") && sigilCards.length === 2, JSON.stringify({ sigilBench, sigilCards }));
  await page(() => {
    const g = window.__game;
    g.beginFloor(1, 1);
    window.__quiet();
    g.spawnGearPickup(window.__sigilHare, g.player.pos.x + 0.6, g.player.pos.z, { arc: false });
  });
  await until(() => (document.querySelector('#interact-prompt .ip-power')?.textContent || '').includes("Hare's Leap"), 'the sigil loot prompt');
  const sigilPrompt = await page(() => document.querySelector('#interact-prompt .ip-power')?.textContent || '');
  check('the sigil loot prompt names the power and cooldown', sigilPrompt === "POWER: Hare's Leap · 60s cooldown", sigilPrompt);

  // Lock and bulk salvage at the bench: locked, rare and held items stay; common spare pay is shown first.
  const benchBulkStart = await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    g.enterPrep();
    g.state.credits = 100;
    g.player.bag.length = 0;
    g.player.slot = 0;
    const base = g.player.weapons[0];
    const common = (slot) => { const item = g.generateGear({ slot, rarity: 'common', level: 1 }); item.value = 100; return item; };
    const rare = g.generateGear({ slot: 'mask', rarity: 'rare', level: 1 }); rare.value = 200;
    const g1 = common('mask'); const g2 = common('mask'); g2.locked = true;
    g.player.bag.push(g1, g2, rare);
    window.__bulkLocked = g2.id;
    window.__bulkRare = rare.id;
    g.player.weapons[1] = { ...base, id: 9001, rarity: 'common', value: 200 };
    g.player.weapons[2] = { ...base, id: 9002, rarity: 'common', value: 200, locked: true };
    g.player.weapons[3] = { ...base, id: 9003, rarity: 'rare', value: 200 };
    g.openBench();
    return {
      mode: g.state.mode,
      button: document.querySelector('#bench-bulk [data-bench-bulk]')?.textContent || '',
      locks: document.querySelectorAll('#bench-items [data-lock]').length,
    };
  });
  check('the bench shows a bulk salvage button with its pay and a lock on each row', benchBulkStart.mode === 'bench' && benchBulkStart.button === 'SALVAGE ALL COMMON $90' && benchBulkStart.locks === 6, JSON.stringify(benchBulkStart));
  await page(() => document.querySelector('#bench-bulk [data-bench-bulk]').click());
  const benchBulkAsk = await page(() => ({
    text: document.querySelector('#bench-bulk [data-bench-bulk]')?.textContent || '',
    cancel: !!document.querySelector('#bench-bulk [data-bench-bulk-cancel]'),
    bag: window.__game.player.bag.length,
    credits: window.__game.state.credits,
  }));
  check('bulk salvage asks to confirm and pays nothing yet', benchBulkAsk.text === 'CONFIRM SALVAGE ALL COMMON $90' && benchBulkAsk.cancel && benchBulkAsk.bag === 3 && benchBulkAsk.credits === 100, JSON.stringify(benchBulkAsk));
  await page(() => document.querySelector('#bench-bulk [data-bench-bulk]').click());
  const benchBulkDone = await page(() => ({
    credits: window.__game.state.credits,
    bag: window.__game.player.bag.map((b) => b.id),
    locked: window.__bulkLocked,
    rare: window.__bulkRare,
    gun1: window.__game.player.weapons[1],
    gun2: !!window.__game.player.weapons[2],
    gun3: !!window.__game.player.weapons[3],
    disabled: !!document.querySelector('#bench-bulk button')?.disabled,
  }));
  check('bulk salvage takes only unlocked common spares and pays the shown credits', benchBulkDone.credits === 190 && benchBulkDone.bag.length === 2 && benchBulkDone.bag.includes(benchBulkDone.locked) && benchBulkDone.bag.includes(benchBulkDone.rare) && benchBulkDone.gun1 === null && benchBulkDone.gun2 && benchBulkDone.gun3 && benchBulkDone.disabled, JSON.stringify(benchBulkDone));
  const benchLock = await page(() => {
    document.querySelector('#bench-items [data-lock="bag:1"]')?.click();
    let saved = false;
    try { const s = JSON.parse(localStorage.getItem('dust-and-bone-run-v1') || 'null'); saved = !!(s && s.player && s.player.bag.some((b) => b && b.id === window.__bulkRare && b.locked)); } catch (err) { /* ignore */ }
    return { locked: !!window.__game.player.bag[1].locked, saved, text: document.querySelector('#bench-items [data-lock="bag:1"]')?.textContent || '', salvageDisabled: !!document.querySelector('#bench-items [data-bench-salvage="gear:1"]')?.disabled };
  });
  check('the bench lock stops salvage and is saved with the run', benchLock.locked && benchLock.saved && benchLock.text === 'UNLOCK' && benchLock.salvageDisabled, JSON.stringify(benchLock));
  await key('Escape', 'Escape');
  check('Esc closes the bench after bulk salvage', await page(() => window.__game.state.mode === 'playing'));

  // Bench upgrades: spare gear and spare guns rise one level, cost more, stop at 2 per floor.
  const upgradeStart = await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    g.enterPrep();
    g.state.credits = 500;
    g.player.bag.length = 0;
    g.player.slot = 0;
    const spareGear = g.generateGear({ slot: 'mask', rarity: 'common', level: 1 });
    const legendGear = g.generateGear({ slot: 'mask', rarity: 'legendary', level: 1 });
    const spareGun = JSON.parse(JSON.stringify(g.player.weapons[0]));
    spareGun.id = 9101; spareGun.name = 'Spare test gun'; spareGun.rarity = 'common'; spareGun.level = 1;
    g.player.weapons[1] = spareGun;
    g.player.weapons[2] = g.player.weapons[3] = null;
    g.player.bag.push(spareGear, legendGear);
    window.__upGear = spareGear; window.__upGun = spareGun; window.__upLegend = legendGear;
    window.__heldGun = g.player.weapons[0];
    window.__heldBefore = { level: g.player.weapons[0].level, damage: g.player.weapons[0].stats.damage };
    g.openBench();
    return {
      mode: g.state.mode,
      gearBtn: document.querySelector('#bench-items [data-bench-upgrade="gear:0"]')?.textContent || '',
      gunBtn: document.querySelector('#bench-items [data-bench-upgrade="gun:1"]')?.textContent || '',
      legend: { text: document.querySelector('#bench-items [data-bench-upgrade="gear:1"]')?.textContent || '', disabled: !!document.querySelector('#bench-items [data-bench-upgrade="gear:1"]')?.disabled },
      left: document.getElementById('bench-upgrades').textContent,
      rows: document.querySelectorAll('#bench-items .bench-row').length,
    };
  });
  check('the bench offers upgrades for spare gear and spare guns, but not legendary items', upgradeStart.mode === 'bench' && upgradeStart.rows === 3 && upgradeStart.gearBtn === 'UPGRADE $35' && upgradeStart.gunBtn === 'UPGRADE $35' && upgradeStart.legend.text === 'NO UPGRADE' && upgradeStart.legend.disabled && upgradeStart.left === '2', JSON.stringify(upgradeStart));
  await page(() => document.querySelector('#bench-items [data-bench-upgrade="gear:0"]').click());
  const upGearDone = await page(() => ({
    credits: window.__game.state.credits,
    used: window.__game.state.upgradesFloor,
    level: window.__upGear.level,
    reload: window.__upGear.stats.reload,
    value: window.__upGear.value,
    nextBtn: document.querySelector('#bench-items [data-bench-upgrade="gear:0"]')?.textContent || '',
    meta: document.querySelector('#bench-items [data-bench-upgrade="gear:0"]')?.closest('.bench-row')?.querySelector('.bench-meta')?.textContent || '',
    left: document.getElementById('bench-upgrades').textContent,
  }));
  check('upgrading spare gear raises its level, stats and value for the shown price', upGearDone.credits === 465 && upGearDone.used === 1 && upGearDone.level === 2 && upGearDone.reload === 7.2 && upGearDone.value === 30 && upGearDone.nextBtn === 'UPGRADE $50' && upGearDone.meta.includes('LV 2') && upGearDone.left === '1', JSON.stringify(upGearDone));
  await page(() => document.querySelector('#bench-items [data-bench-upgrade="gun:1"]').click());
  const upGunDone = await page(() => ({
    credits: window.__game.state.credits,
    used: window.__game.state.upgradesFloor,
    level: window.__upGun.level,
    dps: window.__upGun.dps,
    value: window.__upGun.value,
    heldSame: window.__heldGun.level === window.__heldBefore.level && window.__heldGun.stats.damage === window.__heldBefore.damage,
    disabledGear: !!document.querySelector('#bench-items [data-bench-upgrade="gear:0"]')?.disabled,
    disabledGun: !!document.querySelector('#bench-items [data-bench-upgrade="gun:1"]')?.disabled,
    gunBtn: document.querySelector('#bench-items [data-bench-upgrade="gun:1"]')?.textContent || '',
    left: document.getElementById('bench-upgrades').textContent,
  }));
  check('upgrading a spare gun updates it, leaves the held gun alone, and the floor cap disables more upgrades', upGunDone.credits === 430 && upGunDone.used === 2 && upGunDone.level === 2 && upGunDone.dps > 0 && upGunDone.value > 0 && upGunDone.heldSame && upGunDone.disabledGear && upGunDone.disabledGun && upGunDone.gunBtn === 'UPGRADE $50' && upGunDone.left === '0', JSON.stringify(upGunDone));
  const resetPrep = await page(() => {
    const g = window.__game;
    g.closeBench();
    g.state.prep = false;
    g.beginFloor(2, 1);
    g.enterPrep();
    g.state.credits = 500;
    g.openBench();
    return {
      used: g.state.upgradesFloor,
      left: document.getElementById('bench-upgrades').textContent,
      gearBtn: document.querySelector('#bench-items [data-bench-upgrade="gear:0"]')?.textContent || '',
      disabled: !!document.querySelector('#bench-items [data-bench-upgrade="gear:0"]')?.disabled,
      level: window.__upGear.level,
    };
  });
  check('a new floor resets the upgrade cap and keeps upgraded items', resetPrep.used === 0 && resetPrep.left === '2' && resetPrep.gearBtn === 'UPGRADE $50' && !resetPrep.disabled && resetPrep.level === 2, JSON.stringify(resetPrep));
  await page(() => window.__game.closeBench());
  await page(() => window.__game.openInventory());
  const invUpStart = await page(() => ({ mode: window.__game.state.mode, bagBtn: document.querySelector('#inv-bag [data-upgrade="0"]')?.textContent || '', heldUpgrade: !!document.querySelector('#inv-upgrade') }));
  check('the Field Arsenal offers bag upgrades in a prep room but not for the held gun', invUpStart.mode === 'inventory' && invUpStart.bagBtn === 'UPGRADE $50' && !invUpStart.heldUpgrade, JSON.stringify(invUpStart));
  await page(() => document.querySelector('#inv-bag [data-upgrade="0"]').click());
  await page(() => { const g = window.__game; g.state.selectedSlot = 1; g.renderInventory(); });
  const invUpGunBtn = await page(() => document.querySelector('#inv-upgrade')?.textContent || '');
  await page(() => document.querySelector('#inv-upgrade').click());
  const invUpDone = await page(() => ({
    gearLevel: window.__upGear.level,
    gunLevel: window.__upGun.level,
    credits: window.__game.state.credits,
    used: window.__game.state.upgradesFloor,
    disabledGun: !!document.querySelector('#inv-upgrade')?.disabled,
    disabledBag: !!document.querySelector('#inv-bag [data-upgrade="0"]')?.disabled,
  }));
  check('Field Arsenal upgrades raise spare gear and spare guns and share the floor cap', invUpGunBtn === 'UPGRADE $50' && invUpDone.gearLevel === 3 && invUpDone.gunLevel === 3 && invUpDone.credits === 400 && invUpDone.used === 2 && invUpDone.disabledGun && invUpDone.disabledBag, JSON.stringify({ invUpGunBtn, invUpDone }));
  await key('Escape', 'Escape');
  check('Esc closes the Field Arsenal after upgrades', await page(() => window.__game.state.mode === 'playing'));

  // The Field Arsenal shows + and − changes beside each stat and names set changes on spare gear.
  const compare = await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    // A stronger spare sidearm waits in the Gun Cage, to compare with the one in its slot.
    const held = g.player.weapons[0] || g.generateWeapon({ type: 'pistol', level: 1 });
    g.state.stash = [{ ...held, id: -1, name: 'Test gun', stats: { ...held.stats, damage: held.stats.damage + 20, fireRate: held.stats.fireRate + 1 }, dps: held.dps + 50 }];
    g.enterPrep();
    g.player.weapons[0] = held;
    const gear = (slot, set) => { const item = g.generateGear({ slot, rarity: 'rare', level: 1 }); item.set = set; return item; };
    g.player.gear.plating = gear('plating', 'bone');
    g.player.gear.boots = gear('boots', 'ash');
    g.player.gear.mask = gear('mask', 'choir');
    g.player.gear.sigil = gear('sigil', 'choir');
    g.player.bag.length = 0;
    const spare = gear('mask', 'bone');
    spare.stats.swap = (g.player.gear.mask.stats.swap || 0) + 12;
    g.player.bag.push(spare);
    g.player.slot = 0;
    g.player.weapons[1] = g.generateWeapon({ type: 'shotgun', level: 1 });
    g.player.weapons[2] = g.player.weapons[3] = null;
    g.openInventory();
    const setNote = document.querySelector('#inv-bag .lc-set-change');
    return {
      mode: g.state.mode,
      setText: setNote ? setNote.textContent : '',
      bagCmp: [...document.querySelectorAll('#inv-bag .ls-row b .cmp')].map((n) => n.textContent),
      gunCmp: [...document.querySelectorAll('#inv-cage .ls-row b .cmp')].map((n) => n.textContent),
      wornText: document.querySelector('#inv-gear .lc-set-change')?.textContent || '',
    };
  });
  const signed = (text) => text.startsWith('+') || text.startsWith('−');
  check('the Field Arsenal shows + and − changes beside gear and gun stats', compare.mode === 'inventory' && compare.bagCmp.includes('+12%') && compare.gunCmp.length > 0 && [...compare.bagCmp, ...compare.gunCmp].every(signed), JSON.stringify(compare));
  check('a bag piece that changes a set bonus says so on its card', compare.setText.includes('Starts the Bone set bonus') && compare.setText.includes('Breaks the Choir set bonus') && compare.wornText === '', JSON.stringify(compare));
  const lockArsenal = await page(() => {
    const g = window.__game;
    document.querySelector('#inv-bag [data-lock="bag:0"]')?.click();
    return {
      locked: !!g.player.bag[0].locked,
      salvageDisabled: !!document.querySelector('#inv-bag [data-salvage="0"]')?.disabled,
      gunLocks: document.querySelectorAll('#inv-grid [data-lock]').length,
      wornLocks: document.querySelectorAll('#inv-gear [data-lock]').length,
    };
  });
  check('each Field Arsenal card has a lock toggle and a locked item cannot be salvaged', lockArsenal.locked && lockArsenal.salvageDisabled && lockArsenal.gunLocks === 2 && lockArsenal.wornLocks === 4, JSON.stringify(lockArsenal));
  await key('Escape', 'Escape');

  // Stepping into a room draws its doorways on the minimap.
  const exits = await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    window.__quiet();
    g.drawMinimap(1);
    const layout = g.state.layout;
    const ctx = document.getElementById('minimap').getContext('2d');
    // Sample with the arrow and every other mark out of the way of the doorways.
    g.player.pos.x = -999; g.player.pos.z = -999;
    g.enemies.splice(0, g.enemies.length);
    for (let i = g.pickups.length - 1; i >= 0; i--) g.pickups.splice(i, 1)[0].group.removeFromParent();
    g.drawMinimap(1);
    return layout.roomDoors[0].map((d) => {
      const p = g.minimapPoint(d.x, d.z);
      const px = ctx.getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data;
      return [px[0], px[1], px[2]].join();
    });
  });
  check('entering a room draws its exits on the minimap', exits.length > 0 && exits.every((c) => c === '255,241,176'), JSON.stringify(exits));

  // The minimap marks the seen bench, market and gear, and drops each mark when it is gone.
  const mapMarks = await page(() => {
    const g = window.__game;
    g.state.prep = false;
    g.beginFloor(1, 1);
    g.enterPrep();
    const ctx = document.getElementById('minimap').getContext('2d');
    const p0 = { x: g.player.pos.x, z: g.player.pos.z };
    const dummy = g.enemies.find((e) => e.dummy);
    const dummyAt = dummy ? { x: dummy.x, z: dummy.z } : null;
    const enemies0 = g.enemies.splice(0, g.enemies.length);
    if (dummy) g.enemies.push(dummy); // the practice target keeps its own mark on the map
    g.player.pos.x = -999; g.player.pos.z = -999; // keep the player arrow off the marks
    const sample = (x, z) => {
      g.drawMinimap(1);
      const p = g.minimapPoint(x, z);
      const d = ctx.getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const bench = g.pickups.find((p) => p.kind === 'bench');
    const market = g.pickups.find((p) => p.kind === 'market');
    const out = { bench: sample(bench.x, bench.z), market: sample(market.x, market.z), target: dummyAt ? sample(dummyAt.x, dummyAt.z) : null };
    market.sold = new Set(market.stock.map((item) => item.id));
    out.marketSold = sample(market.x, market.z);
    const gear = g.generateGear({ slot: 'mask', rarity: 'rare', level: 1 });
    const drop = g.spawnGearPickup(gear, bench.x - 2.2, bench.z, { arc: false, silent: true });
    out.gear = sample(drop.x, drop.z);
    g.pickupGear(drop);
    out.gearTaken = sample(drop.x, drop.z);
    g.player.pos.x = p0.x; g.player.pos.z = p0.z;
    g.enemies.splice(0, g.enemies.length, ...enemies0);
    return out;
  });
  // The coin's centre is a dark gold dot over gold, so allow a blend from pixel rounding.
  const coinShade = (rgb) => rgb[2] < rgb[1] && rgb[1] < rgb[0] && rgb[0] >= 95 && rgb[0] <= 175 && rgb[1] <= 120 && rgb[2] <= 50;
  check('the minimap marks the bench as a gold square and the market as a gold coin', mapMarks.bench.join() === '255,194,74' && coinShade(mapMarks.market), JSON.stringify(mapMarks));
  check('the market and gear marks vanish when the stall sells out or the gear is taken', mapMarks.marketSold.join() !== '255,194,74' && !coinShade(mapMarks.marketSold) && mapMarks.gear.join() === '66,184,255' && mapMarks.gearTaken.join() !== '66,184,255', JSON.stringify(mapMarks));
  check('the minimap marks practice targets with a pale bullseye, not an enemy dot', mapMarks.target && mapMarks.target.join() === '223,233,245', JSON.stringify(mapMarks));

  // Walking over a gun: the better one takes its own slot, the other is stored.
  await page(() => {
    const g = window.__game;
    if (g.state.mode !== 'playing') g.resumeGame();
    g.state.prep = false;
    g.beginFloor(1, 1);
    window.__quiet();
    for (let i = g.pickups.length - 1; i >= 0; i--) g.pickups.splice(i, 1)[0].group.removeFromParent();
    g.state.stash = [];
    const weak = g.generateWeapon({ type: 'shotgun', level: 1, rarity: 'common' });
    g.player.weapons = [g.generateWeapon({ type: 'pistol', level: 1 }), weak, null, null];
    g.equipWeapon(0, false);
    const strong = g.generateWeapon({ type: 'shotgun', level: 8, rarity: 'epic' });
    window.__swap = { weak: weak.name, strong: strong.name };
    g.spawnWeaponPickup(strong, g.player.pos.x, g.player.pos.z, { arc: false, silent: true });
  });
  await until(() => window.__game.player.weapons[1].name === window.__swap.strong, 'the better gun to take its slot');
  const up = await page(() => ({ held: window.__game.player.slot, stored: window.__game.state.stash.map((w) => w.name), want: window.__swap }));
  check('a better gun takes its own slot, comes to hand, and the old one is stored', up.held === 1 && up.stored.join() === up.want.weak, JSON.stringify(up));
  await page(() => {
    const g = window.__game;
    const poor = g.generateWeapon({ type: 'shotgun', level: 1, rarity: 'common' });
    window.__swap.poor = poor.name;
    g.spawnWeaponPickup(poor, g.player.pos.x, g.player.pos.z, { arc: false, silent: true });
  });
  await until(() => window.__game.state.stash.length === 2, 'the weaker gun to be stored');
  check('a weaker gun is stored without touching the slot', await page(() => window.__game.player.weapons[1].name === window.__swap.strong));
  const swapState = () => page(() => ({
    mode: window.__game.state.mode,
    held: window.__game.player.weapons[1]?.name,
    ground: window.__game.pickups.filter((p) => p.kind === 'weapon').map((p) => p.weapon.name),
    want: window.__swap,
  }));
  // The gun cage in the safe room gives stored guns back and scraps them.
  await page(() => {
    const g = window.__game;
    g.enterPrep();
    const cage = g.pickups.find((p) => p.kind === 'cage');
    g.player.pos.x = cage.x;
    g.player.pos.z = cage.z + 2;
  });
  await until(() => document.querySelector('#interact-prompt').textContent.includes('Gun Cage'), 'the cage prompt');
  await key('KeyE', 'e');
  const cage = await page(() => ({ mode: window.__game.state.mode, take: document.querySelectorAll('#inv-cage [data-take]').length }));
  await page(() => document.querySelector('#inv-cage [data-take="0"]').click());
  const taken = await swapState();
  check('the gun cage gives a stored gun back into its slot', cage.mode === 'inventory' && cage.take === 2 && taken.held === taken.want.weak && taken.ground.length === 2 && taken.ground.includes(taken.want.strong), JSON.stringify({ cage, taken }));
  const before = await page(() => window.__game.state.credits);
  await page(() => document.querySelector('#inv-cage [data-scrap="0"]').click());
  const scrapped = await page(() => ({ credits: window.__game.state.credits, left: window.__game.pickups.filter((p) => p.kind === 'weapon').length }));
  check('a stored gun can be scrapped for credits', scrapped.credits > before && scrapped.left === 1, JSON.stringify({ before, scrapped }));
  await key('Escape', 'Escape');
  await page(() => { if (window.__game.state.mode !== 'playing') window.__game.resumeGame(); });
  await key('KeyX', 'x');
  const dropped = await page(() => ({ guns: window.__game.player.weapons.filter(Boolean).length, ground: window.__game.pickups.filter((p) => p.kind === 'weapon').length }));
  check('X stores the held gun in the cage', dropped.guns === 1 && dropped.ground === 2, JSON.stringify(dropped));
  // What is left in the cage is still there after the next level.
  const kept = await page(() => {
    const g = window.__game;
    const stored = g.pickups.filter((p) => p.kind === 'weapon').map((p) => p.weapon.name).sort().join();
    g.beginFloor(2);
    window.__quiet();
    g.enterPrep();
    return { stored, after: g.pickups.filter((p) => p.kind === 'weapon' && p.caged).map((p) => p.weapon.name).sort().join() };
  });
  check('the gun cage keeps guns for the next safe room', kept.stored.length > 0 && kept.after === kept.stored, JSON.stringify(kept));
}
