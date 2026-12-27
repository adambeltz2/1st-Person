// ---------------------------------------------------------------------------
// Cloud save: Google sign-in and one save per player in Cloud Firestore.
// The Firebase SDK loads only when the VITE_FIREBASE_* settings are present,
// so the game still runs on local saves without them.
// ---------------------------------------------------------------------------
const env = import.meta.env || {};

export const cloudConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
};
export const cloudReady = !!(cloudConfig.apiKey && cloudConfig.authDomain && cloudConfig.projectId && cloudConfig.appId);

const SAVE_COLLECTION = 'players';

const num = (v, fallback, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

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
    settings: { volume: num(st.volume, 0.7, 0, 1), muted: !!st.muted },
    updatedAt: num(s.updatedAt, 0, 0, Number.MAX_SAFE_INTEGER),
  };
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
  const useCloudSettings = !!c && c.updatedAt > l.updatedAt;
  return {
    record,
    settings: useCloudSettings ? c.settings : l.settings,
    updatedAt: Math.max(l.updatedAt, c ? c.updatedAt : 0),
  };
}

// ---------------------------------------------------------------------------
// Runtime state
// ---------------------------------------------------------------------------
const status = { user: null, phase: 'signed-out', message: '' };
let fb = null; // { auth, db, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signInWithGoogle... }
let handlers = { getLocalSave: () => null, applySave: () => {} };
const listeners = new Set();
let initPromise = null;
let saveTimer = null;
let pendingSave = null;
let syncing = false;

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
async function syncFromCloud() {
  if (!fb || !status.user || syncing) return;
  syncing = true;
  setPhase('syncing');
  try {
    const ref = fb.doc(fb.db, SAVE_COLLECTION, status.user.uid);
    const snap = await fb.getDoc(ref);
    const cloudSave = snap.exists() ? snap.data() : null;
    const merged = mergeSave(handlers.getLocalSave(), cloudSave);
    handlers.applySave(merged);
    await fb.setDoc(ref, {
      record: merged.record,
      settings: merged.settings,
      updatedAt: Date.now(),
      email: status.user.email || '',
    });
    syncing = false;
    setPhase('synced');
  } catch (err) {
    syncing = false;
    setPhase('error', 'Sync failed. Your local save is safe.');
  }
}

async function flushSave() {
  if (!fb || !status.user || syncing || !pendingSave) return;
  const data = pendingSave;
  pendingSave = null;
  setPhase('saving');
  try {
    const save = normalizeSave({ ...data, updatedAt: Date.now() });
    await fb.setDoc(fb.doc(fb.db, SAVE_COLLECTION, status.user.uid), {
      record: save.record,
      settings: save.settings,
      updatedAt: save.updatedAt,
      email: status.user.email || '',
    });
    if (!pendingSave) setPhase('synced');
  } catch (err) {
    if (!pendingSave) setPhase('error', 'Sync failed. Your local save is safe.');
  }
}

// Ask for a cloud save after a local change. Safe to call at any time.
export function pushCloudSave(save) {
  if (!fb || !status.user || syncing) return;
  pendingSave = save;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 1000);
  setPhase('saving');
}

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------
export function initCloud(callbacks = {}) {
  if (callbacks.getLocalSave) handlers.getLocalSave = callbacks.getLocalSave;
  if (callbacks.applySave) handlers.applySave = callbacks.applySave;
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
      fb = {
        auth, db,
        GoogleAuthProvider: authMod.GoogleAuthProvider,
        signInWithPopup: authMod.signInWithPopup,
        signInWithRedirect: authMod.signInWithRedirect,
        signOut: authMod.signOut,
        doc: storeMod.doc, getDoc: storeMod.getDoc, setDoc: storeMod.setDoc,
      };
      authMod.onAuthStateChanged(auth, (user) => {
        status.user = user || null;
        if (user) {
          syncFromCloud();
        } else {
          setPhase('signed-out');
        }
      });
      // Catch errors that come back from the redirect sign-in flow.
      authMod.getRedirectResult(auth).catch(handleAuthError);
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
  clearTimeout(saveTimer);
  if (pendingSave) await flushSave();
  try {
    await fb.signOut(fb.auth);
  } catch (err) {
    setPhase('error', 'Could not sign out. Try again.');
  }
}
