// Splits the smoke areas into groups of similar running time, so CI can run them side
// by side. The seconds are measured from CI; an area without one still runs.
export const SMOKE_SHARDS = 6; // browser jobs CI runs side by side (see ci.yml)
const SECONDS = {
  war: 70, endings: 55, twists: 55, practice: 50, enemies: 40, build: 40, controls: 40, codex: 35, hint: 30, resume: 30,
  floors: 28, keyboard: 25, combat: 25, bosses: 22, start: 22, loot: 17, budget: 15, crash: 12, reload: 8,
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
