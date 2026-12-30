# The small model

Qwen3-0.6B, trained on a MacBook to turn words into recipes. It runs in live mode, on your own computer:

```
a wolf  →  beast body 1.9 .8 legs 1 .13 ears pointed tail bushy color grey second white
```

## Why a small model can do this

A large language model wrote every coordinate of a shape itself, about 700 tokens. A recipe says the same in about 60,
because [kits](../web/src/kits) know how a dog, a ship or a house is built. That is short and regular enough for a model
with 0.6 billion numbers, which is about 1/1000 of a large one.

## What it learns from

[`make_data.ts`](make_data.ts) makes 10,000 pairs of a prompt and its recipe: the plain shapes of the library, and random
combinations such as "a pink walking snow leopard riding a sheep". Every recipe is built once, so there are no broken
ones among them.

These stay out, to test it honestly:

- the 100 prompts of the final test and the 20 development prompts
- [40 things picked by chance](../eval/prompts/unseen.json), such as a wolf, a jellyfish and a hospital, also as a part of
  any combination

## Train it

Needs a Mac with an Apple chip.

```sh
uv sync --group judge --group train
cd web && npm run training-data && cd ..
uv run python -m mlx_lm lora --config training/config.yaml   # 2 to 3 hours
```

The recipes are a language that the model has never seen, so whole layers learn it, not just a small addition (LoRA).
Training the upper 14 of the 28 layers was as good as training all of them, in 60% of the time.

## How good it is

In the [comparison](../README.md#who-designs-best) it recognizes the structure of a wish almost always: who wears, holds or
rides what. Of something that it has never seen it often picks the wrong features, such as cow spots for a wolf. It knows
too little about the world.

Two things have changed since that measurement. An invented word, such as the color "barber", no longer spoils a whole
recipe: [`mend`](../web/src/kits/recipe.ts) leaves out what doesn't exist and keeps the rest. And the training data now
contains the recipes of the three closest shapes with every prompt: for a wolf those of a fox, a coyote and a husky. The
next model learns to use them.

## Use it

```sh
PYTHONPATH=python uv run python -m skyprompt.live
```

It writes one recipe, and the drones take off. Then it writes four more, each is photographed on the real page, and a
small vision model (Qwen3-VL-2B) picks the one that shows best what was asked for.
