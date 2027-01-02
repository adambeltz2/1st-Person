// When only a few are left on a floor, the game says where they are: the map shows
// them, asleep or not, and the objective line points at the nearest.
export const HUNT_AT = 5;

const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

// Everyone still to be killed, if that is few enough to hunt down; otherwise nobody.
export function hunted(enemies, floorSpawns) {
  const left = [...enemies.filter((e) => !e.dead && !e.dummy && !e.info?.prop), ...floorSpawns.filter((s) => !s.awake)];
  return left.length <= HUNT_AT ? left : [];
}

// An arrow and a distance to the nearest of them, as seen by a player facing `yaw`.
export function pointTo(player, yaw, list) {
  let best = null, dist = Infinity;
  for (const t of list) {
    const d = Math.hypot(t.x - player.x, t.z - player.z);
    if (d < dist) { dist = d; best = t; }
  }
  if (!best) return '';
  const dx = best.x - player.x, dz = best.z - player.z;
  const ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const turn = Math.round(Math.atan2(right, ahead) / (Math.PI / 4));
  return `${ARROWS[(turn + 8) % 8]} ${Math.round(dist)}m`;
}
