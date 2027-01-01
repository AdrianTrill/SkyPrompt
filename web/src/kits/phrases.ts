// The words of the kits. People don't say "legs 0.55 0.22", they say "short thick legs", and so does a language model.
//
//   animal, walking, long slim orange body, short legs, white muzzle, pointed ears, bushy tail
//   person, kneeling, blue suit, short brown hair, holding red flower
//
// Every phrase ends with what it is about, and the words before it say how it looks. Whatever isn't said is normal.
// The table works in both directions: readPhrases() turns words into numbers, and say() turns numbers into words.
import { isColor } from './pen.ts';
import { RecipeError } from './sketch.ts';

export type Value = string | number | number[] | string[][];
export type Options = Record<string, Value>;

interface Slot {
  nouns: readonly string[]; // the first one is used when we speak
  color?: string; // the option that a color sets
  levels?: Record<string, readonly (readonly (readonly [word: string, value: number])[])[]>; // "" is what goes without saying
  words?: Record<string, Readonly<Record<string, string>>>; // option: word: value
  sets?: Options; // what the noun alone says
  needs?: readonly [option: string, value: string]; // the phrase is only true if this option has this value
}
interface Kit {
  name: string; // in the old notation
  poses: Readonly<Record<string, Options>>; // single words, like "running" or "steam"
  slots: readonly Slot[];
}

const axis = (text: string) => text.split(',').map((level) => { const [value, word = ''] = level.trim().split(' ').reverse(); return [word, Number(value)] as const; });
const list = (text: string): Record<string, string> => Object.fromEntries(text.split(' ').map((word) => { const [said, value] = word.split(':'); return [said!, value ?? said!]; }));
/** nouns separated by "/", then the color option, levels per option ("a 1, 2, b 3 | c 1, 2"), and words per option. */
const slot = (nouns: string, color = '', levels: Record<string, string> = {}, words: Record<string, string> = {}, sets?: Options, needs?: readonly [string, string]): Slot => ({
  nouns: nouns.split('/'),
  ...(color && { color }),
  levels: Object.fromEntries(Object.entries(levels).map(([option, text]) => [option, text.split('|').map(axis)])),
  words: Object.fromEntries(Object.entries(words).map(([option, text]) => [option, list(text)])),
  ...(sets && { sets }),
  ...(needs && { needs }),
});
/** A word that sets one option, like "running". */
const each = (option: string, text: string): Record<string, Options> => Object.fromEntries(Object.entries(list(text)).map(([word, value]) => [word, { [option]: value }]));
/** One slot per word, for things that are there or not, like "trunk" or "two humps". */
const extras = (option: string, text: string, color: Record<string, string> = {}): Slot[] => text.split(',').map((entry) => { const [noun, value] = entry.trim().split(':') as [string, string?]; const v = value ?? noun; return slot(noun, color[v] ?? '', {}, {}, { [option]: v }, [option, v]); });

const STYLES = 'sports race convertible hatch suv van bus pickup truck limo vintage buggy sedan';

