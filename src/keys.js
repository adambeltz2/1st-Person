// Keyboard bindings: actions, defaults, labels and settings normalisation.
export const BINDABLE_ACTIONS = [
  { id: 'forward', label: 'Move forward' },
  { id: 'back', label: 'Move back' },
  { id: 'left', label: 'Move left' },
  { id: 'right', label: 'Move right' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'jump', label: 'Jump' },
  { id: 'reload', label: 'Reload' },
  { id: 'interact', label: 'Take loot / use' },
  { id: 'melee', label: 'Melee strike' },
  { id: 'bomb', label: 'Throw a bomb' },
  { id: 'relic', label: 'Use sigil power' },
  { id: 'dash', label: 'Use boot dash' },
  { id: 'arsenal', label: 'Field Arsenal' },
  { id: 'mute', label: 'Mute sound' },
  { id: 'pause', label: 'Pause' },
];

export const DEFAULT_BINDINGS = Object.freeze({
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  sprint: 'ShiftLeft', jump: 'Space', reload: 'KeyR', interact: 'KeyE',
  melee: 'KeyV', bomb: 'KeyG', relic: 'KeyQ', dash: 'KeyF', arsenal: 'Tab', mute: 'KeyM', pause: 'KeyP',
});

const BINDABLE_CODE = /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Space|Tab|Enter|Backspace|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backquote|IntlBackslash|Numpad[0-9]|Numpad(Add|Subtract|Multiply|Divide|Decimal|Enter))$/;
// ESC closes menus and frees the mouse. 1-4 pick gun slots. These stay fixed.
const RESERVED_CODES = new Set(['Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'MetaLeft', 'MetaRight', 'ContextMenu', 'CapsLock', 'NumLock', 'ScrollLock', 'PrintScreen']);

export function normalizeBindingCode(code) {
  if (code === 'ShiftRight') return 'ShiftLeft';
  if (code === 'ControlRight') return 'ControlLeft';
  if (code === 'AltRight') return 'AltLeft';
  return typeof code === 'string' ? code : '';
}

export function isBindableCode(code) {
  const c = normalizeBindingCode(code);
  return BINDABLE_CODE.test(c) && !RESERVED_CODES.has(c);
}

function bindingOf(bindings, action) {
  const code = bindings && typeof bindings === 'object' ? normalizeBindingCode(bindings[action]) : '';
  return isBindableCode(code) ? code : DEFAULT_BINDINGS[action];
}

// Turn any stored bindings into a complete set with one unique key per action.
export function normalizeBindings(raw) {
  const out = { ...DEFAULT_BINDINGS };
  if (!raw || typeof raw !== 'object') return out;
  for (const { id } of BINDABLE_ACTIONS) {
    const rawCode = raw[id];
    if (rawCode === undefined || rawCode === null) continue;
    const code = normalizeBindingCode(rawCode);
    if (!isBindableCode(code) || out[id] === code) continue;
    const other = BINDABLE_ACTIONS.find((a) => a.id !== id && out[a.id] === code);
    if (other) out[other.id] = out[id];
    out[id] = code;
  }
  return out;
}

// Give one action a new key. If another action holds that key, the two actions swap.
export function setBinding(bindings, action, code) {
  const next = normalizeBindings(bindings);
  if (!Object.prototype.hasOwnProperty.call(DEFAULT_BINDINGS, action)) return next;
  const wanted = normalizeBindingCode(code);
  if (!isBindableCode(wanted) || next[action] === wanted) return next;
  const other = BINDABLE_ACTIONS.find((a) => a.id !== action && next[a.id] === wanted);
  if (other) next[other.id] = next[action];
  next[action] = wanted;
  return next;
}

export function actionForCode(bindings, code) {
  const wanted = normalizeBindingCode(code);
  if (!wanted) return null;
  for (const { id } of BINDABLE_ACTIONS) {
    if (bindingOf(bindings, id) === wanted) return id;
  }
  return null;
}

export function isActionDown(keys, bindings, action) {
  if (!keys) return false;
  const bound = bindingOf(bindings, action);
  for (const code in keys) {
    if (keys[code] && normalizeBindingCode(code) === bound) return true;
  }
  return false;
}

const KEY_LABELS = {
  Space: 'SPACE', Tab: 'TAB', Enter: 'ENTER', Backspace: 'BACKSPACE', Escape: 'ESC',
  ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ControlLeft: 'CTRL', ControlRight: 'CTRL', AltLeft: 'ALT', AltRight: 'ALT',
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'",
  Comma: ',', Period: '.', Slash: '/', Backquote: '`', IntlBackslash: '\\',
  NumpadAdd: 'NUM +', NumpadSubtract: 'NUM -', NumpadMultiply: 'NUM *', NumpadDivide: 'NUM /', NumpadDecimal: 'NUM .', NumpadEnter: 'NUM ENTER',
};

export function keyLabel(code) {
  const c = normalizeBindingCode(code);
  if (KEY_LABELS[c]) return KEY_LABELS[c];
  if (/^Key[A-Z]$/.test(c)) return c.slice(3);
  if (/^Digit[0-9]$/.test(c)) return c.slice(5);
  if (/^Numpad[0-9]$/.test(c)) return `NUM ${c.slice(6)}`;
  return c ? c.toUpperCase() : '?';
}

export function actionKeyLabel(bindings, action) {
  return keyLabel(bindingOf(bindings, action));
}

// Short text for static hints: 'W A S D' for movement, 'P / ESC' for pause.
export function bindingHint(bindings, action) {
  if (action === 'move') return ['forward', 'left', 'back', 'right'].map((a) => actionKeyLabel(bindings, a)).join(' ');
  if (action === 'pause') return `${actionKeyLabel(bindings, 'pause')} / ESC`;
  if (action === 'pause-key') return actionKeyLabel(bindings, 'pause');
  return actionKeyLabel(bindings, action);
}
