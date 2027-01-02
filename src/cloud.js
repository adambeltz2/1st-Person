// ---------------------------------------------------------------------------
// Cloud save: Google sign-in and one save per player in Cloud Firestore.
// The Firebase SDK loads only when the VITE_FIREBASE_* settings are present,
// so the game still runs on local saves without them.
// ---------------------------------------------------------------------------
import { normalizeSettings } from './settings.js';
import { betterDaily } from './run.js';
import { RANKS } from './glory.js';
import { mergeCareer } from './career.js';
import { EXTRAS } from './cloudextras.js';
import { boardName, scoreEntry, FETCHED } from './board.js';

const env = import.meta.env || {};

export const cloudConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
};
export const cloudReady = !!(cloudConfig.apiKey && cloudConfig.authDomain && cloudConfig.projectId && cloudConfig.appId);

const SAVE_COLLECTION = 'players';
// Play stats live in their own document, so database rules that lack them never block a save.
const STATS_COLLECTION = 'stats';

const num = (v, fallback, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

// The Daily Pit best for one day: date is YYYY-MM-DD, depth and kills are whole numbers.
export function normalizeDaily(d) {
  if (!d || typeof d !== 'object') return null;
  const date = typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : '';
  if (!date) return null;
  return { date, depth: Math.floor(num(d.depth, 0, 0, 9999)), kills: Math.floor(num(d.kills, 0, 0, 1e9)) };
}

// The champion profile: when the player first beat The Pulpit, and how, plus how many
// rank-up rewards were paid. `since` is an ISO timestamp, `gun` is the best gun's name
// or null, `seed` is the run seed text, `kills` is the run's kills and `rankRewards`
// counts the ranks whose credit reward was paid (Pit-Born pays none).
export function normalizeChampion(c) {
  if (!c || typeof c !== 'object') return null;
  const since = typeof c.since === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(c.since) ? c.since : '';
  if (!since) return null;
  const gun = typeof c.gun === 'string' && c.gun.length > 0 ? c.gun.slice(0, 80) : null;
  const seed = typeof c.seed === 'string' ? c.seed.slice(0, 40) : '';
  return { since, gun, seed, kills: Math.floor(num(c.kills, 0, 0, 1e9)), rankRewards: Math.floor(num(c.rankRewards, 0, 0, RANKS.length - 1)) };
}

// Merge two champion profiles: the earliest first win wins, so it is never lost, and
// the higher paid reward count is kept so a rank never pays twice.
export function mergeChampion(localChampion, cloudChampion) {
  const l = normalizeChampion(localChampion);
  const c = normalizeChampion(cloudChampion);
  if (!l) return c;
  if (!c) return l;
  const base = l.since <= c.since ? l : c;
  return { ...base, rankRewards: Math.max(l.rankRewards, c.rankRewards) };
}

// Make any save object safe to store and use: plain numbers, known keys, sane limits.
export function normalizeSave(save) {
  const s = save && typeof save === 'object' ? save : {};
  const r = s.record && typeof s.record === 'object' ? s.record : {};
  const st = s.settings && typeof s.settings === 'object' ? s.settings : {};
  return {
    record: {
      bestWave: Math.floor(num(r.bestWave, 0, 0, 9999)),
      totalKills: Math.floor(num(r.totalKills, 0, 0, 1e9)),
      legendaries: Math.floor(num(r.legendaries, 0, 0, 1e9)),
    },
    daily: normalizeDaily(s.daily),
    champion: normalizeChampion(s.champion),
    settings: normalizeSettings(st),
    updatedAt: num(s.updatedAt, 0, 0, Number.MAX_SAFE_INTEGER),
  };
}

// Records belong to the Google account that earned them. A browser with no owner yet may
// bring its guest records into the first account that signs in; after that, a different
// account signing in on the same browser starts from its own cloud copy.
export function recordIsForeign(ownerUid, accountUid) {
  return !!(ownerUid && accountUid && ownerUid !== accountUid);
}
export function localRecordForAccount(save, ownerUid, accountUid) {
  if (!recordIsForeign(ownerUid, accountUid)) return save;
  return { ...save, record: { bestWave: 0, totalKills: 0, legendaries: 0 }, daily: null, champion: null };
}

// Merge two Daily Pit bests. The later day wins; for the same day the better run wins.
export function mergeDaily(localBest, cloudBest) {
  if (!localBest) return cloudBest || null;
  if (!cloudBest) return localBest;
  if (localBest.date !== cloudBest.date) return localBest.date > cloudBest.date ? localBest : cloudBest;
  return betterDaily(localBest, cloudBest);
}

// Merge a local save with a cloud save. Records keep the best of both, so
// progress is never lost; settings come from whichever copy changed last.
export function mergeSave(localSave, cloudSave) {
  const l = normalizeSave(localSave);
  const c = cloudSave ? normalizeSave(cloudSave) : null;
  const record = {
    bestWave: c ? Math.max(l.record.bestWave, c.record.bestWave) : l.record.bestWave,
    totalKills: c ? Math.max(l.record.totalKills, c.record.totalKills) : l.record.totalKills,
    legendaries: c ? Math.max(l.record.legendaries, c.record.legendaries) : l.record.legendaries,
  };
  const daily = c ? mergeDaily(l.daily, c.daily) : l.daily;
  const champion = c ? mergeChampion(l.champion, c.champion) : l.champion;
  const useCloudSettings = !!c && c.updatedAt > l.updatedAt;
  return {
    record,
    daily,
    champion,
    settings: useCloudSettings ? c.settings : l.settings,
    updatedAt: Math.max(l.updatedAt, c ? c.updatedAt : 0),
  };
}

// ---------------------------------------------------------------------------
// Runtime state
// ---------------------------------------------------------------------------
const status = { user: null, phase: 'signed-out', message: '', stats: '', extras: '' };
let fb = null; // { auth, db, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signInWithGoogle... }
let handlers = { getLocalSave: () => null, applySave: () => {} };
const listeners = new Set();
let initPromise = null;
let saveTimer = null;
let pending = false;
let inFlight = null;

const AUTH_MESSAGES = {
  'auth/unauthorized-domain': 'This site address is not allowed in your Google sign-in settings.',
  'auth/configuration-not-found': 'Google sign-in is not turned on in the Firebase project.',
  'auth/operation-not-allowed': 'Google sign-in is not turned on in the Firebase project.',
  'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection.',
  'auth/invalid-api-key': 'The Firebase settings look wrong. Check the Firebase key.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'The Firebase settings look wrong. Check the Firebase key.',
  'auth/internal-error': 'Google sign-in hiccup. Try again.',
};

function publicStatus() {
  return {
    ready: cloudReady,
    user: status.user ? { uid: status.user.uid, email: status.user.email || '', name: status.user.displayName || '' } : null,
    status: status.phase,
    message: status.message,
    stats: status.stats,
    extras: status.extras,
  };
}

function emit() {
  const snapshot = publicStatus();
  for (const fn of listeners) {
    try { fn(snapshot); } catch (err) { /* UI errors must not break saving */ }
  }
}

function setPhase(phase, message = '') {
  if (status.phase === phase && status.message === message) return;
  status.phase = phase;
  status.message = message;
  emit();
}

export function getCloudStatus() { return publicStatus(); }

export function onCloudChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// What to tell the player when a sync fails. A refusal means the database rules in the
// Firebase console are older than the game: publish firestore.rules again.
export function syncErrorMessage(err) {
  return err && err.code === 'permission-denied'
    ? 'Cloud save was refused: the database rules need updating. Your local save is safe.'
    : 'Sync failed. Your local save is safe.';
}

function handleAuthError(err) {
  const code = err && err.code ? String(err.code) : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'auth/user-cancelled') {
    setPhase('signed-out', '');
    return;
  }
  const known = AUTH_MESSAGES[code];
  setPhase('signed-out', known || `Sign-in failed. ${code ? code.replace('auth/', '') : 'Try again.'}`);
}

