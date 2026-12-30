# The Ash Clock and Gear

Design reference for the 1.1.0 mechanic. Numbers here match the code at the time of writing. If you tune the code, update this file and `CHANGELOG.md`.

## Ash Market

A stall waits in the prep room after every cleared floor. Each item sells once per floor. Prices are `base + per × depth` in `src/market.js`; Toll Keeper takes 30% off. Bottled Ash adds 15 seconds to the next floor only, outside the carry cap. The game is frozen while the market is open. These prices are first-pass numbers and need playtesting.

## Floor bounties

Each normal run floor, Daily Pit floor and Weekly Challenge floor has one optional bounty, picked in `src/bounties.js` from the run seed and depth (`chooseBounty`). The same seed and depth always picks the same bounty, so shared seeds, the Daily Pit and the Weekly Challenge are fair. War, practice and prep rooms have no bounty.

The pool fits the floor: `chest` only when the floor has a cursed chest, `untouched` and `clock` only when the floor has a clock limit, and `hunter` not on a champion floor. A floor with no eligible bounty gets none.

| Bounty | Goal | Reward |
| --- | --- | --- |
| `hunter` | Kill 3 enemies | +$25 |
| `brawler` | Kill an enemy with melee | +$30 |
| `chest` | Open the cursed chest | +$30 |
| `clean` | Clear the floor without healing | +$25 |
| `untouched` | Take no damage for 20 seconds after the clock starts | +5s carried to the next floor |
| `clock` | Clear the floor with at least half the Ash Clock left | +5s carried to the next floor |

A small HUD line under the depth chip shows the bounty and its reward. It also shows live progress: kills so far for the three-kill bounty (`1/3`) and the seconds left for the no-damage bounty. It shows DONE as soon as the goal is met and FAILED if the floor ends without it. On small screens the line can wrap onto two lines. Healing includes health pickups, lifesteal and level-up healing; the clear-time heal does not count. Rewards are paid only when the floor is cleared, and the credits reward also benefits from greed like other credits. Rewards stay small on purpose so they never replace the grade reward.

## Bench upgrades

At the prep room bench (or in the Field Arsenal while in a prep room), an UPGRADE action sits beside salvage for spare gear and spare guns. It raises the item one level for credits and keeps its rarity, set, affixes, name and legendary effect. Stats, DPS and value are recalculated from the item's level with the normal formulas in `src/loot.js` (`gearAtLevel`, `weaponAtLevel`).

- Price is `round((20 + 15 × level) × rarity mult)`, using the item's current level, with rarity multipliers common 1, uncommon 1.4, rare 1.9 and epic 2.5. At level 1 that is $35, $49, $67 and $88. At level 5 it is $95, $133, $181 and $238.
- Cap is `UPGRADE_CAP = 2` upgrades per prep-room visit (per floor). The count resets in `enterPrep()` and is saved with a resumed run (`upgrades` in the run save).
- Worn gear, the held gun and legendary items cannot be upgraded. Legendary gear and guns are hand-tuned, so they stay fixed.
- Upgrade buttons show a reason in their tooltip when disabled: no upgrades left this floor or not enough credits. The bench header shows how many upgrades are left.
- Every upgrade is paid once and there is no undo. Lock does not block an upgrade; it only protects the item from salvage.
- Balance is first-pass and needs a play pass.

## Gear sets and the gear bag

Uncommon to epic gear belongs to a set (`GEAR_SETS` in `src/loot.js`). Two worn pieces of one set give the bonus once: Ash +3s clock, Bone +20 health, Choir +10% reload, Gale +10% sprint and +3% move speed, Lodestone +50% pickup reach, Toll +25% credits and +1 luck. The Aegis set needs all four pieces worn and gives +25 health, +25 shield, +4s clock and +10% reload. A set bonus is never counted twice, even with three or four pieces of a two-piece set. Legendary and common gear have no set. Every slot can roll any set. The bag holds four spares, and spares can be worn only when no enemy is awake; practice targets in the prep room do not count.

## Choir Cantor

