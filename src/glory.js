// Glory and ranks. The war pays in nothing else: a won mission banks glory for the
// kills, the speed and the mission itself (see docs/CAMPAIGN.md). Each new rank pays
// a one-time credits reward.

export const RANKS = [
  { name: 'PIT-BORN', at: 0, reward: 0 },
  { name: 'BLADE', at: 300, reward: 100 },
  { name: 'WARDEN', at: 800, reward: 250 },
  { name: 'CHAMPION', at: 1600, reward: 500 },
  { name: 'WARBRINGER', at: 3000, reward: 1000 },
];

export const MISSION_GLORY = { hunt: 100, hold: 100, raid: 150, mother: 400 };
export const KILL_GLORY = 3;
export const SPEED_GLORY = { swift: 60, steady: 30, scraped: 0 };

export function gloryFor(mission, kills, grade) {
  return (MISSION_GLORY[mission] || 0) + Math.max(0, kills) * KILL_GLORY + (SPEED_GLORY[grade] || 0);
}

// How many ranks are held with this much glory (Pit-Born is 0).
export function rankIndex(glory) {
  let i = 0;
  while (i + 1 < RANKS.length && glory >= RANKS[i + 1].at) i++;
  return i;
}

// The rank held with this much glory, and the one after it (none at the top).
export function rankFor(glory) {
  const i = rankIndex(glory);
  return { ...RANKS[i], next: RANKS[i + 1] || null };
}

// Credits for a rank-up. `paid` is the number of rank rewards already paid, so each
// rank pays once. Crossing more than one rank at a time pays for each of them.
export function rankReward(paid, glory) {
  const upto = rankIndex(glory);
  const from = Math.max(0, Math.floor(paid));
  let credits = 0;
  for (let i = from + 1; i <= upto; i++) credits += RANKS[i].reward || 0;
  return { paid: Math.max(from, upto), credits };
}

export function rankLine(glory) {
  const rank = rankFor(glory);
  const next = rank.next ? ` · ${rank.next.at - glory} TO ${rank.next.name}` : '';
  return `${rank.name} · ${glory} GLORY${next}`;
}
