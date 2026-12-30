// A recipe describes a shape in a few words, and the kits turn it into parts. It is short enough for a
// small language model to write, and like a shape it is data, never code.
//
//   beast legs 1.4 neck 1.1 52 mane horse tail horse color brown second cream pose run
//   wears top hat red
//   on surfboard
//
// The first line is one kit with its options, the name of a ride, or a sketch of several lines. Then come things to
// wear or to hold, and what it stands on (on), sits in (in), or stands next to (with). Lines can also be separated
// by ";".
import { parseShape, type Shape } from '../shape.ts';
import { beast, beastDefaults } from './beast.ts';
import { bird, birdDefaults, flyer, flyerDefaults } from './birds.ts';
import { biped, bipedDefaults, bug, bugDefaults, cub, cubDefaults, fish, fishDefaults, octopus, octopusDefaults } from './creatures.ts';
import { plane, planeDefaults, rocket, rocketDefaults, ship, shipDefaults } from './craft.ts';
import { finish, hex, isColor, place, placeModel, type Model } from './pen.ts';
import { BOTH_HANDS, HATS, PROPS, SKETCHED_PROPS, face, faceDefaults, flag, flagDefaults, person, personDefaults } from './people.ts';
import { building, buildingDefaults, flower, flowerDefaults, tree, treeDefaults } from './places.ts';
import { RIDES, SEATS } from './rides.ts';
import { RecipeError, bounds, isSketch, sketch } from './sketch.ts';
import { car, carDefaults, cycle, cycleDefaults, train, trainDefaults } from './vehicles.ts';