From depth 6, dungeon packs and arena waves can include a Choir Cantor (`ENEMY_INFO.cantor` in `src/enemies.js`). It never attacks. While it is alive, awake and within 7.5 m of you, your move speed is 35% lower. A pulsing cyan ring on the floor marks the zone, and a cyan halo marks the Cantor. Only one slow counts at a time. Champion floors never include one.

## Champion variants

Depths 5 and 10 fight the plain Bell Tyrant and Pulpit. From depth 15 the floor seed picks one variant (`CHAMPIONS` in `src/dungeon.js`):

| Variant | Rule | Clock limit |
| --- | --- | --- |
| Quick | 30% faster, attacks 35% more often, 15% less health | x1.0 |
| Caller | Two Flayed Runners at 66% and at 33% health | x1.2 |
| Warded | A ward worth 35% of its health; Shock removes it twice as fast | x1.2 |

## Sound cues

| When | Sound |
| --- | --- |
| 10 seconds left | LAST BELL horn, then one tick each second |
| 5 seconds left | Two higher ticks each second |
| Floor cleared | A chime. SWIFT has four notes, STEADY three, SCRAPED two |
| Time runs out | Stone grinding shut and a deep bell |

All cues follow volume and mute. Check them by ear after changing them.

## Pitch

You are a 100-health human with a scrap gun. Gear is your build. Every floor burns a fuse called the Ash Clock. Beat it and the gate opens with a bonus. Miss it and the gate turns to stone.

Three pillars:

1. **Gear is power.** The human never gets tougher or faster through levels. Plating, boots, masks, sigils and guns do that.
2. **Speed pays.** Fast clears grade higher, pay more and drop a time cache of gear. Spare seconds carry to the next floor.
3. **Time is the gate.** The clock is a hard gear check. Weak gear turns into lost time, and lost time ends the run.

## Rules

- Every non-menu floor gets `clockLimit` when it is generated (`generateLayout` in `src/dungeon.js`). The title-screen backdrop has no clock.
- `beginFloor()` in `src/main.js` arms the clock: `limit = floor limit + carried seconds + sigil seconds`. On dungeon floors the clock stays in standby while you are in the entry room and starts (with a 0.9 s grace) the first time you step out of it. Arena and champion floors start the clock right away. Looting in the entry room is free.
- The clock runs only while a run is active on the floor (`state.mode === 'playing'` and the floor is not cleared). Pausing and the Field Arsenal stop the game, so they stop the clock.
- **Clearing the floor stops the clock.** Time used is `limit - left`. The grade uses the share of the limit that is left. Looting after the clear is free.
- **At 10 seconds left** the Last Bell banner shows once.
- **At zero** the gate seals: `sealFloor()` ends the run with mode `sealed`, saves records, and shows the Gate Sealed screen. Buttons: Try Again (new run) and Return to Title. `Enter` / `R` restart, `Esc` returns to title.
- The Rune Gate location is always drawn on the minimap (gold when open), so finding it costs seconds, not a run.
- Champion floors end when the champion dies, even if adds are alive; the clock stops there too, and a time cache is still placed.

## Limits

`ashClockLimit(kind, depth, enemyCount, waveCount, roomCount)` in `src/dungeon.js`:

| Floor kind | Formula (seconds) |
| --- | --- |
| Dungeon | `30 + 3×depth + 2.2×enemies + 1.5×rooms` |
| Arena (trial) | `12 + 4×depth + 2.9×enemies + 1.6×waves` |
| Champion (boss) | `28 + 10×depth` |

- `enemies` is the total across all waves on arena floors.
- The per-enemy cost on arena floors is higher because of the 0.34 s spawn stagger and the 1.6 s gap between waves.
- Limits are rounded to whole seconds and are deterministic for a given floor.

Example limits from real layouts (verified by `npm run check` and the test seeds):

| Floor | Layout | Limit |
| --- | --- | --- |
| Dungeon, depth 1 (seed 1) | 8 enemies, 4 rooms | 0:57 |
| Arena, depth 2 (seed 3) | 10 enemies, 2 waves | 0:52 |
| Arena, depth 3 (seed 1) | 12 enemies, 2 waves | 1:02 |
| Arena, depth 4 (seed 2) | 14 enemies, 3 waves | 1:13 |
| Champion, depth 5 (seed 12) | Champion + 6 adds | 1:18 |
| Arena, depth 8 (seed 6) | 22 enemies, 3 waves | 1:53 |
| Champion, depth 10 (seed 1) | The Pulpit + 8 adds | 2:08 |

