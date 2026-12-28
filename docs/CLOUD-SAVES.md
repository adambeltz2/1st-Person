# Cloud Saves (Google Sign-In)

Players can keep their records across devices by signing in with a Google account. Cloud saves are optional: without configuration the game runs on local storage and the account bar stays hidden.

## What syncs

One Firestore document per player: `players/{uid}`.

| Field | Meaning |
| --- | --- |
| `record.bestWave` | Deepest depth reached. |
| `record.totalKills` | Lifetime kills across runs. |
| `record.legendaries` | Legendary guns and gear found. |
| `settings.volume`, `settings.muted` | Sound settings. |
| `settings` also holds | `ambience`, `effects`, `sensitivity`, `fov`, `deadzone`, `controllerAim`, `invertY`, `reduceShake`, `reduceFlash`, `vibration`. |
| `daily` | Daily Pit best: `{ date: 'YYYY-MM-DD', depth, kills }`, or `null`. |
| `updatedAt` | When the settings last changed (ms). Records do not need it. |

The account email is **not** stored in the save document. The account bar reads it from Firebase Auth while signed in.

Local storage stays the base copy. Local keys: `dust-and-bone-record-v1`, `dust-and-bone-settings-v1`, `dust-and-bone-daily-v1`, `dust-and-bone-record-owner-v1` (the Google account uid that earned the local records).

Not synced: guns, gear, credits and anything else inside a run. Those reset on every new run.

## Merge rule

`mergeSave(localSave, cloudSave)` in `src/cloud.js`:

- All values go through `normalizeSave()` first, so junk or missing fields become safe defaults (records 0+, volume 0–1, booleans coerced).
- Records keep the **maximum** of both copies. Signing in on a new device can add progress; it can never erase it.
- Records and the Daily Pit best belong to the Google account that earned them. A fresh guest browser (no owner key yet) brings its guest records into the first account that signs in. If a different account signs in later on the same browser, its own cloud records replace the local ones; the first account's records are not handed over. `localRecordForAccount()` in `src/cloud.js` makes this decision.
- Daily Pit bests merge with `mergeDaily()` in `src/cloud.js`: the later day wins, and for the same day `betterDaily()` picks the deeper run, then more kills.
- Settings come from whichever copy has the newer `updatedAt`.
- `updatedAt` becomes the larger of the two.
- The merged save is written to local storage and pushed back to Firestore.
- Every upload reads and merges the cloud copy in one transaction, so it cannot lower a record saved by another device.
- A change made during a sync, or a failed sync, stays pending and is retried on the next change or reconnect.

## Provider

- **Firebase Authentication** with the Google provider. Sign-in uses a popup, with a redirect fallback when popups are blocked.
- **Cloud Firestore** stores the save document. Changes from another signed-in device arrive at the next sync: sign-in, page load or the next local save.
- The Firebase SDK is split into lazy chunks by Vite and only loads when all four settings exist (`cloudReady` in `src/cloud.js`).
- The Firebase web config is public in the client by design. Access control comes from `firestore.rules`, not from hiding the config.
- **App Check** (considered, not enabled): it would need reCAPTCHA Enterprise or another provider plus client initialization, and it would reject requests from modified clients. Consider it before opening writes beyond each player's own document.
- GitHub Pages only serves the static files. Firebase still handles sign-in and cloud saves; keep `VITE_FIREBASE_AUTH_DOMAIN` as `<project-id>.firebaseapp.com`.

## Setup

