// What else follows a Google account: trophies, the saved run and the war party. Each has
// its own database document, so rules that are out of date never block the main save.
// Plain functions, so `npm run check` can test them.
import { normalizeTrophies, mergeTrophies } from './trophies.js';

export const DATA_LIMIT = 300000; // characters of saved run or war party; firestore.rules agrees

const time = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);

// { at, data }: when it last changed, and the save as text. Empty text means "cleared".
export function normalizeSlot(s) {
  const data = typeof s?.data === 'string' && s.data.length <= DATA_LIMIT ? s.data : '';
  return { at: time(s?.at), data };
}

// The newer copy wins, cleared or not, so a finished run never comes back. A tie keeps
// the one that still holds something.
export function mergeRun(local, cloud) {
  const l = normalizeSlot(local), c = normalizeSlot(cloud);
  if (c.at > l.at) return c;
  if (c.at === l.at && !l.data) return c;
  return l;
}

const parse = (text) => {
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' ? v : null;
  } catch (err) { return null; }
};

// The newer war party's guns, gear and credits, with the most wins and glory of either.
export function mergeWar(local, cloud) {
  const newer = mergeRun(local, cloud);
  const a = parse(normalizeSlot(local).data), b = parse(normalizeSlot(cloud).data);
  if (!a) return b ? normalizeSlot(cloud) : normalizeSlot(local);
  if (!b) return normalizeSlot(local);
  const base = parse(newer.data) || a;
  const won = {};
  for (const key of new Set([...Object.keys(a.won || {}), ...Object.keys(b.won || {})])) {
    won[key] = Math.max(Number(a.won?.[key]) || 0, Number(b.won?.[key]) || 0);
  }
  const data = JSON.stringify({ ...base, won, glory: Math.max(Number(a.glory) || 0, Number(b.glory) || 0) });
  return { at: newer.at, data: data.length <= DATA_LIMIT ? data : newer.data };
}

// Trophies are stored as a list, so a new trophy never needs new database rules.
const fromDoc = (d) => ({
  unlocked: Object.fromEntries((Array.isArray(d?.ids) ? d.ids : []).map((id) => [id, true])),
  counters: { scrapped: d?.scrapped, deaths: d?.deaths },
});
export function trophyDoc(save) {
  const t = normalizeTrophies(save);
  return { ids: Object.keys(t.unlocked).sort(), scrapped: t.counters.scrapped, deaths: t.counters.deaths };
}
export const mergeTrophyDocs = (local, cloud) => trophyDoc(mergeTrophies(fromDoc(local), fromDoc(cloud)));
export const trophiesFromDoc = (d) => normalizeTrophies(fromDoc(d));

export const EXTRAS = [
  { name: 'trophies', collection: 'trophies', merge: mergeTrophyDocs },
  { name: 'run', collection: 'runs', merge: mergeRun },
  { name: 'war', collection: 'war', merge: mergeWar },
];
