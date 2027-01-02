// Trophies: achievements kept in this browser only (localStorage).
// The unlock rules are plain functions, so `npm run check` can test them.
import { activeSets } from './loot.js';

export const TROPHY_KEY = 'dust-and-bone-trophies-v1';

export const TROPHIES = [
  { id: 'first-blood', name: 'First Blood', desc: 'Kill your first enemy.' },
  { id: 'through-the-gate', name: 'Through the Gate', desc: 'Clear depth 1.' },
  { id: 'silence-the-bell', name: 'Silence the Bell', desc: 'Kill the Bell Tyrant.' },
  { id: 'end-of-sermon', name: 'End of Sermon', desc: 'Kill The Pulpit.' },
  { id: 'wreck-the-rig', name: 'Wreck the Rig', desc: 'Kill The Iron Mother.' },
  { id: 'deep-delver', name: 'Deep Delver', desc: 'Reach depth 10.' },
  { id: 'the-long-dark', name: 'The Long Dark', desc: 'Reach depth 20.' },
  { id: 'quick-on-your-feet', name: 'Quick on Your Feet', desc: 'Five Swift floors in one run.' },
  { id: 'not-a-scratch', name: 'Not a Scratch', desc: 'Clear a floor without taking damage.' },
  { id: 'dead-eye', name: 'Dead Eye', desc: '25 headshot kills in one run.' },
  { id: 'powder-keg', name: 'Powder Keg', desc: 'Three kills with one barrel.' },
  { id: 'up-close', name: 'Up Close', desc: '10 melee kills in one run.' },
  { id: 'orange-glow', name: 'Orange Glow', desc: 'Pick up a legendary.' },
  { id: 'matched-set', name: 'Matched Set', desc: 'Complete a gear set.' },
  { id: 'fully-armed', name: 'Fully Armed', desc: 'A rare or better gun in all four slots.' },
  { id: 'scrap-lord', name: 'Scrap Lord', desc: 'Scrap 50 items.' },
  { id: 'heavy-purse', name: 'Heavy Purse', desc: 'Hold 1,000 credits.' },
  { id: 'champion', name: 'Champion', desc: 'Become champion.' },
  { id: 'face-yourself', name: 'Face Yourself', desc: 'Defeat your echo.' },
  { id: 'back-again', name: 'Back Again', desc: 'Die 10 times.' },
  { id: 'second-wind', name: 'Second Wind', desc: 'Rise again with echo time.' },
  { id: 'war-party', name: 'War Party', desc: 'Win a war mission.' },
  { id: 'blade', name: 'Blade', desc: 'Reach the rank of Blade.' },
  { id: 'warbringer', name: 'Warbringer', desc: 'Reach the rank of Warbringer.' },
  { id: 'three-days', name: 'Three Days Running', desc: 'Clear a Daily Pit floor 3 days in a row.' },
  { id: 'full-week', name: 'Full Week', desc: 'Clear a Daily Pit floor 7 days in a row.' },
  { id: 'month-of-dust', name: 'Month of Dust', desc: 'Clear a Daily Pit floor 30 days in a row.' },
  { id: 'on-the-board', name: 'On the Board', desc: 'Join the Scoreboard.' },
];

export const TROPHY_IDS = TROPHIES.map((t) => t.id);
export const TROPHY_GOALS = {
  deep: 10,
  deepest: 20,
  swiftFloors: 5,
  headshotKills: 25,
  barrelKills: 3,
  meleeKills: 10,
  scraps: 50,
  credits: 1000,
  deaths: 10,
  streakShort: 3,
  streakWeek: 7,
  streakMonth: 30,
};
const RARE_OR_BETTER = new Set(['rare', 'epic', 'legendary']);
const count = (v, max = 1e9) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(0, Math.floor(Number(v)))) : 0);

// Stored shape: { unlocked: { id: true }, counters: { scrapped, deaths } }.
export function normalizeTrophies(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const got = src.unlocked && typeof src.unlocked === 'object' ? src.unlocked : {};
  const unlocked = {};
  for (const id of TROPHY_IDS) if (got[id]) unlocked[id] = true;
  const c = src.counters && typeof src.counters === 'object' ? src.counters : {};
  return { unlocked, counters: { scrapped: count(c.scrapped), deaths: count(c.deaths) } };
}

