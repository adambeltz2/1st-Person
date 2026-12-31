// Lifetime play stats: play-throughs, deaths, floors and so on. They are counted on this
// device for everyone and copied to the Google account when signed in. Plain functions, so
// `npm run check` can test them.

export const CAREER_KEY = 'dust-and-bone-career-v1';
// Every number here is also named in firestore.rules.
export const CAREER_FIELDS = ['runs', 'deaths', 'wins', 'floors', 'kills', 'deepest', 'level', 'seconds'];

const whole = (v) => (Number.isFinite(Number(v)) ? Math.min(1e9, Math.max(0, Math.floor(Number(v)))) : 0);

export function normalizeCareer(c) {
  return Object.fromEntries(CAREER_FIELDS.map((k) => [k, whole(c?.[k])]));
}

// Two copies of one career: keep the higher of each number, so nothing is ever lost.
export function mergeCareer(a, b) {
  const x = normalizeCareer(a), y = normalizeCareer(b);
  return Object.fromEntries(CAREER_FIELDS.map((k) => [k, Math.max(x[k], y[k])]));
}

// Count one finished run (a run history entry). `last` remembers what this run already
// added, because a champion can carry on and end the same run a second time.
export function addToCareer(stored, run, level = 0) {
  const c = normalizeCareer(stored);
  if (!run) return { ...c, last: stored?.last || null };
  const before = stored?.last?.id === run.id ? stored.last : null;
  const now = {
    id: run.id,
    floors: whole(run.grades?.swift) + whole(run.grades?.steady) + whole(run.grades?.scraped),
    kills: whole(run.kills),
    seconds: whole(run.seconds),
    died: run.outcome === 'fell' || run.outcome === 'sealed',
    won: !!run.won,
  };
  if (!before) c.runs += 1;
  for (const k of ['floors', 'kills', 'seconds']) c[k] += Math.max(0, now[k] - whole(before?.[k]));
  if (now.died && !before?.died) c.deaths += 1;
  if (now.won && !before?.won) c.wins += 1;
  c.deepest = Math.max(c.deepest, whole(run.depth));
  c.level = Math.max(c.level, whole(level));
  return { ...c, last: now };
}

export function careerLine(stored) {
  const c = normalizeCareer(stored);
  const n = (value, word) => `${value} ${word}${value === 1 ? '' : 'S'}`;
  return [
    n(c.runs, 'PLAY-THROUGH'), n(c.deaths, 'DEATH'), n(c.wins, 'WIN'), `${n(c.floors, 'FLOOR')} CLEARED`,
    `DEEPEST DEPTH ${c.deepest}`, `TOP LEVEL ${c.level}`, n(c.kills, 'KILL'),
  ].join(' · ');
}
