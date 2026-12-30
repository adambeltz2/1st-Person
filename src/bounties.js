// Optional floor bounties. One per normal run floor, picked from the floor seed so
// shared and Daily Pit seeds give everyone the same bounty. Rewards are small on
// purpose: they add a choice, not a second grade reward.
import { floorSeed } from './run.js';

export const BOUNTY_NO_DAMAGE_SECONDS = 20;
export const BOUNTY_CARRY_SECONDS = 5;
export const WAR_BOUNTY_GLORY = 20; // small glory reward for a war mission bounty

export const BOUNTIES = {
  hunter: {
    id: 'hunter',
    title: 'KILL 3 ENEMIES',
    text: 'Kill 3 enemies before the floor ends.',
    goal: 3,
    reward: { credits: 25 },
  },
  brawler: {
    id: 'brawler',
    title: 'MELEE KILL',
    text: 'Kill an enemy with melee.',
    reward: { credits: 30 },
  },
  chest: {
    id: 'chest',
    title: 'OPEN THE CURSED CHEST',
    text: 'Open the cursed chest.',
    reward: { credits: 30 },
  },
  clean: {
    id: 'clean',
    title: 'NO HEALING',
    text: 'Clear the floor without healing.',
    reward: { credits: 25 },
  },
  untouched: {
    id: 'untouched',
    title: 'NO DAMAGE FOR 20s',
    text: 'Go 20 seconds without taking damage.',
    reward: { carry: BOUNTY_CARRY_SECONDS },
  },
  clock: {
    id: 'clock',
    title: 'CLEAR WITH HALF THE CLOCK',
    text: 'Clear the floor with half the Ash Clock left.',
    reward: { carry: BOUNTY_CARRY_SECONDS },
  },
};

export const BOUNTY_IDS = Object.keys(BOUNTIES);

// Bounties that fit this floor. A floor without a cursed chest or a clock never
// offers the chest or time bounties, and champion floors skip the three-kill list.
export function bountyPool({ kind = 'dungeon', hasChest = false, clockLimit = 0 } = {}) {
  return BOUNTY_IDS.filter((id) => {
    if (id === 'hunter') return kind !== 'boss';
    if (id === 'chest') return !!hasChest;
    if (id === 'untouched' || id === 'clock') return clockLimit > 0;
    return true;
  });
}

// Pure: same seed, depth and floor shape always give the same bounty.
export function chooseBounty({ seed = 0, depth = 1, kind = 'dungeon', hasChest = false, clockLimit = 0 } = {}) {
  const pool = bountyPool({ kind, hasChest, clockLimit });
  if (!pool.length) return null;
  const roll = (floorSeed(seed, depth) ^ Math.imul(Math.max(1, depth | 0), 0x9e3779b1)) >>> 0;
  return { ...BOUNTIES[pool[roll % pool.length]] };
}

// War missions use the same goal rules and pool, picked from the mission seed,
// but pay a small glory reward instead of credits or carried time. Pit bounties
// keep their own rules, rewards and seeds above.
export function chooseWarBounty(input = {}) {
  const picked = chooseBounty(input);
  if (!picked) return null;
  return { ...picked, reward: { glory: WAR_BOUNTY_GLORY } };
}

export function bountyRewardText(bounty) {
  const id = typeof bounty === 'string' ? bounty : bounty && bounty.id;
  const reward = (bounty && typeof bounty === 'object' && bounty.reward) || (BOUNTIES[id] && BOUNTIES[id].reward) || {};
  const parts = [];
  if (reward.credits) parts.push(`+$${reward.credits}`);
  if (reward.carry) parts.push(`+${reward.carry}s next floor`);
  if (reward.glory) parts.push(`+${reward.glory} glory`);
  return parts.join(' · ');
}

// Live progress for the HUD line: kills so far for the three-kill bounty, and the
// seconds left for the no-damage bounty. Empty when there is nothing to count or
// once the bounty is done or failed.
export function bountyProgressText(bounty) {
  if (!bounty || bounty.done || bounty.failed) return '';
  if (bounty.id === 'hunter') {
    const kills = Math.max(0, Math.floor(Number(bounty.kills) || 0));
    return `${Math.min(BOUNTIES.hunter.goal, kills)}/${BOUNTIES.hunter.goal}`;
  }
  if (bounty.id === 'untouched') {
    const timer = Math.max(0, Number(bounty.timer) || 0);
    return `${Math.max(0, Math.ceil(BOUNTY_NO_DAMAGE_SECONDS - timer))}s left`;
  }
  return '';
}

// Apply one floor event to a bounty in place. Events: kill (with melee flag),
// damage, tick (with dt), heal and chest.
export function applyBountyEvent(bounty, event) {
  if (!bounty || bounty.done || bounty.failed || !event) return bounty;
  if (event.type === 'kill') {
    if (bounty.id === 'hunter') {
      bounty.kills = (Number(bounty.kills) || 0) + 1;
      if (bounty.kills >= BOUNTIES.hunter.goal) bounty.done = true;
    } else if (bounty.id === 'brawler' && event.melee) {
      bounty.done = true;
    }
  } else if (event.type === 'damage') {
    if (bounty.id === 'untouched') bounty.timer = 0;
  } else if (event.type === 'tick') {
    if (bounty.id === 'untouched') {
      bounty.timer = (Number(bounty.timer) || 0) + Math.max(0, Number(event.dt) || 0);
      if (bounty.timer >= BOUNTY_NO_DAMAGE_SECONDS) {
        bounty.timer = BOUNTY_NO_DAMAGE_SECONDS;
        bounty.done = true;
      }
    }
  } else if (event.type === 'heal') {
    if (bounty.id === 'clean') {
      bounty.healed = true;
      bounty.failed = true;
    }
  } else if (event.type === 'chest') {
    if (bounty.id === 'chest') bounty.done = true;
  }
  return bounty;
}

// Decide a still-open bounty when the floor is cleared. `res` is the clock result
// ({ left, limit }), or null when the floor had no running clock.
export function resolveBountyAtClear(bounty, res = null) {
  if (!bounty || bounty.paid || bounty.done || bounty.failed) return bounty;
  if (bounty.id === 'clean') {
    if (bounty.healed) bounty.failed = true;
    else bounty.done = true;
  } else if (bounty.id === 'clock') {
    if (res && res.limit > 0 && res.left >= res.limit * 0.5) bounty.done = true;
    else bounty.failed = true;
  } else {
    bounty.failed = true;
  }
  return bounty;
}
