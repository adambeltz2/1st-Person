// Loot generation: procedural, rarity-driven guns in the spirit of a wasteland looter shooter.

export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const RARITIES = {
  common: {
    key: 'common', label: 'COMMON', tier: 0, color: '#d8d2c4', dark: '#6f6a61',
    mult: 1.0, affixes: 0, weight: 58, prefix: 'Scrap', value: 1,
  },
  uncommon: {
    key: 'uncommon', label: 'UNCOMMON', tier: 1, color: '#62e36b', dark: '#1f6a2a',
    mult: 1.14, affixes: 1, weight: 27, prefix: 'Honed', value: 1.8,
  },
  rare: {
    key: 'rare', label: 'RARE', tier: 2, color: '#42b8ff', dark: '#15548a',
    mult: 1.3, affixes: 2, weight: 11.5, prefix: 'Tempered', value: 3.2,
  },
  epic: {
    key: 'epic', label: 'EPIC', tier: 3, color: '#c56bff', dark: '#5e218a',
    mult: 1.5, affixes: 3, weight: 3.2, prefix: 'Cursed', value: 6,
  },
  legendary: {
    key: 'legendary', label: 'LEGENDARY', tier: 4, color: '#ffa021', dark: '#8a4a00',
    mult: 1.82, affixes: 0, weight: 0.65, prefix: 'Fabled', value: 12,
  },
};

// Salvage pays back part of an item's value: 30% normally, 50% for legendary.
export const SALVAGE_RATE = 0.3;
export const SALVAGE_LEGENDARY_RATE = 0.5;
export function salvageRefund(item) {
  const value = Number(item && item.value);
  if (!Number.isFinite(value) || value <= 0) return 0;
  const rate = item.rarity === 'legendary' ? SALVAGE_LEGENDARY_RATE : SALVAGE_RATE;
  return Math.round(value * rate);
}
export function salvageNeedsConfirm(item) {
  return (RARITIES[item && item.rarity]?.tier ?? 0) >= RARITIES.rare.tier;
}

// Spares that bulk salvage may take: common items only, never locked and never the held gun.
// Worn gear is not in the bag, so it is never offered.
export function bulkSalvageCandidates(bag, weapons, heldSlot = -1) {
  const out = [];
  (bag || []).forEach((g, i) => { if (g && g.rarity === 'common' && !g.locked) out.push({ source: 'gear', index: i, item: g }); });
  (weapons || []).forEach((w, i) => { if (i !== heldSlot && w && w.rarity === 'common' && !w.locked) out.push({ source: 'gun', index: i, item: w }); });
  return out;
}

// Bench upgrades: spend credits to raise a spare gun or spare bag gear by one level.
// The cap is per prep-room visit (per floor). Legendary items are hand-tuned, so they stay fixed.
export const UPGRADE_CAP = 2;
const UPGRADE_RARITY_MULT = { common: 1, uncommon: 1.4, rare: 1.9, epic: 2.5 };

export function upgradePrice(item) {
  if (!item || typeof item !== 'object') return 0;
  const mult = UPGRADE_RARITY_MULT[item.rarity];
  if (!mult) return 0;
  const level = Math.max(1, Math.round(Number(item.level) || 1));
  return Math.round((20 + 15 * level) * mult);
}

export function canUpgrade(item) {
  return upgradePrice(item) > 0;
}

function weaponAtLevel(weapon, level) {
  const typeInfo = TYPES[weapon.type];
  const rarityInfo = RARITIES[weapon.rarity];
  const mfr = MANUFACTURERS.find((m) => m.key === weapon.manufacturerKey);
  if (!typeInfo || !rarityInfo || !mfr) return null;
  const legendary = weapon.legendary || null;
  const base = legendary ? { ...typeInfo.base, ...legendary.overrides } : { ...typeInfo.base };
  const s = { ...base };
  s.damage *= mfr.mods.damage;
  s.fireRate *= mfr.mods.fireRate;
  s.mag *= mfr.mods.mag;
  s.reload *= mfr.mods.reload;
  s.spread *= mfr.mods.spread;
  s.crit *= mfr.mods.crit;
  s.damage *= legendary ? 1.0 : rarityInfo.mult;
  for (const a of weapon.affixes || []) {
    const def = AFFIXES.find((x) => x.key === a.key);
    if (def) def.apply(s);
  }
  s.damage *= 1 + 0.115 * (level - 1);
  s.crit = Math.min(s.crit, 3.4);
  const stats = {
    damage: Math.max(1, Math.round(s.damage)),
    fireRate: Math.max(0.3, Math.round(s.fireRate * 100) / 100),
    mag: Math.max(1, Math.round(s.mag)),
    reload: Math.max(0.5, Math.round(s.reload * 100) / 100),
    spread: Math.max(0.0005, Math.round(s.spread * 10000) / 10000),
    pellets: Math.max(1, Math.round(s.pellets)),
    crit: Math.round(s.crit * 100) / 100,
    falloff: typeInfo.base.falloff,
    effect: weapon.effect ?? null,
  };
  const reserveMax = Math.ceil(stats.mag * 5 + 10 + level * 2);
  const dps = Math.round(stats.damage * stats.pellets * stats.fireRate * (stats.pellets > 1 ? 0.82 : 1));
  const score = Math.round(dps * (1 + (stats.crit - 1) * 0.12));
  const value = Math.round((12 + level * 7) * rarityInfo.value * (weapon.element !== 'none' ? 1.25 : 1));
  return { stats, reserveMax, dps, score, value };
}

function gearAtLevel(gear, level) {
  const info = GEAR_SLOTS[gear.slot];
  const rarityInfo = RARITIES[gear.rarity];
  if (!info || !rarityInfo) return null;
  const mult = rarityInfo.mult;
  const stats = { shield: 0, health: 0, recharge: 0, delay: 0, move: 0, sprint: 0, pickup: 0, reload: 0, swap: 0, clock: 0, luck: 0, greed: 0 };
  if (gear.slot === 'plating') stats.shield = Math.round((22 + 9 * level) * mult);
  else if (gear.slot === 'boots') stats.move = round1((4 + 0.45 * level) * mult);
  else if (gear.slot === 'mask') stats.reload = round1((6 + 0.6 * level) * mult);
  else if (gear.slot === 'sigil') stats.clock = Math.round((2 + 0.8 * level) * mult);
  const affixes = [];
  for (const a of gear.affixes || []) {
    const entry = (GEAR_AFFIX_POOLS[gear.slot] || []).find((x) => x.key === a.key);
    if (!entry) continue;
    const v = entry.value(level);
    stats[entry.key] = round1((stats[entry.key] || 0) + v);
    affixes.push({ ...a, key: entry.key, text: gearStatText(entry.key, v) });
  }
  const value = Math.round((14 + level * 8) * rarityInfo.value);
  return { stats, affixes, value };
}

