# Stinky Pete — Game Design Doc

## Pitch
A smelly cowboy chef runs, jumps, shoots and lassos across the Wild West to recover the
scattered pages of his grandma's legendary chilli con carne recipe.

## Core loop
- **Every ~10 s:** run, jump gaps, blast or lasso a baddie.
- **Every level:** find the hidden **recipe page** at the end (plus optional chillies to collect).
- **Every session:** collect all 4 pages → cook the ultimate chilli in the finale.

## Controls
| Input | Action |
|---|---|
| ← → | Run |
| ↑ / Space | Jump |
| X | Shoot revolver (6 shots, auto-reload when holstered ~1 s) |
| Z | Throw lasso (forward, diagonal-up in the air) |

## Mechanics & physics feel
- Gravity 900 (+450 while falling, max fall 480), run speed 140 with acceleration 1200 / friction 1400
  (air 800 / 300), jump velocity −360. Coyote time 100 ms, jump buffer 100 ms. All in `PHYS` at the top of `Game.js`.
- Landing on a baddie's head = stomp (1 damage, bounce −260). Baddies turn at walls, ledges and each other.
- Variable jump height: release jump early = shorter hop.
- **Revolver:** fast horizontal bullet, 1 damage. 6 rounds then reload pause.
- **Lasso:** short-range rope (≈80 px).
  - Hits a **baddie** → lassoed & stunned 2 s (can't hurt you), then yank them into a pit for a bonus.
  - Hits a **hook post** → swing (later version — MVP just pulls Pete toward it).
- Pete has 3 hearts. Touching a baddie = −1 heart + knockback + brief invincibility.

## Collectibles, checkpoints & feedback
- **Chillies** (`*` in maps): 30–40 per level, HUD counter, total shown on the win screen. Quick pickups rise in pitch.
- **Checkpoint flag** (`!`): one mid-level. Dying/falling respawns there; eaten chillies stay eaten.
- **Audio:** all SFX + 3 music loops (desert / mines / train) are synthesized by `npm run sfx` (`tools/sfx.js`).
- **Juice:** landing/run/jump dust, muzzle flash, bullet sparks, hit-stop + spin-off death for bandits.

## Baddies
| Baddie | Behaviour |
|---|---|
| **Bland Bandit** | Grey outlaw, walks back and forth, turns at edges. 2 hits. |
| **Tumbleweed** | Rolls fast along the ground. Jump it; can't be lassoed. |
| **Vulture** | Flies in a sine wave, swoops when Pete is below. 1 hit. |
| **Baron Von Bland** (boss) | Final level. Throws bland mashed-potato bombs. |

## Art direction
- Internal res **480x270**, zoom 3, `pixelArt: true`. Tiles 16 px. Characters 48 px canvas (side view).
- Style: cartoon western comedy, single-colour black outline, medium detail, warm desert palette
  (sand, rust, terracotta, chilli red, sky teal). Green stink lines are Pete's signature.
- PixelLab ids — Pete `a6f59498-1773-4f5a-b1d4-0a0f69252913`, Bland Bandit `c4be8a82-b8dd-4cfa-a97e-eeec0bd5b79f`.
  Re-import after adding animations: `npm run import-art -- <id> <folder>` (e.g. `pete`, `bandit`).

## Levels / scope
| # | Level | Page | Feel | Tiles | Background |
|---|---|---|---|---|---|
| 1 | Dusty Gulch | Beans | Easy intro, town street | sand | mesas + town buildings |
| 2 | Rattlesnake Canyon | Onions & Garlic | Stepped cliffs, bigger jumps | sand | sunset canyon + rock spires |
| 3 | The Pepper Mines | Chillies | Low ceilings, tight tunnels, dark edges | rock | mine cave |
| 4 | The Runaway Train | Beef & the Secret Spice | Carriage roofs, gaps = fall, scenery rushes past | train | night desert + moon + telegraph poles |

Levels live in `src/data/level1-4.js` (text maps) and `src/data/levels.js` (name, page, tiles, backgrounds).
Background layers: far (`assets/bg/*-far.png`, scrolls ×0.15), mid (`*-mid.png`, ×0.45). Props in `assets/props/`.

**MVP:** all 4 levels playable start → finish (needs your TODOs: patrol, shoot, hurt, collect page).

**Later:** lasso swinging, tumbleweeds, vultures, Baron Von Bland boss on the train, intro cutscene, "stink meter" special.
