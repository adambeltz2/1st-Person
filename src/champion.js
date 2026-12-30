// Becoming champion: the story told after The Pulpit falls, and the saved profile that
// remembers it. This is the end of Act 1 (see docs/CAMPAIGN.md).

// Saved as { since, gun, seed, kills }: when the player first won, and how.
const KEY = 'dust-and-bone-champion-v1';

export const STORY = [
  ['THE PIT', 'THE PREACHER LAUGHS', 'The Pulpit is down. Its preacher is still smiling. “Good,” he says, and closes his eyes. “You’ll do.”'],
  ['THE GATE', 'THIS ONE LEADS UP', 'Every gate so far took you deeper. This one opens on cold air and a red sky. Riders are waiting at the top. They have been waiting a long time.'],
  ['MARSHAL VEY', '“IT WAS NEVER A PRISON”', '“It is a trial,” says the woman at their head. “I keep the Choir to run it. I need a champion, and you are still breathing.”'],
  ['THE WARLANDS', '“THREE WARLORDS HOLD THIS LAND”', '“The Iron Mother. The Tithe King. Sister Cinder. Break them, and every fire will know your name. Glory is the only pay here, and you earn it by killing.”'],
];

export function createChampion({ els, readStorage, writeStorage, removeStorage, record, audio, onChange }) {
  let page = -1; // the story page on screen, or -1 when the story is not being told

  const profile = () => {
    const saved = readStorage(KEY, null);
    return saved && saved.since ? saved : null;
  };
  // How many rank-up credit rewards were already paid (see RANKS in src/glory.js).
  const rankRewards = () => Math.max(0, Math.floor(profile()?.rankRewards || 0));

  // Remember a paid rank in the profile so the cloud save carries it to other devices.
  // A champion from before profiles existed gets one so the count is still kept.
  function setRankRewards(count) {
    const saved = profile() || { since: new Date().toISOString(), gun: null, seed: '', kills: 0 };
    if ((saved.rankRewards || 0) === count) return;
    writeStorage(KEY, { ...saved, rankRewards: count });
    if (onChange) onChange();
  }
  // Clearing depth 10 before this update counts too.
  const isChampion = () => !!profile() || record.bestWave >= 10;

  function render() {
    const [kicker, title, text] = STORY[page];
    els.storyKicker.textContent = kicker;
    els.storyTitle.textContent = title;
    els.storyText.textContent = text;
    els.storyDots.textContent = STORY.map((_, i) => (i === page ? '◆' : '◇')).join(' ');
    els.storyNext.textContent = page === STORY.length - 1 ? 'TAKE THE TITLE' : 'NEXT';
    // Restart the fade on each page.
    els.story.classList.remove('turn');
    void els.story.offsetWidth;
    els.story.classList.add('turn');
  }

  // Call as the victory screen opens. The first win is saved at once, so leaving
  // in the middle of the story loses nothing.
  function begin(details) {
    if (!profile()) {
      writeStorage(KEY, { since: new Date().toISOString(), ...details, rankRewards: 0 });
      if (onChange) onChange();
    }
    page = 0;
    els.victory.classList.add('telling');
    render();
  }

  function finish() {
    page = -1;
    els.victory.classList.remove('telling');
  }

  function next() {
    if (page < 0) return;
    audio.ui();
    if (page === STORY.length - 1) finish();
    else { page++; render(); }
  }

  // Take a profile merged from the cloud save, or clear it when the cloud has none.
  function adopt(saved) {
    if (saved) writeStorage(KEY, saved);
    else if (removeStorage) removeStorage(KEY);
  }

  const note = () => (isChampion() ? '♛ CHAMPION OF THE PIT · MARSHAL VEY IS WAITING' : '');

  return { begin, next, finish, note, isChampion, profile, adopt, rankRewards, setRankRewards, telling: () => page >= 0 };
}