// Raise an item one level in place, keeping its identity, rarity, set, affixes and effect.
// Returns the same item, or null when it cannot be upgraded.
export function upgradeItem(item) {
  if (!upgradePrice(item)) return null;
  const level = Math.max(1, Math.round(Number(item.level) || 1)) + 1;
  if (item.kind === 'gear') {
    if (item.legendary) return null;
    const next = gearAtLevel(item, level);
    if (!next) return null;
    item.level = level;
    item.stats = next.stats;
    item.affixes = next.affixes;
    item.value = next.value;
    return item;
  }
  if (item.stats && item.type) {
    if (item.legendary) return null;
    const next = weaponAtLevel(item, level);
    if (!next) return null;
    const oldStatsMag = Math.max(1, Math.round(Number(item.stats.mag) || 1));
    const oldReserveMax = Math.max(0, Math.round(Number(item.reserveMax) || 0));
    const oldMag = Number.isFinite(item.mag) ? item.mag : oldStatsMag;
    const oldReserve = Number.isFinite(item.reserve) ? item.reserve : oldReserveMax;
    item.level = level;
    item.stats = next.stats;
    item.dps = next.dps;
    item.score = next.score;
    item.reserveMax = next.reserveMax;
    item.value = next.value;
    if (item.infinite) item.mag = 1;
    else item.mag = Math.min(next.stats.mag, oldMag >= oldStatsMag ? next.stats.mag : oldMag);
    item.reserve = Math.min(next.reserveMax, oldReserve + Math.max(0, next.reserveMax - oldReserveMax));
    return item;
  }
  return null;
}

export const ELEMENTS = {
  none: { key: 'none', label: 'Kinetic', color: '#d8d2c4', adjective: 'Deadly', desc: 'Raw physical damage.' },
  fire: { key: 'fire', label: 'Incendiary', short: 'FIRE', color: '#ff6b2c', adjective: 'Searing', desc: 'Ignites targets for burn damage over time.' },
  shock: { key: 'shock', label: 'Shock', short: 'SHOCK', color: '#52c7ff', adjective: 'Voltaic', desc: 'Electrocutes targets and arcs to a nearby enemy.' },
  corrosive: { key: 'corrosive', label: 'Corrosive', short: 'ACID', color: '#9be22d', adjective: 'Blighted', desc: 'Melts armor. Targets take extra damage while corroded.' },
  cryo: { key: 'cryo', label: 'Cryo', short: 'CRYO', color: '#8fe6ff', adjective: 'Frozen', desc: 'Freezes targets, slowing them sharply.' },
};

export const TYPES = {
  pistol: {
    key: 'pistol', name: 'Pistol', auto: false, weight: 1.1,
    names: ['Sidearm', 'Last Word', 'Wasp', 'Verdict', 'Knuckle'],
    base: { damage: 25, fireRate: 3.7, mag: 10, reload: 1.25, spread: 0.011, pellets: 1, crit: 1.5, falloff: 0 },
  },
  smg: {
    key: 'smg', name: 'SMG', auto: true, weight: 1.0,
    names: ['Buzzsaw', 'Chatterbox', 'Hornet', 'Static', 'Motormouth'],
    base: { damage: 12, fireRate: 11.2, mag: 32, reload: 1.65, spread: 0.034, pellets: 1, crit: 1.4, falloff: 0 },
  },
  shotgun: {
    key: 'shotgun', name: 'Shotgun', auto: false, weight: 0.95,
    names: ['Grave Digger', 'Boomstick', 'Muckraker', 'Bell Ringer', 'Drum'],
    base: { damage: 11, fireRate: 1.3, mag: 6, reload: 2.0, spread: 0.075, pellets: 7, crit: 1.3, falloff: 1 },
  },
  rifle: {
    key: 'rifle', name: 'Assault Rifle', auto: true, weight: 1.0,
    names: ['Rattler', 'Warden', 'Repeater', 'Longshot', 'Pilgrim'],
    base: { damage: 19, fireRate: 7.2, mag: 24, reload: 1.85, spread: 0.021, pellets: 1, crit: 1.5, falloff: 0 },
  },
  sniper: {
    key: 'sniper', name: 'Sniper', auto: false, weight: 0.78,
    names: ['Whisper', 'Headhunter', 'Long Night', 'Bone Splitter', 'Judgement'],
    base: { damage: 112, fireRate: 1.15, mag: 5, reload: 2.35, spread: 0.0015, pellets: 1, crit: 2.0, falloff: 0 },
  },
};

export const TYPE_ORDER = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper'];

export const MANUFACTURERS = [
  {
    key: 'rustworks', label: 'RUSTWORKS', display: 'Rustworks', tagline: 'Heavy metal. Heavier consequences.',
    favors: ['shotgun', 'sniper', 'pistol'],
    mods: { damage: 1.2, fireRate: 0.88, mag: 1.0, reload: 1.05, spread: 1.1, crit: 1.0, element: 0 },
  },
  {
    key: 'hyena', label: 'HYENA ARMS', display: 'Hyena Arms', tagline: 'Spray first. Aim never.',
    favors: ['smg', 'rifle'],
    mods: { damage: 0.86, fireRate: 1.2, mag: 1.16, reload: 0.95, spread: 1.14, crit: 1.0, element: 0 },
  },
  {
    key: 'malice', label: 'MALICE & CO.', display: 'Malice & Co.', tagline: 'Every round is a small curse.',
    favors: ['smg', 'pistol', 'rifle'],
    mods: { damage: 1.0, fireRate: 1.0, mag: 1.06, reload: 1.0, spread: 1.0, crit: 1.05, element: 0.18 },
  },
  {
    key: 'ironsaint', label: 'IRON SAINT', display: 'Iron Saint', tagline: 'Built to outlast its owner.',
    favors: ['rifle', 'pistol', 'shotgun'],
    mods: { damage: 1.04, fireRate: 0.95, mag: 1.28, reload: 1.16, spread: 0.9, crit: 1.0, element: 0 },
  },
  {
    key: 'voidtech', label: 'VOIDTECH', display: 'Voidtech', tagline: 'Salvaged from something older.',
    favors: ['sniper', 'pistol', 'smg'],
    mods: { damage: 1.0, fireRate: 1.03, mag: 0.92, reload: 0.86, spread: 0.94, crit: 1.14, element: 0.12 },
  },
];

