[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/jephanz/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/jephanz/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# KRAKATAU POST: 8 sorties, 16 airstrips, 3 ash fronts, 12 refits, 18 feats — fly mail, medicine and one very nervous goat across the Sunda Strait before Anak Krakatau blows

You are the island post pilot of PK-KPT, a high-wing bush plane working the
Sunda Strait between Java and Sumatra. Eight chained sorties carry mail,
insulin, glass medicine vials, exam papers, radio batteries, blood plasma, a
wedding cake — and Berlian, one very nervous pregnant goat — between sixteen
named airstrips while three volcanic ash fronts drift across the water and
Anak Krakatau counts down to eruption.

## How it plays

- **Chase view over a recognisable strait**: islands with flattened airstrip
  shelves, the smoking Anak Krakatau, ferry lanes with named ships,
  lighthouses, palm clusters, windsocks, and a gold target ring on every leg.
- **Lit instruments**: ALT / SPD / HDG in large digits, compass tape with a
  destination marker, artificial horizon, variometer, fuel, throttle, cargo
  condition, wind and crosswind readouts.
- **Throttle and turn discipline**: stall, overspeed, ash turbulence, fuel
  burn and a deadstick glide. Hard landings crack medicine; wet ash soaks
  mail and exam papers; steep banks panic the goat.
- **Between sorties**: spend postmarks in the refit hangar on 12 refits
  (tundra tires, pond floats, long-range tank, ash lamps, padded crate, goat
  blanket, rain tarp, climb propeller, feather frame, disc brakes, slotted
  flaps, radio altimeter) that each change real flight stats.
- **18 feats**, five named customers with their own stakes, a career log,
  landing grades from S to D, and win/lose endings against the eruption clock.
- Procedural WebAudio engine, slipstream, ash hiss, feat chimes, landing
  thuds and the occasional goat bleat. No audio files, no network requests:
  every asset is code under `game/`.

## Controls

| Key | Action |
| --- | --- |
| W / S or Shift / Ctrl | throttle up / down |
| ↑ / ↓ | pitch (climb / descend) |
| ← / → or A / D | roll (bank to turn) |
| F | flaps |
| B or Space | brake / speed brake |
| N | toggle mouse steering |
| P / R / M / H | pause / restart sortie / mute / help |
| Enter | confirm / next |
| 1–9, 0, -, = | buy refits in the hangar (or click) |

Sortie 1 starts on the strip at Anyer within seconds — the briefing card and
tutorial strip teach in flight. Land soft, thread the ring, keep Berlian calm.

## Run it

Serve the `game/` directory with any static HTTP server and open
`index.html` in a desktop browser:

```sh
python3 -m http.server --directory game 8000
# then open http://localhost:8000/
```

Screenshot scenes are built into the game itself: append `?shot=1` …
`?shot=4` for deterministic gameplay frames (ring approach, crosswind final,
refit hangar with strait map, ash-front eruption run).

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into `${MAKEFUN_OUTPUT_DIR:-/output}` and writes `dossier.json` via
`buildDossier` from `vendor/makefun-game.ts`. Two runs produce identical
bytes.

## Source layout

- `game/src/data-sorties-cargo.js` — 16 airstrips, 5 customers, 8 sorties, 3 ash fronts
- `game/src/data-refits-feats.js` — 12 refits, 18 feats, stat folding
- `game/src/world-islands.js` — deterministic strait, terrain, ships, ash density
- `game/src/flight-model.js` — physics, stall, cargo stress, landing judgement
- `game/src/input-controls.js` — keyboard and mouse
- `game/src/audio-engine.js` — procedural WebAudio
- `game/src/render-chase.js` — pseudo-3D chase renderer and the mail plane
- `game/src/hud-instruments.js` — instruments, panels, hangar, strait map
- `game/src/main-loop.js` — career state machine, feats, shot presets

MIT licensed; see `LICENSE`.
