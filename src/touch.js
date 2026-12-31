// Touch controls for phones and tablets: a stick under the left thumb, drag to look on
// the right, and buttons for everything a keyboard would do.

const STICK_RADIUS = 56; // px of thumb travel for full speed
const SPRINT_AT = 1.35; // drag this far past full to sprint
const LOOK_SPEED = 0.0052; // radians per px of drag

// Pure so `npm run check` can test it: thumb offset in px to movement.
export function stickInput(dx, dy, radius = STICK_RADIUS) {
  const far = Math.hypot(dx, dy) / radius;
  if (far < 0.15) return { moveX: 0, moveY: 0, sprint: false };
  const scale = far > 1 ? 1 / far : 1;
  return { moveX: (dx / radius) * scale, moveY: (dy / radius) * scale, sprint: far >= SPRINT_AT && dy < 0 };
}

export function createTouch({ root, state, input, player, settings, lookScale, clamp, actions, available, ammo }) {
  const stick = root.querySelector('#touch-stick');
  const knob = stick.querySelector('i');
  const rounds = root.querySelector('#touch-ammo');
  const fingers = new Map(); // pointer id -> what that finger is doing
  let shown = false;

  function look(dx, dy) {
    const sens = LOOK_SPEED * settings.sensitivity * lookScale();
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

  root.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // no pretend mouse clicks after the touch
    if (state.mode !== 'playing') return;
    const button = e.target.closest('button[data-touch]');
    const f = { x: e.clientX, y: e.clientY, button };
    if (button) {
      const action = button.dataset.touch;
      button.classList.add('down');
      if (action === 'fire') { f.kind = 'fire'; fire(true); }
      else { f.kind = 'button'; actions[action]?.(); }
    } else if (e.clientX < window.innerWidth * 0.45 && ![...fingers.values()].some((o) => o.kind === 'stick')) {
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
    } else if (f.kind === 'look' || f.kind === 'fire') {
      // Dragging from the fire button aims while shooting.
      look(e.clientX - f.x, e.clientY - f.y);
      f.x = e.clientX;
      f.y = e.clientY;
    }
  });

  root.addEventListener('pointerup', (e) => release(e.pointerId));
  root.addEventListener('pointercancel', (e) => release(e.pointerId));
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', releaseAll);

  // Called each frame: the controls show only while playing.
  function update() {
    const show = state.mode === 'playing';
    if (show !== shown) {
      shown = show;
      root.classList.toggle('hidden', !show);
      if (!show) releaseAll();
    }
    if (!show) return;
    const left = String(ammo());
    if (rounds.textContent !== left) rounds.textContent = left;
    for (const button of root.querySelectorAll('button[data-when]')) {
      button.classList.toggle('hidden', !available[button.dataset.when]());
    }
  }

  return { update };
}