const AFFIXES = [
  { key: 'damage', label: 'Cruel', text: '+20% Damage', apply: (s) => { s.damage *= 1.2; } },
  { key: 'fireRate', label: 'Rapid', text: '+16% Fire Rate', apply: (s) => { s.fireRate *= 1.16; } },
  { key: 'mag', label: 'Deep', text: '+32% Magazine Size', apply: (s) => { s.mag *= 1.32; } },
  { key: 'reload', label: 'Quick', text: '-24% Reload Time', apply: (s) => { s.reload *= 0.76; } },
  { key: 'spread', label: 'True', text: '-34% Spread', apply: (s) => { s.spread *= 0.66; } },
  { key: 'crit', label: 'Wicked', text: '+22% Critical Damage', apply: (s) => { s.crit += 0.22; } },
];

// Legendary guns have a fixed personality: name, red text and a real gameplay effect.
export const LEGENDARIES = [
  {
    name: 'Bonefather', type: 'shotgun', element: 'shock', effect: 'chain', mfr: 'rustworks',
    redText: 'Family is forever.', desc: 'Every pellet chains lightning to a nearby enemy.',
    overrides: { damage: 15, fireRate: 1.22, mag: 5, reload: 1.9, spread: 0.068, pellets: 9, crit: 1.35 },
  },
  {
    name: 'Long Night', type: 'sniper', element: 'cryo', effect: 'headhunter', mfr: 'voidtech',
    redText: 'Sleep, little wolf.', desc: 'Critical hits deal double damage and freeze the target.',
    overrides: { damage: 132, fireRate: 1.0, mag: 4, reload: 2.2, spread: 0.001, pellets: 1, crit: 3.0 },
  },
  {
    name: 'Leech', type: 'smg', element: 'corrosive', effect: 'lifesteal', mfr: 'malice',
    redText: 'It drinks first.', desc: 'Heals you for 8% of all damage dealt.',
    overrides: { damage: 14, fireRate: 11.5, mag: 38, reload: 1.5, spread: 0.03, pellets: 1, crit: 1.45 },
  },
  {
    name: 'Glass Ceiling', type: 'rifle', element: 'fire', effect: 'glass', mfr: 'ironsaint',
    redText: 'Aim high. Fall hard.', desc: 'Devastating damage. Half-size magazine. Handle with care.',
    overrides: { damage: 44, fireRate: 6.4, mag: 12, reload: 1.8, spread: 0.02, pellets: 1, crit: 1.6 },
  },
  {
    name: 'Eternity', type: 'pistol', element: 'shock', effect: 'infinite', mfr: 'voidtech',
    redText: 'No reload. No mercy.', desc: 'Never consumes ammo. Pull the trigger forever.',
    overrides: { damage: 34, fireRate: 4.2, mag: 1, reload: 1.0, spread: 0.009, pellets: 1, crit: 1.6 },
  },
  {
    name: 'Boom Sabbath', type: 'rifle', element: 'fire', effect: 'explosive', mfr: 'rustworks',
    redText: 'Louder than prayer.', desc: 'Bullets explode on impact, damaging everything nearby.',
    overrides: { damage: 21, fireRate: 5.6, mag: 18, reload: 2.0, spread: 0.024, pellets: 1, crit: 1.5 },
  },
  {
    name: 'The Unspoken', type: 'smg', element: 'none', effect: 'doubleShot', mfr: 'hyena',
    redText: 'Every bullet brings a friend.', desc: 'Fires two bullets for the price of one.',
    overrides: { damage: 12, fireRate: 10.5, mag: 36, reload: 1.6, spread: 0.03, pellets: 2, crit: 1.4 },
  },
  {
    name: 'Grave Tide', type: 'shotgun', element: 'cryo', effect: 'lifesteal', mfr: 'malice',
    redText: 'The cold keeps what it takes.', desc: 'Heals for 10% of damage dealt. Freezes targets solid.',
    overrides: { damage: 14, fireRate: 1.45, mag: 6, reload: 1.85, spread: 0.072, pellets: 8, crit: 1.35 },
  },
  // Relics: a warlord's own gun. `relic` keeps it out of every random roll.
  {
    name: 'Mother’s Ram', type: 'shotgun', element: 'fire', effect: 'ram', mfr: 'rustworks', relic: true,
    redText: 'Get out of the lane.', desc: 'Every pellet shoves its target back. Sets targets alight.',
    overrides: { damage: 19, fireRate: 1.3, mag: 6, reload: 1.8, spread: 0.06, pellets: 10, crit: 1.4 },
  },
];

let nextId = 1;

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function weightedPick(entries) {
  const total = entries.reduce((sum, e) => sum + e[0], 0);
  let r = Math.random() * total;
  for (const [weight, value] of entries) {
    r -= weight;
    if (r <= 0) return value;
  }
  return entries[entries.length - 1][1];
}

export function rollRarity(level = 1, luck = 0, minRarity = 'common') {
  const minTier = RARITIES[minRarity]?.tier ?? 0;
  const entries = [];
  for (const key of RARITY_ORDER) {
    const r = RARITIES[key];
    if (r.tier < minTier) continue;
    let w = r.weight;
    if (key === 'rare') w += level * 0.22 + luck * 2.2;
    if (key === 'epic') w += level * 0.16 + luck * 1.25;
    if (key === 'legendary') w += level * 0.1 + luck * 0.55;
    entries.push([w, key]);
  }
  return weightedPick(entries);
}

