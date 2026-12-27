// Headless sanity checks for the parts of the game that do not need a browser:
// floor generation, the Ash Clock and gear rolls. Run with `npm run check`.
import { generateLayout, floorKind, ashClockLimit, clockGrade, clockCarry, CLOCK_CARRY_CAP, CLOCK_SWIFT_RATIO, CLOCK_STEADY_RATIO } from '../src/dungeon.js';
import { generateGear, GEAR_ORDER, GEAR_SLOTS, GEAR_LEGENDARIES, GEAR_STAT_INFO, gearStatText, gearStatValue, gearIcon, RARITIES } from '../src/loot.js';

let failures = 0;
function check(name, condition, detail = '') {
  if (condition) return;
  failures++;
  if (failures <= 25) console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
}

// --- Floors and the Ash Clock ----------------------------------------------
const kinds = { dungeon: 0, arena: 0, boss: 0 };
let limits = { min: Infinity, max: 0, count: 0 };
for (let depth = 1; depth <= 30; depth++) {
  for (let seed = 1; seed <= 25; seed++) {
    const layout = generateLayout({ depth, seed });
    kinds[layout.kind]++;
    const where = `depth ${depth} seed ${seed} (${layout.kind})`;
    check('known floor kind', layout.kind in kinds, where);
    check('boss only on every fifth depth', (layout.kind === 'boss') === (depth % 5 === 0), where);
    check('depth 1 is always a dungeon', depth !== 1 || layout.kind === 'dungeon', where);
    check('floor kind is deterministic', layout.kind === floorKind(depth, seed), where);
    check('clock limit is set', Number.isFinite(layout.clockLimit) && layout.clockLimit > 20, `${where}: ${layout.clockLimit}`);
    check('clock limit is sane', layout.clockLimit <= 400, `${where}: ${layout.clockLimit}`);
    const enemies = layout.waves ? layout.waves.reduce((n, w) => n + w.length, 0) : layout.spawns.length;
    const expected = ashClockLimit(layout.kind, depth, enemies, layout.waves ? layout.waves.length : 0, layout.roomCount);
    check('clock limit matches its floor', layout.clockLimit === expected, `${where}: ${layout.clockLimit} vs ${expected}`);
    limits.min = Math.min(limits.min, layout.clockLimit);
    limits.max = Math.max(limits.max, layout.clockLimit);
    limits.count++;
  }
}
check('all floor kinds appear', kinds.dungeon > 0 && kinds.arena > 0 && kinds.boss > 0, JSON.stringify(kinds));
const menuLayout = generateLayout({ depth: 3, seed: 7, menu: true });
check('menu backdrop has no clock', menuLayout.clockLimit === 0, `got ${menuLayout.clockLimit}`);

// Grades and carried time.
check('swift at 40% left', clockGrade(40, 100) === 'swift');
check('steady just below swift', clockGrade(39.9, 100) === 'steady');
check('steady at 15% left', clockGrade(15, 100) === 'steady');
check('scraped below steady', clockGrade(14.9, 100) === 'scraped');
check('scraped at zero', clockGrade(0, 100) === 'scraped');
check('carry is half of what is left', clockCarry(20) === 10);
check('carry is capped', clockCarry(600) === CLOCK_CARRY_CAP && CLOCK_CARRY_CAP === 15);
check('carry never goes negative', clockCarry(-5) === 0);
check('grade ratios stay ordered', CLOCK_SWIFT_RATIO > CLOCK_STEADY_RATIO && CLOCK_STEADY_RATIO > 0);

// --- Gear -------------------------------------------------------------------
const seenIds = new Set();
const affixCount = { common: 0, uncommon: 1, rare: 2, epic: 3 };
for (const slot of GEAR_ORDER) {
  check('slot has a label and names', !!GEAR_SLOTS[slot].label && GEAR_SLOTS[slot].names.length >= 3, slot);
  for (const key of GEAR_SLOTS[slot].statKeys) check('stat has display info', !!GEAR_STAT_INFO[key] && !!gearStatText(key, 3) && !!gearStatValue(key, 3), `${slot}.${key}`);
  for (const rarity of Object.keys(RARITIES)) {
    for (let level = 1; level <= 12; level += 3) {
      const g = generateGear({ slot, rarity, level });
      const where = `${slot} ${rarity} lv${level}`;
      check('gear id is unique', !seenIds.has(g.id), where);
      seenIds.add(g.id);
      check('gear has a name', typeof g.name === 'string' && g.name.length > 3 && !/undefined|NaN/.test(g.name), `${where}: ${g.name}`);
      const primary = GEAR_SLOTS[slot].statKeys[0];
      check('primary stat is positive', g.stats[primary] > 0, `${where}: ${primary}=${g.stats[primary]}`);
      for (const [key, value] of Object.entries(g.stats)) {
        check('stat is a clean number', typeof value === 'number' && Number.isFinite(value) && value >= 0, `${where}: ${key}=${value}`);
      }
      if (rarity !== 'legendary') {
        check('affix count follows rarity', g.affixes.length === affixCount[rarity], `${where}: ${g.affixes.length}`);
        check('value is positive', g.value > 0, where);
      }
      check('icon renders an svg', gearIcon(g).startsWith('<svg') && gearIcon(g).includes('</svg>'), where);
    }
  }
}
for (const def of GEAR_LEGENDARIES) {
  const g = generateGear({ forceLegendary: true, slot: def.slot, level: 6 });
  check('legendary gear rolls its slot item', g.rarity === 'legendary' && g.name === def.name && g.effect === def.effect, def.name);
  check('legendary gear has red text and a desc', !!g.redText && !!g.desc && !!g.legendary, def.name);
  check('legendary plating scales shield', def.slot !== 'plating' || g.stats.shield > 40, def.name);
}

// Gear odds: legendary gear must be reachable from normal rolls (not just forced).
let legendaryRolls = 0;
for (let i = 0; i < 3000; i++) if (generateGear({ level: 10, luck: 5 }).rarity === 'legendary') legendaryRolls++;
check('legendary gear drops from normal rolls', legendaryRolls > 0, `0 in 3000`);

console.log(`floors: ${limits.count} checked — dungeon ${kinds.dungeon}, arena ${kinds.arena}, boss ${kinds.boss}; clocks ${limits.min}s..${limits.max}s`);
console.log(`gear: ${seenIds.size} pieces checked — ${GEAR_ORDER.length} slots, ${GEAR_LEGENDARIES.length} legendaries, ${legendaryRolls}/3000 natural legendary rolls`);
if (failures) {
  console.error(`check failed: ${failures} problem(s)`);
  process.exit(1);
}
console.log('check passed');
