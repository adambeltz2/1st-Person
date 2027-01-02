// Splits the smoke areas into groups of similar running time, so CI can run them side
// by side. The seconds are measured from CI; an area without one still runs.
export const SMOKE_SHARDS = 6; // browser jobs CI runs side by side (see ci.yml)
const SECONDS = {
  enemies: 70, war: 70, practice: 63, endings: 52, twists: 50, codex: 45, floors: 35, resume: 30, build: 26,
  keyboard: 25, bosses: 23, hint: 22, combat: 21, start: 18, budget: 17, loot: 15, controls: 14, crash: 13, reload: 8,
};
const DEFAULT_SECONDS = 20;

export function shardAreas(areas, count) {
  const groups = Array.from({ length: count }, () => ({ total: 0, areas: [] }));
  const cost = (name) => SECONDS[name] ?? DEFAULT_SECONDS;
  for (const name of [...areas].sort((a, b) => cost(b) - cost(a) || areas.indexOf(a) - areas.indexOf(b))) {
    const group = groups.reduce((least, g) => (g.total < least.total ? g : least));
    group.total += cost(name);
    group.areas.push(name);
  }
  return groups.map((g) => g.areas);
}
