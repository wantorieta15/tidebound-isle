# Tidebound Isle — a survival game

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/wantorieta15/tidebound-isle/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/wantorieta15/tidebound-isle/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

**Tidebound Isle** is a complete 2D survival game that plays offline in a
desktop browser from its own static files — no build step, no network, no
libraries. It was built for the [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200)
competition on [make.fun](https://make.fun).

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Move with **WASD** or the arrow keys. **E** gathers, **Space** strikes with
the fishing spear, **F** eats, **R** drinks, **1–4** craft, **P** pauses.
Mouse clicks work too: click a craft button, or click to strike toward the
cursor.

## The game

You wash up on a hungry island with nothing but the tide. By day you gather
palm wood, stone, coconuts and vine from the island's green heart, and fish
the tide pools on the sand. With them you craft a **campfire** (warmth, light,
and sharks keep their distance), a **fishing spear**, a **palm hut** to ride
out the storms, and a **rain barrel** that catches water when the sky opens.

Water is the hard part: the lagoon is salt, so you drink coconut water and
whatever rain the barrel catches. When night falls the sharks come close to
shore, and when the storm comes the rain bites unless you are under cover.
How many days can you last?

- **Needs:** health, hunger and thirst, each readable at a glance.
- **Day and night:** a full day runs 150 seconds; the sun/moon dial shows
  where you are in it, and the night brings real dark with firelight.
- **Inventory:** wood, stone, coconuts, fiber and fish.
- **Gather and build:** five resource kinds, four things to craft.
- **Threats:** sharks that patrol the lagoon and hunt anything wading, and
  storms that drain the exposed.
- **Score:** days survived, resources gathered, things built, sharks driven off.

## Determinism

The simulation runs on a fixed 1/60 s step from a seeded generator
(mulberry32, default seed `20261201`, overridable with `?seed=N`). There is
no unseeded randomness or clock read in the simulation path, so two runs from
the same seed step to the same state, bit for bit. Screenshot scenes are
staged the same way: `?shot=start|play|storm|end` plays the real rules
forward with an autopilot and paints a fixed frame — see `shots.json`.

## Layout

- `game/` — the playable game: `index.html` plus ES modules under `src/`
  (`config`, `random`, `world`, `render`, `input`, `audio`, `shots`, `main`).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game's own code.
- `serve.ts` — a tiny static server for local play.

## License

MIT — see [LICENSE](LICENSE).
