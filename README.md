# SkyPrompt

Type anything, and 2,000 simulated drones form it in the night sky, live in the browser, moving and without colliding.

**Status:** in development. The sky, the flight planner and the first shapes work: a heart, a motorcycle with turning
wheels, any text in quotes, and any picture you drop in. Next, a language model will design shapes for any prompt.

## How it works

1. **A shape is data.** A short list of balls, tubes, cones, boxes, rings and flat panels in JSON, each with a color, a
   share of the drones and an optional movement. It is never code, so a shape from a stranger's link can't run anything.
2. **The drones spread evenly** over the shape, at least 2.2 m apart, also while its parts move. Where a turning wheel
   needs room, other parts give way.
3. **The planner decides who flies where** so that the total squared distance is as small as possible. This is exact, and
   every plan carries a proof that no other plan is shorter. By the CAPT theorem ([Turpin, Michael and Kumar,
   2014](https://doi.org/10.1177/0278364913515307)), drones that start and land 2.2 m apart then stay at least 1.55 m
   apart all the way. A real show drone, the HighGreat EMO, needs 1.5 m.
4. **Every flight is checked** before it starts: all 2 million pairs of drones, over the whole flight, at the exact moment
   each pair is closest.

Speed and acceleration stay within what real show drones can do: 8 m/s sideways, 6 m/s up, 3 m/s down and 4 m/s². The
page plays the show at 5 times real speed, and one click switches to real speed.

The core is C++20, compiled to WebAssembly for the page and to a library for Python. Both give exactly the same
positions, which a test checks.

## Measured so far

One core of an Apple M4. The planner finds the same total as SciPy's exact solver, to 14 digits.

<!-- planner -->
| Flight | Drones | Planned in the browser | SciPy | Closest two drones | Near-crashes | With random spots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| launch to heart | 500 | 0.01 s | 0.09 s | 1.58 m | 0 | 1,422 |
| heart to motorcycle | 500 | 0.01 s | 0.10 s | 1.57 m | 0 | 1,760 |
| launch to heart | 1,000 | 0.03 s | 0.93 s | 1.56 m | 0 | 2,981 |
| heart to motorcycle | 1,000 | 0.03 s | 0.53 s | 1.64 m | 0 | 3,563 |
| launch to heart | 2,000 | 0.12 s | 2.9 s | 1.57 m | 0 | 6,164 |
| heart to motorcycle | 2,000 | 0.07 s | 1.7 s | 1.65 m | 0 | 7,633 |
| launch to heart | 5,000 | 0.65 s | 111 s | 1.57 m | 0 | 17,003 |
| heart to motorcycle | 5,000 | 0.73 s | 79 s | 1.58 m | 0 | 16,621 |
<!-- /planner -->

A near-crash is a pair of drones that gets closer than 1.5 m. All numbers are in
[`results/planner.json`](results/planner.json). How shapes will be judged was fixed before the first one existed, in
[`eval/`](eval/README.md).

## Run it

You need Node 22 or newer, CMake and a C++ compiler. The first build downloads the Emscripten SDK (1.6 GB) into
`~/.cache/skyprompt`, unless `emcc` is already installed.

```sh
cd web
npm install
npm run core   # C++ to WebAssembly
npm run dev    # then open the address it prints
```

Tests, with [uv](https://docs.astral.sh/uv/) for Python:

```sh
cmake -S core -B build/native && cmake --build build/native && ctest --test-dir build/native
uv run pytest && uv run ruff check . && uv run mypy
cd web && npm test
```

Before you commit, run `git config core.hooksPath .githooks` once. It makes sure that nothing private from your `.env`
gets into a commit or the built page.

## License

[MIT](LICENSE)
