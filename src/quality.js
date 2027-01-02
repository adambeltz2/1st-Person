// The Low / High / Max graphics choice (docs/GRAPHICS.md). The choice stays on the
// device. The older synced `lowQuality` setting is kept in step with it, and decides
// for a player who has not chosen.

// Phones and tablets get lighter enemy models, shadows and edge smoothing.
export const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const shadowSize = (level) => (PHONE ? Math.min(QUALITY[level].shadows, level === 'max' ? 2048 : 1024) : QUALITY[level].shadows);

export const LEVELS = ['low', 'high', 'max'];
export const QUALITY = {
  low: { label: 'LOW', pixelRatio: 1, shadows: 0, effects: false },
  high: { label: 'HIGH', pixelRatio: 1.75, shadows: 2048, effects: true },
  max: { label: 'MAX', pixelRatio: 2, shadows: 4096, effects: true },
};

// The player's choice, else the older synced Low setting, else what the quiet check found.
export const levelFor = (choice, settings, auto) => (LEVELS.includes(choice) ? choice : settings?.lowQuality ? 'low' : LEVELS.includes(auto) ? auto : 'high');
export const nextLevel = (level) => LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length];
// A phone draws fewer pixels on High: its screen is small and its graphics chip modest.
export const pixelCap = (level, devicePixelRatio) => Math.min(devicePixelRatio || 1, PHONE && level === 'high' ? 1.4 : QUALITY[level].pixelRatio);
