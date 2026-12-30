// Run seeds and the Daily Pit. A seed fixes every floor of a run: layout, enemies
// and champions. Loot drops stay random.
export const GAME_URL = 'https://adambeltz2.github.io/1st-Person/';

const hash = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
};

// Accept whatever a player types. Returns null for an empty field.
export function parseSeed(text) {
  const label = String(text ?? '').trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 32);
  if (!label) return null;
  const seed = /^\d{1,10}$/.test(label) ? Number(label) >>> 0 : hash(label);
  return { seed, label };
}

export function randomSeed() {
  const seed = (Math.random() * 0xffffffff) >>> 0;
  return { seed, label: String(seed) };
}

// The same for everyone on a given UTC day.
export function dailySeed(now = new Date()) {
  const date = now.toISOString().slice(0, 10);
  return { ...parseSeed(`DAILY ${date}`), date };
}

// The Weekly Challenge: one seed for everyone in the same UTC week (Monday to Sunday).
export function weekKey(now = new Date()) {
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = date.getUTCDay() || 7; // Monday = 1 ... Sunday = 7
  date.setUTCDate(date.getUTCDate() - (day - 1));
  return date.toISOString().slice(0, 10);
}

export function weeklySeed(now = new Date()) {
  const week = weekKey(now);
  return { ...parseSeed(`WEEKLY ${week}`), week };
}

export function floorSeed(runSeed, depth) {
  return hash(`${runSeed >>> 0}:${depth}`);
}

// Build a shareable link that opens the game with a seed filled in.
export function seedLinkText(label, baseUrl = GAME_URL) {
  const parsed = parseSeed(label);
  if (!parsed) return '';
  let url;
  try { url = new URL(baseUrl); } catch { url = new URL(GAME_URL); }
  url.search = '';
  url.hash = '';
  url.searchParams.set('seed', parsed.label);
  return url.toString();
}

// Read a seed link's query string. Returns null when there is no seed parameter,
// { ok: false } when the seed is empty or too long, and { ok: true, label } when valid.
export function readSeedLink(search = '') {
  const params = new URLSearchParams(search);
  if (!params.has('seed')) return null;
  const clean = String(params.get('seed') ?? '').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 32 || /[\u0000-\u001f\u007f]/.test(clean)) return { ok: false, label: '' };
  return { ok: true, label: parseSeed(clean).label };
}

// Best result for one day's Daily Pit: deeper wins, then more kills.
export function betterDaily(best, result) {
  if (!best || best.date !== result.date) return result;
  if (result.depth !== best.depth) return result.depth > best.depth ? result : best;
  return result.kills > best.kills ? result : best;
}

// Best result for one Weekly Challenge week: deeper wins, then more kills.
export function betterWeekly(best, result) {
  if (!best || best.week !== result.week) return result;
  if (result.depth !== best.depth) return result.depth > best.depth ? result : best;
  return result.kills > best.kills ? result : best;
}

// Daily Pit streak: one count per local day with at least one cleared floor.
const DAY_MS = 86400000;
function dayNumber(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  const check = new Date(t);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return Math.floor(t / DAY_MS);
}
export function localDay(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}
export function normalizeStreak(value) {
  if (!value || typeof value !== 'object' || dayNumber(value.last) === null) return null;
  const count = Number(value.count);
  if (!Number.isFinite(count) || count < 1) return null;
  return { last: value.last, count: Math.min(1000000, Math.floor(count)) };
}
export function updateStreak(prev, today = localDay()) {
  const todayNum = dayNumber(today);
  const s = normalizeStreak(prev);
  if (todayNum === null) return s;
  if (!s) return { last: today, count: 1 };
  const diff = todayNum - dayNumber(s.last);
  if (diff === 0) return s;
  if (diff === 1) return { last: today, count: s.count + 1 };
  return { last: today, count: 1 };
}
export function currentStreak(streak, today = localDay()) {
  const todayNum = dayNumber(today);
  const s = normalizeStreak(streak);
  if (!s || todayNum === null) return 0;
  const diff = todayNum - dayNumber(s.last);
  return diff === 0 || diff === 1 ? s.count : 0;
}
export function streakText(count) {
  const n = Number.isFinite(count) ? Math.floor(count) : 0;
  if (n < 1) return '';
  return `Daily streak: ${n} ${n === 1 ? 'day' : 'days'}`;
}

// Plain text a player can paste anywhere. It holds nothing about the player.
export function runSummary({ outcome, depth, kills, seed, dailyDate, weeklyWeek, twist, gun, seconds, grades }) {
  const g = grades || {};
  const time = `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, '0')}`;
  return [
    `DUST & BONE${dailyDate ? ` · Daily Pit ${dailyDate}` : ''}${weeklyWeek ? ` · Weekly Challenge ${weeklyWeek}` : ''}${twist ? ` · ${twist}` : ''}`,
    `${outcome} at depth ${depth} · ${kills} kills · ${time}`,
    `Swift ${g.swift || 0} / Steady ${g.steady || 0} / Scraped ${g.scraped || 0}`,
    `Best gun: ${gun || 'none'}`,
    `Seed: ${seed}`,
    GAME_URL,
  ].join('\n');
}

// Fast clicking on a semi-automatic gun: a click that lands just before the gun is
// ready waits this long for the next shot instead of being thrown away.
export const FIRE_BUFFER_MS = 120;
export function bufferedClick(now, clickAt, justPressed) {
  if (justPressed) return true;
  return clickAt >= 0 && now >= clickAt && now - clickAt <= FIRE_BUFFER_MS;
}
