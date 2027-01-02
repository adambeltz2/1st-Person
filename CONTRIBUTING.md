# Contributing to DUST & BONE

Thanks for helping. This guide keeps changes easy to review and safe to release when more than one developer is working.

## Ground rules

- **Keep player-facing text simple.** Use short sentences, common words and active voice. Say what a thing does; avoid jargon in the UI. New mechanics get a line in the Field Manual (`index.html`).
- **Ask before adding a dependency.** The game runs on Vite, Three.js and Firebase only. Build new mechanics with what is already here when you can.
- **Plain ES modules.** JavaScript with semicolons and 2-space indentation, matching the files around you. No TypeScript.
- **Art is procedural.** Models, icons and effects come from code (`src/dungeon.js`, `src/enemies.js`, `src/viewmodel.js`, `src/loot.js`). Fonts come from `@fontsource`.
- **Model look:** creatures and first-person hands use the soft-geometry kit in `src/render.js` (rounded boxes, capsules, spheres, tori, lathe profiles, swept tubes, diamond blades) with toon materials and ink outlines. Avoid stacking plain boxes for bodies. Preview models without starting a run at `/tools/model-gallery.html` on the dev server (`?mode=enemies`, `?mode=vm`, `&only=tyrant`).
- **Do not commit secrets.** No `.env*` files, Firebase keys or tokens. Real values live in GitHub repository variables for the Pages build, or in your own untracked `.env.local`.

## Set up

```bash
npm ci
npm run dev -- --port 3000 --strictPort
```

Optional cloud sync needs the four `VITE_FIREBASE_*` variables (in GitHub repository variables for the Pages build, or in `.env.local` locally); see [docs/CLOUD-SAVES.md](docs/CLOUD-SAVES.md). Without them the game runs as a guest.

## Workflow

- `main` is protected. Do not push to it directly.
- Branch from `main`:
  - `feat/<short-name>` for new mechanics and content
  - `fix/<short-name>` for bugs
  - `docs/<short-name>` for documentation only
  - `chore/<short-name>` for tooling and release chores
- Keep pull requests small and about one thing. Big features can land in steps.
- Commit messages use a simple prefix: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`. A short body explains why when it is not obvious.
- Every PR goes through the template in `.github/PULL_REQUEST_TEMPLATE.md` and needs green CI (`npm run check`, `npm run build`, `npm audit --audit-level=high` and `npm run smoke`).
- Link the issue or milestone the PR belongs to. Ask for a review when the PR is ready.
- Keep `CHANGELOG.md` current under `## [Unreleased]` while you work. The release PR moves those lines under the version number.
- **One release owner.** Only the release owner opens release PRs and tags versions. The release owner is **Freebuff**. The repository owner can change this by editing this line.
  - Everyone else: merge your work with its `Unreleased` lines, then tell the release owner your batch is ready, in a comment on your last PR. Do not bump the version.
  - Release owner: before you open a release PR, check that no release PR is already open.
- **One merge at a time.** Developers share `main` and `CHANGELOG.md`, so merging at once sends each other back to update and retest.
  - While a release PR is open, nothing else merges.
  - Before you merge or open a release PR, look for another developer's PR that is ready to merge, and let it finish first.
  - After you bring `main` into your branch, check that your changelog lines are still under `Unreleased`, not inside a released version.
- **Every batch of merged changes ends with a full release.** Do not stop after merging fix PRs. The release owner runs these steps:
  1. Open a release PR (`chore/release-vX.Y.Z`) that bumps the version in `package.json` and the lockfile, moves the `Unreleased` lines under `## [X.Y.Z] - YYYY-MM-DD`, and updates the README version line.
  2. Merge the release PR after CI passes.
  3. Tag `vX.Y.Z` on `main`.
  4. Let the Release workflow publish the GitHub Release, with notes from `CHANGELOG.md` and the game zip attached, then check the release page and zip.
  Pick PATCH for fixes, MINOR for new content and MAJOR for changes that break saves or controls. The full checklist is in [docs/RELEASING.md](docs/RELEASING.md).

