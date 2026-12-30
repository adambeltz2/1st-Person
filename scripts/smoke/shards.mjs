// Splits the smoke areas into groups of similar running time, so CI can run them side
// by side. The seconds are rough timings from CI; an area without one still runs.
const SECONDS = {
  floors: 37, war: 34, practice: 30, endings: 25, resume: 15, build: 13, keyboard: 12, hint: 11, bosses: 11,
  combat: 10, start: 9, loot: 7, budget: 8, controls: 7, crash: 6, reload: 4,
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
