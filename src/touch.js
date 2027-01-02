// Touch controls for phones and tablets: a stick under the left thumb (under the
// right thumb when left-handed), drag to look on the other side, and buttons for
// everything a keyboard would do.

const STICK_RADIUS = 56; // px of thumb travel for full speed
const SPRINT_AT = 1.35; // drag this far past full to sprint
const LOOK_SPEED = 0.005; // radians per px of a slow drag
const ASSIST_CONE = 0.14; // radians: how near the crosshair an enemy must be to be helped onto
const ASSIST_RATE = 3; // how fast the aim closes that gap, per second
const AUTO_KEY = 'dust-and-bone-auto-fire';

// Pure so `npm run check` can test it: thumb offset in px to movement.
export function stickInput(dx, dy, radius = STICK_RADIUS) {
  const far = Math.hypot(dx, dy) / radius;
  if (far < 0.15) return { moveX: 0, moveY: 0, sprint: false };
  const scale = far > 1 ? 1 / far : 1;
  return { moveX: (dx / radius) * scale, moveY: (dy / radius) * scale, sprint: far >= SPRINT_AT && dy < 0 };
}

// Which side of the screen starts the walking stick. Left-handed players get it on the right.
export function stickSide(clientX, width, leftHanded = false) {
  return leftHanded ? clientX > width * 0.55 : clientX < width * 0.45;
}

// Slow drags stay fine for aiming; quick flicks turn further.
export function dragGain(distance, ms) {
  const speed = distance / Math.max(8, ms); // px per ms
  return Math.min(1.8, Math.max(0.8, 0.8 + (speed - 0.25) * 0.8));
}

// One frame of aim assist: the yaw and pitch to add, given where the enemy is from the eye.
export function aimAssist(yaw, pitch, dx, dy, dz, dt) {
  const wantYaw = Math.atan2(-dx, -dz);
  const wantPitch = Math.atan2(dy, Math.hypot(dx, dz));
  const turn = Math.atan2(Math.sin(wantYaw - yaw), Math.cos(wantYaw - yaw));
  const tilt = wantPitch - pitch;
  if (Math.hypot(turn, tilt) > ASSIST_CONE) return null;
  const part = Math.min(1, ASSIST_RATE * dt);
  return { yaw: turn * part, pitch: tilt * part };
}