## Checks before you open a PR

```bash
npm run check                  # floors, Ash Clock, gear, champions, seeds, market, settings, gamepad, cloud merge
npm audit --audit-level=high   # known high or critical dependency problems fail; low and moderate are listed
npm run build                  # production build
npm run test:rules             # real firestore.rules in the Firestore emulator (needs Java 25)
npm run smoke                  # headless Chrome: scripted play on the dev server and the built game (set CHROME_BIN if it is not found)
```

If `npm audit` reports a high or critical problem, update the dependency in the same PR and run `npm install` so the lockfile changes with it. Low and moderate findings are printed in the log and do not fail CI; fix them in the same way when a safe update exists. Never hide a finding with `--ignore` flags or a lower audit level.

The smoke test is split by area in `scripts/smoke/`. Run only the areas you are working on, for example `npm run smoke -- loot bosses`; CI runs them all, in six groups side by side (`npm run smoke -- --shard=1/6` runs one group, and `SMOKE_SHARDS` in `scripts/smoke/shards.mjs` sets how many).

- Each area starts in an empty browser profile, so it must not depend on another. Call `startRun()` to begin a run.
- Add your checks to the area that fits, or add a new file and name it in `AREAS` in `scripts/smoke.mjs`.
- Frames are not drawn during the tests, to keep them fast. Call `draw()` when a check needs the picture. A new enemy is drawn automatically once it is in `ENEMY_INFO`.

For gameplay changes, also play one short run in the browser:

1. Start a run and take the plating and boots on depth 1 (`E` near each piece).
2. Open the Field Arsenal (`TAB`) and check the worn gear row.
3. Clear a floor and check the gate note and Ash Clock grade.
4. Let a floor's clock run out (or use the debug helper below) and check the Gate Sealed screen, then Try Again.
5. Take the gold gate to the prep room: shoot a target, open the bench and the Ash Market (`E`), then take its gate down.
6. Swap a spare from the gear bag in the Field Arsenal with no enemy awake.
7. Change a comfort setting on the pause screen, reload, and check it stayed.
8. Type a seed, start a run, restart it, and check the floor is the same.

### Testing helpers

On the dev server, `window.__game` in the browser console exposes the game for checks and automation. It is not in the built game.

- `state`, `player`, `enemies`, `pickups`, `layout`
- `beginFloor(depth, seed)`, `descendFloor()`, `endFloor()`, `nextFloor()`, `sealFloor()`
- `setClockLeft(seconds)`, `state.clock`, `clockGrade(left, limit)`, `clockCarry(left)`
- `generateGear({ slot, rarity, level, forceLegendary })`, `giveGear()`, `equipGear(slot, gear)`, `pickupGear(pickup)`
- `killAll()`, `wakeRoom(id)`, `spawnAt(kind, distance)`
- `openInventory()`, `closeInventory()`, `renderInventory()`, `wearFromBag(i)`, `dropFromBag(i)`
- `savePreset(i)`, `wearPreset(i)`, `deletePreset(i)`
- `openMarket(stall)`, `buyMarketItem(id)`, `closeMarket()`; the stall is the `pickups` entry with `kind: 'market'`
- `generateGear({ slot, key, forceLegendary: true })` asks for one particular legendary

Game time runs slower than real time when frames are slow (`dt` is capped), so wait on a state change, not a fixed delay.

Useful seeds: depth 2 seed 3 is an arena with two waves of five; depth 5 seed 12 is the Bell Tyrant floor; depth 4 seed 2 is a three-wave arena.


**Graphics work** follows the target and budgets in [docs/GRAPHICS.md](docs/GRAPHICS.md). `npm run smoke -- budget` fails when a measured floor gets much heavier.

## Where to change what

