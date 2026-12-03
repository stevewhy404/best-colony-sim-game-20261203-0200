[![make.fun · best-colony-sim-game-20261203-0200](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/stevewhy404/best-colony-sim-game-20261203-0200/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200/leaderboard)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/stevewhy404/best-colony-sim-game-20261203-0200/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)

# Emberfall Hollow — a colony sim

Six founders light the old hearth in a winter valley with little more than axes
and hope. Raise lumber camps, quarries and farms, cook meals, saw planks, keep
the huts warm — and bring the whole hollow through winter.

## How to play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

- **Build:** click a building in the BUILD menu (or press `1`–`0`), then click a
  tile on the map. Buildings rise over a few seconds while settlers lend a hand.
- **Work:** settlers take jobs on their own — woodcutters, miners, farmers,
  herbalists, cooks, carpenters, guards. Each walks to the workplace, works a
  cycle, then hauls the yield home to the old hearth.
- **Chains:** the kitchen turns 2 food + 1 herb into 3 meals (it needs a well);
  the workshop saws 3 wood into 2 planks; the Ember Tower keeps wolves from
  your stores; the granary raises the food cap by 200.
- **Seasons:** 8 days each. Farms yield nothing in winter, and every settler
  burns 1 wood a night for warmth.
- **Needs:** settlers eat at dusk, meals first. Hunger at zero for two days and
  a settler walks away. Travellers join when there is a free bed and food.
- **Time:** `Space` pauses, `+` / `−` change the speed, `Esc` cancels a
  placement, `?` opens the help panel. Click a settler or a building for details.

Survive, grow, and watch the score climb: people, buildings and days survived.

## What is in this repo

- `game/` — the playable game as static files: `index.html`, `style.css` and
  `src/` (config, terrain, state, settler behaviour, the turning year, the
  renderer, input, sound and the screenshot scenes). No library, no network
  request; sounds are synthesized live with WebAudio.
- `screenshots/` — four renders of the game's own code in headless Chrome: the
  thriving summer settlement (cover), the young settlement, deep winter, and
  the autumn harvest.
- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/`
  to `/output` and writes `/output/dossier.json` with `buildDossier` from
  `vendor/makefun-game.ts`.
- `serve.ts` — a tiny static server for local play-testing.
- `shots.json` — the four screenshot scenes and their URLs.

## Screenshots

The cover shows the settlement at its fullest: Day 14, Summer — huts, farm,
kitchen, workshop, quarry, granary and tower around the old hearth, named
settlers at work, resources with counts, the build menu open over the map with
the Crop Farm ghost, and the day/season readout.

## License

MIT — see `LICENSE`.
