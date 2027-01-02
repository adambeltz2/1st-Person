// The Ash Wyrm: a dragon of bone and old iron. This file builds it, moves its body and
// says how it fights. It starts on the ground (bite, tail sweep), takes wing and breathes
// lines of fire that rocks can stop, and fights on foot again once its wings are shot out
// or it is badly hurt. Faces +Z.
import * as THREE from 'three';

export const TAKE_OFF_AT = 0.66; // share of health
export const LAND_AT = 0.3;
export const FLY_HEIGHT = 6;
export const TAIL_RADIUS = 8.5;
export const BITE_RANGE = 7.5;
export const LANE_LENGTH = 30;
export const LANE_HALF = 1.7;
const INHALE_SECONDS = 1.3;
const BURN_SECONDS = 1.1;
const CRASH_SECONDS = 3.5;
const CIRCLE_RADIUS = 14;

// How far fire gets down a lane before a rock stops it.
export function laneReach(x, z, heading, rocks, length = LANE_LENGTH) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  let reach = length;
  for (const r of rocks) {
    const along = (r.x - x) * fx + (r.z - z) * fz;
    const side = (r.x - x) * fz - (r.z - z) * fx;
    if (along > 2 && Math.abs(side) < r.r) reach = Math.min(reach, along);
  }
  return reach;
}

export function inLane(px, pz, x, z, heading, reach) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const along = (px - x) * fx + (pz - z) * fz;
  return along > 1 && along < reach && Math.abs((px - x) * fz - (pz - z) * fx) < LANE_HALF;
}

// Whether it should be in the air: once hurt enough, while it still has wings and strength.
export const wantsAir = (share, wings) => wings && share <= TAKE_OFF_AT && share > LAND_AT;

