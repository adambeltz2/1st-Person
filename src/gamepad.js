// Gamepad input for DUST & BONE. Standard-mapping pads (Xbox, PlayStation, 8BitDo, etc.)
// report the same button numbers. This module has no DOM dependency, so `npm run check` can test it.

export const PAD_BUTTONS = {
  A: 0, B: 1, X: 2, Y: 3,
  LB: 4, RB: 5, LT: 6, RT: 7,
  BACK: 8, START: 9, L3: 10, R3: 11,
  UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
};

// Actions whose controller buttons can be changed on the pause screen. A and B stay
// as pick and go back in menus; the sticks, triggers, D-pad and Y stay fixed.
export const PAD_ACTIONS = [
  { id: 'jump', label: 'Jump', def: PAD_BUTTONS.A },
  { id: 'reload', label: 'Reload', def: PAD_BUTTONS.X },
  { id: 'interact', label: 'Take loot / use', def: PAD_BUTTONS.B },
  { id: 'melee', label: 'Melee strike', def: PAD_BUTTONS.LB },
  { id: 'bomb', label: 'Throw a bomb', def: PAD_BUTTONS.RB },
  { id: 'relic', label: 'Use sigil power', def: PAD_BUTTONS.DOWN },
  { id: 'dash', label: 'Use boot dash', def: PAD_BUTTONS.UP },
  { id: 'aim', label: 'Sights on or off', def: PAD_BUTTONS.R3 },
  { id: 'arsenal', label: 'Field Arsenal', def: PAD_BUTTONS.BACK },
  { id: 'pause', label: 'Pause', def: PAD_BUTTONS.START },
];
export const DEFAULT_PAD_BINDINGS = Object.freeze(Object.fromEntries(PAD_ACTIONS.map((a) => [a.id, a.def])));
// B is the button that goes back and cancels a button change.
export const PAD_CANCEL_BUTTON = PAD_BUTTONS.B;
const PAD_BUTTON_LABELS = {
  0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT',
  8: 'VIEW', 9: 'START', 10: 'L3', 11: 'R3', 12: 'UP', 13: 'DOWN', 14: 'LEFT', 15: 'RIGHT',
};

export function isPadButton(value) {
  return Number.isInteger(value) && value >= 0 && value <= 15;
}

export function padButtonLabel(index) {
  return PAD_BUTTON_LABELS[index] || '?';
}

// Turn any stored buttons into a complete set with one button per action.
export function normalizePadBindings(raw) {
  const out = { ...DEFAULT_PAD_BINDINGS };
  if (!raw || typeof raw !== 'object') return out;
  for (const { id } of PAD_ACTIONS) {
    const button = raw[id];
    if (!isPadButton(button) || out[id] === button) continue;
    const other = PAD_ACTIONS.find((a) => a.id !== id && out[a.id] === button);
    if (other) out[other.id] = out[id];
    out[id] = button;
  }
  return out;
}

// Give one action a new controller button. If another action holds that button, the two swap.
export function setPadBinding(bindings, action, button) {
  const next = normalizePadBindings(bindings);
  if (!Object.prototype.hasOwnProperty.call(DEFAULT_PAD_BINDINGS, action)) return next;
  if (!isPadButton(button) || next[action] === button) return next;
  const other = PAD_ACTIONS.find((a) => a.id !== action && next[a.id] === button);
  if (other) next[other.id] = next[action];
  next[action] = button;
  return next;
}

function padBinding(bindings, action) {
  const button = bindings && typeof bindings === 'object' ? bindings[action] : undefined;
  return isPadButton(button) ? button : DEFAULT_PAD_BINDINGS[action];
}

// Phones and tablets: a coarse touch pointer and no mouse, trackpad or hover anywhere.
// `match` mirrors window.matchMedia, so checks can pass a stand-in.
export function touchOnlyDevice(match) {
  return !!match('(pointer: coarse)') && !match('(any-pointer: fine)') && !match('(hover: hover)');
}

export function applyDeadzone(value, deadzone = 0.18) {
  const v = Number(value) || 0;
  const a = Math.abs(v);
  if (a <= deadzone) return 0;
  return Math.sign(v) * Math.min(1, (a - deadzone) / (1 - deadzone));
}

// Aim curve: fine near the centre, fast at the rim.
function aimCurve(v, curve = 0.38) {
  return v * (1 - curve) + v * v * v * curve;
}

function buttonValue(buttons, i) {
  const b = buttons && buttons[i];
  if (b === undefined || b === null) return 0;
  if (typeof b === 'number') return b;
  if (typeof b.value === 'number') return b.value;
  return b.pressed ? 1 : 0;
}

