# Lanterns Before the Flood — light the gate, outrun the water

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/faris-ecohomes/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/faris-ecohomes/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A maze game for the browser, built for the
[make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

## The chain

Every run is one visible cause-and-effect chain:

1. **Collect every sun-lantern** hidden at the far dead ends of the maze.
   Each lantern you light burns the fog back, fills in your parchment map,
   and pays score — but the detour costs flood-time.
2. **The exit gate unlocks.** The chained arch at the far end of the maze
   swings open, marked EXIT OPEN, the moment the last lantern lights.
3. **Escape before the flood.** Water rises over the bottom rows the whole
   run; flooded tiles slow you down, and when the timer empties the maze
   is taken. Oil flasks buy +8 seconds. A wrong turn costs water-time.

## Playing

- **WASD / arrow keys** walk; **click any corridor** to path-walk there.
- A moth-compass flutters toward the nearest dark lantern, then the exit.
- The minimap fills in as you explore: gold dots are lanterns, the arch is
  the exit, blue is the flood. HUD counts time left, steps, score and
  map-filled percent; the chain pills at the top track lanterns → gate → exit.
- Five mazes — Canal Steps, Moss Arcade, Drowned Market, Bell Cistern and
  The Sunken Gate — each bigger, with more lanterns, fewer shortcuts and a
  faster flood. `R` restarts, `M` mutes the synthesized chimes.

## Running it

The game is static files under `game/` with no build step and no network
requests. Serve that folder with any static server, or from this repo:

```
node serve.ts        # then open http://localhost:8080
```

Hand-in (what the grader runs): `node main.ts` copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with the kit's `vendor/makefun-game.ts`.

## Layout

- `game/src/maze.js` — seeded maze carving, BFS paths, lantern placement
- `game/src/levels.js` — the five mazes and the scoring table
- `game/src/game.js` — run state, the lantern→gate→exit chain, input, HUD
- `game/src/render.js` — painterly canvas maze, fog, flood, parchment minimap
- `game/src/audio.js` — WebAudio chimes, synthesized live, no audio files

MIT licensed; see `LICENSE`.