// --- The body ------------------------------------------------------------------
export function buildWyrm(k, group, parts) {
  const hide = k.toon(0x6d3b30), plate = k.toon(0x4a3a44), bone = k.toon(0xe8d9b4), iron = k.toon(0x77707f);
  const membrane = k.toon(0xa8412c, { side: THREE.DoubleSide });
  const eye = k.ember(0xffb020), glow = k.ember(0xff6a1a);
  const ink = { ink: 1.035 };

  const body = k.pivot(group, 0, 2.1, 0);
  parts.body = body;
  parts.bodyBaseY = 2.1;
  k.SPH(body, 1.15, hide, [0, 0, 0], { ...ink, scale: [1, 0.92, 1.55] });
  k.SPH(body, 0.95, hide, [0, 0.12, 1.05], ink);
  k.SPH(body, 0.5, glow, [0, -0.35, 1.55], { ink: false, scale: [1, 1, 0.5] }); // the furnace in its chest
  for (let i = 0; i < 4; i++) k.TOR(body, 0.62 - i * 0.04, 0.09, iron, [0, -0.35, 0.9 - i * 0.55], { ...ink, rot: [0, 0, Math.PI] });
  for (let i = 0; i < 7; i++) k.CONE(body, 0.16, 0.7 - Math.abs(i - 2) * 0.07, bone, [0, 1.05 - Math.max(0, i - 3) * 0.12, 1.2 - i * 0.46], { ...ink, rot: [-0.35, 0, 0] });

  // Legs: a haunch, a shin and three claws.
  for (const side of [-1, 1]) {
    for (const [z, name] of [[0.95, 'arm'], [-1.05, 'leg']]) {
      const leg = k.pivot(body, side * 0.95, -0.25, z);
      k.CAP(leg, 0.34, 0.65, hide, [side * 0.15, -0.35, 0], { ...ink, rot: [0, 0, side * 0.35] });
      k.CAP(leg, 0.22, 0.75, plate, [side * 0.3, -1.15, 0.12], { ...ink, rot: [-0.25, 0, 0] });
      k.RB(leg, 0.55, 0.22, 0.7, 0.08, plate, [side * 0.3, -1.72, 0.32], ink);
      for (const x of [-0.18, 0, 0.18]) k.CONE(leg, 0.07, 0.34, bone, [side * 0.3 + x, -1.75, 0.78], { ...ink, rot: [Math.PI / 2, 0, 0] });
      parts[`${name}${side < 0 ? 'L' : 'R'}`] = leg;
    }
  }

  // Neck and head, each on its own hinge so the bite and the breath read.
  const neck = k.pivot(body, 0, 0.25, 1.75);
  parts.neck = neck;
  for (let i = 0; i < 4; i++) {
    k.SPH(neck, 0.55 - i * 0.07, hide, [0, i * 0.2, i * 0.46], ink);
    k.CONE(neck, 0.1, 0.42, bone, [0, i * 0.2 + 0.52 - i * 0.05, i * 0.46 - 0.12], { ...ink, rot: [-0.6, 0, 0] });
  }
  const head = k.pivot(neck, 0, 0.8, 1.85);
  parts.head = head;
  k.RB(head, 0.85, 0.6, 0.9, 0.2, bone, [0, 0.08, 0.1], ink);
  k.RB(head, 0.55, 0.34, 0.85, 0.12, bone, [0, 0.02, 0.85], ink);
  for (const side of [-1, 1]) {
    k.SPH(head, 0.12, eye, [side * 0.33, 0.22, 0.52], { ink: false });
    k.TUBE(head, [[side * 0.3, 0.35, -0.15], [side * 0.62, 0.72, -0.55], [side * 0.6, 0.72, -1.15]], 0.11, iron, [0, 0, 0], ink);
    for (let i = 0; i < 4; i++) k.CONE(head, 0.05, 0.2, bone, [side * 0.22, -0.2, 0.55 + i * 0.2], { ink: 1.08, rot: [Math.PI, 0, 0] });
  }
  const jaw = k.pivot(head, 0, -0.22, 0.05);
  parts.jaw = jaw;
  k.RB(jaw, 0.5, 0.2, 1.2, 0.08, plate, [0, -0.08, 0.65], ink);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) k.CONE(jaw, 0.05, 0.22, bone, [side * 0.18, 0.1, 0.7 + i * 0.2], { ink: 1.08 });
  k.SPH(jaw, 0.14, glow, [0, 0.02, 0.35], { ink: false });

  // Tail, ending in an iron blade.
  const tail = k.pivot(body, 0, 0, -1.6);
  parts.tail = tail;
  for (let i = 0; i < 8; i++) {
    const r = 0.58 - i * 0.062;
    k.SPH(tail, r, hide, [0, -i * 0.13, -i * 0.5 - 0.2], ink);
    k.CONE(tail, r * 0.22, r * 0.9, bone, [0, -i * 0.13 + r, -i * 0.5 - 0.2], { ...ink, rot: [-0.5, 0, 0] });
  }
  k.CONE(tail, 0.45, 1.0, iron, [0, -1.0, -4.45], { ...ink, rot: [-Math.PI / 2, 0, 0], scale: [1, 1, 0.3] });

  // Wings: bone fingers with torn hide between them. Shots here hit the wings' own health.
  for (const side of [-1, 1]) {
    const wing = k.pivot(body, side * 0.75, 0.7, 0.35);
    const tips = [[4.6, 1.5, 0.5], [4.9, 0.4, -0.9], [3.7, -0.2, -1.9], [1.9, -0.35, -2.2]];
    const elbow = [1.9, 1.25, 0.25];
    const at = ([x, y, z]) => [x * side, y, z];
    k.TUBE(wing, [[0, 0, 0], at(elbow)], 0.17, bone, [0, 0, 0], ink);
    for (const tip of tips) k.TUBE(wing, [at(elbow), at(tip)], 0.08, bone, [0, 0, 0], ink);
    k.CONE(wing, 0.1, 0.5, iron, at([elbow[0], elbow[1] + 0.35, elbow[2]]), ink);
    const points = [[0, 0, 0], elbow, ...tips, [0.1, -0.3, -1.4]];
    const verts = [];
    for (let i = 1; i < points.length - 1; i++) verts.push(...at(points[0]), ...at(points[i]), ...at(points[i + 1]));
    const skin = new THREE.BufferGeometry();
    skin.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    skin.computeVertexNormals();
    const sail = new THREE.Mesh(skin, membrane);
    sail.castShadow = true;
    wing.add(sail);
    wing.traverse((o) => { if (o.isMesh) o.userData.preacher = true; });
    parts[side < 0 ? 'wingL' : 'wingR'] = wing;
  }
}

