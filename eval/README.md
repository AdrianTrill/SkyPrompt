# How SkyPrompt is measured

These rules were written before any shape existed.

- [`prompts/dev.json`](prompts/dev.json): 20 prompts for development. They may be looked at and tuned on.
- [`prompts/final.json`](prompts/final.json): 100 prompts for the final test, 30 of them odd combinations. They are
  never tuned on and stay out of the shape library and the training data.
- **Recognition:** a vision model that did not design the shapes sees only the drones and picks one of ten prompts, so
  guessing gives 10%. [`choices.py`](choices.py) fixes the nine wrong answers and their order in advance.
- Every prompt counts, including those where no valid shape was made.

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
PYTHONPATH=python uv run python eval/small.py                                       # results/small-model.json
```
