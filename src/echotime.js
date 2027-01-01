// Echo time: fast clears bank spare seconds. When a run would end, you may spend the whole
// bank to rise where you fell, with your guns and gear. The bank is the clock for that
// floor. When it is gone, it is gone. The Daily Pit, Weekly Challenge, war camp and
// practice never use it, so their scores stay fair.
export const ECHO_TIME_SHARE = 0.5; // of the Ash Clock left when a floor is cleared
export const ECHO_TIME_CAP = 180;
export const ECHO_TIME_MIN = 20; // less than this is not worth rising for
export const ECHO_GRACE_SECONDS = 3; // nothing can hurt you while you find your feet

export const echoEarned = (bank, left) => Math.max(0, Math.min(ECHO_TIME_CAP - bank, Math.floor(Math.max(0, left) * ECHO_TIME_SHARE)));

export function createEchoTime({
  state, player, els, input, audio, resume, updateClockHud, updateVitalsHud, showToast, clearKeys,
  requestLock, ensurePadFocus, formatDuration, die, sealFloor, onRise = () => {},
}) {
  let cause = 'fell';
  const usable = () => !state.war && !state.practice && state.seed.kind !== 'daily' && state.seed.kind !== 'weekly';

  // Bank time from a cleared floor. Returns the seconds added.
  function earn(left) {
    if (!usable()) return 0;
    const added = echoEarned(state.echoBank || 0, left);
    state.echoBank = (state.echoBank || 0) + added;
    if (state.run) state.run.echoEarned = (state.run.echoEarned || 0) + added;
    return added;
  }

  // The run is about to end. Returns true while the player is choosing.
  function offer(how) {
    if (state.echoDeclined || !usable() || (state.echoBank || 0) < ECHO_TIME_MIN) return false;
    cause = how;
    state.mode = 'echo';
    state.endedAt = performance.now();
    // Closing the tab here ends the run, the same as letting go.
    resume.clear();
    audio.deathSting();
    input.fireHeld = false;
    input.mouseFireHeld = false;
    input.fireJustPressed = false;
    clearKeys();
    state.pointerFallback = false;
    state.prevHadLock = false;
    state.locked = false;
    if (document.pointerLockElement === els.canvas) {
      try { document.exitPointerLock(); } catch (err) { /* ignore */ }
    }
    document.body.classList.remove('playing-cursor');
    els.interactPrompt.classList.add('hidden');
    els.lookNote.classList.add('hidden');
    els.echoTitle.textContent = how === 'time' ? 'TIME IS UP' : 'YOU FELL';
    els.echoLeft.textContent = formatDuration(state.echoBank);
    els.echo.classList.remove('hidden');
    ensurePadFocus();
    return true;
  }

  // A press meant for the fight must not answer the question.
  const ready = () => state.mode === 'echo' && performance.now() - state.endedAt >= 800;

  function rise() {
    if (!ready()) return;
    const bank = state.echoBank;
    state.echoBank = 0;
    state.run.echoSpent = (state.run.echoSpent || 0) + bank;
    onRise();
    els.echo.classList.add('hidden');
    player.hp = player.maxHp;
    player.shield = player.maxShield;
    player.vel.set(0, 0, 0);
    state.mode = 'playing';
    state.graceUntil = state.time + ECHO_GRACE_SECONDS;
    const c = state.clock;
    // A cleared floor has no clock left to run.
    if (state.waveInProgress && c.limit) {
      Object.assign(c, { limit: Math.max(c.limit, bank), left: bank, active: true, started: true, sealed: false, grace: ECHO_GRACE_SECONDS, lastBell: false, echo: true });
    }
    resume.save();
    updateClockHud();
    updateVitalsHud();
    showToast(c.echo ? `RISEN · ${formatDuration(bank)} OF ECHO TIME. WHEN IT IS GONE, IT IS GONE.` : 'RISEN · YOUR ECHO TIME IS SPENT', 3600);
    requestLock();
  }

  function decline() {
    if (!ready()) return;
    els.echo.classList.add('hidden');
    state.mode = 'playing';
    state.echoDeclined = true;
    if (cause === 'time') sealFloor(); else die();
  }

  return { earn, offer, rise, decline };
}