export function generateWeapon(options = {}) {
  const level = Math.max(1, Math.round(options.level || 1));
  const luck = options.luck || 0;
  const wantLegendary = options.forceLegendary || options.rarity === 'legendary' || !!options.relic;
  let rarity = wantLegendary ? 'legendary' : (options.rarity && RARITIES[options.rarity] ? options.rarity : rollRarity(level, luck, options.minRarity || 'common'));
  let legendary = null;
  if (rarity === 'legendary') {
    const rolled = LEGENDARIES.filter((l) => !l.relic);
    const pool = options.type ? rolled.filter((l) => l.type === options.type) : rolled;
    legendary = LEGENDARIES.find((l) => l.relic && l.name === options.relic) || pick(pool.length ? pool : rolled);
    rarity = 'legendary';
  }
  const rarityInfo = RARITIES[rarity];
  const typeKey = legendary ? legendary.type : (options.type && TYPES[options.type] ? options.type : weightedPick(TYPE_ORDER.map((k) => [TYPES[k].weight, k])));
  const typeInfo = TYPES[typeKey];
  const mfrKey = legendary ? legendary.mfr : weightedPick(MANUFACTURERS.map((m) => [m.favors.includes(typeKey) ? 1.7 : 0.8, m.key]));
  const mfr = MANUFACTURERS.find((m) => m.key === mfrKey);

  const base = legendary ? { ...typeInfo.base, ...legendary.overrides } : { ...typeInfo.base };
  const s = { ...base };

  // Manufacturer character.
  s.damage *= mfr.mods.damage;
  s.fireRate *= mfr.mods.fireRate;
  s.mag *= mfr.mods.mag;
  s.reload *= mfr.mods.reload;
  s.spread *= mfr.mods.spread;
  s.crit *= mfr.mods.crit;

  // Rarity scales damage. Legendary stats are already hand-tuned, so they get a smaller bump.
  s.damage *= legendary ? 1.0 : rarityInfo.mult;

  // Random affixes on non-legendary gear.
  const affixes = [];
  if (!legendary) {
    const pool = [...AFFIXES];
    for (let i = 0; i < rarityInfo.affixes && pool.length; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const affix = pool.splice(idx, 1)[0];
      affix.apply(s);
      affixes.push({ key: affix.key, label: affix.label, text: affix.text });
    }
  }

  // Level scaling.
  const levelScale = 1 + 0.115 * (level - 1);
  s.damage *= levelScale;
  s.crit = Math.min(s.crit, 3.4);

  // Element roll.
  let element = 'none';
  if (legendary) {
    element = legendary.element;
  } else if (rarity !== 'common') {
    const chanceByRarity = { uncommon: 0.16, rare: 0.4, epic: 0.65, legendary: 0.8 };
    const chance = (chanceByRarity[rarity] || 0) + mfr.mods.element + luck * 0.015;
    if (Math.random() < chance) {
      element = weightedPick([['fire', 0.3], ['shock', 0.25], ['corrosive', 0.23], ['cryo', 0.22]].map(([k, w]) => [w, k]));
    }
  }

  // Effect flags.
  let effect = legendary ? legendary.effect : null;
  // Elemental affinities tighten some guns.
  const stats = {
    damage: Math.max(1, Math.round(s.damage)),
    fireRate: Math.max(0.3, Math.round(s.fireRate * 100) / 100),
    mag: Math.max(1, Math.round(s.mag)),
    reload: Math.max(0.5, Math.round(s.reload * 100) / 100),
    spread: Math.max(0.0005, Math.round(s.spread * 10000) / 10000),
    pellets: Math.max(1, Math.round(s.pellets)),
    crit: Math.round(s.crit * 100) / 100,
    falloff: typeInfo.base.falloff,
    effect,
  };
  const reserveMax = Math.ceil(stats.mag * 5 + 10 + level * 2);
  const dps = Math.round(stats.damage * stats.pellets * stats.fireRate * (stats.pellets > 1 ? 0.82 : 1));

  let name;
  let prefix = '';
  if (legendary) {
    name = legendary.name;
  } else {
    prefix = ELEMENTS[element].adjective && element !== 'none' ? ELEMENTS[element].adjective : (affixes[0]?.label || rarityInfo.prefix);
    name = `${prefix} ${mfr.display} ${pick(typeInfo.names)}`;
  }

  return {
    id: nextId++,
    name,
    prefix,
    baseName: legendary ? legendary.name : typeInfo.names[0],
    manufacturer: mfr.label,
    manufacturerKey: mfr.key,
    type: typeKey,
    typeName: typeInfo.name,
    rarity,
    element,
    level,
    auto: typeInfo.auto,
    effect,
    legendary: legendary ? { ...legendary, name: legendary.name } : null,
    redText: legendary ? legendary.redText : null,
    desc: legendary ? legendary.desc : null,
    affixes,
    stats,
    dps,
    score: Math.round(dps * (1 + (stats.crit - 1) * 0.12)),
    mag: stats.mag,
    reserve: reserveMax,
    reserveMax,
    value: Math.round((12 + level * 7) * rarityInfo.value * (element !== 'none' ? 1.25 : 1)),
    infinite: effect === 'infinite',
  };
}

export function weaponSummary(weapon) {
  return `${weapon.name} — ${RARITIES[weapon.rarity].label} ${weapon.typeName} (Lv ${weapon.level})`;
}

export function rarityOf(weapon) {
  return RARITIES[weapon.rarity] || RARITIES.common;
}

export function elementOf(weapon) {
  return ELEMENTS[weapon.element] || ELEMENTS.none;
}

export function compareStat(newValue, oldValue, lowerIsBetter = false) {
  if (oldValue === undefined || oldValue === null) return 'neutral';
  const a = typeof newValue === 'number' ? newValue : parseFloat(newValue);
  const b = typeof oldValue === 'number' ? oldValue : parseFloat(oldValue);
  if (Number.isNaN(a) || Number.isNaN(b) || a === b) return 'neutral';
  if (a === Infinity && b !== Infinity) return lowerIsBetter ? 'worse' : 'better';
  if (b === Infinity && a !== Infinity) return lowerIsBetter ? 'better' : 'worse';
  if (Math.abs(a - b) < 0.001) return 'neutral';
  const better = lowerIsBetter ? a < b : a > b;
  return better ? 'better' : 'worse';
}

