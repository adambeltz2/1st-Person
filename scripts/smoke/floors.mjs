// Floors of every kind with their enemies awake, and the scenery drawn in few pieces.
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
}
