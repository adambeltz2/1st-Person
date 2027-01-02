# Architecture

DUST & BONE is a static, client-only game: Vite builds a single page that runs Three.js for the 3D view and plain DOM for all UI. There is no game server. Firebase Auth and Firestore are used only for optional cloud saves and load lazily.

## Stack

| Piece | Version | Notes |
| --- | --- | --- |
| Vite | 8.x | Dev server and production build. `npm run dev`, `npm run build`. |
| Three.js | 0.188 | Rendering, cel-shaded materials, instanced particles. |
| Firebase JS SDK | 13.x | Lazy-loaded in `src/cloud.js` only when all four `VITE_FIREBASE_*` values exist. |
| Fonts | `@fontsource/bangers`, `@fontsource/rajdhani` | Imported from `src/main.js`. |

No framework, no TypeScript, no test runner: `npm run check` is a plain Node script.

## Module map

| File | Responsibility |
| --- | --- |
| `index.html` | Every overlay and HUD layer: menu, HUD (vitals, depth chip, Ash Clock, boss bar, gate note, minimap, weapon panel, prompts), pause, Field Arsenal (`#inventory`), death, sealed, victory, Field Manual. |
| `src/input.js` | Keyboard, mouse, controller, pointer lock and menu focus. |
| `src/resume.js` | Saves the run at each floor and in the prep room, and continues it after a reload. Not for the Daily Pit, and not synced to the cloud. |
| `src/presets.js` | Saved gear loadout presets: saving, wearing and deleting them. |
| `src/crash.js` | The message shown when the game cannot start, keeps failing or loses the graphics. |
| `src/champion.js` | The champion story and the saved champion profile. |
| `src/codex.js` | The Field Codex: Warlands story pages for Marshal Vey and the warlords, unlocked as they are met, and the codex screen. |
| `src/war.js` | The war camp and missions: the war table, launching, winning and failing a mission, and the war party's own save. |
| `src/warmap.js` | Paints the war map on a canvas. |
| `src/gundetail.js` | Fine detail laid over the gun models in your hands and in pictures. |
| `src/career.js` | Lifetime play stats: counting runs, merging copies and the line on the death screen. |
| `src/walls.js` | The three wall styles by depth theme: scrap fort, gothic arches and ruins. |
| `src/variants.js` | Gives each ordinary enemy its own dye and trophies (looks only) |
| `src/gearmodels.js` | The 3D models for the four gear slots, used on the floor and for loot pictures. |
| `src/impacts.js` | Flinch, death fall and the marks shots leave. Looks only; the poses are checked by `npm run check`. |
| `src/slots.js` | One gun slot per kind, which gun is better, and sorting guns into slots. No DOM, checked by `npm run check`. |
| `src/touch.js` | On-screen controls for touch-only devices; feeds the same input state as the keyboard. |
| `src/weapons.js` | The guns in your hands: firing, reloading, swapping and picking up. |
| `src/inventory.js` | The Arsenal screen and the bench: salvage, upgrades, locks and bulk salvage. |
| `src/floors.js` | The life of a floor: loading, prep room, waves, clearing and the gate. |
| `src/exitline.js` | The exit line shown once a floor is clear: the path on the floor grid from the player to the gate, the gold line mesh and the speed boost while you walk on it. The path helper is checked by `npm run check`. |
| `src/practice.js` | Boss practice. `state.practice` marks a fight that must write no record, save, echo or title. |
| `src/glory.js` | How much glory a won mission pays, and the ranks. |
| `src/slowframes.js` | Watches frame times in play and decides when to offer the low-quality preset once. |
| `src/stores.js` | The supply pile model for the Raid mission. |
| `src/rules.js` | Endless floor rules: one per floor from depth 11, picked from the seed. |
| `src/bounties.js` | Optional floor bounties: one per normal floor picked from the seed, progress events, clear rules and small rewards. |
| `src/saltflats.js` | The warland look: salt ground, crags and the night sky and light. A floor layout with `land: 'salt'` gets it. |
| `src/warrig.js` | The Iron Mother and her war engine. Parts marked `weak` take full damage, `preacher` parts are the wheels, the rest is plating. |
| `src/rigmoves.js` | How the war engine fights: circle, rev, ram, and stuck on rock. |
| `src/echoes.js` | Echoes of the fallen: saving, placing and waking your echo. |
| `src/runner.js` | The Flayed Runner model. |
| `src/deacon.js` | The Scrap Deacon model. |
| `src/reliquary.js` | The Reliquary model. |
| `src/pilgrim.js` | The Fuse Pilgrim model. |
| `src/foes.js` | Enemy behaviour: chasing, attacking, the Fuse Pilgrim's fuse and dying. |
| `src/bestiary.js` | The enemy pages of the Field Codex. |
| `src/enemyart.js` | Codex pictures: draws each enemy model once into a small off-screen image, one kind per idle slice. |
| `src/bolts.js` | Enemy shots: making, flying and hitting. |
| `src/clock.js` | The Ash Clock: timer, grades, rewards and its HUD. |
| `src/relic.js` | Active sigil powers: the power for each worn sigil, the cooldown helper and the tuning constants. No DOM dependency, checked by `npm run check`. |
| `src/bosses.js` | The Bell Tyrant and Pulpit models, built with the kit from `enemies.js`. `shapes()` also gives the regular enemy builders a tapered limb, a skull, a chain run and a fist. |
| `src/combat.js` | Melee, thrown bomb and explosive barrels. |
| `src/pickups.js` | Pickups (guns, gear, health, ammo) and the Ash Market stall and screen. |
| `src/endings.js` | Death and victory screens and the run summary. |
| `src/hud.js` | Banners, toasts, floaters, loot feed and HUD readouts. |
| `src/effects.js` | Particles and tracers. |
| `src/minimap.js` | The corner map: explored rooms, the gate, seen chest/bench/market/loot marks and awake enemies. The Field Manual names the marks and colours; keep it in step with `mark()` calls here. |
| `src/main.js` | Boot, renderer/camera, post-processing (a 4x multisampled scene target, ink, bloom and output passes), game state, run lifecycle, player movement, gear runtime and gear bag, champion variants, record storage, cloud wiring, `window.__game` debug API. |
| `src/gamepad.js` | Pure gamepad helper: deadzones, stick aim curve, trigger and button mapping, controller button bindings and just-pressed edges. No DOM dependency, checked by `npm run check`. |
| `src/dungeon.js` | `generateLayout()` (rooms, corridors, arena pits, props, spawns, waves, rune gate, floor metrics), `floorKind()`, `CHAMPIONS` and `championFor()`, Ash Clock limit/grade/carry helpers, `buildDungeon()` meshes and portal animation. |
| `src/loot.js` | Rarity, element, weapon type and manufacturer tables; `generateWeapon()`; gun legendaries; `generateGear()`, gear slots, stat info, affix pools, gear sets, gear legendaries; salvage and bench upgrade helpers (`upgradePrice`, `upgradeItem`); SVG icons for guns and gear. |
| `src/ui.js` | HTML builders for gun cards, menu cards, gear cards and empty slots. |
| `src/grit.js` | The look: `GrittyToonMaterial` (procedural grime sheet, projected in object space; used by `toonMaterial()`; ground soot is on for level geometry and off with `soot: false` for creatures, viewmodels and loot) and `createInkPass()` (depth-based ink lines, shadow hatching, grade and film grain; `uGrain` and `uHatch` turn grain and hatching off; reads the depth texture from the scene render target passed to it). |
| `src/enemies.js` | Enemy stat table, layered procedural models built from lathe profiles, rounded plates, torus trim and swept tubes (coats, masks, respirators, horns, antlers, halo, core, weapons), animation, hit flash. Models face +Z; limb pivots sit at the joints and `parts.head` marks headshots. Each kind is built and merged once, then cloned (see Enemy models and hit testing). |
| `src/world.js` | Ground, walls, props, lighting, collision `resolve()`, hit meshes pushed into `world` for shooting. |
| `src/viewmodel.js` | First-person gun models built from rounded, tapered and banded parts by weapon type/rarity, plus gloved hands, folded sleeves, cuffs and bracers (`HAND_SPECS` grip anchors per weapon type; `options.arms`). |
| `src/settings.js` | Player setting defaults and limits, shared with the cloud save. |
| `src/keys.js` | Keyboard actions, default keys, key labels, bindings normalisation and swap/reset helpers. No DOM dependency, checked by `npm run check`. |
| `src/history.js` | Run history: the last 20 runs on this device and their screen. |
| `src/transfer.js` | Save transfer: a `DB1-` text code with records, settings, trophies, echoes, run history, the Daily Pit and Weekly Challenge bests, the daily streak, boss practice best times, and the colorblind and captions switches, for Export save and Import save on the title screen. |
| `src/captions.js` | Optional captions for warning sounds. |
| `src/quality.js` | The Low / High / Max graphics levels. |
| `src/palette.js` | Colorblind colours and rarity shapes. |
| `src/damage.js` | Damage to enemies, elemental and legendary effects, damage over time. |
| `src/options.js` | The pause screen's settings, keyboard and controller button bindings and accessibility switches. |
| `showroom.html`, `src/showroom/` | The graphics test room, on its own page (see docs/GRAPHICS.md). |
| `src/themes.js` | Depth themes: stone, light, fog and wall decoration for each block of five depths. |
| `src/tutorial.js` | First-run tips: step triggers and finish rules, the HUD card and the saved skip/done flag. Step rules are checked by `npm run check`. |
| `src/run.js` | Run seeds, per-floor seeds, seed share links, the Daily Pit best and streak, and the Weekly Challenge seed and best. Layouts, enemies and champions follow the seed; loot does not. |
| `src/market.js` | Ash Market stock and prices. The stall and its screen are in `pickups.js`. |
| `src/status.js` | Damage-over-time refresh (`refreshDot`) for burn and corrode: keeps the gun that set the strongest active effect. |
| `src/merge.js` | Merges the static parts of a model into a few meshes to cut draw calls. Only untextured parts with matching materials merge; the rest keep their own mesh. Checked by `npm run check`. |
| `src/render.js` | Toon material helper, ink outlines, mesh helpers, soft-geometry kit (rounded boxes, capsules, spheres, tori, lathe profiles, swept tubes, diamond blades), spark texture. |
| `tools/model-gallery.html` | Dev-only page (not in the build) that stages the enemies and the weapon-and-hands viewmodels for visual checks. Open `/tools/model-gallery.html` on the dev server; options: `?mode=enemies`, `?mode=vm`, `&only=tyrant`, `&view=front`. |
| `src/audio.js` | `AudioEngine`: WebAudio synthesis for weapons, hits, UI, pickups, Ash Clock cues and ambience. Master volume, with separate music, effects and ambience levels under it. |
| `src/music.js` | The generated industrial metal soundtrack and its moods (calm, explore, fight, boss). |
| `src/reload.js` | Reload animation for each gun type, and the cue times its sounds follow. |
| `src/cloud.js` | `cloudReady`, save normalization and merge, Firebase lazy init, Google sign-in, transactional sync, status callbacks. |
| `src/style.css` | All styling. Sections are grouped by screen; the Ash Clock, gear row and sealed screen blocks are at the end. |

