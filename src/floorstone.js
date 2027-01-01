// Flagstone depth for dungeon floors: a small tiling sheet of stones whose bumps and damp
// patches catch the firelight. The painted floor (cracks, ritual rings, bones) stays on top.
import * as THREE from 'three';
import { stoneTextures } from './showroom/textures.js';

export const STONE_TILE = 8.4; // metres one sheet covers: two grid cells, four slabs each way

let sheet = null;
function stones() {
  if (!sheet) {
    sheet = stoneTextures({ size: 512, base: [255, 255, 255], seed: 11 });
    for (const t of Object.values(sheet)) t.userData.sharedTexture = true;
  }
  return sheet;
}

// Darken the joints into a painted floor canvas, so Low quality gets the slabs too.
export function paintJoints(ctx, size, span) {
  const tile = stones().map.image, step = size * (STONE_TILE / span);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.85;
  for (let y = 0; y < size; y += step) for (let x = 0; x < size; x += step) ctx.drawImage(tile, x, y, step, step);
  // The same grime again, larger, turned and off the grid, so the tiling does not show.
  ctx.globalAlpha = 0.55;
  ctx.translate(size / 2, size / 2);
  ctx.rotate(0.6);
  const big = step * 2.7;
  for (let y = -size; y < size; y += big) for (let x = -size; x < size; x += big) ctx.drawImage(tile, x, y, big, big);
  ctx.restore();
}

// The High and Max floor: the same paint, lit with bumps and wet shine.
export function stoneFloorMaterial(color, map, span) {
  const { normalMap, roughnessMap } = stones();
  for (const t of [normalMap, roughnessMap]) t.repeat.set(span / STONE_TILE, span / STONE_TILE);
  // Lit stone reads paler than the flat toon paint, so it is toned down to keep the grit.
  const tone = new THREE.Color(color).multiplyScalar(0.62);
  return new THREE.MeshStandardMaterial({ color: tone, map, normalMap, roughnessMap, normalScale: new THREE.Vector2(2.2, 2.2), roughness: 0.86, metalness: 0.06 });
}
