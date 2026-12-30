// Boots active ability: Spur Dash (#305). Pure state helpers and tuning so
// `npm run check` can test them without the browser.
export const BOOT_DASH_TIME = 0.2;       // seconds the dash lasts
export const BOOT_DASH_DISTANCE = 4.5;   // metres covered by a full dash
export const BOOT_DASH_SPEED = BOOT_DASH_DISTANCE / BOOT_DASH_TIME;
export const BOOT_DASH_COOLDOWN = 10;    // seconds until the next dash
export const BOOT_DASH_DESC = `Dash ${BOOT_DASH_DISTANCE} metres in ${BOOT_DASH_TIME} seconds. Stops at walls.`;

export function createDashState() {
  return { cooldown: 0, timer: 0, dirX: 0, dirZ: 0 };
}

// Reset to ready: used at floor start and run reset.
export function resetDashState(dash) {
  if (!dash) return;
  dash.cooldown = 0;
  dash.timer = 0;
  dash.dirX = 0;
  dash.dirZ = 0;
}