## Game states

`state.mode` in `src/main.js`:

```
menu ──▶ playing ──▶ paused ⇄ playing
            │  │        │
            │  │        ▼
            │  │     inventory (opens paused or from playing; returns to the same)
            │  ├──▶ market   (E at the stall on a cleared floor) ⇄ playing
            │  ├──▶ dead     (health reaches 0)      ──▶ restartRun / quitToTitle
            │  ├──▶ sealed   (Ash Clock reaches 0)   ──▶ restartRun / quitToTitle
            │  └──▶ victory  (depth 10 cleared once) ──▶ continueEndless / quitToTitle
            └──◀ quitToTitle ─▶ menu
```

Only `playing` runs the simulation (`updatePlaying` inside the `animate` loop). The Field Arsenal, pause and market screens freeze the world, including the Ash Clock and `state.time`. Ambient animation uses `sceneTime`, which never stops. The death, sealed and victory screens ignore keys and pad buttons for 0.8 s (`endScreenReady`).

## Frame loop

`animate(now)` in `src/main.js`:

1. Clamp `dt` to 0.05 s; advance `state.time` (not while paused, in the arsenal or in the market); adapt render resolution (`adaptResolution`); poll the gamepad (`pollGamepad`).
2. `playing`: `updatePlaying(dt, t)` runs `updatePlayer` → `updateViewmodel` → `updateWeapon` → `revealAroundPlayer` → `updateFloor` → `updateClock` → `updateEnemies` → `updateBolts` → `updatePickups` → `updateHudDynamic`.
3. Menu states run the slow orbit camera.
4. Update world, particles, tracers; redraw enemy health bars and minimap while a run is on screen; render through the `EffectComposer` (scene pass into one 4x multisampled target → ink pass, which reads colour and depth from it → bloom pass → output pass). Only the scene target is multisampled; the composer buffers, bloom and output passes use one sample per pixel. In low quality the ink and bloom passes are off, so the scene target is copied straight into a buffer for the output pass.

