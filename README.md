# SkyPrompt

**Type anything, and 2,000 simulated drones form it in the night sky, live in your browser, and never collide.**

### [Open it: adriantrill.github.io/SkyPrompt](https://adriantrill.github.io/SkyPrompt/)

[![A dragon, a cat with a crown on a skateboard, and "hello world", formed by 2,000 drones above a lake](docs/show.webp)](https://adriantrill.github.io/SkyPrompt/)

There is nothing to install and no server: everything runs in your browser. Try

- `a cat with a crown on a skateboard`, `two red hearts`, `a bear eating pizza`
- `"marry me"`: text in quotes is written in the sky
- a picture: drop your logo on the page
- [the gallery](https://adriantrill.github.io/SkyPrompt/gallery/) with more than 2,000 shapes
- **Share**: the link contains the whole show

## In numbers

| What | How much |
| --- | --- |
| Drones | 2,000, at least 2.2 m apart when they form a shape, also while wings flap and wheels turn |
| Near-crashes | **0**, checked over whole flights. With random places it would be more than 6,000 |
| Planning a flight | 0.12 s in the browser, more than 20 times faster than SciPy's exact solver, with the same total distance |
| From Enter to the first movement | 0.4 to 1.4 s on the public site, with an Apple M4 |
| Shapes | more than 2,000 recipes, each formed once by the real flight code before it gets on the page |
| Recognized by an independent vision model | 20 of 20 development prompts. The final test with 100 others is still to come |
| Page | 0.6 MB. The text model for new words (about 40 MB) only loads when you start to type |

## How it works

```
a cat with a crown on a skateboard           what you type
                 ↓
beast … ears pointed tail up color orange    the recipe
wears crown
on skateboard
                 ↓
balls, tubes and flat outlines               the parts
                 ↓
2,000 places, at least 2.2 m apart           the formation
                 ↓
2,000 flights, no near-crash                 the plan
```

1. **Words become a recipe.** A recipe is a few words that say which kit to use, how long the legs are, what somebody
   wears and what they stand on. The [library](web/library) is a set of text files with one recipe per line. The page
   combines them: "a red fox with a top hat on a sled" needs no language model. If a word is new, a small text model in
   your browser finds the shape whose name means nearly the same, and the page says so.
2. **A recipe becomes parts.** [Kits](web/src/kits) for animals, people, vehicles, buildings and so on turn the recipe
   into balls, tubes, cones, rings and flat outlines. Recipes and parts are data, never code, and every number is checked
   against strict limits. So a link from a stranger can't run anything.
3. **Parts become 2,000 places.** The [C++ core](core/src/formation.cpp) spreads the drones evenly, at least 2.2 m apart
   at every moment of the movement. Where a turning wheel needs room, other parts give way.
4. **The planner decides who flies where**, so that the total squared distance is as small as possible. This is exact,
   and every plan carries a proof that no other plan is shorter. By the CAPT theorem ([Turpin, Michael and Kumar,
   2014](https://doi.org/10.1177/0278364913515307)), drones that start and land 2.2 m apart then stay at least 1.55 m
   apart all the way. A real show drone, the HighGreat EMO, needs 1.5 m.
5. **Every flight is checked** before it starts: all 2 million pairs of drones, over the whole flight, at the exact moment
   each pair is closest. The smallest distance is shown live below the text box.

Speed and acceleration stay within what real show drones can do: 8 m/s sideways, 6 m/s up, 3 m/s down and 4 m/s². The
page plays it at 5 times real speed, and one click switches to real speed.

## How it got better

![Four prompts in four stages, from a purple ball to a mug](docs/progress/designs-short.jpg)

First a large language model wrote every coordinate of a shape itself. It got better with better instructions, but it
can't see, so heads got lost and legs floated. Now the coordinates come from kits, and a recipe only says what to build.
[All stages with their original pictures, and what did not help](docs/progress/README.md)

## Measured

One core of an Apple M4. The planner finds the same total as SciPy, to 14 digits.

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
[`results/planner.json`](results/planner.json).

## Who designs best?

An independent judge, Qwen3-VL-8B, sees only the drones. It picks the right prompt out of 10, and says how sure it is that
the picture clearly shows the prompt.

<!-- small-model -->
| Who designs | Prompts | Recognized, 1 of 10 | Clear match | Time per shape |
| --- | --- | ---: | ---: | ---: |
| The site: library, combining and closest meaning | 20 for development | 20 of 20 | 93% | at once |
| Small trained model, first try | 20 for development | 17 of 20 | 59% | 2 s |
| Small trained model, best of 5 | 20 for development | 16 of 20 | 62% | 6 s |
| DeepSeek V4.1 Flash, first try | 20 for development | 19 of 20 | 75% | 4 s |
| DeepSeek V4.1 Flash, after a second look | 20 for development | 19 of 20 | 88% | 23 s |
| The closest shape among those that it was trained with | 40 never seen | 21 of 40 | 10% | at once |
| Small trained model, first try | 40 never seen | 21 of 40 | 18% | 2 s |
| Small trained model, best of 5 | 40 never seen | 24 of 40 | 21% | 9 s |
<!-- /small-model -->

- **The site** needs no language model, and its kits build these things better than a large language model that writes every
  coordinate. But the library was written with the 20 development prompts in view, so this is not a fair race yet. The fair
  one is the final test with 100 prompts that are kept out of the library.
- **The small model** is Qwen3-0.6B, [trained on a MacBook](training/README.md) with recipes from the library. It mostly
  gets right who wears, holds or rides what, but it knows little about the world: of something that it has never seen it
  often picks the wrong features. These are the numbers of its first version.

How shapes are judged was fixed before the first one existed, in [`eval/`](eval/README.md). The final test with 100 other
prompts is still to come. Until then everything that belongs to those 100 is left out of the library, so some common words
only find something similar.

## Run it yourself

You need Node 22.7 or newer, CMake and a C++ compiler. The first build downloads the Emscripten SDK (1.6 GB) into
`~/.cache/skyprompt`, unless `emcc` is already installed.

```sh
cd web
npm install
npm run core   # C++ to WebAssembly
npm run dev    # forms all shapes once, then open the address it prints
```

**Add a shape:** write a line into one of the text files in [`web/library`](web/library), for example

```
okapi = beast legs 1.2 .13 neck .9 50 .24 horns goat coat stripes color brown second white
```

**Live mode:** a model of your own designs whatever the library doesn't have. A small local server
([uv](https://docs.astral.sh/uv/) starts it) passes the wish on, and only its own page may use it.

```sh
cd web && npm run build && cd ..
cmake -S core -B build/native && cmake --build build/native
PYTHONPATH=python uv run python -m skyprompt.live               # the small model, after you trained it
PYTHONPATH=python uv run python -m skyprompt.live --model env   # any model with an OpenAI-compatible API
```

For the second one, copy [`.env.example`](.env.example) to `.env` and fill in your model. Only the local server knows where
it is.

## Find your way around

| Folder | What is in it |
| --- | --- |
| [`core`](core) | C++20: placing the drones, the planner, the safety checks |
| [`web/src`](web/src) | The page: Next.js, TypeScript, three.js. `kits` build shapes, `match` finds them, `scene` draws them |
| [`web/library`](web/library) | All shapes as text, and the builder that forms and checks them |
| [`python`](python) | Live mode, photos and films of the page, language models as designers |
| [`training`](training) | How the small model learns recipes |
| [`eval`](eval), [`results`](results) | How shapes are judged, and all numbers |

## Tests

```sh
cmake -S core -B build/native && cmake --build build/native && ctest --test-dir build/native
uv run pytest && uv run ruff check . && uv run mypy
cd web && npm run library && npm test
```

GitHub runs them all for every change, and publishes the page if they pass. Before you commit, run
`git config core.hooksPath .githooks` once. It makes sure that nothing private from your `.env` gets into a commit or the
built page.

## License

[MIT](LICENSE). The drones are simulated.
