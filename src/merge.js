// Draw-call reduction for models built from many small parts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { outlineMaterial } from './render.js';

const materialKey = (m) => [
  m.type, m.color.getHex(), m.side, m.toneMapped, m.fog,
  m.emissive ? m.emissive.getHex() : '', m.emissiveIntensity ?? '',
].join('|');

// A copy of the part's geometry in the anchor's space, with a layout every part shares.
function bake(geometry, matrix) {
  const g = geometry.clone();
  g.deleteAttribute('uv'); // none of these models is textured
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  g.clearGroups();
  return g.applyMatrix4(matrix);
}

// Merge the meshes under each anchor (a node that moves on its own) into one mesh per
// material, plus one mesh for all the ink outlines. Returns the replaced source parts as
// { anchor, parts: [{ mesh, matrix }] } so callers can still hit-test the original shapes.
export function mergeStatic(root, anchors = new Set([root])) {
  const result = [];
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
      const key = `${materialKey(m.material)}|${m.castShadow}|${m.receiveShadow}`;
      if (!buckets.has(key)) buckets.set(key, { source: m, geometries: [] });
      buckets.get(key).geometries.push(bake(m.geometry, matrix));
      for (const o of m.children) {
        if (o.userData.outline) outlines.push(bake(o.geometry, toAnchor.clone().multiply(o.matrixWorld)));
      }
    }
    for (const m of found) m.removeFromParent();

    for (const { source, geometries } of buckets.values()) {
      const merged = new THREE.Mesh(mergeGeometries(geometries), source.material);
      merged.castShadow = source.castShadow;
      merged.receiveShadow = source.receiveShadow;
      anchor.add(merged);
    }
    if (outlines.length) {
      const ink = new THREE.Mesh(mergeGeometries(outlines), outlineMaterial);
      ink.userData.outline = true;
      ink.raycast = () => {};
      anchor.add(ink);
    }
    result.push({ anchor, parts });
  }
  return result;
}
