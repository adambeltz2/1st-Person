// Every enemy kind is built, drawn once and acts without a page error.
import { ENEMY_INFO } from '../../src/enemies.js';

export default async function enemies({ page, gameSeconds, check, errors, draw, startRun }) {
  await startRun();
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