// ---------------------------------------------------------------------------
// Sync
// ---------------------------------------------------------------------------
// Read, merge and write in one transaction, so a save from another device is never
// overwritten. Returns the merged save.
// The save document holds only the game's own fields. The account email is not stored;
// the account bar reads it from Firebase Auth while signed in.
export function mergeIntoCloud(store, ref, localSave) {
  return store.runTransaction(store.db, async (tx) => {
    const snap = await tx.get(ref);
    const merged = mergeSave(localSave, snap.exists() ? snap.data() : null);
    tx.set(ref, {
      record: merged.record,
      daily: merged.daily,
      champion: merged.champion,
      settings: merged.settings,
      updatedAt: merged.updatedAt,
    });
    return merged;
  });
}

export function mergeCareerIntoCloud(store, ref, localCareer) {
  return store.runTransaction(store.db, async (tx) => {
    const snap = await tx.get(ref);
    const merged = mergeCareer(localCareer, snap.exists() ? snap.data() : null);
    tx.set(ref, merged);
    return merged;
  });
}

// Writes only when the merge changes what the account holds.
export function mergeExtraIntoCloud(store, ref, merge, local) {
  return store.runTransaction(store.db, async (tx) => {
    const snap = await tx.get(ref);
    const cloud = snap.exists() ? snap.data() : null;
    const merged = merge(local, cloud);
    if (JSON.stringify(merged) !== JSON.stringify(merge(cloud, cloud))) tx.set(ref, merged);
    return merged;
  });
}

