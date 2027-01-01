// The death and victory screens, run stats and the copyable summary.
import { RARITIES } from './loot.js';
import { runSummary, seedLinkText } from './run.js';
import { RULES, twistFor, weeklyTwistFor } from './rules.js';

export function createEndings({
  player, state, escapeHTML, input, clearKeys, els, commitRunRecord, pickRandom, ensurePadFocus, record, saveRecord, refreshRecordUI, audio, enterPrep, requestLock, leaveEcho, failMission, champion, onDeath = null, offerEchoTime = () => false,
}) {
  // ---------------------------------------------------------------------------
  // End states
  // ---------------------------------------------------------------------------
  function findBestWeapon() {
    let best = null, bestTier = -1;
    for (const w of player.weapons) {
      if (!w) continue;
      const tier = RARITIES[w.rarity].tier;
      if (tier > bestTier || (tier === bestTier && best && w.score > best.score)) { best = w; bestTier = tier; }
    }
    return best;
  }

  function gradesText(g) {
    const gr = g || { swift: 0, steady: 0, scraped: 0 };
    return `${gr.swift || 0} / ${gr.steady || 0} / ${gr.scraped || 0}`;
  }

  function renderEndStats(container) {
    const best = findBestWeapon();
    const elapsed = Math.max(0, performance.now() - state.run.startedAt);
    const mins = Math.floor(elapsed / 60000);
    const secs = Math.floor(elapsed / 1000) % 60;
    const cells = [
      ['DEPTH REACHED', state.wave, ''],
      ['KILLS', state.run.kills, ''],
      ['CREDITS EARNED', state.credits + (state.run.creditsSpent || 0), ''],
      ['LEGENDARIES FOUND', state.run.legendaryFound, 'legendary'],
      ['LEVEL', player.level, ''],
      ['BEST GUN', best ? best.name : '—', 'best'],
      ['TIME IN THE PIT', `${mins}:${String(secs).padStart(2, '0')}`, ''],
      ['DAMAGE DEALT', Math.round(state.run.damageDealt).toLocaleString('en-US'), ''],
      ['SWIFT / STEADY / SCRAPED', gradesText(state.run.grades), ''],
      ['SEED', escapeHTML(state.seed.label), 'seed'],
    ];
    container.innerHTML = cells.map(([label, val, cls]) => `<div class="es-cell ${cls}"><span>${label}</span><b>${val}</b></div>`).join('');
    const daily = state.seed.kind === 'daily';
    const weekly = state.seed.kind === 'weekly';
    state.summary = runSummary({
      outcome: state.mode === 'victory' ? 'Won' : state.mode === 'sealed' ? 'Sealed in' : 'Fell',
      depth: state.wave, kills: state.run.kills, seed: state.seed.label,
      dailyDate: daily ? state.seed.date : null,
      weeklyWeek: weekly ? state.seed.week : null,
      twist: daily ? RULES[twistFor(state.seed.date)].name : weekly ? RULES[weeklyTwistFor(state.seed.week)].name : null,
      gun: best ? best.name : null, seconds: elapsed / 1000, grades: state.run.grades,
    });
    for (const button of document.querySelectorAll('.btn-summary')) button.textContent = 'COPY SUMMARY';
    for (const button of document.querySelectorAll('.btn-seed-link')) button.textContent = 'COPY SEED LINK';
    // The Daily Pit and Weekly Challenge use their own seed, so there is nothing to replay.
    for (const button of document.querySelectorAll('.btn-replay-seed')) button.classList.toggle('hidden', daily || weekly);
  }

  function copySummary(button) {
    const done = (ok) => { button.textContent = ok ? 'COPIED' : 'COULD NOT COPY'; };
    if (!navigator.clipboard || !state.summary) { done(false); return; }
    navigator.clipboard.writeText(state.summary).then(() => done(true), () => done(false));
  }

  function copySeedLink(button) {
    const link = seedLinkText(state.seed.label, window.location.href);
    const done = (ok) => { button.textContent = ok ? 'LINK COPIED' : 'COULD NOT COPY'; };
    if (!navigator.clipboard || !link) { done(false); return; }
    navigator.clipboard.writeText(link).then(() => done(true), () => done(false));
  }

  // Results screens ignore keys and pad buttons briefly, so a reload or jump pressed
  // as the run ends does not skip past them.
  const END_SCREEN_GRACE_MS = 800;

  function endScreenReady() {
    return performance.now() - state.endedAt >= END_SCREEN_GRACE_MS;
  }

  function die() {
    if (state.mode !== 'playing') return;
    if (failMission()) return; // a mission sends you back to camp instead
    if (offerEchoTime('fell')) return;
    if (onDeath) onDeath();
    state.endedAt = performance.now();
    state.clock.active = false;
    state.mode = 'dead';
    if (!state.echoDeclined) audio.deathSting(); // it already played at the offer
    input.fireHeld = false;
    input.mouseFireHeld = false;
    input.fireJustPressed = false;
    clearKeys();
    state.pointerFallback = false;
    state.prevHadLock = false;
    els.lookNote.classList.add('hidden');
    if (document.pointerLockElement === els.canvas) {
      try { document.exitPointerLock(); } catch (err) { /* ignore */ }
    }
    state.locked = false;
    document.body.classList.remove('playing-cursor');
    els.interactPrompt.classList.add('hidden');
    els.ammoWarning.classList.add('hidden');
    els.bossBar.classList.add('hidden');
    els.gateNote.classList.add('hidden');
    const left = leaveEcho();
    commitRunRecord(true);
    const lines = [
      'The Ashen Choir drags another name into the dust.',
      `Depth ${state.wave} kept its promise.`,
      'The Pit remembers everything. Especially this.',
      'Another gun. Another ghost.',
    ];
    els.deathLine.textContent = left ? `Your echo stays at depth ${left.depth} with your ${left.gun.name}.` : pickRandom(lines);
    renderEndStats(els.deathStats);
    els.death.classList.remove('hidden');
    ensurePadFocus();
  }

  function showVictory() {
    if (state.mode !== 'playing') return;
    state.mode = 'victory';
    state.endedAt = performance.now();
    state.victoryPending = false;
    state.victoryTimer = 0;
    state.victoryShown = true;
    input.fireHeld = false;
    input.mouseFireHeld = false;
    input.fireJustPressed = false;
    clearKeys();
    state.pointerFallback = false;
    state.prevHadLock = false;
    els.lookNote.classList.add('hidden');
    if (document.pointerLockElement === els.canvas) {
      try { document.exitPointerLock(); } catch (err) { /* ignore */ }
    }
    state.locked = false;
    document.body.classList.remove('playing-cursor');
    els.interactPrompt.classList.add('hidden');
    els.ammoWarning.classList.add('hidden');
    els.gateNote.classList.add('hidden');
    els.bossBar.classList.add('hidden');
    record.bestWave = Math.max(record.bestWave, 10);
    saveRecord();
    refreshRecordUI();
    renderEndStats(els.victoryStats);
    champion.begin({ gun: findBestWeapon()?.name ?? null, seed: state.seed.label, kills: state.run.kills });
    els.victory.classList.remove('hidden');
    ensurePadFocus();
    audio.waveClear();
  }

  function continueEndless() {
    if (state.mode !== 'victory') return;
    // A key or pad press while the story is up turns the page instead.
    if (champion.telling()) { champion.next(); return; }
    els.victory.classList.add('hidden');
    state.mode = 'playing';
    state.victoryPending = false;
    input.fireHeld = false;
    input.mouseFireHeld = false;
    input.fireJustPressed = false;
    clearKeys();
    audio.ui();
    enterPrep();
    requestLock();
  }

  return { findBestWeapon, die, renderEndStats, showVictory, copySummary, copySeedLink, continueEndless, endScreenReady };
}
