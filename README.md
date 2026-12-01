# Ember Isle — a survival game

[![make.fun](https://make.fun/api/badge/best-survival-game-20261130-2200)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![make.fun](https://make.fun/api/badge/best-survival-game-20261130-2200?ref=kc98nxwf)](https://make.fun/bounty/best-survival-game-20261130-2200?ref=kc98nxwf)
[![Play on make.fun](https://make.fun/api/badge/best-survival-game-20261130-2200?label=play)](https://make.fun/bounty/best-survival-game-20261130-2200)

Stranded on **Ember Isle**, a volcanic island. Gather wood, stone and berries,
craft a campfire, a shelter and a spear, survive three days of hunger, cold
nights, wolves and storms — then build a signal fire and escape.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network needed; everything runs from local files.

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Shift | Sprint (uses stamina) |
| E | Gather / pick up (near trees, rocks, berry bushes) |
| Mouse click / Space | Attack with spear (once crafted) |
| 1 / 2 / 3 / 4 | Craft campfire / shelter / spear / signal fire |
| Q | Eat berries (restores hunger) |
| P / Esc | Pause |
| M | Mute |

## Survive

- **Hunger** drains over time. Berries restore it; wolf meat restores much more.
- **Cold** bites at night. Stay near your campfire or inside your shelter, or
  health drains.
- **Wolves** hunt at night. A spear lets you fight back — and eat.
- **Storms** roll in without warning: rain, wind, and faster cold.
- **Goal:** live through 3 days, then build the **signal fire** (Day 3) and
  flag down the rescue boat.

## Layout

- `game/` — the playable game, plain static files, vanilla JavaScript, no
  dependencies, no network requests.
- `game/src/` — one file per job: config, random, world, player, wolves,
  crafting, render, input, audio, shots, main.
- `screenshots/` — real renders of the game running in a browser.
- `main.ts` — hands the game in to make.fun (copies `game/` and
  `screenshots/`, writes `dossier.json`).
- `serve.ts` — tiny local static server for play-testing.

## Credits

Original game, art, names and sounds — made for the make.fun
`best-survival-game-20261130-2200` bounty. MIT licensed.