HUD updates happen every frame. `updateClockHud()` and other HUD code guard DOM writes so text/classes change only when needed.

## Input modes

`input.mode` is `kbm` or `gamepad`. `pollGamepad()` reads the first connected pad with `readPad()`. Any stick, trigger or button activity calls `padModeOn()`, which adds `pad-active` to the body (this flips the HUD control hints and shows the focus ring), drops pointer lock without pausing, and focuses the default control of the current overlay. Menus use spatial focus movement over buttons, gun cards and settings sliders. Mouse movement or a key press calls `padModeOff()`; a click on the game view then takes pointer lock again.

With the keyboard, menus use Tab and Shift+Tab to cycle the focusable controls of the active screen (`keyFocusable()`), Enter or Space to press a focused button or card, arrow keys to move a focused slider, and Esc or Backspace to go back or close. Tab in play still opens the Field Arsenal; in a menu it moves focus. `syncScreenFocus()` runs from `pollGamepad()` each frame: when the active screen changes it focuses the screen, remembers the last focused control of each screen, and gives focus back to the control behind a closed overlay. While `input.mode === 'gamepad'`, `requestLock()` does nothing and pointer-lock loss never opens the pause screen.

| Mode | Buttons |
| --- | --- |
| Playing | Left stick move, right stick aim, `RT` shoot, `LT`/`L3` sprint, `A` jump, `B` take loot, `X` reload, `Y`/D-pad right next gun, D-pad left previous gun, `LB` melee, `RB` bomb, `R3` sights, `VIEW` Field Arsenal, `START` pause. |
| Menus | D-pad or left stick move focus, `A` press focused control, `B`/`VIEW` back or close, `START` pause and resume; left and right on a focused settings slider change its value. |

