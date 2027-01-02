// Active sigil powers. A worn sigil grants one power with one cooldown.
// These are first-pass numbers and easy to tune; the balance pass (#1) has not happened yet.

export const RELIC_CLOCK_STOP = 3;      // Hold the Bell: seconds the Ash Clock is stopped.
export const RELIC_BELL_COOLDOWN = 45;
export const RELIC_HARE_CLOCK = 4;      // Hare's Leap: seconds added to the Ash Clock.
export const RELIC_HARE_SPEED = 0.2;    // Hare's Leap: move speed bonus (20%).
export const RELIC_HARE_SPEED_TIME = 2; // Hare's Leap: bonus duration in seconds.
export const RELIC_HARE_COOLDOWN = 60;

export const SIGIL_POWERS = {
  bell: {
    id: 'bell',
    name: 'Hold the Bell',
    desc: `Freeze every enemy and stop the Ash Clock for ${RELIC_CLOCK_STOP} seconds.`,
    cooldown: RELIC_BELL_COOLDOWN,
  },
  hare: {
    id: 'hare',
    name: "Hare's Leap",
    desc: `Leap forward and throw enemies back. Adds ${RELIC_HARE_CLOCK} seconds to the Ash Clock and +${Math.round(RELIC_HARE_SPEED * 100)}% move speed for ${RELIC_HARE_SPEED_TIME} seconds.`,
    cooldown: RELIC_HARE_COOLDOWN,
  },
};

// The worn sigil decides the power. Hare's Heart is the only special sigil for now.
export function powerForSigil(gear) {
  if (!gear || gear.kind !== 'gear' || gear.slot !== 'sigil') return null;
  return gear.effect === 'hare' ? SIGIL_POWERS.hare : SIGIL_POWERS.bell;
}

// One line for sigil cards, bench rows and loot prompts: power name and cooldown.
export function sigilPowerText(gear) {
  const power = powerForSigil(gear);
  return power ? `${power.name} · ${power.cooldown}s cooldown` : '';
}

export function createRelicState() {
  return { cooldown: 0, clockStop: 0, speedTimer: 0, freeze: 0 };
}

// Reset to ready: used at floor start and run reset.
export function resetRelicState(relic) {
  if (!relic) return;
  relic.cooldown = 0;
  relic.clockStop = 0;
  relic.speedTimer = 0;
  relic.freeze = 0;
}

// Cooldown helper: counts down only while the game calls it in play, and stops at zero.
export function tickRelicCooldown(cooldown, dt) {
  const left = Number(cooldown) || 0;
  const step = Math.max(0, Number(dt) || 0);
  return Math.max(0, left - step);
}