| Change | Files |
| --- | --- |
| Ash Clock formulas, grades, carry cap | `src/dungeon.js` (`ashClockLimit`, `clockGrade`, `clockCarry`), docs in `docs/ASH-CLOCK.md` |
| Clock rewards, cache rarity, HUD text | `src/main.js` (`endFloor`, `spawnTimeCache`, `updateClockHud`, `sealFloor`) |
| Gear stats, affixes, legendaries | `src/loot.js` (`GEAR_SLOTS`, `GEAR_AFFIX_POOLS`, `GEAR_LEGENDARIES`, `generateGear`) |
| Gear sets | `src/loot.js` (`GEAR_SETS`) |
| Saved loadout presets | `src/presets.js`, Field Arsenal in `src/main.js`, `src/resume.js` |
| Champion variants | `src/dungeon.js` (`CHAMPIONS`), `src/main.js` (`applyChampion`, `damageHealth`, `summonAdds`) |
| Ash Market stock and prices | `src/market.js`, screen in `src/pickups.js` and `index.html` |
| Settings | `src/settings.js`, pause screen in `index.html`, `registerSettingControls` in `src/main.js` |
| Key bindings | `src/keys.js`, `src/input.js`, pause screen in `index.html`, `onKeyCapture` in `src/main.js` |
| First-run tutorial | `src/tutorial.js`, tutorial card and pause skip button in `index.html`, hooks in `src/main.js` |
| Seeds and Daily Pit | `src/run.js` |
| Gear effects in play | `src/main.js` (`refreshGearMods`, `updatePlayer`, `killEnemy`, `beginFloor`) |
| Sigil powers and cooldowns | `src/relic.js`, `useRelic` in `src/main.js`, HUD and Field Manual in `index.html` |
| Gear drop rates | `src/main.js` (`spawnDrops`, `spawnTimeCache`) |
| New floor kind or arena rules | `src/dungeon.js` (`floorKind`, `generateLayout`) |
| Guns and gun legendaries | `src/loot.js` (`TYPES`, `MANUFACTURERS`, `LEGENDARIES`) |
| HUD messages and readouts | `src/hud.js` |
| Particles and tracers | `src/effects.js` |
| Minimap | `src/minimap.js` |
| Continuing a saved run | `src/resume.js`. Add anything new that a run carries to `save` and `restore`. |
| The "game broke" message | `src/crash.js`, `src/crash.css` |
| Pickups on the floor | `src/pickups.js` |
| Death and victory screens | `src/endings.js` |
| Melee, bomb and barrels | `src/combat.js` |
| Keys, mouse, controller and pointer lock | `src/input.js`, `src/gamepad.js` |
| HUD, menus, manual copy | `index.html`, `src/style.css` |
| Cloud saves | `src/cloud.js`, `firestore.rules`, `scripts/rules-test.mjs`, `docs/CLOUD-SAVES.md` |
| Release flow, CI and Pages deploy | `.github/workflows/`, `vite.config.js`, `docs/RELEASING.md` |

## Style notes for code

- The split-out files (`combat.js`, `input.js`, `pickups.js` and so on) each export a `create...` function. `main.js` passes in what they need, so add to that list instead of importing from `main.js`.
- Functions in `src/main.js` are grouped by area with banner comments. Put new code in the matching section and keep helpers near their callers.
- Recompute derived player stats through `refreshGearMods()`; do not read gear pieces directly in combat or movement code. Use `player.gearMods`.
- Any new per-floor resource belongs in `beginFloor()` and must be cleared in `clearFloorEntities()` / `resetRun()`.
- HUD updates run every frame: only touch the DOM when a value or class actually changes.
- Keep `scripts/check.mjs` green. Add a check there when you add a generator rule or a drop table entry.

## Reporting bugs and proposing features

Use the issue templates on GitHub:

- **Bug report** for broken behavior. Include the depth, floor kind, what happened and how to repeat it.
- **Feature request** for ideas. Tie them to the game's pillars (gear is power, the clock rewards speed, random floors) and say which docs or files they would touch.

Maintainers track releases with GitHub milestones; see [docs/RELEASING.md](docs/RELEASING.md).
