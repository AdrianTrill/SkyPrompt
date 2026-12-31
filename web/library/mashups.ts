// Odd combinations for the library: every rider gets a few hats, rides and things to hold. The choice looks random,
// but it is the same every time.
import { inRide, onRide, withOption } from '../src/kits/variants.ts';
import type { Entry } from './read.ts';

const words = (list: string) => list.split(',').map((word) => word.trim());

const RIDERS = words(`cat, dog, fox, bear, rabbit, mouse, pig, elephant, lion, tiger, panda, koala, teddy bear, wolf, unicorn, cow, sheep, goat,
  deer, giraffe, hippo, rhino, squirrel, hedgehog, turtle, crocodile, tyrannosaurus, dragon=four-legged dragon, triceratops, frog, owl, chick, rubber duck,
  rooster, flamingo, parrot, octopus, crab, snail, robot, snowman, skeleton, astronaut, pirate, knight, wizard, witch, santa claus, clown, cowboy,
  princess, king, ninja, viking, vampire, alien, monster, sloth, hamster, llama, polar bear, seal, bee, ladybug, zombie, baby dinosaur,
  penguin, monkey, superhero, caveman, camel, peacock`);

const HATS = words(`crown, top hat, party hat, santa hat, wizard hat, witch hat, cowboy hat, chef hat, graduation cap, beanie, pirate hat, flower crown, baseball cap, sombrero, headphones, halo, sunglasses, helmet`);
const PROPS = words(`balloon, balloons, umbrella, sword, flag, flower, bouquet, wand, trident, fishing rod, ice cream, torch, lantern, book, gift, heart, star, lollipop, camera, laptop, pizza, cup, racket, magnifying glass, trumpet, violin, key, candle`);
/** What to ride, how it is called, and whether one sits on it. */
const ON: readonly (readonly [ride: string, phrase: string, sits: boolean])[] = [
  ['skateboard', 'on a skateboard', false], ['surfboard', 'on a surfboard', false], ['skis', 'on skis', false], ['snowboard', 'on a snowboard', false],
  ['sled', 'on a sled', true], ['cloud', 'on a cloud', true], ['moon', 'on the moon', true], ['swing', 'on a swing', true], ['rocket', 'riding a rocket', true],
  ['ball', 'on a ball', false], ['magic carpet', 'on a magic carpet', true], ['broom', 'on a broom', true], ['lawn mower', 'on a lawn mower', true],
  ['iceberg', 'on an iceberg', false], ['cycle style bicycle color cyan', 'on a bicycle', true], ['cycle style motorcycle color red', 'on a motorcycle', true],
  ['cycle style unicycle color magenta', 'on a unicycle', true], ['cycle style moped color mint', 'on a scooter', true],
]; // prettier-ignore
const IN = words(`hot air balloon, bathtub, teacup, boat, shopping cart, box, bucket`);

/** Always the same numbers between 0 and 1. */
function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deals out a list in random order, and starts again when it is used up, so that everything is used equally often. */
function dealer<T>(list: readonly T[], roll: () => number): (count: number) => T[] {
  let left: T[] = [];
  return (count) => {
    const hand: T[] = [];
    while (hand.length < count) {
      if (left.length === 0) left = list.map((item) => [roll(), item] as const).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
      const next = left.pop()!;
      if (hand.includes(next)) left.unshift(next);
      else hand.push(next);
    }
    return hand;
  };
}

const article = (word: string) => (/^(sunglasses|headphones|balloons)$/.test(word) ? word : `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`);

export function mashups(entries: readonly Entry[]): Entry[] {
  const found = new Map(entries.map((entry) => [entry.names[0]!, entry]));
  const taken = new Set(entries.flatMap((entry) => entry.names));
  const roll = dice(2000);
  const [hats, props, on, inside] = [dealer(HATS, roll), dealer(PROPS, roll), dealer(ON, roll), dealer(IN, roll)];
  const all = RIDERS.flatMap((rider) => {
    // "dragon=four-legged dragon": the one that can stand on a skateboard.
    const [name, called = name] = rider.split('=') as [string, string?];
    const entry = found.get(called);
    if (!entry) throw new Error(`the library has no "${called}" to put on a skateboard`);
    // Whoever has a hat already, like the wizard, keeps it and gets something else. The first block is the rider itself.
    const [bare, ...rest] = entry.recipe.split(/;(?=wears |holds |with |on |in )/);
    const dressed = rest.filter((block) => block.startsWith('wears '));
    const plain = [bare!, ...dressed].join(';');
    const make = (names: string[], recipe: string): Entry => ({ names: [...new Set(names)], category: 'Odd combinations', recipe });
    return [
      ...(dressed.length > 0 ? [] : hats(5).map((hat) => make([`${name} with ${article(hat)}`, `${name} wearing ${article(hat)}`], `${plain};wears ${hat}`))),
      ...props(4).map((prop) => make([`${name} with ${article(prop)}`, `${name} holding ${article(prop)}`], `${bare!.startsWith('person') ? [withOption(bare!, 'pose hold'), ...dressed].join(';') : plain};holds ${prop}`)),
      ...on(5).map(([ride, phrase, sits]) => make([`${name} ${phrase}`, `${name} ${phrase.replace(/^on (?=an? )/, 'riding ')}`], `${[onRide(bare!, sits), ...dressed].join(';')};on ${ride}`)),
      ...inside(2).map((ride) => make([`${name} in ${article(ride)}`], `${[inRide(bare!), ...dressed].join(';')};in ${ride}`)),
    ];
  });
  // Some are in the library already, drawn with more care, like the witch on her broom.
  return all.filter((entry) => !entry.names.some((name) => taken.has(name)));
}
