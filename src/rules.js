// Endless floor rules: from depth 11, each floor gets one extra rule picked from the
// run seed, so a seeded run and the Daily Pit meet the same rule on the same floor.
// Every rule has a cost and a reward. Champion floors keep their own rules.
// Kept free of Three.js so `npm run check` can test it.

export const RULE_FROM_DEPTH = 11;

export const RULES = {
  longfuse: { name: 'LONG FUSE', text: '+20% Ash Clock. Enemies have +15% health.', clock: 1.2, hp: 1.15 },
  powder: { name: 'POWDER FLOOR', text: 'Every barrel explodes and more Penitents walk. +25% credits.', powder: true, credits: 1.25 },
  frenzy: { name: 'FRENZY', text: 'Enemies move 20% faster. +25% XP.', speed: 1.2, xp: 1.25 },
  tithe: { name: 'DOUBLE TITHE', text: '−15% Ash Clock. Double credits.', clock: 0.85, credits: 2 },
  drywell: { name: 'DRY WELL', text: 'Enemies drop no health. Clearing the floor heals you fully.', noHealth: true, fullHeal: true },
  blackout: { name: 'BLACKOUT', text: 'The map shows only the gate. +50% credits.', blackout: true, credits: 1.5 },
  brittle: { name: 'BRITTLE BONES', text: '−15% Ash Clock. Enemies have −20% health.', clock: 0.85, hp: 0.8 },
  bulwark: { name: 'IRON HIDE', text: 'Enemies have +25% health. +40% credits.', hp: 1.25, credits: 1.4 },
  quickfeet: { name: 'QUICK FEET', text: 'Enemies move 20% faster. Clearing a floor heals you fully.', speed: 1.2, fullHeal: true },
  longbell: { name: 'LONG BELL', text: '+20% Ash Clock. Enemies move 15% faster.', clock: 1.2, speed: 1.15, dailyOnly: true },
  shortfuse: { name: 'SHORT FUSE', text: '−35% Ash Clock. +50% XP.', clock: 0.65, xp: 1.5 },
  norecharge: { name: 'NO RECHARGE', text: 'Your shield does not refill during a floor. +30% credits.', noRecharge: true, credits: 1.3 },
  sidearm: { name: 'SIDEARM ONLY', text: 'Only pistols fire on this floor. +40% XP.', pistolOnly: true, xp: 1.4 },
};
export const RULE_KEYS = Object.keys(RULES).filter((k) => !RULES[k].dailyOnly);

// The Daily Pit's twist: one rule for the whole day, on every floor but a champion's.
export const TWIST_KEYS = ['longbell', 'powder', 'drywell', 'tithe', 'frenzy', 'brittle', 'bulwark', 'quickfeet', 'shortfuse', 'norecharge', 'sidearm'];
export function twistFor(date) {
  let h = 2166136261;
  for (const ch of `twist:${date}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return TWIST_KEYS[(h >>> 9) % TWIST_KEYS.length];
}

// The Weekly Challenge's twist: one rule from the Daily Pit pool for the whole week.
export function weeklyTwistFor(week) {
  let h = 2166136261;
  for (const ch of `weekly:${week}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return TWIST_KEYS[(h >>> 9) % TWIST_KEYS.length];
}

// The rule a floor of this run gets: the day's twist on a Daily Pit, the week's
// twist on a Weekly Challenge, else the endless rule.
export const floorRule = (depth, seed) => (seed.kind === 'daily' ? twistFor(seed.date) : seed.kind === 'weekly' ? weeklyTwistFor(seed.week) : ruleFor(depth, seed.seed));

// The rule of a floor, or null for none.
export function ruleFor(depth, seed = 0) {
  if (depth < RULE_FROM_DEPTH || depth % 5 === 0) return null;
  let h = 2166136261;
  for (const ch of `rule:${seed}:${depth}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return RULE_KEYS[(h >>> 9) % RULE_KEYS.length];
}

// Put a rule on a fresh floor, before anything on it wakes or is drawn. Walls and
// props stay where they were.
export function applyRule(layout, key) {
  const rule = RULES[key];
  layout.rule = rule ? key : null;
  if (!rule) return layout;
  if (rule.clock) layout.clockLimit = Math.round(layout.clockLimit * rule.clock);
  if (rule.powder) {
    for (const barrel of layout.barrels) barrel.kind = 0; // kind 0 is the explosive one
    // Every fourth ordinary foe carries a keg instead.
    const foes = layout.waves ? layout.waves.flat() : layout.spawns;
    foes.filter((s) => !s.boss && s.kind !== 'husk' && s.kind !== 'cantor').forEach((s, i) => { if (i % 4 === 0) s.kind = 'bomber'; });
  }
  return layout;
}
