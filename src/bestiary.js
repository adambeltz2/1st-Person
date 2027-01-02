// The Field Codex collections: a page per enemy and per legendary, locked until the player
// meets or finds it. Both are kept on this device. A new enemy kind needs a page here;
// legendary pages come from the loot tables.
import { ENEMY_INFO } from './enemies.js';
import { LEGENDARIES, GEAR_LEGENDARIES, TYPES, GEAR_SLOTS, TYPE_ORDER, GEAR_ORDER, weaponIcon, gearIcon } from './loot.js';

export const BESTIARY_KEY = 'dust-and-bone-bestiary-v1';

export const BESTIARY = [
  { kind: 'stalker', note: 'Sprints in and slashes with bone blades. Keep moving.', hint: 'Waits in the Pit.' },
  { kind: 'choirman', note: 'Keeps its distance and fires bursts from a double cannon. Use pillars for cover.', hint: 'Waits in the Pit.' },
  { kind: 'husk', note: 'A slow armored brute with a ground slam and a sledgehammer. Aim for the head.', hint: 'Waits in the Pit.' },
  { kind: 'bomber', note: 'Runs at you with dynamite on its back, stops, beeps and blows up. Its blast hurts other enemies too.', hint: 'Look from depth 4.' },
  { kind: 'cantor', note: 'Does not attack. Inside its cyan ring you move 35% slower. Kill it first.', hint: 'Look from depth 6.' },
  { kind: 'shade', note: 'What the Pit kept of you. It fights with your own gun. Beat it to take the gun back.', hint: 'Die deep in the Pit, then go back.' },
  { kind: 'tyrant', note: 'Jump over the bell sweep and the low ring of fire. It calls Flayed Runners as it weakens.', hint: 'The champion at depth 5.' },
  { kind: 'pulpit', note: 'Put a pillar between you and its charge. Kill the preacher to stop the fire, and the giant goes berserk.', hint: 'The champion at depth 10.' },
  { kind: 'wyrm', note: 'Jump its tail. Rocks stop its fire. Shoot its wings to bring it down.', hint: 'Found in boss practice.' },
  { kind: 'ironmother', note: 'Her plating turns most shots. Shoot the rider or break the wheels, and bait her into rock.', hint: 'Met beyond the war camp.' },
];

export function metKinds(raw) {
  return new Set((Array.isArray(raw) ? raw : []).filter((k) => BESTIARY.some((b) => b.kind === k)));
}

export function bestiaryPages(met) {
  return BESTIARY.map((b) => {
    const info = ENEMY_INFO[b.kind];
    return { ...b, name: info.label, hp: info.hp, damage: info.damage, boss: !!info.boss, unlocked: met.has(b.kind) };
  });
}

export function bestiaryHTML(page) {
  const kicker = page.boss ? 'CHAMPION' : 'ENEMY';
  if (!page.unlocked) return `<article class="codex-page locked" data-enemy="${page.kind}"><div class="codex-kicker">${kicker}</div><h3>NOT MET</h3><p class="codex-hint">${page.hint}</p></article>`;
  const stats = `Health ${page.hp}${page.damage ? ` · Damage ${page.damage}` : ''} at depth 1`;
  return `<article class="codex-page unlocked" data-enemy="${page.kind}"><div class="codex-kicker">${kicker}</div><h3>${page.name.toUpperCase()}</h3><div class="codex-art" data-art="${page.kind}"></div><p>${page.note}</p><p class="codex-hint">${stats}</p></article>`;
}

// Guns and gear: one page per gun type and per gear slot. A page unlocks when the player
// picks up a gun of that type or a piece of gear in that slot, and is kept on this device.
export const LOOT_KEY = 'dust-and-bone-lootcodex-v1';

// Level 1 common stats for the gear pages: [label, value, suffix, sign].
const GEAR_START = { plating: ['Shield', 31, '', ''], boots: ['Move', 4.5, '%', '+'], mask: ['Reload', 6.6, '%', '+'], sigil: ['Ash Clock', 3, 's', '+'] };

const LOOT_KINDS = [
  ...TYPE_ORDER.map((type) => ({ key: `gun:${type}`, group: 'GUN', type })),
  ...GEAR_ORDER.map((slot) => ({ key: `gear:${slot}`, group: 'GEAR', slot })),
];

