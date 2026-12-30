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
};
export const RULE_KEYS = Object.keys(RULES);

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
