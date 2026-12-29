// Floors of every kind with their enemies awake, and every enemy drawn once.
import { ENEMY_INFO } from '../../src/enemies.js';

export default async function floors({ page, gameSeconds, check, errors, draw, startRun }) {
  await startRun();
  // Several floors, including champion floors.
  for (const [depth, seed] of [[3, 3], [4, 2], [5, 12], [8, 5], [10, 4]]) {
    await page(([d, s]) => {
      const g = window.__game;
      g.beginFloor(d, s);
      g.player.hp = g.player.maxHp = 100000;
      g.wakeRoom(1);
      g.wakeRoom(2);
    }, [depth, seed]);
    await gameSeconds(0.5);
    await draw();
    await page(() => window.__game.killAll());
    await gameSeconds(0.2);
    check(`floor ${depth} seed ${seed} runs`, errors.length === 0, errors[0]);
  }

  // Still scenery is merged to save draw calls; shots must still test it where it stands.
  const floor = await page(() => {
    const g = window.__game;
    g.beginFloor(3, 3);
    let drawn = 0;
    g.world.built.group.traverse((o) => { if (o.isMesh) drawn++; });
    const solid = g.world.hitMeshes.filter((m) => m.isMesh);
    const atOrigin = solid.filter((m) => Math.hypot(m.matrixWorld.elements[12], m.matrixWorld.elements[14]) < 0.01).length;
    return { drawn, solid: solid.length, atOrigin };
  });
  check('a floor is drawn in few pieces and keeps its solid shapes in place', floor.drawn < 450 && floor.solid > 100 && floor.atOrigin <= 2, JSON.stringify(floor));

  // A new enemy is covered as soon as it has an ENEMY_INFO entry.
  for (const kind of Object.keys(ENEMY_INFO)) {
    const before = errors.length;
    const there = await page((k) => {
      const g = window.__game;
      g.beginFloor(1, 1);
      window.__quiet();
      g.player.hp = g.player.maxHp = 100000;
      g.player.yaw = 0;
      g.player.pitch = 0;
      window.__one = g.spawnEnemy(k, g.player.pos.x, g.player.pos.z - 6);
      return !!window.__one;
    }, kind);
    await gameSeconds(1.2); // long enough to rise and start acting
    await draw();
    check(`the ${kind} enemy draws and acts`, there && errors.length === before, errors[before] || 'it did not spawn');
  }
}
