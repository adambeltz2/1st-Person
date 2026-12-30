// A supply pile in one of Korrag's camps (the Raid mission): crates, grain sacks and
// fuel drums under a ragged red banner. Built with the kit enemies.js passes in as `k`.
// It is a target that never moves or fights.
export function buildStores(k, group) {
  const wood = k.toon(0x8a5a34), woodDark = k.toon(0x5c3a26), iron = k.toon(0x6a6470);
  const sack = k.toon(0xc9a96e), rope = k.toon(0x7a5c36), drum = k.toon(0xa8382a), band = k.toon(0xf0b21e);
  const banner = k.cloth(0xc0302a), bone = k.toon(0xf0e0b8);
  const box = (w, h, d, mat, pos, opts = {}) => k.RB(group, w, h, d, 0.04, mat, pos, { ink: 1.03, ...opts });
  // Crates with iron corners, stacked unevenly.
  for (const [x, y, z, s, turn] of [[-0.55, 0.42, -0.25, 0.84, 0.12], [0.4, 0.4, -0.45, 0.8, -0.2], [-0.2, 1.17, -0.3, 0.66, 0.35]]) {
    box(s, s, s, wood, [x, y, z], { rot: [0, turn, 0] });
    for (const dy of [-0.3, 0.3]) box(s + 0.06, 0.1, s + 0.06, woodDark, [x, y + dy * s, z], { rot: [0, turn, 0] });
    box(0.12, s * 0.9, s + 0.08, iron, [x, y, z], { rot: [0, turn, 0] });
  }
  // Fuel drums with warning bands.
  for (const [x, z] of [[0.75, 0.25], [0.25, 0.6]]) {
    k.RING(group, 0.3, 0.3, 0.95, drum, [x, 0.48, z], { open: false, ink: 1.05 });
    for (const y of [0.24, 0.72]) k.RING(group, 0.32, 0.32, 0.09, band, [x, y, z], { open: false, ink: 1.04 });
  }
  // Grain sacks, tied at the neck.
  for (const [x, y, z, s] of [[-0.65, 0.28, 0.5, 1], [-0.15, 0.24, 0.72, 0.85], [-0.45, 0.68, 0.45, 0.75]]) {
    k.SPH(group, 0.36 * s, sack, [x, y, z], { scale: [1, 0.85, 0.9], ink: 1.05 });
    k.TOR(group, 0.1 * s, 0.03, rope, [x, y + 0.28 * s, z], { rot: [Math.PI / 2, 0, 0], ink: 1.1 });
  }
  // Her banner, so a camp reads from across a room.
  box(0.09, 2.6, 0.09, iron, [0.05, 1.3, -0.75]);
  box(0.8, 0.7, 0.04, banner, [0.48, 2.2, -0.75], { ink: 1.04 });
  k.SPH(group, 0.13, bone, [0.05, 2.68, -0.75], { ink: 1.1 });
}
