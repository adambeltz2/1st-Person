# DUST & BONE

A single-player, browser-playable, cel-shaded wasteland FPS with random floors, randomized loot, legendary guns and gear, and a hard floor timer called the **Ash Clock**.

You are only human: 100 health, no shield, the same legs. Gear is your power. Descend into the Pit, clear each random floor before the Ash Clock runs out, and take what the Ashen Choir leaves behind.

Current version: **1.68.0** — see [CHANGELOG.md](CHANGELOG.md).

**Play the game:** [https://adambeltz2.github.io/1st-Person/](https://adambeltz2.github.io/1st-Person/).

## Screenshots

![Title screen with the version badge](docs/screenshots/title.png)

| | |
| --- | --- |
| ![The Pulpit in its arena with an Flayed Runner, a Reliquary and a Scrap Deacon](docs/screenshots/boss-arena.png) | ![Gameplay among carved pillars with a legendary rifle](docs/screenshots/gameplay.png) |
| ![The enemy models: Flayed Runner, Scrap Deacon, Reliquary, Fuse Pilgrim, Bell Tyrant and The Pulpit](docs/screenshots/enemies.png) | ![All five gun types with the gloved first-person hands](docs/screenshots/weapons.png) |
| ![Pause screen with keyboard, mouse and gamepad controls](docs/screenshots/pause.png) | ![Field Manual with controls, enemies, loot and the Ash Clock](docs/screenshots/field-manual.png) |

Screenshots are taken from the dev server. They live in `docs/screenshots/`.

## Quick start

Requires Node 22 or newer.

```bash
npm ci
npm run dev
```

Open the URL that Vite prints (default `http://localhost:5173`). To match the default preview port used in this repo's docs:

```bash
npm run dev -- --port 3000 --strictPort
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload. |
| `npm run check` | Headless checks for floor generation, the Ash Clock and gear rolls (no browser needed). |
| `npm run test:rules` | Run `firestore.rules` in the Firestore emulator and check good saves pass and bad saves are refused. Needs Java 25. |
| `npm run smoke` | Play scripted moments in a headless Chrome and fail on any page error. Add `-- loot bosses` to run only some areas. |
| `npm run build` | Build the static site into `dist/`. |
| `npm run preview` | Serve the built `dist/` locally. |

CI runs `npm run check`, `npm run build`, `npm audit --audit-level=high`, `npm run test:rules` and `npm run smoke` on pull requests and on pushes to `main`.

## Touch (phones and tablets)

On a touch-only device the game keeps the screen on during a run and shows its own controls: a stick under the left thumb (push further to sprint), drag on the right to look, and buttons for fire (with ammo; drag from it to aim while shooting), sights, jump, reload, use, swap gun, strike, bomb, boot dash, sigil power, the Field Arsenal and pause. A LEFT-HANDED TOUCH switch on the pause screen swaps the sides: the stick goes under the right thumb and the buttons move to the left. Play sideways. A run asks for full screen. The gun fires by itself while the crosshair is on an enemy (turn AUTO FIRE off on the pause screen), a light aim assist helps you stay on them, and dragging from any button aims. Buttons such as reload, strike, bomb and the Field Arsenal (safe room only; it is also on the pause screen) show only when they are useful.

## How to play

- **Enter the Pit.** Every depth is a fresh random floor: a dungeon of rooms and corridors, an open arena of waves, or every fifth depth a champion arena with the Bell Tyrant or The Pulpit. Clear it and the rune gate opens. A gold line on the ground leads to the gate, and walking on the line moves you 35% faster. Walk into the gate to reach the **prep room**: try your guns on targets (they show total damage and damage per second) and look over your loot with no clock, then take its gate down. Depth 10 ends the story; endless floors continue after it.
- **Boss practice.** Fight the Bell Tyrant, The Pulpit or the Iron Mother straight from the title screen. A timer runs during the fight, and the result shows your time and damage taken. Your best time for each champion is kept on this device. Nothing counts toward records.
- **The war camp.** Champions can ride to a camp with a war map and take missions: hunt a captain or hold a post against waves, out on the moonlit salt flats. Win both and the first warlord, the Iron Mother, comes out in her war engine. Won missions pay glory, glory raises your rank and pays a one-time credits reward for each new rank, and she leaves behind a relic shotgun found nowhere else. The war party has its own gear and save.
- **Field Codex.** Story pages for Marshal Vey and the warlords of the Warlands, pages for every enemy, gun type and gear slot, and pages for every legendary are on the title screen and the pause screen. A page unlocks when you meet the person, enemy or item in it, and each page you unlock shows a picture.
- **Keyboard menus.** Every menu, the war map and the Field Codex work with the keyboard alone: Tab and Shift+Tab move focus, Enter or Space press the focused control, arrow keys move a slider, and Esc or Backspace go back or close.
- **Beat the Ash Clock.** Every floor has a time limit built from that floor. Clear it in time to earn **SWIFT**, **STEADY** or **SCRAPED**. At zero the gate seals and the run ends. You do not die; you just ran out of time. See [docs/ASH-CLOCK.md](docs/ASH-CLOCK.md).
- **Floor bounties.** Each floor in a normal, Daily Pit or Weekly Challenge run has one optional bounty picked from the floor seed: kill 3 enemies, kill an enemy with melee, clear without healing, take no damage for 20 seconds after the clock starts, or clear with half the Ash Clock left. A small HUD line shows it and its reward: credits or a few seconds carried to the next floor. Floors that cannot offer a bounty skip it, and the same seed gives everyone the same bounty. War missions also carry one optional bounty picked from the mission seed; meeting it adds 20 glory to the mission payout, while Pit bounty rules, rewards and seeds stay the same. See [docs/ASH-CLOCK.md](docs/ASH-CLOCK.md).
- **Gear up.** Four gear slots: **plating** (shield), **boots** (speed), **mask** (reload and swap speed), **sigil** (clock seconds, luck, credits). Walking over gear wears it if the slot is empty; otherwise press `E` to swap, and the old piece goes into a four-slot gear bag. Two pieces of one set add a bonus. Sigil cards, bench rows and loot prompts name the sigil's active power and its cooldown. Worn boots also give **Spur Dash**: press `F` or D-pad up to dash 4.5 metres in 0.2 seconds along your movement, or along your view when standing still. It stops at walls and has a 10 second cooldown; the HUD shows SPUR DASH and its cooldown. In the Field Arsenal you can save up to three loadout presets and wear them when no enemy is awake. Eight legendary pieces carry red text and a real effect. A sigil power plays a sound when it fires and a short chime when its cooldown ends; both follow the effects volume and mute, and both have sound captions.
- **Share a run.** Copy a short text summary or a seed link from any end screen, or save a picture card of one run from Run History. COPY REPORT in Run History lists each run and adds totals per depth: floor clears, clear time, average time, grades and runs ended there.
- **Seven enemies.** Flayed Runners, Scrap Deacons, Reliquaries, Fuse Pilgrims, Choir Cantors that slow you, and two champions.
- **Cursed chests.** Once a floor is clear, risk one more fight for rare loot.
- **Echo time.** Fast clears bank seconds. Spend them to rise where you fell, once the bank is gone it is gone.
- **Explosive barrels.** Shoot a barrel to blow up what is near it, you included.
- **Loot.** Enemies drop guns and gear. You carry four guns, one slot each: sidearm, shotgun, automatic (SMG or assault rifle) and sniper. Walking over a gun puts it in its slot and switches to it if it is better, and stores it for the Gun Cage if it is not. A locked gun is never replaced. `X` drops the gun you hold. Every safe room has a Gun Cage: walk up to it to take, store or swap guns. It holds up to eight and keeps them for later safe rooms in the run. Things you drop yourself wait for `E`. Health kits and ammo crates are picked up by walking over them, and stay on the floor if you are full.
- **Trade.** A stall in the prep room sells healing, a gun, gear or extra clock time for credits. The bench beside it upgrades spare gear and spare guns for credits: each upgrade raises an item one level, keeps its rarity, set, affixes and legendary effect, and recalculates its stats and value. The price rises with level and rarity, and you get 2 upgrades per floor. Legendary items, worn gear and the held gun cannot be upgraded. The bench also salvages spares for credits (30% of value, 50% for legendary items). Lock any gun or gear card to keep it safe from salvage, and use SALVAGE ALL COMMON at the bench to clear common spares in one step.
- **Compete.** Type a seed to replay a run's floors, or play the Daily Pit or the Weekly Challenge. The Weekly Challenge gives everyone one seed and one twist for each UTC week (Monday to Sunday), and keeps your best depth for that week on this device.
- **Install and play offline.** The live site is a web app: install it from your browser's address bar or menu, and it plays offline after the first load. The built game, fonts and Firebase files are cached under a versioned cache, and a new release replaces the old one. When a new version is ready, a short notice with a RELOAD button shows on the title screen and the pause screen; the game never reloads by itself. Cloud sign-in and sync need a connection and fail quietly offline; local records and settings still save.
- **Move your progress.** EXPORT SAVE and IMPORT SAVE on the title screen turn your records, settings, trophies, echoes, run history, Daily Pit and Weekly Challenge bests, daily streak, boss practice best times, and colorblind and captions switches into one text code. Copy or download it, then paste it on another browser and press Import code. Records and trophies keep the best of both copies. Echoes and run history are added together. The bests, streak and practice times keep the later or faster copy. Settings and switches come from the code.
- **Make it comfortable.** The pause screen has aim speed, invert Y, view width, less shake, less hurt flash, grain and hatching on or off, a low-quality preset for slower computers, and music, effects and ambience volume. It also has a text size choice (small, normal or large), a fullscreen button, and options to toggle sights and sprint instead of holding them. You can also change the keyboard keys and reset them to defaults. The HUD hints and Field Manual show your keys. Controller players can change the buttons for jump, reload, take loot, melee, the bomb, the sigil power, the boot dash, sights, the Field Arsenal and pause, and reset them to defaults. The pause screen and Field Manual show your buttons. Controller players can also set the stick deadzone and right-stick aim speed on the same screen. Vibration works on a controller and on a phone; the VIBRATION button on the pause screen turns it on. If frames stay slow for a few seconds in play, a one-time hint offers to turn on the low-quality preset. It never turns it on without a click, and Not now is saved. New players see short tips for each main action; skip them on the pause screen and they stay off. The game also follows the system "reduce motion" setting.

### Controls

These are the default keyboard keys. Change them on the pause screen; the HUD hints and Field Manual use your keys.

| Input | Action |
| --- | --- |
| `W A S D` | Move |
| Mouse | Aim |
| `LMB` | Shoot |
| Hold `RMB` | Aim down sights |
| `R` | Reload |
| `1–4` / wheel | Swap gun |
| `E` | Swap a gun or gear, open the bench or market |
| `V` | Melee strike |
| `G` | Throw a bomb |
| `F` | Spur dash (worn boots) |
| `SHIFT` | Sprint |
| `SPACE` | Jump |
| `TAB` | Field arsenal (loadout) |
| `M` | Mute |
| `P` / `ESC` | Pause |

### Controller

Plug in a standard-mapping controller (Xbox, PlayStation, 8BitDo or similar) and press any button. The game switches to the controller and works in every menu. Move the mouse or press a key to switch back.

These are the default controller buttons. Change jump, reload, take loot, melee, the bomb, the sigil power, the boot dash, sights, the Field Arsenal and pause on the pause screen. Reset them to defaults there too. The pause screen and Field Manual show your buttons. `A` and `B` stay as pick and go back in menus. The sticks, triggers and `Y` stay fixed; D-pad left and right stay as gun swap.

| Input | Action |
| --- | --- |
| Left stick | Move |
| Right stick | Aim |
| `RT` | Shoot |
| `R3` (click right stick) | Sights on or off (change on pause) |
| `LT` / `L3` | Sprint |
| `A` | Jump (change on pause); pick in menus |
| `B` | Take a gun or wear gear (change on pause); go back |
| `X` | Reload (change on pause) |
| `Y` | Next gun |
| `LB` | Melee strike (change on pause) |
| `RB` | Throw a bomb (change on pause) |
| D-pad up | Spur dash (change on pause) |
| D-pad left | Previous gun |
| D-pad right | Next gun |
| `VIEW` (Back) | Field arsenal (change on pause) |
| `START` | Pause and resume (change on pause) |
| D-pad / left stick | Move in menus; left and right adjust volume |

## Cloud saves (optional)

Records (best depth, total kills, legendaries found), settings, trophies, an unfinished run and the war party can sync to the player's own Google account through Firebase Auth and Cloud Firestore. The game stays fully playable as a guest.

To turn sync on, create a Firebase web app and set these environment variables (for example in `.env.local` for local dev, or in GitHub repository variables for the Pages build):

```
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_APP_ID
```

Publish [firestore.rules](firestore.rules) in the Firebase console. The account bar stays hidden until all four values are present. Full setup and the merge rules are in [docs/CLOUD-SAVES.md](docs/CLOUD-SAVES.md). Never commit real keys.

## Project layout

| Path | What lives there |
| --- | --- |
| `index.html` | Single page: HUD, menus, Field Arsenal, results screens, Field Manual. |
| `src/main.js` | Game loop, player, floors, Ash Clock, gear runtime, pickups, HUD, input, debug API. |
| `src/hud.js` | Banners, toasts, damage numbers, loot feed and HUD readouts. |
| `src/effects.js` | Spark and dust particles and shot tracers. |
| `src/minimap.js` | The corner map. |
| `src/resume.js` | Saving a run and continuing it later. |
| `src/presets.js` | Saved gear loadout presets: saving, wearing and deleting them. |
| `src/echoes.js` | Echoes of the fallen: saving, placing and waking your echo, and its scaling. |
| `src/codex.js` | Field Codex: Warlands story pages, unlock rules and the screen logic. |
| `src/crash.js` | The message shown when the game breaks. |
| `src/bosses.js` | The two boss models. |
| `src/bossmoves.js` | How the two champions fight. |
| `src/rigmoves.js` | How the Iron Mother’s war engine drives and rams. |
| `src/warrig.js` | The war engine and the Iron Mother models. |
| `src/weapons.js` | The guns in your hands: firing, reloading, swapping and picking up. |
| `src/inventory.js` | The Arsenal screen and the bench: salvage, upgrades, locks and bulk salvage. |
| `src/floors.js` | The life of a floor: loading, prep room, waves, clearing and the gate. |
| `src/practice.js` | Boss practice from the title screen. |
| `src/glory.js` | Glory for won missions, and the ranks it buys. |
| `src/stores.js` | The supply pile model for the Raid mission. |
| `src/rules.js` | Endless floor rules: one per floor from depth 11, picked from the seed. |
| `src/saltflats.js` | The salt flats: ground, rock, night sky and light. |
| `src/runner.js` | The Flayed Runner model. |
| `src/deacon.js` | The Scrap Deacon model. |
| `src/reliquary.js` | The Reliquary model. |
| `src/pilgrim.js` | The Fuse Pilgrim model. |
| `src/combat.js` | Melee, thrown bomb and explosive barrels. |
| `src/pickups.js` | Loot on the floor, pickups and the Ash Market stall. |
| `src/endings.js` | Death and victory screens, run stats and run summary. |
| `src/input.js` | Keyboard, mouse, gamepad and pointer lock. |
| `src/dungeon.js` | Random floor generation (dungeons, arenas, boss floors), props, clock limits and grades. |
| `src/loot.js` | Procedural guns, legendaries, gear generation, rarity and affix tables, salvage and bench upgrade helpers, icons. |
| `src/ui.js` | Card markup for guns and gear in the Field Arsenal and menus. |
| `src/enemies.js` | Enemy models, animation and stats. |
| `src/history.js` | Run history: the last 20 runs on this device and their screen. |
| `src/trophies.js` | Trophies: unlock rules, this-browser save, list markup and the unlock banner. |
| `src/transfer.js` | Save transfer: the export and import text code for records, settings, trophies, echoes and run history. |
| `src/captions.js` | Optional captions for warning sounds. |
| `src/quality.js` | The Low / High / Max graphics levels. |
| `src/bestiary.js` | The enemy pages of the Field Codex. |
| `src/enemyart.js` | Enemy pictures for the Field Codex. |
| `src/palette.js` | Colorblind colours and rarity shapes. |
| `src/damage.js` | Damage to enemies, elemental and legendary effects, damage over time. |
| `src/options.js` | The pause screen's settings, key bindings and accessibility switches. |
| `showroom.html`, `src/showroom/` | The graphics test room, on its own page (see docs/GRAPHICS.md). |
| `src/themes.js` | Depth themes: stone, light, fog and wall decoration for each block of five depths. |
| `src/tutorial.js` | First-run tips: step rules, the HUD card and the saved skip flag. |
| `src/keys.js` | Keyboard actions, default keys, bindings and key labels. |
| `src/touch.js` | On-screen controls for phones and tablets: move stick, drag to look, buttons. |
| `src/gamepad.js` | Gamepad helper: deadzones, triggers, buttons, controller button bindings and touch-only detection. |
| `src/world.js` | Floor meshes, lights, collision helpers. |
| `src/viewmodel.js` | First-person weapon models. |
| `src/render.js` | Shared toon materials and mesh helpers. |
| `src/settings.js` | Player setting defaults and limits. |
| `src/run.js` | Run seeds, seed share links, the Daily Pit and the Weekly Challenge. |
| `src/bounties.js` | Optional floor bounties: deterministic pick, progress events, clear rules and small rewards. |
| `src/market.js` | Ash Market stock and prices. |
| `src/status.js` | Damage-over-time refresh helper for burn and corrode. |
| `src/range.js` | Practice-range readout: total damage and damage per second on a target. |
| `src/merge.js` | Merges static model parts to cut draw calls. |
| `src/audio.js` | WebAudio sound engine. |
| `src/music.js` | Generated soundtrack. |
| `src/reload.js` | Reload animations. |
| `src/cloud.js` | Google sign-in, save merge and Firestore sync (lazy loaded). |
| `src/style.css` | All UI styling, including the Ash Clock and gear cards. |
| `scripts/check.mjs` | Headless sanity checks used by `npm run check` and CI. |
| `scripts/rules-test.mjs` | Runs the database rules in the Firestore emulator for `npm run test:rules` and CI. |
| `scripts/release-notes.mjs` | Pulls a version's section from the changelog for GitHub Releases. |
| `firestore.rules` | Firestore security rules: each player can only touch their own document. |
| `firebase.json` | Firebase tool settings for the Firestore emulator used by `npm run test:rules`. |
| `vite.config.js` | Vite build settings. Sets the base path `/1st-Person/` for GitHub Pages and writes `dist/sw.js`, the offline service worker. |
| `public/manifest.webmanifest` | Web app manifest: name, icons, colours, standalone display and start URL. |
| `public/icons/` | App icons (192 and 512 px) for install and the home screen. |
| `docs/` | Design, architecture, cloud-save and release documentation. `docs/screenshots/` holds the images shown in this README. |
| `.github/` | CI, release and Pages workflows, PR and issue templates, code owners. |

## Documentation

- [docs/ASH-CLOCK.md](docs/ASH-CLOCK.md) — timer rules, limits, grades, rewards, gear design and tuning.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — code map, game states, data flow, debug API.
- [docs/CLOUD-SAVES.md](docs/CLOUD-SAVES.md) — Firebase setup, merge rules, verification checklist.
- [docs/RELEASING.md](docs/RELEASING.md) — versioning, CI, tag and GitHub Release process.
- [CONTRIBUTING.md](CONTRIBUTING.md) — workflow, checks, code and text style.
- [CHANGELOG.md](CHANGELOG.md) — what changed in each version.

## Status and known gaps

- The Ash Clock limits, grades and gear drops are first-pass numbers. They pass the headless checks and a browser smoke run, but they still need tuning by hand in real play.
- Google sign-in works on the live site. Cross-device sync is tested against the Firebase emulators but not yet confirmed with two real devices.
- GitHub Pages deploys `main` through `.github/workflows/pages.yml` to <https://adambeltz2.github.io/1st-Person/>. The workflow turns Pages on (Source: GitHub Actions) when it is not on yet; if that fails, set **Settings → Pages → Source: GitHub Actions** by hand and rerun the workflow. The four `VITE_FIREBASE_*` repository variables turn on the account bar on the live site. See [docs/RELEASING.md](docs/RELEASING.md).

## License

[MIT](LICENSE). You can use, change and share the code as long as you keep the copyright notice.