export function statDelta(newValue, oldValue, lowerIsBetter = false) {
  const cls = compareStat(newValue, oldValue, lowerIsBetter);
  if (cls === 'neutral') return { cls, arrow: '•' };
  return { cls, arrow: cls === 'better' ? '▲' : '▼' };
}

// ---------------------------------------------------------------------------
// Bold, cel-shaded weapon silhouettes for menu/HUD/inventory cards.
// ---------------------------------------------------------------------------
// Set by the game once it can draw in 3D: returns a picture of a gun model. Without it,
// as in the checks that run outside a browser, the flat drawing below is used.
let gunArt = null;
export function setWeaponArt(draw) { gunArt = draw; }

export function weaponIcon(weapon, extraClass = '') {
  const picture = gunArt?.(weapon);
  if (picture) return `<svg class="w-icon-svg gun-art ${extraClass}" viewBox="0 0 160 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><image href="${picture}" width="160" height="64"/></svg>`;
  const rc = rarityOf(weapon).color;
  const ec = elementOf(weapon).color;
  const body = '#3a333d';
  const light = '#5b505f';
  const dark = '#1e1a22';
  const stroke = `stroke="#0a070c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
  const isLeg = weapon.rarity === 'legendary';
  let shapes = '';

  switch (weapon.type) {
    case 'pistol':
      shapes = `
        <polygon points="42,20 116,20 124,27 124,37 78,37 73,47 61,47 66,37 42,37" fill="${body}" ${stroke}/>
        <polygon points="72,37 98,37 91,61 66,61" fill="${light}" ${stroke}/>
        <path d="M87,38 q10,10 1,19" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>
        <rect x="48" y="20" width="22" height="6" fill="${rc}"/>
        <rect x="96" y="20" width="16" height="6" fill="${rc}"/>
        <rect x="113" y="24" width="6" height="10" fill="${ec}"/>
        <rect x="46" y="14" width="12" height="6" fill="${dark}" ${stroke}/>
        <line x1="70" y1="13" x2="78" y2="20" stroke="${dark}" stroke-width="5"/>
        ${isLeg ? `<circle cx="100" cy="51" r="5" fill="${ec}" stroke="#0a070c" stroke-width="4"/>` : ''}`;
      break;
    case 'smg':
      shapes = `
        <rect x="44" y="19" width="66" height="22" rx="3" fill="${body}" ${stroke}/>
        <rect x="14" y="24" width="34" height="10" rx="2" fill="${dark}" ${stroke}/>
        <rect x="8" y="21" width="10" height="16" rx="2" fill="${light}" ${stroke}/>
        <polygon points="110,23 146,23 146,34 135,34 135,41 110,41" fill="${light}" ${stroke}/>
        <polygon points="64,41 83,41 78,62 60,60" fill="${dark}" ${stroke}/>
        <polygon points="88,41 103,41 99,58 85,58" fill="${light}" ${stroke}/>
        <rect x="52" y="21" width="26" height="6" fill="${rc}"/>
        <rect x="86" y="21" width="10" height="6" fill="${rc}"/>
        <rect x="12" y="27" width="6" height="4" fill="${ec}"/>
        <rect x="58" y="13" width="22" height="6" fill="${dark}" ${stroke}/>
        ${isLeg ? `<polygon points="98,14 114,9 118,18 104,21" fill="${ec}" ${stroke}/>` : ''}`;
      break;
    case 'shotgun':
      shapes = `
        <polygon points="140,27 158,21 158,42 141,45 128,45 124,34 140,34" fill="${light}" ${stroke}/>
        <rect x="24" y="20" width="104" height="15" rx="3" fill="${body}" ${stroke}/>
        <rect x="8" y="17" width="24" height="8" rx="3" fill="${dark}" ${stroke}/>
        <rect x="8" y="28" width="24" height="8" rx="3" fill="${dark}" ${stroke}/>
        <rect x="40" y="35" width="42" height="12" rx="3" fill="${light}" ${stroke}/>
        <path d="M83,38 q9,9 0,17" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>
        <rect x="52" y="20" width="8" height="8" fill="${rc}"/>
        <rect x="88" y="20" width="36" height="6" fill="${rc}"/>
        <rect x="9" y="20" width="5" height="5" fill="${ec}"/>
        <rect x="9" y="31" width="5" height="5" fill="${ec}"/>
        <circle cx="112" cy="15" r="5" fill="${body}" ${stroke}/>
        <circle cx="128" cy="15" r="5" fill="${body}" ${stroke}/>
        ${isLeg ? `<polygon points="70,10 78,2 86,10 78,18" fill="${ec}" ${stroke}/>` : ''}`;
      break;
    case 'rifle':
      shapes = `
        <polygon points="138,25 158,19 158,42 140,45 127,45 123,34 138,34" fill="${light}" ${stroke}/>
        <rect x="40" y="20" width="90" height="18" rx="3" fill="${body}" ${stroke}/>
        <rect x="8" y="24" width="38" height="8" rx="2" fill="${dark}" ${stroke}/>
        <rect x="76" y="30" width="30" height="10" rx="2" fill="${light}" ${stroke}/>
        <polygon points="60,38 78,38 74,61 56,58" fill="${dark}" ${stroke}/>
        <polygon points="86,38 99,38 95,56 83,56" fill="${light}" ${stroke}/>
        <rect x="52" y="14" width="34" height="7" rx="2" fill="${dark}" ${stroke}/>
        <rect x="64" y="9" width="20" height="6" rx="2" fill="${dark}" ${stroke}/>
        <rect x="52" y="22" width="22" height="6" fill="${rc}"/>
        <rect x="112" y="22" width="12" height="6" fill="${rc}"/>
        <rect x="11" y="26" width="6" height="4" fill="${ec}"/>
        ${isLeg ? `<rect x="88" y="16" width="8" height="8" fill="${ec}" ${stroke}/>` : ''}`;
      break;
    default:
      shapes = `
        <polygon points="136,26 158,20 158,42 138,46 126,46 122,35 138,35" fill="${light}" ${stroke}/>
        <rect x="66" y="24" width="64" height="15" rx="2" fill="${body}" ${stroke}/>
        <rect x="4" y="28" width="66" height="6" rx="2" fill="${dark}" ${stroke}/>
        <rect x="0" y="25" width="10" height="12" rx="2" fill="${light}" ${stroke}/>
        <polygon points="78,39 92,39 89,58 75,58" fill="${dark}" ${stroke}/>
        <rect x="48" y="10" width="12" height="7" fill="${dark}" ${stroke}/>
        <rect x="102" y="10" width="12" height="7" fill="${dark}" ${stroke}/>
        <rect x="48" y="13" width="70" height="9" rx="4" fill="${light}" ${stroke}/>
        <rect x="60" y="11" width="9" height="13" fill="${rc}"/>
        <rect x="104" y="11" width="9" height="13" fill="${rc}"/>
        <rect x="2" y="28" width="6" height="6" fill="${ec}"/>
        <line x1="72" y1="39" x2="60" y2="52" stroke="${dark}" stroke-width="5"/>
        ${isLeg ? `<polygon points="82,3 90,8 82,13 74,8" fill="${ec}" ${stroke}/>` : ''}`;
      break;
  }

  return `<svg class="w-icon-svg ${extraClass}" viewBox="0 0 160 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${shapes}</svg>`;
}

