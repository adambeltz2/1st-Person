// Glory and ranks. The war pays in nothing else: a won mission banks glory for the
// kills, the speed and the mission itself (see docs/CAMPAIGN.md).

export const RANKS = [
  { name: 'PIT-BORN', at: 0 },
  { name: 'BLADE', at: 300 },
  { name: 'WARDEN', at: 800 },
  { name: 'CHAMPION', at: 1600 },
  { name: 'WARBRINGER', at: 3000 },
];

export const MISSION_GLORY = { hunt: 100, hold: 100, mother: 400 };
export const KILL_GLORY = 3;
export const SPEED_GLORY = { swift: 60, steady: 30, scraped: 0 };

export function gloryFor(mission, kills, grade) {
  return (MISSION_GLORY[mission] || 0) + Math.max(0, kills) * KILL_GLORY + (SPEED_GLORY[grade] || 0);
}

// The rank held with this much glory, and the one after it (none at the top).
export function rankFor(glory) {
  let i = 0;
  while (i + 1 < RANKS.length && glory >= RANKS[i + 1].at) i++;
  return { ...RANKS[i], next: RANKS[i + 1] || null };
}

export function rankLine(glory) {
  const rank = rankFor(glory);
  const next = rank.next ? ` · ${rank.next.at - glory} TO ${rank.next.name}` : '';
  return `${rank.name} · ${glory} GLORY${next}`;
}