// Trophies, the saved run and the war party. One failing leaves the others to sync.
async function syncExtras(uid, locals) {
  if (!locals) return;
  let failed = false;
  for (const extra of EXTRAS) {
    try {
      const merged = await mergeExtraIntoCloud(fb, fb.doc(fb.db, extra.collection, uid), extra.merge, locals[extra.name]);
      if (status.user?.uid !== uid) return;
      // Merge again: this device may have moved on while the transaction ran.
      // A browser that just changed account takes the account's copy and nothing of the last one's.
      handlers.applyExtra(extra.name, locals.foreign ? merged : extra.merge(handlers.getLocalExtras()[extra.name], merged));
    } catch (err) {
      if (status.user?.uid !== uid) return;
      failed = true;
    }
  }
  status.extras = failed ? 'failed' : 'synced';
  emit();
}

// ---------------------------------------------------------------------------
// Scoreboard (src/board.js): `scores/{uid}` for the deepest floor ever and
// `days/{date}/scores/{uid}` for that day's Daily Pit, and `weeks/{monday}/scores/{uid}`
// for that week's Weekly Challenge. Having a `scores` entry is what
// "joined" means, so nothing is posted for a player who has not joined.
// ---------------------------------------------------------------------------
const scoreRef = (uid) => fb.doc(fb.db, 'scores', uid);
const dayRef = (day, uid) => fb.doc(fb.db, 'days', day, 'scores', uid);
const weekRef = (week, uid) => fb.doc(fb.db, 'weeks', week, 'scores', uid);

async function postScores(uid, save) {
  try {
    const mine = await fb.getDoc(scoreRef(uid));
    if (!mine.exists()) return;
    const name = mine.data().name;
    const post = async (ref, entry) => {
      const old = await fb.getDoc(ref);
      if (old.exists() && old.data().depth === entry.depth && old.data().kills === entry.kills) return;
      await fb.runTransaction(fb.db, async (tx) => { tx.set(ref, entry); });
    };
    await post(scoreRef(uid), scoreEntry(name, save.record.bestWave, save.record.totalKills));
    if (save.daily) await post(dayRef(save.daily.date, uid), scoreEntry(name, save.daily.depth, save.daily.kills));
    // Last, so a database whose rules do not have weeks yet still gets the other two.
    const weekly = handlers.getLocalWeekly?.();
    if (weekly?.week) await post(weekRef(weekly.week, uid), scoreEntry(name, weekly.depth, weekly.kills));
  } catch (err) { /* the scoreboard never gets in the way of saving */ }
}