// Two copies of the trophy save: every earned trophy, and the best of both counters.
export function mergeTrophies(a, b) {
  const x = normalizeTrophies(a);
  const y = normalizeTrophies(b);
  return normalizeTrophies({
    unlocked: { ...x.unlocked, ...y.unlocked },
    counters: { scrapped: Math.max(x.counters.scrapped, y.counters.scrapped), deaths: Math.max(x.counters.deaths, y.counters.deaths) },
  });
}

// A complete gear set is worn as soon as any set bonus is active.
export function hasGearSet(worn) {
  return !!worn && activeSets(worn).length > 0;
}

// All four gun slots hold a rare, epic or legendary gun.
export function rareInAllSlots(weapons) {
  return Array.isArray(weapons) && weapons.length >= 4 && weapons.slice(0, 4).every((w) => !!w && RARE_OR_BETTER.has(w.rarity));
}

export function isUnlocked(raw, id) {
  return !!normalizeTrophies(raw).unlocked[id];
}

// Apply one game event. Returns the new save and the ids unlocked by this event.
// Events: kill { kind, headshots, meleeKills, barrelKills }, floor { depth, swiftFloors, clean },
// depth { depth }, legendary, loadout { worn, weapons }, scrap { count }, credits { amount },
// champion, death, rise, mission, rank { rank }, streak { days }, board.
export function applyTrophyEvent(raw, event) {
  const save = normalizeTrophies(raw);
  const got = [];
  const unlock = (id) => {
    if (save.unlocked[id]) return;
    save.unlocked[id] = true;
    got.push(id);
  };
  const e = event && typeof event === 'object' ? event : {};
  switch (e.type) {
    case 'kill':
      unlock('first-blood');
      if (e.kind === 'tyrant') unlock('silence-the-bell');
      else if (e.kind === 'pulpit') unlock('end-of-sermon');
      else if (e.kind === 'ironmother') unlock('wreck-the-rig');
      else if (e.kind === 'shade') unlock('face-yourself');
      if (count(e.headshots) >= TROPHY_GOALS.headshotKills) unlock('dead-eye');
      if (count(e.meleeKills) >= TROPHY_GOALS.meleeKills) unlock('up-close');
      if (count(e.barrelKills) >= TROPHY_GOALS.barrelKills) unlock('powder-keg');
      break;
    case 'floor':
      if (count(e.depth) === 1) unlock('through-the-gate');
      if (count(e.swiftFloors) >= TROPHY_GOALS.swiftFloors) unlock('quick-on-your-feet');
      if (e.clean) unlock('not-a-scratch');
      break;
    case 'depth':
      if (count(e.depth) >= TROPHY_GOALS.deep) unlock('deep-delver');
      if (count(e.depth) >= TROPHY_GOALS.deepest) unlock('the-long-dark');
      break;
    case 'legendary':
      unlock('orange-glow');
      break;
    case 'loadout':
      if (hasGearSet(e.worn)) unlock('matched-set');
      if (rareInAllSlots(e.weapons)) unlock('fully-armed');
      break;
    case 'scrap':
      save.counters.scrapped = count(save.counters.scrapped + Math.max(1, count(e.count, 100)), 1e9);
      if (save.counters.scrapped >= TROPHY_GOALS.scraps) unlock('scrap-lord');
      break;
    case 'credits':
      if (count(e.amount) >= TROPHY_GOALS.credits) unlock('heavy-purse');
      break;
    case 'champion':
      unlock('champion');
      break;
    case 'rise':
      unlock('second-wind');
      break;
    case 'mission':
      if (['hunt', 'hold', 'raid', 'mother'].includes(String(e.mission || ''))) unlock('war-party');
      break;
    case 'rank': {
      const rank = String(e.rank || '').toUpperCase();
      if (rank === 'BLADE') unlock('blade');
      if (rank === 'WARBRINGER') unlock('warbringer');
      break;
    }
    case 'streak': {
      const days = count(e.days);
      if (days >= TROPHY_GOALS.streakShort) unlock('three-days');
      if (days >= TROPHY_GOALS.streakWeek) unlock('full-week');
      if (days >= TROPHY_GOALS.streakMonth) unlock('month-of-dust');
      break;
    }
    case 'board':
      unlock('on-the-board');
      break;
    case 'death':
      save.counters.deaths = count(save.counters.deaths + 1, 1e9);
      if (save.counters.deaths >= TROPHY_GOALS.deaths) unlock('back-again');
      break;
    default:
      break;
  }
  return { save, unlocked: got };
}