Across 750 generated floors (depths 1–30, 25 seeds each), limits range from 46 s to 328 s (the depth-30 champion).

## Grades and rewards

Grades use the share of the limit left when the floor is cleared (`clockGrade` in `src/dungeon.js`):

| Grade | Time left | Clear credits | Time cache |
| --- | --- | --- | --- |
| SWIFT | 40% or more | ×1.6 | Gear, rare or better (epic or better from depth 8) |
| STEADY | 15% to under 40% | ×1.25 | Gear, uncommon or better |
| SCRAPED | under 15% | ×1.0 | None |

- Clear credits and XP are the same base amounts as 1.0.0 (clear, arena tribute, boss bonus). Only credits get the grade multiplier.
- The time cache is one gear piece with `level = lootLevel() + 1` and `luck = 1 + gear luck`. It appears near the gate, 2.0 m into the room with a 1.4 m side step; the code checks cells and falls back to the floor exit centre if needed.
- The gate note shows the clear time, grade, carried seconds and whether a cache appeared. The HUD clock freezes and shows the grade and `+Ns next`.

**Momentum carry:** `clockCarry(left) = min(15, floor(left × 0.5))`. The carried seconds are added to the next floor's clock and shown as `+Ns` next to the clock label. Sigil seconds are also shown there.

## The human baseline

- 100 health, 0 shield, walk 5.3 m/s, sprint 8.4 m/s.
- Level-ups give better drop levels (existing `lootLevel()` behaviour) and restore health and shield. They do not raise max health or max shield.
- Shield recharge only happens with plating: 20 shield per second after 3.4 s without taking damage.
- No other base regeneration exists; health kits heal 34.

## Gear

Four slots, one item each. Gear rolls the same rarity ladder as guns (common, uncommon, rare, epic, legendary).

| Slot | Main stat formula | Example (level 1 common → level 6 rare) | Bonus lines from pool |
| --- | --- | --- | --- |
| Plating | `round((22 + 9×level) × rarity mult)` shield | 31 shield → 99 shield | +shield, +max health, +18% recharge, −15% recharge delay |
| Boots | `round1((4 + 0.45×level) × rarity mult)` % move speed | 4.5% → 8.7% move | +3% move, +6% sprint, +25% pickup reach |
| Mask | `round1((6 + 0.6×level) × rarity mult)` % reload speed | 6.6% → 12.5% reload | +8% reload, +12% swap, +1 luck |
| Sigil | `round((2 + 0.8×level) × rarity mult)` seconds on the Ash Clock | 3 s → 9 s clock | +3 s clock, +1 luck, +15% credits |

- Rarity multipliers are the gun values: 1.0, 1.14, 1.3, 1.5, 1.82.
- Non-legendary gear gets the same affix counts as guns: uncommon 1, rare 2, epic 3. Each slot's pool has 3–4 entries, so epic gear rolls nearly everything in its pool.
- Gear level comes from `lootLevel() = 1 + (depth − 1) × 1.1 + (level − 1) × 0.25`.
- Value is `(14 + 8 × level) × rarity value multiplier` (displayed only).

### Sigil powers

A worn sigil gives one active power, used with `Q` or D-pad down by default (both can be rebound). No sigil means no power and no HUD prompt. The HUD shows the power name and cooldown; the cooldown stops while paused, in the Field Arsenal and in the Ash Market, and resets to ready when a floor starts and on a new run.

| Sigil | Power | Effect | Cooldown |
| --- | --- | --- | --- |
| Any sigil except Hare's Heart (plain or Toll Keeper) | Hold the Bell | Stops the Ash Clock for 3 seconds | 45 s |
| Hare's Heart | Hare's Leap | Adds 4 seconds to the Ash Clock (capped at the floor limit) and +20% move speed for 2 seconds | 60 s |

- Numbers live in `src/relic.js` (`RELIC_*` constants and `SIGIL_POWERS`). They are first-pass values; tune them after a play test.
- A power only works while the Ash Clock is running. The round resets when a new run starts.

### Legendary gear

