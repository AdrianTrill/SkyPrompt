# SkyPrompt

Type anything, and 2,000 simulated drones form it in the night sky, live in the browser, moving and without colliding.

![2,000 drones form an octopus that plays the drums, above a lake at night](docs/octopus.jpg)

*"An octopus playing the drums", designed by DeepSeek V4.1 Flash in half a minute. The drumsticks move.*

**Status:** in development. The sky, the flight planner, text in quotes and dropped pictures work in the browser. On
your own computer, your own language model can design any shape you type (see [live mode](#live-mode)). Next: a library
of ready shapes, so that the public page knows more than a heart and a motorcycle.

## How it works

1. **A shape is data.** A short list of balls, tubes, cones, boxes, rings and flat panels in JSON, each with a color, a
   share of the drones and an optional movement. It is never code, so a shape from a stranger's link can't run anything.
2. **The drones spread evenly** over the shape, at least 2.2 m apart, also while its parts move. Where a turning wheel
   needs room, other parts give way. The lights are set for the audience, so what is behind something else is dim.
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

## How a language model designs a shape

![First tries and fixed versions of six shapes](docs/before-after.jpg)

1. **First try.** The model gets [short instructions](python/skyprompt/designer.md) and five worked examples, and answers
   with the parts as JSON. Its server is told the exact format, and every answer is checked against strict limits. If
   something is wrong, the model gets the error message and corrects it, up to twice.
2. **A second look.** The core places the drones, and the model sees the result. If it can read images, it gets a photo of
   the real page, up to three times. Otherwise it gets a drawing in letters, made from the real drone positions, once.
   Either way it also gets facts that are easy to measure, such as "the chimney is not connected to the rest". Then it
   thinks about what is wrong and fixes it.
3. **An independent judge** measures if that helped. Qwen3-VL-8B sees only the drones, not who designed them or how. It
   picks the right prompt out of 10, and says how clearly the picture shows it.

<!-- designer -->
| 20 prompts | Recognized, 1 of 10 | Clear match | Time per shape | Public price |
| --- | ---: | ---: | ---: | ---: |
| First try | 19 | 75% | 4 s | $0.0004 |
| After the second look | 19 | 88% | 23 s | $0.0018 |

All 380 flights from one of these shapes to another, checked over the whole way: 0 near-crashes.
The closest that two drones ever got was 1.57 m in flight and 2.2 m while a shape moves.
<!-- /designer -->

These are the 20 development prompts, which the instructions were tuned on, designed by DeepSeek V4.1 Flash with the
drawing in letters. The final test with 100 other prompts comes later.

Prompts for sexual or hateful content are refused by the same model.

## How it got better

![Four prompts in four stages, from a purple ball to a mug](docs/progress/designs-short.jpg)

[All stages, all 20 prompts, and what did not help](docs/progress/README.md)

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

## Live mode

Any OpenAI-compatible model can design shapes for you. Copy [`.env.example`](.env.example) to `.env`, fill in your model,
and start a small local server with [uv](https://docs.astral.sh/uv/):

```sh
cd web && npm install && npm run core && npm run build && cd ..
cmake -S core -B build/native && cmake --build build/native
PYTHONPATH=python uv run python -m skyprompt.live   # then open the address it prints
```

With DeepSeek V4.1 Flash on a private server, the drones take off 4 to 10 seconds after Enter, depending on how busy the
server is. The improved shape follows after 20 to 50 seconds.

The page only talks to the small local server, and only that one knows where your model is. It accepts requests from its
own page on your computer and from nowhere else. If your model can read images, it also needs Google Chrome, to take
photos of the shapes.

`python -m skyprompt.batch eval/prompts/dev.json work/dev` designs a whole list of prompts. It can be stopped and
continued at any time.

## Tests

With [uv](https://docs.astral.sh/uv/) for Python:

```sh
cmake -S core -B build/native && cmake --build build/native && ctest --test-dir build/native
uv run pytest && uv run ruff check . && uv run mypy
cd web && npm test
```

Before you commit, run `git config core.hooksPath .githooks` once. It makes sure that nothing private from your `.env`
gets into a commit or the built page.

## License

[MIT](LICENSE)