export const trophyCount = (raw) => {
  const s = normalizeTrophies(raw);
  return TROPHY_IDS.filter((id) => s.unlocked[id]).length;
};

export function trophyCountText(raw) {
  return `${trophyCount(raw)} / ${TROPHY_IDS.length} EARNED`;
}

// Progress on the two trophies that count up over many runs.
export function trophyProgress(raw, id) {
  const s = normalizeTrophies(raw);
  if (id === 'scrap-lord') return { current: Math.min(TROPHY_GOALS.scraps, s.counters.scrapped), goal: TROPHY_GOALS.scraps };
  if (id === 'back-again') return { current: Math.min(TROPHY_GOALS.deaths, s.counters.deaths), goal: TROPHY_GOALS.deaths };
  return null;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function trophyCardHTML(trophy, raw) {
  const save = normalizeTrophies(raw);
  const unlocked = !!save.unlocked[trophy.id];
  const progress = trophyProgress(save, trophy.id);
  const kicker = unlocked ? 'EARNED' : progress ? `${progress.current} / ${progress.goal}` : 'LOCKED';
  return `<article class="codex-page trophy-card ${unlocked ? 'unlocked' : 'locked'}" data-trophy="${trophy.id}">`
    + `<div class="codex-kicker">${kicker}</div><h3>${esc(trophy.name)}</h3><p>${esc(trophy.desc)}</p></article>`;
}

export function trophyListHTML(raw) {
  const save = normalizeTrophies(raw);
  return TROPHIES.map((t) => trophyCardHTML(t, save)).join('');
}

const findTrophy = (id) => TROPHIES.find((t) => t.id === id);

export function createTrophies({ els, state, readStorage, writeStorage, audio, ensurePadFocus }) {
  const queue = [];
  let showing = false;
  let hideTimer = null;
  let stepTimer = null;

  const read = () => normalizeTrophies(readStorage(TROPHY_KEY, null));
  const write = (save) => writeStorage(TROPHY_KEY, save);

  function render() {
    const save = read();
    if (els.trophyCount) els.trophyCount.textContent = trophyCountText(save);
    if (els.trophyList) els.trophyList.innerHTML = trophyListHTML(save);
  }

  function showCard(trophy) {
    if (!els.trophyBanner || !trophy) return;
    els.trophyBanner.innerHTML = `<span class="tb-kicker">TROPHY UNLOCKED</span><b class="tb-name">${esc(trophy.name)}</b><span class="tb-desc">${esc(trophy.desc)}</span>`;
    els.trophyBanner.classList.add('show');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { els.trophyBanner.classList.remove('show'); }, 3200);
  }

  function pump() {
    if (showing || !queue.length) return;
    showing = true;
    const trophy = queue.shift();
    showCard(trophy);
    if (audio) audio.ui();
    stepTimer = setTimeout(() => {
      showing = false;
      pump();
    }, 3500);
  }

  // Apply a game event. Practice never counts. Returns the ids unlocked now.
  function event(ev) {
    if (!ev || state.practice) return [];
    const before = read();
    const res = applyTrophyEvent(before, ev);
    const changed = JSON.stringify(res.save) !== JSON.stringify(before);
    if (changed) write(res.save);
    if (res.unlocked.length) {
      queue.push(...res.unlocked.map(findTrophy).filter(Boolean));
      pump();
      if (state.trophiesOpen) render();
    }
    return res.unlocked;
  }

  function open() {
    if (state.trophiesOpen || state.mode !== 'menu' || state.manualOpen || state.codexOpen || state.historyOpen || state.transferOpen || state.whatsNewOpen) return;
    state.trophiesOpen = true;
    render();
    els.menu.classList.add('hidden');
    els.trophies.classList.remove('hidden');
    if (els.trophiesScroll) els.trophiesScroll.scrollTop = 0;
    ensurePadFocus(true);
    audio.ui();
  }

  // Hide at once, with no focus or sound (a run started, or the title was chosen).
  function reset() {
    state.trophiesOpen = false;
    if (els.trophies) els.trophies.classList.add('hidden');
    clearTimeout(hideTimer);
    clearTimeout(stepTimer);
    queue.length = 0;
    showing = false;
    if (els.trophyBanner) els.trophyBanner.classList.remove('show');
  }

  function close() {
    if (!state.trophiesOpen) return;
    reset();
    if (state.mode === 'menu') els.menu.classList.remove('hidden');
    audio.ui();
  }

  return { event, open, close, reset, render, list: read };
}