| Name | Slot | Effect | Stats at level 1 (flat stats scale +12% per level) |
| --- | --- | --- | --- |
| Warden's Oath | Plating | Shield starts full on every floor; +40% recharge | 59 shield, 15 health, +40% recharge |
| Windstep | Boots | +10% move, +6% sprint; each kill gives +8% speed for 4 s, up to 3 stacks | as listed |
| Quickdraw | Mask | +25% reload speed, +35% swap speed | as listed |
| Hare's Heart | Sigil | +8 s on the Ash Clock; each kill adds 0.6 s (capped at the limit). Active: Hare's Leap (+4 s, +20% move speed for 2 s, 60 s cooldown) | 8 s clock, +2 luck |

Legendary gear has red text. `effect` keys (`warden`, `windstep`, `hare`) are read from `player.gearMods.effects` in `src/main.js`.

### How gear stats apply

All worn stats are summed by `refreshGearMods()` into `player.gearMods` (`shield, health, recharge, delay, move, sprint, pickup, reload, swap, clock, luck, greed, effects`).

| Stat | Where it applies |
| --- | --- |
| shield | `player.maxShield`. Equipping new plating fills the shield. Also shown on the HUD shield bar. |
| health | `player.maxHp = 100 + health`. |
| recharge / delay | Shield recharge rate `20 × (1 + recharge/100)` per second; delay `3.4 × (1 − delay/100)` seconds (reduction capped at 60%). |
| move / sprint | Walk `5.3 × (1 + move/100)`; sprint `8.4 × (1 + (move + sprint)/100)`. Windstep stacks add ×(1 + 0.08 × stacks). |
| pickup | Health, ammo and loot reach ×(1 + pickup/100). Base reach: 1.7 m auto-pickup, 3.1 m for `E` prompts. |
| reload / swap | Reload time `base / (1 + reload/100)`; swap time `0.28 / (1 + swap/100)`. |
| clock | Added to every floor's clock as `bonus` in `startFloorClock()`. |
| luck | Added to weapon and gear rarity rolls (`spawnDrops`, time cache). |
| greed | Credits from every source ×(1 + greed/100). |

### Drops, pickups and the time cache

| Source | Gear drop |
| --- | --- |
| Depth 1 entry | One common plating and one common boots, 3.2 m ahead in the entry room |
| Normal enemy (stalker, choirman) | 13% chance, common or better, item level = loot level |
| Reliquary | 50% chance, uncommon or better, +1 luck |
| Champion (Bell Tyrant or The Pulpit) | Always one gear piece, rare or better, +4 luck, item level +1 (plus two guns) |
| Time cache (STEADY / SWIFT clear) | Always one piece, see the grades table |

- Gear sits on the ground with a colored beam like guns. Walk within reach and press `E` (prompt shows `WEAR` or `SWAP` plus up to three stat lines).
- Wearing gear replaces the slot. The old piece is thrown out at the pickup's spot, so a swap never loses gear.
- The Field Arsenal (`TAB`) shows the four worn pieces with their stat lines, and the four spare slots in the gear bag. Spares can be worn only when no enemy is awake.
- Held guns, gear, credits and run progress are not saved in the cloud; records and settings are (see `docs/CLOUD-SAVES.md`).

## Why it changes play

- **Greed versus speed.** During a fight, stopping to grab gear or hunt pickups costs clock. After the clear, the clock has stopped, so the tribute and cache are free to collect. The choice lives inside the fight.
- **Builds widen.** Before 1.1.0 the only question was "which gun hits harder?". Now boots and sigils change how much clock you have, plating changes how long you can stay in the open, and masks change dead time in fights.
- **The clock is the gear check.** Enemy health already scales with depth; the clock turns slow clears into a lost run even when you survive every fight.
- **Sealing ends the run**, rather than trapping the player on a cleared floor. Best depth, kills and legendaries still save, and the results screen explains what happened.

## Tuning guide

Where to change numbers:

