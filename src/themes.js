// Depth themes: each block of five depths has its own stone, light, fog and wall
// decoration. Only the look changes; layouts, spawns and the Ash Clock do not.
// Kept free of Three.js so `npm run check` can test it.

export const THEMES = {
  // Depths 1 to 5: the ash crypts, the look the Pit has always had.
  ash: {
    name: 'ASH CRYPTS',
    walls: 'scrap',
    decor: null,
    stone: 0x3a2c35, stoneTop: 0x54404a, trim: 0x8a5a2c, dark: 0x241c25, pillar: 0x4c3c46, pillarLight: 0x6c5962, band: 0x8a5629,
    rune: 0xffa13a, ground: 0xffffff, flame: 0xffffff, lamp: 0xff7c35, glow: 0xff7b2a, mist: null, mood: null,
  },
  // Depths 6 to 10: the ember workshops, soot-black brick, rust and red heat.
  ember: {
    name: 'EMBER WORKS',
    walls: 'arches',
    decor: 'forge',
    stone: 0x4a2a22, stoneTop: 0x6a3a2a, trim: 0xb8621e, dark: 0x221816, pillar: 0x553029, pillarLight: 0x7a4634, band: 0xb46a2a,
    rune: 0xff5a1e, ground: 0xffd2b4, flame: 0xffc8a0, lamp: 0xff5c22, glow: 0xff5a1a, mist: 0x8a3a22,
    mood: { fog: 0x230c08, density: 0.015, top: 0x0c0403, mid: 0x3a120a, low: 0x9a3a14, sun: 0xff7a2a, halo: 0xff5a1e, sky: 0xd8907a, ground: 0x5a2410, key: 0xffb080, rim: 0xff4a1a },
  },
  // Depths 11 to 15: the bone choir halls, pale stone under a cold green sky.
  bone: {
    name: 'BONE CHOIR',
    walls: 'ruins',
    decor: 'ossuary',
    stone: 0x5e5a50, stoneTop: 0x8c8674, trim: 0xc8bc98, dark: 0x302e2a, pillar: 0x6e6a5c, pillarLight: 0xa8a18a, band: 0xc0b490,
    rune: 0x8cf0c8, ground: 0xc8dcd0, flame: 0xc8ffe0, lamp: 0x9ae8c0, glow: 0x70d8a8, mist: 0x4a7a68,
    mood: { fog: 0x0c1714, density: 0.014, top: 0x020605, mid: 0x0e221e, low: 0x2e5a4a, sun: 0xa8ffd8, halo: 0x70e0b0, sky: 0xb0dcc8, ground: 0x2a3228, key: 0xdcf4e4, rim: 0x60d8a0 },
  },
};

export const THEME_KEYS = Object.keys(THEMES);
export const THEME_BLOCK = 5;

// The theme of a depth. The first three blocks are fixed; endless blocks after them
// are picked from the run seed, never repeating the block before.
export function themeFor(depth, seed = 0) {
  const block = Math.floor((Math.max(1, depth) - 1) / THEME_BLOCK);
  if (block < THEME_KEYS.length) return THEME_KEYS[block];
  let index = THEME_KEYS.length - 1;
  for (let b = THEME_KEYS.length; b <= block; b++) {
    let h = 2166136261;
    for (const ch of `${seed}:${b}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    index = (index + 1 + ((h >>> 7) % (THEME_KEYS.length - 1))) % THEME_KEYS.length;
  }
  return THEME_KEYS[index];
}
