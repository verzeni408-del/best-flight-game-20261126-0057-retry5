# Sky Courier — Ring Run

A complete, original flight game that plays offline in a desktop browser.
Fly the valley route, thread all 8 rings, then bring her home onto runway 27.

## How to play

- **W / S** — throttle up / down (the lever stays where you leave it)
- **↑ / ↓** — pitch (climb / descend)
- **← / →** — bank and turn
- **Mouse** — steer by holding off-centre (keyboard always wins when used)
- **Space** — airbrake · **P** — pause · **R** — restart · **M** — mute · **Enter** — start

## The mission

1. Thread the 8 gold rings along the valley. Centre hits score up to 250 and
   top the fuel tank up a little; a miss just moves the target on.
2. After the last ring, line up on runway 27: low, slow (under 62 m/s) and
   gentle (sink under 7.5 m/s) or the gear gives way.
3. Fuel drains with throttle — flying clean is the whole game. Below stall
   speed the wing gives up and the plane sinks.

## What is inside

- `game/index.html` — canvas shell, no network requests, no libraries
- `game/src/flight.js` — physics: throttle, pitch, bank, lift, stall, fuel
- `game/src/terrain.js` — seeded value-noise heightfield, valley carve, sky
- `game/src/rings.js` — course, rings, runway, pass / landing checks
- `game/src/render.js` — chase camera, terrain mesh, rings, runway
- `game/src/plane.js` — the courier plane, drawn part by part
- `game/src/hud.js` — ALT / SPD / HDG compass tape, fuel, throttle, score
- `game/src/input.js` — keyboard + mouse controls
- `game/src/audio.js` — WebAudio synth engine hum, ring chime, crash thud
- `game/src/main.js` — loop + state machine (menu / flying / paused / ended)

Screenshots are real renders of the game's own code, taken with headless
Chrome: `?shot=menu`, `?shot=fly`, `?shot=ring`, `?shot=land`.

## Run it

```sh
# any static server, e.g.:
python3 -m http.server 8080
# then open http://localhost:8080/game/index.html
```

## License

MIT — see LICENSE.
