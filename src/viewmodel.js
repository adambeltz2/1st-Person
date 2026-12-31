import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  toonMaterial as baseToonMaterial, ink, glowMaterial, outlineMaterial,
  roundedBoxMesh, capsuleMesh, torusMesh, sphereMesh,
} from './render.js';
import { rarityOf, elementOf } from './loot.js';
import { addGunDetail } from './gundetail.js';
import { mergeStatic } from './merge.js';

// Hands, guns and weapon pickups stay clean: ground soot is for level geometry only.
function cleanMaterial(color, options = {}) {
  return baseToonMaterial(color, { ...options, soot: false });
}

// First-person hands and sleeves. Each weapon type gets grip anchors in gun-local space:
// axis 'y' wraps fingers around a vertical grip, axis 'z' cups a horizontal fore-end from below.
const HAND_SPECS = {
  pistol: [
    { side: 1, pos: [0, -0.145, 0.025], axis: 'y', r: 0.06 },
    { side: -1, pos: [0, -0.145, 0.025], axis: 'y', r: 0.076, fingers: 3 },
  ],
  smg: [
    { side: 1, pos: [0, -0.13, 0.055], axis: 'y', r: 0.058 },
    { side: -1, pos: [0, -0.112, -0.295], axis: 'y', r: 0.048, fingers: 3 },
  ],
  shotgun: [
    { side: 1, pos: [0, -0.1, 0.07], axis: 'y', r: 0.062 },
    { side: -1, pos: [0, -0.072, -0.36], axis: 'z', r: 0.08 },
  ],
  rifle: [
    { side: 1, pos: [0, -0.125, 0.06], axis: 'y', r: 0.06 },
    { side: -1, pos: [0, -0.125, -0.15], axis: 'z', r: 0.085 },
  ],
  sniper: [
    { side: 1, pos: [0, -0.125, 0.07], axis: 'y', r: 0.056 },
    { side: -1, pos: [0, -0.1, -0.24], axis: 'z', r: 0.076 },
  ],
};
const UP_VEC = new THREE.Vector3(0, 1, 0);
const FWD_VEC = new THREE.Vector3(0, 0, 1);

function addFirstPersonArms(group, weapon, accentMat, outline) {
  const sleeve = cleanMaterial(0x46353f);
  const sleeveLight = cleanMaterial(0x5b4550);
  const sleeveFold = cleanMaterial(0x6d5561);
  const wrap = cleanMaterial(0x855431);
  const wrapDark = cleanMaterial(0x5f3a25);
  const glove = cleanMaterial(0x34272c);
  const gloveLight = cleanMaterial(0x5f434a);
  const strap = cleanMaterial(0x241a20);
  let into = group;
  const hands = [];
  const place = (mesh, pos, rot) => {
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = false;
    into.add(mesh);
    return mesh;
  };
  const aim = (mesh, dir) => { mesh.quaternion.setFromUnitVectors(FWD_VEC, dir); return mesh; };
  const aimAlong = (mesh, dir) => { mesh.quaternion.setFromUnitVectors(UP_VEC, dir); return mesh; };
  const ringAt = (radius, tube, mat, pos, dir, arc = Math.PI * 2) => {
    const r = torusMesh(radius, tube, mat, { ink: outline, radialSegments: 8, tubularSegments: 16, arc });
    place(r, pos);
    aim(r, dir);
    return r;
  };

  for (const spec of (HAND_SPECS[weapon.type] || HAND_SPECS.pistol)) {
    const { side, axis, r } = spec;
    const [ax, ay, az] = spec.pos;
    into = new THREE.Group();
    group.add(into);
    hands.push({ side, group: into });
    const fingerR = 0.0165;
    const ringR = r + fingerR * 0.55;
    const count = spec.fingers || 4;
    let wrist;
    let armDir;
    if (axis === 'y') {
      // Vertical grip: soft palm on the outer side, fingers curl around the front.
      place(roundedBoxMesh(0.05, 0.1, 0.088, 0.024, glove, { ink: outline }), [ax + side * (r * 0.92 + 0.006), ay, az + 0.004]);
      place(roundedBoxMesh(0.03, 0.076, 0.07, 0.015, gloveLight, { ink: outline }), [ax + side * (r + 0.046), ay + 0.006, az + 0.004]);
      for (let i = 0; i < count; i++) {
        const y = ay + (count === 3 ? 0.03 : 0.045) - i * 0.03;
        place(torusMesh(ringR, fingerR, glove, { ink: outline, arc: 2.55, radialSegments: 8, tubularSegments: 14 }), [ax, y, az + 0.006], [Math.PI / 2, 0, side > 0 ? -2.6 : Math.PI + 0.25]);
        place(sphereMesh(fingerR * 1.15, gloveLight, { ink: outline, widthSegments: 8, heightSegments: 6 }), [ax + side * (r + fingerR * 0.65), y, az + 0.03], { scale: [1.0, 1.0, 1.25] });
      }
      place(capsuleMesh(0.019, 0.056, glove, { ink: outline, radialSegments: 10, capSegments: 4 }), [ax + side * (r + 0.008), ay + 0.052, az - 0.024], [Math.PI / 2 - 0.25, 0, side * 0.25]);
      wrist = [ax + side * (r + 0.032), ay - 0.056, az + 0.052];
      armDir = new THREE.Vector3(side * 0.48, -0.6, 0.95).normalize();
    } else {
      // Horizontal fore-end: palm under the gun, fingers wrap down and up the far side.
      place(roundedBoxMesh(0.086, 0.05, 0.108, 0.022, glove, { ink: outline }), [ax - 0.008, ay - r * 0.9 - 0.012, az + 0.006], [0.05, 0, 0]);
      place(roundedBoxMesh(0.07, 0.03, 0.088, 0.015, gloveLight, { ink: outline }), [ax, ay - r - 0.056, az + 0.006], [0.05, 0, 0]);
      for (let i = 0; i < count; i++) {
        const z = az + 0.048 - i * 0.031;
        place(torusMesh(ringR, fingerR, glove, { ink: outline, arc: 2.55, radialSegments: 8, tubularSegments: 14 }), [ax, ay, z], [0, 0, Math.PI * 0.98]);
        place(sphereMesh(fingerR * 1.15, gloveLight, { ink: outline, widthSegments: 8, heightSegments: 6 }), [ax + (r + fingerR * 0.65), ay + 0.018, z], { scale: [1.0, 1.25, 1.0] });
      }
      place(capsuleMesh(0.019, 0.056, glove, { ink: outline, radialSegments: 10, capSegments: 4 }), [ax - (r + 0.012), ay + 0.012, az - 0.02], [Math.PI / 2, 0, 0.22]);
      wrist = [ax + side * 0.018, ay - r - 0.046, az + 0.062];
      armDir = new THREE.Vector3(side * 0.46, -0.6, 0.95).normalize();
    }
    // Wrist, wrapped cuff, forearm sleeve with folds, bracer and strap run back toward the camera.
    place(roundedBoxMesh(0.052, 0.052, 0.06, 0.022, glove, { ink: outline }), [wrist[0], wrist[1] + 0.01, wrist[2] - 0.016], [0.2, 0, 0]);
    const dir = armDir;
    const pAt = (d) => [wrist[0] + dir.x * d, wrist[1] + dir.y * d, wrist[2] + dir.z * d];
    const arm = capsuleMesh(0.056, 0.43, side > 0 ? sleeve : sleeveLight, { ink: outline, radialSegments: 14, capSegments: 5 });
    place(arm, pAt(0.28));
    aimAlong(arm, dir);
    // Tapered forearm shell and cloth folds keep the sleeve from reading as a plain tube.
    const fore = capsuleMesh(0.061, 0.17, side > 0 ? sleeveLight : sleeve, { ink: outline, radialSegments: 12, capSegments: 4 });
    place(fore, pAt(0.16));
    aimAlong(fore, dir);
    for (const d of [0.13, 0.185, 0.245]) ringAt(0.061 - (d - 0.13) * 0.035, 0.013, sleeveFold, pAt(d), dir);
    ringAt(0.066, 0.022, wrap, pAt(0.078), dir);
    ringAt(0.063, 0.01, wrapDark, pAt(0.098), dir);
    ringAt(0.066, 0.016, strap, pAt(0.2), dir);
    ringAt(0.065, 0.014, accentMat, pAt(0.232), dir);
    // Small wrist plate catches the key light.
    place(roundedBoxMesh(0.07, 0.018, 0.075, 0.008, accentMat, { ink: outline }), [wrist[0] + dir.x * 0.035, wrist[1] + dir.y * 0.035 + 0.028, wrist[2] + dir.z * 0.035], [0.2, 0, 0]);
  }
  return hands;
}

