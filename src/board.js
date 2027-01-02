// The scoreboard (docs/CLOUD-SAVES.md): opt-in, signed-in players only, under a random
// name made from the account's id. The Google name and email are never written to it.
// Scores come from the player's own browser, so the rules can only refuse impossible ones.

const FIRST = ['Rusty', 'Dusty', 'Ashen', 'Iron', 'Salty', 'Hollow', 'Grim', 'Copper', 'Scrap', 'Bone', 'Silent', 'Wild', 'Burnt', 'Crooked', 'Lone', 'Lucky', 'Quick', 'Stray', 'Sable', 'Amber', 'Gravel', 'Howling', 'Patched', 'Red'];
const SECOND = ['Vulture', 'Coyote', 'Rattler', 'Jackal', 'Lantern', 'Anvil', 'Crow', 'Mule', 'Ember', 'Drifter', 'Wrench', 'Boar', 'Raven', 'Badger', 'Hound', 'Scorpion', 'Piston', 'Gambler', 'Pilgrim', 'Lizard', 'Magpie', 'Buzzard', 'Hammer', 'Moth'];

export const SHOWN = 20; // rows on screen
export const FETCHED = 50; // rows read, the most the database rules allow

// The same account always gets the same name, on every device.
export function boardName(uid) {
  let h = 2166136261;
  for (const ch of String(uid)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const a = FIRST[h % FIRST.length];
  const b = SECOND[Math.floor(h / FIRST.length) % SECOND.length];
  const n = 100 + (Math.floor(h / (FIRST.length * SECOND.length)) % 900);
  return `${a} ${b} ${n}`;
}

const whole = (v, max) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(0, Math.floor(Number(v)))) : 0);
export const scoreEntry = (name, depth, kills) => ({ name, depth: whole(depth, 9999), kills: whole(kills, 1e9) });

// Deepest first, then most kills.
export const rankRows = (rows) => [...rows].sort((a, b) => b.depth - a.depth || b.kills - a.kills).slice(0, SHOWN);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export function rowsHTML(rows, myName, killsLabel = 'KILLS') {
  if (!rows.length) return '<li class="board-empty">No scores yet. Be the first.</li>';
  return rankRows(rows).map((r, i) => `<li class="${r.name === myName ? 'is-me' : ''}"><span>${i + 1}</span><b>${esc(r.name)}</b><span>DEPTH ${whole(r.depth, 9999)}</span><span>${whole(r.kills, 1e9)} ${killsLabel}</span></li>`).join('');
}

export function createBoard({ els, state, audio, ensurePadFocus, today, thisWeek, fetchBoard, joinBoard, leaveBoard, signIn, onJoin = null }) {
  const $ = (id) => document.getElementById(id);
  const root = $('board'), list = $('board-list'), note = $('board-note'), action = $('btn-board-join');
  const tabs = { daily: $('btn-board-daily'), weekly: $('btn-board-weekly'), deep: $('btn-board-deep') };
  let tab = 'daily';
  let data = null;

  function render() {
    for (const [key, button] of Object.entries(tabs)) {
      button.classList.toggle('is-on', key === tab);
      button.setAttribute('aria-pressed', String(key === tab));
    }
    if (!data) { list.innerHTML = '<li class="board-empty">Loading…</li>'; note.textContent = ''; action.classList.add('hidden'); return; }
    if (data.error) { list.innerHTML = `<li class="board-empty">${esc(data.error)}</li>`; note.textContent = ''; action.classList.add('hidden'); return; }
    list.innerHTML = !data[tab] ? '<li class="board-empty">This board is not open yet.</li>' : rowsHTML(data[tab], data.joined ? data.name : '', tab === 'deep' ? 'TOTAL KILLS' : 'KILLS');
    note.textContent = !data.signedIn ? 'Sign in to post your scores under a random name.'
      : data.joined ? `You are ${data.name}. Your scores post by themselves.`
        : `Join as ${data.name}. Only that name and your scores are shown, never your Google name or email.`;
    action.textContent = !data.signedIn ? 'SIGN IN WITH GOOGLE' : data.joined ? 'LEAVE THE SCOREBOARD' : 'JOIN THE SCOREBOARD';
    action.className = data.joined ? 'btn btn-ghost' : 'btn btn-primary';
    action.disabled = false;
  }

  async function load() {
    const result = await fetchBoard(today(), thisWeek());
    if (!state.boardOpen) return;
    data = result;
    render();
  }

  function open() {
    if (state.boardOpen || state.mode !== 'menu' || state.manualOpen || state.trophiesOpen || state.codexOpen || state.historyOpen || state.transferOpen || state.whatsNewOpen) return;
    state.boardOpen = true;
    data = null;
    render();
    els.menu.classList.add('hidden');
    root.classList.remove('hidden');
    ensurePadFocus(true);
    audio.ui();
    load();
  }

  function reset() {
    state.boardOpen = false;
    root.classList.add('hidden');
  }

  function close() {
    if (!state.boardOpen) return;
    reset();
    if (state.mode === 'menu') els.menu.classList.remove('hidden');
    audio.ui();
  }

  $('btn-board').addEventListener('click', open);
  $('btn-board-close').addEventListener('click', close);
  for (const [key, button] of Object.entries(tabs)) button.addEventListener('click', () => { tab = key; render(); audio.ui(); });
  action.addEventListener('click', async () => {
    if (!data || data.error) return;
    if (!data.signedIn) { signIn(); close(); return; }
    const joining = !data.joined;
    action.disabled = true;
    await (joining ? joinBoard() : leaveBoard(today(), thisWeek()));
    await load();
    if (joining && data && data.joined && onJoin) onJoin();
  });

  return { open, close, reset };
}
