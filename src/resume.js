// Resume a run after the tab is closed or reloaded. The run is saved as each floor
// begins and in the prep room, and coming back restarts from there. Dying, running
// out of time, restarting or abandoning deletes it. The Daily Pit and Weekly
// Challenge are never saved.
import { arrange } from './slots.js';

export const RUN_KEY = 'dust-and-bone-run-v1';
const KEY = RUN_KEY;
const VERSION = 1; // raise when saved runs from before can no longer be loaded

export function createResume({
  els, state, player, pickups, readStorage, writeStorage, removeStorage, claimItemId,
  refreshGearMods, equipWeapon, beginFloor, enterPrep, clearFloorEntities,
  spawnWeaponPickup, spawnGearPickup, updateVitalsHud, updateCreditsHud, updateKillsHud, showToast,
}) {
  const read = () => {
    const s = readStorage(KEY, null);
    return s && s.version === VERSION && s.wave >= 1 && s.seed && s.player && s.run ? s : null;
  };
  // The war camp keeps its own save (see war.js).
  const skip = () => !!state.war || !!state.practice || state.seed.kind === 'daily' || state.seed.kind === 'weekly' || state.runRecorded;

  // Practice ammo in the prep room is lent, so save what the gun really holds.
  const gun = (w) => (w ? { ...w, ...state.lentAmmo.get(w) } : null);

  // Level, guns and gear, as they are saved.
  const loadout = () => ({ level: player.level, xp: player.xp, xpNext: player.xpNext, weapons: player.weapons.map(gun), gear: player.gear, bag: player.bag, presets: player.presets });

  // Put a saved loadout back on the player.
  function applyLoadout(p) {
    // One restored copy per saved item id, so a preset that points at worn or bagged
    // gear still points at the same piece after loading.
    const seen = new Map();
    const own = (item) => {
      if (!item) return null;
      const savedId = item.id;
      if (savedId !== undefined && seen.has(savedId)) return seen.get(savedId);
      const fresh = claimItemId(item);
      if (savedId !== undefined) seen.set(savedId, fresh);
      return fresh;
    };
    Object.assign(player, { level: p.level, xp: p.xp, xpNext: p.xpNext, bag: p.bag.map(own) });
    const sorted = arrange(p.weapons.map(own));
    player.weapons = sorted.weapons;
    (state.stash ||= []).push(...sorted.extra);
    for (const slot of Object.keys(player.gear)) player.gear[slot] = own(p.gear[slot]);
    const presets = (Array.isArray(p.presets) ? p.presets : []).slice(0, 3).map((preset) => {
      if (!preset || typeof preset !== 'object') return null;
      const out = {};
      for (const slot of Object.keys(player.gear)) out[slot] = own(preset[slot] || null);
      return out;
    });
    while (presets.length < 3) presets.push(null);
    player.presets = presets;
    return own;
  }

  function save() {
    if (skip() || !state.run.startedAt) return;
    const { legendarySeen, startedAt, ...run } = state.run;
    const stall = pickups.find((p) => p.kind === 'market');
    writeStorage(KEY, {
      version: VERSION,
      seed: state.seed,
      wave: state.wave,
      prep: state.prep,
      // Spare and bought seconds: waiting in the prep room, or already on this floor's clock.
      carry: state.prep ? state.clock.carryNext : state.clock.carry,
      bought: state.prep ? state.boughtTime : state.clock.bought,
      credits: state.credits,
      upgrades: Number(state.upgradesFloor) || 0,
      victoryShown: state.victoryShown,
      echoBank: state.echoBank || 0,
      // A floor being run on echo time keeps that clock through a reload.
      echoClock: !state.prep && state.clock.echo ? state.clock.left : 0,
      run: { ...run, seconds: (performance.now() - startedAt) / 1000 },
      player: { hp: player.hp, shield: player.shield, slot: player.slot, ...loadout() },
      loot: state.prep ? pickups.filter((p) => p.kind === 'weapon' || p.kind === 'gear').map((p) => ({ weapon: gun(p.weapon), gear: p.gear, manual: p.manual })) : [],
      stash: (state.stash || []).map(gun),
      stall: state.prep && stall ? { stock: stall.stock, sold: [...stall.sold] } : null,
    });
  }

  // The page is closing. In the prep room everything can be saved again. On a floor,
  // the start of the floor stays, but damage taken is kept so leaving never heals.
  function saveOnLeave() {
    if (skip()) return;
    if (state.prep) { save(); return; }
    const s = read();
    if (!s || state.mode === 'menu' || player.hp <= 0) return;
    s.player.hp = Math.min(s.player.hp, player.hp);
    s.player.shield = Math.min(s.player.shield, player.shield);
    // These are already in the lifetime totals.
    if (s.echoClock) s.echoClock = Math.min(s.echoClock, state.clock.left);
    s.run.bankedKills = state.run.bankedKills;
    s.run.bankedLegendaries = state.run.bankedLegendaries;
    writeStorage(KEY, s);
  }

  // The run is over.
  function clear() {
    if (state.seed.kind !== 'daily' && state.seed.kind !== 'weekly') removeStorage(KEY);
  }

  // Call right after a fresh run has been set up, to turn it into the saved one.
  function restore(s) {
    const p = s.player;
    const own = applyLoadout(p);
    refreshGearMods();
    const { seconds, ...run } = s.run;
    Object.assign(state.run, run, { startedAt: performance.now() - seconds * 1000 });
    for (const item of [...player.weapons, ...Object.values(player.gear), ...player.bag]) {
      if (item && item.legendary) state.run.legendarySeen.add(item);
    }
    state.kills = state.run.kills;
    state.credits = s.credits;
    state.victoryShown = s.victoryShown;
    state.echoBank = Number(s.echoBank) || 0;
    player.hp = p.hp;
    player.shield = p.shield;
    clearFloorEntities();
    (state.stash ||= []).push(...(s.stash || []).map(own));
    if (s.prep) {
      state.wave = s.wave;
      state.clock.carryNext = s.carry;
      state.boughtTime = s.bought;
      for (const l of s.loot) {
        if (l.weapon) spawnWeaponPickup(own(l.weapon), player.pos.x, player.pos.z, { arc: false, silent: true, manual: l.manual });
        else spawnGearPickup(own(l.gear), player.pos.x, player.pos.z, { arc: false, silent: true, manual: l.manual });
      }
      enterPrep(); // lays the loot out and puts up the stall
      const stall = pickups.find((q) => q.kind === 'market');
      if (stall && s.stall) Object.assign(stall, { stock: s.stall.stock, sold: new Set(s.stall.sold) });
    } else {
      state.clock.carryNext = s.carry;
      state.boughtTime = s.bought;
      beginFloor(s.wave);
      // Floor-start effects have run; put back what was left.
      player.hp = Math.min(p.hp, player.maxHp);
      player.shield = Math.min(p.shield, player.maxShield);
      if (s.echoClock) Object.assign(state.clock, { left: Math.min(s.echoClock, state.clock.limit), echo: true });
    }
    state.upgradesFloor = Math.max(0, Number(s.upgrades) || 0);
    // An older save may have held that gun in another slot.
    equipWeapon(player.weapons[p.slot] ? p.slot : player.weapons.findIndex(Boolean), false);
    updateVitalsHud();
    updateCreditsHud();
    updateKillsHud();
    save();
    showToast('Run resumed.', 2200);
  }

  // Show or hide the title screen button.
  function refreshButton() {
    const s = read();
    els.btnContinue.classList.toggle('hidden', !s);
    els.btnContinue.classList.toggle('btn-primary', !!s);
    els.btnContinue.classList.toggle('btn-ghost', !s);
    // Only one button should look like the obvious choice.
    els.btnStart.classList.toggle('btn-primary', !s);
    els.btnStart.classList.toggle('btn-ghost', !!s);
    els.btnStart.querySelector('.btn-hero-top').textContent = s ? 'NEW RUN · REPLACES THE SAVED ONE' : 'SOLO RUN · RANDOM FLOORS';
    if (s) els.btnContinue.textContent = `CONTINUE RUN · DEPTH ${s.wave}`;
  }

  return { read, save, saveOnLeave, clear, restore, refreshButton, loadout, applyLoadout };
}
