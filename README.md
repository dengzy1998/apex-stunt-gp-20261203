[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/dengzy1998/apex-stunt-gp-20261203/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/dengzy1998/apex-stunt-gp-20261203/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# APEX STUNT GP — Neon Rush Championship

A side-view 2D stunt / time-attack racer for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Three laps of the seeded Neon Canyon Circuit against three rubber-band rivals — VEX #7, NOVA #23 and JINX #41 — over five jump ramps, five boost pads, twelve time rings, 52 coins a lap, oil slicks and barriers. Rings bank 2.0s off your total time; clean landings and air time pay points. All art is drawn in code and all sounds are synthesised in WebAudio; the game runs offline from its own static files, no network, no libraries.

## Play

Serve `game/` with any static server and open `game/index.html`, or run `node serve.ts` and open http://localhost:8080.

- **W / UP** gas, **S / DOWN** brake, **A / D** tilt in the air, **SHIFT** boost
- **P** pause, **R** restart, **M** mute, **ENTER** start
- On-screen buttons work too: GAS, BRAKE, TILT L/R, BOOST, pause, restart, mute
- `?demo=1` runs the autopilot; `?shot=action|boost|finish|title` freezes a screenshot preset

Best time is kept in localStorage. The autopilot reference run finishes 3 laps in 55.97s (laps 23.68 / 21.32 / 20.97), P1, 114 coins, 5 rings, score 11,306.

## Files

- `game/index.html` + `game/src/*.js` — the game: `config.js` (all tuning), `random.js` (seeded RNG), `track.js` (the circuit), `physics.js` (car, jumps, landings, pickups), `rivals.js` (rubber-band AI), `scoring.js` (points, lap times, finish breakdown), `input.js` (keyboard + touch), `audio.js` (synthesised sound), `render.js` (canvas art + HUD), `shots.js` (screenshot presets), `main.js` (state machine + fixed-timestep loop)
- `screenshots/` — four real renders: `1-action.jpg` (cover), `2-boost.jpg`, `3-finish.jpg`, `4-title.jpg`
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library
- `shots.json` — the four screenshot presets

## Build

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

Built with [make.fun](https://make.fun/?ref=01wh7qnm) — enter the bounty at https://make.fun/bounty/best-racing-game-20261202-2000
