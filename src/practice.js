// Boss practice: straight to a champion fight with fitting gear. Nothing here counts.
// No records, no saved run, no echo and no champion title; main.js checks
// `state.practice` wherever one of those would be written. Best times stay on
// this device under their own key, apart from records and cloud saves.
import { arrange } from './slots.js';
import { generateWeapon, generateGear } from './loot.js';

export const PRACTICE = {
  tyrant: { name: 'THE BELL TYRANT', depth: 5, rarity: 'rare' },
  pulpit: { name: 'THE PULPIT', depth: 10, rarity: 'epic' },
  mother: { name: 'THE IRON MOTHER', depth: 9, rarity: 'rare', kind: 'arena' },
  wyrm: { name: 'THE ASH WYRM', depth: 9, rarity: 'epic', kind: 'arena' },
};
export const PRACTICE_BEST_KEY = 'dust-and-bone-practice-v1';
const LEAVE_SECONDS = 2.5; // time to watch the boss go down

const timeText = (seconds) => {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

export function createPractice({ els, state, player, beginFloor, clearFloorEntities, equipWeapon, refreshGearMods, updateHud, quitToTitle, showBanner, readStorage, writeStorage }) {
  let leaving = null; // { left, text } once the fight is decided
  let startedAt = 0; // state.time when the fight began
  let endedAt = 0; // state.time when the fight stopped, 0 while it runs
  let damageTaken = 0; // all health damage during the fight
  let shownTimer = '';
  let bests = loadBests();

  function loadBests() {
    const raw = readStorage(PRACTICE_BEST_KEY, null);
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const id of Object.keys(PRACTICE)) {
      const t = Number(raw[id]);
      if (Number.isFinite(t) && t >= 0) out[id] = t;
    }
    return out;
  }

  // Best time next to each champion on the title panel.
  function renderBests() {
    for (const el of els.practicePanel.querySelectorAll('[data-best]')) {
      const best = bests[el.dataset.best];
      el.textContent = typeof best === 'number' ? `BEST ${timeText(best)}` : 'BEST —';
    }
  }

  function fightSeconds() {
    return Math.max(0, (endedAt || state.time) - startedAt);
  }

  // HUD line: the live fight timer and damage taken. Touches the DOM only on change.
  function showTimer() {
    const text = `PRACTICE ${timeText(fightSeconds())} · DAMAGE TAKEN ${Math.round(damageTaken)}`;
    if (text === shownTimer) return;
    shownTimer = text;
    els.practiceTimer.textContent = text;
  }

  // Guns and gear about as good as a player would carry to that depth.
  function kit({ depth, rarity }) {
    const full = (w) => { w.mag = w.stats.mag; w.reserve = w.reserveMax; return w; };
    const gun = (type, r) => full(generateWeapon({ type, rarity: r, level: depth }));
    player.level = depth;
    player.weapons = arrange([gun('rifle', rarity), gun('shotgun', rarity), gun('pistol', 'uncommon')]).weapons;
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
    endedAt = 0;
    damageTaken = 0;
    clearFloorEntities();
    kit(fight);
    state.wave = fight.depth;
    beginFloor(fight.depth, (Math.random() * 0xffffffff) >>> 0, fight.kind);
    startedAt = state.time;
    shownTimer = '';
    els.practiceTimer.classList.remove('hidden');
    showTimer();
  }

  function result(text) {
    leaving = null;
    quitToTitle();
    els.practiceTimer.classList.add('hidden');
    renderBests();
    els.practiceResult.textContent = text;
    els.modesPanel.classList.remove('hidden');
    els.practicePanel.classList.remove('hidden');
  }

  function won() {
    const id = state.practice;
    const fight = PRACTICE[id];
    endedAt = state.time;
    const seconds = fightSeconds();
    state.clock.active = false;
    const prev = bests[id];
    const isBest = typeof prev !== 'number' || seconds < prev;
    if (isBest) {
      bests = { ...bests, [id]: seconds };
      writeStorage(PRACTICE_BEST_KEY, bests);
    }
    leaving = { left: LEAVE_SECONDS, text: `You beat ${fight.name} in ${timeText(seconds)}. Damage taken: ${Math.round(damageTaken)}.${isBest ? ' New best.' : ''}` };
    showBanner('PRACTICE WON', fight.name, 'Back to the title screen.', 2200, false);
  }

  const lost = (why) => {
    endedAt = state.time;
    result(why === 'time' ? `The Ash Clock ran out against ${PRACTICE[state.practice].name}.` : `${PRACTICE[state.practice].name} killed you.`);
  };

  // Health damage after the shield, from damagePlayer in main.js.
  function noteDamage(amount) {
    if (!state.practice || endedAt || leaving) return;
    const n = Math.max(0, Number(amount) || 0);
    if (n <= 0) return;
    damageTaken += n;
    showTimer();
  }

  function update(dt) {
    showTimer();
    if (!leaving) return;
    leaving.left -= dt;
    if (leaving.left <= 0) result(leaving.text);
  }

  renderBests();
  return { begin, won, lost, update, noteDamage, renderBests };
}
