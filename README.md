# makefun-survival-game-20261130

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/idx8888/makefun-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/idx8888/makefun-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**EMBERFALL** — a complete survival game for the browser: gather wood, stone and
berries by day, build a campfire and spike traps before dark, eat to keep hunger
at bay, and survive the wolf pack that hunts when night falls. A full day is two
minutes of daylight and night on a clock dial; the campfire's light heals you and
holds the wolves back, and every dawn you live to see is one more day survived.

Play it: WASD / arrows move, mouse or Space swings the axe (chop trees, mine
rocks, pick berries, fight wolves), Q eats a berry, Z eats raw meat, B builds a
campfire (5 wood), T builds a spike trap (3 wood + 2 stone). P pauses, M mutes.
Wolves drop meat; berries regrow; starve and your health drains instead.

The source is split one job per file under `game/src/`: `config.js` (the tuned
numbers and the seeded dice), `world.js` (the simulation: gather, build, hunger,
wolves), `render.js` (the wilds, the day/night sky, the HUD), `input.js`
(keyboard and mouse), `audio.js` (synthesized WebAudio effects) and `main.js`
(boot, loop and title / pause / game-over). The screenshots in `screenshots/`
are real frames of this code running: each was staged by stepping the actual
simulation (`?shot=cover|gather|night|dawn`).

## Run it

```sh
node serve.ts
# then open http://localhost:8080 and play

mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# build the hand-in: copies game/ + screenshots/ out and writes dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=github&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
