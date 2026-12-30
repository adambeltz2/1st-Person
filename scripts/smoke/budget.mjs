// How much one frame of the game draws on a few fixed floors (docs/GRAPHICS.md). A big
// jump here means the game got heavier; it does not replace testing on real hardware.

// Floors to measure: depth, kind and the enemies placed in front of the player. The
// limits are about a third above what was measured when they were written.
const FLOORS = [
  { name: 'depth 2 halls', depth: 2, kind: 'dungeon', foes: ['choirman', 'husk', 'stalker', 'bomber'], calls: 1150, triangles: 1000000 },
  { name: 'depth 4 arena', depth: 4, kind: 'arena', foes: ['choirman', 'choirman', 'husk', 'husk', 'stalker', 'cantor', 'bomber', 'bomber'], calls: 2250, triangles: 2150000 },
  { name: 'depth 10 champion', depth: 10, kind: 'boss', foes: ['pulpit', 'choirman', 'choirman'], calls: 2650, triangles: 2750000 },
];

export default async function budget({ page, sleep, check, startRun }) {
  await startRun();
  for (const floor of FLOORS) {
    const drawn = await page(async ({ depth, kind, foes }) => {
      const g = window.__game;
      g.resumeGame();
      g.player.hp = g.player.maxHp = 1e6;
      g.beginFloor(depth, 1, kind);
      const fx = -Math.sin(g.player.yaw), fz = -Math.cos(g.player.yaw);
      foes.forEach((foe, i) => {
        const side = (i - (foes.length - 1) / 2) * 1.2;
        g.spawnEnemy(foe, g.player.pos.x + fx * 6 - fz * side, g.player.pos.z + fz * 6 + fx * side);
      });
      await new Promise((done) => setTimeout(done, 300));
      // One whole frame, every pass included.
      g.renderer.info.autoReset = false;
      g.renderer.info.reset();
      window.__draw(); // the harness keeps drawing off except when asked
      const { calls, triangles } = g.renderer.info.render;
      g.renderer.info.autoReset = true;
      return { calls, triangles };
    }, floor);
    check(`${floor.name} stays inside its drawing budget`, drawn.calls > 50 && drawn.calls <= floor.calls && drawn.triangles <= floor.triangles, JSON.stringify(drawn));
    console.log(`     ${floor.name}: ${drawn.calls} draw calls, ${drawn.triangles} triangles (limits ${floor.calls}, ${floor.triangles})`);
    await sleep(100);
  }
}
