// First-run tips: show each main action at the moment it matters, once.
// The tips can be skipped from the pause screen and stay off after that.
import { bindingHint } from './keys.js';

export const TUTORIAL_STEPS = [
  {
    id: 'move', title: 'MOVE', keys: ['move', 'sprint', 'jump'], min: 2.5, auto: 6,
    text: 'Use your movement keys to walk. Hold sprint to run and press jump to hop.',
    trigger: () => true,
    done: (snap, ctx) => ctx.moved >= 1.5,
  },
  {
    id: 'gear', title: 'GEAR IS POWER', keys: ['interact'], min: 3, auto: 8,
    text: 'Walk over the plating and boots ahead. Use your take loot key to swap gear or guns.',
    trigger: (snap) => !!(snap.hasGear || snap.nearGear || snap.prep || snap.wave > 1),
    done: (snap) => !!snap.hasGear,
  },
  {
    id: 'shoot', title: 'SHOOT', keys: [], min: 2.5, auto: 6,
    text: 'Left click to shoot. Hold right click to aim down sights for a closer, straighter shot.',
    trigger: (snap) => !!snap.enemyAwake,
    done: (snap, ctx, events) => events.has('shoot'),
  },
  {
    id: 'reload', title: 'RELOAD', keys: ['reload'], min: 2.5, auto: 6,
    text: 'Press reload when the magazine is low. You cannot shoot while the gun reloads.',
    trigger: (snap) => !!snap.magLow,
    done: (snap, ctx, events) => events.has('reload'),
  },
  {
    id: 'fight', title: 'STRIKE AND BOMB', keys: ['melee', 'bomb'], min: 3, auto: 8,
    text: 'Use melee when an enemy is close. Throw a bomb to blast a group; the blast hurts you too.',
    trigger: (snap) => !!(snap.enemyNear || snap.enemyAwake),
    done: (snap, ctx, events) => events.has('melee') || events.has('bomb'),
  },
  {
    id: 'clock', title: 'THE ASH CLOCK', keys: [], min: 5, auto: 6,
    text: 'Clear the floor before the Ash Clock runs out. Fast clears pay more and carry spare time to the next floor.',
    trigger: (snap) => !!(snap.clockStarted || snap.clockActive || (snap.wave > 1 && !snap.prep)),
    done: () => false,
  },
  {
    id: 'gate', title: 'THE GATE IS OPEN', keys: [], min: 3.5, auto: 7,
    text: 'Walk into the gold rune gate to reach the prep room. Try guns on the targets there, then take its gate down.',
    trigger: (snap) => !!(snap.gateOpen && !snap.prep),
    done: (snap) => !!snap.prep,
  },
  {
    id: 'arsenal', title: 'FIELD ARSENAL', keys: ['arsenal'], min: 3.5, auto: 8,
    text: 'Open the Field Arsenal in the prep room to compare guns and wear spare gear.',
    trigger: (snap) => !!snap.prep,
    done: (snap, ctx, events) => events.has('arsenal'),
  },
  {
    id: 'echotime', title: 'ECHO TIME BANKED', keys: [], min: 5, auto: 8,
    text: 'Half your spare clock is saved as echo time. If you fall, spend it to rise where you fell. It is not your echo, the body that holds your gun.',
    trigger: (snap) => snap.echoBank > 0,
    done: () => false,
  },
];