// Anyone can read the board. `day` is today's Daily Pit date, `week` this week's Monday.
export async function fetchBoard(day, week) {
  if (!fb) return { error: 'The scoreboard needs a connection. Try again in a moment.' };
  try {
    const top = async (...path) => (await fb.getDocs(fb.query(fb.collection(fb.db, ...path), fb.orderBy('depth', 'desc'), fb.limit(FETCHED)))).docs.map((d) => d.data());
    const uid = status.user?.uid || '';
    // A failed weekly read (rules not published yet) leaves the other two boards working.
    const [deep, daily, weekly, mine] = await Promise.all([top('scores'), top('days', day, 'scores'), top('weeks', week, 'scores').catch(() => null), uid ? fb.getDoc(scoreRef(uid)) : null]);
    return { deep, daily, weekly, signedIn: !!uid, joined: !!mine?.exists(), name: uid ? boardName(uid) : '' };
  } catch (err) {
    return { error: 'The scoreboard could not be read.' };
  }
}

export async function joinBoard() {
  const uid = status.user?.uid;
  if (!fb || !uid) return;
  const save = mergeSave(handlers.getLocalSave(), null);
  try {
    await fb.runTransaction(fb.db, async (tx) => { tx.set(scoreRef(uid), scoreEntry(boardName(uid), save.record.bestWave, save.record.totalKills)); });
    await postScores(uid, save);
  } catch (err) { /* the screen reloads and shows that nothing changed */ }
}

export async function leaveBoard(day, week) {
  const uid = status.user?.uid;
  if (!fb || !uid) return;
  try {
    await fb.deleteDoc(dayRef(day, uid));
    await fb.deleteDoc(weekRef(week, uid)).catch(() => {});
    await fb.deleteDoc(scoreRef(uid));
  } catch (err) { /* as above */ }
}

async function syncCareer(uid, career) {
  if (!career) return;
  try {
    const merged = await mergeCareerIntoCloud(fb, fb.doc(fb.db, STATS_COLLECTION, uid), career);
    if (status.user?.uid !== uid) return;
    handlers.applyCareer(merged);
    status.stats = 'synced';
  } catch (err) {
    if (status.user?.uid !== uid) return;
    status.stats = 'failed';
  }
  emit();
}

function scheduleSync() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(syncNow, 1000);
}

// One sync at a time. A change made while one runs stays pending and syncs afterwards.
// A failed sync also stays pending, for the next change or reconnect.
function syncNow(phase = 'saving') {
  if (!fb || !status.user) return Promise.resolve();
  if (inFlight) {
    pending = true;
    return inFlight;
  }
  // Offline: keep the save pending and stay quiet. The online event syncs it later.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    pending = true;
    setPhase('offline');
    return Promise.resolve();
  }
  clearTimeout(saveTimer);
  pending = false;
  const { uid } = status.user;
  setPhase(phase);
  inFlight = (async () => {
    let ok = false;
    // Read before the save is applied: that ties this browser to the account.
    const career = handlers.getLocalCareer?.();
    const extras = handlers.getLocalExtras?.();
    try {
      const ref = fb.doc(fb.db, SAVE_COLLECTION, uid);
      const merged = await mergeIntoCloud(fb, ref, handlers.getLocalSave());
      ok = true;
      if (status.user?.uid === uid) {
        // Merge again: settings may have changed while the transaction ran.
        handlers.applySave(mergeSave(handlers.getLocalSave(), merged));
        setPhase(pending ? 'saving' : 'synced');
        await syncCareer(uid, career);
        await syncExtras(uid, extras);
        await postScores(uid, merged);
      }
    } catch (err) {
      pending = true;
      if (status.user?.uid === uid) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) setPhase('offline');
        else setPhase('error', syncErrorMessage(err));
      }
    }
    inFlight = null;
    if (pending && status.user && (ok || status.user.uid !== uid)) scheduleSync();
  })();
  return inFlight;
}

