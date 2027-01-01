// How much one frame of the game draws on a few fixed floors (docs/GRAPHICS.md). A big
// jump here means the game got heavier; it does not replace testing on real hardware.

// Floors to measure: depth, kind and the enemies placed in front of the player. The
// limits are about a third above what was measured when they were written.
const FLOORS = [
  { name: 'depth 2 halls', depth: 2, kind: 'dungeon', foes: ['choirman', 'husk', 'stalker', 'bomber'], calls: 750, triangles: 1000000 },
  { name: 'depth 4 arena', depth: 4, kind: 'arena', foes: ['choirman', 'choirman', 'husk', 'husk', 'stalker', 'cantor', 'bomber', 'bomber'], calls: 1150, triangles: 2150000 },
  { name: 'depth 10 champion', depth: 10, kind: 'boss', foes: ['pulpit', 'choirman', 'choirman'], calls: 1300, triangles: 2750000 },
];

export default async function budget({ page, sleep, until, check, startRun }) {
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

  // Optimize times this computer and saves the answer as the player's choice.
  await page(() => document.querySelector('#btn-optimize').click());
  await until(() => !document.querySelector('#btn-optimize').disabled && document.querySelector('#optimize-result').textContent, 'the Optimize test');
  const tuned = await page(() => ({ result: document.querySelector('#optimize-result').textContent, label: document.querySelector('#set-quality').textContent, saved: JSON.parse(localStorage.getItem('dust-and-bone-access-v1')).quality }));
  check('Optimize sets the quality it reports', tuned.result === `SET TO ${tuned.label}` && tuned.saved === tuned.label.toLowerCase(), JSON.stringify(tuned));
  await page(() => { for (let i = 0; i < 3 && document.querySelector('#set-quality').textContent !== 'HIGH'; i++) document.querySelector('#set-quality').click(); });

  // The quality button: Low drops shadows, Max draws finer ones, and High comes back.
  const levels = await page(() => {
    const g = window.__game;
    const button = document.querySelector('#set-quality');
    const read = () => {
      let size = 0;
      g.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) size = Math.max(size, o.shadow.mapSize.x); });
      return { label: button.textContent, shadows: g.renderer.shadowMap.enabled, size, low: g.localSaveData().settings.lowQuality };
    };
    const seen = [read()];
    for (let i = 0; i < 3; i++) { button.click(); seen.push(read()); }
    return seen;
  });
  const [high, max, low, back] = levels;
  check('the quality button switches shadows and keeps the older low setting in step', high.label === 'HIGH' && max.label === 'MAX' && max.size === 4096 && low.label === 'LOW' && !low.shadows && low.low === true && back.label === 'HIGH' && back.shadows && back.size === 2048 && back.low === false, JSON.stringify(levels));
}
