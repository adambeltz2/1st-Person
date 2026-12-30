// The "what's new" note on the title screen: shown once per version to a returning
// player after a release. The lines come from the current CHANGELOG section at build
// time, with issue numbers and simple markdown removed.

export const WHATS_NEW_KEY = 'dust-and-bone-whats-new-v1';
// Saves that show the player has been here before. Device-only settings are not here,
// so a fresh browser in a test or a first launch is not mistaken for a returning player.
export const PLAYED_KEYS = [
  'dust-and-bone-record-v1',
  'dust-and-bone-history-v1',
  'dust-and-bone-run-v1',
  'dust-and-bone-daily-v1',
  'dust-and-bone-weekly-v1',
  'dust-and-bone-streak-v1',
  'dust-and-bone-champion-v1',
  'dust-and-bone-war-v1',
  'dust-and-bone-practice-v1',
  'dust-and-bone-echoes-v1',
];

const plain = (s) => String(s)
  .replace(/\*\*([^*]+)\*\*/g, '$1')
  .replace(/`([^`]+)`/g, '$1')
  .trim();

// The player-facing lines of one released version, at most four.
export function releaseNotes(version, changelog) {
  const v = String(version || '').replace(/^v/, '');
  const text = String(changelog || '');
  if (!v || v === 'dev' || !text) return [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((line) => line.startsWith(`## [${v}]`));
  if (start < 0) return [];
  let end = lines.findIndex((line, i) => i > start && /^## \[/.test(line));
  if (end < 0) end = lines.length;
  const notes = [];
  for (const line of lines.slice(start + 1, end)) {
    if (!line.startsWith('- ')) continue;
    const textLine = plain(line.slice(2).replace(/\s*\(#\d+(?:,\s*#\d+)*\)(?=\.?$)/, ''));
    if (textLine) notes.push(textLine);
  }
  return notes.slice(0, 4);
}

// Show when the stored version is behind or missing for an existing player.
export function shouldShowWhatsNew({ lastVersion = null, version, returning = false } = {}) {
  const current = String(version || '').replace(/^v/, '');
  if (!current || current === 'dev') return false;
  const last = String(lastVersion || '').replace(/^v/, '');
  if (!last && !returning) return false;
  return last !== current;
}

export function createWhatsNew({ els, state, version, notes = [], readStorage, writeStorage, played = () => false, audio, ensurePadFocus }) {
  function close() {
    if (!state.whatsNewOpen) return;
    state.whatsNewOpen = false;
    els.whatsNew.classList.add('hidden');
    audio.ui();
  }

  // Hide at once, with no sound (a run started, or the title was chosen).
  function reset() {
    state.whatsNewOpen = false;
    if (els.whatsNew) els.whatsNew.classList.add('hidden');
  }

  // Mark this version as seen, then open the note only if it is due.
  function showIfNeeded() {
    const lastVersion = readStorage(WHATS_NEW_KEY, null);
    const show = shouldShowWhatsNew({ lastVersion, version, returning: !!played() });
    writeStorage(WHATS_NEW_KEY, version);
    const lines = Array.isArray(notes) ? notes : [];
    if (!show || !lines.length || !els.whatsNew) return false;
    state.whatsNewOpen = true;
    if (els.whatsNewVersion) els.whatsNewVersion.textContent = `v${version}`;
    if (els.whatsNewList) {
      els.whatsNewList.replaceChildren(...lines.map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
    }
    els.whatsNew.classList.remove('hidden');
    if (ensurePadFocus) ensurePadFocus(true);
    return true;
  }

  return { showIfNeeded, close, reset };
}
