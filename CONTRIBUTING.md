# Contributing to DUST & BONE

Thanks for helping. This guide keeps changes easy to review and safe to release when more than one developer is working.

## Ground rules

- **Keep player-facing text simple.** Use short sentences, common words and active voice. Say what a thing does; avoid jargon in the UI. New mechanics get a line in the Field Manual (`index.html`).
- **Ask before adding a dependency.** The game runs on Vite, Three.js and Firebase only. Build new mechanics with what is already here when you can.
- **Plain ES modules.** JavaScript with semicolons and 2-space indentation, matching the files around you. No TypeScript.
- **Art is procedural.** Models, icons and effects come from code (`src/dungeon.js`, `src/enemies.js`, `src/viewmodel.js`, `src/loot.js`). Fonts come from `@fontsource`.
- **Model look:** creatures and first-person hands use the soft-geometry kit in `src/render.js` (rounded boxes, capsules, spheres, tori, lathe profiles, swept tubes, diamond blades) with toon materials and ink outlines. Avoid stacking plain boxes for bodies. Preview models without starting a run at `/tools/model-gallery.html` on the dev server (`?mode=enemies`, `?mode=vm`, `&only=herald`).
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
- Every PR goes through the template in `.github/PULL_REQUEST_TEMPLATE.md` and needs green CI (`npm run check` and `npm run build`).
- Link the issue or milestone the PR belongs to. Ask for a review when the PR is ready.
- Keep `CHANGELOG.md` current under `## [Unreleased]` while you work. The release PR moves those lines under the version number.

## Checks before you open a PR

```bash
npm run check   # floors, Ash Clock, gear invariants
npm run build   # production build
```

For gameplay changes, also play one short run in the browser:

1. Start a run and take the plating and boots on depth 1 (`E` near each piece).
2. Open the Field Arsenal (`TAB`) and check the worn gear row.
3. Clear a floor and check the gate note and Ash Clock grade.
4. Let a floor's clock run out (or use the debug helper below) and check the Gate Sealed screen, then Try Again.

### Testing helpers

`window.__game` in the browser console exposes the game for checks and automation:

- `state`, `player`, `enemies`, `pickups`, `layout`
- `beginFloor(depth, seed)`, `descendFloor()`, `endFloor()`, `nextFloor()`, `sealFloor()`
- `setClockLeft(seconds)`, `state.clock`, `clockGrade(left, limit)`, `clockCarry(left)`
- `generateGear({ slot, rarity, level, forceLegendary })`, `giveGear()`, `equipGear(slot, gear)`, `pickupGear(pickup)`
- `killAll()`, `wakeRoom(id)`, `spawnAt(kind, distance)`
- `openInventory()`, `closeInventory()`, `renderInventory()`

Useful seeds: depth 2 seed 3 is an arena with two waves of five; depth 5 seed 12 is the Herald floor; depth 4 seed 2 is a three-wave arena.

## Where to change what

| Change | Files |
| --- | --- |
| Ash Clock formulas, grades, carry cap | `src/dungeon.js` (`ashClockLimit`, `clockGrade`, `clockCarry`), docs in `docs/ASH-CLOCK.md` |
| Clock rewards, cache rarity, HUD text | `src/main.js` (`endFloor`, `spawnTimeCache`, `updateClockHud`, `sealFloor`) |
| Gear stats, affixes, legendaries | `src/loot.js` (`GEAR_SLOTS`, `GEAR_AFFIX_POOLS`, `GEAR_LEGENDARIES`, `generateGear`) |
| Gear effects in play | `src/main.js` (`refreshGearMods`, `updatePlayer`, `killEnemy`, `beginFloor`) |
| Gear drop rates | `src/main.js` (`spawnDrops`, `spawnTimeCache`) |
| New floor kind or arena rules | `src/dungeon.js` (`floorKind`, `generateLayout`) |
| Guns and gun legendaries | `src/loot.js` (`TYPES`, `MANUFACTURERS`, `LEGENDARIES`) |
| HUD, menus, manual copy | `index.html`, `src/style.css` |
| Cloud saves | `src/cloud.js`, `firestore.rules`, `docs/CLOUD-SAVES.md` |
| Release flow, CI and Pages deploy | `.github/workflows/`, `vite.config.js`, `docs/RELEASING.md` |

## Style notes for code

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
