// The Field Codex collections: a page per enemy and per legendary, locked until the player
// meets or finds it. Both are kept on this device. A new enemy kind needs a page here;
// legendary pages come from the loot tables.
import { ENEMY_INFO } from './enemies.js';
import { LEGENDARIES, GEAR_LEGENDARIES, TYPES, GEAR_SLOTS } from './loot.js';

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

export const FOUND_KEY = 'dust-and-bone-found-v1';

const LEGENDARY_LIST = [
  ...LEGENDARIES.map((l) => ({ name: l.name, desc: l.desc, quote: l.redText, kind: TYPES[l.type].name, relic: !!l.relic })),
  ...GEAR_LEGENDARIES.map((l) => ({ name: l.name, desc: l.desc, quote: l.redText, kind: GEAR_SLOTS[l.slot].label, relic: false })),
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
  return `<article class="codex-page unlocked" data-legendary="${page.name}"><div class="codex-kicker">${kicker}</div><h3>${page.name.toUpperCase()}</h3><p>${page.desc}</p><p class="codex-hint">${page.quote}</p></article>`;
}