## Run and floor lifecycle

- `startGame()` picks the run seed (`chooseSeed`: Daily Pit, typed, or random). Each floor uses `floorSeed(runSeed, depth)`. Restarting keeps a typed or daily seed and rolls a new random one.
- `startGame()` → `resetRun()`: clears the world, resets the player to the base human (100 health, 0 shield), empty gear, starter pistol, empty clock, then `beginFloor(1)`.
- `beginFloor(n, seed?)`:
  1. `generateLayout({ depth: n, seed })` picks the floor kind and builds the grid, props, spawns/waves, portal, and `clockLimit`.
  2. Store layout and run state, bind world meshes to the physics/hit lists, move the player to `layout.entry`.
  3. Show the floor banner, arm the Ash Clock (`startFloorClock`), apply Warden's Oath, and on depth 1 spawn the starter plating and boots ahead of the entry.
- `updateFloor(dt)`:
  - Dungeons wake packs when the player enters their room or gets within 9 m.
  - Arena floors drive `updatePitFloor()` (queued spawns, next wave, clear check).
  - Cleared floors: walking within 1.5 m of the portal calls `enterPrep()`; in the prep room the same check calls `descendFloor()`.
- Prep room (`state.prep`, `generateLayout({ prep: true })`): no clock or spawns. Holds dummy enemies (`e.dummy`: no AI, no health loss, and they never lock the gear bag), the floor's uncollected loot, the market stall and an arsenal bench pickup (`kind: 'bench'`) that salvages spare gear and guns for credits. `lendAmmo()` fills guns for practice and `clearFloorEntities()` gives the real ammo back.
- `maybeEndFloor()` is called from `killEnemy` and checks the floor kind: boss floors end when no champion stands, arenas need no pending enemies/waves, dungeons need no asleep spawns and no living enemies.
- `endFloor()`: settles the clock (`settleClockOnClear`), pays credits/XP with the grade multiplier, spawns the time cache, tribute pickups (arenas), updates records/cloud, shows the gate note and banner, and draws the exit line from the player to the gate. Depth 10 schedules the victory screen.
- `sealFloor()`: ends the run when the clock reaches zero; mode `sealed`, records saved, sealed overlay shown.
- `descendFloor()` → `clearFloorEntities()` → `beginFloor(depth + 1)`. The clock's `carryNext` from the previous floor is consumed by the new floor's `startFloorClock()`.

## Ash Clock and gear data flow

