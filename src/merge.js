// Draw-call reduction for models built from many small parts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { outlineMaterial } from './render.js';

// Texture slots that need geometry UVs. Merged parts drop their UVs, so any part with
// one of these textures stays on its own instead of being merged.
const TEXTURE_SLOTS = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap', 'displacementMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap', 'specularMap'];

// Materials merge only when they draw the same way. Everything that changes the look or
// the draw state must match, or the first material would be used for every part.
const materialKey = (m, anyColor) => [
  m.type, m.soot ?? '', anyColor ? '*' : m.color ? m.color.getHex() : '', m.side, m.toneMapped, m.fog, m.flatShading, m.vertexColors,
  m.emissive ? m.emissive.getHex() : '', m.emissiveIntensity ?? '',
  m.transparent, m.opacity, m.depthWrite, m.depthTest, m.blending, m.alphaTest, m.wireframe,
].join('|');

// One material and no texture: the only parts that share the baked layout safely.
const canMerge = (m) => !!m.material && !Array.isArray(m.material) && !TEXTURE_SLOTS.some((k) => m.material[k]);

// A copy of the part's geometry in the anchor's space, with a layout every part shares.
function bake(geometry, matrix) {
  const g = geometry.clone();
  g.deleteAttribute('uv'); // merged materials are untextured, so UVs are not needed
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  g.clearGroups();
  return g.applyMatrix4(matrix);
}

// Parts that differ only in colour can share one material if each carries its colour.
const canTint = (m) => m.isMeshToonMaterial && !m.vertexColors;

function paint(geometry, color) {
  const count = geometry.attributes.position.count;
  const values = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(values, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(values, 3));
  return geometry;
}

// Merge the meshes under each anchor (a node that moves on its own) into one mesh per
// material, plus one mesh for all the ink outlines. Returns the replaced source parts as
// { anchor, parts: [{ mesh, matrix }] } so callers can still hit-test the original shapes.
//
// Options, both off by default:
// - `tint`: merge parts that differ only in colour. `flash` is the list of materials that
//   light up when hit; merged replacements of those are added to it.
// - `inkShadows`: the one outline mesh casts the shadow for every outlined part.
export function mergeStatic(root, anchors = new Set([root]), { tint = false, flash = [], inkShadows = false } = {}) {
  const result = [];
  const tinted = new Map(); // shared materials, reused across joints
  root.updateMatrixWorld(true);
  for (const anchor of anchors) {
    const toAnchor = anchor.matrixWorld.clone().invert();
    const found = [];
    const visit = (node) => {
      for (const child of node.children) {
        if (anchors.has(child)) continue;
        if (child.isMesh && !child.userData.outline) found.push(child);
        visit(child);
      }
    };
    visit(anchor);
    if (!found.length) continue;

    const buckets = new Map();
    const outlines = [];
    const parts = [];
    for (const m of found) {
      const matrix = toAnchor.clone().multiply(m.matrixWorld);
      parts.push({ mesh: m, matrix });
      if (!canMerge(m)) continue;
      const anyColor = tint && canTint(m.material);
      const inked = m.children.some((o) => o.userData.outline);
      const base = `${materialKey(m.material, anyColor)}|${anyColor && flash.includes(m.material)}`;
      const key = `${base}|${m.castShadow}|${m.receiveShadow}|${inked}`;
      if (!buckets.has(key)) buckets.set(key, { source: m, geometries: [], anyColor, base, inked });
      const geometry = bake(m.geometry, matrix);
      buckets.get(key).geometries.push(anyColor ? paint(geometry, m.material.color) : geometry);
      for (const o of m.children) {
        if (o.userData.outline) outlines.push(bake(o.geometry, toAnchor.clone().multiply(o.matrixWorld)));
      }
    }
    for (const m of found) if (canMerge(m)) m.removeFromParent();

    let inkCasts = false;
    for (const { source, geometries, anyColor, base, inked } of buckets.values()) {
      let material = source.material;
      if (anyColor) {
        if (!tinted.has(base)) {
          const shared = source.material.clone();
          shared.color.set(0xffffff);
          shared.vertexColors = true;
          tinted.set(base, shared);
          if (flash.includes(source.material)) flash.push(shared);
        }
        material = tinted.get(base);
      }
      const merged = new THREE.Mesh(mergeGeometries(geometries), material);
      const inkShadow = inkShadows && inked && source.castShadow;
      inkCasts ||= inkShadow;
      merged.castShadow = source.castShadow && !inkShadow;
      merged.receiveShadow = source.receiveShadow;
      anchor.add(merged);
    }
    if (outlines.length) {
      const ink = new THREE.Mesh(mergeGeometries(outlines), outlineMaterial);
      ink.userData.outline = true;
      ink.raycast = () => {};
      ink.castShadow = inkCasts;
      anchor.add(ink);
    }
    result.push({ anchor, parts });
  }
  return result;
}