const LOOT_NOTES = {
  pistol: 'One hand, steady aim. The sidearm is your first gun and your spare when the magazine runs dry. It fires as fast as you can pull the trigger.',
  smg: 'Fast and loose. The SMG sprays light rounds in a wide line and burns through a magazine in seconds.',
  shotgun: 'Close work. One blast sends a spread of pellets, deadly up close and weak at range.',
  rifle: 'A steady stream of accurate rounds. The assault rifle works at any range, in short bursts.',
  sniper: 'One shot, one kill. The sniper hits hard from far away and rewards a shot to the head.',
  plating: 'Plating is your shield. It soaks damage and refills after a short rest.',
  boots: 'Boots move you faster and start Spur Dash, a quick burst of speed on a short cooldown.',
  mask: 'Masks quicken your hands: faster reloads and quick weapon swaps.',
  sigil: 'Sigils buy time. They add seconds to the Ash Clock and shape your luck and credits.',
};

export function metLoot(raw) {
  return new Set((Array.isArray(raw) ? raw : []).filter((k) => LOOT_KINDS.some((l) => l.key === k)));
}

export function lootPages(met) {
  return LOOT_KINDS.map((k) => {
    if (k.type) {
      const base = TYPES[k.type].base;
      const name = TYPES[k.type].name;
      const dmg = base.pellets > 1 ? `${base.damage}×${base.pellets}` : `${base.damage}`;
      return { ...k, name, note: LOOT_NOTES[k.type], stats: `Damage ${dmg} · ${base.fireRate} shots a second · Magazine ${base.mag} at level 1`, hint: `Pick up ${/^(SMG|[AEIOU])/.test(name) ? 'an' : 'a'} ${name === 'SMG' ? name : name.toLowerCase()} to unlock this page.`, unlocked: met.has(k.key) };
    }
    const [label, value, suffix, sign] = GEAR_START[k.slot];
    const name = GEAR_SLOTS[k.slot].name;
    return { ...k, name, note: LOOT_NOTES[k.slot], stats: `${label} ${sign}${value}${suffix} at level 1`, hint: `Pick up ${name.toLowerCase()} gear to unlock this page.`, unlocked: met.has(k.key) };
  });
}

function lootArt(sample) {
  return sample.type
    ? `<div class="codex-art codex-gun-art">${weaponIcon(sample, 'codex-portrait')}</div>`
    : `<div class="codex-art codex-gear-art">${gearIcon(sample, 'codex-portrait')}</div>`;
}

export function lootPageHTML(page) {
  if (!page.unlocked) return `<article class="codex-page locked" data-loot="${page.key}"><div class="codex-kicker">${page.group}</div><h3>NOT MET</h3><p class="codex-hint">${page.hint}</p></article>`;
  const art = lootArt(page.type ? { type: page.type, rarity: 'common', element: 'none' } : { slot: page.slot, rarity: 'common' });
  return `<article class="codex-page unlocked" data-loot="${page.key}"><div class="codex-kicker">${page.group}</div><h3>${page.name.toUpperCase()}</h3>${art}<p>${page.note}</p><p class="codex-hint">${page.stats}</p></article>`;
}

export const FOUND_KEY = 'dust-and-bone-found-v1';

const LEGENDARY_LIST = [
  ...LEGENDARIES.map((l) => ({ name: l.name, desc: l.desc, quote: l.redText, kind: TYPES[l.type].name, relic: !!l.relic, art: { type: l.type, rarity: 'legendary', element: l.element } })),
  ...GEAR_LEGENDARIES.map((l) => ({ name: l.name, desc: l.desc, quote: l.redText, kind: GEAR_SLOTS[l.slot].label, relic: false, art: { slot: l.slot, rarity: 'legendary' } })),
];

export function foundNames(raw) {
  return new Set((Array.isArray(raw) ? raw : []).filter((n) => LEGENDARY_LIST.some((l) => l.name === n)));
}

export function legendaryPages(found) {
  return LEGENDARY_LIST.map((l) => ({ ...l, unlocked: found.has(l.name) }));
}

export function legendaryHTML(page) {
  const kicker = `LEGENDARY ${page.kind.toUpperCase()}`;
  const hint = page.relic ? 'A warlord carries it.' : 'Out there somewhere.';
  if (!page.unlocked) return `<article class="codex-page locked" data-legendary="locked"><div class="codex-kicker">${kicker}</div><h3>NOT FOUND</h3><p class="codex-hint">${hint}</p></article>`;
  return `<article class="codex-page unlocked" data-legendary="${page.name}"><div class="codex-kicker">${kicker}</div><h3>${page.name.toUpperCase()}</h3>${lootArt(page.art)}<p>${page.desc}</p><p class="codex-hint">${page.quote}</p></article>`;
}
