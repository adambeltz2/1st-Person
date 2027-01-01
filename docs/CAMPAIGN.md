# The Warlands: campaign plan

Status: in progress. Becoming champion (phase 1), the war camp with Hunt and Hold (phase 2) and cloud sync for the champion profile (part of phase 5) are built; the rest is not. Phase 3 is built too: war missions are fought on the salt flats, and the Iron Mother fights from her war engine. Phase 4 is built: glory, five ranks and her relic, Mother's Ram. The Field Codex story pages (part of phase 5) are built: Marshal Vey and the warlords have pages that unlock as they are met. The war party is saved on the device only, not in the cloud yet. Names and numbers can change.

The war party is saved on the device and, when signed in, follows the player's Google account (`docs/CLOUD-SAVES.md`).

## The story

**Act 1: The Pit (the game as it is today).** You wake in the dust with a scrap gun. The Ashen Choir sings you downward. At depth 10 you kill The Pulpit, and its preacher laughs: *"Good. You'll do."*

**The turn.** The Pit was never a prison. It is a trial. The Choir keeps it for **Marshal Vey**, who needs a champion for a war above ground. Every floor was a test, and you passed. The gate that opens leads up, not down.

**Act 2: The Warlands.** Three warlords hold the land. Vey sends you out from her war camp to break them one by one. Glory is the only pay that matters here, and you earn it by killing.

| Warlord | Land | How they fight |
| --- | --- | --- |
| Korrag, the Iron Mother | Salt flats of wrecked war rigs | Scrap armour, charging brutes, explosives |
| Oskel, the Tithe King | A toll fortress on the only road | Gunners behind cover, shields, traps |
| Sister Cinder | A forest that never stops burning | Fire, fast packs, smoke |

**Act 3: The truth.** Each warlord came out of the same Pit. Each was once Vey's champion. The last fight is against what you are becoming.

## How it plays

1. **Become champion.** Killing The Pulpit ends Act 1 and unlocks the Warlands for good. Endless descent stays.
2. **War camp.** A safe hub: the bench, the Ash Market, targets, and Vey's war map.
3. **War map.** Pick a mission in a warlord's land. Clearing missions opens that warlord.
4. **Missions.** Short, with one clear goal (Hunt, Hold and Raid are in the game):
   - *Hunt:* kill a named captain.
   - *Raid:* burn a camp's three supply piles. The guards are optional.
   - *Hold:* survive waves at a post.
   - *Siege:* break through to a gate against the clock.
   - *Warlord:* the boss fight.
5. **Glory.** Kills, speed and missions earn glory. A war mission also carries one optional bounty chosen from the mission seed; meeting it adds a small glory reward (20 glory). Pit bounty rules, rewards and seeds stay the same. Glory raises your rank: Pit-Born, Blade, Warden, Champion, Warbringer. Each new rank pays a one-time credits reward (100, 250, 500 and 1000 credits) and shows a rank-up banner when the mission ends. The paid ranks are saved in the champion profile, so each rank pays once.
6. **Spoils.** Each warlord drops a relic weapon that no other source gives.

## "Open world"

A world you can walk across with no loading is a much larger job than this game is built for today. The plan gets there in steps, and each step is playable:

| Step | What you get |
| --- | --- |
| 1 | War camp, war map and missions on new outdoor floors |
| 2 | Larger regions with several objectives you can do in any order |
| 3 | Joined regions you walk between, if step 2 runs well on normal computers |

## Build order

| Phase | Work | Owner |
| --- | --- | --- |
| 0 | Split `src/main.js` so the campaign has room (#143) | Claude |
| 1 | Becoming champion: story screens and a saved champion profile | Claude |
| 2 | War camp, war map and the mission system, with Hunt and Hold | Claude |
| 3 | First warland: Korrag's salt flats and the Iron Mother | Claude |
| 4 | Glory, ranks and the first relic weapon | Claude |
| 5 | Cloud sync for the champion profile; codex pages for the story | Freebuff |

Each phase goes out on its own, so the story can be judged before the next one starts.
