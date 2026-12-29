// Both champions turn up on their floors and can be beaten.
export default async function bosses({ page, until, gameSeconds, check, startRun }) {
  await startRun();
  // Both champions turn up on their floors and can be beaten.
  for (const [depth, kind, name] of [[5, 'tyrant', 'BELL TYRANT'], [10, 'pulpit', 'THE PULPIT']]) {
    await page((d) => { window.__game.killAll(); window.__game.beginFloor(d, 3); window.__game.player.hp = window.__game.player.maxHp = 100000; }, depth);
    await page((k) => { window.__boss = k; }, kind);
    await until(() => window.__game.enemies.some((e) => e.kind === window.__boss && !e.spawning && !e.dead), `the ${name}`);
    check(`depth ${depth} brings ${name}`, await page(() => document.querySelector('#boss-name').textContent) === name);
    // Clear the adds, park the boss and stand in front of it.
    await page(() => {
      const g = window.__game, e = g.enemies.find((x) => x.kind === window.__boss);
      g.state.pit.queue.length = 0;
      for (const o of g.enemies) if (o !== e) { o.x = o.z = 500; o.speed = 0; o.attackCooldown = 999; }
      window.__e = e;
      window.__at = { x: e.x, z: e.z };
      e.speed = 0; e.attackCooldown = 999; e.chargeCooldown = 999;
      g.player.pos.set(e.x, 0, e.z + 6); g.player.yaw = 0;
      e.group.rotation.y = 0;
    });
    const hurt = () => page(() => { const p = window.__game.player; return p.maxHp - p.hp; });
    const heal = () => page(() => { const p = window.__game.player; p.hp = p.maxHp; p.shield = 0; });
    if (kind === 'tyrant') {
      for (const [label, height, hit] of [['the bell sweep hits a grounded player', 0, true], ['a jump clears the bell sweep', 1, false]]) {
        await heal();
        // Held in the air (or on the ground) while the swing comes round.
        await page((h) => {
          const g = window.__game, e = window.__e;
          window.__hold = setInterval(() => { g.player.pos.y = h; g.player.vel.y = 0; g.player.grounded = h === 0; g.player.shield = 0; }, 5);
          e.attacking = true; e.attack = { type: 'sweep', t: 0.6, duration: 1.45, strikeAt: 0.7, radius: 7.5, cooldown: 999, hitDone: false };
        }, height);
        await until(() => window.__e.attack === null || window.__e.attack.hitDone, 'the sweep');
        await page(() => clearInterval(window.__hold));
        check(label, (await hurt() > 0) === hit, String(await hurt()));
      }
      await page(() => { const e = window.__e; window.__game.applyDamage(e, e.hp - Math.floor(e.maxHp * 0.6), {}); });
      await until(() => window.__e.attack?.type === 'toll', 'the toll');
      check('the Bell Tyrant tolls as it weakens, and calls Stalkers', await page(() => window.__game.enemies.filter((o) => o.kind === 'stalker' && o.x < 400).length >= 2));
    } else {
      const giant = await page(() => window.__e.hp);
      await page(() => { const e = window.__e; window.__game.applyDamage(e, e.preacher.maxHp * 0.5, { preacher: true }); });
      check('the preacher has his own health', await page((hp) => window.__e.hp === hp && window.__e.preacher.hp < window.__e.preacher.maxHp, giant));
      await page(() => window.__game.applyDamage(window.__e, 1e7, { preacher: true }));
      check('killing the preacher sends the giant berserk', await page(() => window.__e.berserk === true && !window.__e.dead));
      // Charge at a wall: face away from the player and run until something stops it.
      await page(() => { const e = window.__e; e.attacking = false; e.attack = null; e.attackCooldown = 999; e.charge = { phase: 'run', t: 30, dx: 0, dz: -1, hit: true }; });
      await until(() => window.__e.charge?.phase === 'stall', 'the charge to hit something');
      check('a wall stuns the charging giant', true);
    }
    await page(() => { const g = window.__game, e = g.enemies.find((x) => x.kind === window.__boss); g.applyDamage(e, 1e7, { hitPoint: e.group.position.clone() }); });
    await gameSeconds(0.3);
    check(`${name} can be killed`, await page(() => !window.__game.enemies.some((e) => e.kind === window.__boss && !e.dead)));
  }
}
