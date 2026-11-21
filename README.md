# Palmera Heat

[![make.fun · gta6-01](https://make.fun/badge/gta6-01.svg)](https://make.fun/bounty/gta6-01?utm_source=github&utm_medium=readme&utm_campaign=gta6-01)
[![rank](https://make.fun/badge/gta6-01/freyjawionq/palmera-heat/rank.svg)](https://make.fun/bounty/gta6-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=gta6-01)
[![reward](https://make.fun/badge/gta6-01/freyjawionq/palmera-heat/reward.svg)](https://make.fun/bounty/gta6-01?utm_source=github&utm_medium=readme&utm_campaign=gta6-01)

An original Vice-city-inspired open-world crime game in a single static
page: a neon coastal city rendered top-down on a canvas, played entirely
with keyboard and mouse, with no network requests and no build step.

You arrive in Palmera with empty pockets and one contact — fixer
**Marisol Vega** at Club Sirena. Her six-job chain (a diner delivery, the
theft of a distinctive azure GT, an escort, a hot getaway, a boardwalk
showdown and a clean-run finale) pays the rent while the city's other
economy — stealing cars, running taxi fares, and outrunning a five-star
wanted system — pays for everything else.

## The city

- A road grid of avenues and streets with crosswalks, lane dashes and
  traffic AI that cruises, brakes and turns at intersections.
- City blocks full of lit buildings, glowing neon signs after dark,
  billboards, palm trees and street props (crates, benches, hydrants,
  beach umbrellas).
- A beach and wooden boardwalk along the south edge, with the sea
  shimmering beyond the sand.
- Landmarks with real gameplay roles: Azure Motors Showroom, the
  Portside Warehouse, Palmera Grand Hotel, the Neon Palms Diner,
  Palmera PD, the Marina Club, Club Sirena and the Boardwalk.
- A full day-night cycle: dusk is the city's best hour, and headlights,
  taillights and neon all come alive as it gets dark.

## Systems

- **On foot and by car** — five vehicle types (sedan, taxi, sports,
  pickup, convertible) in a wide colour palette, all stealable, all
  damageable, with skid marks, crash sparks and synthesized engine hum.
- **Wanted system** — crimes only raise heat when witnessed; heat turns
  into 0–5 stars; police cars pursue and ram, foot officers give chase,
  and roadblocks appear at high wanted levels.
- **Combat** — fists and a mouse-aimed pistol with muzzle flash and
  shell casings, health and stamina, and a dodge roll with i-frames.
- **People** — pedestrians wander, stop to chat (speech bubbles and
  all), and flee anything dangerous.
- **Story & side income** — Marisol's six jobs with dialogue boxes and
  cash rewards, repeatable taxi fares, and a clean-run time bonus on
  the finale.
- **HUD** — health and stamina bars, cash, wanted stars, the game
  clock, district name toasts, objective text with distance, and a
  minimap with player, objective and police markers.
- **Sound** — everything is synthesized WebAudio: engine, sirens,
  punches, gunshots, pickup blips, cash register chimes and a bass-line
  music loop. No audio files.
- **Save** — progress, jobs done, taxi fares and cash persist in
  `localStorage`.

## Run it

Competition entry build (copies the game and screenshots to the output
directory and writes the dossier):

```sh
node main.ts
```

Play it locally:

```sh
node serve.ts        # then open http://127.0.0.1:8080
```

…or simply open `game/index.html` in desktop Chrome.

Run the tests:

```sh
node --test tests/collision-dedupe.test.mjs
```

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move on foot / drive |
| Mouse | Aim |
| Click | Attack (punch or shoot) |
| E or F | Interact / enter or steal a car |
| Space | Dodge roll (on foot, has i-frames) |
| Shift | Sprint on foot / boost in a car |
| Tab | Switch fists / pistol |
| M | Mute |
| P or Esc | Pause |
| Enter | Start from the title screen |

## Layout

- `game/index.html` — the page and script order.
- `game/src/` — the game itself: `utils`, `config`, `audio`, `save`,
  `city`, `vehicles`, `pedestrians`, `player`, `police`, `missions`,
  `hud`, and `main` (loop, camera, collisions, staged scenes).
- `main.ts` — entry plumbing that packages the game for the bounty.
- `serve.ts` — a small static server for local play.
- `shots.json` — the four staged screenshot scenes.
- `tests/` — node tests for the collision dedupe helpers.
