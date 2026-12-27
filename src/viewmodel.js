import * as THREE from 'three';
import { toonMaterial, ink, glowMaterial, outlineMaterial, roundedBoxMesh, capsuleMesh, torusMesh } from './render.js';
import { rarityOf, elementOf } from './loot.js';

// First-person hands and sleeves. Each weapon type gets grip anchors in gun-local space:
// axis 'y' wraps fingers around a vertical grip, axis 'z' cups a horizontal fore-end from below.
const HAND_SPECS = {
  pistol: [
    { side: 1, pos: [0, -0.145, 0.025], axis: 'y', r: 0.062 },
    { side: -1, pos: [0, -0.145, 0.025], axis: 'y', r: 0.076, fingers: 3 },
  ],
  smg: [
    { side: 1, pos: [0, -0.13, 0.055], axis: 'y', r: 0.06 },
    { side: -1, pos: [0, -0.112, -0.295], axis: 'y', r: 0.05, fingers: 3 },
  ],
  shotgun: [
    { side: 1, pos: [0, -0.1, 0.07], axis: 'y', r: 0.064 },
    { side: -1, pos: [0, -0.072, -0.36], axis: 'z', r: 0.08 },
  ],
  rifle: [
    { side: 1, pos: [0, -0.125, 0.06], axis: 'y', r: 0.062 },
    { side: -1, pos: [0, -0.125, -0.095], axis: 'z', r: 0.085 },
  ],
  sniper: [
    { side: 1, pos: [0, -0.125, 0.07], axis: 'y', r: 0.058 },
    { side: -1, pos: [0, -0.1, -0.15], axis: 'z', r: 0.076 },
  ],
};
const UP_VEC = new THREE.Vector3(0, 1, 0);
const FWD_VEC = new THREE.Vector3(0, 0, 1);

