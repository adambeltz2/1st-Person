# Graphics target

**Status: confirmed.** The owner judged the test room on 2026-12-31: the look is wanted, High runs well and Max is too choppy.

| Computer | Quality | Frame rate | Resolution | Draw calls | Triangles |
|---|---|---|---|---|---|
| Apple M1, Firefox | High | 60 (slowest 57) | 2205×1216 | 422 | 2.18 million |
| Apple M1, Firefox | Max | too choppy | | | |

So High is the level to design for. Max stays an option for stronger computers.

## The look we want

Gritty, stylized realism in the spirit of the Diablo III era: heavy stone, warm firelight against cold shadow, deep detail on floors and walls, and enemies that read clearly against them. This names a quality level and a mood. All art stays our own: never copy or reuse another game's models, textures, icons or music.

Not a goal: photorealism, Unreal 5-style film detail or ray tracing. A browser cannot do these well.

## Budgets

Rules of thumb for a mid-range laptop at 1080p, to be replaced by measured numbers.

| | Target |
|---|---|
| Frame rate | 60 FPS on High, never below 30 in a fight |
| Triangles per frame, shadows included | about 1–3 million |
| Draw calls, shadows included | about 1,000 |
| First download | under 50 MB |

## Player settings

The player chooses the quality with the **Low / High / Max** button on the pause screen:

- Low runs well on weak computers: no shadows, no bloom, lower resolution.
- Every effect above Low can be turned off this way.
- The choice is saved per device, because it depends on the computer and not the player.
- The game keeps offering Low when frames stay slow, as it does now.

### Optimize

The game should also pick a starting choice itself, without bothering the player:

- At load, read the graphics card name, screen size and processor count, and time a few seconds of the 3D scene behind the title screen. Start on Low or High.
- Frame rates are capped at the screen's refresh rate, so this quiet check cannot tell whether Max will run well. An **Optimize** button on the pause screen runs a short, heavier test to decide that.
- Never replace a choice the player made. Nothing is sent anywhere.
- Set the thresholds from test room results on real computers.

### Where the game is today

Measured by `npm run smoke -- budget`, one frame with every pass. These are counts, not frame rates.

| Floor | Draw calls | Triangles |
|---|---|---|
| Depth 2 halls, 4 enemies | 563 | 0.75 million |
| Depth 4 arena, 8 enemies | 871 | 1.6 million |
| Depth 10 champion, 3 enemies | 983 | 2.1 million |

Fights were about twice over the draw call target until enemy parts were merged (#282). There is little room left, so measure after every step.

## How to get there

- Materials that react to light (colour, bumps and roughness), not flat colour.
- A few lights that cast shadows, chosen for effect. Each shadow light draws the scene again, so they are the main cost.
- Instanced copies for litter, rubble and crowds.
- Bloom and fog for depth.
- Art is the real limit. Today models and textures are generated in code, which tops out early. The next step is made or bought assets with a licence that allows use in an MIT project (CC0 is simplest). Record the source of each.

## Rollout plan

Not all art is replaced. Floors are built by code, so new materials and lighting reach every floor and depth theme at once. Each step ships on its own, is measured, and keeps Low quality working.

| Step | What changes | New art needed |
|---|---|---|
| 0 | Judge the test room | None |
| 1 | Low / High / Max setting and Optimize (done, `src/autoquality.js`) | None |
| 2 | Floor and wall materials, firelight, shadows, fog, on every floor | None, textures made in code (bought or CC0 textures would add more) |
| 3 | Props: columns, arches, braziers, rubble, chests, gates | A little |
| 4 | Guns and hands, which are always on screen | New models |
| 5 | Enemies and bosses, with better movement | New models and animation: the largest step |
| 6 | Salt flats and later warlands, effects and loot | Some |

The ink outlines and flat toon shading belong to today's style and clash with realistic materials. Step 2 has to decide whether they go.

Before step 4, choose where models come from: made in code (free, limited), free CC0 packs (free, may not match each other) or commissioned (costs money, best match).

The campaign's new warlands (#189 to #192) should wait for steps 2 to 5 or use the new methods from the start, so their art is not made twice.

## The test room

`showroom.html`, opened by **GRAPHICS TEST** on the title screen, is one hall built to these ideas. It shares no code with the game's floors, so it cannot break them. Keys 1, 2 and 3 switch between Low, High and Max; the corner shows the frame rate; **COPY RESULTS** copies it with the graphics card's name.

To judge it, on your own computer: walk the hall on High and Max, then answer:

1. Is this the look you want?
2. Is it smooth on High? On Max?

If yes, the game's floors move to these methods one step at a time: materials first, then lighting, then props, then enemies, measuring after each. If no, this document changes before the game does.