export const SAID: Readonly<Record<string, Kit>> = {
  animal: {
    name: 'beast',
    poses: each('pose', 'standing:stand walking:walk running:run jumping:jump sitting:sit lying:lie sleeping:sleep rearing:rear grazing:graze howling:howl'),
    slots: [
      slot('body', 'color', { body: 'short 1.35, 1.75, long 2.3 | slim 0.6, 0.82, stout 1.08, huge 1.4' }),
      slot('stripes', 'second', {}, {}, { coat: 'stripes' }, ['coat', 'stripes']),
      slot('spots', 'second', {}, {}, { coat: 'spots' }, ['coat', 'spots']),
      slot('patches', 'second', {}, {}, { coat: 'patches' }, ['coat', 'patches']),
      slot('wool', '', {}, {}, { coat: 'wool' }, ['coat', 'wool']),
      slot('pompoms', 'second', {}, {}, { coat: 'pompoms' }, ['coat', 'pompoms']),
      slot('eye mask', 'second', {}, {}, { coat: 'mask' }, ['coat', 'mask']),
      slot('back stripe', 'second', {}, {}, { coat: 'band' }, ['coat', 'band']),
      slot('legs', '', { legs: 'tiny 0.3, short 0.55, 0.82, long 1.25, towering 1.7 | thin 0.095, 0.135, thick 0.22, massive 0.3' }),
      slot('neck', '', { neck: 'no 0.1, short 0.25, 0.42, long 0.98, endless 2.25 | level 8, raised 28, 50, upright 68 | thin 0.17, 0.24, thick 0.36, massive 0.48' }),
      slot('mane', 'second', {}, { mane: 'horse lion shaggy' }),
      slot('neck frill', 'second', {}, {}, { mane: 'frill' }, ['mane', 'frill']),
      slot('head', '', { head: 'tiny 0.42, small 0.52, 0.65, big 0.82, huge 1' }),
      slot('snout', '', { snout: 'flat 0.1, short 0.24, 0.4, long 0.55, endless 1 | thin 0.12, 0.17, broad 0.24, massive 0.38 | straight -2, -10, drooping -34' }),
      slot('muzzle/face/belly', 'second'),
      slot('face', '', {}, { mood: 'happy sad angry sleepy surprised' }),
      slot('ears', '', {}, { ears: 'pointed round floppy long big small no:none' }),
      slot('horns/horn', 'accent', {}, { horns: 'cow goat ram unicorn rhino spear' }),
      slot('antlers', 'accent', {}, {}, { horns: 'antlers' }, ['horns', 'antlers']),
      slot('boar tusks', 'accent', {}, {}, { horns: 'boar' }, ['horns', 'boar']),
      ...extras('extra', 'trunk, two humps:humps, hump, shell, spikes, plates, wings, open jaws:jaws, eagle head:griffin, human body:centaur, bristles', { shell: 'accent', spikes: 'second', bristles: 'second', plates: 'second', wings: 'second', griffin: 'second' }),
      slot('tail', '', {}, { tail: 'thin bushy plumed:plume flowing:horse curly tufted:tuft stubby:stub raised:up long flat ringed no:none' }),
      slot('eyes/tusks/nose', 'accent'),
    ],
  },
  cub: {
    name: 'cub',
    poses: each('pose', 'sitting:sit waving:wave hugging:hug standing:stand cheering:cheer crouching:ape'),
    slots: [
      slot('body', 'color'),
      slot('belly', 'second', {}, {}, { coat: 'belly' }, ['coat', 'belly']),
      slot('patches', 'second', {}, {}, { coat: 'patches' }, ['coat', 'patches']),
      slot('stripes', 'second', {}, {}, { coat: 'stripes' }, ['coat', 'stripes']),
      slot('head', '', { head: 'small 1.35, 1.85, big 2.2 | flat 1.35, 1.65, tall 2.05' }),
      slot('ears', '', {}, { ears: 'round pointed long big floppy small side no:none' }),
      slot('nose', '', {}, { nose: 'muzzle dot pig big beak no:none' }),
      slot('tail', '', {}, { tail: 'thin bushy curled:curl no:none' }),
      slot('face', '', {}, { mood: 'happy sad angry sleepy surprised' }),
      slot('muzzle', 'second'),
      slot('eyes', 'accent'),
    ],
  },
  biped: {
    name: 'biped',
    poses: {},
    slots: [
      slot('body', 'color', { body: 'short 1.3, 1.7, long 2.1 | slim 0.72, 0.95, stout 1.25 | level 10, 22, upright 48' }),
      slot('belly', 'second'),
      slot('legs', '', { legs: 'short 0.75, 1.2, long 1.5 | thin 0.17, 0.22, thick 0.3' }),
      slot('arms', '', { arms: 'tiny 0.35, 0.55, long 0.8 | thin 0.07, 0.1, thick 0.15' }),
      slot('neck', '', { neck: 'short 0.32, 0.6, long 1 | 54, upright 70 | thin 0.2, 0.28, thick 0.38' }),
      slot('head', '', { head: 'small 0.5, 0.7, big 0.9' }),
      slot('snout', '', { snout: 'short 0.3, 0.5, long 0.75 | thin 0.14, 0.2, broad 0.26 | -5, drooping -14' }),
      slot('mouth', '', {}, { mouth: 'open closed' }),
      slot('tail', '', { tail: 'short 1.2, 1.8, long 2.3 | raised -26, -5, hanging 14' }),
      ...extras('extra', 'spikes, sail, pouch, crest, ears', { spikes: 'second', sail: 'second', crest: 'second' }),
      slot('teeth', 'accent'),
    ],
  },
  bird: {
    name: 'bird',
    poses: { swimming: { legs: 0 } },
    slots: [
      slot('body', 'color', { body: 'short 1.1, 1.45, long 1.85 | slim 0.72, 0.88, stout 1.1 | level 10, 24, upright 47' }),
      slot('belly', 'third'),
      slot('wings/wing', 'second'),
      slot('neck', '', { neck: 'no 0.1, short 0.22, 0.42, long 1, endless 1.45 | 68 | thin 0.1, 0.2, thick 0.28' }),
      slot('head', '', { head: 'tiny 0.36, small 0.45, 0.54, big 0.66' }),
      slot('beak/bill', 'accent', { bill: 'short 0.25, 0.36, long 0.8, endless 1' }, { beak: 'pointed:cone hooked:hook straight:long flat huge pouch curved:down' }),
      slot('crest', '', {}, { crest: 'comb plume tuft' }),
      slot('tail', '', {}, { tail: 'short long fan rooster forked:fork no:none' }),
      slot('legs', 'accent', { legs: 'no 0, short 0.3, 0.5, long 1.4' }),
    ],
  },
  flyer: {
    name: 'flyer',
    poses: {},
    slots: [
      slot('body', 'color', { body: 'thin 0.23, slim 0.42, 0.56, stout 0.78, fat 0.98 | short 1, 1.22, long 1.6, endless 2.4' }),
      slot('wings', 'second', { span: 'short 1.4, 2.25, wide 2.7, huge 3.2' }, { wings: 'feather bat dragon butterfly moth bee dragonfly angel' }),
      slot('stripes', 'accent', {}, {}, { coat: 'stripes' }, ['coat', 'stripes']),
      slot('spots', 'accent', {}, {}, { coat: 'spots' }, ['coat', 'spots']),
      slot('head', '', { head: 'small 0.3, 0.45, big 0.62, huge 0.85' }),
      slot('face', '', {}, { face: 'beak bird ears horns feelers no:none' }),
      slot('tail', '', {}, { tail: 'fan long spade forked:fork no:none' }),
      slot('markings/belly/horns', 'accent'),
    ],
  },
  fish: {
    name: 'fish',
    poses: each('pose', 'swimming:swim jumping:jump'),
    slots: [
      slot('body', 'color', { body: 'short 2.1, 2.8, long 3.3 | slim 0.85, 1.12, tall 1.6' }),
      slot('stripes', 'accent', {}, {}, { coat: 'stripes' }, ['coat', 'stripes']),
      slot('belly', 'accent', {}, {}, { coat: 'belly' }, ['coat', 'belly']),
      slot('spots', 'second', {}, {}, { coat: 'spots' }, ['coat', 'spots']),
      slot('tail', '', {}, { tail: 'forked:fork fan whale round' }),
      slot('fins/fin', 'second', {}, { fin: 'small shark long spiky no:none' }),
      slot('nose', '', {}, { nose: 'sword bottle horn hammer' }),
      ...extras('extra', 'spout, water, bubbles, lantern'),
    ],
  },
  bug: {
    name: 'bug',
    poses: {},
    slots: [
      slot('body', 'color', {}, { body: 'wide:2_1.25 round:0.8_0.5_2_2.1 oval:0.8_0.5_1.6_2 jointed:0.7_0.62_0.55_0.7_0.95_1.25 slim:0.7_0.5_0.9_1.4 plump:0.7_0.6_1.35_1.5 long:0.6_0.5_0.6_0.6_0.6_0.6_0.6_0.6_0.6_0.6' }),
      slot('legs', 'second', { legs: 'no 0, six 3, eight 4, ten 5 | short 0.75, 1.1, long 1.6' }),
      slot('claws', '', {}, { claws: 'crab small no:none' }),
      slot('feelers', '', { feelers: 'no 0, 0.6, long 1.2' }),
      slot('sting', '', {}, {}, { tail: 'sting' }, ['tail', 'sting']),
      slot('tail', '', {}, { tail: 'fan no:none' }),
      slot('spots', 'accent', {}, {}, { coat: 'spots' }, ['coat', 'spots']),
      slot('stripes', 'accent', {}, {}, { coat: 'stripes' }, ['coat', 'stripes']),
      slot('split wings', 'accent', {}, {}, { coat: 'split' }, ['coat', 'split']),
    ],
  },
  octopus: {
    name: 'octopus',
    poses: each('form', 'round bell arrow'),
    slots: [
      slot('head/body', 'color', { head: 'narrow 1.15, 1.5, wide 2 | flat 1.35, 1.7, tall 2.1' }),
      slot('arms', 'second', { arms: 'four 4, six 6, 8, ten 10 | short 1.2, 1.5, long 2.1 | thin 0.08, 0.15, thick 0.22', spread: 'hanging 0.75, 1.2, spread 1.65', curl: 'straight 0, 0.35, curled 0.55' }),
      slot('eyes', 'accent', {}, { eyes: 'big small no:none' }),
    ],
  },
  person: {
    name: 'person',
    poses: {
      ...each('pose', 'standing:stand waving:wave dancing:dance running:run jumping:jump sitting:sit meditating:yoga kicking:kick cheering:cheer walking:walk bowing:bow heroic:hero swimming:swim reaching:hold kneeling:kneel lying:lie flying:fly pointing:point thinking:think climbing:climb punching:punch praying:pray lifting:lift riding:ride pushing:push saluting:salute hugging:embrace pirouetting:ballet'),
      ...each('look', 'smiling:smile masked:mask skull clown zombie ghost sad angry surprised laughing:laugh crying:cry loving:love asleep tired cyclops bull vampire:fangs'),
      child: { build: [1.15, 0.72] }, slim: { build: [0.85, 1.05] }, strong: { build: [1.32, 1] }, fat: { build: [1.6, 0.92] }, tall: { build: [1, 1.14] }, dwarf: { build: [1.35, 0.66] }, giant: { build: [1.5, 1.15] }, bald: { haircut: 'bald' },
    },
    slots: [
      ...(['dress', 'gown', 'suit', 'robe', 'armor', 'coat', 'spacesuit', 'kimono'] as const).map((o) => slot(o, 'color', {}, {}, { outfit: o }, ['outfit', o])),
      slot('shirt/top/sweater/jacket', 'color'),
      ...(['apron', 'tutu', 'cape'] as const).map((o) => slot(o, 'accent', {}, {}, { outfit: o }, ['outfit', o])),
      slot('shorts', 'second', {}, {}, { outfit: 'shorts' }, ['outfit', 'shorts']),
      slot('skirt', 'second', {}, {}, { outfit: 'skirt' }, ['outfit', 'skirt']),
      slot('fish tail', 'second', {}, {}, { outfit: 'tail' }, ['outfit', 'tail']),
      slot('bones', '', {}, {}, { outfit: 'bones' }, ['outfit', 'bones']),
      slot('bandages', 'color', {}, {}, { outfit: 'bandages' }, ['outfit', 'bandages']),
      slot('fur', 'color', {}, {}, { outfit: 'fur' }, ['outfit', 'fur']),
      slot('smoke tail', 'second', {}, {}, { outfit: 'smoke' }, ['outfit', 'smoke']),
      slot('vampire cape', 'accent', {}, {}, { outfit: 'count' }, ['outfit', 'count']),
      slot('boxing gloves', 'accent', {}, {}, { outfit: 'boxer' }, ['outfit', 'boxer']),
      slot('trousers/pants', 'second'),
      slot('shoes/details/belt/tie', 'accent'),
      slot('wings', 'feathers', {}, { wings: 'angel bat butterfly dragon' }),
      slot('hair', 'hair', {}, { haircut: 'short long curly bun:bun ponytail afro snake:snakes' }),
      slot('beard', 'hair', {}, { haircut: 'short:beard long:bigbeard' }),
      slot('skin', 'skin'),
    ],
  },
  face: {
    name: 'face',
    poses: {},
    slots: [
      slot('face/head', 'color', { shape: 'narrow 2.3, 2.75, wide 3.2 | flat 2.3, 2.75, tall 3' }),
      slot('ears', 'second', {}, { ears: 'cat bear bunny dog mouse pig horse fox elephant' }),
      slot('eyes', 'accent', {}, { eyes: 'dot big happy sleepy winking:wink heart star angry crossed:cross wide sun' }),
      slot('nose', '', {}, { nose: 'dot pig big long triangle muzzle trunk' }),
      slot('mouth', '', {}, { mouth: 'smiling:smile grinning:grin sad open flat tongue cat beak kissing:kiss teeth zigzag no:none' }),
      ...extras('extra', 'tears, blush, whiskers, mane, patches, stripes, horns, glasses, mustache, halo, teardrop, antlers, sweat, hearts, fire', { mane: 'second', patches: 'second', stripes: 'second' }),
    ],
  },
  car: {
    name: 'car',
    poses: each('style', STYLES),
    slots: [
      slot('body', 'color'),
      slot('windows', 'accent'),
      slot('wheels', '', { wheels: 'small 0.38, 0.47, big 0.58, huge 0.95 | 2' }),
      ...extras('extra', 'siren, sign, ladder, stripe, luggage, cross, mixer, ice cream cone:cone, dump bed:dump, tank, crane, logs, cargo bed:bed, wing, upper deck:doubledecker, tree, surfboard', Object.fromEntries('siren sign ladder stripe luggage cross mixer cone dump tank crane logs bed wing doubledecker tree surfboard'.split(' ').map((v) => [v, 'second']))),
      slot('trailer', 'second', {}, {}, {}, ['style', 'truck']),
    ],
  },
  train: {
    name: 'train',
    poses: each('style', 'steam bullet tram'),
    slots: [slot('body', 'color'), slot('trim', 'second'), slot('windows', 'accent'), slot('wagons/wagon', '', { wagons: 'no 0, one 1, two 2, three 3' })],
  },
  bike: {
    name: 'cycle',
    poses: each('style', 'bicycle motorcycle moped unicycle trike'),
    slots: [slot('frame/body', 'color'), slot('wheels', 'second'), slot('seat', 'accent'), ...extras('extra', 'basket')],
  },
  ship: {
    name: 'ship',
    poses: each('style', 'sail junk viking steam cruise cargo tug yacht speed sub carrier row gondola'),
    slots: [
      slot('hull', 'color', { hull: 'short 3.1, 4.2, long 5.1 | low 0.62, 0.84, high 1.15' }),
      slot('sails/decks/cabin', 'second'),
      slot('masts/mast', '', { masts: 'one 1, two 2, three 3, four 4' }),
      ...extras('extra', 'skull, cannons'),
      slot('stripes/flags/funnels', 'accent'),
    ],
  },
  plane: {
    name: 'plane',
    poses: each('style', 'jet prop fighter glider biplane shuttle'),
    slots: [
      slot('body', 'color', { body: 'short 2.9, 3.6, long 4.3 | thin 0.32, 0.5, thick 0.7' }),
      slot('wings', 'second', { wings: 'short 1.4, 2.1, long 2.7 | narrow 0.5, 0.85, broad 1.4 | straight 4, 25, swept 39' }),
      slot('engines', '', { engines: 'no 0, two 2, four 4 | 0.24' }),
      slot('details', 'accent'),
    ],
  },
  rocket: {
    name: 'rocket',
    poses: each('style', 'rocket capsule saucer satellite station'),
    slots: [
      slot('body', 'color', { body: 'slim 0.7, 0.9, stout 1.15 | short 2.1, 2.8, tall 3.4' }),
      slot('nose/fins', 'second'),
      slot('windows/window', 'accent'),
      slot('flame', '', { flame: 'no 0, 1.2, long 2' }),
      slot('boosters', '', { boosters: 'no 0, two 2' }),
    ],
  },
  tree: {
    name: 'tree',
    poses: {},
    slots: [
      slot('crown/leaves', 'color', { size: 'narrow 1.6, 2.4, wide 3 | flat 1.4, 2.1, tall 3' }, { crown: 'round pine palm willow bare pillar:tall cloud umbrella heart bush' }),
      slot('trunk', 'accent', { trunk: 'short 0.5, 1.1, tall 1.8 | thin 0.12, 0.16, thick 0.26' }),
      ...extras('extra', 'fruit, blossom, snow, lights, swing, nest, tree house:house, island', { fruit: 'second', blossom: 'second', swing: 'second' }),
    ],
  },
  flower: {
    name: 'flower',
    poses: each('form', 'open cup bell spiral puff spike'),
    slots: [
      slot('petals', 'color', { petals: 'four 4, five 5, six 6, 8, twelve 12, eighteen 18 | short 0.72, 0.95, long 1.15 | narrow 0.26, 0.42, wide 0.75' }),
      slot('layers', '', { layers: '1, two 2, three 3' }),
      slot('center', 'second', { center: 'small 0.32, 0.5, big 0.75, huge 1.1' }),
      slot('stem', 'accent', { stem: 'no 0, short 1.2, 1.8, long 2.3' }),
      slot('leaves', '', {}, { leaves: 'wide long pad:pads no:none' }),
    ],
  },
};

