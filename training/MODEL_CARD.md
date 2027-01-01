---
license: apache-2.0
base_model: Qwen/Qwen3-0.6B
pipeline_tag: text-generation
library_name: web-llm
language: [en, ro, de, fr, es, it]
tags: [webllm, webgpu, mlc, drawing, drones]
---

# SkyPrompt 0.6B

A small model that designs shapes for a drone show. Somebody types "a pirate feeding his parrot", it says in one sentence what it
has in mind, and then it writes a recipe of a few phrases. [SkyPrompt](https://adriantrill.github.io/SkyPrompt/) draws the recipe with
2,000 simulated drones in the night sky, right in the browser.

```
a pirate feeding his parrot

a pirate with a black hat holds a silver spoon next to a red parrot on a wooden stick
person, reaching smiling, red coat, brown trousers, short black beard, wearing pirate hat, holding silver spoon
right small the parrot, facing left
below big object, long thick brown pole
```

It can also change what is there. The question then says what is in the sky:

```
somebody turned him into a frog
before: a wizard with a staff
person, standing smiling, purple robe, long white beard, wearing purple wizard hat, holding staff

now he is a frog instead of the wizard
the frog, wearing purple wizard hat, holding staff
```

- **Base:** [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B), Apache 2.0. The upper 14 of its 28 layers were trained.
- **Format:** 4 bits per number, for [WebLLM](https://github.com/mlc-ai/web-llm) and WebGPU with `shader-f16`. 335 MB. `model.wasm` is the
  program that [MLC publishes](https://github.com/mlc-ai/binary-mlc-llm-libs) for Qwen3-0.6B, unchanged.
- **Training:** about 40,000 questions and answers in two hours on a MacBook with an M4, and then 25,000 more in 85 minutes, mostly about
  remarks such as "he looks sad today". They are made from 6,456 examples that a large language model wrote and checked by looking at the
  drawings. The examples, the language and the code are in the
  [repository](https://github.com/AdrianTrill/SkyPrompt/tree/main/training).
- **How good it is:** an independent vision model saw only the drones and recognized 88 of 100 new wishes, with 10 to choose from. That is with
  SkyPrompt's second look, where a small vision model picks the best of several tries. The first try alone reaches 64, and the base model
  without this training 2. Of 24 remarks about what is in the sky, it understood 18. [How that was measured](https://github.com/AdrianTrill/SkyPrompt#how-good-is-the-ai)

It only knows this one language of recipes, so it is of no use for anything else. It is good at who does what, with what, and where. It
often gets wrong what a rare thing looks like. The page refuses sexual and hateful wishes before they reach the model; the model itself
has no such filter.
