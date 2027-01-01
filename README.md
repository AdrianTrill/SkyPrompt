# SkyPrompt

**Type anything, and 2,000 simulated drones form it in the night sky, live in your browser, and never collide.**

### [Open it: adriantrill.github.io/SkyPrompt](https://adriantrill.github.io/SkyPrompt/)

[![2,000 drones turn from a dragon into a cat with a crown on a skateboard. Somebody walks around it, and flies right through it with one of the drones. Without the planner, the drones nearly crash and turn red](docs/show.webp)](https://adriantrill.github.io/SkyPrompt/)

[Watch the whole video with sound](https://adriantrill.github.io/SkyPrompt/skyprompt.mp4): 37 seconds, 60 pictures per second, 1.5 times faster than on the page

There is nothing to install and no server: everything runs in your browser. Try

- `a wizard fighting a dragon`, `storm in a teacup`, `when pigs fly`, `a trash can monster`
- `happy birthday anna`, `la mulți ani maria`, `happy new year`
- then say what should be different: `make it blue`, `add a moon`, `put it on a skateboard`, `undo`
- `"marry me"`: text in quotes is written in the sky
- a picture: drop your logo on the page
- [the gallery](https://adriantrill.github.io/SkyPrompt/gallery/) with nearly 10,000 shapes
- **Walk around it**: drag the sky. Everything has depth
- **Ride along**: click on a drone. Then press an arrow key, and you fly it yourself, out of the show, through it and around it
- [the quiz](https://adriantrill.github.io/SkyPrompt/quiz/): ten secret shapes. How many do your friends recognize?
- the **planner** switch: the planner decides which drone takes which place, so that no two ever meet on the way. Without it,
  thousands nearly crash, and turn red
- **Video** saves a short clip, and **Share** copies a link that contains the whole show

**If nobody has drawn it yet,** the page offers you [its AI](https://huggingface.co/AdrianTrill/skyprompt-0.6b): a small model that designs new shapes right in your browser, on a computer
with Chrome, Edge or a new Safari. It also understands what people just say about the sky, such as `he looks tired` or `our team plays in
green`, and some Romanian, German, French, Spanish and Italian: `ein Hund im Regen`.

## In numbers

| What | How much |
| --- | --- |
| Drones | 2,000, at least 2.2 m apart when they form a shape, also while wings flap and wheels turn |
| Near-crashes | **0**, checked over whole flights. With random places it would be more than 6,000 |
| Planning a flight | 0.04 s in the browser, 40 times faster than SciPy's exact solver, with the same total distance |
| From Enter to the first movement | 0.1 to 0.4 s if the drones hover, 0.8 s if something moves that has to stop first, and up to 2 s if they are still on their way, with an Apple M4 |
| Shapes | nearly 10,000 recipes, each formed once by the real flight code before it gets on the page |
| Frames per second | 60 at laptop size and at phone size, on an Apple M4, and still 57 while another program kept its graphics chip busy |
| The AI | 0.6 billion parameters, trained on a MacBook, runs on the visitor's graphics card. [88 of 100 new wishes are recognized](#how-good-is-the-ai) |
| Page | 1 MB. The text model for new words (about 40 MB) only loads when you start to type, and later the AI (465 MB) only if you say yes |

## How it works

```
a wizard fighting a dragon                    what you type
                 ↓
person, reaching angry, purple robe,          the recipe
wearing purple wizard hat, holding staff
right big the dragon, facing left
                 ↓
balls, tubes and flat outlines                the parts
                 ↓
2,000 places, at least 2.2 m apart            the formation
                 ↓
2,000 flights, no near-crash                  the plan
```

1. **Words become a recipe,** a few phrases in plain words that say what is there, what it looks like, and where it is.
   The [library](web/library) knows thousands of them, and the page combines them: "a red fox with a top hat on a sled"
   needs no AI. For everything else there is [a small language model](training/README.md). It says what it has in mind, and
   you can watch its sketch grow. While the drones fly, it tries more ideas, looks at a picture of each, and changes the
   show if one is clearly better. You can also tell it what should be different.
2. **A recipe becomes parts.** [Kits](web/src/kits) for animals, people, vehicles, buildings and so on turn the recipe
   into balls, tubes, cones, rings and flat outlines. Recipes and parts are data, never code, and every number is checked
   against strict limits. So a link from a stranger can't run anything.
3. **Parts become 2,000 places.** The [C++ core](core/src/formation.cpp) spreads the drones evenly, at least 2.2 m apart
   at every moment of the movement. Where a turning wheel needs room, other parts give way. Then every drawing
   [gets a body](core/src/relief.cpp): it bulges towards the audience, and looks the same from the shore.
4. **The planner decides who flies where**, so that the total squared distance is as small as possible. This is exact,
   and every plan carries a proof that no other plan is shorter. By the CAPT theorem ([Turpin, Michael and Kumar,
   2014](https://doi.org/10.1177/0278364913515307)), drones that start and land 2.2 m apart then stay at least 1.55 m
   apart all the way. A real show drone, the HighGreat EMO, needs 1.5 m.
5. **Every flight is checked** before it starts: all 2 million pairs of drones, over the whole flight, at the exact moment
   each pair is closest. The smallest distance is shown live below the text box.

Speed and acceleration stay within what real show drones can do: 8 m/s sideways, 6 m/s up, 3 m/s down and 4 m/s². The
page plays it at 5 times real speed, and one click switches to real speed.

## How it got better

![A cat, a lion, an elephant and eleven more, before and after](docs/progress/depth.jpg)

First a large language model wrote every coordinate of a shape itself. It got better with better instructions, but it
can't see, so heads got lost and legs floated. Now the coordinates come from kits, and a recipe only says what to build. Photos of
real shows brought bright edges, soft insides and dark gaps, and more than 80 of nearly 1,200 hand-drawn things were drawn again. In the
latest step, in the picture above, flat drawings became bodies with depth, and animals turned around to look at you.
[All stages with their original pictures, and what did not help](docs/progress/README.md)

## Measured

One core of an Apple M4. The planner finds the same total as SciPy, to 14 digits.

<!-- planner -->
| Flight | Drones | Planned in the browser | SciPy | Closest two drones | Near-crashes | With random spots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| launch to heart | 500 | 0.00 s | 0.05 s | 1.62 m | 0 | 1,348 |
| heart to motorcycle | 500 | 0.00 s | 0.03 s | 1.65 m | 0 | 1,580 |
| launch to heart | 1,000 | 0.01 s | 0.32 s | 1.56 m | 0 | 2,918 |
| heart to motorcycle | 1,000 | 0.01 s | 0.18 s | 1.72 m | 0 | 3,296 |
| launch to heart | 2,000 | 0.03 s | 2.5 s | 1.56 m | 0 | 6,021 |
| heart to motorcycle | 2,000 | 0.04 s | 1.4 s | 1.65 m | 0 | 7,431 |
| launch to heart | 5,000 | 0.27 s | 37 s | 1.57 m | 0 | 16,907 |
| heart to motorcycle | 5,000 | 0.23 s | 21 s | 1.58 m | 0 | 20,957 |
<!-- /planner -->

A near-crash is a pair of drones that gets closer than 1.5 m. All numbers are in
[`results/planner.json`](results/planner.json).

## How good is the AI?

An independent judge, Qwen3-VL-8B, sees only the drones. It picks the right wish out of 10, so guessing gives 10 of 100, and says how
sure it is that the picture clearly shows the wish. Nothing near these 100 wishes was in the library or in the AI's training.

<!-- final-test -->
| What the drones show | Recognized | Single things | Odd combinations | Clear match |
| --- | ---: | ---: | ---: | ---: |
| The AI, after its second look | 88 of 100 | 60 of 70 | 28 of 30 | 47% |
| The AI, its first idea | 64 of 100 | 40 of 70 | 24 of 30 | 28% |
| Without the AI: the closest shape in the library | 75 of 100 | 48 of 70 | 27 of 30 | 30% |
| The same model without training, with the language explained | 2 of 100 | 1 of 70 | 1 of 30 | 0% |
<!-- /final-test -->

- **The second look makes the difference.** The AI's first idea is worse than the closest shape in the library. But while the drones
  fly, it tries more ideas and looks at a picture of each, and of that closest shape too. It changed 56 of the 100 shows, which helped 25
  times and hurt once.
- **All 100 wishes got a shape that can fly,** 0.8 seconds after Enter (median), at no cost, because the visitor's own graphics card does
  the work. Without its training, the same model wrote 7 shapes that can be drawn at all.
- **It learned from 6,456 examples** that a large language model wrote and checked by looking at the pictures, and from
  thousands of scenes and changes made of their parts. [What it learned, and what I found out on the way](training/README.md)
- **You can talk to it.** "He looks sad today", "our team plays in green" or "it's for Tom" is no order, but it says what should change. In
  [a test of its own](eval/README.md#talking-to-the-drones-added-after-the-final-test), it understood 10 of 24 such remarks. After two more lessons, and a rule that
  notices remarks, it understands 18.
- **The same model did better with better drawings.** The test was done three times, always with a finished version, and nothing was ever changed
  because of these wishes: [82](results/final-1.json), then [78](results/final-2.json) with the AI that understands remarks, and now 88. Between the last two, the
  model and the size of the library stayed the same. But everything has depth, known animals and people play the parts that the AI
  writes, and its second look seems to judge such pictures better. 14 more wishes are recognized, and 4 are not anymore. Chance alone does that
  in 3% of all cases, and the step from 82 to 88 in 29%.
- **It is weakest at single things that it has never seen,** because it knows much less about the world than a large model.
- **The library doesn't need it.** Without the AI the page shows known shapes, puts them together, or finds the closest one.

How shapes are judged was fixed before the first one existed, in [`eval/`](eval/README.md), and so were the 100 prompts of the final
test. They were never used to improve anything, and a program keeps everything near them out of the training, and out of the library
during the test. The page that you can visit knows 1,115 shapes more than the tested one, for example elephants.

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

**With the AI:** tell the page where the [finished model](https://huggingface.co/AdrianTrill/skyprompt-0.6b) is. It is only downloaded
if you say yes.

```sh
PAGES_MODEL=https://huggingface.co/AdrianTrill/skyprompt-0.6b npm run dev
```

**With an AI of your own:** [train one](training/README.md), which takes about 4 hours on a MacBook, or use any other language
model. A small local server ([uv](https://docs.astral.sh/uv/) starts it) hands out the page, and only its own page may use it.

```sh
cd web && npm run build && cd ..
PYTHONPATH=python uv run python -m skyprompt.live               # the small model that you have trained
PYTHONPATH=python uv run python -m skyprompt.live --model env   # any model with an OpenAI-compatible API
```

For the second one, copy [`.env.example`](.env.example) to `.env` and fill in your model. It designs whatever the library doesn't
have, and only the local server knows where it is.

## Find your way around

| Folder | What is in it |
| --- | --- |
| [`core`](core) | C++20: placing the drones, the planner, the safety checks |
| [`web/src`](web/src) | The page: Next.js, TypeScript, three.js. `kits` build shapes, `match` finds them, `designer` invents them, `scene` draws them |
| [`web/library`](web/library) | All shapes as text, and the builder that forms and checks them |
| [`python`](python) | Live mode, photos and films of the page, language models as designers |
| [`training`](training) | How the small model learns, and its examples |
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
