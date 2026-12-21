# EMBERWING — Volcanic Caldera Updraft Courier

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/airdropmenn-max/emberwing-caldera-courier/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/airdropmenn-max/emberwing-caldera-courier/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

**9 legs · 3 skins · 18 feats · 6 villages · 5 thermals** — a dawn courier run
over a volcanic caldera: a turquoise lake inside a jagged rim, a lava river
pouring down the north-east wall, a smoking cone island, and one orange
floatplane (EW-09) threading gold rings, dropping crates on shore villages,
riding thermal updrafts for free altitude, and greasing a pontoon landing.

## The nine legs

1. **Dawn Gate** — thread the gold ring over the lake
2. **Sulfur Village Drop** — parachute a crate onto the bullseye (drop sight included)
3. **Lava Bend** — bank through the ring where the lava river bends
4. **Ride the Updraft** — climb 120 m inside a glowing thermal column
5. **Pine Shore Post** — medicine delivery, mind the stall
6. **Crater Crown** — crown the smoking cone through its ring
7. **Ember Dock Mail** — last crate to the south shore
8. **Sunrise Slalom** — low and fast over open water
9. **Pontoon Greaser** — graded landing (S/A/B/C) on the pontoon strip

Fuel burns with throttle, hull takes damage from hard arrivals, ring clips and
lava heat, and the wing stalls below 62 kt with buffet and a warning horn.
Thermals are free climb. Roll slowly on the pontoon to refuel and repair;
land on the lake itself if you must — she floats. Three liveries (Ember
Orange, Caldera Teal, Ash White) and 18 feats from *Lake Skimmer* to
*Untouched Hull*.

## Controls

- **A/D or ←/→** bank · **W/S or ↑/↓** pitch · **mouse** steers by position
- **SHIFT/CTRL or wheel** throttle · **SPACE / click** drop crate · **B** brake
- **C** livery · **V** camera · **P** pause · **M** mute · **R** re-fly leg

Giant ALT / SPD / HDG readouts, a heading tape, five lit dials (airspeed,
attitude, altimeter, vertical speed, compass), fuel/hull bars and a caldera
minimap stay on screen at all times. All sound is synthesized WebAudio:
piston engine, slipstream, ring chimes, stall horn, dawn pad.

## Run it

Static files, no build, no network: serve `game/` with any static server and
open `index.html`, or just open the file in a desktop browser.

```
python3 -m http.server -d game 8080   # then http://localhost:8080
```

Headless self-test: open `index.html?test=1` — an autopilot flies all nine
legs from their spawns and reports into the DOM. Screenshot poses live at
`?shot=cover|ring|cargo|landing`.

## Structure

- `game/src/config.js` — mission book: 9 legs, 3 skins, 18 feats, villages, thermals
- `game/src/world.js` — caldera terrain, lava river, crater cone, scatter
- `game/src/flight.js` — flight model, stall/thermal/fuel/hull, cargo, graded landings
- `game/src/render.js` — chase camera, terrain mesh, floatplane, rings, particles
- `game/src/hud.js` — lit instruments, mission chips, minimap, debrief
- `game/src/input.js` — keyboard + mouse + wheel
- `game/src/audio.js` — synthesized WebAudio soundscape
- `game/src/main.js` — game loop, screenshot poses, autopilot self-test
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes the dossier)

MIT licensed. Built for the make.fun best-flight-game bounty.
