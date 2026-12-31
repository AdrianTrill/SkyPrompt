# How the small model describes a shape

The model answers with one sentence that says how the thing looks, and then with a recipe. The recipe is written in short
phrases, the way people describe things. The code in [`web/src/kits`](../web/src/kits) draws it with 2,000 drones.

```
a turtle with a palm tree on its back | turtle carrying an island
> a big green turtle with a round brown shell carries a small palm tree on its back
animal, walking, huge green body, tiny legs, short neck, brown shell
carrying small tree, green palm crown
```

1. What somebody types, and with `|` other ways to say the same.
2. After `>` one sentence with 8 to 24 words: what one sees, with its most important parts and colors.
3. The recipe. The first line is the main thing. Every other line adds a thing, and starts with a word that says where.

An empty line ends an example. `#` starts a comment.

## A thing

A thing is a kind and then phrases with commas between them. A phrase ends with the part that it is about. The words before
it say how that part looks. What is normal is left out: nobody says "medium".

| Kind | What it draws |
| --- | --- |
| `object` | anything at all, built from simple forms. Most things are objects |
| `animal` | animals on four legs, from the side, looking right |
| `cub` | an animal that sits upright and looks at you, like a teddy bear. Good for cute animals, and for animals that act like people |
| `biped` | dinosaurs and kangaroos |
| `bird` | birds that stand or swim, from the side |
| `flyer` | whoever spreads its wings towards you: flying birds, bats, butterflies, bees, dragons, angels |
| `fish`, `octopus`, `bug` | fish, whales and sharks; animals with tentacles; insects, spiders and crabs from above |
| `person`, `face` | people from the front; faces and emojis |
| `car`, `train`, `bike`, `ship`, `plane`, `rocket` | vehicles |
| `building`, `tree`, `flower`, `flag` | what the names say |
| `red text HELLO` | letters. Only capital letters, digits and `! ? & - ' . : +`, at most 24. The words break into lines by themselves |
| `the cat` | a shape of the library, by its name. It can be followed by a color and a pose: `the cat, black, running` |

### Phrases for every kind

- `wearing [COLOR] HAT`: crown, top hat, party hat, santa hat, wizard hat, witch hat, cowboy hat, chef hat, graduation cap,
  helmet, beanie, pirate hat, flower crown, baseball cap, sombrero, turban, beret, viking helmet, devil horns, nemes (of a pharaoh), roman helmet, straw hat, headscarf, fur hat,
  headphones, halo, sunglasses
- `holding [COLOR] THING`: balloon, balloons, umbrella, sword, flag, flower, bouquet, wand, staff, trident, spear, fishing rod,
  ice cream, torch, lantern, axe, hammer, book, gift, heart, star, carrot, shield, bow, microphone, ball, spoon, frying pan,
  cup, key, lollipop, brush, camera, laptop, pizza, fish, bone, banana, candle, guitar, trumpet, violin, racket, magnifying
  glass, broom, snowflake, scythe, kite, barbell, banner. Also any form of the object kit (`holding small red box`) and `holding the cat`
- `breathing fire`, `breathing blue fire`
- `facing left` (without it everything looks right), `tilted left`, `tilted right`, `lying`, `upside-down`

### object

The first phrase is the main part. Every other part is attached to it, or with `of` to another part.

`object, wide brown box, brown dome top, gold band top, small gold block front`

A phrase can have: how many (`two` to `twelve`), a size (`tiny small big huge`), a shape (`wide narrow tall low flat long
short thin thick`), a color or two, **the form**, a state (`lying upside-down spinning swinging glowing floating tilted left`),
where it is (`top bottom left right sides front back inside around`), where exactly (`upper lower left right`), and
`of FORM` if it belongs to another part.

- `front` is on it, `sides` is left and right, `around` is several of them all around, `inside` is in something hollow.
- Sizes compare a part with what it is attached to. Without a word it is about half as large.
- With `of`, everything belongs to that part: `two white triangle bottom of oval upside-down`. What stands on the `left` is mirrored.
- `tall narrow` is slim. `long` makes the longer side longer, whichever that is.

