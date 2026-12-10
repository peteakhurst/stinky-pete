# Stinky Pete

A pixel-art Wild West platformer built with Phaser 3. The night before the Great Chilli Cook-Off, Baron Von Bland's bandits tear up Grandma Rosa's chilli recipe. Pete, a cowboy chef, runs, shoots and lassos his way across four levels to win the pages back.

## Levels

1. **Dusty Gulch**: the Beans page
2. **Rattlesnake Canyon**: Onions & Garlic
3. **The Pepper Mines**: Chillies, in the dark
4. **The Runaway Train**: Beef & the Secret Spice, with the background scrolling on its own

## Controls

| Key | Action |
| --- | --- |
| ← → | Run |
| Space | Jump |
| X | Shoot (a six-shooter: one-second reload after six shots) |
| Z | Lasso |

## Run it

```sh
npm install
npm run dev
```

## How it's made

- `src/scenes/` holds the Boot, Preload, Game and Win scenes. `src/data/` holds the level maps, the level list (parallax layers, sky, music) and the story dialogue.
- The art was generated with PixelLab and imported with `npm run import-art`. `tools/` has small scripts for code-drawn sprites, sprite maps and sound effects.
- It was vibe coded with Claude: Claude did the scaffolding, art pipeline and story, and I wrote and tuned the gameplay.