// Example loadout cards for the title screen.
export function featuredLoot() {
  const legend = LEGENDARIES.find((l) => l.name === 'Bonefather');
  const featured = [];
  // Deterministically build showcase items without advancing rarity randomness too much.
  for (const spec of [
    { name: 'Bonefather', level: 12 },
    { name: 'Long Night', level: 12 },
  ]) {
    const leg = LEGENDARIES.find((l) => l.name === spec.name) || legend;
    const saved = Math.random;
    // Temporarily make random choices stable-ish; legendary generation is identical every time.
    Math.random = () => 0.42;
    const w = generateWeapon({ level: spec.level, forceLegendary: true, type: leg.type });
    Math.random = saved;
    featured.push(w);
  }
  return featured;
}

// ---------------------------------------------------------------------------
// Gear: the second half of your build. Guns kill faster. Gear keeps you alive,
// fast and on time. The human underneath never changes: 100 health, no shield.
// ---------------------------------------------------------------------------
import { RELIC_CLOCK_STOP, RELIC_HARE_CLOCK, RELIC_HARE_SPEED, RELIC_HARE_SPEED_TIME } from './relic.js';

export const GEAR_ORDER = ['plating', 'boots', 'mask', 'sigil'];

export const GEAR_SLOTS = {
  plating: {
    key: 'plating', label: 'PLATING', name: 'Plating', statKeys: ['shield', 'recharge', 'delay', 'health'],
    names: ['Rib Plate', 'Bulwark', 'Carapace', 'Ashplate', 'Cuirass', 'Boneguard'],
  },
  boots: {
    key: 'boots', label: 'BOOTS', name: 'Boots', statKeys: ['move', 'sprint', 'pickup'],
    names: ['Striders', 'Treads', 'Roadshoes', 'Spurs', 'Dusters', 'Skips'],
  },
  mask: {
    key: 'mask', label: 'MASK', name: 'Mask', statKeys: ['reload', 'swap', 'luck'],
    names: ['Visor', 'Grin', 'Gaze', 'Veil', 'Wraps', 'Lantern'],
  },
  sigil: {
    key: 'sigil', label: 'SIGIL', name: 'Sigil', statKeys: ['clock', 'luck', 'greed'],
    names: ['Charm', 'Tally', 'Token', 'Ember', 'Knot', 'Oath'],
  },
};

export const GEAR_STAT_INFO = {
  shield: { label: 'SHIELD', suffix: '', long: 'Shield' },
  health: { label: 'HEALTH', suffix: '', long: 'Max Health' },
  recharge: { label: 'RECHARGE', suffix: '%', long: 'Shield Recharge' },
  delay: { label: 'DELAY', suffix: '%', long: 'less Shield Recharge Delay' },
  move: { label: 'MOVE', suffix: '%', long: 'Move Speed' },
  sprint: { label: 'SPRINT', suffix: '%', long: 'Sprint Speed' },
  pickup: { label: 'REACH', suffix: '%', long: 'Pickup Reach' },
  reload: { label: 'RELOAD', suffix: '%', long: 'Reload Speed' },
  swap: { label: 'SWAP', suffix: '%', long: 'Swap Speed' },
  clock: { label: 'CLOCK', suffix: 's', long: 'Ash Clock' },
  luck: { label: 'LUCK', suffix: '', long: 'Luck' },
  greed: { label: 'GREED', suffix: '%', long: 'Credits' },
};

export const GEAR_STAT_KEYS = Object.keys(GEAR_STAT_INFO);

// Plain-language line for a gear stat, used in pickup prompts and docs.
export function gearStatText(key, value) {
  const info = GEAR_STAT_INFO[key];
  if (!info) return `${value}`;
  if (key === 'delay') return `-${value}% Shield Recharge Delay`;
  if (key === 'greed') return `+${value}% Credits`;
  return `+${value}${info.suffix} ${info.long}`;
}

// Short value for a gear stat cell, e.g. "42", "4.5%", "3s".
export function gearStatValue(key, value) {
  const info = GEAR_STAT_INFO[key];
  const n = !Number.isInteger(value) && Math.abs(value) < 10 ? value.toFixed(1) : `${value}`;
  return `${n}${info ? info.suffix : ''}`;
}

// Extra bonus lines, one pool per slot. Each entry adds one stat.
const GEAR_AFFIX_POOLS = {
  plating: [
    { key: 'shield', value: (lvl) => Math.round(8 + 3 * lvl) },
    { key: 'health', value: (lvl) => Math.round(8 + 4 * lvl) },
    { key: 'recharge', value: () => 18 },
    { key: 'delay', value: () => 15 },
  ],
  boots: [
    { key: 'move', value: () => 3 },
    { key: 'sprint', value: () => 6 },
    { key: 'pickup', value: () => 25 },
  ],
  mask: [
    { key: 'reload', value: () => 8 },
    { key: 'swap', value: () => 12 },
    { key: 'luck', value: () => 1 },
  ],
  sigil: [
    { key: 'clock', value: () => 3 },
    { key: 'luck', value: () => 1 },
    { key: 'greed', value: () => 15 },
  ],
};