// --- How the body moves ----------------------------------------------------------
const ease = (obj, key, to, rate, dt) => { obj[key] += (to - obj[key]) * (1 - Math.exp(-rate * dt)); };

export function animateWyrm(model, dt, time, opts) {
  const p = model.parts;
  const air = Math.min(1, (opts.alt || 0) / FLY_HEIGHT);
  const move = Math.min(1, opts.move || 0) * (1 - air);
  const gait = (opts.stride || 0) * 1.6;
  const type = opts.attackType;
  const t = opts.attackT ?? 0;
  p.body.position.y = p.bodyBaseY + (opts.alt || 0) + Math.sin(time * (air > 0.5 ? 3.2 : 1.4)) * (air > 0.5 ? 0.35 : 0.05) + Math.abs(Math.sin(gait)) * 0.09 * move;
  ease(p.body.rotation, 'x', type === 'inhale' ? -0.22 : air * 0.18, 5, dt);
  p.body.rotation.z = Math.sin(time * 48) * 0.06 * (opts.stagger || 0) + (type === 'stall' ? 0.22 : 0);
  // Opposite legs step together; in the air they hang.
  for (const [name, at] of [['armL', 0], ['legR', 0], ['armR', Math.PI], ['legL', Math.PI]]) {
    ease(p[name].rotation, 'x', Math.sin(gait + at) * 0.55 * move + air * 0.8, 14, dt);
  }
  // The neck rears back to inhale, drives forward to bite and to breathe.
  const neck = type === 'inhale' ? -0.55 : type === 'burn' ? 0.3 : type === 'bite' ? (t < 0.6 ? -0.6 * (t / 0.6) : 0.75) : type === 'stall' ? 0.7 : Math.sin(time * 1.3) * 0.07;
  ease(p.neck.rotation, 'x', neck, type === 'bite' ? 18 : 7, dt);
  ease(p.neck.rotation, 'y', type ? 0 : Math.sin(time * 0.8) * 0.18, 5, dt);
  const gape = type === 'burn' || type === 'bite' ? 0.65 : type === 'inhale' ? 0.35 : 0.06 + Math.max(0, Math.sin(time * 1.1)) * 0.06;
  ease(p.jaw.rotation, 'x', gape, 12, dt);
  // The tail drifts, and whips round for the sweep.
  const whip = type === 'tail' ? (t < 0.6 ? -1.1 * (t / 0.6) : 2.4 * ((t - 0.6) / 0.4) - 1.1) : Math.sin(time * 1.5 + gait * 0.5) * 0.28;
  ease(p.tail.rotation, 'y', whip, type === 'tail' ? 20 : 6, dt);
  const beat = air > 0.15 ? Math.sin(time * 6.4) * 0.6 : type === 'stall' ? -0.5 : -0.28 + Math.sin(time * 1.4) * 0.05;
  for (const [name, side] of [['wingL', -1], ['wingR', 1]]) {
    ease(p[name].rotation, 'z', side * beat, 14, dt);
    ease(p[name].rotation, 'y', side * (air > 0.15 || opts.wingsGone ? 0 : 0.7), 6, dt); // folded on foot
    if (opts.wingsGone) p[name].rotation.z = -side * 0.55; // hanging useless
  }
}

// --- How it fights ---------------------------------------------------------------
const turnTo = (from, to, most) => from + Math.max(-most, Math.min(most, Math.atan2(Math.sin(to - from), Math.cos(to - from))));