/** The new name of a kit in the old notation. */
export const NATURAL: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(SAID).map(([name, kit]) => [kit.name, name]));

const set = (options: Options, key: string, value: Value) => { options[key] = value; };
const numbers = (word: string): number[] => word.split('_').map(Number);

/** What a kit looks like if nobody says anything about it. */
function plain(kit: Kit, defaults: Options): Options {
  const options = structuredClone(defaults);
  for (const { levels = {} } of kit.slots)
    for (const [option, axes] of Object.entries(levels)) {
      const usual = axes.map((levels, i) => levels.find(([word]) => word === '')?.[1] ?? (Array.isArray(options[option]) ? (options[option] as number[])[i]! : (options[option] as number)));
      options[option] = Array.isArray(options[option]) ? usual : usual[0]!;
    }
  return options;
}

/** Turns phrases into the options of a kit. What it can't read, it gives back. */
export function readPhrases(name: string, defaults: Options, phrases: readonly string[]): { options: Options; rest: string[] } {
  const kit = SAID[name]!;
  const options = plain(kit, defaults);
  const rest: string[] = [];
  for (const phrase of phrases) {
    const words = phrase.trim().split(/\s+/);
    if (words.every((word) => Object.hasOwn(kit.poses, word))) {
      for (const word of words) Object.assign(options, structuredClone(kit.poses[word]));
      continue;
    }
    const found = kit.slots.flatMap((s) => s.nouns.map((noun) => [s, noun.split(' ')] as const)).filter(([, noun]) => noun.join(' ') === words.slice(-noun.length).join(' ')).sort((a, b) => b[1].length - a[1].length);
    const said = words.slice(0, -(found[0]?.[1].length ?? 1));
    // Two slots can end with the same word, like "wings" of an animal. The first one that understands all words wins.
    const slot = found.map(([s]) => s).find((s) => said.every((word) => (s.color && isColor(word)) || knows(s, word)));
    if (!slot) {
      rest.push(phrase.trim());
      continue;
    }
    for (const [key, value] of Object.entries(slot.sets ?? {})) set(options, key, value);
    for (const word of said) {
      if (slot.color && isColor(word) && !knows(slot, word)) { set(options, slot.color, word); continue; }
      for (const [option, axes] of Object.entries(slot.levels ?? {}))
        axes.forEach((levels, i) => {
          const level = levels.find(([w]) => w === word);
          if (!level) return;
          if (Array.isArray(options[option])) (options[option] as number[])[i] = level[1];
          else options[option] = level[1];
        });
      for (const [option, values] of Object.entries(slot.words ?? {})) if (Object.hasOwn(values, word)) set(options, option, Array.isArray(defaults[option]) ? numbers(values[word]!) : values[word]!);
    }
  }
  return { options, rest };
}
const knows = (s: Slot, word: string) => Object.values(s.levels ?? {}).some((axes) => axes.some((levels) => levels.some(([w]) => w === word))) || Object.values(s.words ?? {}).some((values) => Object.hasOwn(values, word));