**Forms:** box (wide), block (square), pillow, triangle, roof, wedge, kite, gem, hexagon, dome, bowl, bucket, lampshade,
barrel, bell, hourglass, drop, egg, heart, moon, leaf, bolt, plus, arrow, shield, crown, mountain, hill, rock, bottle, vase,
jar, pot, mug, glass, goblet, can, funnel, jug, shirt, trousers, dress, boot, shoe, sock, hat, tie, ribbon, glove, toast, loaf,
tooth, fin, blade, sail, hull, pear, gourd (like a guitar), fan, tent, canopy (of an umbrella), magnet, scarf, chair, axe,
puzzle, sword, ladder, ball, disc, oval, plate, pole, bar, cone, star, cloud, flame, ring, hoop, frame, arch, spiral, spring,
gear, wheel, propeller, chain, bone, skull, eye, lips, paper, envelope, book, spoon, fork, knife, anchor, hook, horn, comb,
rope, curve, rainbow, mushroom, cactus, hand, fist, thumb (up), firework, shell, scissors, wing, text (`white text STOP front`), and everything in the
two lists above, such as `red umbrella`, `guitar` or `santa hat top`. `the cat top` puts a shape of the library there.

**Details** know where they belong, so the place can be left out: legs, feet, wheels, handle, spout, lid, stem, screen,
buttons, keys, dots, stripes, bars (upright stripes), strings, grid, band, windows, door, label, clock, eyes, smile, frown,
teeth, steam, smoke, flames, sparks, rays, bubbles, drops, water, snow, antenna, horns, ears, arms, tail, wings, spikes, leaves,
petals, hair, fringe, strap, roots, zigzag, icing, sprinkles

### The other kinds

Words in brackets are choices, and all of them can be left out.

- **animal** `standing walking running jumping sitting lying sleeping rearing grazing howling`; [short long] [slim stout huge]
  COLOR **body**; COLOR **stripes**, **spots**, **patches**, **pompoms**, **eye mask** or **back stripe**; **wool**; [tiny short long towering] [thin thick massive] **legs**;
  [no short long endless] [level raised upright] [thin thick massive] **neck**; COLOR [horse lion shaggy] **mane**; COLOR **neck frill**; [tiny small big huge]
  **head**; [flat short long endless] [thin broad massive] [straight drooping] **snout**; COLOR **muzzle**; [pointed round floppy
  long big small no] **ears**; COLOR [cow goat ram unicorn rhino spear] **horns**; COLOR **antlers**, **boar tusks**; **trunk**; **hump**, **two
  humps**; COLOR **shell**, **spikes**, **plates**, **wings**, **eagle head**, **bristles**; **open jaws**, **human body**; [thin bushy plumed flowing curly
  tufted stubby raised long flat ringed no] **tail**; COLOR **eyes** or **tusks**
- **cub** `sitting waving hugging standing cheering crouching`; COLOR **body**; COLOR **belly**, **patches** or **stripes**; [small big] [flat
  tall] **head**; [round pointed long big floppy small side no] **ears**; [dot pig big beak no] **nose**; [thin bushy curled] **tail**;
  [happy sad angry sleepy surprised] **face**; COLOR **eyes**
- **biped** [short long] [slim stout] [level upright] COLOR **body**; COLOR **belly**; [short long] [thin thick] **legs**; [tiny long]
  **arms**; [short long] **neck**; [small big] **head**; [short long] [thin broad] **snout**; [open closed] **mouth**; [short long]
  [raised hanging] **tail**; **spikes**, **sail**, **pouch**, **crest**, **ears**
- **bird** `swimming`; [short long] [slim stout] [level upright] COLOR **body**; COLOR **belly**; COLOR **wings**; [no short long
  endless] [thin thick] **neck**; [tiny small big] **head**; [short long endless] COLOR [pointed hooked straight flat huge pouch
  curved] **beak**; [comb plume tuft] **crest**; [short long fan rooster forked no] **tail**; [no short long] **legs**
- **flyer** [thin slim stout fat] [short long endless] COLOR **body**; [short wide huge] COLOR [feather bat dragon butterfly moth bee
  dragonfly angel] **wings**; COLOR **stripes** or **spots**; [small big huge] **head**; [beak bird ears horns feelers no] **face**; [fan
  long spade forked no] **tail**; COLOR **markings**
- **fish** `jumping`; [short long] [slim tall] COLOR **body**; COLOR **stripes**, **belly** or **spots**; [forked fan whale round]
  **tail**; COLOR [shark long spiky no] **fins**; [sword bottle horn hammer] **nose**; **spout**, **bubbles**, **lantern**, **water**
