# How SkyPrompt is measured

These rules were written before any shape existed.

- [`prompts/dev.json`](prompts/dev.json): 20 prompts for development. They may be looked at and tuned on.
- [`prompts/final.json`](prompts/final.json): 100 prompts for the final test, 30 of them odd combinations. They are
  never tuned on and stay out of the shape library and the training data.
- **Recognition:** a vision model that did not design the shapes sees only the drones and picks one of ten prompts, so
  guessing gives 10%. [`choices.py`](choices.py) fixes the nine wrong answers and their order in advance.
- Every prompt counts, including those where no valid shape was made.

## The final test

It was done three times, each time with a finished version:

1. On December 31, 2026, with commit `45b8896`: 82 of 100 ([all results](../results/final-1.json)).
2. A few hours later, when the model had learned to understand remarks: 78 of 100 ([all results](../results/final-2.json)). 9 wishes are recognized that
   weren't before, and 13 no longer. That can easily be chance (52%). The model had been chosen before this test, with other wishes. The 100
   prompts are known since the first round, but nothing was changed because of them.
3. On January 1, 2027, with commit `c98381b`: 88 of 100 ([all results](../results/final.json)). The model is the same, but everything has depth, and known
   animals and people play the parts that it writes. Compared with the second round, 14 more wishes are recognized, and 4 are not anymore (by chance
   in 3% of all cases). Compared with the first round it is 14 and 8 (29%).

One wish had to be asked again in the second round, because the script gave up while the page was still trying. It counts as not
recognized, as it did before.

On the public page the library knows more than during the test, so to repeat it, build the library without everything near the prompts:

```sh
cd web && npm run library -- --final-test && npx next build && node library/tidy.mjs
node --experimental-transform-types library/ask.ts ../eval/prompts/final.json ../work/final-site && cd ..
PYTHONPATH=python uv run python eval/page.py final work/final-page                            # the AI on the real page
PYTHONPATH=python uv run python -m skyprompt.apprentice work/final-site work/final-untrained --untrained
PYTHONPATH=python uv run python eval/judge.py final work/final-site work/final-page work/final-untrained
PYTHONPATH=python uv run python eval/final.py                                                # results/final.json
```

The untrained model gets the whole description of the language and three examples with every question, because it has never seen it.

## Talking to the drones, added after the final test

- [`prompts/talk.json`](prompts/talk.json): 48 remarks about something in the sky ("he looks sad today", "mine has a blue roof"), and 16 wishes for
  something new that come while something else is there. I wrote them before I changed anything. A program checks that what the remark
  means is there, that what had to go is gone, and that everything else is still the same.
- Those with an odd number were for tuning. Of the even ones I only looked at how many are right, never at the answers.
- [`prompts/talk-more.json`](prompts/talk-more.json): 76 more remarks about shapes that people type often. They were written to choose between several trained models,
  so they are no test.

```sh
PYTHONPATH=python uv run --group judge python eval/talk.py work/talk
```

| Understood on the real page | Before | After |
| --- | ---: | ---: |
| Remarks, test half | 10 of 24 | **18 of 24** |
| Remarks, tuning half | 11 of 24 | 20 of 24 |
| New wishes, both halves | 16 of 16 | 15 of 16 |

The one new wish that got lost is "they lived happily ever after" while a robot is in the sky. The results are in
[`results/talk.json`](../results/talk.json).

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
```
