# How it got better

Every picture here is the original from its stage, not made again later. Each milestone adds its stage, so save pictures
before you change the core: old designs look different on a new one.

## The sky

![The heart and the motorcycle in four stages](sky.jpg)

## The shapes

In stages 1 to 4 a large language model (DeepSeek V4.1 Flash) wrote every part of a shape with all its coordinates. In
stage 5, kits know how things are built, and a short recipe says which kit to use and how.

Seven of the 20 development prompts. The table below links to all 20 at every stage, so that nothing is hidden.

![Seven prompts in five stages](designs.jpg)

An independent judge, Qwen3-VL-8B, sees only the drones. It picks the right prompt out of 10, and says how sure it is that
the picture clearly shows the prompt.

| Stage | What changed | Recognized | Clear match | All 20 |
| --- | --- | ---: | ---: | --- |
| 1. First designs | Short instructions and two worked examples | 18 of 20 | 63% | [see](designs-1.jpg) |
| 2. Better instructions | Best view, proportions, connected parts, details larger than in reality | 19 of 20 | 69% | [see](designs-2.jpg) |
| 3. Exact outlines | Outlines as flat panels with smooth curves, round ends, five worked examples | 20 of 20 | 75% | [see](designs-3.jpg) |
| 4. A second look | Copies and wheels fixed in the core. The model sees its result, thinks and fixes it once | 19 of 20 | 88% | [see](designs-4.jpg) |

The designs of stage 1 were judged afterwards, on today's page. One of them, the cupcake, was not a valid shape, which
counts as not recognized. With 20 prompts, a few points more or less are chance.

The last step still makes some shapes worse: the cupcake's clear match fell from 100% to 1%. But the motorcycle rose
from 2% to 99%, the fox in its balloon from 5% to 100%, and the astronaut from 15% to 73%.

### What did not help

- **More rounds of fixes.** A model that can't see pictures always finds something to change. On 20 good designs, the
  clear match fell from 92% to 69% after one round and to 62% after two. So it now gets one round, after a quick first
  try.
- **Thinking longer from the start.** With three designs per prompt, a quick design followed by a second look reached 83%,
  a slow and careful first design 80%. The quick one also lets the drones take off about 10 seconds earlier.

## More from the days of the language model

![An octopus playing the drums](octopus.jpg)

*"An octopus playing the drums", designed by DeepSeek V4.1 Flash in half a minute.*

![First tries and fixed versions of six shapes](before-after.jpg)
