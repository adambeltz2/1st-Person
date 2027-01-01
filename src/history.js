// Run history: the last 20 Pit runs, kept on this device only. War missions and boss
// practice are not runs. The list rules are plain functions so `npm run check` can test them.

import { GAME_URL } from './run.js';

export const HISTORY_KEY = 'dust-and-bone-history-v1';
const KEY = HISTORY_KEY;
export const HISTORY_CAP = 20;
export const FLOOR_CAP = 40; // floor times kept for one run, newest last
const GRADES = ['swift', 'steady', 'scraped'];
const OUTCOMES = { won: 'WON', fell: 'FELL', sealed: 'SEALED IN', quit: 'QUIT' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const count = (v, max = 1e9) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(0, Math.floor(Number(v)))) : 0);

// Make a stored or new entry safe to show: known keys, plain numbers, short text.
export function normalizeRun(r) {
  if (!r || typeof r !== 'object' || !OUTCOMES[r.outcome]) return null;
  return {
    id: count(r.id, Number.MAX_SAFE_INTEGER),
    seed: String(r.seed ?? '').slice(0, 40),
    daily: !!r.daily,
    weekly: !!r.weekly,
    outcome: r.outcome,
    won: !!r.won || r.outcome === 'won',
    depth: count(r.depth, 9999),
    kills: count(r.kills),
    seconds: count(r.seconds),
    grades: Object.fromEntries(GRADES.map((g) => [g, count(r.grades?.[g])])),
    gun: typeof r.gun === 'string' && r.gun ? r.gun.slice(0, 80) : null,
    echoEarned: count(r.echoEarned), echoSpent: count(r.echoSpent),
    floors: (Array.isArray(r.floors) ? r.floors : []).slice(-FLOOR_CAP)
      .map((f) => ({ d: count(f?.d, 9999), s: count(f?.s), g: GRADES.includes(f?.g) ? f.g : 'scraped' })),
  };
}

export const normalizeHistory = (list) => (Array.isArray(list) ? list.map(normalizeRun).filter(Boolean).slice(0, HISTORY_CAP) : []);

// Merge two lists: each run kept once, a win beats a loss, newest first, at most 20.
export function mergeHistory(a, b) {
  const byId = new Map();
  for (const run of [...normalizeHistory(a), ...normalizeHistory(b)]) {
    const old = byId.get(run.id);
    if (!old || (run.won && !old.won)) byId.set(run.id, run);
  }
  return [...byId.values()].sort((x, y) => y.id - x.id).slice(0, HISTORY_CAP);
}

// Newest first. A run already listed (one that went on after winning) is updated.
export function addRun(list, entry) {
  const run = normalizeRun(entry);
  const rest = normalizeHistory(list);
  if (!run) return rest;
  const before = rest.find((r) => r.id === run.id);
  if (before?.won) run.won = true;
  return [run, ...rest.filter((r) => r.id !== run.id)].slice(0, HISTORY_CAP);
}

export function historyTotals(list) {
  const runs = normalizeHistory(list);
  return {
    runs: runs.length,
    deepest: runs.reduce((n, r) => Math.max(n, r.depth), 0),
    kills: runs.reduce((n, r) => n + r.kills, 0),
    swift: runs.reduce((n, r) => n + r.grades.swift, 0),
    steady: runs.reduce((n, r) => n + r.grades.steady, 0),
    scraped: runs.reduce((n, r) => n + r.grades.scraped, 0),
  };
}

export const runTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const echoText = (r) => (r.echoEarned || r.echoSpent ? `echo time earned ${runTime(r.echoEarned)} / spent ${runTime(r.echoSpent)}` : '');

export function totalsHTML(list) {
  const t = historyTotals(list);
  return [['RUNS', t.runs], ['DEEPEST DEPTH', t.deepest || '—'], ['KILLS', t.kills], ['SWIFT / STEADY / SCRAPED', `${t.swift} / ${t.steady} / ${t.scraped}`]]
    .map(([label, value]) => `<div class="record-cell"><span>${label}</span><b>${value}</b></div>`).join('');
}