// Themed sets: wear enough pieces of one set for its bonus. A set with no `pieces`
// needs two; the Aegis set needs all four slots and gives a bigger bonus.
export const GEAR_SETS = {
  ash: { name: 'Ash', stats: { clock: 3 } },
  bone: { name: 'Bone', stats: { health: 20 } },
  choir: { name: 'Choir', stats: { reload: 10 } },
  gale: { name: 'Gale', stats: { sprint: 10, move: 3 } },
  lodestone: { name: 'Lodestone', stats: { pickup: 50 } },
  toll: { name: 'Toll', stats: { greed: 25, luck: 1 } },
  aegis: { name: 'Aegis', pieces: 4, stats: { health: 25, shield: 25, clock: 4, reload: 10 } },
};
export const SET_PIECES_NEEDED = 2;

// How many worn pieces a set needs for its bonus.
export function setPiecesNeeded(key) {
  return GEAR_SETS[key]?.pieces || SET_PIECES_NEEDED;
}

// The sets that are active for the gear being worn, as a list of set keys.
export function activeSets(worn) {
  const counts = {};
  for (const g of Object.values(worn)) if (g?.set) counts[g.set] = (counts[g.set] || 0) + 1;
  return Object.keys(counts).filter((key) => GEAR_SETS[key] && counts[key] >= setPiecesNeeded(key));
}

export function setText(key) {
  const set = GEAR_SETS[key];
  return `${set.name} set (${setPiecesNeeded(key)}): ${Object.entries(set.stats).map(([k, v]) => gearStatText(k, v)).join(', ')}`;
}

// Whether a found piece should replace the worn one by itself. Higher rarity and level win;
// a locked piece, a legendary against anything lesser, and an active set bonus all stay.
const gearScore = (g) => (RARITIES[g.rarity]?.mult || 1) * (10 + (g.level || 1));
export function isBetterGear(found, worn, all = {}) {
  if (!found || found.kind !== 'gear') return false;
  if (!worn) return true;
  if (worn.locked) return false;
  if (worn.rarity === 'legendary' && found.rarity !== 'legendary') return false;
  const change = setChange(all, found);
  if (change.breaks.length && !change.starts.length) return false;
  return gearScore(found) > gearScore(worn) * 1.02;
}

// Sets that wearing `item` would start or break, compared with what is worn now.
export function setChange(worn, item) {
  if (!item || item.kind !== 'gear' || !item.slot) return { starts: [], breaks: [] };
  const before = activeSets(worn || {});
  const after = activeSets({ ...(worn || {}), [item.slot]: item });
  return {
    starts: after.filter((key) => !before.includes(key)),
    breaks: before.filter((key) => !after.includes(key)),
  };
}

// Legendary gear has a fixed personality and red text. "effect" keys are wired in main.js.
export const GEAR_LEGENDARIES = [
  {
    key: 'warden', slot: 'plating', name: "Warden's Oath", effect: 'warden',
    redText: 'Stand like a wall.', desc: 'Your shield starts full on every floor and recharges 40% faster.',
    stats: { shield: 59, recharge: 40, health: 15 },
  },
  {
    key: 'windstep', slot: 'boots', name: 'Windstep', effect: 'windstep',
    redText: 'Faster than grief.', desc: '+10% move speed and +6% sprint. Each kill adds +8% speed for 4 seconds (up to 3 stacks).',
    stats: { move: 10, sprint: 6 },
  },
  {
    key: 'quickdraw', slot: 'mask', name: 'Quickdraw', effect: null,
    redText: 'No time to blink.', desc: '+25% reload speed and +35% swap speed.',
    stats: { reload: 25, swap: 35 },
  },
  {
    key: 'hare', slot: 'sigil', name: "Hare's Heart", effect: 'hare',
    redText: 'It keeps beating. Keep running.', desc: `+8 seconds on the Ash Clock. Each kill adds 0.6 seconds. Active: Hare's Leap throws enemies back, adds ${RELIC_HARE_CLOCK} seconds and +${Math.round(RELIC_HARE_SPEED * 100)}% move speed for ${RELIC_HARE_SPEED_TIME} seconds.`,
    stats: { clock: 8, luck: 2 },
  },
  {
    key: 'thorns', slot: 'plating', name: 'Ribcage of Thorns', effect: 'thorns',
    redText: 'Break me and bleed.', desc: 'When your shield breaks, a burst of bone hurts every enemy close by.',
    stats: { shield: 48, health: 20 },
  },
  {
    key: 'lastmile', slot: 'boots', name: 'Last Mile', effect: 'lastmile',
    redText: 'Run like the gate is closing.', desc: '+25% speed while less than a third of the Ash Clock is left.',
    stats: { move: 7, sprint: 8 },
  },
  {
    key: 'gravemask', slot: 'mask', name: 'Grave Mask', effect: 'headreload',
    redText: 'Look them in the eye.', desc: 'A headshot kill refills your magazine.',
    stats: { reload: 14, luck: 1 },
  },
  {
    key: 'toll', slot: 'sigil', name: 'Toll Keeper', effect: 'toll',
    redText: 'Everyone pays. You pay less.', desc: `The Ash Market charges 30% less and you earn 40% more credits. Active: Hold the Bell freezes enemies and the Ash Clock for ${RELIC_CLOCK_STOP} seconds.`,
    stats: { clock: 3, greed: 40 },
  },
];

let nextGearId = 1;

// A gun or gear piece loaded from a saved run takes a new id, so it cannot clash with later drops.
export function claimItemId(item) {
  item.id = item.kind === 'gear' ? `g${nextGearId++}` : nextId++;
  return item;
}
const round1 = (v) => Math.round(v * 10) / 10;

