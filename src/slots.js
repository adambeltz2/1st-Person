// Each of the four gun slots holds one kind of gun, so a slot always means the same thing.
// The best gun of each kind goes into its slot by itself; the others are stored for the
// Gun Cage. No DOM, so `npm run check` can test it.

export const GUN_SLOTS = [
  { label: 'SIDEARM', types: ['pistol'] },
  { label: 'SHOTGUN', types: ['shotgun'] },
  { label: 'AUTOMATIC', types: ['smg', 'rifle'] },
  { label: 'SNIPER', types: ['sniper'] },
];
export const STORE_LIMIT = 24; // past this, the cheapest stored gun is scrapped for credits

export const slotFor = (type) => Math.max(0, GUN_SLOTS.findIndex((s) => s.types.includes(type)));

// Whether a found gun should take the slot from the one already there.
export function isBetter(found, held) {
  if (!held) return true;
  if (held.locked) return false; // a locked gun stays
  if (held.rarity === 'legendary' && found.rarity !== 'legendary') return false;
  // A legendary's power is worth some damage.
  if (found.rarity === 'legendary' && held.rarity !== 'legendary') return found.dps >= held.dps * 0.7;
  return found.dps > held.dps * 1.02;
}

// Put any list of guns into their slots; the ones left over are returned to store.
export function arrange(guns) {
  const weapons = [null, null, null, null];
  const extra = [];
  for (const gun of guns) {
    if (!gun) continue;
    const i = slotFor(gun.type);
    if (!weapons[i]) weapons[i] = gun;
    else if (isBetter(gun, weapons[i])) { extra.push(weapons[i]); weapons[i] = gun; }
    else extra.push(gun);
  }
  return { weapons, extra };
}
