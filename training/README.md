# The small model

Qwen3-0.6B, trained on a MacBook to turn anything that somebody types into a drone show. It runs in the visitor's browser. The finished
model is [on Hugging Face](https://huggingface.co/AdrianTrill/skyprompt-0.6b).

```
what is typed   a wizard fighting a dragon
the idea        a wizard with a long white beard and a purple robe holds a big wand and faces a green dragon with red wings
the recipe      person, reaching angry, purple robe, long white beard, wearing purple wizard hat, holding wand
                right big the dragon, facing left
```

And it can be talked to. It sees what is in the sky, and decides by itself if a wish is about that:

```
what is typed   somebody turned him into a frog
in the sky      person, standing smiling, purple robe, long white beard, wearing purple wizard hat, holding staff
the idea        now he is a frog instead of the wizard
the recipe      the frog, wearing purple wizard hat, holding staff
```

These are its real answers. It doesn't always get it. "The wind blew his hat away" took his staff. On the page it understands 18 of
[24 remarks](../eval/README.md#talking-to-the-drones-added-after-the-final-test) that were kept for testing, and 17 of [24 changes](../eval/prompts/changes.json) in other
words than in its training.

## Why a small model can do this

A large language model wrote every coordinate of a shape itself, about 700 tokens. This one writes about 40 tokens in a
[language](LANGUAGE.md) that is close to English: "short thick legs", "wearing gold crown", "below sea". The code in
[`web/src/kits`](../web/src/kits) knows how a dog, a ship or a teapot is built. So the model only has to know what things look
like, and it says that in words that it already knew before the training.

The first version of this language was made of numbers (`legs .55 .22`). The model learned it, but numbers mean nothing to a
language model, so it hardly learned anything about new things.

## What it learns from

[`make_data.ts`](make_data.ts) puts together the lessons: pairs of a question and its answer. The first one has 40,000.

| Pairs | From where |
| ---: | --- |
| 18,676 | 6,456 of the 7,434 [examples](data), each with two to four ways to ask for it: things, scenes, feelings, sayings, messages. The others are too close to a test |
| 9,529 | changes: 681 [natural ones](changes) ("what is he so afraid of? let's see a ghost next to him"), the rest from [a program](changes.ts) that changes one thing in a recipe |
| 8,540 | new scenes, put together from the parts of the examples |
| 2,090 | the same wishes and changes in [Romanian, German, French, Spanish and Italian](languages) |
| 1,191 | the shape library, translated into words |

**The next lessons are about remarks.** People don't only give orders ("remove the hat"). They say "he looks sad today", "mine has a green
roof", or "the wind blew her hat away", and expect to be understood. The first model wasn't good at that, because it had only seen orders. So
[a program](remarks.ts) says 12,000 changes in the way people talk about things, and there are [355 natural ones](changes/3.txt), such as "she turns 90
this year" about a grandmother under a golden 80. Two short lessons follow, with 17,238 and 8,339 pairs. More than a third of them have nothing to do
with changes, so that the model doesn't forget the rest.

**Who wrote the examples?** A large language model, the coding assistant that this project was built with. It wrote each
example, drew it with the real code, looked at the picture, and changed what couldn't be recognized. So this is a small model
that learned from a large one. That is called distillation.

These stay out, to test it honestly:

- the [100 prompts of the final test](../eval/README.md), and everything that comes near them. A program takes them out and only says how
  many there were
- [40 open wishes](../eval/prompts/wild.json), written before the examples
- [34 things](../eval/prompts/new.json), picked by chance, also as a part of any scene
- [160 examples](checks.json) that show how well it does during the training

## Train it

Needs a Mac with an Apple chip.

```sh
uv sync --group judge --group train
cd web && npm run library && npm run training-data && cd ..
uv run --group train python -m mlx_lm lora --config training/config.yaml   # 2 to 3 hours

# the two lessons about remarks, 85 minutes together
cd web && CHANGES=12000 npm run training-data -- --more && CHANGES=6000 npm run training-data -- --natural && cd ..
uv run --group train python -m mlx_lm lora --config training/config-more.yaml --resume-adapter-file work/training/adapter/adapters.safetensors
uv run --group train python -m mlx_lm lora --config training/config-natural.yaml --resume-adapter-file work/training/talk/adapters.safetensors
uv run --group train python training/average.py work/training/adapter work/training/remarks 0.7 work/training/both

PYTHONPATH=python uv run python training/checkup.py work/training/both # how good is it? 2 minutes
uv run python training/to_browser.py work/training/both work/browser/model
```

If the language gets new words, the model has never seen them. Put them on the list in [its grammar](../web/src/kits/grammar.ts) until you
train again, and it will only use them if they are in the sky already.

What I found out on the way:

- **Whole layers learn it**, not just a small addition (LoRA). The upper 14 of 28 layers are as good as all of them, in 60% of the time.
- **Once is enough.** When it saw the same examples a second time, it learned them by heart and drew new wishes worse: CLIP recognized 27%
  of 160 new drawings after 600 steps, 36% after 1,200, and 32% after 1,500, when the second round had begun.
- **A larger model wasn't worth it.** Qwen3-1.7B learned for a whole night ([its settings](config-large.yaml)) and its error on new examples is
  lower (1.07 instead of 1.17). But on the real page, with the second look, both are equally good: CLIP recognizes 28 of 40 open
  wishes with the small one and 27 with the large one, and 15 and 13 of 34 unknown things. So visitors download 335 MB and not 968.
- **Exact numbers didn't help.** The model computes with 16 bits, so most small learning steps are rounded away: 54% at the highest
  learning rate, 97% at the end. That looked like a serious flaw, so I trained again with an exact copy of the weights in 32 bits
  ([`train.py`](train.py)). It made no difference: CLIP likes the drawings of 977 new wishes equally well (+0.0007 ± 0.0018).
- **Learning from its own taste didn't work.** Of eight tries for the same wish, the best one is much better than the first (CLIP: 0.249
  instead of 0.204). So the model practiced on 777 wishes and learned to prefer its better drawings ([`practice.py`](practice.py),
  [`prefer.py`](prefer.py)). It learned that perfectly, and got worse: on 360 other wishes its answers became twice as long, and with a
  rule against that, half as long and mostly nonsense. What does work is to make the tries when somebody asks, and to look at them. That is
  [the second look](#the-second-look).
- **An average of two models was better than both.** After the lessons about remarks the model understood them much better, but it also began to take a
  few new wishes for remarks. 70% of the new model and 30% of the old one keep the best of both.
- **At some point more examples don't help.** 411 more [remarks](changes/4.txt), about the shapes that people type most, changed nothing: 55 of 76 instead of
  58, which is chance. So the published model is the one before that. If you train today, they are in the last lesson too.
- **The lessons helped more than a rule.** If somebody says "he", "her hat" or "too big", that is about what is in the sky. A
  [rule](../web/src/match/change.ts) knows that, and then the grammar lets the answer only begin with "now". It is nearly never wrong: of 31,887 new
  wishes it takes 34 for a remark. But most of the progress came from the training. Of [76 remarks](../eval/prompts/talk-more.json), this many were understood:

  | | Without the rule | With the rule |
  | --- | ---: | ---: |
  | Before the lessons about remarks | 35 | 44 |
  | After them | 57 | 58 |

## In the browser

[WebLLM](https://github.com/mlc-ai/web-llm) runs it on the visitor's graphics card. It needs its own file format, with 4 bits per number.
[`to_browser.py`](to_browser.py) writes that directly. I checked it with the original model: 99.6% of the numbers are the same as in the
file that the makers of WebLLM publish, and the rounding errors are equally large.

A [grammar](../web/src/kits/grammar.ts), made from the same tables that read the recipes, only lets the model write what can be drawn.

## The second look

The drones fly the first idea at once. While they are on their way, the model writes two to seven more, and a small vision model
([TinyCLIP](https://github.com/wkcn/TinyCLIP), 117 MB) looks at a picture of each, and of the closest shape in the library. If one fits the
wish clearly better, the drones change into it. The library is a good candidate for rare things: of 34 that the model had never seen, the judge
recognized 21 when the model was alone, 21 when the library was alone, and 26 when the best of both was shown. In the
[final test](../README.md#how-good-is-the-ai) it changed 56 of 100 shows. The judge recognized 25 more shapes after that, and 1 less.

How much better is "clearly"? I compared it with the judge, a vision model that is 90 times larger, on 379 pictures: from a
difference of 0.03 on, the judge finds the preferred picture better 6 to 20 times as often as worse.

## Use it

```sh
PYTHONPATH=python uv run python -m skyprompt.live
```