// Haptic feedback for gamepad play. Browsers without a vibration actuator are ignored.
const VIBRATION = {
  shoot: { duration: 45, strong: 0.12, weak: 0.22 },
  hit: { duration: 70, strong: 0.32, weak: 0.3 },
  kill: { duration: 110, strong: 0.5, weak: 0.4 },
  hurt: { duration: 180, strong: 0.8, weak: 0.5 },
};
const lastVibration = {};
export function vibratePad(pad, settings, kind = 'hit') {
  if (!settings || !settings.vibration || !pad) return false;
  const actuator = pad.vibrationActuator;
  if (!actuator || typeof actuator.playEffect !== 'function') return false;
  const spec = VIBRATION[kind] || VIBRATION.hit;
  const now = Date.now();
  if (now - (lastVibration[kind] || 0) < 70) return false;
  try {
    const result = actuator.playEffect('dual-rumble', {
      startDelay: 0, duration: spec.duration, strongMagnitude: spec.strong, weakMagnitude: spec.weak,
    });
    if (result && typeof result.catch === 'function') result.catch(() => {});
    lastVibration[kind] = now;
    return true;
  } catch (err) {
    return false;
  }
}

// Phone vibration: short pulses on hurt and on kills. `navigator.vibrate` takes a
// pattern in milliseconds. The same `vibration` setting turns both the phone and a
// controller on or off, so the save shape does not change. `nav` mirrors `navigator`.
const PHONE_VIBRATION = {
  hurt: [45, 40, 45],
  kill: [18],
};
const PHONE_GAP = { hurt: 120, kill: 45 }; // ms before the same pulse can play again
const lastPhoneBuzz = {};
export function vibratePhone(nav, settings, kind = 'hurt') {
  if (!settings || !settings.vibration || !nav || typeof nav.vibrate !== 'function') return false;
  const pattern = PHONE_VIBRATION[kind];
  if (!pattern) return false;
  const now = Date.now();
  if (now - (lastPhoneBuzz[kind] || 0) < (PHONE_GAP[kind] || 0)) return false;
  try {
    if (nav.vibrate(pattern) === false) return false;
    lastPhoneBuzz[kind] = now;
    return true;
  } catch (err) {
    return false;
  }
}

// Read the first connected pad into game actions.
// prevButtons is the button map from the last frame, used for "just pressed" edges.
// options.deadzone sets the stick threshold; it defaults to 0.18.
export function readPad(pads, prevButtons = [], options = {}) {
  let pad = null;
  if (pads) {
    for (const p of pads) {
      if (p && p.connected !== false && (p.axes || p.buttons)) { pad = p; break; }
    }
  }
  if (!pad) return null;
  const ax = pad.axes || [];
  const btn = pad.buttons || [];
  const down = (i) => buttonValue(btn, i) > 0.5;
  const val = (i) => Math.max(0, Math.min(1, buttonValue(btn, i)));
  const prevDown = (i) => !!prevButtons[i];
  const just = (i) => down(i) && !prevDown(i);
  const bound = (action) => just(padBinding(options.padBindings, action));

  const deadzone = Number.isFinite(options.deadzone) ? options.deadzone : 0.18;
  const lx = applyDeadzone(ax[0] ?? 0, deadzone);
  const ly = applyDeadzone(ax[1] ?? 0, deadzone);
  const rx = aimCurve(applyDeadzone(ax[2] ?? 0, deadzone));
  const ry = aimCurve(applyDeadzone(ax[3] ?? 0, deadzone));

  const buttons = [];
  const n = Math.min(32, Math.max(16, btn.length));
  for (let i = 0; i < n; i++) buttons[i] = down(i);

  const dpadX = (down(PAD_BUTTONS.RIGHT) ? 1 : 0) - (down(PAD_BUTTONS.LEFT) ? 1 : 0);
  const dpadY = (down(PAD_BUTTONS.DOWN) ? 1 : 0) - (down(PAD_BUTTONS.UP) ? 1 : 0);
  const navX = dpadX || (lx > 0.6 ? 1 : lx < -0.6 ? -1 : 0);
  const navY = dpadY || (ly > 0.6 ? 1 : ly < -0.6 ? -1 : 0);

  const fire = val(PAD_BUTTONS.RT) > 0.3;
  const sprint = val(PAD_BUTTONS.LT) > 0.35 || down(PAD_BUTTONS.L3);

  return {
    id: pad.id || 'Gamepad',
    connected: true,
    vibrationActuator: pad.vibrationActuator || null,
    buttons,
    moveX: lx,
    moveY: ly,
    lookX: rx,
    lookY: ry,
    fire,
    fireJust: fire && !prevDown(PAD_BUTTONS.RT),
    sprint,
    jump: bound('jump'),
    reload: bound('reload'),
    interact: bound('interact'),
    prev: just(PAD_BUTTONS.LEFT),
    melee: bound('melee'),
    next: just(PAD_BUTTONS.RIGHT) || just(PAD_BUTTONS.Y),
    bomb: bound('bomb'),
    relic: bound('relic'),
    dash: bound('dash'),
    aim: bound('aim'),
    arsenal: bound('arsenal'),
    pause: bound('pause'),
    confirm: just(PAD_BUTTONS.A),
    back: just(PAD_BUTTONS.B),
    navX,
    navY,
    any: buttons.some(Boolean) || Math.abs(lx) > 0 || Math.abs(ly) > 0 || Math.abs(rx) > 0 || Math.abs(ry) > 0,
  };
}