export function runHTML(entry) {
  const r = normalizeRun(entry);
  if (!r) return '';
  const floors = r.floors.map((f) => `<li class="floor-${f.g}" title="${f.g.toUpperCase()}">${f.d} · ${runTime(f.s)}</li>`).join('');
  return `<article class="codex-page history-run${r.won ? ' unlocked' : ''}" data-run="${r.id}">`
    + `<div class="codex-kicker">${r.weekly ? 'WEEKLY CHALLENGE · ' : r.daily ? 'DAILY PIT · ' : ''}SEED ${esc(r.seed)}</div>`
    + `<h3>${r.won ? '♛ ' : ''}${OUTCOMES[r.outcome]} AT DEPTH ${r.depth}</h3>`
    + `<p>${r.kills} kills · ${runTime(r.seconds)} · ${r.gun ? esc(r.gun) : 'no gun'}</p>`
    + (echoText(r) ? `<p>${echoText(r)}</p>` : '')
    + (floors ? `<ul class="history-floors" aria-label="Floor clear times">${floors}</ul>` : '')
    + `<div class="history-card-row"><button class="chip-btn history-card-btn" type="button" data-card="${r.id}">SAVE CARD</button></div>`
    + '</article>';
}

// Totals per depth from the floor logs in the listed runs, lowest depth first.
// Runs that ended at a depth but cleared no floor there still count as ended.
export function depthTotals(list) {
  const runs = normalizeHistory(list);
  const byDepth = new Map();
  const row = (depth) => {
    if (!byDepth.has(depth)) byDepth.set(depth, { depth, floors: 0, seconds: 0, swift: 0, steady: 0, scraped: 0, ended: 0 });
    return byDepth.get(depth);
  };
  for (const r of runs) {
    for (const f of r.floors) {
      const t = row(f.d);
      t.floors += 1;
      t.seconds += f.s;
      t[f.g] += 1;
    }
    if (r.depth > 0) row(r.depth).ended += 1;
  }
  return [...byDepth.values()].sort((a, b) => a.depth - b.depth);
}

// Every listed run as plain text, to paste into a bug report or balance note, plus
// a short totals section per depth. It holds nothing about the player.
export function historyReport(list, version) {
  const runs = normalizeHistory(list);
  const lines = [`DUST & BONE v${version} · run report · ${runs.length} run${runs.length === 1 ? '' : 's'}`, ...runs.map((r) => [
    `${r.weekly ? 'Weekly · ' : r.daily ? 'Daily · ' : ''}seed ${r.seed} · ${OUTCOMES[r.outcome].toLowerCase()} at depth ${r.depth}${r.won ? ' · champion' : ''} · ${r.kills} kills · ${runTime(r.seconds)} · ${r.gun || 'no gun'}`,
    `  grades swift ${r.grades.swift} / steady ${r.grades.steady} / scraped ${r.grades.scraped}`,
    ...(echoText(r) ? [`  ${echoText(r)}`] : []),
    ...(r.floors.length ? [`  floors ${r.floors.map((f) => `${f.d}:${runTime(f.s)} ${f.g}`).join(', ')}`] : []),
  ].join('\n'))];
  const totals = depthTotals(runs);
  if (totals.length) {
    lines.push('depth totals', ...totals.map((t) => `  depth ${t.depth}: ${t.floors} floor${t.floors === 1 ? '' : 's'} · clear time ${runTime(t.seconds)} · avg ${t.floors ? runTime(Math.round(t.seconds / t.floors)) : '—'} · swift ${t.swift} / steady ${t.steady} / scraped ${t.scraped} · ${t.ended} run${t.ended === 1 ? '' : 's'} ended here`));
  }
  return lines.join('\n');
}