| Want to change | File and symbol |
| --- | --- |
| Flat limit formulas, grade ratios, carry cap | `src/dungeon.js`: `ashClockLimit`, `CLOCK_SWIFT_RATIO`, `CLOCK_STEADY_RATIO`, `CLOCK_CARRY_CAP` |
| Credit multipliers, cache rarity rule, cache level | `src/main.js`: `GRADE_CREDIT_MULT`, `spawnTimeCache`, `endFloor` |
| Carry amount | `src/dungeon.js`: `clockCarry` |
| Grade thresholds shown to players | `index.html` Field Manual, `README.md`, this file |
| Gear main stats and affix values | `src/loot.js`: `generateGear`, `GEAR_AFFIX_POOLS` |
| Upgrade prices and cap | `src/loot.js`: `upgradePrice`, `UPGRADE_RARITY_MULT`, `UPGRADE_CAP` |
| Floor bounty goals and rewards | `src/bounties.js`: `BOUNTIES`, `BOUNTY_NO_DAMAGE_SECONDS`, `BOUNTY_CARRY_SECONDS` |
| Legendary gear | `src/loot.js`: `GEAR_LEGENDARIES`; effects in `src/main.js` |
| Sigil powers and cooldowns | `src/relic.js`: `SIGIL_POWERS`, `RELIC_*` constants; use in `src/main.js` |
| Drop rates | `src/main.js`: `spawnDrops` |

After any change:

```bash
npm run check
npm run build
```

Then play the browser smoke path in `CONTRIBUTING.md`.

First tuning knobs if real play shows problems:

- **Too hard / too many seals early:** raise the dungeon base (30 → 36) or the per-enemy cost; raise `CLOCK_STEADY_RATIO` so more clears count as STEADY; increase the 0.9 s grace.
- **Too easy / clock never matters:** lower the dungeon base by 4–6 s, or raise the SWIFT threshold (`CLOCK_SWIFT_RATIO` 0.4 → 0.45).
- **Gear feels weak:** raise the plating formula or the boots move formula first; they are the easiest upgrades to feel.
- **Too much time carried:** lower `CLOCK_CARRY_CAP` or change `clockCarry` from half to a third.
- **Gear drops too rare / too common:** change the 13% and 50% chances in `spawnDrops`.

## Verification status (as of 1.13.1)

Checked by automation:

- `npm run check`: 750 generated floors (kinds, boss schedule, determinism, limit bounds, formula match), grade and carry boundaries, 80 gear pieces across all slots/rarities/levels, legendary fields, 3,000 natural gear rolls for legendary reachability. It also covers later additions: champion variants, seed parsing and the Daily Pit seed, market stock, settings limits, gamepad mapping, cloud save merging and account ownership, static mesh merging, prep-room layout, damage-over-time refresh, ground-soot material flags and the semi-automatic click buffer.
- Browser runs on the dev server (debug helpers): the 1.1.0 smoke run (depth 1 starter gear pickup via `E`, HUD clock, Field Arsenal worn gear cards, clear grades and carry text, carried time applied on the next floor, Gate Sealed flow and Try Again, arena clear through the normal wave loop with a rare time cache on walkable floor, legendary gear effects: Warden shield, Hare +0.6 s per kill, Windstep stack, Quickdraw stats). Later browser checks covered: the Field Manual with keyboard and controller, mouse-capture retry, one gun per wheel gesture, one count per legendary piece, leftover enemies falling with the champion, the click buffer, sound pausing in a hidden tab, soot off for guns, loot and enemies, and guest records staying local. The echo checks cover leaving an echo with the best gun when a run ends, and waking and beating the echo to get the gun back once. `npm run check` checks that echo stats grow with depth and with the gun's rarity. No page errors.

Not yet checked:

- Real play balance. The limits were set from layout metrics and expected fight length, not from a human playtest. Expect tuning.
- Long-run balance past depth 10 (endless) with full gear sets.
- Clock sound cues by ear: the Last Bell horn, the ticks each second (faster in the last 5 seconds), the clear chime and the gate-sealed grind. Version 1.3.0 added the ticks, chime and grind. The code calls them at the right time and they follow volume and mute, but they have not been checked on real speakers.
- A live Google sign-in with two accounts sharing one browser, and a live two-device cloud merge (see `docs/CLOUD-SAVES.md`, issues #2 and #44).
- Real controller hardware, frame rate on a real GPU and tab visibility in a real background tab (see issues #28 and #29).
