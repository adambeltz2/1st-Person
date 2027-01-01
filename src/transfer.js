// Save transfer: a text code with local records, settings, trophies, echoes and
// run history. The code never holds the Daily Pit best, the daily streak or the
// Weekly Challenge best.
import { normalizeSettings } from './settings.js';
import { TROPHY_IDS, normalizeTrophies, mergeTrophies } from './trophies.js';
import { normalizeHistory, mergeHistory } from './history.js';
import { normalizeEchoes, mergeEchoes } from './echoes.js';

export const TRANSFER_PREFIX = 'DB1-';
const CODE_MAX = 100000; // room for a full run history, echoes with guns and every trophy
const RECORD_MAX = { bestWave: 9999, totalKills: 1e9, legendaries: 1e9 };
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const toBase64Url = (text) => {
  const bytes = new TextEncoder().encode(text);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += B64[a >> 2] + B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    if (b !== undefined) out += B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    if (c !== undefined) out += B64[c & 63];
  }
  return out;
};

// Returns null for anything that is not clean unpadded base64url text.
const fromBase64Url = (code) => {
  if (!/^[A-Za-z0-9_-]+$/.test(code) || code.length % 4 === 1) return null;
  const bytes = [];
  for (let i = 0; i < code.length; i += 4) {
    const c = [0, 1, 2, 3].map((k) => (i + k < code.length ? B64.indexOf(code[i + k]) : -1));
    bytes.push((c[0] << 2) | (c[1] >> 4));
    if (c[2] >= 0) bytes.push(((c[1] & 15) << 4) | (c[2] >> 2));
    if (c[3] >= 0) bytes.push(((c[2] & 3) << 6) | c[3]);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
  } catch (err) {
    return null;
  }
};

const count = (v, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0;
};

// Local records: best depth, lifetime kills and legendaries found.
export function normalizeRecord(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    bestWave: count(r.bestWave, RECORD_MAX.bestWave),
    totalKills: count(r.totalKills, RECORD_MAX.totalKills),
    legendaries: count(r.legendaries, RECORD_MAX.legendaries),
  };
}

const defaultSettings = normalizeSettings({});

// One text code: DB1- plus base64url JSON. Only settings that differ from the
// defaults are stored, so codes without extra save data stay short. Daily Pit and
// Weekly Challenge data is never read.
export function encodeSave(save) {
  const r = normalizeRecord(save?.record);
  const s = normalizeSettings(save?.settings);
  const changed = {};
  for (const key of Object.keys(defaultSettings)) {
    if (JSON.stringify(s[key]) !== JSON.stringify(defaultSettings[key])) changed[key] = s[key];
  }
  const t = normalizeTrophies(save?.trophies);
  const unlocked = TROPHY_IDS.filter((id) => t.unlocked[id]);
  const echoes = mergeEchoes([], save?.echoes);
  const history = normalizeHistory(save?.history);
  const data = { v: 1, r: [r.bestWave, r.totalKills, r.legendaries], s: changed };
  if (unlocked.length || t.counters.scrapped || t.counters.deaths) {
    data.t = [unlocked, t.counters.scrapped, t.counters.deaths];
  }
  if (echoes.length) data.e = echoes;
  if (history.length) data.h = history;
  return TRANSFER_PREFIX + toBase64Url(JSON.stringify(data));
}

// Read a code. Returns { ok: true, record, settings, trophies, echoes, history }
// or { ok: false, error }. Old codes without the last three fields still import.
export function decodeSave(input) {
  const code = String(input ?? '').trim();
  const damaged = { ok: false, error: 'That save code is damaged. Copy it again.' };
  if (!code) return { ok: false, error: 'Paste a save code first.' };
  if (code.length > CODE_MAX) return damaged;
  if (!code.startsWith(TRANSFER_PREFIX)) return { ok: false, error: 'That is not a DUST & BONE save code.' };
  const json = fromBase64Url(code.slice(TRANSFER_PREFIX.length));
  if (json === null) return damaged;
  let data;
  try {
    data = JSON.parse(json);
  } catch (err) {
    return damaged;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return damaged;
  if (data.v !== 1) return { ok: false, error: Number(data.v) > 1 ? 'That save code is from a newer version of the game.' : 'That save code is damaged. Copy it again.' };
  if (!Array.isArray(data.r) || data.r.length !== 3 || !data.r.every((n) => typeof n === 'number' && Number.isFinite(n))
    || !data.s || typeof data.s !== 'object' || Array.isArray(data.s)) {
    return { ok: false, error: 'That save code is missing records or settings.' };
  }
  let trophies = normalizeTrophies(null);
  if (data.t !== undefined) {
    if (!Array.isArray(data.t) || data.t.length !== 3 || !Array.isArray(data.t[0]) || data.t[0].some((id) => typeof id !== 'string')
      || !Number.isFinite(data.t[1]) || !Number.isFinite(data.t[2])) return damaged;
    const unlocked = {};
    for (const id of data.t[0]) unlocked[id] = true;
    trophies = normalizeTrophies({ unlocked, counters: { scrapped: data.t[1], deaths: data.t[2] } });
  }
  let echoes = [];
  if (data.e !== undefined) {
    const clean = Array.isArray(data.e) ? normalizeEchoes(data.e) : [];
    if (!Array.isArray(data.e) || clean.length !== data.e.length) return damaged;
    echoes = mergeEchoes([], clean);
  }
  let history = [];
  if (data.h !== undefined) {
    if (!Array.isArray(data.h)) return damaged;
    history = normalizeHistory(data.h);
    if (history.length !== data.h.length) return damaged;
  }
  return {
    ok: true,
    record: normalizeRecord({ bestWave: data.r[0], totalKills: data.r[1], legendaries: data.r[2] }),
    settings: normalizeSettings(data.s),
    trophies,
    echoes,
    history,
  };
}

// Merge a decoded code into the current save: records and trophies keep the best
// of both, echoes and run history are added together, and settings come from the
// code, since the player asked for it.
export function mergeTransfer(current, imported) {
  const cur = normalizeRecord(current?.record);
  const imp = normalizeRecord(imported?.record);
  return {
    record: {
      bestWave: Math.max(cur.bestWave, imp.bestWave),
      totalKills: Math.max(cur.totalKills, imp.totalKills),
      legendaries: Math.max(cur.legendaries, imp.legendaries),
    },
    settings: normalizeSettings(imported?.settings),
    trophies: mergeTrophies(current?.trophies, imported?.trophies),
    echoes: mergeEchoes(current?.echoes, imported?.echoes),
    history: mergeHistory(current?.history, imported?.history),
  };
}

// Plain text for the status line after a good import.
export function transferReport(record) {
  const r = normalizeRecord(record);
  return `Imported. Best depth ${r.bestWave}, ${r.totalKills} kills, ${r.legendaries} legendaries. Settings restored.`;
}