export function createWyrmMoves({ state, player, audio, sparks, dust, damagePlayer, resolveEnemyCircle, showBanner, addShake, rocks }) {
  function setup(e) {
    const room = state.layout?.rooms?.[0];
    e.y = 0;
    e.wyrm = { mode: 'fight', t: 2.5, alt: 0, tick: 0, dir: Math.random() < 0.5 ? -1 : 1, cx: room ? room.cx : e.x, cz: room ? room.cz : e.z, heading: e.group.rotation.y, reach: 0 };
  }

  function mark(e, name, make) {
    if (!e[name]) {
      const geo = make();
      geo.rotateX(-Math.PI / 2);
      e[name] = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff5a1e, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      e[name].position.y = 0.07;
      e[name].raycast = () => {};
      e.group.add(e[name]);
    }
    return e[name];
  }
  const laneMark = (e) => mark(e, 'warn', () => new THREE.PlaneGeometry(LANE_HALF * 2, 1).translate(0, -0.5, 0));
  const tailMark = (e) => mark(e, 'ring', () => new THREE.RingGeometry(1.6 / e.baseScale, TAIL_RADIUS / e.baseScale, 48));

  function paint(e, opacity, colour) {
    const lane = laneMark(e);
    e.wyrm.reach = laneReach(e.x, e.z, e.wyrm.heading, rocks());
    // The marks are children of the scaled body, so they are sized back to true metres.
    lane.scale.set(1 / e.baseScale, 1, e.wyrm.reach / e.baseScale);
    lane.material.color.setHex(colour);
    lane.material.opacity = opacity;
  }

  function burn(e, dt) {
    const w = e.wyrm;
    paint(e, 0.45 + Math.random() * 0.25, 0xffa022);
    const fx = Math.sin(w.heading), fz = Math.cos(w.heading);
    for (let i = 0; i < 3; i++) {
      const d = 2 + Math.random() * Math.max(0, w.reach - 2);
      sparks.burst(new THREE.Vector3(e.x + fx * d, 0.4 + Math.random() * 0.9, e.z + fz * d), i ? '#ff8a24' : '#ffd060', 4, { speedMin: 0.5, speedMax: 3, lifeMin: 0.2, lifeMax: 0.6, gravity: 3 });
    }
    w.tick -= dt;
    if (w.tick <= 0 && inLane(player.pos.x, player.pos.z, e.x, e.z, w.heading, w.reach)) {
      w.tick = 0.3;
      damagePlayer(8 * e.dmgMul, e.x, e.z);
    }
  }

  const start = (w, mode, t) => { w.mode = mode; w.t = t; w.length = t; w.hit = false; };

  function update(e, dt, { dist, slowMul }) {
    const w = e.wyrm;
    const wings = !!e.preacher && e.preacher.hp > 0;
    const share = e.hp / e.maxHp;
    const toPlayer = Math.atan2(player.pos.x - e.x, player.pos.z - e.z);
    const angry = !wings || share <= LAND_AT;
    const air = wantsAir(share, wings);
    let move = 0, ax = 0, az = 0, attackType = null, attackT = null;
    w.t -= dt;
    e.enraged = angry;
    if (e.warn) e.warn.material.opacity = 0;
    if (e.ring) e.ring.material.opacity = 0;

    if (air && !w.flying && w.mode === 'fight') {
      w.flying = true;
      audio.bossRoar();
      addShake(0.5);
      showBanner('IT TAKES WING', 'GET BEHIND A ROCK', 'Rocks stop its fire. Shoot its wings to bring it down.', 2600, true);
      w.t = 1.6;
    } else if (!air && w.flying && w.mode !== 'stall') {
      w.flying = false;
    }
    w.alt += ((w.flying ? FLY_HEIGHT : 0) - w.alt) * (1 - Math.exp(-2.2 * dt));
    e.y = w.alt;
    const progress = w.length ? 1 - Math.max(0, w.t) / w.length : 0;

    if (w.mode === 'stall') {
      attackType = 'stall';
      if (w.t <= 0) { e.charge = null; start(w, 'fight', 0.6); audio.bossRoar(); }
    } else if (w.mode === 'inhale') {
      attackType = 'inhale';
      if (w.t > 0.4) w.heading = turnTo(w.heading, toPlayer, 2.4 * dt); // it stops aiming just before
      paint(e, 0.12 + 0.35 * progress, 0xff5a1e);
      if (w.t <= 0) { start(w, 'burn', BURN_SECONDS); w.tick = 0; audio.bossRoar(); addShake(0.35); }
    } else if (w.mode === 'burn') {
      attackType = 'burn';
      burn(e, dt);
      if (w.t <= 0) start(w, 'fight', w.flying ? 1.8 : angry ? 1 : 2);
    } else if (w.mode === 'bite') {
      attackType = 'bite';
      attackT = progress;
      if (progress < 0.5) w.heading = turnTo(w.heading, toPlayer, 3 * dt);
      if (!w.hit && progress >= 0.65) {
        w.hit = true;
        const off = Math.abs(Math.atan2(Math.sin(toPlayer - w.heading), Math.cos(toPlayer - w.heading)));
        audio.slam();
        if (dist < BITE_RANGE && off < 0.8) damagePlayer(e.info.damage * 1.3 * e.dmgMul, e.x, e.z);
      }
      if (w.t <= 0) start(w, 'fight', angry ? 0.7 : 1.4);
    } else if (w.mode === 'tail') {
      attackType = 'tail';
      attackT = progress;
      if (!w.hit) tailMark(e).material.opacity = 0.1 + 0.4 * Math.min(1, progress / 0.65);
      if (!w.hit && progress >= 0.65) {
        w.hit = true;
        audio.slam();
        addShake(0.5);
        dust.burst(new THREE.Vector3(e.x, 0.3, e.z), '#aaa4b4', 30, { speedMin: 3, speedMax: 9, lifeMin: 0.4, lifeMax: 0.8, gravity: 0, up: 0.5 });
        if (dist < TAIL_RADIUS && player.pos.y < 0.45) damagePlayer(e.info.damage * e.dmgMul, e.x, e.z);
      }
      if (w.t <= 0) start(w, 'fight', angry ? 0.8 : 1.6);
    } else if (w.flying) {
      // Circle high up, then stop and breathe.
      const out = Math.atan2(e.x - w.cx, e.z - w.cz);
      const off = Math.hypot(e.x - w.cx, e.z - w.cz) - CIRCLE_RADIUS;
      const along = out + w.dir * (Math.PI / 2 + Math.max(-1.1, Math.min(1.1, off * 0.18)));
      w.heading = turnTo(w.heading, along, 2.2 * dt);
      ax = Math.sin(w.heading) * 7 * slowMul;
      az = Math.cos(w.heading) * 7 * slowMul;
      move = 1;
      if (w.t <= 0 && w.alt > FLY_HEIGHT * 0.8) { start(w, 'inhale', INHALE_SECONDS); w.dir *= -1; }
    } else {
      w.heading = turnTo(w.heading, toPlayer, 2 * dt);
      const front = Math.cos(toPlayer - w.heading) > 0.6;
      if (dist > 6) {
        const pace = e.speed * slowMul * (angry ? 1.35 : 1);
        ax = Math.sin(toPlayer) * pace;
        az = Math.cos(toPlayer) * pace;
        move = 1;
      }
      if (w.t <= 0) {
        if (dist < BITE_RANGE && front) start(w, 'bite', 1);
        else if (dist < TAIL_RADIUS) start(w, 'tail', 1.2);
        else if (e.hasLOS) start(w, 'inhale', INHALE_SECONDS);
      }
    }

    // A stunned champion takes half again as much; `charge` is how damage knows.
    if (ax || az) {
      e.x += ax * dt;
      e.z += az * dt;
      if (w.alt < 2) resolveEnemyCircle(e, e.radius);
    } else if (w.alt < 2 && w.mode === 'fight') resolveEnemyCircle(e, e.radius);
    e.group.rotation.y = w.heading;
    return { moveX: 0, moveZ: 0, moveSpeed: 0, attackT, attackType, move };
  }

  // Both wings are gone: it falls out of the sky, if it was up there, and lies stunned.
  function wingsBroken(e) {
    const w = e.wyrm;
    const up = w.flying;
    w.flying = false;
    start(w, 'stall', CRASH_SECONDS);
    e.charge = { phase: 'stall' };
    showBanner('ITS WINGS ARE BROKEN', up ? 'IT FALLS' : 'IT CANNOT FLY', 'It is stunned. Hit it now.', 2400, true);
    audio.bossRoar();
    audio.slam();
    addShake(0.8);
    sparks.burst(new THREE.Vector3(e.x, 2 + w.alt, e.z), '#ffb060', 50, { speedMin: 3, speedMax: 11, lifeMin: 0.4, lifeMax: 1, gravity: -8 });
  }

  return { setup, update, wingsBroken };
}
