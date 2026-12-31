# How SkyPrompt is measured

These rules were written before any shape existed.

- [`prompts/dev.json`](prompts/dev.json): 20 prompts for development. They may be looked at and tuned on.
- [`prompts/final.json`](prompts/final.json): 100 prompts for the final test, 30 of them odd combinations. They are
  never tuned on and stay out of the shape library and the training data.
- **Recognition:** a vision model that did not design the shapes sees only the drones and picks one of ten prompts, so
  guessing gives 10%. [`choices.py`](choices.py) fixes the nine wrong answers and their order in advance.
- Every prompt counts, including those where no valid shape was made.

## The final test

It was done once, on December 31, 2026, with commit `45b8896`. Afterwards the shapes that had been held back came into the library, so to
repeat it, build the library without them:

```sh
cd web && npm run library -- --final-test && npx next build && node library/tidy.mjs
node --experimental-transform-types library/ask.ts ../eval/prompts/final.json ../work/final-site && cd ..
PYTHONPATH=python uv run python eval/page.py final work/final-page                            # the AI on the real page
PYTHONPATH=python uv run python -m skyprompt.apprentice work/final-site work/final-untrained --untrained
PYTHONPATH=python uv run python eval/judge.py final work/final-site work/final-page work/final-untrained
PYTHONPATH=python uv run python eval/small.py                                                # results/small-model.json
```

The untrained model gets the whole description of the language and three examples with every question, because it has never seen it.

## Details added with milestone 2, before the final test

- The judge is Qwen3-VL-8B-Instruct with 4-bit weights, on a Mac. It gets a photo of 768 × 768 pixels with only the
  drones, taken from the audience's place at the start of the movement. The letter that it finds most likely counts, so
  its answer never depends on chance.
- **Clear match** is a second, stricter question: is it clearly this prompt, yes or no? The score is how likely the judge
  finds "yes". It shows differences where picking 1 of 10 is too easy.
- The development set has only six odd prompts, so there the nine wrong answers come from all 20.

- That table with DeepSeek is made like this:

```sh
uv sync --group judge
PYTHONPATH=python uv run python -m skyprompt.batch eval/prompts/dev.json work/dev   # designs, needs .env
PYTHONPATH=python uv run python eval/judge.py dev work/dev                          # answers of the judge
PYTHONPATH=python uv run python eval/report.py dev work/dev                         # results/designer-dev.json
```

## Details added with milestone 3, before the final test

- [`prompts/unseen.json`](prompts/unseen.json): 40 things from the library, picked by chance before the small model was
  trained. They were in none of its training data, not even as part of a combination.
- **The yardstick:** for the same 40 things, the site picks the closest shape among those that the small model was trained
  with. A model that can't beat that is of no use.
- The small model gets five tries. A small vision model (Qwen3-VL-2B) picks the best one, so the judge never sees shapes
  that it chose itself.
- Library and training data are filtered by a program that never says what it removed: everything that contains all the
  words of a final prompt, or whose name means nearly the same.

```sh
uv sync --group judge --group train
cd web && npm run library
node --experimental-transform-types library/ask.ts ../eval/prompts/dev.json ../work/site
node --experimental-transform-types library/ask.ts ../eval/prompts/dev.json ../work/questions-dev trained
node --experimental-transform-types library/ask.ts ../eval/prompts/unseen.json ../work/closest-unseen trained && cd ..
PYTHONPATH=python uv run python -m skyprompt.apprentice work/questions-dev work/own
PYTHONPATH=python uv run python -m skyprompt.apprentice work/closest-unseen work/own-unseen
PYTHONPATH=python uv run python eval/judge.py dev work/site work/own
PYTHONPATH=python uv run python eval/judge.py unseen work/closest-unseen work/own-unseen
```

The results are in [`results/small-model-1.json`](../results/small-model-1.json).

## Details added with the second small model, before the final test

- [`prompts/wild.json`](prompts/wild.json): 40 open wishes, the way people type them. They were written before the examples that the model
  learns from, and a program keeps everything near them out of the training.
- [`prompts/new.json`](prompts/new.json): 34 single things, picked by chance from the examples and then taken out of them. For this test they are
  taken out of the library too.
- [`prompts/changes.json`](prompts/changes.json): 24 changes such as "he looks too happy, make him grumpy", in other words than in the training
  data. A program checks that the change is there and everything else is still the same.
- The earlier `unseen` list isn't used any more, because it has everyday things such as a wolf, which the second model may know.
- What visitors get is measured **on the real page**: [`page.py`](page.py) types every wish in Chrome, with the model in the browser, and
  keeps what the drones show first, and after the second look.
- The small vision model that gives the designs their second look (TinyCLIP) is another one than the judge.

```sh
uv sync --group judge --group train
cd web && npm run build
node --experimental-transform-types library/ask.ts ../eval/prompts/wild.json ../work/wild-site
node --experimental-transform-types library/ask.ts ../eval/prompts/new.json ../work/new-site unseen
node --experimental-transform-types library/ask-changes.ts > ../work/changes.jsonl && cd ..
PYTHONPATH=python uv run python eval/page.py wild work/wild-page
PYTHONPATH=python uv run python eval/page.py new work/new-page --unseen
PYTHONPATH=python uv run python eval/judge.py wild work/wild-site work/wild-v1 work/wild-page
PYTHONPATH=python uv run python eval/judge.py new work/new-site work/new-v1 work/new-page
PYTHONPATH=python uv run python eval/changes.py
PYTHONPATH=python uv run python eval/small.py                                       # results/small-model.json
```
