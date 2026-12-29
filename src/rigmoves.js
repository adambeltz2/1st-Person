// How the Crusher fights. It circles the flats while the Mother throws fire, stops
// and revs with a lane painted on the ground, then rams down that lane. Hitting rock
// stuns it. Breaking the wheels (their own health bar) leaves it crawling, with the
// armour shaken loose.
import * as THREE from 'three';

const CIRCLE_RADIUS = 15;
const CHARGE_SPEED = 16;
const REV_SECONDS = 1.3;
const CHARGE_SECONDS = 2.2;
const STALL_SECONDS = 3;
const LANE = 26;
export const ARMOUR = 0.35; // share of a shot that gets through the plating

const turnTo = (from, to, most) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-most, Math.min(most, d));
};

export function createRigMoves({ state, player, audio, sparks, dust, damagePlayer, resolveEnemyCircle, resolvePlayer, showBanner, addShake, fan }) {
  function setup(e) {
    const room = state.layout?.rooms?.[0];
    e.rig = {
      cx: room ? room.cx : e.x, cz: room ? room.cz : e.z, mode: 'circle', t: 4,
      heading: e.group.rotation.y, dir: Math.random() < 0.5 ? -1 : 1, speed: 0, bump: 0,
    };
  }

  // The painted lane the Crusher is about to drive down.
  function lane(e) {
    if (e.warn) return e.warn;
    const geo = new THREE.PlaneGeometry(e.radius * 2, LANE);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, LANE / 2 + 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff5a1e, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
    e.warn = new THREE.Mesh(geo, mat);
    e.warn.position.y = 0.06;
    e.group.add(e.warn);
    return e.warn;
  }

  // Returns how far the rig really moved, so a wall or a crag can stop it.
  function drive(e, speed, dt) {
    const x = e.x, z = e.z;
    e.x += Math.sin(e.rig.heading) * speed * dt;
    e.z += Math.cos(e.rig.heading) * speed * dt;
    resolveEnemyCircle(e, e.radius);
    return Math.hypot(e.x - x, e.z - z);
  }

  function ram(e, damage) {
    const dx = player.pos.x - e.x, dz = player.pos.z - e.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const reach = e.radius + 0.6;
    if (d >= reach || player.pos.y > 2) return;
    // Shove the player clear, then make it hurt (once per pass).
    player.pos.x = e.x + (dx / d) * reach;
    player.pos.z = e.z + (dz / d) * reach;
    resolvePlayer(player.pos);
    if (e.rig.bump > 0) return;
    e.rig.bump = 1.2;
    addShake(0.5);
    damagePlayer(damage * e.dmgMul, e.x, e.z);
  }

  function update(e, dt, { dist, slowMul }) {
    const r = e.rig;
    const crippled = e.preacher && e.preacher.hp <= 0;
    const slow = slowMul * (crippled ? 0.4 : 1);
    r.t -= dt;
    r.bump -= dt;
    if (e.warn) e.warn.material.opacity = 0;
    const toPlayer = Math.atan2(player.pos.x - e.x, player.pos.z - e.z);
    let attackType = null;

    if (r.mode === 'circle') {
      // Head along the ring, bending back toward it when pushed off.
      const out = Math.atan2(e.x - r.cx, e.z - r.cz);
      const off = Math.hypot(e.x - r.cx, e.z - r.cz) - CIRCLE_RADIUS;
      const want = out + r.dir * (Math.PI / 2 + Math.max(-1.1, Math.min(1.1, off * 0.18)));
      r.heading = turnTo(r.heading, want, 1.8 * dt);
      r.speed = e.speed * slow;
      if (drive(e, r.speed, dt) < r.speed * dt * 0.3) r.dir *= -1; // blocked: go the other way
      ram(e, 12);
      if (e.attackCooldown <= 0 && e.hasLOS && dist < 40) {
        fan(e);
        e.attackCooldown = (crippled ? 1.7 : 3) * (e.enraged ? 0.75 : 1) * (e.cooldownMul || 1);
      }
      if (r.t <= 0 && !crippled && e.hasLOS && dist > 6) {
        r.mode = 'rev';
        r.t = REV_SECONDS;
        audio.bossRoar();
        if (!state.ramHintShown) {
          state.ramHintShown = true;
          showBanner('IT IS REVVING', 'GET OUT OF THE LANE', 'Bait it into a rock to stun it.', 1900, true);
        }
      }
    } else if (r.mode === 'rev') {
      attackType = 'rev';
      r.speed = 0;
      // It stops aiming just before it goes, so there is time to step aside.
      if (r.t > 0.35) r.heading = turnTo(r.heading, toPlayer, 2.6 * dt);
      lane(e).material.opacity = 0.14 + 0.36 * (1 - r.t / REV_SECONDS);
      if (r.t <= 0) { r.mode = 'charge'; r.t = CHARGE_SECONDS; }
    } else if (r.mode === 'charge') {
      attackType = 'charge';
      r.speed = CHARGE_SPEED * slow;
      const moved = drive(e, r.speed, dt);
      dust.burst(new THREE.Vector3(e.x, 0.2, e.z), '#aaa4b4', 4, { speedMin: 0.8, speedMax: 2.6, lifeMin: 0.4, lifeMax: 0.8, gravity: 0, up: 0.6 });
      ram(e, 24);
      if (moved < r.speed * dt * 0.5) {
        r.mode = 'stall';
        e.charge = { phase: 'stall' }; // a stunned champion takes half again as much
        r.t = STALL_SECONDS;
        audio.slam();
        addShake(0.7);
        const nose = new THREE.Vector3(e.x + Math.sin(r.heading) * e.radius, 1.4, e.z + Math.cos(r.heading) * e.radius);
        sparks.burst(nose, '#ffd9a6', 46, { speedMin: 3, speedMax: 11, lifeMin: 0.3, lifeMax: 0.8, gravity: -8 });
        showBanner('IT IS STUCK', 'HIT IT NOW', 'It takes more damage while stunned.', 1500, true);
      } else if (r.t <= 0) {
        r.mode = 'circle';
        r.t = e.enraged ? 4 : 6;
      }
    } else {
      attackType = 'stall';
      r.speed = 0;
      if (r.t <= 0) {
        e.charge = null;
        r.mode = 'circle';
        r.t = e.enraged ? 4 : 6;
      }
    }
    e.group.rotation.y = r.heading;
    return { moveX: 0, moveZ: 0, moveSpeed: 0, attackT: null, attackType };
  }

  // The wheels have just given out.
  function wheelsBroken(e) {
    e.charge = null;
    e.rig.mode = 'circle';
    showBanner('THE WHEELS ARE BROKEN', 'SHE IS STRANDED', 'The plating is loose. Hit it anywhere.', 2200, true);
    audio.bossRoar();
    addShake(0.6);
    for (const side of [-1, 1]) sparks.burst(new THREE.Vector3(e.x + side * 1.6, 1, e.z), '#ffb060', 30, { speedMin: 3, speedMax: 9, lifeMin: 0.4, lifeMax: 0.9, gravity: -6 });
  }

  return { setup, update, wheelsBroken };
}