// Ask for a cloud save after a local change. Safe to call at any time.
export function pushCloudSave() {
  if (!fb || !status.user) return;
  pending = true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setPhase('offline');
    return;
  }
  setPhase('saving');
  scheduleSync();
}

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------
export function initCloud(callbacks = {}) {
  if (callbacks.getLocalSave) handlers.getLocalSave = callbacks.getLocalSave;
  if (callbacks.applySave) handlers.applySave = callbacks.applySave;
  if (callbacks.getLocalWeekly) handlers.getLocalWeekly = callbacks.getLocalWeekly;
  if (callbacks.getLocalCareer) handlers.getLocalCareer = callbacks.getLocalCareer;
  if (callbacks.applyCareer) handlers.applyCareer = callbacks.applyCareer;
  if (callbacks.getLocalExtras) handlers.getLocalExtras = callbacks.getLocalExtras;
  if (callbacks.applyExtra) handlers.applyExtra = callbacks.applyExtra;
  if (!cloudReady) return Promise.resolve(false);
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      setPhase('connecting');
      const [appMod, authMod, storeMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);
      const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp({ ...cloudConfig });
      const auth = authMod.getAuth(app);
      const db = storeMod.getFirestore(app);
      // Dev server only: talk to the local Firebase emulators instead of a real project.
      if (env.DEV && env.VITE_FIREBASE_EMULATOR) {
        authMod.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        storeMod.connectFirestoreEmulator(db, '127.0.0.1', 8080);
      }
      fb = {
        auth, db,
        GoogleAuthProvider: authMod.GoogleAuthProvider,
        signInWithPopup: authMod.signInWithPopup,
        signInWithRedirect: authMod.signInWithRedirect,
        signOut: authMod.signOut,
        doc: storeMod.doc, runTransaction: storeMod.runTransaction,
        collection: storeMod.collection, query: storeMod.query, orderBy: storeMod.orderBy, limit: storeMod.limit,
        getDoc: storeMod.getDoc, getDocs: storeMod.getDocs, deleteDoc: storeMod.deleteDoc,
      };
      authMod.onAuthStateChanged(auth, (user) => {
        status.user = user || null;
        status.stats = '';
        status.extras = '';
        if (user) {
          syncNow('syncing');
        } else {
          setPhase('signed-out');
        }
      });
      // Catch errors that come back from the redirect sign-in flow.
      authMod.getRedirectResult(auth).catch(handleAuthError);
      window.addEventListener('online', () => { if (status.user) syncNow('syncing'); });
      window.addEventListener('offline', () => { if (status.user) setPhase('offline'); });
      return true;
    } catch (err) {
      fb = null;
      initPromise = null;
      status.phase = 'signed-out';
      status.message = 'Cloud save could not start. Check the Firebase settings.';
      emit();
      return false;
    }
  })();
  return initPromise;
}

export async function signInWithGoogle() {
  if (!cloudReady || status.user) return;
  if (!fb) await initCloud(handlers);
  if (!fb) return;
  const provider = new fb.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await fb.signInWithPopup(fb.auth, provider);
  } catch (err) {
    const code = err && err.code;
    // A popup is often blocked inside an embedded frame: use a full-page redirect instead.
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try {
        await fb.signInWithRedirect(fb.auth, provider);
      } catch (err2) {
        handleAuthError(err2);
      }
    } else {
      handleAuthError(err);
    }
  }
}

export async function signOutCloud() {
  if (!fb || !status.user) return;
  if (inFlight) await inFlight;
  if (pending) await syncNow();
  clearTimeout(saveTimer);
  try {
    await fb.signOut(fb.auth);
  } catch (err) {
    setPhase('error', 'Could not sign out. Try again.');
  }
}