// What a share card holds for one run. No player details: only the run itself.
export function runCard(entry) {
  const r = normalizeRun(entry);
  if (!r) return null;
  return {
    id: r.id,
    filename: `dust-and-bone-run-${r.id}.png`,
    kicker: `${r.weekly ? 'WEEKLY CHALLENGE · ' : r.daily ? 'DAILY PIT · ' : ''}SEED ${r.seed}`,
    title: `${OUTCOMES[r.outcome]} AT DEPTH ${r.depth}`,
    stats: [
      { label: 'DEPTH', value: String(r.depth) },
      { label: 'KILLS', value: String(r.kills) },
      { label: 'TIME', value: runTime(r.seconds) },
      { label: 'BEST GUN', value: r.gun || 'none' },
    ],
    grades: `${r.grades.swift} SWIFT · ${r.grades.steady} STEADY · ${r.grades.scraped} SCRAPED`,
    footer: `DUST & BONE · ${GAME_URL}`,
  };
}

// Shrink text until it fits a width, then cut it with an ellipsis if it still does not.
function fitText(ctx, text, maxWidth, startSize, weight, family, minSize = 16) {
  let size = startSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  let out = String(text);
  if (ctx.measureText(out).width > maxWidth) {
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
    out = `${out}…`;
  }
  return out;
}