const apart = (a: number, b: number) => (a > 0 && b > 0 ? Math.abs(Math.log(a / b)) : Math.abs(a - b));
const nearest = (levels: readonly (readonly [string, number])[], value: number) => levels.reduce((best, level) => (apart(level[1], value) < apart(best[1], value) ? level : best))[0];

/** Says options in words. `defaults` are the ones of the kit, and `given` what the recipe says. */
export function say(name: string, defaults: Options, options: Options, given: ReadonlySet<string>): string[] {
  const kit = SAID[name]!;
  const out: string[] = [];
  const usual = plain(kit, defaults);
  for (const [word, value] of Object.entries(kit.poses)) {
    const [key, wanted] = Object.entries(value)[0]!;
    if (!given.has(key) || JSON.stringify(usual[key]) === JSON.stringify(wanted)) continue;
    if (key === 'build') {
      const [w, h] = options.build as [number, number];
      const best = Object.entries(kit.poses).filter(([, v]) => 'build' in v).map(([w2, v]) => [w2, v.build as number[]] as const).sort((a, b) => apart(a[1][0]!, w) + 2 * apart(a[1][1]!, h) - apart(b[1][0]!, w) - 2 * apart(b[1][1]!, h))[0]!;
      if (best[0] === word && apart(w, 1) + apart(h, 1) > 0.12) out.push(word);
    } else if (options[key] === wanted) out.push(word);
  }
  const done = new Set<string>();
  const hidden = HIDDEN[(options.outfit as string) ?? ''] ?? [];
  for (const s of kit.slots) {
    if ((s.needs && options[s.needs[0]] !== s.needs[1]) || hidden.includes(s.nouns[0]!)) continue;
    const [sizes, kinds]: [string[], string[]] = [[], []];
    for (const [option, axes] of Object.entries(s.levels ?? {}))
      if (given.has(option)) sizes.push(...axes.map((levels, i) => nearest(levels, Array.isArray(options[option]) ? (options[option] as number[])[i]! : (options[option] as number))).filter(Boolean));
    for (const [option, values] of Object.entries(s.words ?? {})) {
      if (!given.has(option) || done.has(option)) continue;
      const value = Array.isArray(options[option]) ? (options[option] as number[]).join('_') : options[option];
      const word = Object.keys(values).find((w) => values[w] === value);
      if (word && (word !== 'no' || defaults[option] !== 'none')) kinds.push(word), done.add(option);
    }
    if (sizes.includes('no') || kinds.includes('no')) {
      out.push(`no ${s.nouns[0]}`);
      continue;
    }
    // A color is said once, by the first phrase that is about it.
    const color = s.color && !done.has(s.color) && (given.has(s.color) || s.color === 'color') ? (options[s.color] as string) : '';
    if (color) done.add(s.color!);
    if (s.needs || sizes.length > 0 || kinds.length > 0 || color) out.push([...sizes, ...(color ? [color] : []), ...kinds, s.nouns[0]!].join(' '));
  }
  return out;
}
/** What nobody sees under a dress. */
const HIDDEN: Readonly<Record<string, readonly string[]>> = {
  dress: ['trousers'], gown: ['trousers'], robe: ['trousers'], kimono: ['trousers'], tutu: ['trousers'], tail: ['trousers', 'shoes'],
  bones: ['shirt', 'trousers', 'shoes', 'hair', 'skin'], spacesuit: ['hair'], smoke: ['trousers', 'shoes'], fur: ['shirt', 'trousers', 'hair'], bandages: ['shirt', 'trousers', 'hair'],
}; // prettier-ignore
export { RecipeError };
