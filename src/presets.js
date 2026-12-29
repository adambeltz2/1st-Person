// Saved gear loadout presets for the Field Arsenal. Each of the three numbered
// presets holds the worn gear pieces (or null per slot) and is saved with the run
// in src/resume.js. Switching is allowed only when no enemy is awake: gear not in
// the preset goes into the gear bag, and drops when the bag is full.

export const PRESET_COUNT = 3;

export function createPresets({
  player, gearOrder, bagSize, pickups, refreshGearMods, updateVitalsHud, saveRun,
  audio, showToast, spawnGearPickup, inCombat, render,
}) {
  // A preset piece must still be carried: worn, in the bag, or lying on the floor.
  // Anything else was salvaged or removed, so it is never brought back.
  const live = (item) => !!item && (
    Object.values(player.gear).includes(item)
    || player.bag.includes(item)
    || pickups.some((p) => p.kind === 'gear' && p.gear === item)
  );

  function save(i) {
    if (!Number.isInteger(i) || i < 0 || i >= PRESET_COUNT) return false;
    if (!gearOrder.some((slot) => player.gear[slot])) {
      showToast('Wear some gear first.', 1800);
      return false;
    }
    player.presets[i] = Object.fromEntries(gearOrder.map((slot) => [slot, player.gear[slot] || null]));
    audio.ui();
    if (saveRun) saveRun();
    if (render) render();
    showToast(`Preset ${i + 1} saved.`, 1800);
    return true;
  }

  function wear(i) {
    if (!Number.isInteger(i) || i < 0 || i >= PRESET_COUNT) return false;
    const preset = player.presets[i];
    if (!preset) return false;
    if (inCombat()) {
      showToast('Clear the fight to swap presets in.', 1800);
      return false;
    }
    const incoming = {};
    let changed = false;
    let cleaned = false;
    for (const slot of gearOrder) {
      const item = preset[slot] || null;
      if (item && !live(item)) {
        preset[slot] = null; // salvaged or otherwise gone
        cleaned = true;
        incoming[slot] = null;
      } else {
        incoming[slot] = item;
      }
      if (incoming[slot] !== (player.gear[slot] || null)) changed = true;
    }
    if (!changed) {
      if (cleaned) {
        if (saveRun) saveRun();
        if (render) render();
      } else {
        showToast(`Preset ${i + 1} is already worn.`, 1600);
      }
      return false;
    }
    // Take incoming pieces out of the bag before making room for the old worn gear.
    for (const slot of gearOrder) {
      const item = incoming[slot];
      const at = item ? player.bag.indexOf(item) : -1;
      if (at >= 0) player.bag.splice(at, 1);
    }
    const dropped = [];
    for (const slot of gearOrder) {
      const old = player.gear[slot];
      if (!old || old === incoming[slot]) continue;
      if (player.bag.length < bagSize) player.bag.push(old);
      else dropped.push(old);
    }
    const oldPlating = player.gear.plating || null;
    for (const slot of gearOrder) player.gear[slot] = incoming[slot];
    const x = player.pos.x - Math.sin(player.yaw) * 1.8;
    const z = player.pos.z - Math.cos(player.yaw) * 1.8;
    for (const g of dropped) spawnGearPickup(g, x, z, { arc: true, silent: true, manual: true });
    refreshGearMods();
    if (incoming.plating && incoming.plating !== oldPlating) player.shield = player.maxShield;
    updateVitalsHud();
    audio.ui();
    if (saveRun) saveRun();
    if (render) render();
    showToast(dropped.length ? `Preset ${i + 1} worn. Bag full: ${dropped.length} dropped.` : `Preset ${i + 1} worn.`, 2200);
    return true;
  }

  function remove(i) {
    if (!Number.isInteger(i) || i < 0 || i >= PRESET_COUNT || !player.presets[i]) return false;
    player.presets[i] = null;
    audio.ui();
    if (saveRun) saveRun();
    if (render) render();
    showToast(`Preset ${i + 1} deleted.`, 1800);
    return true;
  }

  return { save, wear, remove };
}
