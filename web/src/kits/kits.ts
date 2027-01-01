// All kits with what they understand, and their short notation: "beast legs 1.4 mane horse color brown".
import { beast, beastDefaults } from './beast.ts';
import { bird, birdDefaults, flyer, flyerDefaults } from './birds.ts';
import { plane, planeDefaults, rocket, rocketDefaults, ship, shipDefaults } from './craft.ts';
import { biped, bipedDefaults, bug, bugDefaults, cub, cubDefaults, fish, fishDefaults, octopus, octopusDefaults } from './creatures.ts';
import { isColor, type Model } from './pen.ts';
import { face, faceDefaults, flag, flagDefaults } from './people.ts';
import { person, personDefaults } from './person.ts';
import type { Options } from './phrases.ts';
import { building, buildingDefaults, flower, flowerDefaults, tree, treeDefaults } from './places.ts';
import { RecipeError } from './sketch.ts';
import { car, carDefaults, cycle, cycleDefaults, train, trainDefaults } from './vehicles.ts';

export interface Kit {
  defaults: Options;
  words: Record<string, readonly string[]>; // what an option may say
  lists: readonly string[]; // options that take any number of values
  build(options: never): Model;
}
const kit = <T extends Options>(defaults: T, build: (options: T) => Model, words: Record<string, string> = {}, lists: readonly string[] = []): Kit => ({
  defaults,
  lists,
  build,
  words: Object.fromEntries(Object.entries(words).map(([key, list]) => [key, list.split(' ')])),
});

export const KITS: Record<string, Kit> = {
  beast: kit(beastDefaults, beast, {
    ears: 'pointed round floppy long big small none',
    tail: 'thin bushy plume horse curly tuft stub up long flat ringed none',
    horns: 'none cow goat ram antlers unicorn rhino spear boar',
    mane: 'none horse lion frill shaggy',
    coat: 'plain stripes spots patches wool pompoms mask band',
    extra: 'none hump humps trunk shell spikes plates wings jaws griffin centaur bristles',
    pose: 'stand walk run jump sit lie sleep rear graze howl',
    mood: 'calm happy sad angry sleepy surprised',
  }),
  cub: kit(cubDefaults, cub, {
    ears: 'round pointed long big floppy small side none',
    coat: 'plain belly patches stripes',
    nose: 'muzzle dot pig big beak none',
    tail: 'none thin bushy curl',
    pose: 'sit wave hug stand cheer ape',
    mood: 'happy sad angry sleepy surprised',
  }),
  biped: kit(bipedDefaults, biped, { mouth: 'open closed', extra: 'none spikes sail pouch crest ears' }),
  bird: kit(birdDefaults, bird, {
    beak: 'cone hook long flat huge pouch down',
    tail: 'short long fan rooster fork none',
    crest: 'none comb plume tuft',
  }),
  flyer: kit(flyerDefaults, flyer, {
    wings: 'feather bat dragon butterfly moth bee dragonfly angel',
    face: 'beak bird ears horns feelers none',
    tail: 'fan none long spade fork',
    coat: 'plain stripes spots',
  }),
  fish: kit(fishDefaults, fish, {
    tail: 'fork fan whale round',
    fin: 'small shark long spiky none',
    nose: 'none sword bottle horn hammer',
    coat: 'plain stripes spots belly',
    pose: 'swim jump',
    extra: 'none spout water bubbles lantern',
  }),
  bug: kit(bugDefaults, bug, { claws: 'none crab small', tail: 'none sting fan', coat: 'plain spots stripes split' }, ['body']),
  octopus: kit(octopusDefaults, octopus, { form: 'round bell arrow', eyes: 'big small none' }),
  person: kit(personDefaults, person, {
    pose: 'stand wave dance run jump sit yoga kick cheer walk bow hero swim hold kneel lie fly point think climb punch pray lift ride push salute embrace ballet',
    outfit: 'plain dress gown suit robe armor coat apron tutu shorts spacesuit cape tail skirt kimono bones bandages smoke count boxer fur half',
    haircut: 'short long bun ponytail bald afro curly beard bigbeard snakes',
    wings: 'none angel bat butterfly dragon',
    look: 'plain smile mask skull visor clown zombie ghost sad angry surprised laugh cry love asleep tired cyclops bull fangs',
  }),
  face: kit(faceDefaults, face, {
    ears: 'none cat bear bunny dog mouse pig horse fox elephant',
    eyes: 'dot big happy sleepy wink heart star angry cross wide sun',
    mouth: 'smile grin sad open flat tongue cat beak kiss teeth zigzag none',
    nose: 'none dot pig big long triangle muzzle trunk',
    extra: 'none tears blush whiskers mane patches stripes horns glasses mustache halo teardrop antlers sweat hearts fire',
  }),
  car: kit(carDefaults, car, {
    style: 'sedan sports race convertible hatch suv van bus pickup truck limo vintage buggy',
    extra: 'none siren sign ladder stripe luggage cross mixer cone dump tank crane logs bed wing doubledecker tree surfboard',
  }),
  train: kit(trainDefaults, train, { style: 'steam bullet tram' }),
  cycle: kit(cycleDefaults, cycle, { style: 'bicycle motorcycle moped unicycle trike', extra: 'none basket' }),
  ship: kit(shipDefaults, ship, { style: 'sail junk viking steam cruise cargo tug yacht speed sub carrier row gondola', extra: 'none skull cannons' }),
  plane: kit(planeDefaults, plane, { style: 'jet prop fighter glider biplane shuttle' }),
  rocket: kit(rocketDefaults, rocket, { style: 'rocket capsule saucer satellite station' }),
  building: kit(buildingDefaults, building, { extra: 'none chimney cross redcross moon star flag clock rotor bell columns awning' }),
  tree: kit(treeDefaults, tree, {
    crown: 'round pine palm willow bare tall cloud umbrella heart bush',
    extra: 'none fruit blossom snow lights swing nest house island',
  }),
  flower: kit(flowerDefaults, flower, { form: 'open cup bell spiral puff spike', leaves: 'wide long none pads' }),
  flag: kit(flagDefaults, flag, { stripes: 'across down cross plain bend', sign: 'none disc star stars moon sun leaf triangle corner plus ring' }),
};