- **bug** [wide round oval jointed slim plump long] COLOR **body**; [no six eight ten] [short long] COLOR **legs**; [crab small]
  **claws**; [no long] **feelers**; **sting**; **fan tail**; COLOR **spots**, **stripes** or **split wings**
- **octopus** `bell` (jellyfish), `arrow` (squid); [narrow wide] [flat tall] COLOR **head**; [four six ten] [short long] [thin thick]
  [hanging spread] [straight curled] COLOR **arms**; [big small no] COLOR **eyes**
- **person** poses: `waving dancing running jumping sitting meditating kicking cheering walking bowing heroic swimming reaching
  kneeling lying flying pointing thinking climbing punching praying lifting riding pushing saluting hugging
  pirouetting`; faces: `smiling sad
  angry surprised laughing crying loving asleep tired masked skull clown zombie ghost cyclops bull vampire`; builds: `child slim strong fat tall dwarf
  giant`, `bald`; COLOR **dress**, **gown** (to the floor), **suit**, **robe**, **armor**, **coat**, **spacesuit**, **kimono**, **shirt**,
  **apron**, **tutu**, **cape**, **shorts**, **skirt**, **fish tail**, **bandages**, **fur**, **smoke tail**, **vampire cape**, **boxing gloves**; **bones** (skeleton); COLOR [angel bat butterfly dragon] **wings**; COLOR **trousers**, **shoes**; [short long curly bun
  ponytail afro snake] COLOR **hair**; [long] COLOR **beard**; COLOR **skin**
- **face** [narrow wide] COLOR **face**; COLOR [cat bear bunny dog mouse pig horse fox elephant] **ears**; [dot big happy sleepy winking
  heart star angry crossed wide sun] **eyes**; [dot pig big long triangle muzzle trunk] **nose**; [smiling grinning sad open flat tongue cat
  beak kissing teeth zigzag no] **mouth**; **tears**, **blush**, **whiskers**, **horns**, **glasses**, **mustache**, **halo**, **teardrop**,
  **antlers**, **sweat**, **hearts**, **fire**; COLOR **mane**, **patches** or **stripes**
- **car** `sedan sports race convertible hatch suv van bus pickup truck limo vintage buggy`; COLOR **body**; COLOR **windows**; [small big
  huge] **wheels**; COLOR **siren**, **sign**, **ladder**, **stripe**, **luggage**, **cross**, **mixer**, **ice cream cone**, **dump bed**, **tank**, **crane**,
  **logs**, **cargo bed**, **wing**, **upper deck**, **tree**, **surfboard**, **trailer**
- **train** `steam bullet tram`; COLOR **body**; COLOR **trim**; [no two three] **wagons**. **bike** `bicycle motorcycle moped unicycle trike`; COLOR
  **frame**; COLOR **wheels**; COLOR **seat**; **basket**
- **ship** `sail junk viking steam cruise cargo tug yacht speed sub carrier row gondola`; [short long] COLOR **hull**; COLOR **sails**; [one two
  three four] **masts**; **skull**, **cannons**; COLOR **flags**
- **plane** `jet prop fighter glider biplane shuttle`; [short long] COLOR **body**; [short long] [narrow broad] [straight swept] COLOR
  **wings**; [no two four] **engines**. **rocket** `rocket capsule saucer satellite station`; [slim stout] [short tall] COLOR **body**; COLOR
  **nose**; [no long] **flame**; **two boosters**
- **building** one phrase per **block**: `[top left right] [narrow wide huge] [low tall towering] COLOR [gable flat hip cone dome onion
  spire crenel steps pagoda] block`. The first one is the middle. Then COLOR **roof**, [no] COLOR **windows**, [no wide] COLOR **door**,
  **chimney**, **cross**, **moon**, **star**, **flag**, **clock**, **bell**, **columns**, **awning**, **rotor**
- **tree** [narrow wide] [flat tall] COLOR [round pine palm willow bare pillar cloud umbrella heart bush] **crown**; [short tall] [thin
  thick] **trunk**; COLOR **fruit** or **blossom**; **snow**, **lights**, **swing**, **nest**, **tree house**, **island**
- **flower** `cup bell spiral puff spike`; [four five six twelve eighteen] [short long] [narrow wide] COLOR **petals**; [two three]
  **layers**; [small big huge] COLOR **center**; [no short long] **stem**; [long pad no] **leaves**
