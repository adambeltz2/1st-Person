# Changelog

All notable changes to DUST & BONE are listed here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The project uses [semantic versioning](https://semver.org/): `vX.Y.Z` tags on GitHub match the `version` in `package.json`.

## [Unreleased]

### Added

- **GitHub Pages deploy.** `.github/workflows/pages.yml` runs the checks, builds with the four Firebase values from repository variables and deploys `dist/` to GitHub Pages on every push to `main`. `vite.config.js` sets the base path to `/1st-Person/` so assets load from the project site. The workflow turns Pages on with `enablement: true` when it is not on yet.
- `tools/model-gallery.html`: a dev-only page that stages all four enemy models and the weapon-and-hands viewmodels for visual checks on the dev server (`/tools/model-gallery.html`).

### Changed

- **Enemy models rebuilt.** Ash Stalkers, Choir Gunners, Bone Husks and the Herald of Ash now use soft sculpted shapes: rounded limbs, hoods, greatcoat skirts, curved horns, antlers, crowns and layered armor. Stats, hit areas and animation timing did not change.
- **First-person hands.** The player's gloved hands and sleeves now hold the gun. Fingers wrap the grip or the fore-end for each weapon type, with a wrapped cuff and a bracer in the gun's rarity color.

## [1.1.0] - 2026-12-27

### Added

- **Ash Clock floor timer.** Every non-menu floor gets a time limit built from its own layout (kind, depth, enemy count, waves, rooms). The HUD shows a bar, clock text and any carried or gear seconds. A last-bell warning fires at 10 seconds.
- **Grades and rewards.** Clear a floor with 40%+ of the limit left for SWIFT, 15%+ for STEADY, and less for SCRAPED. Grades multiply clear credits (×1.6 / ×1.25 / ×1.0) and drop a time cache of gear by the gate (STEADY: uncommon or better; SWIFT: rare or better, epic or better from depth 8).
- **Momentum carry.** Half of the spare time after a clear, up to 15 seconds, carries into the next floor's clock.
- **Gate Sealed end state.** When the clock reaches zero the gate turns to stone, the run ends and a Gate Sealed screen shows the run scorecard. Records are still saved. The player does not die.
- **Gear loadout.** Four gear slots: plating (shield, recharge, delay), boots (move speed, sprint, pickup reach), mask (reload speed, swap speed, luck) and sigil (Ash Clock seconds, luck, credits). Common to legendary rarity with bonus stat lines.
- **Four legendary gear pieces** with red text and real effects: Warden's Oath (shield starts full every floor, faster recharge), Windstep (speed stacks after kills), Quickdraw (faster reload and swap), Hare's Heart (more clock time, kills add clock time).
- **Gear drops and pickups.** Enemies can drop gear (13% normal, 50% husks, guaranteed rare+ from the Herald). Depth 1 places a plating and boots in front of the player. Press `E` near gear to wear it; the old piece drops where the new one lay.
- **Worn gear row** in the Field Arsenal with icons, rarity, stat lines and legendary text. The screen is now titled "Your Loadout".
- **Field Manual entries** for the Ash Clock and gear, plus updated menu text.
- `scripts/check.mjs` and `npm run check` for floor, clock and gear checks.

### Changed

- The player is now a base human: 100 health, no shield and fixed walk and sprint speed. Level-ups no longer add health or shield; they still restore health and shield and improve drop levels.
- Shield recharge and speed now come from gear. Reload and gun-swap speed can be raised by masks.
- Clear rewards are paid in one place and scaled by the floor grade.

### Fixed

- Shield HUD shows dashes instead of dividing by zero when the player has no shield.

### Documentation and release management

- Added `README.md`, `CONTRIBUTING.md`, `docs/ASH-CLOCK.md`, `docs/ARCHITECTURE.md`, `docs/CLOUD-SAVES.md` and `docs/RELEASING.md`.
- Added GitHub Actions CI (checks and build on PRs and `main`) and a Release workflow that builds and attaches a zip when a `v*` tag is pushed.
- Added `.github/PULL_REQUEST_TEMPLATE.md`, issue templates, `CODEOWNERS` and `.nvmrc`.
- Added `scripts/release-notes.mjs` to pull release notes from this file.

## [1.0.0] - 2026-12-27

### Added

- First playable baseline: cel-shaded wasteland looter-shooter in the browser (Vite + Three.js).
- Random grid floors: dungeon floors of rooms and corridors, trial arenas with staggered waves, and Herald champion arenas every fifth depth.
- Procedural guns across five types and five rarities, manufacturers, elements, affixes and eight legendary guns with special effects.
- Room ambush packs, arena waves, tributes, pickups, minimap, Field Arsenal, pause, victory and endless mode.
- Google sign-in cloud saves through Firebase Auth and Cloud Firestore: records keep the maximum of both saves; settings come from the newer copy. Local storage stays the base.
- Firestore rules that limit each player to their own document.
