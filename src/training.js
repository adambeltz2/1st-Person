// The lesson: every move, one at a time. Level 0 runs it for a new player, and walking into
// its gate starts a real run. The Training Post in the safe room runs the same lesson again.
// Both are optional and nothing here can hurt you.
import { bindingHint } from './keys.js';

// `keys` are binding ids; `pc` is used where no single key fits; `touch` names the phone control.
export const TRAINING_STEPS = [
  { id: 'look', title: 'LOOK', pc: 'MOUSE', touch: 'DRAG ON THE RIGHT', text: 'Look around.' },
  { id: 'move', title: 'MOVE', keys: ['forward', 'left', 'back', 'right'], touch: 'LEFT THUMB', text: 'Walk around the room.' },
  { id: 'jump', title: 'JUMP', keys: ['jump'], touch: 'JUMP', text: 'Hop once.' },
  { id: 'sprint', title: 'SPRINT', keys: ['sprint'], touch: 'PUSH THE STICK FURTHER', text: 'Run while you walk forward.' },
  { id: 'shoot', title: 'SHOOT', pc: 'LEFT CLICK', touch: 'FIRE', text: 'Shoot a practice target. On a phone the gun also fires by itself on an enemy.' },
  { id: 'aim', title: 'AIM', pc: 'HOLD RIGHT CLICK', touch: 'AIM', text: 'Look down the sights for a closer, straighter shot.' },
  { id: 'reload', title: 'RELOAD', keys: ['reload'], touch: 'RELOAD', text: 'Reload after a few shots. You cannot fire while you do.' },
  { id: 'bomb', title: 'BOMBS', keys: ['bomb'], touch: 'BOMB', text: 'Throw one at the targets. It blows up when it hits, or a moment after it lands. In a fight the blast hurts you too.' },
  { id: 'dash', title: 'BOOT DASH', keys: ['dash'], touch: 'DASH', text: 'Dash out of trouble. In a fight you need boots and must wait between dashes.' },
  { id: 'relic', title: 'SIGIL POWER', keys: ['relic'], touch: 'POWER', text: 'Try one. In a fight it comes from the sigil you wear, and works while the Ash Clock runs.' },
  { id: 'done', title: 'TRAINED', text: 'That is everything.' },
];
export const LESSON = 'lesson'; // the value of state.practice on Level 0
const LINGER = { bomb: 2.5, relic: 3, look: 0.4, move: 0.4 }; // seconds to see what happened
const DONE_SECONDS = 6;

export function createTraining({ els, settings, state, player, bombs, activeWeapon, enterPrep, clearFloorEntities, showBanner, updateHudWeapons }) {
  let step = -1, wait = 0, acted = false;
  let travelled = 0, turned = 0, from = null;
  const carried = new Map(); // reserve ammo each gun came into the safe room with

  // Practice costs nothing: in the safe room a gun's reserve never drops below what you
  // walked in with (or one magazine), and on Level 0 it is always full.
  function topUp() {
    if (!state.prep) { carried.clear(); return; }
    for (const w of player.weapons) {
      if (!w || w.infinite) continue;
      if (!carried.has(w)) carried.set(w, Math.max(w.reserve, w.stats.mag));
      const least = state.practice === LESSON ? w.reserveMax : carried.get(w);
      if (w.reserve < least) { w.reserve = least; updateHudWeapons(); }
    }
  }

  const keys = (s) => {
    if (state.touch) return s.touch ? [s.touch] : [];
    if (s.keys) return s.keys.map((id) => bindingHint(settings.bindings, id));
    return s.pc ? [s.pc] : [];
  };

  function show() {
    const s = TRAINING_STEPS[step];
    const level0 = state.practice === LESSON;
    els.trainKicker.textContent = level0 ? `LEVEL 0 · ${Math.min(step + 1, TRAINING_STEPS.length - 1)} OF ${TRAINING_STEPS.length - 1}` : 'TRAINING · OPTIONAL';
    els.trainTitle.textContent = s.title;
    els.trainText.textContent = s.id !== 'done' ? s.text : `${s.text} ${level0 ? 'Walk into the gold gate to start your run.' : 'Use the post to go again.'}`;
    els.trainKeys.innerHTML = keys(s).map((k) => `<kbd>${k}</kbd>`).join('');
    els.trainFoot.textContent = level0 ? 'Skip any time: walk into the gold gate.' : 'Use the Training Post again to stop.';
    travelled = 0;
    turned = 0;
    from = null;
    // A phone only offers reload when the magazine is low, so run it down for this step.
    const w = activeWeapon();
    if (s.id === 'reload' && w && !w.infinite && w.mag >= w.stats.mag * 0.4) {
      w.mag = Math.max(1, Math.floor(w.stats.mag * 0.3));
      updateHudWeapons();
    }
  }

  function stop() {
    step = -1;
    els.trainCard.classList.add('hidden');
    document.body.classList.remove('training');
  }

  function start() {
    step = 0;
    wait = 0;
    acted = false;
    show();
  }

  const toggle = () => (step >= 0 ? stop() : start());

  // Level 0: a safe room of its own, outside any run. Call once the run is set up.
  function begin() {
    clearFloorEntities();
    state.wave = 1;
    enterPrep();
    showBanner('LEVEL 0', 'TRAINING', 'Follow the card. The gold gate skips to your run.', 3200, false);
    start();
  }

  // Called when a sigil power is tried.
  function note(id) {
    if (step >= 0 && TRAINING_STEPS[step].id === id) acted = true;
  }

  function did(id) {
    const now = { x: player.pos.x, z: player.pos.z, yaw: player.yaw };
    if (from) {
      travelled += Math.hypot(now.x - from.x, now.z - from.z);
      turned += Math.abs(now.yaw - from.yaw);
    }
    const before = from;
    from = { ...now, mag: activeWeapon()?.mag };
    if (id === 'look') return turned > 1.4;
    if (id === 'move') return travelled > 4;
    if (id === 'jump') return !player.grounded;
    if (id === 'sprint') return !!player.sprinting;
    if (id === 'shoot') return !!before && from.mag < before.mag;
    if (id === 'aim') return player.aim > 0.6;
    if (id === 'reload') return !!player.reloading;
    if (id === 'bomb') return bombs.length > 0;
    if (id === 'dash') return player.dash.timer > 0;
    return false;
  }

  function update(dt) {
    topUp();
    if (step < 0) return;
    if (!state.prep) { stop(); return; }
    const visible = state.mode === 'playing';
    els.trainCard.classList.toggle('hidden', !visible);
    document.body.classList.toggle('training', visible);
    if (!visible) return;
    const s = TRAINING_STEPS[step];
    if (did(s.id)) acted = true;
    // Level 0 keeps its last card up: it says how to leave.
    if (s.id === 'done' && state.practice === LESSON) return;
    if (s.id !== 'done' && !acted) return;
    wait += dt;
    if (wait < (LINGER[s.id] ?? (s.id === 'done' ? DONE_SECONDS : 1.2))) return;
    if (s.id === 'done') { stop(); return; }
    step += 1;
    wait = 0;
    acted = false;
    show();
  }

  return { begin, start, toggle, note, update, stop, get step() { return step < 0 ? null : TRAINING_STEPS[step].id; } };
}
