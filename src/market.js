// The Ash Market: what the stall sells on a cleared floor and what it costs.
export const MARKET_TIME = 15; // seconds added to the next floor's Ash Clock

export function marketStock(depth, discount = 0) {
  const d = Math.max(1, depth);
  const price = (base, per) => Math.round((base + per * d) * (1 - discount));
  return [
    { id: 'heal', name: 'Field Dressing', desc: 'Restore all health.', price: price(35, 5) },
    { id: 'time', name: 'Bottled Ash', desc: `+${MARKET_TIME} seconds on the next floor's clock.`, price: price(50, 10) },
    { id: 'gear', name: 'Salvaged Gear', desc: 'A rare or better piece of gear.', price: price(90, 18) },
    { id: 'gun', name: 'Choir Gun', desc: 'A rare or better gun.', price: price(110, 20) },
  ];
}
