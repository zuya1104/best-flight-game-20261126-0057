[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/zuya1104/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/zuya1104/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Aurora Courier — Fjord Run

A bush pilot's mail run down a Norwegian fjord at dusk. Thread twelve
glowing aurora rings down the valley, mind the mountains and the fuel,
then put the old De Havilland-style courier down gently on the short lit
airstrip at the head of the fjord. Soft touchdown and a centred landing
pay extra; the fjord and the mountainside do not.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). No network, no install.

- **↑ / ↓** pitch — **← / →** bank and turn
- **W / S** throttle — **F** flaps for landing — **P** pause — **M** mute
- Mouse steering works too: move the pointer to bank toward it, up and
  down on the screen to pitch gently.
- **Enter** to fly, **R** to fly again after landing or crashing.

## How it flies

Arcade, but honest: throttle sets target speed, banking turns the nose,
pitch trades speed for climb, and slow flight sinks. Valley gusts nudge
the heading mid-course. Rings pay 100 points plus a 25-point combo step;
the landing pays 500 plus up to 300 for a soft touchdown and 200 for
holding the centreline. Fuel burns with throttle — glide home early or
walk the last valley.

## What is in here

- `game/` — the playable game as static files: `index.html` plus one
  module per job under `game/src/` (world, flight model, renderer,
  sound, input, screenshot scenes).
- `screenshots/` — four real renders of the game's own code: the cover
  mid-valley chase, a ring pass, the final approach, and the title.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `shots.json` — the four screenshot scenes (`?shot=cover|ring|landing|title`).

## Entry

Built for [make.fun — Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057)
(`best-flight-game-20261126-0057`, $500, top 50). Entrant: **@zuya**.

## License

MIT — see [LICENSE](LICENSE).
