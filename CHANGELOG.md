# Changelog

All notable changes to DUST & BONE are listed here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The project uses [semantic versioning](https://semver.org/): `vX.Y.Z` tags on GitHub match the `version` in `package.json`.

## [Unreleased]

## [1.68.0] - 2027-01-02

### Added

- A scoreboard tab for this week's Weekly Challenge. The database rules must be published again before it fills.

### Changed

- When five or fewer enemies are left on a floor, the map shows every one of them, woken or not, and the line under the clock points at the nearest with an arrow and distance.
- Smoother on phones: High draws fewer pixels, leaves out the glow effect and lowers detail sooner when frames slow down. Max is unchanged.

## [1.67.1] - 2027-01-02

### Changed

- A simpler title screen: Play, Modes (training, boss practice, war camp, Daily Pit, Weekly Challenge, seed) and More (manual, codex, trophies, scoreboard, saves and records). The featured loot and key hints are gone from it; the keys are in the Field Manual.

### Fixed

- Running over your first rifle, shotgun or sniper now switches to it when it does more damage than the gun in your hands.

## [1.67.0] - 2027-01-02

### Added

- The Ash Wyrm, a dragon to battle, under Boss Practice on the title screen. It bites and sweeps its tail, takes wing and breathes lines of fire that rocks can stop, and falls when you shoot out its wings.
- Three new twists for endless floors, the Daily Pit and the Weekly Challenge: SHORT FUSE (−35% Ash Clock, +50% XP), NO RECHARGE (your shield does not refill during a floor, +30% credits) and SIDEARM ONLY (only pistols fire on the floor, +40% XP).
- Seven new trophies: War Party, Blade and Warbringer for war camp missions and rank; Three Days Running, Full Week and Month of Dust for the Daily Pit streak; and On the Board for joining the Scoreboard.
- Daily streak rewards: a 3, 7 or 30-day Daily Pit streak pays 50, 150 or 500 credits once.
- A LEFT-HANDED TOUCH switch on the pause screen: the walking stick moves under the right thumb and the touch buttons move to the left.

### Changed

- Enemies move more naturally: they speed up and slow down, step in time with the ground they cover, lean into a sidestep, shift their weight when still and no longer stand inside one another.
- Sigil powers you can see. Hold the Bell now freezes every enemy and enemy shot for 3 seconds, not just the clock. Hare's Leap lunges you forward and throws nearby enemies back. In the safe room they work on the practice targets, without the lunge.
- Save transfer codes now also carry the Daily Pit and Weekly Challenge bests, the daily streak, boss practice best times, and the colorblind and captions switches. Old codes still import.
- Importing a save code keeps the faster boss practice time and shows it on the title panel.
- CI runs the browser test in six groups side by side instead of three, split into smaller areas, so each run finishes faster.

### Fixed

- On a phone, the safe room line no longer runs under the Bag button.
- The campaign doc no longer says the war party is saved on this device only.

## [1.66.1] - 2027-01-02

### Changed

- Crowded floors run much lighter on phones and tablets: enemy models use about half the triangles, far enemies cast no shadow, and aim checks run less often. Desktop looks the same as before.

### Fixed

- Practice shots in the safe room and on Level 0 can no longer run you out of ammo.
- The sigil power card no longer draws over the training card, and a phone no longer tells you to use a mouse wheel.

## [1.66.0] - 2027-01-02

### Added

- A Gear Cage in the safe room, beside the Gun Cage, with your spare gear turning in its rarity colours.
- Better gear now goes on by itself: when you walk over it, and again when you reach the safe room. A locked piece, a legendary and an active set bonus are left alone.

### Changed

- The war camp looks nothing like the Pit's safe room any more: a moonlit camp on the salt flats with tents, banners and a campfire.
- Every new floor starts with full magazines.

### Fixed

- On a phone, opening the war map no longer starts a mission by itself, and on a sideways phone the map and missions show side by side.
- Auto-fire shoots a barrel once your crosshair rests on it, if you are clear of the blast.
- A small memory leak in the safe room (a new Gun Cage sign every visit) is gone.
- In the safe room the sigil power now shows what it does on a practice clock, in a small card that leaves your aim clear.
- On a phone, Reload is offered in the safe room as soon as you have fired a shot.

## [1.65.0] - 2027-01-01

### Added

- A Scoreboard on the title screen: today's Daily Pit and the deepest floor ever. Joining is your choice and needs sign-in; you appear under a random name, never your Google name or email. This release changes `firestore.rules` for the Scoreboard (#402): publish it in the Firebase console first, or the Scoreboard stays off.
- A Brightness slider on the pause screen opens up dark rooms. It is saved on each device, not synced, because every screen is different.
- On a phone held upright, a big Turn Sideways button on the title screen and in play rotates the game, even with auto-rotate off (where the browser allows it).
- An Optimize button on the pause screen tests your computer for a couple of seconds and sets Low, High or Max. On a first visit the game also picks Low for a slow computer. It never replaces your own choice, and nothing is sent anywhere (#298).
- On a phone or tablet the screen stays on while you play. It lets go on pause, on the title screen, on the end screens and when you switch tabs.
- On a phone, a short buzz tells you when you are hurt and when you kill an enemy. The VIBRATION button on the pause screen turns it on; the gamepad uses the same switch.
- Installed and offline players see a short NEW VERSION IS READY notice on the title screen and the pause screen when an update is waiting. RELOAD loads it. The game never reloads by itself and never interrupts a run.
- The pause screen has a TRAINING button. In a safe room it starts the lesson where you stand. On a floor it saves your run first, then opens Level 0, so you can continue your run from the title screen. The war camp has a Training Post that runs the same lesson.

## [1.64.0] - 2027-01-01

### Added

- Signed in, your trophies, unfinished run and war party now follow your Google account to other devices (#385, #163, #231). This release changes `firestore.rules`: publish it in the Firebase console.

### Changed

- RESTART RUN and ABANDON RUN on the pause screen ask you to confirm first. Esc, Backspace or CANCEL goes back to the pause buttons.

## [1.63.0] - 2027-01-01

### Added

- Level 0 · Training on the title screen, and a Training Post in the safe room: every move taught one at a time. Both are optional, and practice bombs cannot hurt you.
- A Second Wind trophy for rising with echo time, echo time in Run History and the copied report, and a first-run tip.
- Export save and import save now carry trophies, echoes and run history as well as records and settings. Records and trophies keep the best of both copies; echoes and run history are added together (#383).

### Changed

- Running over a better gun now switches to it.
- Dungeon floors have flagstones that catch the light on High and Max. Every brazier throws a warm pool and sparks, and the floor's lights follow you to the nearest fires.
- The pause screen, Field Manual and echo time screen say how echo time differs from your echo.
- The what's new note shows every line of the release, not only the first four.

### Fixed

- For developers: the built-game browser test waits for the title screen to be fully ready, so it no longer clicks Start too early.

## [1.62.0] - 2027-01-01

### Added

- Echo time. Fast clears bank spare seconds; when you die or the clock runs out you may spend them to rise where you fell, with your guns and gear.

### Changed

- The cursed chest now waits near the gate, so there is no walking back for it.
- The death screen button that starts over says NEW RUN.
- The cursed chest is sealed until the floor is clear. Open it for one more fight; its loot drops when the guards are dead.
- Every barrel now explodes, and auto fire shoots one when enemies stand beside it.
- The minimap turns cleared rooms green and shows you as a bigger arrow.
- The chest card is larger and shorter. The cursed chest bounty is gone, since the chest now opens after the clear.

## [1.61.0] - 2026-12-31

### Changed

- New walls for each depth: a rusted scrap fort on depths 1 to 5, gothic arches on 6 to 10 and broken ruins on 11 to 15. Deeper floors rotate through them.

## [1.60.0] - 2026-12-31

### Added

- Trophies: 20 awards with a TROPHIES screen on the title screen and a small banner when one unlocks. They stay in this browser only (#369).
- The title and death screens warn you when you are not signed in and could lose progress.
- Lifetime stats (play-throughs, deaths, wins, floors, deepest depth, level, kills) are kept, and saved to your Google account when you are signed in. The database rules must be published again for this.

### Fixed

- Red barrels now stand in front of most packs and out in the arena, so you can shoot them.

## [1.59.0] - 2026-12-31

### Changed

- Enemies no longer look alike: each gets its own colours and trophies such as horns, hoods, masks, banners and skulls.
- New music: several boss songs, a winning song for cleared floors, more fight songs, and a dirge with a sad trombone when you fall.
- Try the Spur Dash and the sigil powers in the safe room, even with nothing worn; a card explains each one.
- The Gun Cage has a colour key to rarity, best to worst.
- Guns have much finer detail: screws and seams, slatted colour plates, stippled grips, barrel clamps, a feed hose, stitched stocks and a bone charm.

### Fixed

- Better and worse stat changes show green and red. Loadout guns are no longer compared across different gun types.
- Resuming with Esc no longer warns that mouse capture is blocked: one click takes the mouse back without firing.

## [1.58.0] - 2026-12-31

### Changed

- Armor and gear have detailed 3D models: a cuirass with shoulder plates, strapped boots, a filter mask and a chained medal. The same model shows on the ground and on loot cards.

### Added

- The Field Codex now has a page for each gun type and gear slot. A page unlocks the first time you pick one up. Every gun and gear page, including legendaries, now shows a picture (#107).

### Fixed

- The Field Arsenal has a large Close button that stays on screen, stat changes are spaced apart, and the Gun Cage's back board is no longer glaring white.
- Locked Field Codex pages say "an SMG" and "an assault rifle", not "a".

## [1.57.0] - 2026-12-31

### Changed

- Enemies flinch where you hit them, fall the way the shot was going, lie for a moment and sink into the ground. Shots leave holes in walls and blood on the floor. Reduce flash also softens the white hit flash.

## [1.56.0] - 2026-12-31

### Added

- The minimap draws the exits of each room as bright lines once you step into it.

### Fixed

- The minimap is back on phones.

## [1.55.0] - 2026-12-31

### Added

- Field Codex enemy pages now show a picture of each enemy you have met. Unmet enemies stay hidden (#297).

## [1.54.0] - 2026-12-31

### Added

- The Gun Cage is now a real cage in the safe room. Walk up to it to take stored guns back or scrap them for credits.

### Changed

- Each gun slot holds one kind: sidearm, shotgun, automatic and sniper. Walking over a better gun equips it in its slot; the rest are stored for the Gun Cage (up to 24).
- The swap prompt gives one large verdict, better, worse or about the same, instead of a row of numbers.

### Fixed

- Guns look sharper, on screen and in pictures, and boss arenas and the sniper scope are brighter.
- The title screen no longer overlaps itself after a saved run or boss practice.

## [1.53.0] - 2026-12-31

### Changed

- Easier aiming on phones: the gun fires by itself when the crosshair is on an enemy (can be turned off on the pause screen), a light aim assist, dragging from any button aims, and fewer buttons on screen (#49).
- The first load is faster: enemy models build when a floor loads, and Google sign-in and cloud saves start after the title screen shows. The game looks and plays the same (#296).

## [1.52.0] - 2026-12-31

### Added

- Touch controls for phones and tablets: a stick under the left thumb, drag to look, and buttons for fire, aim, jump, reload, use, gun swap and more (#49).

## [1.51.0] - 2026-12-31

### Added

- A Gun Cage in the safe room: the Field Arsenal lists every spare gun there, one click to take it. Press X to drop the gun in your hands.

### Changed

- On a phone, a run takes the whole screen and turns sideways, the installed app opens sideways, and the HUD is smaller on short screens.
- Swapping guns is instant: take loot swaps the gun on the ground with the one in your hands, and the prompt compares the two. The old swap screen is gone.
- The Field Arsenal lists your guns and their buttons first, with gear below.
- Gun pictures on the title screen, weapon panel and cards are now drawn from the game's 3D gun models.
- For developers: `npm run test:rules` runs the database rules in the Firestore emulator, and CI runs it on every change. A rules change that refuses a normal save fails the required check (#341).

## [1.50.0] - 2026-12-31

### Changed

- Music no longer plays on the title screen. It starts when a run starts.
- The exit line to the gate is much easier to follow: a wider band of arrows on a dark strip, with small arrows floating above it. Reduce flash stops its pulsing (#337).

### Fixed

- When the browser will not capture the mouse, turning no longer stops at the screen edge: rest the cursor near a side to keep turning.
- Cloud saves work again. The database rules had grown past a Firestore limit, so every save was refused. **Owner:** publish `firestore.rules` in the Firebase console.

## [1.49.0] - 2026-12-30

### Added

- When a floor is clear, a gold line on the ground leads to the gate. Walking on the line moves you 35% faster (#334).

## [1.48.0] - 2026-12-30

### Added

- War missions now carry one optional bounty picked from the mission seed. It shows on the HUD like a Pit bounty and pays a small glory reward (20 glory) when met. Pit bounty rules, rewards and seeds do not change (#309).

## [1.47.0] - 2026-12-30

### Added

- Worn boots now give a second active ability, Spur Dash: press `F` or D-pad up to dash 4.5 metres in 0.2 seconds along your movement, or along your view when standing still. It has a 10 second cooldown and shows on the HUD like the sigil power (#305).

### Changed

- `firestore.rules` now allows the new `dash` key and controller binding in cloud saves. Publish the rules in the Firebase console for cloud sync to accept them.

## [1.46.0] - 2026-12-30

### Added

- Three new rules join both the endless floor pool and the Daily Pit and Weekly Challenge twist pool: Brittle Bones (−15% Ash Clock, enemies have −20% health), Iron Hide (enemies have +25% health, +40% credits) and Quick Feet (enemies move 20% faster, clearing a floor heals you fully) (#306).

## [1.45.0] - 2026-12-30

### Added

- Sigil powers now play a sound when they fire and a short chime when the cooldown ends. Both follow the effects volume and mute, and both raise a sound caption when captions are on (#312).

## [1.44.0] - 2026-12-30

### Added

- COPY REPORT in Run History now adds a short totals section for each depth: floor clears, clear time, average time, grades and runs that ended there. It still holds nothing about the player (#310).

## [1.43.0] - 2026-12-30

### Added

- While Hold the Bell stops the Ash Clock, the HUD label shows `ASH CLOCK · STOPPED` and the clock turns pale blue. The label clears when the stop ends (#308).

## [1.42.0] - 2026-12-30

### Added

- Sigil cards in the Field Arsenal, spare sigil rows at the bench and sigil loot prompts now show the sigil's active power and its cooldown (#307).

## [1.41.0] - 2026-12-30

### Added

- A new **Weekly Challenge** on the title screen gives everyone one seed and one twist for each UTC week (Monday to Sunday). It reuses the Daily Pit twist rules, and your best depth for the week stays on this device and is not synced to cloud saves (#303).

## [1.40.0] - 2026-12-30

### Added

- Run History now has a SAVE CARD button under each run. It downloads a picture card of that run with its depth, time, kills and best gun. The card holds nothing about the player and is never uploaded (#302).

## [1.39.0] - 2026-12-30

### Added

- The bounty line on the HUD now shows live progress: kills so far for the three-kill bounty (for example `1/3`) and the seconds left for the no-damage bounty. The line wraps on small screens (#301).

## [1.38.0] - 2026-12-30

### Added

- The Field Codex also has a page for every legendary gun and gear piece, unlocked when you pick it up (#107).

## [1.37.0] - 2026-12-30

### Added

- A worn sigil now grants one active power on `Q` or D-pad down, with a cooldown on the HUD. A plain sigil or Toll Keeper gives **Hold the Bell**: the Ash Clock stops for 3 seconds (45 second cooldown). Hare's Heart gives **Hare's Leap**: add 4 seconds to the clock and +20% move speed for 2 seconds (60 second cooldown). The cooldown stops while paused, in the Field Arsenal and in the Ash Market, and resets when a floor starts and on a new run (#116).

## [1.36.0] - 2026-12-30

### Added

- The Field Codex now has a page for every enemy, unlocked the first time you meet it. It is kept on this device (#107).
- The title screen shows a short WHAT'S NEW note after an update, with the lines from the changelog and a CLOSE button. Returning players see it once per version, and new players do not see it (#260).

## [1.35.1] - 2026-12-30

### Fixed

- Levelling up no longer fails the No Healing bounty, and two bounty names now say what to do.

## [1.35.0] - 2026-12-30

### Added

- A QUALITY button on the pause screen replaces the Low Quality switch: Low (no shadows or effects), High (as before) and Max (sharper, with finer shadows). The choice stays on the device (#281).

### Changed

- Fights draw about half as much per frame, so they should run more smoothly on weaker computers. Enemies look and play the same (#282).

## [1.34.0] - 2026-12-30

### Added

- GRAPHICS TEST on the title screen opens a separate test room that shows how far the graphics could go, with a frame-rate counter and three quality levels. It is not part of the game.
- Each floor in a normal or Daily Pit run has one optional bounty picked from its seed, shown on a small HUD line: kill 3 enemies, a melee kill, open the cursed chest, clear without healing, take no damage for 20 seconds, or clear with half the Ash Clock left. Clear it for a small reward in credits or seconds carried to the next floor (#174).

## [1.33.0] - 2026-12-30

### Added

- Upgrade spare guns and spare bag gear for credits at the prep room bench, or in the Field Arsenal while in a prep room. Each UPGRADE raises an item one level and keeps its rarity, set, affixes and effect; stats and value go up with it. The price rises with level and rarity, and you get 2 upgrades per floor. Legendary items, worn gear and the held gun cannot be upgraded (#175).

## [1.32.0] - 2026-12-30

### Added

- Change controller buttons on the pause screen and reset them to defaults. Jump, reload, take loot, melee, the bomb, sights, the Field Arsenal and pause can each move to another button. Hints follow your buttons, and the choice saves and syncs with your settings. A and B stay as pick and go back in menus (#165).

### Fixed

- On phones and tablets the title screen scrolls, and the keyboard-or-gamepad notice sits at the top. Before, the keyboard hints covered it on phones (#49).

## [1.31.1] - 2026-12-30

### Changed

- No player-facing changes; internal code cleanup only (#258).

## [1.31.0] - 2026-12-30

### Added

- The game can be installed from the browser and played offline after the first load. It has a web app manifest with icons and a service worker that keeps the built game shell, fonts and Firebase files in a versioned cache. Cloud sign-in and sync stay online and fail quietly; records and settings still save on the device (#161).
- EXPORT SAVE and IMPORT SAVE on the title screen move your records and settings to another browser with one short text code. Copy or download the code, then paste it in and press Import code. Records keep the best of both copies, settings come from the code, and your Daily Pit best and streak are never included (#164).

## [1.30.0] - 2026-12-30

### Added

- Colorblind colors on the pause screen: safer rarity, element and map colors, and a shape for each rarity on cards, the map and over loot (#113).

## [1.29.0] - 2026-12-30

### Added

- Optional sound captions on the pause screen, for the Last Bell, the sealing gate, champion roars and lit fuses (#112).
- The Daily Pit has one twist each day, such as Long Bell or Powder Floor, shown on the title screen and in the run summary (#117).
- The music changes in the last 15 seconds of the Ash Clock: faster, with a tolling bell (#99).
- COPY REPORT on the Run History screen copies every listed run as plain text (#257).
- From depth 11, each floor that is not a champion's has one extra rule with a cost and a reward: Long Fuse, Powder Floor, Frenzy, Double Tithe, Dry Well or Blackout. A banner explains it, and the same seed gives the same rules (#111).
- The title screen shows your Daily Pit streak when it is one day or more. It goes up by one for each local day in a row where you clear at least one Daily Pit floor, and it resets after a missed day. It stays on this device (#234).

## [1.28.0] - 2026-12-30

### Added

- Lock a gun or gear piece in the Field Arsenal or at the bench to keep it safe from salvage. The bench has a SALVAGE ALL COMMON button: it takes only common spares that are not locked, shows the credits it will pay and asks you to confirm. The lock is saved with your run (#228).

## [1.27.0] - 2026-12-30

### Added

- **Run History** on the title screen lists your last 20 runs: how each ended, depth, kills, time, best gun and the clear time of every floor, with totals at the top. It stays on this device (#115).
- The Pit changes as you go down. Depths 1 to 5 are the ash crypts, 6 to 10 the ember works and 11 to 15 the bone choir halls, each with its own stone, light, fog and wall decoration. Deeper blocks are picked by the run's seed. Only the look changes (#114).
- The Field Arsenal now shows a small `+` or `−` beside each stat, compared with the item you would replace. A spare gear piece that would start or break a set bonus says so on its card (#233).

## [1.26.0] - 2026-12-30

### Added

- A third war mission, **Raid the Supply Camp**. After the hunt and the hold, ride in and burn three supply piles before the Ash Clock runs out. The guards are optional. The piles show as gold squares on your map, and a win pays 150 glory or more (#232).

## [1.25.0] - 2026-12-30

### Added

- Each new glory rank pays a one-time credits reward (100, 250, 500 and 1000 credits) and shows a rank-up banner when a won mission ends. The paid ranks are saved in the champion profile, which syncs with cloud saves, so each rank pays once (#226). **Owner:** publish `firestore.rules` in the Firebase console; the champion profile has a new field.

## [1.24.0] - 2026-12-29

### Added

- The death, sealed and victory screens have a REPLAY SEED button. It starts a new run on the same seed at once. The Daily Pit hides it (#230).
- Boss practice now shows a fight timer and the damage you take. When you win, the result shows your time and damage taken, and your best time for each champion is kept on this device. Nothing from practice goes into records or cloud saves (#227).

## [1.23.0] - 2026-12-29

### Added

- The minimap now marks practice targets in the prep room with a pale bullseye, so they stand apart from enemies. The bench and the Ash Market keep their gold square and gold coin (#229).
- The pause screen has a FULLSCREEN button. Its hint says that F11 does the same in most browsers. The button is hidden when the browser cannot go fullscreen (#235).

### Fixed

- When the cloud refuses a save, the account bar now says the database rules need updating, not just that sync failed. **Owner:** publish `firestore.rules` in the Firebase console; it has changed since it was first published (#52).

### Changed

- For developers: `src/main.js` is about a third smaller. Weapon handling, the Arsenal and bench screens and the floor flow are now in `src/weapons.js`, `src/inventory.js` and `src/floors.js`. The game plays the same (#143).

## [1.22.0] - 2026-12-29

### Added

- Slow frames in play now show a one-time hint that offers to turn on the low-quality preset. It never changes the setting without a click, and Not now is saved with your settings (#168).
- Boss practice on the title screen: jump straight to the Bell Tyrant, The Pulpit or the Iron Mother with fitting gear. Nothing counts toward records, and your saved run is not touched (#142).
- Glory, ranks and the first relic (#186): winning a war mission pays glory for your kills, your speed and the mission, and glory raises your rank from Pit-Born to Warbringer. The Iron Mother drops Mother's Ram, a fire shotgun that shoves enemies back and drops from nothing else.
- The Field Codex: story pages for Marshal Vey and the warlords of the Warlands, on the title screen and the pause screen. Pages unlock as you meet each person (#188).

### Changed

- Floors take far fewer draw calls (about 45% fewer on a Pit floor), which should help the frame rate on slower computers. They look the same (#28).
- Every menu now works with the keyboard alone, including the war map: Tab and Shift+Tab move the focus ring, Enter or Space press the focused control, arrow keys change a focused slider, and Esc or Backspace go back or close. Focus stays inside the open screen and returns to the button behind it (#162).
- CI now runs `npm audit` on pull requests, pushes to `main` and release builds. Known high or critical problems in dependencies fail the check, and low or moderate ones are listed in the log (#167).

## [1.21.0] - 2026-12-29

### Added

- The salt flats and the Iron Mother (#185): war missions are now fought outdoors on a moonlit salt flat. Win both the hunt and the hold, and the first warlord comes out in her war engine. Shoot her or break its wheels, and bait it into rock to stun it.

## [1.20.0] - 2026-12-29

### Added

- The war camp: champions can ride there from the title screen, choose a mission on Marshal Vey's war map, and hunt the rig boss or hold the salt post (#184). The war party has its own gear and save.

### Changed

- New looks for three of the Choir's regular enemies: the Scrap Deacon (was the Choir Gunner), the Reliquary (was the Bone Husk) and the Fuse Pilgrim (was the Powder Penitent). Their health, speed, attacks and drops are the same (#141).
- Floors are built several times faster, with the same layout for every seed.
- For developers: the browser test is split into areas that can run on their own, runs much faster, draws every enemy, and also tests the built game, including before a release (#166).

## [1.19.0] - 2026-12-29

### Added

- A new Choir support enemy, the Choir Cantor, joins packs and arena waves from depth 6. Its cyan ring slows you while you stand inside it, so kill it first (#181).

## [1.18.0] - 2026-12-29

### Added

- Three new two-piece gear sets and the four-piece Aegis set: Gale (sprint and move speed), Lodestone (pickup reach), Toll (credits and luck), and Aegis (health, shield, clock and reload on all four slots) (#173).

## [1.17.0] - 2026-12-29

### Added

- Save up to three gear loadout presets in the Field Arsenal, and wear them when no enemy is awake (#182).

## [1.16.0] - 2026-12-29

### Added

- Your champion profile now syncs with your cloud save, and follows the same account as your records (#187).

## [1.15.0] - 2026-12-29

### Added

- Killing The Pulpit now makes you Champion of the Pit: a short story introduces Marshal Vey and the Warlands, and the title screen remembers (#183).

### Changed

- The CI and release workflows use actions that run on Node.js 24, which clears GitHub's deprecation warning.

## [1.14.0] - 2026-12-29

### Added

- Practice targets in the prep room show total damage and damage per second (#179).
- Pause screen options to toggle sights and sprint instead of holding them (#180).
- A TEXT SIZE option (small, normal or large) for the HUD and menus (#176).

## [1.13.1] - 2026-12-29

### Added

- A plan for the Warlands campaign in `docs/CAMPAIGN.md`.

### Changed

- Enemy behaviour, enemy shots and the Ash Clock moved out of `src/main.js` into their own files (#143).

### Fixed

- Your echo now scales with its depth and with the rarity of the gun it holds, so the fight stays fair on shallow and endless depths (#178).

### Documentation

- The Field Manual enemy heading now says "THE CHOIR" (#177).
- The README now lists all source files and no longer claims its screenshots come from version 1.10.0 (#177).
- `docs/ASH-CLOCK.md` now names the Bell Tyrant, The Pulpit and Flayed Runners, and lists the echo checks (#177).

## [1.13.0] - 2026-12-29

### Added

- Echoes of the fallen: when a run ends, your best gun stays at that depth. Wake your echo there on a later run and beat it to take the gun back (#171).

## [1.12.0] - 2026-12-29

### Changed

- The Ash Stalker is now the Flayed Runner: a new, leaner and less blocky look with bone forearm blades (#141).
- The project is now under the MIT license.

## [1.11.0] - 2026-12-29

### Changed

- The pause screen now explains the stick deadzone and controller aim speed sliders under each one (#148).
- Automated checks now cover the music volume setting and the reload animations for all five gun types (#145).
- A short RELOADING note shows under the crosshair while a reload runs. With the system "reduce motion" setting on, the gun only dips during a reload instead of rolling and spinning (#150).
- The browser smoke test now covers the prep room salvage bench and the minimap marks for the bench, the Ash Market, chests and gear (#147).
- The Field Manual now names the colours of the minimap marks (#149).
- The audio engine can now stop its music and ambience timers and close its audio context when it is shut down (#146).

### Fixed

- The music calms down on the death and victory screens (#138).
- The music turns down while the game is paused (#139).
- Cloud saves now accept every setting the game writes, including music volume, the tutorial flag and saved keys. `npm run check` keeps the rules and docs in step with the game (#151).

## [1.10.0] - 2026-12-29

### Added

- An industrial metal soundtrack that builds in fights and for champions, with its own volume slider, and distant sounds in the pit (#129, #99).

### Changed

- Gun sounds are rebuilt so each gun hits like its size (#129).
- Reloading is now an animation for each gun, with matching sounds, in place of the loading bar (#129).

### Fixed

- The browser smoke test no longer flakes when a Powder Penitent's dropped loot heals the player back to full.

## [1.9.0] - 2026-12-28

### Added

- The corner minimap now marks seen chests, the prep room bench, the Ash Market and uncollected guns and gear. Marks vanish when the item is taken, the chest opens or the stall sells out (#118).
- Controller settings on the pause screen: stick deadzone, right-stick aim speed and vibration. Vibration is off by default and uses the gamepad when the browser supports it (#109).
- Salvage spare gear and spare guns for credits at the prep room bench or in the Field Arsenal gear bag. Items pay 30% of value, legendary items pay 50%, and rare or better items ask first. Worn gear and the held gun cannot be salvaged (#108).

## [1.8.0] - 2026-12-28

### Added

- Champion moves: the Bell Tyrant sweeps its bell and tolls; The Pulpit charges, is stunned by walls, and carries a preacher with his own health (#122). The two champions arrived in v1.7.0; this release adds their moves.

## [1.7.0] - 2026-12-28

### Changed

- Two new champions replace the Herald of Ash: the Bell Tyrant at depth 5 and The Pulpit at depth 10, taking turns after that (#122).

### Added

- Change the keyboard keys on the pause screen and reset them to defaults. Hints and the Field Manual use the chosen keys. The choice is saved (#97).
- Short first-run tips show each main action at the moment it matters. Skip them on the pause screen and they stay off (#98).

## [1.6.0] - 2026-12-28

### Added

- Continue a run after closing or reloading the page. It restarts from the floor you were on, or the prep room. The Daily Pit cannot be continued (#95).
- Seed share links: copy a seed link from any end screen, or open the game with `?seed=...` to fill the seed field. Bad links fall back to random floors (#110).

## [1.5.2] - 2026-12-28

### Added

- A message with a reload button if the game cannot start, stops working or loses the graphics (#96).

### Changed

- Post-processing now multisamples only the scene render. The ink, bloom and output passes use plain one-sample buffers; the scene target is copied straight to the output buffer when low quality turns ink and bloom off.

### Fixed

- Long pop-up messages no longer run under the weapon panel in the bottom right corner. The message sits in the free space to the left of the panel at 1280x720 and other sizes.

## [1.5.1] - 2026-12-28

### Changed

- Code moved out of `src/main.js` into smaller files. The game plays the same.

### Added

- A browser smoke test (`npm run smoke`) that CI runs on every pull request. It needs no new packages.

### Fixed

- A bomb can no longer be thrown in the prep room, where its blast could end your run.
- Pillars now stop thrown bombs and explosions, as walls do.

### Documentation

- `CONTRIBUTING.md` names one release owner, so two developers do not release the same version at once.

## [1.5.0] - 2026-12-28

### Added

- **Cloud save validation.** `firestore.rules` now allows only the fields the game writes (`record`, `daily`, `settings`, `updatedAt`) and checks their types, ranges and shapes. The account email is no longer stored in the save document; the account bar reads it from Google sign-in.
- **Graphics and comfort options.** The pause screen has a **GRAIN & HATCHING** toggle, and a **LOW QUALITY** preset that turns off ink lines, bloom and grain and caps the resolution at normal pixels. The game also honors the system "reduce motion" setting by turning off pulses, blinks and slide animations.
- **Daily Pit cloud save.** Your best Daily Pit run (depth and kills) now syncs with the rest of your records. For the same day, the deeper run wins; the later day replaces an older one.
- **Keyboard or gamepad notice.** On phones and tablets the title screen now says the game needs a keyboard and mouse, or a gamepad. Touch controls are not built yet.
- **Buffered clicks.** A click on a semi-automatic gun that lands just before the gun is ready waits a moment and fires as soon as it can, instead of being lost.
- **Aim down sights.** Hold the right mouse button, or click the right stick, to zoom in and shoot straighter. Snipers get a scope. You walk slower while aiming.
- **Cursed chest.** Some dungeon floors from depth 2 hold a chest that drops rare loot and wakes guards when you open it. The same seed puts it in the same place.
- **Powder Penitent.** A new enemy from depth 4 that runs at you with a powder keg and blows up. The keg also goes off when you kill it, so keep your distance.
- **Copy summary.** The end screens can copy your run as plain text: depth, kills, time, grades, best gun and seed.
- **Thrown bomb.** Press `G` or the right bumper to throw a bomb that blows up on an enemy or after a short fuse. It recharges in 9 seconds. **Controller change:** `RB` no longer picks the next gun; use `Y` or the D-pad.
- **Melee strike.** Press `V` or the left bumper to hit and knock back what is in front of you. **Controller change:** `LB` no longer picks the previous gun; use the D-pad.
- **Explosive barrels.** Red barrels with yellow bands blow up when shot, or when caught in a blast. They hurt enemies and you, and walls stop the blast.

### Fixed

- Ground soot now darkens level geometry only. Held guns, hands, pickups and enemies no longer get dark patches, and enemy legs stay readable against the floor.
- A hidden tab now goes quiet. The sound pauses while the tab is in the background and resumes when the tab comes back.
- Local records now belong to the Google account that earned them. A fresh guest browser still brings its progress into the first account that signs in, but a second account on the same browser no longer inherits the first account's records.
- When the Herald falls on a champion floor, any enemies still awake fall with it. They no longer keep attacking on the cleared floor, and shots already in the air are wiped.
- The mouse wheel moves one gun per notch or trackpad swipe. Sideways trackpad swipes no longer change the gun.
- A legendary gun or gear piece counts toward **Legendaries found** only once per run, even if you drop it and pick it up again.
- A click on the game view tries to capture the mouse again when the browser refused an earlier request. If capture stays blocked, the fallback aim mode still works.
- The Field Manual now scrolls with the arrow keys, Page Up/Down and Space, and with a controller's stick or D-pad. Space no longer closes it by accident, and reopening starts at the top.

### Documentation

- `docs/ASH-CLOCK.md` has up-to-date verification notes. The checks and browser runs added since 1.1.0 are listed, and the clock sound cues are in the not-yet-checked list where they belong.

## [1.4.3] - 2026-12-28

### Documentation

- `CONTRIBUTING.md` now states that every batch of merged changes ends with a full release: release PR, tag and GitHub Release with the zip.

## [1.4.2] - 2026-12-28

### Fixed

- Damage over time starts fresh after it ends, so a weaker burn or corrode no longer uses an old, stronger value. Lifesteal counts toward the gun that set the active effect.
- Gun and enemy models now share a mesh only when their parts draw the same way. Parts with a texture keep their own mesh.
- Prep room loot keeps a separate spot for each gun and gear piece when many are waiting. Extra rows squeeze together instead of stacking two items on one spot.
- With a controller, the pause-screen sliders now use each slider's own range. Aim Speed can go up to 300% after stopping at 100%.

## [1.4.1] - 2026-12-28

### Changed

- Guns and gear are picked up by walking over them when there is a free slot for them. A new gun goes in the slot without changing the one in your hands. Items you drop yourself wait for **E**.

### Fixed

- Practice targets in the prep room no longer lock the gear bag. You can swap spares at the bench and in the Field Arsenal.

## [1.4.0] - 2026-12-28

### Added

- An on-screen reminder during play that **Esc** frees the mouse and pauses.
- **The prep room.** The gold gate now leads to a safe room before the next depth: no clock, practice targets, an arsenal bench, and the loot you left on the floor laid out to look over. Ammo used on targets is given back. The Ash Market stall moved here from the gate.

### Changed

- **A gritty comic look.** Scratchy ink lines on every edge, painted grime, cracks, rust drips and soot on every surface, shadow hatching, a washed-out grainy finish, rounded walls and props, and smoothed edges.

### Fixed

- The version badge no longer covers the Featured Loot heading on short windows.

## [1.3.0] - 2026-12-28

### Added

- **More gear.** Four new legendary pieces, three two-piece sets and a four-slot gear bag for swapping between fights.
- **Ash Market.** A stall by the gate sells healing, a gun, gear and extra clock time for credits.
- **Champion variants.** Past depth 10 the Herald returns faster, calls Ash Stalkers, or carries a ward. Longer fights get more clock.
- **Seeded runs and the Daily Pit.** Type a seed to replay a run's floors, or play the day's shared seed and keep a local best.
- **Comfort settings** on the pause screen: aim speed, invert Y, view width, less shake, less hurt flash, and separate effects and ambience volume. They save locally and to the cloud.
- **Ash Clock sounds.** A tick each second for the last ten, a faster pulse for the last five, a chime on a clear and a gate-sealed sound.

### Fixed

- Closing the tab mid-run keeps your kills, legendaries and best depth.
- The debug helpers (`window.__game`) are now only in the dev server, not the live game.

## [1.2.0] - 2026-12-28

### Added

- **Controller support.** Standard-mapping gamepads now play the whole game: left stick moves, right stick aims, triggers shoot and sprint, face buttons jump, loot and reload. The controller also moves focus through every menu, picks buttons and cards, and adjusts volume. The game switches between mouse and controller as soon as you use either one, and the HUD control hints change with it.
- **Post-processing and light.** Soft bloom makes flames, embers, runes and muzzle flashes glow. Braziers now use painted flame sprites with a hot additive core, walls have plinths, carved courses, cornices and pilasters, pillars are round and fluted with stepped bases and capitals, the rune gate has a carved arch and a spinning spiral face, and ruined spires and broken arches break up the horizon. Shadows are higher resolution and a warm rim light separates characters from the walls.
- **GitHub Pages deploy.** `.github/workflows/pages.yml` runs the checks, builds with the four Firebase values from repository variables and deploys `dist/` to GitHub Pages on every push to `main`. `vite.config.js` sets the base path to `/1st-Person/` so assets load from the project site. The workflow turns Pages on with `enablement: true` when it is not on yet.
- `tools/model-gallery.html`: a dev-only page that stages all four enemy models and the weapon-and-hands viewmodels for visual checks on the dev server (`/tools/model-gallery.html`).

### Changed

- **Enemy models rebuilt.** Ash Stalkers, Choir Gunners, Bone Husks and the Herald of Ash now use layered sculpted shapes: tapered limbs, split coat tails, open greatcoat skirts, slouch hat and respirator, riveted hide-and-iron plates, ram horns, layered robes, gold filigree, antlers and a halo. Stats, hit areas and animation timing did not change.
- **First-person hands and guns.** Every gun is built from rounded, chamfered parts with rails, vents, sights, scopes, grips, shell carriers and wrapped fore-ends. Gloved hands grip each weapon with a wrapped cuff, folded sleeve and rarity-colored bracer. The viewmodel sits lower and farther forward so it blocks less of the view.
- **Field Manual and pause controls** now list the keyboard and mouse controls and the controller controls side by side.

### Fixed

- Cloud sync merges inside a transaction, so one device can no longer overwrite another's higher records, and changes made during a sync are not dropped.
- Cloud settings now apply at sign-in when they are newer, and a saved volume of 0 stays 0.
- The shut rune gate's invisible beam no longer blocks shots or sight.
- Pausing now stops game time, so arena waves and the shield recharge delay wait.
- Results screens ignore keys and pad buttons for a moment, so a late reload or jump does not skip them.
- Health and ammo stay on the floor when you are already full.
- Lifesteal counts damage over time and small hits.
- **Exit is clearer.** The HUD objective and the gate note now say to walk into the gold gate to go down, and the clear banner points at the gate.
- **Entry room is safe.** On dungeon floors the Ash Clock stays in standby while you are in the entry room and starts (with the 0.9 s grace) when you step out. Picking up the starting gear no longer costs time.

### Performance

- Enemies draw with about a quarter to an eighth of the draw calls, and are built once per kind.
- Weapon pickups draw with fewer calls.
- Fixed GPU memory leaks from picked-up loot and swapped weapons.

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
