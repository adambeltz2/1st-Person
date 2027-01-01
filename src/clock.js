// The Ash Clock: the floor timer, its grades, rewards and HUD.
import { CLOCK_CARRY_CAP, clockGrade, clockCarry } from './dungeon.js';
import { generateGear } from './loot.js';
import { resetRelicState } from './relic.js';
import { resetDashState } from './dash.js';
import { clamp } from './render.js';

export function createClock({
  state, player, audio, showBanner, sealFloor, lootLevel, spawnGearPickup, els,
}) {
  // ---------------------------------------------------------------------------
  // Ash Clock: the floor timer. It runs until the floor is cleared or it seals.
  // ---------------------------------------------------------------------------
  const GRADE_LABEL = { swift: 'SWIFT', steady: 'STEADY', scraped: 'SCRAPED' };

  const GRADE_CREDIT_MULT = { swift: 1.6, steady: 1.25, scraped: 1 };

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function resetClock() {
    state.clock = { active: false, started: false, limit: 0, left: 0, base: 0, carry: 0, bonus: 0, grace: 0, grade: null, lastBell: false, sealed: false, carryNext: 0 };
  }

  // Build the timer for a fresh floor: floor limit + carried time + sigil seconds.
  function startFloorClock(layout) {
    resetRelicState(player.relic);
    resetDashState(player.dash);
    const base = layout && layout.clockLimit ? layout.clockLimit : 0;
    const carryNext = state.clock ? (state.clock.carryNext || 0) : 0;
    const carry = Math.min(CLOCK_CARRY_CAP, carryNext);
    const bonus = Math.round(player.gearMods.clock || 0);
    const bought = state.boughtTime || 0;
    state.boughtTime = 0;
    const limit = base + carry + bonus + bought;
    // Dungeon floors give the entry room as a safe starting space: the clock does
    // not start until the player steps out of it.
    const dungeon = !!(layout && layout.kind === 'dungeon');
    const started = base > 0 && !dungeon;
    state.clock = {
      active: started, started, limit, left: limit, base, carry, bonus, grace: started ? 0.9 : 0,
      grade: null, lastBell: false, sealed: false, carryNext: 0, bought,
    };
  }

  function playerLeftEntryRoom() {
    const layout = state.layout;
    if (!layout || layout.kind !== 'dungeon') return true;
    const r = layout.rooms && layout.rooms[0];
    if (!r) return true;
    const x = player.pos.x, z = player.pos.z;
    if (x < r.minX - 0.6 || x > r.maxX + 0.6 || z < r.minZ - 0.6 || z > r.maxZ + 0.6) return true;
    return Math.hypot(x - layout.entry.x, z - layout.entry.z) > 4.5;
  }

  function updateClock(dt) {
    const c = state.clock;
    if (!c || !c.limit || c.sealed) return;
    if (state.mode !== 'playing') return;
    if (!c.started) {
      if (state.waveInProgress && playerLeftEntryRoom()) {
        c.started = true;
        c.active = true;
        c.grace = 0.9;
      } else {
        return;
      }
    }
    if (!c.active || !state.waveInProgress) return;
    // Hold the Bell freezes the clock while its timer runs.
    if (player.relic && player.relic.clockStop > 0) return;
    if (c.grace > 0) { c.grace = Math.max(0, c.grace - dt); return; }
    const before = c.left;
    c.left = Math.max(0, c.left - dt);
    // One tick a second for the last ten, two a second for the last five.
    if (c.left > 0 && c.left <= 10) {
      const step = c.left <= 5 ? 2 : 1;
      if (Math.ceil(c.left * step) < Math.ceil(before * step)) audio.clockTick(c.left <= 5);
    }
    if (!c.lastBell && c.left <= 10) {
      c.lastBell = true;
      showBanner('LAST BELL', '10 SECONDS', 'Clear the floor. The gate is about to seal.', 1700, true);
      audio.waveStart();
    }
    if (c.left <= 0) sealFloor();
  }

  // Stop the clock on a cleared floor. Returns the grade, time used and carried time.
  function settleClockOnClear() {
    const c = state.clock;
    if (!c.active) return null;
    c.active = false;
    c.left = Math.max(0, c.left);
    c.grade = clockGrade(c.left, c.limit);
    c.carryNext = clockCarry(c.left);
    if (state.run.grades) state.run.grades[c.grade] = (state.run.grades[c.grade] || 0) + 1;
    (state.run.floors ||= []).push({ d: state.wave, s: Math.round(Math.max(0, c.limit - c.left)), g: c.grade }); // for the run history
    return { grade: c.grade, used: Math.max(0, c.limit - c.left), left: c.left, limit: c.limit, carry: c.carryNext, cache: false };
  }

  // One gear piece waits near the gate for a STEADY or SWIFT clear. The faster the clear,
  // the better the piece: rare+ for SWIFT, epic+ from depth 8.
  function spawnTimeCache(res, layout) {
    if (!layout || !layout.portal) return;
    const minRarity = res.grade === 'swift' ? (state.wave >= 8 ? 'epic' : 'rare') : 'uncommon';
    const g = generateGear({ level: lootLevel() + 1, minRarity, luck: 1 + (player.gearMods.luck || 0) });
    const portal = layout.portal;
    const candidates = [
      [portal.x - portal.dx * 2.0 - portal.dz * 1.4, portal.z - portal.dz * 2.0 + portal.dx * 1.4],
      [portal.x - portal.dx * 2.0, portal.z - portal.dz * 2.0],
      [layout.exit.x, layout.exit.z],
    ];
    let px = candidates[2][0], pz = candidates[2][1];
    for (const [x, z] of candidates) {
      const [gx, gz] = layout.cellOf(x, z);
      if (layout.floorAt(gx, gz)) { px = x; pz = z; break; }
    }
    spawnGearPickup(g, px, pz, { arc: false });
    res.cache = true;
  }

  function updateClockHud() {
    const c = state.clock;
    const el = els.ashClock;
    if (!el) return;
    el.classList.toggle('hidden', !c.limit);
    if (!c.limit) return;
    const frac = clamp(c.left / c.limit, 0, 1);
    els.ashClockFill.style.width = `${(frac * 100).toFixed(1)}%`;
    const warn = c.active && c.left <= 15;
    const stopped = !!(c.active && c.started && player.relic && player.relic.clockStop > 0);
    el.classList.toggle('warn', warn);
    el.classList.toggle('stopped', stopped);
    el.classList.toggle('done', !c.active && !c.sealed);
    el.classList.toggle('sealed', !!c.sealed);
    if (c.sealed) {
      el.dataset.grade = 'sealed';
      els.ashClockLabel.textContent = 'ASH CLOCK · SEALED';
      els.ashClockTime.textContent = '0:00';
    } else if (!c.started) {
      el.dataset.grade = '';
      els.ashClockLabel.textContent = 'ASH CLOCK · STANDBY';
      els.ashClockTime.textContent = formatDuration(c.left);
    } else if (!c.active) {
      el.dataset.grade = c.grade || '';
      els.ashClockLabel.textContent = `ASH CLOCK · ${GRADE_LABEL[c.grade] || 'CLEARED'}`;
      els.ashClockTime.textContent = formatDuration(c.left);
    } else if (stopped) {
      el.dataset.grade = '';
      els.ashClockLabel.textContent = 'ASH CLOCK · STOPPED';
      els.ashClockTime.textContent = formatDuration(c.left);
    } else {
      el.dataset.grade = '';
      els.ashClockLabel.textContent = c.echo ? 'ECHO TIME' : state.echoBank > 0 ? `ASH CLOCK · ECHO ${formatDuration(state.echoBank)}` : 'ASH CLOCK';
      els.ashClockTime.textContent = formatDuration(c.left);
    }
    const extra = (c.carry || 0) + (c.bonus || 0) + (c.bought || 0);
    const extraText = c.active ? (extra > 0 ? `+${extra}s` : '') : (c.carryNext > 0 ? `+${Math.min(CLOCK_CARRY_CAP, c.carryNext)}s next` : '');
    if (els.ashClockExtra.textContent !== extraText) els.ashClockExtra.textContent = extraText;
  }

  return { GRADE_LABEL, GRADE_CREDIT_MULT, formatDuration, resetClock, startFloorClock, updateClock, settleClockOnClear, spawnTimeCache, updateClockHud };
}