function addFirstPersonArms(group, weapon, accentMat, outline) {
  const sleeve = toonMaterial(0x46353f);
  const sleeveLight = toonMaterial(0x5b4550);
  const wrap = toonMaterial(0x80502f);
  const glove = toonMaterial(0x33262b);
  const gloveLight = toonMaterial(0x5c4047);
  const place = (m, pos, rot) => {
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = false;
    group.add(m);
    return m;
  };
  const aim = (m, dir) => { m.quaternion.setFromUnitVectors(FWD_VEC, dir); return m; };
  const aimAlong = (m, dir) => { m.quaternion.setFromUnitVectors(UP_VEC, dir); return m; };

  for (const spec of (HAND_SPECS[weapon.type] || HAND_SPECS.pistol)) {
    const { side, axis, r } = spec;
    const [ax, ay, az] = spec.pos;
    const fingerR = 0.0165;
    const ringR = r + fingerR * 0.55;
    const count = spec.fingers || 4;
    let wrist;
    if (axis === 'y') {
      // Vertical grip: palm on the outer side, fingers curl around the front.
      place(roundedBoxMesh(0.052, 0.1, 0.088, 0.024, glove, { ink: outline }), [ax + side * (r * 0.92 + 0.008), ay, az + 0.004]);
      place(roundedBoxMesh(0.03, 0.078, 0.07, 0.014, gloveLight, { ink: outline }), [ax + side * (r + 0.048), ay + 0.006, az + 0.004]);
      for (let i = 0; i < count; i++) {
        const y = ay + (count === 3 ? 0.03 : 0.045) - i * 0.03;
        place(torusMesh(ringR, fingerR, glove, { ink: outline, arc: 2.55, radialSegments: 5, tubularSegments: 9 }), [ax, y, az + 0.006], [Math.PI / 2, 0, side > 0 ? -2.6 : Math.PI + 0.25]);
      }
      const thumb = place(capsuleMesh(0.018, 0.055, glove, { ink: outline, radialSegments: 8 }), [ax + side * (r + 0.008), ay + 0.052, az - 0.022], [Math.PI / 2 - 0.25, 0, side * 0.25]);
      thumb.castShadow = false;
      wrist = [ax + side * (r + 0.03), ay - 0.052, az + 0.05];
    } else {
      // Horizontal fore-end: palm under the gun, fingers wrap down and up the far side.
      place(roundedBoxMesh(0.086, 0.05, 0.105, 0.022, glove, { ink: outline }), [ax - 0.008, ay - r * 0.9 - 0.012, az + 0.006], [0.05, 0, 0]);
      place(roundedBoxMesh(0.07, 0.03, 0.085, 0.014, gloveLight, { ink: outline }), [ax, ay - r - 0.055, az + 0.006], [0.05, 0, 0]);
      for (let i = 0; i < count; i++) {
        const z = az + 0.048 - i * 0.031;
        place(torusMesh(ringR, fingerR, glove, { ink: outline, arc: 2.55, radialSegments: 5, tubularSegments: 9 }), [ax, ay, z], [0, 0, Math.PI * 0.98]);
      }
      place(capsuleMesh(0.018, 0.055, glove, { ink: outline, radialSegments: 8 }), [ax - (r + 0.012), ay + 0.012, az - 0.018], [Math.PI / 2, 0, 0.22]);
      wrist = [ax + side * 0.018, ay - r - 0.045, az + 0.06];
    }
    // Sleeve, wrapped cuff and rarity-coloured bracer run back toward the camera.
    place(roundedBoxMesh(0.05, 0.05, 0.058, 0.02, glove, { ink: outline }), [wrist[0], wrist[1] + 0.012, wrist[2] - 0.015], [0.2, 0, 0]);
    const dir = new THREE.Vector3(side * 0.5, -0.62, 0.95).normalize();
    const arm = capsuleMesh(0.058, 0.44, side > 0 ? sleeve : sleeveLight, { ink: outline, radialSegments: 10 });
    place(arm, [wrist[0] + dir.x * 0.28, wrist[1] + dir.y * 0.28, wrist[2] + dir.z * 0.28]);
    aimAlong(arm, dir);
    const cuff = torusMesh(0.063, 0.02, wrap, { ink: outline });
    place(cuff, [wrist[0] + dir.x * 0.075, wrist[1] + dir.y * 0.075, wrist[2] + dir.z * 0.075]);
    aim(cuff, dir);
    const bracer = torusMesh(0.064, 0.015, accentMat, { ink: outline });
    place(bracer, [wrist[0] + dir.x * 0.21, wrist[1] + dir.y * 0.21, wrist[2] + dir.z * 0.21]);
    aim(bracer, dir);
  }
}