1. Create a project at <https://console.firebase.google.com/>.
2. Add a web app to the project and copy the four config values.
3. **Authentication → Sign-in method:** enable **Google**.
4. **Authentication → Settings → Authorized domains:** add `localhost` and the production host `adambeltz2.github.io` (GitHub Pages serves the game at <https://adambeltz2.github.io/1st-Person/>). Add the Freebuff preview host only while you test sign-in there; preview hostnames change. Sign-in fails with `auth/unauthorized-domain` on hosts that are not listed.
5. **Firestore Database:** create a database (production mode).
6. **Firestore → Rules:** paste the contents of [`firestore.rules`](../firestore.rules) and publish.

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /players/{uid} {
         function isOwner() { return request.auth != null && request.auth.uid == uid; }
         function wholeNumber(v, lo, hi) { return v is int && v >= lo && v <= hi; }
         function amount(v, lo, hi) { return (v is int || v is float) && v >= lo && v <= hi; }
         function validRecord(r) {
           return r is map
             && r.keys().hasOnly(['bestWave', 'totalKills', 'legendaries'])
             && wholeNumber(r.bestWave, 0, 9999)
             && wholeNumber(r.totalKills, 0, 1000000000)
             && wholeNumber(r.legendaries, 0, 1000000000);
         }
         function validDaily(d) {
           return d == null || (
             d is map
             && d.keys().hasOnly(['date', 'depth', 'kills'])
             && d.date is string
             && d.date.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
             && wholeNumber(d.depth, 0, 9999)
             && wholeNumber(d.kills, 0, 1000000000)
           );
         }
         function validSettings(s) {
           return s is map
             && s.keys().hasOnly(['volume', 'ambience', 'effects', 'sensitivity', 'fov',
               'muted', 'invertY', 'reduceShake', 'reduceFlash', 'grain', 'lowQuality',
               'deadzone', 'controllerAim', 'vibration'])
             && amount(s.volume, 0, 1) && amount(s.ambience, 0, 1) && amount(s.effects, 0, 1)
             && amount(s.sensitivity, 0.2, 3) && amount(s.fov, 65, 100)
             && amount(s.deadzone, 0.05, 0.35) && amount(s.controllerAim, 0.5, 2)
             && s.muted is bool && s.invertY is bool
             && s.reduceShake is bool && s.reduceFlash is bool
             && s.grain is bool && s.lowQuality is bool && s.vibration is bool;
         }
         function validSave(d) {
           return d.keys().hasOnly(['record', 'daily', 'settings', 'updatedAt'])
             && d.keys().hasAll(['record', 'settings', 'updatedAt'])
             && validRecord(d.record)
             && validSettings(d.settings)
             && (!('daily' in d) || validDaily(d.daily))
             && amount(d.updatedAt, 0, 9007199254740991);
         }
         allow read: if isOwner();
         allow create, update: if isOwner() && validSave(request.resource.data);
         allow delete: if false;
       }
     }
   }
   ```

   `firestore.rules` in the repo is the full, commented copy. It accepts only the save fields the game writes, with type and range checks, and refuses deletes.

7. Set these environment variables:

   | Variable | Where to get it |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` | Firebase web app config (`apiKey`) |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `VITE_FIREBASE_PROJECT_ID` | `projectId` |
   | `VITE_FIREBASE_APP_ID` | `appId` |

   For local development put them in `.env.local` (gitignored). For the GitHub Pages deploy, save them as repository variables under **Settings → Secrets and variables → Actions → Variables** (or as Actions secrets, then change `vars.` to `secrets.` in `.github/workflows/pages.yml`). Vite bakes the values into the public bundle at build time, so rerun the Pages workflow after a change. Never commit real keys.
8. Restart the dev server. Vite reads `VITE_*` variables at startup, not on hot reload.

## UI behaviour

- All four settings present → the account bar appears on the title screen under the records.
- Guest: `PLAYING AS A GUEST · SIGN IN TO KEEP RECORDS ON EVERY DEVICE` with a `SIGN IN WITH GOOGLE` button.
- Signed in: `SIGNED IN AS <email>` plus save status (`SAVING…`, `SAVES SYNCED`), and a `SIGN OUT` button.
- Missing or wrong settings show a short message and a retry button instead of raw error codes. Known codes are mapped in `AUTH_MESSAGES` in `src/cloud.js`.

| Error code | Message shown |
| --- | --- |
| `auth/unauthorized-domain` | This site address is not allowed in your Google sign-in settings. |
| `auth/configuration-not-found` / `auth/operation-not-allowed` | Google sign-in is not turned on in the Firebase project. |
| `auth/invalid-api-key` | The Firebase settings look wrong. Check the Firebase key. |
| `auth/network-request-failed` | Could not reach the sign-in service. Check your connection. |

Closing the popup is treated as a cancel, not an error.

## Verification checklist

`npm run check` covers the merge rules and the transaction with a stand-in store (no browser needed):

```js
import { cloudReady, mergeSave } from './src/cloud.js';
// No env vars → cloudReady === false
// mergeSave keeps the bigger record values and the newer settings; junk input becomes defaults
```

With real values saved, verify in a browser:

1. Title screen shows the guest bar and `SIGN IN WITH GOOGLE`.
2. Click sign in, choose a Google account; the bar shows `SIGNED IN AS … · SAVES SYNCED`.
3. In the Firebase console, `players/{uid}` exists with record and settings fields.
4. Play a floor, refresh the page: the sign-in persists and records match.
5. Sign in on a second device or browser profile: records are the higher of the two; settings follow the newer save.
6. Sign out: the account bar returns to guest; local records stay. Signing in with a different account on the same browser shows that account's own records, not the first account's.
7. Put a wrong API key: the bar shows the friendly key message and no raw error.

## Status

- Implemented and unit-checked: config detection, save normalization, merge rules, status callbacks, UI states for guest, connecting, signed-in, saving and error.
- The live site is configured with the `dust-bone` Firebase project, and Google sign-in worked there (2026-12-28).
- Not yet confirmed on the live project: the `players/{uid}` document and merging across two devices (steps 3 and 5 above).
- `firestore.rules` validates the save shape (2026-12-28). The new rules still have to be pasted into the Firebase console and sign-in retested (issue #52).

## Local emulators (dev server only)

Set `VITE_FIREBASE_EMULATOR=1` to point the dev server at the Firebase emulators (Auth on 9099, Firestore on 8080) instead of a real project. The four `VITE_FIREBASE_*` values must still be set; any placeholder works with a `demo-` project id. The built game ignores this switch.

Checked against the emulators (2026-12-28): two devices merge records, a stale device does not lower them, a change made offline syncs after reconnect, a change just before sign-out is saved, and the rules refuse signed-out and other users. The Google popup was not covered: it loads scripts from `apis.google.com`, so the test signed in with an emulator-only credential. Check the popup on the live site.

