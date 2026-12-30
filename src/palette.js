// Colorblind colours: one table of replacement rarity, element and map colours, and a
// shape for each rarity so colour is never the only clue. Based on the Okabe-Ito set,
// which avoids telling things apart by red against green.
import { RARITIES, ELEMENTS } from './loot.js';

export const RARITY_SHAPES = { common: '●', uncommon: '■', rare: '▲', epic: '◆', legendary: '★' };
export const SAFE_COLORS = {
  rarity: { common: '#d8d2c4', uncommon: '#009e73', rare: '#56b4e9', epic: '#cc79a7', legendary: '#f0e442' },
  element: { none: '#d8d2c4', fire: '#d55e00', shock: '#f0e442', corrosive: '#009e73', cryo: '#56b4e9' },
  map: { gateShut: '#5d6f9e', gateOpen: '#ffffff', foe: '#e69f00', champion: '#d55e00' },
};
const NORMAL_MAP = { gateShut: '#82443a', gateOpen: '#ffc24a', foe: '#ff7a5a', champion: '#ff3417' };

let original = null;
let on = false;
export const colorblindOn = () => on;
export const mapColors = () => (on ? SAFE_COLORS.map : NORMAL_MAP);

// Change the loot tables in place, so everything that reads them follows. Loot already
// lying on the floor keeps its old colour until the next floor.
export function applyPalette(wanted) {
  original ||= {
    rarity: Object.fromEntries(Object.entries(RARITIES).map(([k, r]) => [k, { color: r.color, label: r.label }])),
    element: Object.fromEntries(Object.entries(ELEMENTS).map(([k, e]) => [k, e.color])),
  };
  on = !!wanted;
  for (const [key, was] of Object.entries(original.rarity)) {
    RARITIES[key].color = on ? SAFE_COLORS.rarity[key] : was.color;
    RARITIES[key].label = on ? `${RARITY_SHAPES[key]} ${was.label}` : was.label;
  }
  for (const [key, was] of Object.entries(original.element)) ELEMENTS[key].color = on ? SAFE_COLORS.element[key] : was;
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  if (!root) return;
  root.classList.toggle('colorblind', on);
  for (const key of Object.keys(original.rarity)) {
    if (on) root.style.setProperty(`--${key}`, SAFE_COLORS.rarity[key]);
    else root.style.removeProperty(`--${key}`);
  }
}
