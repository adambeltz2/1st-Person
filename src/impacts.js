// What a hit looks like: the flinch, the way a body goes down, and the marks left behind.
// Looks only: nothing here changes damage, timing of attacks or drops.
import * as THREE from 'three';

const FALL = 0.42; // seconds to hit the ground
const LIE = 2.1; // when the body starts to sink
const GONE = 2.8;

// Where a body is in its death, `t` seconds in. Big ones (`slow` > 1) take longer to fall.
export function deathPose(t, slow = 1) {
  const s = t / slow;
  const k = Math.min(1, s / FALL);
  let tip = k * k; // gathers speed like a real fall
  if (s > FALL && s < FALL + 0.2) tip = 1 - Math.sin(((s - FALL) / 0.2) * Math.PI) * 0.09; // one bounce
  const sink = Math.min(1, Math.max(0, (s - LIE) / (GONE - LIE)));
  return { tip, sink, landed: s >= FALL, slide: 1 - (1 - Math.min(1, s / 0.55)) ** 2, done: s >= GONE };
}

// The tilt that topples a model toward `rel`, the way the blow was travelling measured from
// the way the model faces. Use with rotation order YXZ.
export function fallTilt(rel, angle) {
  return { x: Math.cos(rel) * angle, z: -Math.sin(rel) * angle };
}

function paint(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  draw(canvas.getContext('2d'));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const splatArt = () => paint((ctx) => {
  const blob = (x, y, r, a) => { ctx.fillStyle = `rgba(96, 8, 10, ${a})`; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  blob(32, 32, 13, 0.92);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, d = 9 + ((i * 7) % 19);
    blob(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 1.5 + (i % 4) * 1.4, 0.8);
  }
});

const holeArt = () => paint((ctx) => {
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(4, 2, 4, 1)');
  g.addColorStop(0.32, 'rgba(14, 8, 9, 0.95)');
  g.addColorStop(0.45, 'rgba(214, 176, 140, 0.8)'); // chipped stone, so it reads on a dark wall
  g.addColorStop(0.8, 'rgba(120, 88, 72, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = 'rgba(8, 4, 6, 0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.13;
    ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(32 + Math.cos(a) * (16 + (i % 3) * 5), 32 + Math.sin(a) * (16 + (i % 3) * 5)); ctx.stroke();
  }
});

// Two instanced sheets, so any number of marks costs two draw calls. The oldest is reused.
export function createMarks(scene) {
  const flat = new THREE.PlaneGeometry(1, 1);
  const sheet = (texture, max) => {
    const mesh = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    }), max);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
    let next = 0;
    return {
      mesh,
      add(matrix) {
        mesh.setMatrixAt(next, matrix);
        next = (next + 1) % max;
        mesh.count = Math.min(max, mesh.count + 1);
        mesh.instanceMatrix.needsUpdate = true;
      },
      clear() { next = 0; mesh.count = 0; },
    };
  };
  const splats = sheet(splatArt(), 90);
  const holes = sheet(holeArt(), 60);
  const dummy = new THREE.Object3D();
  const at = new THREE.Vector3();
  let height = 0;

  return {
    splat(x, z, size) {
      height = (height + 1) % 8; // overlapping splats must not share a depth
      dummy.position.set(x, 0.012 + height * 0.001, z);
      dummy.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      splats.add(dummy.matrix);
    },
    hole(point, normal) {
      dummy.position.copy(point).addScaledVector(normal, 0.015);
      dummy.lookAt(at.copy(dummy.position).add(normal));
      dummy.rotateZ(Math.random() * Math.PI * 2);
      dummy.scale.setScalar(0.28 + Math.random() * 0.14);
      dummy.updateMatrix();
      holes.add(dummy.matrix);
    },
    clear() { splats.clear(); holes.clear(); },
    count: () => ({ splats: splats.mesh.count, holes: holes.mesh.count }),
  };
}