export function createTouch({ root, state, input, player, settings, lookScale, clamp, actions, available, ammo, onTarget, nearTargets, autoButton, leftHanded = () => false }) {
  const stick = root.querySelector('#touch-stick');
  const knob = stick.querySelector('i');
  const rounds = root.querySelector('#touch-ammo');
  const fingers = new Map(); // pointer id -> what that finger is doing
  let shown = false;
  let autoFiring = false;
  let auto = true;
  try { auto = localStorage.getItem(AUTO_KEY) !== 'off'; } catch (err) { /* storage blocked: stays on */ }

  function showAuto() {
    if (!autoButton) return;
    autoButton.classList.remove('hidden');
    autoButton.textContent = `AUTO FIRE: ${auto ? 'ON' : 'OFF'}`;
  }
  autoButton?.addEventListener('click', () => {
    auto = !auto;
    try { localStorage.setItem(AUTO_KEY, auto ? 'on' : 'off'); } catch (err) { /* not remembered */ }
    showAuto();
  });
  showAuto();

  const holding = (kind) => [...fingers.values()].some((f) => f.kind === kind);
  function stopAuto() {
    if (!autoFiring) return;
    autoFiring = false;
    if (!holding('fire')) input.fireHeld = false;
  }

  function look(dx, dy, ms) {
    // The view slows a little over an enemy, so it is easier to stay on them.
    const sens = LOOK_SPEED * dragGain(Math.hypot(dx, dy), ms) * (onTarget() ? 0.6 : 1) * settings.sensitivity * lookScale();
    player.yaw -= dx * sens;
    player.pitch = clamp(player.pitch - dy * sens * (settings.invertY ? -1 : 1), -1.48, 1.48);
  }

  function fire(down) {
    input.mouseFireHeld = down;
    input.fireHeld = down;
    if (down) input.fireJustPressed = true;
  }

  function release(id) {
    const f = fingers.get(id);
    if (!f) return;
    fingers.delete(id);
    f.button?.classList.remove('down');
    if (f.kind === 'stick') {
      input.touch = null;
      stick.classList.add('hidden');
    } else if (f.kind === 'fire') fire(false);
  }

  function releaseAll() {
    for (const id of [...fingers.keys()]) release(id);
  }

  // A button can open a screen under the finger, and lifting it then "clicks" whatever
  // landed there (the war map launched a mission this way). Swallow that one click.
  let ghostUntil = 0, ghostFinger = null;
  const liftGhost = (e) => { if (e.pointerId === ghostFinger) { ghostFinger = null; ghostUntil = performance.now() + 450; } };
  window.addEventListener('pointerup', liftGhost, true);
  window.addEventListener('pointercancel', liftGhost, true);
  window.addEventListener('click', (e) => {
    if (performance.now() < ghostUntil && !root.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  root.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // no pretend mouse clicks after the touch
    if (state.mode !== 'playing') return;
    const button = e.target.closest('button[data-touch]');
    const f = { x: e.clientX, y: e.clientY, at: e.timeStamp, button };
    if (button) {
      const action = button.dataset.touch;
      button.classList.add('down');
      if (action === 'fire') { f.kind = 'fire'; fire(true); }
      else {
        f.kind = 'button';
        actions[action]?.();
        if (state.mode !== 'playing') { ghostFinger = e.pointerId; ghostUntil = Infinity; }
      }
    } else if (stickSide(e.clientX, window.innerWidth, leftHanded()) && ![...fingers.values()].some((o) => o.kind === 'stick')) {
      f.kind = 'stick';
      stick.style.left = `${e.clientX}px`;
      stick.style.top = `${e.clientY}px`;
      knob.style.transform = '';
      stick.classList.remove('hidden');
    } else f.kind = 'look';
    fingers.set(e.pointerId, f);
    try { root.setPointerCapture(e.pointerId); } catch (err) { /* the finger already left */ }
  });

  root.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || state.mode !== 'playing') return;
    if (f.kind === 'stick') {
      const dx = e.clientX - f.x, dy = e.clientY - f.y;
      input.touch = stickInput(dx, dy);
      const reach = Math.min(1, STICK_RADIUS / (Math.hypot(dx, dy) || 1));
      knob.style.transform = `translate(${dx * reach}px, ${dy * reach}px)`;
    } else {
      // Any other finger aims, wherever it started: on fire, sights or another button.
      look(e.clientX - f.x, e.clientY - f.y, e.timeStamp - f.at);
      f.at = e.timeStamp;
      f.x = e.clientX;
      f.y = e.clientY;
    }
  });

  root.addEventListener('pointerup', (e) => release(e.pointerId));
  root.addEventListener('pointercancel', (e) => release(e.pointerId));
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', releaseAll);

  // Called each frame: the controls show only while playing, and only the useful ones.
  function update(dt) {
    const show = state.mode === 'playing';
    if (show !== shown) {
      shown = show;
      root.classList.toggle('hidden', !show);
      if (!show) { releaseAll(); stopAuto(); }
    }
    if (!show) return;
    const left = String(ammo());
    if (rounds.textContent !== left) rounds.textContent = left;
    for (const button of root.querySelectorAll('button[data-when]')) {
      // A button under a thumb stays until the thumb lifts.
      if (!button.classList.contains('down')) button.classList.toggle('hidden', !available[button.dataset.when]());
    }
    // Aim assist, only while a thumb is at work, so the view never moves by itself.
    if (fingers.size) {
      for (const t of nearTargets()) {
        const help = aimAssist(player.yaw, player.pitch, t.dx, t.dy, t.dz, dt);
        if (!help) continue;
        player.yaw += help.yaw;
        player.pitch = clamp(player.pitch + help.pitch, -1.48, 1.48);
        break;
      }
    }
    // Fire by itself while the crosshair is on an enemy.
    if (auto && !holding('fire') && onTarget()) {
      autoFiring = true;
      input.fireHeld = true;
      if (player.fireCooldown <= 0) input.fireJustPressed = true;
    } else stopAuto();
  }

  return { update };
}
