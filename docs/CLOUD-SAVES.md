# Cloud Saves (Google Sign-In)

Players can keep their records across devices by signing in with a Google account. Cloud saves are optional: without configuration the game runs on local storage and the account bar stays hidden.

## What syncs

One Firestore document per player: `players/{uid}`.

| Field | Meaning |
| --- | --- |
| `record.bestWave` | Deepest depth reached. |
| `record.totalKills` | Lifetime kills across runs. |
| `record.legendaries` | Legendary guns and gear found. |
| `settings` | Volume and comfort settings: `volume`, `music`, `ambience`, `effects`, `sensitivity`, `fov`, `muted`, `invertY`, `reduceShake`, `reduceFlash`, `grain`, `lowQuality`, `deadzone`, `controllerAim`, `vibration`, `toggleAim`, `toggleSprint`, `textSize`, `tutorialDone`, `lowQualitySuggested`, `bindings` and `padBindings`. `textSize` is 0, 1 or 2 (small, normal, large). `lowQualitySuggested` is true once the slow-frames hint was answered, so it is not shown again. |
| `settings.bindings` | Saved keys: the 14 action names, each mapped to a key code such as `KeyW`. |
| `settings.padBindings` | Saved controller buttons: the 9 action names (`jump`, `reload`, `interact`, `melee`, `bomb`, `relic`, `aim`, `arsenal`, `pause`), each mapped to a standard gamepad button number from 0 to 15. |
| `daily` | Daily Pit best: `{ date: 'YYYY-MM-DD', depth, kills }`, or `null`. |
| `champion` | Champion profile: `{ since, gun, seed, kills, rankRewards }`, or `null`. `since` is the ISO time of the first win, `gun` is the best gun's name or `null`, `seed` is the run seed text, `kills` is the run's kills, and `rankRewards` is how many rank-up credit rewards were already paid (0–4), so each glory rank pays once on every device. |
| `updatedAt` | When the settings last changed (ms). Records do not need it. |

The account email is **not** stored in the save document. The account bar reads it from Firebase Auth while signed in.

Local storage stays the base copy. Local keys: `dust-and-bone-record-v1`, `dust-and-bone-settings-v1`, `dust-and-bone-daily-v1`, `dust-and-bone-champion-v1`, `dust-and-bone-record-owner-v1` (the Google account uid that earned the local records).

Not synced: guns, gear, credits and anything else inside a run. Those reset on every new run.

## Merge rule

`mergeSave(localSave, cloudSave)` in `src/cloud.js`:

- All values go through `normalizeSave()` first, so junk or missing fields become safe defaults (records 0+, volume 0–1, booleans coerced).
- Records keep the **maximum** of both copies. Signing in on a new device can add progress; it can never erase it.
- Records, the Daily Pit best and the champion profile belong to the Google account that earned them. A fresh guest browser (no owner key yet) brings its guest records into the first account that signs in. If a different account signs in later on the same browser, its own cloud records replace the local ones; the first account's records are not handed over. `localRecordForAccount()` in `src/cloud.js` makes this decision.
- Daily Pit bests merge with `mergeDaily()` in `src/cloud.js`: the later day wins, and for the same day `betterDaily()` picks the deeper run, then more kills.
- Champion profiles merge with `mergeChampion()` in `src/cloud.js`: if both copies have one, the earliest `since` wins, so the first win is never lost, and the higher `rankRewards` count is kept so a rank never pays twice. A missing or junk profile becomes `null`.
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

   `firestore.rules` in the repo is the only copy of the rules. It accepts only the save fields the game writes, with type and range checks, and refuses deletes. Play stats are a second document, `stats/{account}`, with its own rule; if the published rules are older, saves still work and only the stats are refused. `npm run check` fails if its settings list drifts from the game.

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
// mergeSave keeps the bigger record values, the newer settings and the earliest champion profile; junk input becomes defaults
// mergeChampion keeps the earliest first win; mergeIntoCloud stores the champion field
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
- `firestore.rules` validates the save shape. **Every change to that file must be published in the Firebase console**, or signed-in saves are refused and the account bar says the rules need updating. It last changed on 2027-01-01 (new documents for trophies, the saved run and the war party). The owner published it on 2027-01-01.

  **Keep the rules cheap.** Firestore refuses a write once its rule passes 1,000 expressions. Checking each key binding one at a time crossed that limit and every save was refused, so lists are checked whole. `npm run check` cannot measure this: `npm run test:rules` runs the real rules in the Firestore emulator and checks that good saves pass and bad saves are refused. It needs Java 25, and CI runs it on every change.

## Trophies, the saved run and the war party

Each has its own document, so rules that are out of date never block the main save (`src/cloudextras.js`).

| Document | Shape | Merge |
| --- | --- | --- |
| `trophies/{uid}` | `ids` (list), `scrapped`, `deaths` | Every unlocked trophy from both; the larger counts. |
| `runs/{uid}` | `at` (milliseconds), `data` (the run as text, empty when cleared) | The newer copy wins, so a finished run does not come back. |
| `war/{uid}` | `at`, `data` | The newer war party's gear and credits; the most wins and glory of either. |

A run or war party from another device is only put in place while the title screen is up. A browser that changes account takes the new account's copies and passes nothing on.

## Scoreboard

Public to read, opt-in to post (`src/board.js`). `scores/{uid}` holds `name`, `depth`, `kills` (lifetime) and `days/{date}/scores/{uid}` holds the same for that day's Daily Pit, and `weeks/{monday}/scores/{uid}` for that week's Weekly Challenge. The name is made from the account id, and the rules accept only that shape, so no free text, Google name or email can appear. The id itself is visible to someone reading the database; it says nothing about the person. Scores come from the player's browser, so a determined cheater can post a false one: delete it in the Firebase console.

## Local emulators (dev server only)

Set `VITE_FIREBASE_EMULATOR=1` to point the dev server at the Firebase emulators (Auth on 9099, Firestore on 8080) instead of a real project. The four `VITE_FIREBASE_*` values must still be set; any placeholder works with a `demo-` project id. The built game ignores this switch.

Checked against the emulators (2026-12-28): two devices merge records, a stale device does not lower them, a change made offline syncs after reconnect, a change just before sign-out is saved, and the rules refuse signed-out and other users. The Google popup was not covered: it loads scripts from `apis.google.com`, so the test signed in with an emulator-only credential. Check the popup on the live site.

