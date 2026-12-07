[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/jsjsjkdksks/space-exploration-game-20261207/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/jsjsjkdksks/space-exploration-game-20261207/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Starlight Drift

A complete, original 2D space exploration game. You fly the salvage ship
**Kestrel** through the Veil system: chart all seven planets, scan each one
for its resource, and bring the salvage home. It runs in a desktop browser
from static files, with no network request.

## How to play

Serve `game/` with any static server (for example `python3 -m http.server`
from inside `game/`) and open `index.html`, or open the file directly.

**Goal:** survey all 7 planets. Fly inside a planet's dashed survey ring and
hold **SPACE** to scan it. Each survey adds its resource to your Salvage and
writes the find to the mission log. Survey them all to complete the expedition.

**Fuel is a decision:** thrust burns fuel. Dock inside Haven Station's ring to
refuel and repair, or grab drifting fuel cells. Solar trickle keeps you from
ever being fully stranded, but it is slow — plan your route.

**Danger:** the asteroid drift. A hit costs 15 hull and knocks you flying.
Hull at zero loses the ship. Dock at Haven Station to repair.

## Controls

| Key / mouse | Action |
| --- | --- |
| WASD or arrow keys | Thrust (the ship drifts — thrust is acceleration, not a speed) |
| SPACE (hold) or E | Scan a planet inside its survey ring |
| Click a planet | Set it as your navigation target (course line + distance) |
| Click empty space | Clear the navigation target |
| P or Esc | Pause / resume |
| M | Mute / unmute sound |
| Space or click | Launch / restart from the title and end screens |

## What you will see

- A ship on a map of the Veil system, with seven named planets worth reaching
- A Salvage figure (your resource), hull and fuel bars, a planets-surveyed count
- A mission log of everything found, hit and collected
- A scan that answers, a discovery that lands, and an expedition rating (S/A/B/C)

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, standard library only).
- `game/` — the playable game as static files: `index.html` plus ES modules
  under `src/` (`config.js`, `random.js`, `world.js`, `render.js`, `input.js`,
  `sound.js`, `shots.js`, `main.js`). No library, no network request.
- `screenshots/` — three real renders of the game's own code: the title
  screen, mid-expedition play, and the completed expedition.
- `shots.json` — the screenshot scenes and the URLs they were taken from.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `LICENSE` — MIT.

## Screenshots

Taken in headless Chromium at 1280x720 from the game's own `?shot=` scenes
(`shots.json`), converted to JPEG, never edited:

- `1-start.jpg` — `?shot=start&seed=1` — the title screen over the system
- `2-play.jpg` — `?shot=play&seed=1` — mid-expedition, planets surveyed, log filling
- `3-end.jpg` — `?shot=end&seed=1` — the completed expedition