```
dungeon.js generateLayout ──▶ layout.clockLimit (computed from kind/depth/enemies/waves/rooms)
main.js beginFloor ──▶ startFloorClock(layout)
        limit = layout.clockLimit + min(15, carryNext) + round(gearMods.clock) + time bought at the market
updatePlaying ──▶ updateClock(dt) ──▶ last bell at 10s ──▶ sealFloor() at 0
endFloor ──▶ settleClockOnClear() ──▶ grade (share left), carryNext = min(15, floor(left/2))
          ──▶ credit multiplier ──▶ spawnTimeCache(res, layout) (gear pickup near the gate)
```

Gear flow:

```
generateGear({ level, luck, minRarity, slot?, forceLegendary? })   // loot.js
   │
   ├─ spawnGearPickup(gear, x, z)   // pickups.js: 3D model, beam, pickup entry { kind: 'gear', gear }
   │      └─ E near it → pickupGear(pickup) → equipGear(slot, gear) → refreshGearMods()
   │                       └─ old piece goes to player.bag (4 slots), or re-spawns at the spot if full
   └─ drops: spawnDrops(enemy) (boss/husk/normal), spawnTimeCache() (grade reward), depth-1 starter
```

`refreshGearMods()` sums all worn pieces and any active set bonus into `player.gearMods` and resizes `maxHp` / `maxShield`. Gameplay code reads `player.gearMods.*` (`updatePlayer`, `startReload`, `equipWeapon`, `killEnemy`, `spawnDrops`, `endFloor`, `beginFloor` for Warden's Oath, `updatePickups` for reach). The HUD and Field Arsenal read `player.gear` and `player.gearMods`.

## Combat and loot loop (short form)

- `fireWeapon()` raycasts `state.rayTargets` (world hit meshes + living enemy meshes) with spread, crit and element logic; hits go through `applyDamage()`. All health loss, including damage over time, goes through `damageHealth()`, which applies the champion ward, lifesteal and summon thresholds. Add new on-damage rules there.
- `killEnemy()` adds kills, credits and XP, applies on-kill gear effects, drops loot (`spawnDrops`) and calls `maybeEndFloor()`.
- Weapon pickups (`kind: 'weapon'`) need `E`; if all four gun slots are full, `E` swaps it with the held gun, which takes its place on the ground. Gear, health and ammo use other pickup kinds. Weapon and gear pickups use the same "nearest lootable" prompt; health and ammo are auto-collected on contact.
- `addXp()` levels the player (drop level only; refills health/shield) and never changes max stats.

## Enemy models and hit testing

`createEnemyModel(kind)` builds a kind once (`buildTemplate`), merges its static parts per joint (`merge.js`) and clones the result for each enemy. `beginFloor()` calls `preloadEnemyModels` for the kinds that floor uses (spawns, waves, chest guards, stores and their `adds`), so the models are built during the floor load. A kind not built yet is made on its first spawn. The title screen builds no enemy models.

- Cloned enemies share geometry. It is tagged `geometry.userData.shared`, and `disposeTree()` skips it. Never dispose it, or change it on one enemy.
- Materials are copied per enemy, so hit flash stays per enemy.
- Shots do not test the merged meshes. Each joint has a `HitVolume` that checks a bounding sphere, then the original part shapes, so headshots work as before.
- To add a moving part, add its name to `JOINTS` in `enemies.js`. Anything not listed is merged into its nearest listed parent and cannot move on its own.

## Debug API

`window.__game` exposes the live objects and helpers listed in `CONTRIBUTING.md`, for console checks and Playwright smoke runs. It exists only on the dev server (`import.meta.env.DEV`), not in the built game. Treat it as a testing seam, not a public API.

## Persistence

- `localStorage` keys: `dust-and-bone-record-v1` (best depth, total kills, legendaries), `dust-and-bone-settings-v1` (all settings in `settings.js`, plus `updatedAt`) and `dust-and-bone-daily-v1` (today's Daily Pit best; this device only). `dust-and-bone-streak-v1` holds the Daily Pit streak (`last` local day and `count`), and `dust-and-bone-streak-reward-v1` the highest streak reward milestone paid (3, 7 or 30 days); both this device only, not in cloud saves. `dust-and-bone-practice-v1` holds boss practice best times and `dust-and-bone-access-v1` the colorblind, captions and left-handed touch switches; both on this device only and both in save transfer codes.
- The Field Codex has no storage key of its own. Its unlocks come from the champion profile and the war camp save: Marshal Vey's page opens when you are champion, and the Iron Mother's page opens when both camp missions are won.
- `saveRecord()` / `saveSettings()` write local storage and push to the cloud when signed in.
- `commitRunRecord()` folds a finished run into the lifetime record once. `saveOnLeave()` does the same on `pagehide`, counting only what is not yet banked.
- Gear, guns and credits live in the current run only. A refresh or a new run starts fresh.

## Offline and install

- `public/manifest.webmanifest` makes the site installable: name, 192 and 512 px icons in `public/icons/`, `display: standalone`, theme colour `#0b070c` and start URL `/1st-Person/`. `index.html` links it with `rel="manifest"` and adds an `apple-touch-icon`.
- `vite.config.js` has a small build plugin that writes `dist/sw.js` after the build. It caches every built file under `dust-and-bone-v<package version>`, so each release gets a new cache; activation deletes older `dust-and-bone-*` caches. Bump the version in `package.json` for a release to replace the cached build.
- `src/main.js` registers `sw.js` in the production build only (`import.meta.env.PROD`). The dev server never caches.
- The service worker handles same-origin GET requests under `/1st-Person/` only. Pages use network-first with the cached `index.html` as the offline fallback; hashed assets use cache-first and are added to the cache on first use. Requests to Google and Firebase go straight to the network, so cloud sign-in and sync need a connection.
- Cloud saves stay optional offline: `src/cloud.js` keeps changes pending and sets the account bar phase to `offline` instead of an error when `navigator.onLine` is false. When the browser comes back online, pending saves sync. Local records and settings always save.
- Checked in the `build` smoke area: the manifest loads, the service worker takes control, and after a reload with the network off the title screen loads and a run starts.

## First load

The title screen needs the menu floor, its featured gun pictures, the game script and the styles. Firebase (Google sign-in and cloud saves) and the enemy models are not needed for it.

- `boot()` loads the menu floor and the featured gun pictures, then shows the title screen. Enemy models are built when a floor loads, not at boot (see Enemy models and hit testing).
- `afterTitle()` waits for idle time after the title screen shows, then calls `initAccount()`. The Firebase chunks (about 225 kB compressed) download only then. A player who signs in before that still works: the sign-in button starts cloud init itself when needed.

Measured on a headless cloud browser with a production build, the four Firebase settings set, and a cold browser cache (times move with the device and the network):

| Measure | Before #296 | After #296 |
| --- | --- | --- |
| Boot work before the title screen | 1.35–1.47 s | 0.74–0.78 s |
| Enemy model build in boot | 0.56–0.61 s | 0 on the title screen |
| Time from game script start to title screen | 3.09–3.18 s | 2.25–2.35 s |
| Download before the title screen | about 642 kB | about 417 kB |
| Firebase download before the title screen | 225 kB | 0 kB (loads after the title) |

The rest of the boot work is the menu floor (about 0.42–0.48 s) and the two featured gun pictures (about 0.35–0.38 s). The first frames take about 1.5 s more in that software-rendered browser. Total first-visit download is about 642 kB compressed (2.05 MB decoded): game script 314 kB, Firebase 225 kB, fonts 70 kB, HTML 17 kB and CSS 16 kB.

## Performance notes

- Adaptive resolution lowers the pixel ratio when frames are slow (minimum 0.62) and raises it again when frames are fast.
- The loop clamps `dt` to 0.05 s, so slow frames slow game time instead of skipping simulation.
- Runtime code avoids per-frame allocations in hot loops where practical; HUD and minimap have their own throttles (minimap redraws at most every 0.06 s).
- Enemy spawn/pathfinding uses a grid flow field (`layout.updateFlow`, refreshed every 0.22 s).

## Things to watch when editing

- `worldHitMeshes` is rebuilt on every floor change; raycasting and LOS depend on it.
- Portals are objects `{ x, z, dx, dz }` where `(dx, dz)` points out of the floor (toward the gate wall). Pickups placed near a gate should step inward with `-dx, -dz`.
- The market stall is a `pickups` entry of kind `market`, so floor cleanup removes it.
- `clearFloorEntities()` removes enemies and pickups; anything new that lives on a floor must be cleared there.
- `state.clock` is replaced wholesale by `startFloorClock()`; do not keep references across floors.
- Cloud status callbacks (`onCloudChange`) can fire while a run is active; the account UI only updates on the menu.
