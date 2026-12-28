// Element status refresh. A status remembers the gun that set its strongest damage
// over time, so lifesteal is credited to the gun that earned it.
export function refreshDot(status, dps, weapon, seconds) {
  // An ended status starts fresh; its old strength must not carry over.
  if (status.time <= 0) {
    status.dps = 0;
    status.weapon = weapon;
  } else if (dps > status.dps) {
    status.weapon = weapon;
  }
  status.dps = Math.max(status.dps, dps);
  status.time = Math.max(status.time, seconds);
}