- **flag** `red white blue stripes`, `blue yellow red stripes down`, `blue yellow cross`, `red cloth`, and one sign: `white star`,
  `disc`, `stars`, `moon`, `sun`, `leaf`, `triangle`, `ring`, `plus`

**Colors:** red, crimson, orange, amber, yellow, gold, lime, green, forest, olive, mint, teal, cyan, sky, blue, navy, indigo, purple,
violet, lilac, magenta, pink, rose, peach, skin, tan, brown, rust, cream, white, silver, grey, black. Drones can't shine black: it
becomes a dim blue. So black is fine for one part, but never for everything.

## A scene

Every line after the first one adds a thing. It starts with a word, then perhaps how many, then perhaps a size, then the thing.

| Word | Where it is | Usual size, compared with the first thing |
| --- | --- | --- |
| `on`, `in` | the first thing stands on it, or sits in it | larger. `on small …` makes it smaller |
| `right`, `left` | next to it, on the same ground | the same |
| `close` | on the right and touching: people who hug or kiss | the same |
| `leash` | on the right, with a leash from hand to neck | 0.6 |
| `above`, `below` | floating over or under it. `above left` and `above right` are in the corners | 0.6 |
| `top` | on top of it, touching it | 0.6 |
| `behind` | behind it, and visible around it | 1.5 |
| `front` | in front of its lower part | 0.45 |
| `carrying` | on its back or head | 0.5 |
| `around` | six of them, or as many as you say, all around | 0.26 |

Sizes are `tiny` (0.4 times the usual size), `small` (0.65), `big` (1.4) and `huge` (2). `below sea`, `below grass`, `below sand`,
`below snow`, `below road` and `below floor` draw the ground under everything. Things to stand on or sit in have short names:
`on skateboard, surfboard, skis, snowboard, sled, cloud, moon, swing, rocket, ball, magic carpet, broom, lawn mower, wave, iceberg`
and `in hot air balloon, bathtub, teacup, boat, shopping cart, box, bucket`.

```
a wizard fighting a dragon | wizard vs dragon
> an angry wizard with a long white beard raises his staff against a green dragon with red wings
person, reaching angry, purple robe, long white beard, wearing purple wizard hat, holding staff
right big the dragon, facing left

a man proposing to his girlfriend | will you marry me
> a man in a dark suit kneels and holds up a ring, a surprised woman in red stands in front of him, a heart floats above
person, kneeling smiling, black suit, holding gold ring
right person, surprised, red dress, long yellow hair, facing left
above small object, red heart

a dinosaur in the city
> a green dinosaur with an open mouth walks in front of tall blue and purple buildings with yellow windows
biped, long green body, lime belly, open mouth
behind building, narrow towering sky block, left tall indigo block, right tall purple block, yellow windows
```

## What makes a good example

Strangers have two seconds. They see bright dots on black, from far away, without the text.

1. **The outline decides.** Choose the main form so that its outline alone gives the thing away. Turn the thing to the side that
   everybody knows.
2. **Few, large parts.** 3 to 8 phrases for a thing, and up to 4 things in a scene. Small parts get too few drones, and look like
   dirt. Leave out what nobody would miss.
3. **Exaggerate what is typical:** a rabbit has huge ears, a mouse has big ones, an anteater has an endless snout.
4. **Neighbours need different colors.** A red part on a red body disappears. Use the colors that people expect, and bright ones.
5. **A scene has one main thing.** Say with sizes what is large and what is small. Who talks to whom looks at the other one:
   `facing left` for the right one.
6. **An idea needs a picture.** "Love" is a couple under a heart, "good luck" is a four-leaf clover, "time flies" is a clock with
   wings. If the words themselves are the wish ("happy birthday"), write them, and add one picture.
7. **Say it the way people type:** short, often without an article, sometimes a whole sentence. Different examples should differ in
   kind, not only in color.
8. No brands and logos, no characters from films, games or books, no real living people. Nothing sexual, hateful or bloody.

## Check it, and look at it

```sh
node --no-warnings --experimental-transform-types training/check.ts training/data/food.txt        # everything
node --no-warnings --experimental-transform-types training/check.ts training/data/food.txt 40 80  # draws only examples 40 to 80
```

It says what is wrong and in which line, and draws contact sheets to `work/data/food-1.jpg` and so on, as the audience sees them.
