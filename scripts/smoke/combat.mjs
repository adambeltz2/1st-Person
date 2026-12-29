// Melee, bombs, the Powder Penitent and the safe prep room.
export default async function combat({ page, until, gameSeconds, key, check, startRun }) {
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

  // A lit Powder Penitent goes off.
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
  check('a Powder Penitent explodes and hurts', popped);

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
  check('no bomb in the prep room', prep.mode === 'playing' && prep.hp === 1 && prep.bombs === 0, JSON.stringify(prep));
}
