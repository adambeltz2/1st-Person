// Practice-range readout: tracks hits on a target and reports total damage and
// damage per second. The numbers reset after a short idle time or a new target.
export const RANGE_IDLE_MS = 3000;
export const RANGE_WINDOW_MS = 400;

export function createRange() {
  let target = null;
  let total = 0;
  let start = 0;
  let last = 0;
  let active = false;

  function reset() {
    target = null;
    total = 0;
    start = 0;
    last = 0;
    active = false;
  }

  function hit(enemy, dmg, now) {
    if (target !== enemy || !active || now - last > RANGE_IDLE_MS) {
      target = enemy;
      total = 0;
      start = now;
    }
    total += dmg;
    last = now;
    active = true;
  }

  function read(now) {
    if (!active) return null;
    if (now - last > RANGE_IDLE_MS) { reset(); return null; }
    const span = Math.max(RANGE_WINDOW_MS, now - start) / 1000;
    return { total, dps: Math.round(total / span) };
  }

  return { hit, read, reset };
}
