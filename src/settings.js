// Player settings: defaults and limits. Shared by the game and the cloud save.
import { normalizeBindings } from './keys.js';
import { normalizePadBindings } from './gamepad.js';

export const SETTING_RANGES = {
  volume: { def: 0.7, min: 0, max: 1 },
  music: { def: 0.6, min: 0, max: 1 },
  ambience: { def: 1, min: 0, max: 1 },
  effects: { def: 1, min: 0, max: 1 },
  sensitivity: { def: 1, min: 0.2, max: 3 },
  fov: { def: 78, min: 65, max: 100 },
  deadzone: { def: 0.18, min: 0.05, max: 0.35 },
  controllerAim: { def: 1, min: 0.5, max: 2 },
  textSize: { def: 1, min: 0, max: 2 },
};
export const SETTING_FLAGS = ['muted', 'invertY', 'reduceShake', 'reduceFlash', 'grain', 'lowQuality', 'lowQualitySuggested', 'vibration', 'toggleAim', 'toggleSprint', 'tutorialDone'];
export const TEXT_SIZE_SCALE = [0.9, 1, 1.15];
// Flags that start on for a new player. The rest start off.
export const SETTING_FLAG_DEFAULTS = { grain: true };

// Turn any stored object into a complete, in-range set of settings.
export function normalizeSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const [key, { def, min, max }] of Object.entries(SETTING_RANGES)) {
    out[key] = Number.isFinite(s[key]) ? Math.min(max, Math.max(min, s[key])) : def;
  }
  for (const key of SETTING_FLAGS) out[key] = s[key] === undefined ? !!SETTING_FLAG_DEFAULTS[key] : !!s[key];
  out.textSize = Math.round(out.textSize);
  out.bindings = normalizeBindings(s.bindings);
  out.padBindings = normalizePadBindings(s.padBindings);
  return out;
}
