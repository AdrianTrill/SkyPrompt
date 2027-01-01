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
| 5. Kits | No language model. Kits know how things are built, and a recipe of about 60 tokens says which one and how | 20 of 20 | 93% | [see](designs-5.jpg) |

The designs of stage 1 were judged afterwards, on today's page. One of them, the cupcake, was not a valid shape, which
counts as not recognized. With 20 prompts, a few points more or less are chance.

Stage 4 still made some shapes worse: the cupcake's clear match fell from 100% to 1%. But the motorcycle rose
from 2% to 99%, the fox in its balloon from 5% to 100%, and the astronaut from 15% to 73%.

In stage 5 the cupcake is just a cupcake: the library knows no rocket engines, and the page says so. The judge still picked
it, because nothing else on its list looked like one, but the clear match was 0%.

**Stage 5 is not a fair race.** The library was written with these 20 prompts in view. The wind turbine, for example, is
there because it was missing here. So this only shows that kits can build such things well. The fair test was done at the
end, with [100 other prompts](../../README.md#how-good-is-the-ai) that nobody had looked at.

## The drawings

![Fourteen shapes, before and after](redrawn.jpg)

*Photos of both versions of the page. The recipes are the same, except for the eagle, the football and the skull.*

Photos of real drone shows have one thing in common: they are drawn with lines. So the core now sets the lights like that. The
edge of every part is bright and its inside softer, a dark gap follows whatever passes in front of something else, and black
means that a light is off. Animals, people, birds and flowers were drawn again as smooth outlines that lie on top of each other
like cut paper, which also puts all 2,000 drones where the audience can see them.

**The judge doesn't care.** It saw photos of both pages for 73 everyday things from the library, picked by chance. It recognized
64 before and 68 after, and the clear match stayed the same (53% and 54%). So this step is for people: they see faces now, and
which leg is in front.

## One by one

![Fourteen shapes, before and after](one-by-one.jpg)

*Photos of both versions of the page, on the same day.*

Nice light doesn't help if a gorilla looks like a teddy bear. So the things that were drawn by hand were checked again, in two rounds.

1. About 70 were drawn again because their recipes left out what makes them special, or because the judge didn't recognize them. The kits
   learned what was missing: wool, pompoms and eye masks for animals, stripes on legs and necks, open jaws, a head with one eye or with
   snakes. That helps every scene with such an animal too, 2,750 shapes in all.
2. Then all of them, nearly 1,200, were looked at on large sheets, and 16 more were drawn again. This also found a mistake
   from the first round, which no number had shown: everybody in a hot air balloon had their head hidden behind it. Now a
   [test](../../web/tests/recipe.test.ts) checks that.

**This time the judge agrees.** Of 59 things from the first round, which it saw before and after, it recognized 50 before and all 59 after, and the clear
match rose from 43% to 94%. They were picked because they were likely to be weak, and five of them were drawn once more after its
first verdict. On 73 everyday things picked by chance, most of them unchanged, it recognized 68 both times, with a clear match of 54%
and 56%. Of the 16 from the second round it recognizes 15. It takes the robot vacuum for an octopus.

## A small model of our own

![A barber with a red balloon, a butler and a dentist, designed by the small model](small-model-1.jpg)

*"A barber with a red balloon", "a butler carrying a cake" and "a skiing dentist": wishes that the library doesn't know,
designed in about 2 seconds by a model with 0.6 billion numbers on a MacBook. The cake and the skis got lost.*

That was its first version. Then its language got words instead of numbers ("short thick legs"), it learned from 6,456 examples instead
of the library alone, it learned to change what is in the sky, and it got a second look at its own drawings. In the final test,
the judge recognized 82 of 100 wishes that were new to it.

[How it learned](../../training/README.md)

## Understanding what people say

![Six remarks about something in the sky, and what they led to before and now](remarks.jpg)

*Real answers on the page. The first row is in the sky, then somebody types the words at the top. These remarks were used for tuning.*

People don't only give orders. "He looks sad today" is about the wizard, but the model drew something new, because it had only learned
orders such as "remove the hat". So it got two more lessons, with thousands of remarks in the way people talk. Of 24 remarks that were kept for
testing, it understood 10 before and 18 after.

In the final test this version reaches 78 of 100, and the one before 82. The difference can easily be chance, and so can both numbers be a few
points off.

## Bodies with depth

![Seven shapes from the front and seven from the side, before and after](depth.jpg)

*Photos of both versions of the page, from the same places. From far to the side one can still see how it is made: the eyes of the owl float in
front of its face.*

Until now nearly everything was a flat drawing in the sky. Whoever rode along with a drone saw a wall of lights. Three things changed:

1. **Every drawing bulges,** like a balloon cut in half. It is built up from the back to the front, and each part rests on the ones behind
   it: an eye lies on the cheek, and an arm that waves passes in front of the whole chest. Every drone moves along the line on which the
   audience sees it, so the outlines stay where they were. A lamp at the upper left makes the roundness visible. Where there is
   no room for a body, it gets flatter: of 300 shapes picked by chance, 273 have all of their depth, and 294 more than half of it.
   [The code](../../core/src/relief.cpp)
2. **Animals look at you.** From the side, a cat of 2,000 lights has one eye and a tail. From the front it has a face. So whoever stands or
   sits turns around now, unless the neck, the hump or somebody on their back needs the side.
3. **The AI is the director, and the library has the actors.** The small model knows that a lion can read a newspaper, but it forgot the mane. Now
   the lion of the library plays the part, in the pose and with the props that the model thought of.

**The judge found mistakes again.** It had recognized the old hedgehog, and took the new one for a tiger, because from the front its spikes look
like a mane. So the hedgehog is seen from the side again, and so are the badger, the bison, the corgi and the rhino. It took the wolf for
a black panther and the husky for a cat, so dogs, wolves and bears got snouts that stick out.

**For known things, the judge sees no difference.** Of 73 everyday things it recognizes 67, and 69 before, with a clear match of 64% and 63%. Of 60 animals picked
by chance it recognizes 48, and 51 before, with a clear match of 64% and 58%. All of this can be chance. So like the lights, this step is for
people: they can walk around things now, and look a cat in the eyes.

**But new wishes work better.** In the final test, the page with the same AI reaches [88 of 100](../../README.md#how-good-is-the-ai) now, and 78 before. Most of that comes
from the second look: the AI chooses better between its own ideas, probably because it can see what they are.

## What did not help

- **More rounds of fixes.** A model that can't see pictures always finds something to change. On 20 good designs, the
  clear match fell from 92% to 69% after one round and to 62% after two. So it now gets one round, after a quick first
  try.
- **Thinking longer from the start.** With three designs per prompt, a quick design followed by a second look reached 83%,
  a slow and careful first design 80%. The quick one also lets the drones take off about 10 seconds earlier.

- **More training.** Exact numbers, a larger model, and learning from its own best drawings: all three are described in
  [`training`](../../training/README.md#train-it), and none made the small model better.

## More from the days of the language model

![An octopus playing the drums](octopus.jpg)

*"An octopus playing the drums", designed by DeepSeek V4.1 Flash in half a minute.*

![First tries and fixed versions of six shapes](before-after.jpg)