type Option = string | number | number[] | string[][];
type Options = Record<string, Option>;
interface Kit {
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
    tail: 'thin bushy plume horse curly tuft stub up long flat none',
    horns: 'none cow goat ram antlers unicorn rhino spear',
    mane: 'none horse lion',
    coat: 'plain stripes spots patches',
    extra: 'none hump humps trunk shell spikes plates wings',
    pose: 'stand walk run jump sit lie sleep',
  }),
  cub: kit(cubDefaults, cub, {
    ears: 'round pointed long big floppy small side none',
    coat: 'plain belly patches stripes',
    nose: 'muzzle dot pig big beak none',
    tail: 'none thin bushy curl',
    pose: 'sit wave hug stand',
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
    pose: 'stand wave dance run jump sit yoga kick cheer walk bow hero swim hold',
    outfit: 'plain dress gown suit robe armor coat apron tutu shorts spacesuit cape tail skirt kimono bones',
    haircut: 'short long bun ponytail bald afro curly beard bigbeard',
    look: 'plain smile mask skull visor clown zombie ghost',
  }),
  face: kit(faceDefaults, face, {
    ears: 'none cat bear bunny dog mouse pig horse fox elephant',
    eyes: 'dot big happy sleepy wink heart star angry cross wide sun',
    mouth: 'smile grin sad open flat tongue cat beak kiss teeth zigzag none',
    nose: 'none dot pig long triangle muzzle trunk',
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
const COLOR_OPTIONS = new Set(['color', 'second', 'accent', 'third', 'skin', 'hair', 'roof', 'mark']);

function readOptions(name: string, words: string[]): Options {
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
    if (lists.includes(key)) options[key] = numbers;
    else options[key] = Array.isArray(before) ? (before as number[]).map((v, i) => numbers[i] ?? v) : numbers[0]!;
  }
  return options;
}

/** A model is a ride, a sketch or a kit with its options. */
function readModel(lines: readonly string[], below = false): Model {
  // "rocket" is a kit, but whoever is "on rocket" rides one that lies on its side.
  const ride = lines.length === 1 && Object.hasOwn(RIDES, lines[0]!) && (below || !Object.hasOwn(KITS, lines[0]!));
  if (ride) return sketch(RIDES[lines[0]!]!.split(';'));
  if (isSketch(lines[0]!)) return sketch(lines);
  const words = lines[0]!.trim().split(/\s+/);
  const name = words.shift()!;
  if (!Object.hasOwn(KITS, name)) throw new RecipeError(`there is no kit called "${name}"`);
  if (lines.length > 1) throw new RecipeError(`only a sketch has several lines`);
  return KITS[name]!.build(readOptions(name, words) as never);
}

const CONNECTORS = ['wears', 'holds', 'on', 'in', 'with'] as const;


/** Splits "top hat red" into a name of the list and a color. */
function named(list: Record<string, unknown>, words: string, what: string): [name: string, color: string] {
  const last = words.split(' ').at(-1)!;
  const color = !Object.hasOwn(list, words) && words.includes(' ') && isColor(last) ? last : ''; // "ice cream" has none
  const name = color ? words.slice(0, -last.length - 1) : words;
  if (!Object.hasOwn(list, name)) throw new RecipeError(`there is no ${what} called "${name}"`);
  return [name, color];
}

function propPieces(words: string): [name: string, pieces: Model['pieces']] {
  const [name, color] = named({ ...PROPS, ...SKETCHED_PROPS }, words, 'thing to hold');
  if (Object.hasOwn(PROPS, name)) return [name, PROPS[name]!(color)];
  const lines = SKETCHED_PROPS[name]!.split(';');
  const pieces = sketch(lines).pieces;
  const main = pieces[0]!.color;
  return [name, color ? pieces.map((piece) => (piece.color === main ? { ...piece, color: hex(color) } : piece)) : pieces];
}

const measure = (m: Model) => {
  const { left, right, low, high } = bounds(m.pieces);
  return { left, right, low, high, size: Math.max(right - left, high - low) };
};

/** Adds one more line to a model: something to wear or hold, or a second model. */
function combine(first: Model, connector: string, lines: readonly string[]): Model {
  const words = lines[0]!;
  if (connector === 'wears') {
    const { at, size, slim = 1 } = first.head;
    const [name, color] = named(HATS, words, 'hat');
    const wide = ['headphones', 'sunglasses', 'halo'].includes(name) ? size : size * slim;
    return { ...first, pieces: [...first.pieces, ...place(HATS[name]!(color), wide, at[0], at[1] + size * 0.42, at[2])] };
  }
  if (connector === 'holds') {
    const [name, pieces] = propPieces(words);
    const [x, y, z] = first.hand;
    const scale = Math.min(1.1, measure(first).size / 3.6);
    return { ...first, pieces: [...first.pieces, ...place(pieces, scale, BOTH_HANDS.has(name) ? first.head.at[0] : x, y, z + 0.15)] };
  }
  const second = readModel(lines, connector !== 'with');
  const [a, b] = [measure(first), measure(second)];
  if (connector === 'with') {
    // Side by side, and equally large.
    const scale = Math.min(1.2, Math.max(0.35, a.size / b.size));
    const moved = placeModel(second, scale, a.right + 0.15 * a.size - b.left * scale, first.ground - second.ground * scale);
    return { ...first, pieces: [...first.pieces, ...moved.pieces] };
  }
  const inside = connector === 'in';
  const [seatX, seatY, share] = (Object.hasOwn(RIDES, words) && SEATS[words]) || [second.back[0], inside && Object.hasOwn(RIDES, words) ? 0.1 : second.back[1], inside ? 0.62 : 0.78];
  const scale = (share * b.size) / a.size;
  const deep = inside ? 0.34 * (a.high - first.ground) * scale : 0.04 * b.size;
  // Whoever sits in something is behind its front.
  const rider = placeModel(first, scale, seatX - ((a.left + a.right) / 2) * scale, seatY - first.ground * scale - deep, inside ? -0.24 * b.size * scale : 0);
  return { ...rider, pieces: inside ? [...rider.pieces, ...second.pieces] : [...second.pieces, ...rider.pieces], ground: second.ground };
}

/** The same recipe in its shortest form: every option once, in a fixed order, and none that says what is clear anyway. */
export function shortest(recipe: string): string {
  return recipe
    .split(/[;\n]/)
    .map((line) => {
      const words = line.trim().split(/\s+/);
      const connector = (CONNECTORS as readonly string[]).includes(words[0]!) ? words.shift()! : '';
      const name = words[0]!;
      const thing = connector === 'wears' || connector === 'holds'; // "wears flower crown" has nothing to do with the kit "flower"
      if (thing || !Object.hasOwn(KITS, name) || words.length === 1 || isSketch(words.join(' '))) return line.trim();
      const { defaults } = KITS[name]!;
      const said = new Map<string, string[]>();
      for (let i = 1; i < words.length; ) {
        const key = words[i++]!;
        const values: string[] = [];
        while (i < words.length && !Object.hasOwn(defaults, words[i]!)) values.push(words[i++]!);
        const before = defaults[key];
        const many = Array.isArray(before) && Array.isArray(before[0]);
        said.set(key, many ? [...(said.get(key) ?? []), ...(said.has(key) ? [key] : []), ...values] : values);
      }
      const same = (key: string, values: string[]) => [defaults[key]].flat().join(' ') === values.join(' ');
      const options = Object.keys(defaults).filter((key) => said.has(key) && !same(key, said.get(key)!));
      return [connector, name, ...options.flatMap((key) => [key, ...said.get(key)!])].filter(Boolean).join(' ');
    })
    .filter(Boolean)
    .join('\n');
}

interface Block {
  connector: string; // empty for the first one
  lines: string[];
}
/** Every connector starts a new block. The lines after it belong to it. */
function readBlocks(recipe: string): Block[] {
  const blocks: Block[] = [{ connector: '', lines: [] }];
  for (const line of recipe.split(/[;\n]/).map((line) => line.trim().replace(/\s+/g, ' ')).filter(Boolean)) {
    const word = CONNECTORS.find((c) => line.startsWith(`${c} `));
    if (word) blocks.push({ connector: word, lines: [line.slice(word.length + 1)] });
    else blocks.at(-1)!.lines.push(line);
  }
  return blocks;
}

const works = (attempt: () => unknown): boolean => {
  try {
    attempt();
    return true;
  } catch {
    return false;
  }
};

/** Leaves out what a small language model made up, like "color barber", and keeps the rest. Throws if too little is left. */
export function mend(recipe: string): string {
  const mendLine = (line: string): string => {
    const [name, ...words] = line.split(' ') as [string, ...string[]];
    if (isSketch(line)) return works(() => sketch([line])) ? line : '';
    if (!Object.hasOwn(KITS, name)) return line; // a ride, or nothing that can be saved
    const said: string[][] = [];
    for (const word of words) {
      if (Object.hasOwn(KITS[name]!.defaults, word)) said.push([word]);
      else said.at(-1)?.push(word);
    }
    return [name, ...said.filter((option) => works(() => readOptions(name, [...option]))).flat()].join(' ');
  };
  const mendBlock = ({ connector, lines }: Block): Block[] => {
    if (connector === 'wears') return works(() => named(HATS, lines[0]!, 'hat')) ? [{ connector, lines: [lines[0]!] }] : [];
    if (connector === 'holds') return works(() => propPieces(lines[0]!)) ? [{ connector, lines: [lines[0]!] }] : [];
    const good = isSketch(lines[0] ?? '') ? lines.map(mendLine).filter(Boolean) : lines.slice(0, 1).map(mendLine);
    return works(() => readModel(good, connector !== 'with')) ? [{ connector, lines: good }] : [];
  };
  const [first, ...others] = readBlocks(recipe);
  const blocks = [...mendBlock(first!), ...others.flatMap(mendBlock).slice(0, 3)];
  if (blocks[0]?.connector !== '') throw new RecipeError('nothing in this recipe says what to build');
  const mended = blocks.map(({ connector, lines }) => `${connector} ${lines.join('\n')}`.trim()).join('\n');
  cook('mended', mended);
  return mended;
}

/** Turns a recipe into a shape. Throws a RecipeError or a ShapeError that says what is wrong. */
export function cook(name: string, recipe: string): Shape {
  const blocks = readBlocks(recipe);
  if (blocks[0]!.lines.length === 0) throw new RecipeError('a recipe starts with a kit or a sketch');
  if (blocks.length > 4) throw new RecipeError('a recipe can combine up to four things');
  const model = blocks.slice(1).reduce((m, block) => combine(m, block.connector, block.lines), readModel(blocks[0]!.lines));
  // The core moves every shape to its place, so only the size matters here: 4 units keep two decimals precise enough.
  return parseShape(finish(name, placeModel(model, 4 / measure(model).size).pieces));
}