export function createTutorial({ els, settings, state, player, pickups, enemies, activeWeapon, saveSettings }) {
  const completed = new Set();
  const triggered = new Set();
  const events = new Set();
  let active = null;
  let elapsed = 0;
  let origin = { x: 0, z: 0 };
  let lastMelee = 0;
  let lastBomb = 0;

  function hideCard() {
    if (els.tutorialCard) els.tutorialCard.classList.add('hidden');
  }

  function refreshSkipButton() {
    if (els.btnTutorialSkip) els.btnTutorialSkip.classList.toggle('hidden', !!settings.tutorialDone);
  }

  function snapshot() {
    const w = activeWeapon();
    const p = player.pos;
    const gear = player.gear || {};
    const hasGear = !!(gear.plating || gear.boots || gear.mask || gear.sigil);
    const nearGear = pickups.some((q) => q.kind === 'gear' && Math.hypot(q.x - p.x, q.z - p.z) <= 5.5);
    let enemyAwake = false, enemyNear = false;
    for (const e of enemies) {
      if (e.dead || e.dummy || e.info.prop) continue;
      enemyAwake = true;
      if (Math.hypot(e.x - p.x, e.z - p.z) <= 6) enemyNear = true;
    }
    const magLow = !!(w && !w.infinite && w.mag < w.stats.mag);
    return {
      wave: state.wave, prep: !!state.prep, hasGear, nearGear,
      clockStarted: !!(state.clock && state.clock.started),
      clockActive: !!(state.clock && state.clock.active),
      enemyAwake, enemyNear, magLow,
      gateOpen: !!state.gateOpen,
      echoBank: state.echoBank || 0,
    };
  }

  function showStep(step) {
    active = step;
    elapsed = 0;
    origin = { x: player.pos.x, z: player.pos.z };
    if (els.tutTitle) els.tutTitle.textContent = step.title;
    if (els.tutText) els.tutText.textContent = step.text;
    if (els.tutKeys) {
      els.tutKeys.innerHTML = step.keys.map((id) => `<kbd data-key="${id}">${bindingHint(settings.bindings, id)}</kbd>`).join('');
    }
    if (els.tutorialCard) els.tutorialCard.classList.remove('hidden');
  }

  function finishAll() {
    active = null;
    hideCard();
    settings.tutorialDone = true;
    saveSettings();
    refreshSkipButton();
  }

  // A gameplay action happened that can finish a tip (shoot, reload, arsenal).
  function note(event) {
    if (settings.tutorialDone) return;
    events.add(event);
  }

  function skip() {
    if (settings.tutorialDone) return;
    events.clear();
    triggered.clear();
    completed.clear();
    active = null;
    hideCard();
    settings.tutorialDone = true;
    saveSettings();
    refreshSkipButton();
  }

  // A fresh run starts: keep the steps already done in this session, but clear the current card.
  function resetRun() {
    active = null;
    elapsed = 0;
    triggered.clear();
    events.clear();
    origin = { x: player.pos.x, z: player.pos.z };
    lastMelee = player.meleeCooldown || 0;
    lastBomb = player.bombCooldown || 0;
    hideCard();
  }

  function update(dt) {
    if (settings.tutorialDone) { hideCard(); return; }
    if (state.mode !== 'playing') { hideCard(); return; }

    // Melee and bomb cooldowns jump up when the player uses them.
    if (player.meleeCooldown > lastMelee + 0.05) events.add('melee');
    if (player.bombCooldown > lastBomb + 0.5) events.add('bomb');
    lastMelee = player.meleeCooldown;
    lastBomb = player.bombCooldown;

    const snap = snapshot();
    for (const step of TUTORIAL_STEPS) {
      if (!completed.has(step.id) && !triggered.has(step.id) && step.trigger(snap)) triggered.add(step.id);
    }

    if (!active) {
      const next = TUTORIAL_STEPS.find((step) => triggered.has(step.id) && !completed.has(step.id));
      if (!next) { hideCard(); return; }
      showStep(next);
    }

    if (els.tutorialCard) els.tutorialCard.classList.remove('hidden');
    elapsed += dt;
    const moved = Math.hypot(player.pos.x - origin.x, player.pos.z - origin.z);
    const acted = active.done(snap, { moved, elapsed }, events);
    // Keep every tip up long enough to read, even if the player is quick.
    if (elapsed >= active.min && (acted || elapsed >= active.auto)) {
      completed.add(active.id);
      triggered.delete(active.id);
      active = null;
      hideCard();
      if (completed.size >= TUTORIAL_STEPS.length) finishAll();
    }
  }

  return { update, note, skip, resetRun, refreshSkipButton };
}
