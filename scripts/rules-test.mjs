// Run firestore.rules in the Firestore emulator and check that good saves pass and
// bad saves are refused. Run with: npm run test:rules
//
// `npm run check` reads the rules as text. It cannot see the Firestore rule limit or
// test the rules, so a rule that is too large or wrong could still ship. The emulator
// runs the real rules. Firestore stops a rule after 1,000 expressions and refuses the
// write, so never check key bindings one at a time.
//
// The emulator needs Java 25 (firebase-tools 14 and later). CI sets it up for this job.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, query, orderBy, limit, setDoc, deleteDoc, setLogLevel } from 'firebase/firestore';
import { normalizeSave } from '../src/cloud.js';
import { normalizeCareer } from '../src/career.js';
import { trophyDoc } from '../src/cloudextras.js';

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const projectId = 'demo-dust-and-bone';
// Refused writes are expected here; the test reports each one itself.
setLogLevel('silent');

let checks = 0;
let failures = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : ` — ${detail}`}`);
  if (!ok) failures++;
}

const clone = (value) => JSON.parse(JSON.stringify(value));
const playerDb = (testEnv, uid) => testEnv.authenticatedContext(uid).firestore();
const saveRef = (db, uid) => doc(db, 'players', uid);

// A normal save with every field the game can write, built by the game's own save code.
const fullSave = normalizeSave({
  record: { bestWave: 4, totalKills: 120, legendaries: 2 },
  daily: { date: '2026-12-31', depth: 7, kills: 123 },
  champion: { since: '2026-12-31T00:00:00.000Z', gun: 'Leech', seed: 'seed-1', kills: 456, rankRewards: 2 },
  settings: {
    volume: 0.5, music: 0.4, ambience: 0.8, effects: 0.9,
    sensitivity: 1.5, fov: 90, muted: false, invertY: true,
    reduceShake: true, reduceFlash: true, grain: false, lowQuality: true,
    deadzone: 0.2, controllerAim: 1.2, vibration: true,
    toggleAim: true, toggleSprint: true, textSize: 2, tutorialDone: true, lowQualitySuggested: true,
  },
  updatedAt: 1790000000000,
});

// The same save with every optional field left out.
const bareSave = (() => {
  const { daily, champion, ...rest } = fullSave;
  return rest;
})();

// A normal save with keys and controller buttons the player changed from the defaults.
// The old rules checked each binding one at a time and crossed the 1,000-expression
// limit, so this save catches that failure too.
const customKeys = normalizeSave({
  ...fullSave,
  settings: {
    ...fullSave.settings,
    bindings: {
      forward: 'KeyI', back: 'KeyK', left: 'KeyJ', right: 'KeyL', sprint: 'ControlLeft',
      jump: 'KeyU', reload: 'KeyO', interact: 'KeyY', melee: 'KeyH', bomb: 'KeyB',
      relic: 'KeyN', dash: 'KeyC', arsenal: 'ArrowUp', mute: 'NumpadAdd', pause: 'IntlBackslash',
    },
    padBindings: { jump: 3, reload: 4, interact: 5, melee: 0, bomb: 1, relic: 2, dash: 10, aim: 11, arsenal: 8, pause: 9 },
  },
});

const emptyKeySave = (() => { const s = clone(fullSave); s.settings.bindings.forward = ''; return s; })();
const numericKeySave = (() => { const s = clone(fullSave); s.settings.bindings.forward = 123; return s; })();
const unknownActionSave = (() => { const s = clone(fullSave); s.settings.bindings.fire = 'KeyF'; return s; })();
const unknownPadActionSave = (() => { const s = clone(fullSave); s.settings.padBindings.fire = 0; return s; })();
const padTooHighSave = (() => { const s = clone(fullSave); s.settings.padBindings.jump = 16; return s; })();
const padNegativeSave = (() => { const s = clone(fullSave); s.settings.padBindings.jump = -1; return s; })();
const padTextSave = (() => { const s = clone(fullSave); s.settings.padBindings.jump = '0'; return s; })();
const recordNegativeSave = (() => { const s = clone(fullSave); s.record.bestWave = -1; return s; })();
const recordTooDeepSave = (() => { const s = clone(fullSave); s.record.bestWave = 10000; return s; })();
const recordFractionSave = (() => { const s = clone(fullSave); s.record.bestWave = 1.5; return s; })();
const recordTooManyKillsSave = (() => { const s = clone(fullSave); s.record.totalKills = 1000000001; return s; })();
const extraTopFieldSave = (() => { const s = clone(fullSave); s.email = 'player@example.com'; return s; })();
const extraSettingsFieldSave = (() => { const s = clone(fullSave); s.settings.extra = true; return s; })();
const extraRecordFieldSave = (() => { const s = clone(fullSave); s.record.extra = 1; return s; })();
const badDailySave = (() => { const s = clone(fullSave); s.daily.date = '31/12/2026'; return s; })();
const badChampionSave = (() => { const s = clone(fullSave); s.champion.since = 'yesterday'; return s; })();
const junkRecordSave = { record: 'junk', settings: fullSave.settings, updatedAt: fullSave.updatedAt };
const junkSettingsSave = { record: fullSave.record, settings: 'junk', updatedAt: fullSave.updatedAt };
const junkUpdatedAtSave = { record: fullSave.record, settings: fullSave.settings, updatedAt: 'now' };
const emptySave = {};

const testEnv = await initializeTestEnvironment({
  projectId,
  firestore: { host: '127.0.0.1', port: 8080, rules },
});

async function allowed(name, fn) {
  try {
    await assertSucceeds(fn());
    check(name, true);
  } catch (err) {
    check(name, false, err?.message || String(err));
  }
}

async function refused(name, fn) {
  try {
    await assertFails(fn());
    check(name, true);
  } catch (err) {
    check(name, false, err?.message || String(err));
  }
}

try {
  check('the test uses keys that differ from the defaults',
    customKeys.settings.bindings.forward === 'KeyI' && customKeys.settings.padBindings.jump === 3,
    `${customKeys.settings.bindings.forward} / ${customKeys.settings.padBindings.jump}`);

  // Good saves are accepted.
  const owner = 'player-owner';
  const ownerDb = playerDb(testEnv, owner);
  await allowed('a normal save with daily and champion is accepted', () => setDoc(saveRef(ownerDb, owner), fullSave));
  await allowed('a normal save without daily and champion is accepted', () => setDoc(saveRef(playerDb(testEnv, 'player-bare'), 'player-bare'), bareSave));
  await allowed('a save with null daily and champion is accepted', () => setDoc(saveRef(playerDb(testEnv, 'player-null'), 'player-null'), normalizeSave({})));
  await allowed('a normal save with non-default keys and buttons is accepted', () => setDoc(saveRef(playerDb(testEnv, 'player-keys'), 'player-keys'), customKeys));
  await allowed('a player can read their own save', () => getDoc(saveRef(ownerDb, owner)));
  await allowed('a player can update their own save', () => setDoc(saveRef(ownerDb, owner), clone(fullSave)));

  // Bad saves are refused. Each one writes to its own player, so it is a create.
  const badDb = playerDb(testEnv, 'player-bad');
  const badRef = saveRef(badDb, 'player-bad');
  await refused('junk record is refused', () => setDoc(badRef, junkRecordSave));
  await refused('junk settings are refused', () => setDoc(badRef, junkSettingsSave));
  await refused('junk update time is refused', () => setDoc(badRef, junkUpdatedAtSave));
  await refused('an empty save is refused', () => setDoc(badRef, emptySave));
  await refused('an empty key binding is refused', () => setDoc(badRef, emptyKeySave));
  await refused('a numeric key binding is refused', () => setDoc(badRef, numericKeySave));
  await refused('an unknown keyboard action is refused', () => setDoc(badRef, unknownActionSave));
  await refused('an unknown controller action is refused', () => setDoc(badRef, unknownPadActionSave));
  await refused('a controller button above 15 is refused', () => setDoc(badRef, padTooHighSave));
  await refused('a negative controller button is refused', () => setDoc(badRef, padNegativeSave));
  await refused('a controller button written as text is refused', () => setDoc(badRef, padTextSave));
  await refused('a negative record value is refused', () => setDoc(badRef, recordNegativeSave));
  await refused('a depth above the limit is refused', () => setDoc(badRef, recordTooDeepSave));
  await refused('a fractional record value is refused', () => setDoc(badRef, recordFractionSave));
  await refused('a kill count above the limit is refused', () => setDoc(badRef, recordTooManyKillsSave));
  await refused('an extra top-level field is refused', () => setDoc(badRef, extraTopFieldSave));
  await refused('an extra settings field is refused', () => setDoc(badRef, extraSettingsFieldSave));
  await refused('an extra record field is refused', () => setDoc(badRef, extraRecordFieldSave));
  await refused('a daily date in the wrong shape is refused', () => setDoc(badRef, badDailySave));
  await refused('a champion time in the wrong shape is refused', () => setDoc(badRef, badChampionSave));

  // A player can touch only their own document.
  const otherDb = playerDb(testEnv, 'player-other');
  await refused("another player cannot read someone else's save", () => getDoc(saveRef(otherDb, owner)));
  await refused("another player cannot write someone else's save", () => setDoc(saveRef(otherDb, owner), clone(fullSave)));
  const anonymousDb = testEnv.unauthenticatedContext().firestore();
  await refused("a signed-out player cannot read a save", () => getDoc(saveRef(anonymousDb, owner)));
  await refused("a signed-out player cannot write a save", () => setDoc(saveRef(anonymousDb, owner), clone(fullSave)));
  await refused('a player cannot delete their save', () => deleteDoc(saveRef(ownerDb, owner)));

  // Play stats have their own document.
  const statsRef = (db, uid) => doc(db, 'stats', uid);
  const stats = normalizeCareer({ runs: 3, deaths: 2, wins: 1, floors: 14, kills: 120, deepest: 9, level: 7, seconds: 1800 });
  await allowed('a player can write their own play stats', () => setDoc(statsRef(ownerDb, owner), stats));
  await refused('an extra play stats field is refused', () => setDoc(statsRef(ownerDb, owner), { ...stats, name: 'x' }));
  await refused('a negative play stat is refused', () => setDoc(statsRef(ownerDb, owner), { ...stats, deaths: -1 }));
  await refused("another player cannot read someone else's stats", () => getDoc(statsRef(otherDb, owner)));

  // Trophies, the saved run and the war party have their own documents too.
  const extraRef = (db, collection, uid) => doc(db, collection, uid);
  const trophies = trophyDoc({ unlocked: { 'first-blood': true, champion: true }, counters: { scrapped: 3, deaths: 2 } });
  await allowed('a player can write their own trophies', () => setDoc(extraRef(ownerDb, 'trophies', owner), trophies));
  await refused('an extra trophy field is refused', () => setDoc(extraRef(ownerDb, 'trophies', owner), { ...trophies, name: 'x' }));
  await refused('a negative trophy count is refused', () => setDoc(extraRef(ownerDb, 'trophies', owner), { ...trophies, deaths: -1 }));
  await refused("another player cannot read someone else's trophies", () => getDoc(extraRef(otherDb, 'trophies', owner)));
  const slot = { at: 1790000000000, data: JSON.stringify({ version: 1, wave: 3 }) };
  for (const collection of ['runs', 'war']) {
    await allowed(`a player can write their own ${collection} save`, () => setDoc(extraRef(ownerDb, collection, owner), slot));
    await allowed(`a player can read their own ${collection} save`, () => getDoc(extraRef(ownerDb, collection, owner)));
    await refused(`an extra ${collection} field is refused`, () => setDoc(extraRef(ownerDb, collection, owner), { ...slot, name: 'x' }));
    await refused(`an oversized ${collection} save is refused`, () => setDoc(extraRef(ownerDb, collection, owner), { ...slot, data: 'x'.repeat(300001) }));
    await refused(`another player cannot read someone else's ${collection} save`, () => getDoc(extraRef(otherDb, collection, owner)));
    await refused(`another player cannot write someone else's ${collection} save`, () => setDoc(extraRef(otherDb, collection, owner), slot));
  }
  // The scoreboard is public to read; each player writes only their own entry.
  const score = { name: 'Rusty Vulture 482', depth: 7, kills: 90 };
  const scoreDoc = (db, uid) => doc(db, 'scores', uid);
  const dayDoc = (db, uid) => doc(db, 'days', '2027-01-01', 'scores', uid);
  await refused('a daily score needs a scoreboard entry first', () => setDoc(dayDoc(ownerDb, owner), score));
  await allowed('a player can join the scoreboard', () => setDoc(scoreDoc(ownerDb, owner), score));
  await allowed('a joined player can post a daily score', () => setDoc(dayDoc(ownerDb, owner), score));
  await allowed('anyone can read the top of the scoreboard', () => getDocs(query(collection(anonymousDb, 'scores'), orderBy('depth', 'desc'), limit(50))));
  await allowed('anyone can read the daily scoreboard', () => getDocs(query(collection(anonymousDb, 'days', '2027-01-01', 'scores'), orderBy('depth', 'desc'), limit(50))));
  await refused('reading the whole scoreboard at once is refused', () => getDocs(collection(anonymousDb, 'scores')));
  await refused('a free-text name is refused', () => setDoc(scoreDoc(otherDb, 'player-other'), { ...score, name: 'player@example.com' }));
  await refused('a name cannot be changed', () => setDoc(scoreDoc(ownerDb, owner), { ...score, name: 'Dusty Crow 100' }));
  await refused('a daily score under another name is refused', () => setDoc(dayDoc(ownerDb, owner), { ...score, name: 'Dusty Crow 100' }));
  await refused('an impossible depth is refused', () => setDoc(scoreDoc(ownerDb, owner), { ...score, depth: 100000 }));
  await refused("another player cannot write someone else's score", () => setDoc(scoreDoc(otherDb, owner), score));
  await refused('a signed-out player cannot post a score', () => setDoc(scoreDoc(anonymousDb, owner), score));
  const weekDoc = (db, uid) => doc(db, 'weeks', '2026-12-28', 'scores', uid);
  await allowed('a joined player can post a weekly score', () => setDoc(weekDoc(ownerDb, owner), score));
  await allowed('anyone can read the weekly scoreboard', () => getDocs(query(collection(anonymousDb, 'weeks', '2026-12-28', 'scores'), orderBy('depth', 'desc'), limit(50))));
  await refused('a weekly score under another name is refused', () => setDoc(weekDoc(ownerDb, owner), { ...score, name: 'Dusty Crow 100' }));
  await refused("another player cannot write someone else's weekly score", () => setDoc(weekDoc(otherDb, owner), score));
  await allowed('a player can leave the scoreboard', async () => { await deleteDoc(weekDoc(ownerDb, owner)); await deleteDoc(dayDoc(ownerDb, owner)); await deleteDoc(scoreDoc(ownerDb, owner)); });
  await refused('a player cannot write to an unknown collection', () => setDoc(extraRef(ownerDb, 'anything', owner), slot));
} finally {
  await testEnv.clearFirestore().catch(() => {});
  await testEnv.cleanup();
}

const summary = `${checks} checks, ${failures ? `${failures} failed` : 'all passed'}`;
console.log(failures ? `rules test failed: ${summary}` : `rules test passed: ${summary}`);
process.exit(failures ? 1 : 0);
