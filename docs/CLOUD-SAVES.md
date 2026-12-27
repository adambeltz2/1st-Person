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
| `updatedAt` | Timestamp of the last save change (ms). |

Local storage stays the base copy. Local keys: `dust-and-bone-record-v1`, `dust-and-bone-settings-v1`.

Not synced: guns, gear, credits and anything else inside a run. Those reset on every new run.

## Merge rule

`mergeSave(localSave, cloudSave)` in `src/cloud.js`:

- All values go through `normalizeSave()` first, so junk or missing fields become safe defaults (records 0+, volume 0–1, booleans coerced).
- Records keep the **maximum** of both copies. Signing in on a new device can add progress; it can never erase it.
- Settings come from whichever copy has the newer `updatedAt`.
- `updatedAt` becomes the larger of the two.
- The merged save is written to local storage and pushed back to Firestore.

## Provider

- **Firebase Authentication** with the Google provider. Sign-in uses a popup, with a redirect fallback when popups are blocked.
- **Cloud Firestore** stores the save document. The client listens to its own document, so changes from another signed-in device arrive while the menu is open.
- The Firebase SDK is split into lazy chunks by Vite and only loads when all four settings exist (`cloudReady` in `src/cloud.js`).
- The Firebase web config is public in the client by design. Access control comes from `firestore.rules`, not from hiding the config.

## Setup

1. Create a project at <https://console.firebase.google.com/>.
2. Add a web app to the project and copy the four config values.
3. **Authentication → Sign-in method:** enable **Google**.
4. **Authentication → Settings → Authorized domains:** add `localhost`, the preview host (for example `*.freebuff.site` or the exact preview hostname) and any production host. Sign-in fails with `auth/unauthorized-domain` on hosts that are not listed.
5. **Firestore Database:** create a database (production mode).
6. **Firestore → Rules:** paste the contents of [`firestore.rules`](../firestore.rules) and publish.

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /players/{uid} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```

7. Set these environment variables:

   | Variable | Where to get it |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` | Firebase web app config (`apiKey`) |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `VITE_FIREBASE_PROJECT_ID` | `projectId` |
   | `VITE_FIREBASE_APP_ID` | `appId` |

   For local development put them in `.env.local` (gitignored). In Freebuff, save them under **Settings → Project settings → Secrets** so they reach dev and build commands. Never commit real keys.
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

Merge and normalization logic are covered by a Node check (no browser needed):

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
6. Sign out: the account bar returns to guest; local records stay.
7. Put a wrong API key: the bar shows the friendly key message and no raw error.

## Status

- Implemented and unit-checked: config detection, save normalization, merge rules, status callbacks, UI states for guest, connecting, signed-in, saving and error.
- Not yet verified end to end: a real Google sign-in and Firestore write against a live Firebase project. The four values must be supplied first. Add the results here or open an issue when it is checked.