const isNumber = (word: string) => /^-?(\d+\.?\d*|\.\d+)$/.test(word);
export const COLOR_OPTIONS = new Set(['color', 'second', 'accent', 'third', 'skin', 'hair', 'roof', 'mark', 'feathers']);

export function readOptions(name: string, words: string[]): Options {
  const { defaults, words: allowed, lists } = KITS[name]!;
  const options: Options = structuredClone(defaults);
  const repeated = new Set<string>();
  while (words.length > 0) {
    const key = words.shift()!;
    if (!Object.hasOwn(defaults, key)) throw new RecipeError(`"${key}" is not an option of ${name}`);
    const values: string[] = [];
    while (words.length > 0 && !Object.hasOwn(defaults, words[0]!)) values.push(words.shift()!);
    const before = defaults[key]!;
    if (values.length === 0) throw new RecipeError(`${name} ${key} has no value`);
    if (Array.isArray(before) && (before.length === 0 || Array.isArray(before[0]))) {
      // An option that can be given several times, like the blocks of a building.
      if (!repeated.has(key)) options[key] = [];
      repeated.add(key);
      (options[key] as string[][]).push(values);
      continue;
    }
    if (typeof before === 'string') {
      const word = values.join(' ');
      if (COLOR_OPTIONS.has(key) ? !isColor(word) : allowed[key] && !allowed[key].includes(word)) throw new RecipeError(`${name} ${key} can't be "${word}"`);
      options[key] = word;
      continue;
    }
    if (!values.every(isNumber) || values.some((v) => Math.abs(Number(v)) > 400)) throw new RecipeError(`${name} ${key} needs numbers`);
    const numbers = values.map(Number);
    if ((key === 'body' || key === 'head') && numbers.slice(0, 2).some((size) => size <= 0)) throw new RecipeError(`${name} ${key} needs a size above 0`);
    if (lists.includes(key)) options[key] = numbers;
    else options[key] = Array.isArray(before) ? (before as number[]).map((v, i) => numbers[i] ?? v) : numbers[0]!;
  }
  return options;
}
