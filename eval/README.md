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

```sh
uv sync --group judge
PYTHONPATH=python uv run python -m skyprompt.batch eval/prompts/dev.json work/dev   # designs, needs .env
PYTHONPATH=python uv run python eval/judge.py dev work/dev                          # answers of the judge
PYTHONPATH=python uv run python eval/report.py dev work/dev                         # table and results/designer-dev.json
```