function drawRunCard(card) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const display = "'Bangers', Impact, sans-serif";
  const ui = "'Rajdhani', 'Trebuchet MS', sans-serif";
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#1a1118');
  bg.addColorStop(0.55, '#0b070c');
  bg.addColorStop(1, '#1c120e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);
  const glow = ctx.createRadialGradient(1000, 560, 20, 1000, 560, 520);
  glow.addColorStop(0, 'rgba(217, 164, 60, 0.26)');
  glow.addColorStop(1, 'rgba(217, 164, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = 'rgba(240, 225, 200, 0.05)';
  ctx.lineWidth = 2;
  for (let x = -630; x < 1200; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, 630);
    ctx.lineTo(x + 630, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = '#d9a43c';
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, 1156, 586);
  ctx.strokeStyle = 'rgba(240, 225, 200, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, 1132, 562);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd56b';
  ctx.font = `400 62px ${display}`;
  ctx.fillText('DUST & BONE', 70, 118);
  ctx.fillStyle = '#c9b08d';
  ctx.font = `700 24px ${ui}`;
  ctx.fillText(fitText(ctx, card.kicker, 1040, 24, '700', ui, 16), 72, 160);
  ctx.fillStyle = '#f6ecd8';
  ctx.fillText(fitText(ctx, card.title, 1060, 84, '400', display, 44), 70, 282);
  ctx.fillStyle = '#d9a43c';
  ctx.fillRect(70, 312, 1060, 4);
  const boxW = 252, gap = 18, y = 350, h = 150;
  card.stats.forEach((s, i) => {
    const x = 70 + i * (boxW + gap);
    ctx.fillStyle = 'rgba(20, 14, 18, 0.78)';
    ctx.fillRect(x, y, boxW, h);
    ctx.strokeStyle = 'rgba(240, 225, 200, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, boxW, h);
    ctx.fillStyle = '#b8a594';
    ctx.font = `700 20px ${ui}`;
    ctx.fillText(s.label, x + 18, y + 38);
    ctx.fillStyle = '#ffd07b';
    const size = i === 3 ? 34 : 56;
    ctx.fillText(fitText(ctx, s.value, boxW - 36, size, '700', ui, 18), x + 18, y + (i === 3 ? 98 : 114));
  });
  ctx.fillStyle = '#c9b08d';
  ctx.font = `700 22px ${ui}`;
  ctx.fillText(card.grades, 70, 556);
  ctx.fillStyle = '#8a7a6c';
  ctx.font = `600 18px ${ui}`;
  ctx.fillText(card.footer, 70, 586);
  return canvas;
}

export function createHistory({ els, state, readStorage, writeStorage, audio, ensurePadFocus, bestGun, version }) {
  let armed = false; // Clear History was pressed once and waits for the second press

  const list = () => normalizeHistory(readStorage(KEY, []));

  // Call as a run ends.
  function record() {
    const outcome = state.mode === 'dead' ? 'fell' : state.mode === 'sealed' ? 'sealed' : state.victoryShown ? 'won' : 'quit';
    // Leaving before doing anything is not worth a line.
    if (outcome === 'quit' && state.wave <= 1 && !state.run.kills) return;
    state.run.id ||= Date.now();
    const runs = addRun(list(), {
      id: state.run.id, seed: state.seed.label, daily: state.seed.kind === 'daily', weekly: state.seed.kind === 'weekly', outcome, won: state.victoryShown,
      depth: state.wave, kills: state.run.kills, seconds: (performance.now() - state.run.startedAt) / 1000,
      grades: state.run.grades, gun: bestGun()?.name, floors: state.run.floors, echoEarned: state.run.echoEarned, echoSpent: state.run.echoSpent,
    });
    writeStorage(KEY, runs);
    return runs[0];
  }

  function render() {
    const runs = list();
    els.historyTotals.innerHTML = totalsHTML(runs);
    els.historyRuns.innerHTML = runs.length ? runs.map(runHTML).join('') : '<p class="codex-sub">No runs yet. Enter the Pit and come back.</p>';
    els.btnHistoryClear.textContent = armed ? 'PRESS AGAIN TO CLEAR' : 'CLEAR HISTORY';
    els.btnHistoryClear.disabled = !runs.length;
    els.btnHistoryCopy.disabled = !runs.length;
    els.btnHistoryCopy.textContent = 'COPY REPORT';
  }

  function copy() {
    const done = (ok) => { els.btnHistoryCopy.textContent = ok ? 'REPORT COPIED' : 'COPY FAILED'; };
    if (!navigator.clipboard) { done(false); return; }
    navigator.clipboard.writeText(historyReport(list(), version)).then(() => done(true), () => done(false));
    audio.ui();
  }

  // Save one run as a PNG card. Nothing leaves the device.
  function saveCard(id, button) {
    const card = runCard(list().find((r) => r.id === id));
    const done = (ok) => {
      if (button) button.textContent = ok ? 'CARD SAVED' : 'CARD FAILED';
      setTimeout(() => { if (button?.isConnected) button.textContent = 'SAVE CARD'; }, 1400);
    };
    let canvas = null;
    try { canvas = card ? drawRunCard(card) : null; } catch (err) { canvas = null; }
    if (!canvas) { done(false); return; }
    audio.ui();
    try {
      canvas.toBlob((blob) => {
        if (!blob) { done(false); return; }
        try {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = card.filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          done(true);
        } catch (err) {
          done(false);
        }
      }, 'image/png');
    } catch (err) {
      done(false);
    }
  }

  if (els.historyRuns) {
    els.historyRuns.addEventListener('click', (e) => {
      const button = e.target.closest('button[data-card]');
      if (button) saveCard(Number(button.dataset.card), button);
    });
  }

  function open() {
    if (state.historyOpen || state.mode !== 'menu' || state.manualOpen || state.codexOpen) return;
    state.historyOpen = true;
    armed = false;
    render();
    els.menu.classList.add('hidden');
    els.history.classList.remove('hidden');
    els.historyScroll.scrollTop = 0;
    ensurePadFocus(true);
    audio.ui();
  }

  // Hide at once, with no focus or sound (a run started, or the title was chosen).
  function reset() {
    state.historyOpen = false;
    els.history.classList.add('hidden');
  }

  function close() {
    if (!state.historyOpen) return;
    reset();
    if (state.mode === 'menu') els.menu.classList.remove('hidden');
    audio.ui();
  }

  function clear() {
    if (!armed) armed = true;
    else { armed = false; writeStorage(KEY, []); }
    render();
    audio.ui();
  }

  return { record, open, close, reset, clear, copy, list };
}
