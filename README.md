# Palmera Heat

[![make.fun · gta6-01](https://make.fun/badge/gta6-01.svg)](https://make.fun/bounty/gta6-01?utm_source=github&utm_medium=readme&utm_campaign=gta6-01)
[![rank](https://make.fun/badge/gta6-01/freyjawionq/palmera-heat/rank.svg)](https://make.fun/bounty/gta6-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=gta6-01)
[![reward](https://make.fun/badge/gta6-01/freyjawionq/palmera-heat/reward.svg)](https://make.fun/bounty/gta6-01?utm_source=github&utm_medium=readme&utm_campaign=gta6-01)

An original open-world crime game in the browser, inspired by the neon
coastal vice-city fantasy: a sun-bleached grid of avenues and palm
trees that turns pink and electric after dark, a boardwalk along the
surf, and a fixer named Marisol Vega who always has one more job.

You arrive in Palmera with empty pockets and a pink shirt. Walk the
Strip, steal something fast — the azure GT outside Azure Motors is
practically begging — and work Marisol's six-job chain: a delivery, a
theft, an escort, a getaway, a boardwalk showdown and a finale run
for Banco Palmera. Between jobs, work taxi fares for honest money.
Every witnessed crime feeds a five-star wanted system: patrol cars
intercept and ram, roadblocks appear at four stars, and officers bail
out of wrecked cruisers to finish the chase on foot.

## What's in the city

- A full road grid with traffic AI that cruises avenues, turns at
  junctions and brakes for the car ahead.
- Five stealable car types — sedan, taxi, sports, pickup and
  convertible — in a wide colour palette, plus the one-off azure GT.
- Pedestrians who wander, chat in speech bubbles and flee gunfire,
  reckless driving and fistfights.
- Combat on foot: fists and a pistol with mouse aim, a dodge roll
  with invulnerability frames, stamina, muzzle flash, shell casings.
- Driving feel: handbrake slides, skid marks, crash sparks, camera
  shake and speed lookahead, and crash damage billed exactly once
  per pair of cars per frame.
- A day-night cycle with glowing neon, lit windows, streetlights and
  headlights; synthesized WebAudio engine, sirens, punches, shots
  and a bass-line music loop — no audio files at all.
- HUD with health and stamina, cash, wanted stars, a clock, a live
  minimap, objective distance, district toasts and a speedometer.
- Title, pause, game-over and story-complete screens, and a
  localStorage save for cash and campaign progress.

## Run it

Build the competition dossier (copies `game/` and `screenshots/`
into the output directory and writes `dossier.json`):

```sh
node main.ts
# or: MAKEFUN_OUTPUT_DIR=/tmp/palmera-out node main.ts
```

Play it locally:

```sh
node serve.ts        # then open http://localhost:8080/
```

or simply open `game/index.html` in desktop Chrome — the game is
plain static files with no network calls and no build step.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move on foot, drive |
| Mouse | Aim |
| Mouse click | Attack (punch or shoot) |
| E or F | Interact — talk, enter a car, steal a car, exit |
| Space | Dodge roll on foot (handbrake while driving) |
| Shift | Sprint on foot, boost while driving |
| Tab | Swap fists / pistol |
| M | Mute / unmute |
| P or Esc | Pause |
| Enter | Start / restart |

## Layout

- `main.ts` — entry builder: mirrors the game into the output
  directory and emits the dossier.
- `serve.ts` — a small static server for local play.
- `game/index.html` — the page; loads the scripts below in order.
- `game/src/utils.js` — pure helpers, including the crash pair-key
  dedupe covered by the tests.
- `game/src/config.js` — world, vehicle, wanted and day tuning.
- `game/src/audio.js` — all sound, synthesized with WebAudio.
- `game/src/city.js` — the road grid, buildings, props and landmarks.
- `game/src/vehicles.js` — traffic AI and parked, stealable cars.
- `game/src/pedestrians.js` — townsfolk: wandering, chatting, fleeing.
- `game/src/player.js` — on-foot and driving player controller.
- `game/src/police.js` — wanted heat, patrol pursuit, roadblocks.
- `game/src/missions.js` — Marisol's six jobs and taxi fares.
- `game/src/hud.js` — HUD, minimap, dialogue and menu screens.
- `game/src/save.js` — localStorage persistence.
- `game/src/main.js` — game loop, combat, crashes, camera, scenes.
- `tests/collision-dedupe.test.mjs` — `node --test` suite for the
  shared helpers, above all the once-per-pair crash billing.

## Tests

```sh
node --test tests/collision-dedupe.test.mjs
```