export function generateGear(options = {}) {
  const level = Math.max(1, Math.round(options.level || 1));
  const luck = options.luck || 0;
  const wantLegendary = !!options.forceLegendary || options.rarity === 'legendary';
  let slot = options.slot && GEAR_SLOTS[options.slot] ? options.slot : pick(GEAR_ORDER);
  let rarity = wantLegendary ? 'legendary' : (options.rarity && RARITIES[options.rarity] ? options.rarity : rollRarity(level, luck, options.minRarity || 'common'));
  let legendary = null;
  if (rarity === 'legendary') {
    const list = GEAR_LEGENDARIES.filter((l) => !options.slot || l.slot === options.slot);
    // `key` asks for one particular piece; otherwise any legendary for the slot.
    legendary = list.find((l) => l.key === options.key) || pick(list.length ? list : GEAR_LEGENDARIES);
    slot = legendary.slot;
  }
  const info = GEAR_SLOTS[slot];
  const rarityInfo = RARITIES[rarity];
  const stats = { shield: 0, health: 0, recharge: 0, delay: 0, move: 0, sprint: 0, pickup: 0, reload: 0, swap: 0, clock: 0, luck: 0, greed: 0 };
  const affixes = [];

  if (legendary) {
    Object.assign(stats, legendary.stats);
    // Flat stats grow a little with item level so legendary gear keeps pace.
    const flatScale = 1 + 0.12 * (level - 1);
    stats.shield = Math.round(stats.shield * flatScale);
    stats.health = Math.round(stats.health * flatScale);
  } else {
    const mult = rarityInfo.mult;
    if (slot === 'plating') stats.shield = Math.round((22 + 9 * level) * mult);
    else if (slot === 'boots') stats.move = round1((4 + 0.45 * level) * mult);
    else if (slot === 'mask') stats.reload = round1((6 + 0.6 * level) * mult);
    else if (slot === 'sigil') stats.clock = Math.round((2 + 0.8 * level) * mult);
    const pool = GEAR_AFFIX_POOLS[slot].map((a) => ({ ...a }));
    for (let i = 0; i < rarityInfo.affixes && pool.length; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const a = pool.splice(idx, 1)[0];
      const v = a.value(level);
      stats[a.key] = round1((stats[a.key] || 0) + v);
      affixes.push({ key: a.key, text: gearStatText(a.key, v) });
    }
  }

  // Uncommon and better non-legendary pieces belong to a set.
  const set = !legendary && rarity !== 'common' ? pick(Object.keys(GEAR_SETS)) : null;

  return {
    set,
    id: `g${nextGearId++}`,
    kind: 'gear',
    slot,
    slotLabel: info.label,
    name: legendary ? legendary.name : `${rarityInfo.prefix} ${pick(info.names)}`,
    rarity,
    level,
    stats,
    affixes,
    legendary: legendary ? { ...legendary } : null,
    effect: legendary ? legendary.effect : null,
    redText: legendary ? legendary.redText : null,
    desc: legendary ? legendary.desc : null,
    value: Math.round((14 + level * 8) * rarityInfo.value),
  };
}

// Bold cel-shaded icons for gear cards and the field arsenal.
let gearArt = null; // set once the renderer exists; the flat shapes are the fallback
export function setGearArt(draw) { gearArt = draw; }

export function gearIcon(gear, extraClass = '') {
  const art = gearArt && gearArt(gear);
  if (art) return `<svg class="g-icon-svg gear-art ${extraClass}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><image href="${art}" x="0" y="0" width="64" height="64"/></svg>`;
  const rc = rarityOf(gear).color;
  const body = '#3a333d';
  const light = '#5b505f';
  const dark = '#1e1a22';
  const stroke = `stroke="#0a070c" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"`;
  let shapes = '';
  switch (gear.slot) {
    case 'plating':
      shapes = `
        <path d="M22 12 L29 8 Q32 12 35 8 L42 12 L49 25 L43 31 L43 55 L21 55 L21 31 L15 25 Z" fill="${body}" ${stroke}/>
        <path d="M22 12 L29 8 Q32 12 35 8 L42 12 L38 20 L26 20 Z" fill="${light}" ${stroke}/>
        <rect x="25" y="31" width="14" height="6" fill="${rc}"/>
        <rect x="30" y="37" width="4" height="12" fill="${rc}"/>
        <path d="M21 46 L14 50 L18 58 L21 55" fill="${dark}" ${stroke}/>
        <path d="M43 46 L50 50 L46 58 L43 55" fill="${dark}" ${stroke}/>`;
      break;
    case 'boots':
      shapes = `
        <path d="M10 14 L23 14 L24 38 Q31 39 37 45 L37 52 L10 52 Z" fill="${body}" ${stroke}/>
        <path d="M10 46 L37 46 L37 52 L10 52 Z" fill="${dark}" ${stroke}/>
        <rect x="12" y="20" width="8" height="5" fill="${rc}"/>
        <path d="M10 14 L23 14 L22 20 L11 20 Z" fill="${light}" ${stroke}/>
        <path d="M34 14 L47 14 L50 38 Q57 39 61 45 L61 52 L34 52 Z" fill="${light}" ${stroke}/>
        <path d="M34 46 L61 46 L61 52 L34 52 Z" fill="${dark}" ${stroke}/>
        <rect x="37" y="21" width="7" height="5" fill="${rc}"/>`;
      break;
    case 'mask':
      shapes = `
        <path d="M18 14 L46 14 Q54 22 52 38 Q46 54 32 57 Q18 54 12 38 Q10 22 18 14 Z" fill="${body}" ${stroke}/>
        <path d="M18 14 L46 14 L48 22 L16 22 Z" fill="${light}" ${stroke}/>
        <path d="M19 31 L29 34 L19 38 Z" fill="${rc}" ${stroke}/>
        <path d="M45 31 L35 34 L45 38 Z" fill="${rc}" ${stroke}/>
        <path d="M24 46 L40 46 L36 51 L28 51 Z" fill="${dark}" ${stroke}/>`;
      break;
    default:
      shapes = `
        <circle cx="32" cy="32" r="21" fill="none" ${stroke}/>
        <path d="M32 12 L43 26 L38 44 L32 52 L26 44 L21 26 Z" fill="${body}" ${stroke}/>
        <path d="M32 12 L43 26 L32 32 Z" fill="${light}" ${stroke}/>
        <circle cx="32" cy="33" r="6" fill="${rc}" stroke="#0a070c" stroke-width="4"/>`;
      break;
  }
  return `<svg class="g-icon-svg ${extraClass}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${shapes}</svg>`;
}