// Builds an original first-person gun from rounded, tapered and banded parts.
// Barrels point down -Z. The same builder is used for viewmodels and for physical loot pickups.
export function buildWeaponModel(weapon, options = {}) {
  const detail = options.detail || 'high';
  const hi = detail === 'high';
  const group = new THREE.Group();
  const outline = hi ? 1.045 : 1.065;
  const rc = rarityOf(weapon).color;
  const ec = elementOf(weapon).color;
  const isLegendary = weapon.rarity === 'legendary';
  const isEpic = weapon.rarity === 'epic' || isLegendary;

  const mBody = cleanMaterial(0x3f3945);
  const mLight = cleanMaterial(0x685d6c);
  const mDark = cleanMaterial(0x211d27);
  const mSteel = cleanMaterial(0x8c8283);
  const mBrass = cleanMaterial(0xb17d3c);
  const mWood = cleanMaterial(0x6b422c);
  const mWrap = cleanMaterial(0x7a4a30);
  const mGrip = cleanMaterial(0x2b242d);
  const mAccent = isEpic
    ? cleanMaterial(new THREE.Color(rc), { emissive: new THREE.Color(rc), emissiveIntensity: isLegendary ? 0.8 : 0.38 })
    : cleanMaterial(new THREE.Color(rc));
  const mElement = cleanMaterial(new THREE.Color(ec), { emissive: new THREE.Color(ec), emissiveIntensity: 0.7 });
  const mGlow = glowMaterial(new THREE.Color(weapon.element === 'none' ? rc : ec));

  // Parts that move during a reload go in their own groups; `inside` picks where parts land.
  const body = new THREE.Group();
  const mag = new THREE.Group();
  const action = new THREE.Group();
  let into = body;
  const inside = (g, build) => { const was = into; into = g; build(); into = was; };

  function part(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, doInk = true) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    if (doInk) ink(mesh, outline);
    if (hi) mesh.castShadow = false;
    into.add(mesh);
    return mesh;
  }
  // Rounded box. Radius defaults to a soft chamfer (8% of the smallest side).
  const rbox = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, rad = 0, doInk = true) => {
    const r = Math.max(0.004, Math.min(rad || Math.min(w, h, d) * 0.16, w / 2 - 0.003, h / 2 - 0.003, d / 2 - 0.003));
    return part(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, rx, ry, rz, doInk);
  };
  const cyl = (r, len, mat, x, y, z, rx = Math.PI / 2, seg = 14, doInk = true, r2 = null) => {
    return part(new THREE.CylinderGeometry(r2 === null ? r : r2, r, len, seg), mat, x, y, z, rx, 0, 0, doInk);
  };
  const torus = (radius, tube, mat, x, y, z, rx = Math.PI / 2, ry = 0, rz = 0, doInk = true, arc = Math.PI * 2) => {
    return part(new THREE.TorusGeometry(radius, tube, 8, 20, arc), mat, x, y, z, rx, ry, rz, doInk);
  };
  const sph = (radius, mat, x, y, z, sx = 1, sy = 1, sz = 1, doInk = true) => {
    const mesh = part(new THREE.SphereGeometry(radius, 14, 10), mat, x, y, z, 0, 0, 0, doInk);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };
  // Row of small details along Z: rail teeth, grip serrations, vents.
  const rowZ = (count, z0, step, fn) => { for (let i = 0; i < count; i++) fn(z0 + i * step, i); };

  let muzzlePos = new THREE.Vector3(0, 0.03, -0.6);

  if (weapon.type === 'pistol') {
    // Slide, frame, barrel and grip.
    inside(action, () => {
      rbox(0.092, 0.084, 0.34, mBody, 0, 0.056, -0.14, 0, 0, 0, 0.028);
      rbox(0.036, 0.02, 0.3, mDark, 0, 0.105, -0.145, 0, 0, 0, 0.008);
    });
    rbox(0.08, 0.052, 0.24, mLight, 0, -0.008, -0.1, 0, 0, 0, 0.02);
    rbox(0.084, 0.03, 0.13, mDark, 0, -0.022, -0.315, 0, 0, 0, 0.012);
    cyl(0.026, 0.23, mDark, 0, 0.054, -0.33, Math.PI / 2, 14);
    cyl(0.042, 0.07, mSteel, 0, 0.054, -0.45, Math.PI / 2, 14);
    torus(0.042, 0.011, mDark, 0, 0.054, -0.42, Math.PI / 2, 0, 0);
    torus(0.042, 0.009, mDark, 0, 0.054, -0.475, Math.PI / 2, 0, 0);
    cyl(0.013, 0.16, mSteel, 0, 0.016, -0.37, Math.PI / 2, 10);
    // Sights.
    inside(action, () => {
      rbox(0.016, 0.026, 0.04, mDark, 0, 0.128, -0.3, 0, 0, 0, 0.004);
      rbox(0.022, 0.018, 0.022, mAccent, 0.012, 0.132, -0.3, 0, 0, 0, 0.004, false);
      for (const x of [-0.024, 0.024]) rbox(0.016, 0.022, 0.03, mDark, x, 0.125, -0.015, 0, 0, 0, 0.004);
    });
    // Grip with panels, backstrap and magazine base.
    rbox(0.074, 0.2, 0.1, mDark, 0, -0.135, 0.03, -0.24, 0, 0, 0.03);
    rbox(0.082, 0.105, 0.086, mLight, 0, -0.125, 0.036, -0.24, 0, 0, 0.022);
    inside(mag, () => {
      rbox(0.086, 0.036, 0.12, mSteel, 0, -0.24, 0.058, -0.24, 0, 0, 0.014);
    });
    if (hi) {
      rowZ(5, -0.012, 0.022, (z) => {
        rbox(0.014, 0.058, 0.012, mDark, 0.048, 0.056, z, 0, 0, 0, 0.004, false);
        rbox(0.014, 0.058, 0.012, mDark, -0.048, 0.056, z, 0, 0, 0, 0.004, false);
      });
    }
    inside(mag, () => rbox(0.056, 0.2, 0.074, mSteel, 0, -0.14, 0.033, -0.24, 0, 0, 0.012));
    // Trigger guard and trigger.
    torus(0.05, 0.011, mDark, 0, -0.078, -0.025, 0, Math.PI / 2, 0, true, Math.PI * 1.35);
    rbox(0.013, 0.042, 0.016, mSteel, 0, -0.062, -0.03, -0.3, 0, 0, 0.004);
    // Rarity side plates, top port and an element cell on the frame.
    for (const side of [-1, 1]) {
      rbox(0.012, 0.036, 0.15, mAccent, side * 0.047, 0.036, -0.17, 0, 0, 0, 0.006);
      rbox(0.014, 0.022, 0.11, mDark, side * 0.047, 0.074, -0.18, 0, 0, 0, 0.005, false);
    }
    rbox(0.06, 0.02, 0.045, mAccent, 0, 0.102, -0.065, 0, 0, 0, 0.008);
    cyl(0.019, 0.112, mElement, 0.058, -0.006, -0.1, 0, 10);
    torus(0.021, 0.007, mSteel, 0.058, -0.042, -0.1, Math.PI / 2, 0, 0, true);
    torus(0.021, 0.007, mSteel, 0.058, 0.03, -0.1, Math.PI / 2, 0, 0, true);
    if (isLegendary) {
      rbox(0.102, 0.032, 0.055, mAccent, 0, 0.086, -0.365, 0, 0, 0, 0.012);
      rbox(0.02, 0.05, 0.022, mGlow, 0.05, 0.068, -0.035, 0, 0, 0, 0.006, false);
      rbox(0.02, 0.05, 0.022, mGlow, -0.05, 0.068, -0.035, 0, 0, 0, 0.006, false);
      rbox(0.064, 0.018, 0.035, mGlow, 0, 0.104, -0.26, 0, 0, 0, 0.005, false);
    }
    muzzlePos.set(0, 0.054, -0.49);
  } else if (weapon.type === 'smg') {
    // Receiver, handguard, skeleton stock.
    rbox(0.105, 0.15, 0.44, mBody, 0, 0, -0.13, 0, 0, 0, 0.045);
    rbox(0.072, 0.046, 0.34, mLight, 0, 0.086, -0.13, 0, 0, 0, 0.022);
    inside(action, () => {
      rbox(0.014, 0.055, 0.13, mDark, 0.053, 0.015, -0.05, 0, 0, 0, 0.006);
      cyl(0.018, 0.085, mSteel, 0.07, 0.03, -0.05, 0, 8);
    });
    // Top rail teeth and rear sight.
    if (hi) rowZ(7, -0.3, 0.045, (z) => rbox(0.052, 0.014, 0.026, mDark, 0, 0.115, z, 0, 0, 0, 0.005, false));
    for (const x of [-0.023, 0.023]) rbox(0.014, 0.03, 0.03, mDark, x, 0.128, -0.005, 0, 0, 0, 0.004);
    // Handguard with vent slots.
    rbox(0.086, 0.092, 0.25, mLight, 0, 0.02, -0.375, 0, 0, 0, 0.036);
    if (hi) rowZ(4, -0.3, -0.052, (z) => {
      rbox(0.014, 0.026, 0.036, mDark, 0.043, 0.022, z, 0, 0, 0, 0.006, false);
      rbox(0.014, 0.026, 0.036, mDark, -0.043, 0.022, z, 0, 0, 0, 0.006, false);
    });
    rbox(0.076, 0.022, 0.2, mDark, 0, 0.069, -0.38, 0, 0, 0, 0.008);
    // Barrel, muzzle brake and element canister.
    cyl(0.026, 0.2, mDark, 0, 0.022, -0.5, Math.PI / 2, 14);
    cyl(0.043, 0.075, mSteel, 0, 0.022, -0.6, Math.PI / 2, 14);
    torus(0.043, 0.01, mDark, 0, 0.022, -0.57, Math.PI / 2, 0, 0);
    torus(0.043, 0.01, mDark, 0, 0.022, -0.625, Math.PI / 2, 0, 0);
    rbox(0.075, 0.08, 0.17, mLight, 0, 0.022, -0.34, 0, 0, 0, 0.032);
    cyl(0.02, 0.15, mElement, -0.061, -0.006, -0.19, 0, 10);
    torus(0.022, 0.007, mSteel, -0.061, -0.06, -0.19, Math.PI / 2, 0, 0, true);
    torus(0.022, 0.007, mSteel, -0.061, 0.045, -0.19, Math.PI / 2, 0, 0, true);
    // Stock: buffer tube, struts and rubber butt pad.
    cyl(0.03, 0.2, mDark, 0, 0.035, 0.2, Math.PI / 2, 12);
    for (const y of [0.062, -0.022]) rbox(0.03, 0.028, 0.26, mSteel, 0, y, 0.24, 0, 0, 0, 0.012);
    rbox(0.09, 0.17, 0.045, mDark, 0, -0.015, 0.37, 0, 0, 0, 0.02);
    rbox(0.03, 0.045, 0.06, mSteel, 0, 0.022, 0.13, 0, 0, 0, 0.012);
    rbox(0.086, 0.058, 0.15, mLight, 0, 0.052, 0.255, 0, 0, 0, 0.025);
    // Grip, trigger guard and magazine.
    rbox(0.07, 0.17, 0.095, mGrip, 0, -0.135, 0.03, -0.26, 0, 0, 0.028);
    rbox(0.076, 0.085, 0.082, mLight, 0, -0.125, 0.036, -0.26, 0, 0, 0.02);
    torus(0.05, 0.011, mDark, 0, -0.085, 0.035, 0, Math.PI / 2, 0, true, Math.PI * 1.35);
    rbox(0.013, 0.044, 0.016, mSteel, 0, -0.068, 0.032, -0.3, 0, 0, 0.004);
    inside(mag, () => {
      rbox(0.062, 0.25, 0.1, mDark, 0, -0.17, -0.075, 0.15, 0, 0, 0.026);
      rbox(0.068, 0.032, 0.115, mSteel, 0, -0.3, -0.055, 0.15, 0, 0, 0.014);
      if (hi) rowZ(4, -0.245, 0.04, (y) => rbox(0.066, 0.008, 0.104, mSteel, 0, y, -0.075 - (y + 0.17) * 0.15, 0.15, 0, 0, 0.003, false));
    });
    // Angled fore-grip with wraps.
    cyl(0.031, 0.14, mGrip, 0, -0.095, -0.345, 0, 12);
    for (const y of [-0.06, -0.12]) torus(0.033, 0.011, mWrap, 0, y, -0.345, Math.PI / 2, 0, 0, true);
    // Rarity side plates and accent top strip.
    for (const side of [-1, 1]) rbox(0.014, 0.036, 0.2, mAccent, side * 0.053, 0.03, -0.14, 0, 0, 0, 0.007);
    rbox(0.106, 0.024, 0.09, mAccent, 0, 0.07, -0.04, 0, 0, 0, 0.008);
    rbox(0.02, 0.028, 0.05, mGlow, 0, 0.118, -0.31, 0, 0, 0, 0.005, false);
    if (isLegendary) {
      for (const side of [-1, 1]) {
        rbox(0.03, 0.042, 0.2, mGlow, side * 0.059, 0.067, -0.26, 0, 0, 0, 0.008, false);
        rbox(0.016, 0.03, 0.08, mAccent, side * 0.054, 0.018, 0.02, 0, 0, 0, 0.006);
      }
      part(new THREE.ConeGeometry(0.032, 0.09, 8), mGlow, 0, 0.022, -0.68, -Math.PI / 2, 0, 0, false);
    }
    muzzlePos.set(0, 0.022, -0.65);
  } else if (weapon.type === 'shotgun') {
    // Receiver, twin barrels and heat shield.
    rbox(0.136, 0.126, 0.33, mBody, 0, -0.005, -0.055, 0, 0, 0, 0.045);
    rbox(0.038, 0.024, 0.24, mDark, 0, 0.069, -0.06, 0, 0, 0, 0.008);
    for (const x of [-0.037, 0.037]) {
      cyl(0.033, 0.82, mDark, x, 0.05, -0.49, Math.PI / 2, 14);
      cyl(0.041, 0.065, mSteel, x, 0.05, -0.88, Math.PI / 2, 14);
      torus(0.041, 0.01, mDark, x, 0.05, -0.85, Math.PI / 2, 0, 0);
      torus(0.041, 0.01, mDark, x, 0.05, -0.91, Math.PI / 2, 0, 0);
      sph(0.033, cleanMaterial(0x120c10), x, 0.05, -0.914, 1, 1, 0.25, false);
    }
    rbox(0.02, 0.022, 0.76, mSteel, 0, 0.086, -0.49, 0, 0, 0, 0.008);
    rbox(0.15, 0.032, 0.3, mLight, 0, 0.094, -0.34, 0, 0, 0, 0.014);
    if (hi) rowZ(4, -0.43, 0.06, (z) => {
      rbox(0.086, 0.02, 0.03, mDark, 0.058, 0.092, z, 0, 0, 0, 0.006, false);
      rbox(0.086, 0.02, 0.03, mDark, -0.058, 0.092, z, 0, 0, 0, 0.006, false);
    });
    rbox(0.018, 0.03, 0.04, mSteel, 0, 0.12, -0.79, 0, 0, 0, 0.006);
    sph(0.016, mAccent, 0, 0.13, -0.79, 1, 1, 1, false);
    inside(action, () => {
      // Pump fore-end with grooves and rails.
      rbox(0.148, 0.096, 0.3, mLight, 0, -0.07, -0.36, 0, 0, 0, 0.046);
      rbox(0.158, 0.02, 0.26, mDark, 0, -0.118, -0.36, 0, 0, 0, 0.009);
      if (hi) rowZ(6, -0.48, 0.05, (z) => {
        rbox(0.154, 0.072, 0.014, mDark, 0, -0.07, z, 0, 0, 0, 0.006, false);
        rbox(0.012, 0.026, 0.05, mDark, 0.075, -0.07, z + 0.025, 0, 0, 0, 0.005, false);
        rbox(0.012, 0.026, 0.05, mDark, -0.075, -0.07, z + 0.025, 0, 0, 0, 0.005, false);
      });
    });
    // Stock, cheek comb, recoil pad, grip.
    rbox(0.115, 0.15, 0.38, mWood, 0, -0.055, 0.27, 0.12, 0, 0, 0.05);
    rbox(0.086, 0.06, 0.21, mWood, 0, 0.045, 0.265, 0.12, 0, 0, 0.026);
    rbox(0.132, 0.185, 0.05, mDark, 0, -0.088, 0.464, 0.12, 0, 0, 0.022);
    rbox(0.09, 0.03, 0.21, mAccent, 0, 0.0, 0.27, 0.12, 0, 0, 0.012);
    rbox(0.07, 0.125, 0.092, mGrip, 0, -0.095, 0.075, -0.2, 0, 0, 0.028);
    torus(0.052, 0.011, mDark, 0, -0.076, 0.03, 0, Math.PI / 2, 0, true, Math.PI * 1.35);
    rbox(0.014, 0.044, 0.017, mSteel, 0, -0.06, 0.025, -0.3, 0, 0, 0.004);
    // Shell carrier on the left side.
    for (let i = 0; i < 4; i++) {
      const z = 0.02 - i * 0.047;
      cyl(0.0185, 0.075, i === 0 ? mAccent : mElement, -0.078, 0.025, z, 0, 10);
      cyl(0.02, 0.014, mBrass, -0.078, 0.068, z, 0, 10);
      cyl(0.019, 0.012, mBrass, -0.078, -0.018, z, 0, 10);
    }
    rbox(0.02, 0.035, 0.22, mDark, -0.066, 0.025, -0.05, 0, 0, 0, 0.007);
    // Rarity side plates and element cell.
    for (const side of [-1, 1]) rbox(0.014, 0.04, 0.25, mAccent, side * 0.068, -0.005, -0.075, 0, 0, 0, 0.007);
    rbox(0.062, 0.064, 0.075, mElement, 0.088, -0.036, 0.015, 0, 0, 0, 0.018);
    if (isLegendary) {
      for (const z of [-0.69, -0.59]) rbox(0.16, 0.03, 0.06, mAccent, 0, 0.111, z, 0, 0, 0, 0.012);
      part(new THREE.ConeGeometry(0.03, 0.11, 8), mGlow, 0, 0.086, -0.94, -Math.PI / 2, 0, 0, false);
      for (const side of [-1, 1]) rbox(0.02, 0.036, 0.17, mGlow, side * 0.079, -0.07, -0.33, 0, 0, 0, 0.007, false);
      rbox(0.058, 0.062, 0.02, mGlow, 0, -0.072, 0.14, 0, 0, 0, 0.008, false);
    }
    muzzlePos.set(0, 0.05, -0.94);
  } else if (weapon.type === 'rifle') {
    // Receiver, handguard, gas system and barrel.
    rbox(0.096, 0.146, 0.46, mBody, 0, 0, -0.1, 0, 0, 0, 0.04);
    rbox(0.076, 0.062, 0.37, mLight, 0, 0.084, -0.1, 0, 0, 0, 0.026);
    inside(action, () => {
      rbox(0.014, 0.056, 0.12, mDark, 0.054, 0.018, -0.03, 0, 0, 0, 0.006);
      cyl(0.018, 0.085, mSteel, 0.073, 0.032, -0.03, 0, 8);
    });
    rbox(0.012, 0.03, 0.14, mDark, -0.055, 0.03, -0.08, 0, 0, 0, 0.006);
    // Handguard with side vents and a top rail.
    rbox(0.084, 0.086, 0.31, mLight, 0, 0.03, -0.42, 0, 0, 0, 0.034);
    if (hi) {
      rowZ(4, -0.31, -0.062, (z) => {
        rbox(0.014, 0.03, 0.04, mDark, 0.044, 0.032, z, 0, 0, 0, 0.006, false);
        rbox(0.014, 0.03, 0.04, mDark, -0.044, 0.032, z, 0, 0, 0, 0.006, false);
      });
      rowZ(8, -0.545, 0.042, (z) => rbox(0.054, 0.015, 0.026, mDark, 0, 0.088, z, 0, 0, 0, 0.005, false));
    }
    rbox(0.058, 0.072, 0.22, mDark, 0, 0.03, -0.37, 0, 0, 0, 0.022);
    rbox(0.064, 0.074, 0.07, mSteel, 0, 0.048, -0.535, 0, 0, 0, 0.024);
    cyl(0.026, 0.52, mDark, 0, 0.03, -0.61, Math.PI / 2, 14);
    cyl(0.012, 0.4, mSteel, 0, 0.078, -0.48, Math.PI / 2, 10);
    cyl(0.039, 0.09, mSteel, 0, 0.03, -0.875, Math.PI / 2, 14);
    torus(0.039, 0.01, mDark, 0, 0.03, -0.845, Math.PI / 2, 0, 0);
    torus(0.039, 0.01, mDark, 0, 0.03, -0.905, Math.PI / 2, 0, 0);
    for (const x of [-0.052, 0.052]) rbox(0.012, 0.05, 0.042, mDark, x, 0.098, -0.72, 0, 0, 0, 0.005);
    rbox(0.014, 0.052, 0.03, mSteel, 0, 0.098, -0.72, 0, 0, 0, 0.005);
    // Buffer tube, stock, cheek rest and butt pad.
    cyl(0.03, 0.18, mDark, 0, 0.032, 0.2, Math.PI / 2, 12);
    rbox(0.09, 0.14, 0.29, mDark, 0, -0.035, 0.255, 0, 0, 0, 0.045);
    rbox(0.076, 0.055, 0.19, mLight, 0, 0.048, 0.255, 0, 0, 0, 0.024);
    rbox(0.108, 0.175, 0.048, mSteel, 0, -0.048, 0.424, 0, 0, 0, 0.022);
    torus(0.036, 0.014, mSteel, 0.056, 0.03, 0.3, 0, Math.PI / 2, 0, true);
    rbox(0.014, 0.06, 0.2, mAccent, 0, 0.004, 0.25, 0, 0, 0, 0.006);
    // Grip, trigger group and magazine.
    rbox(0.068, 0.17, 0.095, mGrip, 0, -0.13, 0.06, -0.26, 0, 0, 0.03);
    rbox(0.074, 0.09, 0.082, mLight, 0, -0.125, 0.066, -0.26, 0, 0, 0.02);
    torus(0.052, 0.011, mDark, 0, -0.083, 0.05, 0, Math.PI / 2, 0, true, Math.PI * 1.35);
    rbox(0.014, 0.046, 0.017, mSteel, 0, -0.065, 0.042, -0.3, 0, 0, 0.004);
    inside(mag, () => {
      rbox(0.066, 0.26, 0.115, mDark, 0, -0.16, -0.045, 0.2, 0, 0, 0.03);
      rbox(0.073, 0.034, 0.13, mSteel, 0, -0.302, 0.004, 0.2, 0, 0, 0.014);
      if (hi) rowZ(4, -0.25, 0.045, (y) => rbox(0.07, 0.008, 0.118, mSteel, 0, y, -0.045 - (y + 0.16) * 0.2, 0.2, 0, 0, 0.003, false));
    });
    // Scope with mounts, bells, turrets and a glowing lens.
    rbox(0.054, 0.03, 0.34, mDark, 0, 0.123, -0.08, 0, 0, 0, 0.01);
    cyl(0.052, 0.22, mDark, 0, 0.18, -0.08, Math.PI / 2, 16);
    cyl(0.063, 0.075, mSteel, 0, 0.18, -0.215, Math.PI / 2, 16);
    cyl(0.059, 0.06, mSteel, 0, 0.18, 0.045, Math.PI / 2, 16);
    cyl(0.045, 0.018, mDark, 0, 0.18, -0.252, Math.PI / 2, 16);
    part(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16), glowMaterial(new THREE.Color(ec)), 0, 0.18, -0.256, Math.PI / 2, 0, 0, false);
    for (const z of [-0.14, 0.03]) rbox(0.034, 0.062, 0.048, mDark, 0, 0.125, z, 0, 0, 0, 0.012);
    cyl(0.024, 0.045, mSteel, 0, 0.238, -0.08, 0, 12);
    cyl(0.022, 0.04, mSteel, 0.062, 0.18, -0.08, 0, 12);
    torus(0.052, 0.012, mSteel, 0, 0.18, 0.02, Math.PI / 2, 0, 0);
    // Rarity plates, port cover, element cell and charging handle.
    for (const side of [-1, 1]) rbox(0.014, 0.038, 0.21, mAccent, side * 0.051, 0.006, -0.12, 0, 0, 0, 0.007);
    rbox(0.1, 0.026, 0.085, mAccent, 0, 0.068, -0.27, 0, 0, 0, 0.009);
    cyl(0.02, 0.15, mElement, -0.059, -0.004, -0.2, 0, 10);
    torus(0.022, 0.007, mSteel, -0.059, -0.06, -0.2, Math.PI / 2, 0, 0, true);
    torus(0.022, 0.007, mSteel, -0.059, 0.05, -0.2, Math.PI / 2, 0, 0, true);
    if (isLegendary) {
      for (const side of [-1, 1]) rbox(0.032, 0.042, 0.17, mGlow, side * 0.052, 0.026, -0.42, 0, 0, 0, 0.008, false);
      part(new THREE.ConeGeometry(0.026, 0.1, 8), mAccent, 0, 0.076, -0.545, -Math.PI / 2, 0, 0);
      rbox(0.02, 0.04, 0.02, mGlow, 0, 0.232, 0.04, 0, 0, 0, 0.006, false);
    }
    muzzlePos.set(0, 0.03, -0.94);
  } else {
    // Sniper rifle: long fluted barrel, large scope and folding bipod.
    rbox(0.088, 0.136, 0.4, mBody, 0, 0, -0.08, 0, 0, 0, 0.04);
    rbox(0.07, 0.06, 0.3, mLight, 0, 0.08, -0.12, 0, 0, 0, 0.024);
    inside(action, () => {
      rbox(0.012, 0.052, 0.12, mDark, 0.049, 0.02, 0.0, 0, 0, 0, 0.006);
      cyl(0.017, 0.08, mSteel, 0.068, 0.032, 0.0, 0, 8);
      sph(0.028, mDark, 0.11, 0.032, 0.0);
    });
    rbox(0.086, 0.09, 0.25, mLight, 0, 0.03, -0.34, 0, 0, 0, 0.034);
    if (hi) rowZ(3, -0.26, -0.07, (z) => {
      rbox(0.014, 0.03, 0.044, mDark, 0.045, 0.032, z, 0, 0, 0, 0.006, false);
      rbox(0.014, 0.03, 0.044, mDark, -0.045, 0.032, z, 0, 0, 0, 0.006, false);
    });
    rbox(0.05, 0.05, 0.12, mDark, 0, 0.03, -0.5, 0, 0, 0, 0.02);
    // Fluted barrel with three long steel side ribs.
    cyl(0.022, 0.96, mDark, 0, 0.03, -0.7, Math.PI / 2, 16);
    for (const a of [0, 2.094, 4.189]) {
      const x = Math.cos(a) * 0.02, y = 0.03 + Math.sin(a) * 0.02;
      rbox(0.012, 0.012, 0.58, mSteel, x, y, -0.55, 0, 0, 0, 0.005);
    }
    cyl(0.039, 0.15, mSteel, 0, 0.03, -1.13, Math.PI / 2, 16);
    for (const z of [-1.075, -1.13, -1.185]) torus(0.039, 0.011, mDark, 0, 0.03, z, Math.PI / 2, 0, 0);
    for (let i = 0; i < 3; i++) rbox(0.014, 0.016, 0.046, mDark, 0, 0.069, -1.06 - i * 0.065, 0, 0, 0, 0.005, false);
    sph(0.024, cleanMaterial(0x120c10), 0, 0.03, -1.208, 1, 1, 0.25, false);
    // Scope: tube, bells, illuminated lens, turrets, focus ring and mounts.
    cyl(0.052, 0.38, mDark, 0, 0.176, -0.07, Math.PI / 2, 18);
    cyl(0.066, 0.085, mSteel, 0, 0.176, -0.285, Math.PI / 2, 18);
    torus(0.066, 0.012, mDark, 0, 0.176, -0.326, Math.PI / 2, 0, 0);
    cyl(0.062, 0.07, mSteel, 0, 0.176, 0.14, Math.PI / 2, 18);
    torus(0.062, 0.012, mDark, 0, 0.176, 0.176, Math.PI / 2, 0, 0);
    part(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 18), glowMaterial(new THREE.Color(ec)), 0, 0.176, -0.33, Math.PI / 2, 0, 0, false);
    for (const z of [-0.17, 0.035]) rbox(0.036, 0.066, 0.05, mDark, 0, 0.122, z, 0, 0, 0, 0.012);
    cyl(0.026, 0.05, mSteel, 0, 0.242, -0.07, 0, 12);
    cyl(0.024, 0.044, mSteel, 0.064, 0.176, -0.07, 0, 12);
    torus(0.053, 0.012, mSteel, 0, 0.176, 0.085, Math.PI / 2, 0, 0);
    rbox(0.036, 0.036, 0.03, mAccent, 0, 0.277, -0.07, 0, 0, 0, 0.008);
    // Stock, cheek pad, recoil pad and thumbhole cut-out.
    rbox(0.084, 0.142, 0.39, mDark, 0, -0.038, 0.245, 0, 0, 0, 0.045);
    rbox(0.07, 0.056, 0.2, mLight, 0, 0.046, 0.245, 0, 0, 0, 0.026);
    rbox(0.102, 0.18, 0.05, mSteel, 0, -0.075, 0.445, 0, 0, 0, 0.022);
    rbox(0.03, 0.045, 0.045, mSteel, 0, -0.045, 0.43, 0, 0, 0, 0.012);
    rbox(0.016, 0.065, 0.045, mDark, 0.038, -0.09, 0.24, 0, 0, 0, 0.008, false);
    rbox(0.016, 0.065, 0.045, mDark, -0.038, -0.09, 0.24, 0, 0, 0, 0.008, false);
    rbox(0.014, 0.055, 0.22, mAccent, 0, 0.0, 0.25, 0, 0, 0, 0.006);
    rbox(0.07, 0.17, 0.095, mGrip, 0, -0.125, 0.07, -0.25, 0, 0, 0.03);
    rbox(0.075, 0.085, 0.082, mLight, 0, -0.12, 0.076, -0.25, 0, 0, 0.02);
    torus(0.052, 0.011, mDark, 0, -0.083, 0.06, 0, Math.PI / 2, 0, true, Math.PI * 1.35);
    rbox(0.014, 0.046, 0.017, mSteel, 0, -0.065, 0.052, -0.3, 0, 0, 0.004);
    inside(mag, () => {
      rbox(0.07, 0.11, 0.15, mDark, 0, -0.1, -0.145, 0.06, 0, 0, 0.03);
      rbox(0.076, 0.028, 0.13, mSteel, 0, -0.155, -0.14, 0.06, 0, 0, 0.012);
    });
    // Folding bipod under the barrel.
    rbox(0.09, 0.038, 0.055, mSteel, 0, 0.03, -0.56, 0, 0, 0, 0.014);
    for (const side of [-1, 1]) {
      const leg = cyl(0.012, 0.27, mSteel, side * 0.065, -0.035, -0.62, 0.55, 10);
      leg.rotation.z = side * 0.22;
      sph(0.022, mDark, side * 0.092, -0.148, -0.692, 1, 1, 1.4);
    }
    // Rarity plates, element cell, lens glows and legendary muzzle energy.
    for (const side of [-1, 1]) rbox(0.014, 0.034, 0.2, mAccent, side * 0.046, 0.002, -0.1, 0, 0, 0, 0.007);
    rbox(0.09, 0.024, 0.075, mAccent, 0, 0.075, -0.36, 0, 0, 0, 0.008);
    cyl(0.019, 0.15, mElement, 0.054, -0.008, -0.14, 0, 10);
    torus(0.021, 0.007, mSteel, 0.054, -0.06, -0.14, Math.PI / 2, 0, 0, true);
    torus(0.021, 0.007, mSteel, 0.054, 0.045, -0.14, Math.PI / 2, 0, 0, true);
    if (isLegendary) {
      torus(0.067, 0.014, mGlow, 0, 0.176, -0.25, Math.PI / 2, 0, 0, false);
      torus(0.063, 0.014, mGlow, 0, 0.176, 0.11, Math.PI / 2, 0, 0, false);
      for (const side of [-1, 1]) rbox(0.02, 0.036, 0.17, mGlow, side * 0.047, 0.013, -0.33, 0, 0, 0, 0.007, false);
      part(new THREE.ConeGeometry(0.024, 0.13, 8), mAccent, 0, 0.086, -1.03, -Math.PI / 2, 0, 0);
      rbox(0.04, 0.02, 0.04, mGlow, 0, 0.298, -0.07, 0, 0, 0, 0.006, false);
    }
    muzzlePos.set(0, 0.03, -1.23);
  }

  // Fine detail for the gun in your hands and its pictures; floor loot stays simple.
  if (hi) {
    addGunDetail(weapon.type, {
      part, rbox, cyl, torus, body,
      mats: { dark: mDark, steel: mSteel, brass: mBrass, light: mLight, wrap: mWrap, bone: cleanMaterial(0xd9cbaa), accent: mAccent, glow: mGlow },
    });
    // Many small parts, few draw calls. Each moving group is merged on its own.
    for (const moving of [body, mag, action]) mergeStatic(moving);
  }

  // The gun spins about its grip on some reloads, apart from the hands.
  const spin = new THREE.Group();
  const gunParts = new THREE.Group();
  spin.position.set(0, -0.08, 0.03);
  gunParts.position.set(0, 0.08, -0.03);
  gunParts.add(body, mag, action);
  spin.add(gunParts);
  group.add(spin);
  if (options.arms) {
    const hands = addFirstPersonArms(group, { ...weapon, detail }, mAccent, outline);
    // A shell for the shotgun's loading hand to thumb in.
    let shell = null;
    if (weapon.type === 'shotgun') {
      shell = new THREE.Group();
      shell.position.set(0.02, -0.075, -0.06);
      for (const [r, len, z, mat] of [[0.022, 0.075, 0, mElement], [0.024, 0.02, 0.045, mBrass]]) {
        const piece = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
        piece.rotation.x = Math.PI / 2;
        piece.position.z = z;
        ink(piece, outline);
        shell.add(piece);
      }
      shell.visible = false;
      group.add(shell);
    }
    const off = hands.find((h) => h.side < 0)?.group || null;
    group.userData.rig = { gun: { spin }, mag: weapon.type === 'shotgun' ? null : mag, action, off, shell };
    for (const piece of [spin, mag, action, off, shell]) if (piece) piece.userData.home = piece.position.clone();
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.copy(muzzlePos);
  group.add(muzzle);

  group.userData.muzzle = muzzle;
  group.userData.type = weapon.type;
  group.userData.muzzlePos = muzzlePos;
  return group;
}

// Free a thrown-away model. Each model owns its geometry and materials.
export function disposeModel(group) {
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.geometry.dispose();
    if (obj.material !== outlineMaterial) obj.material.dispose();
  });
}
