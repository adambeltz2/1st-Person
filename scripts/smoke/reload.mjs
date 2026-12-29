// Reload animations and the RELOADING note.
export default async function reload({ page, check, reload, startRun }) {
  await startRun();
  // Reloading moves the gun's own parts and puts them back when it ends.
  await page(() => { window.__game.killAll(); window.__game.beginFloor(1, 3); window.__game.player.hp = window.__game.player.maxHp = 100000; });
  for (const type of ['pistol', 'smg', 'rifle', 'shotgun', 'sniper']) {
    const moved = await page((kind) => window.__game.reloadMotion(kind), type);
    check(`the ${type} reload animates and comes to rest`, moved.mid > 0.05 && moved.end < 0.001, JSON.stringify(moved));
  }
  const fullReload = await page(() => window.__game.reloadMotion('pistol'));
  const calmReload = await page(() => window.__game.reloadMotion('pistol', true));
  check('the reduce-motion reload only dips and comes to rest', calmReload.mid > 0.01 && calmReload.mid < fullReload.mid / 3 && calmReload.end < 0.001, JSON.stringify({ calmReload, fullReload }));
  const reloadCue = await page(async () => {
    const g = window.__game;
    const w = g.activeWeapon;
    if (!w || w.infinite) return { error: 'no finite gun' };
    const cue = document.querySelector('#reload-cue');
    const waitFor = async (ok) => {
      const end = performance.now() + 5000;
      while (performance.now() < end) {
        if (ok()) return true;
        await new Promise((done) => requestAnimationFrame(done));
      }
      return false;
    };
    w.mag = 1; w.reserve = 5;
    g.startReload();
    const shown = await waitFor(() => g.player.reloading && !cue.classList.contains('hidden'));
    g.player.reloadTimer = g.player.reloadTotal;
    const hidden = await waitFor(() => !g.player.reloading && cue.classList.contains('hidden'));
    return { shown, hidden };
  });
  check('the RELOADING note shows during a reload and hides after it', reloadCue.shown && reloadCue.hidden, JSON.stringify(reloadCue));
}