// Builds an original first-person gun from primitives. Barrels point down -Z.
// The same builder is used for viewmodels and for physical loot pickups.
export function buildWeaponModel(weapon, options = {}) {
  const detail = options.detail || 'high';
  const group = new THREE.Group();
  const outline = detail === 'low' ? 1.065 : 1.05;
  const rc = rarityOf(weapon).color;
  const ec = elementOf(weapon).color;
  const isLegendary = weapon.rarity === 'legendary';
  const isEpic = weapon.rarity === 'epic' || isLegendary;

  const mBody = toonMaterial(0x3d3741);
  const mLight = toonMaterial(0x635965);
  const mDark = toonMaterial(0x211d27);
  const mMetal = toonMaterial(0x7d7272);
  const mAccent = isEpic
    ? toonMaterial(new THREE.Color(rc), { emissive: new THREE.Color(rc), emissiveIntensity: isLegendary ? 0.75 : 0.35 })
    : toonMaterial(new THREE.Color(rc));
  const mElement = toonMaterial(new THREE.Color(ec), { emissive: new THREE.Color(ec), emissiveIntensity: 0.65 });
  const mGlow = glowMaterial(new THREE.Color(weapon.element === 'none' ? rc : ec));

  function part(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, doInk = true, thick = outline) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (doInk) ink(m, thick);
    group.add(m);
    return m;
  }
  const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, doInk = true) => {
    const m = part(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz, doInk);
    if (detail === 'high') m.castShadow = false;
    return m;
  };
  const cyl = (r, len, mat, x, y, z, rx = Math.PI / 2, seg = 8, doInk = true) => {
    return part(new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z, rx, 0, 0, doInk);
  };

  let muzzlePos = new THREE.Vector3(0, 0.03, -0.6);

  if (weapon.type === 'pistol') {
    box(0.085, 0.085, 0.33, mBody, 0, 0.05, -0.13);
    box(0.07, 0.05, 0.24, mLight, 0, -0.012, -0.11);
    cyl(0.027, 0.32, mDark, 0, 0.052, -0.26);
    cyl(0.038, 0.065, mMetal, 0, 0.052, -0.41, Math.PI / 2, 8);
    box(0.07, 0.19, 0.095, mDark, 0, -0.135, 0.025, -0.22);
    box(0.074, 0.035, 0.11, mMetal, 0, -0.235, 0.045, -0.22);
    box(0.028, 0.022, 0.075, mDark, 0, -0.055, 0.01);
    box(0.012, 0.026, 0.034, mDark, 0, 0.105, -0.27);
    box(0.02, 0.02, 0.02, mGlow, 0, 0.105, -0.245);
    // Rarity side plates and element cell.
    box(0.008, 0.03, 0.12, mAccent, 0.046, 0.035, -0.16);
    box(0.008, 0.03, 0.12, mAccent, -0.046, 0.035, -0.16);
    box(0.072, 0.018, 0.032, mAccent, 0, 0.097, -0.07);
    cyl(0.018, 0.11, mElement, 0.054, -0.005, -0.09, 0, 8);
    muzzlePos.set(0, 0.052, -0.47);
    if (isLegendary) {
      box(0.1, 0.03, 0.05, mAccent, 0, 0.078, -0.36);
      box(0.02, 0.05, 0.02, mGlow, 0.048, 0.07, -0.03);
    }
  } else if (weapon.type === 'smg') {
    box(0.1, 0.145, 0.4, mBody, 0, 0.0, -0.14);
    box(0.085, 0.07, 0.3, mLight, 0, 0.07, -0.12);
    cyl(0.028, 0.24, mDark, 0, 0.022, -0.44);
    box(0.075, 0.08, 0.16, mLight, 0, 0.022, -0.34);
    cyl(0.043, 0.07, mMetal, 0, 0.022, -0.565, Math.PI / 2, 8);
    box(0.072, 0.1, 0.21, mDark, 0, -0.01, 0.14);
    box(0.08, 0.15, 0.035, mMetal, 0, -0.01, 0.255);
    box(0.062, 0.24, 0.1, mDark, 0, -0.165, -0.08, 0.15);
    box(0.068, 0.17, 0.085, mDark, 0, -0.12, 0.055, -0.26);
    box(0.026, 0.03, 0.08, mDark, 0, -0.06, 0.03);
    box(0.052, 0.14, 0.06, mLight, 0, -0.115, -0.295);
    box(0.042, 0.035, 0.2, mDark, 0, 0.12, -0.12);
    box(0.02, 0.028, 0.05, mGlow, 0, 0.12, -0.3);
    box(0.008, 0.035, 0.18, mAccent, 0.052, 0.028, -0.14);
    box(0.008, 0.035, 0.18, mAccent, -0.052, 0.028, -0.14);
    box(0.104, 0.022, 0.09, mAccent, 0, 0.07, -0.035);
    cyl(0.02, 0.16, mElement, -0.061, -0.01, -0.19, 0, 8);
    if (isLegendary) {
      box(0.03, 0.045, 0.2, mGlow, 0.058, 0.066, -0.26);
      box(0.03, 0.045, 0.2, mGlow, -0.058, 0.066, -0.26);
    }
    muzzlePos.set(0, 0.022, -0.61);
  } else if (weapon.type === 'shotgun') {
    box(0.13, 0.12, 0.3, mBody, 0, -0.005, -0.06);
    cyl(0.034, 0.78, mDark, 0.036, 0.044, -0.45);
    cyl(0.034, 0.78, mDark, -0.036, 0.044, -0.45);
    box(0.15, 0.035, 0.12, mLight, 0, 0.08, -0.34);
    for (let i = 0; i < 3; i++) box(0.018, 0.02, 0.11, mDark, -0.04 + i * 0.04, 0.103, -0.34);
    box(0.14, 0.095, 0.26, mLight, 0, -0.072, -0.36);
    for (let i = 0; i < 4; i++) box(0.15, 0.02, 0.02, mDark, 0, -0.068, -0.27 - i * 0.06);
    box(0.115, 0.14, 0.34, mDark, 0, -0.05, 0.255, 0.12);
    box(0.125, 0.16, 0.04, mMetal, 0, -0.07, 0.425, 0.12);
    box(0.085, 0.055, 0.16, mLight, 0, 0.045, 0.275, 0.12);
    box(0.07, 0.12, 0.09, mDark, 0, -0.09, 0.07, -0.15);
    box(0.03, 0.05, 0.07, mGlow, 0, 0.052, -0.79);
    box(0.008, 0.04, 0.24, mAccent, 0.067, -0.005, -0.08);
    box(0.008, 0.04, 0.24, mAccent, -0.067, -0.005, -0.08);
    box(0.06, 0.06, 0.06, mElement, 0.083, -0.035, 0.02);
    // Shells on the side.
    for (let i = 0; i < 3; i++) {
      part(new THREE.CylinderGeometry(0.017, 0.017, 0.07, 6), i === 0 ? mAccent : mElement, -0.073, 0.03, 0.0 - i * 0.045);
    }
    if (isLegendary) {
      box(0.16, 0.03, 0.06, mAccent, 0, 0.075, -0.68);
      box(0.16, 0.03, 0.06, mAccent, 0, 0.075, -0.58);
      part(new THREE.ConeGeometry(0.03, 0.09, 5), mGlow, 0, 0.035, -0.84, -Math.PI / 2);
    }
    muzzlePos.set(0, 0.044, -0.84);
  } else if (weapon.type === 'rifle') {
    box(0.092, 0.14, 0.44, mBody, 0, 0.0, -0.1);
    cyl(0.028, 0.44, mDark, 0, 0.026, -0.53);
    box(0.072, 0.074, 0.24, mLight, 0, 0.026, -0.38);
    for (let i = 0; i < 4; i++) box(0.08, 0.016, 0.02, mDark, 0, 0.065, -0.3 - i * 0.055);
    cyl(0.04, 0.075, mMetal, 0, 0.026, -0.745, Math.PI / 2, 8);
    box(0.088, 0.14, 0.27, mDark, 0, -0.025, 0.245);
    box(0.1, 0.16, 0.04, mMetal, 0, -0.045, 0.39);
    box(0.08, 0.05, 0.17, mLight, 0, 0.045, 0.255);
    box(0.066, 0.24, 0.12, mDark, 0, -0.16, -0.05, 0.24);
    box(0.06, 0.12, 0.1, mDark, 0, -0.235, -0.015, 0.06);
    box(0.068, 0.16, 0.085, mDark, 0, -0.125, 0.06, -0.26);
    box(0.026, 0.03, 0.08, mDark, 0, -0.06, 0.035);
    box(0.044, 0.03, 0.3, mDark, 0, 0.105, -0.1);
    box(0.06, 0.055, 0.12, mDark, 0, 0.145, -0.08);
    box(0.042, 0.035, 0.01, mGlow, 0, 0.145, 0.0);
    box(0.05, 0.04, 0.018, mMetal, 0, 0.145, -0.145);
    box(0.008, 0.036, 0.2, mAccent, 0.048, 0.005, -0.12);
    box(0.008, 0.036, 0.2, mAccent, -0.048, 0.005, -0.12);
    box(0.096, 0.022, 0.08, mAccent, 0, 0.068, -0.27);
    cyl(0.02, 0.15, mElement, -0.057, -0.005, -0.2, 0, 8);
    if (isLegendary) {
      box(0.03, 0.04, 0.16, mGlow, 0.05, 0.026, -0.42);
      box(0.03, 0.04, 0.16, mGlow, -0.05, 0.026, -0.42);
      part(new THREE.ConeGeometry(0.025, 0.08, 5), mAccent, 0, 0.075, -0.52, -Math.PI / 2);
    }
    muzzlePos.set(0, 0.026, -0.8);
  } else {
    // Sniper rifle.
    box(0.085, 0.13, 0.36, mBody, 0, 0.0, -0.08);
    cyl(0.021, 0.86, mDark, 0, 0.028, -0.66);
    box(0.085, 0.085, 0.2, mLight, 0, 0.028, -0.34);
    box(0.1, 0.065, 0.12, mMetal, 0, 0.028, -1.06);
    box(0.062, 0.062, 0.06, mGlow, 0, 0.028, -1.125);
    // Scope.
    cyl(0.052, 0.36, mDark, 0, 0.165, -0.06);
    cyl(0.062, 0.055, mMetal, 0, 0.165, -0.245);
    cyl(0.058, 0.05, mMetal, 0, 0.165, 0.125);
    const lens = part(new THREE.CylinderGeometry(0.046, 0.046, 0.012, 12), mGlow, 0, 0.165, 0.153, Math.PI / 2, 0, 0, false);
    lens.material = glowMaterial(new THREE.Color(ec));
    box(0.03, 0.06, 0.04, mDark, 0, 0.105, -0.16);
    box(0.03, 0.06, 0.04, mDark, 0, 0.105, 0.04);
    box(0.036, 0.025, 0.03, mAccent, 0, 0.222, -0.06);
    // Stock, grip, mag, bipod.
    box(0.082, 0.14, 0.36, mDark, 0, -0.035, 0.25);
    box(0.095, 0.165, 0.04, mMetal, 0, -0.05, 0.435);
    box(0.075, 0.055, 0.18, mLight, 0, 0.05, 0.27);
    box(0.066, 0.16, 0.085, mDark, 0, -0.125, 0.07, -0.25);
    box(0.026, 0.03, 0.08, mDark, 0, -0.06, 0.045);
    box(0.07, 0.105, 0.13, mDark, 0, -0.1, -0.14);
    cyl(0.013, 0.26, mMetal, 0.065, -0.05, -0.62, 0.55, 6);
    cyl(0.013, 0.26, mMetal, -0.065, -0.05, -0.62, -0.55, 6);
    box(0.008, 0.03, 0.2, mAccent, 0.044, 0.0, -0.1);
    box(0.008, 0.03, 0.2, mAccent, -0.044, 0.0, -0.1);
    box(0.09, 0.02, 0.07, mAccent, 0, 0.075, -0.36);
    cyl(0.018, 0.14, mElement, 0.05, -0.01, -0.14, 0, 8);
    if (isLegendary) {
      box(0.085, 0.03, 0.045, mGlow, 0, 0.165, -0.245);
      box(0.085, 0.03, 0.045, mGlow, 0, 0.165, 0.125);
      part(new THREE.ConeGeometry(0.022, 0.1, 4), mAccent, 0, 0.07, -0.96, -Math.PI / 2);
    }
    muzzlePos.set(0, 0.028, -1.16);
  }

  if (options.arms) addFirstPersonArms(group, weapon, mAccent, outline);

  const muzzle = new THREE.Object3D();
  muzzle.position.copy(muzzlePos);
  group.add(muzzle);

  group.userData.muzzle = muzzle;
  group.userData.type = weapon.type;
  group.userData.muzzlePos = muzzlePos;
  return group;
}

// Dispose only materials created for a thrown-away model. Geometries are small and infrequent.
export function disposeModel(group) {
  group.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.material && obj.material !== outlineMaterial) obj.material.dispose();
      if (obj.userData.outline) return;
    }
  });
}
