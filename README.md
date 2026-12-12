# maze-game-01

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/gc-cheng/maze-game-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/gc-cheng/maze-game-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**The Cartographer's Descent** — an ink-and-parchment maze game. You are a
cartographer with a lantern and a quill: the labyrinth begins as a black
sheet, and every passage your lantern lights is inked onto the chart and
stays charted, on the main sheet and in the pocket-chart minimap alike.
Brass keys hide in dead ends off the true route and open its iron gates;
ink traps tax the careless five seconds; surveyor's relics wait in the far
corners for those who chart the whole sheet. Reach the golden door — its
glow shows through the uncharted dark — and the run is timed, counted and
graded S to D, your route kept in red ink on the finished chart.

Three charts (Survey 17×13, Expedition 25×17, The Descent 35×23), a daily
chart seeded by the date, and shareable seed words: same seed, same
labyrinth. Walk with WASD or the arrow keys, or click any charted passage
to walk there. Procedural WebAudio sound, no libraries, no network — plain
static files that play offline in a desktop browser.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Node 22.18 or
later runs `main.ts`, the entrypoint that writes the hand-in dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=3pf76s6q&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
