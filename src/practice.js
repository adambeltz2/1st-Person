// Boss practice: straight to a champion fight with fitting gear. Nothing here counts.
// No records, no saved run, no echo and no champion title; main.js checks
// `state.practice` wherever one of those would be written.
import { generateWeapon, generateGear } from './loot.js';

export const PRACTICE = {
  tyrant: { name: 'THE BELL TYRANT', depth: 5, rarity: 'rare' },
  pulpit: { name: 'THE PULPIT', depth: 10, rarity: 'epic' },
  mother: { name: 'THE IRON MOTHER', depth: 9, rarity: 'rare', kind: 'arena' },
};
const LEAVE_SECONDS = 2.5; // time to watch the boss go down

export function createPractice({ els, state, player, beginFloor, clearFloorEntities, equipWeapon, refreshGearMods, updateHud, quitToTitle, showBanner }) {
  let leaving = null; // { left, text } once the fight is decided

  // Guns and gear about as good as a player would carry to that depth.
  function kit({ depth, rarity }) {
    const full = (w) => { w.mag = w.stats.mag; w.reserve = w.reserveMax; return w; };
    const gun = (type, r) => full(generateWeapon({ type, rarity: r, level: depth }));
    player.level = depth;
    player.weapons = [gun('rifle', rarity), gun('shotgun', rarity), gun('pistol', 'uncommon'), null];
    for (const slot of ['plating', 'boots', 'mask']) player.gear[slot] = generateGear({ slot, rarity: 'rare', level: depth });
    state.credits = 0;
    refreshGearMods();
    player.hp = player.maxHp;
    player.shield = player.maxShield;
    player.slot = 0;
    equipWeapon(0, false);
    updateHud();
  }

  // Call once a fresh run has been set up with `state.practice` naming the fight.
  function begin() {
    const fight = PRACTICE[state.practice];
    leaving = null;
    clearFloorEntities();
    kit(fight);
    state.wave = fight.depth;
    beginFloor(fight.depth, (Math.random() * 0xffffffff) >>> 0, fight.kind);
  }

  function result(text) {
    leaving = null;
    quitToTitle();
    els.practiceResult.textContent = text;
    els.practicePanel.classList.remove('hidden');
  }

  function won() {
    const fight = PRACTICE[state.practice];
    const seconds = Math.round(state.clock.limit - state.clock.left);
    state.clock.active = false;
    leaving = { left: LEAVE_SECONDS, text: `You beat ${fight.name} in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}.` };
    showBanner('PRACTICE WON', fight.name, 'Back to the title screen.', 2200, false);
  }

  const lost = (why) => result(why === 'time' ? `The Ash Clock ran out against ${PRACTICE[state.practice].name}.` : `${PRACTICE[state.practice].name} killed you.`);

  function update(dt) {
    if (!leaving) return;
    leaving.left -= dt;
    if (leaving.left <= 0) result(leaving.text);
  }

  return { begin, won, lost, update };
}
