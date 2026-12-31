// Makes the training data for the small model: what somebody types, and as the answer one sentence about how it looks,
// and the recipe. Run from web/: npm run training-data
//
//   1. the handwritten examples in training/data
//   2. the library, translated into phrases, which shows what hundreds of animals, people and vehicles look like
//   3. new scenes: things from 1 and 2 on top of each other, next to each other, with hats, in the rain
//   4. changes: what somebody could say to a shape from 1 to 3, such as "make it blue", and what it becomes. Some are
//      written by hand (training/changes), and thousands are made by changes.ts
//   5. wishes and changes in other languages (training/languages)
//   6. work/training/practice.jsonl, if it is there: the best that the model itself has drawn (practice.py)
//
// Everything that comes near one of the 100 prompts of the final test is left out, also when it is only a part of a
// scene, and so are the 40 wishes in eval/prompts/wild.json. Another 40 things are taken out by chance and written to
// eval/prompts/new.json. They show whether the model can design something that it has never seen.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { embed, SIZE } from '../web/library/embed.ts';
import { without } from '../web/library/keep-out.ts';
import { asEntries, handwritten } from '../web/library/examples.ts';
import { mashups } from '../web/library/mashups.ts';
import { readLibrary } from '../web/library/read.ts';
import { readChanges, readShapes } from './read_changes.ts';
import { COLORS } from '../web/src/kits/pen.ts';
import { HATS, PROPS, SKETCHED_PROPS } from '../web/src/kits/people.ts';
import { cook, inPhrases } from '../web/src/kits/recipe.ts';
import { DOING } from '../web/src/kits/variants.ts';
import { Library } from '../web/src/match/library.ts';
import { beside, knownIn, plainName, question } from '../web/src/match/question.ts';
import { plainWords, plural } from '../web/src/match/words.ts';
import { change } from './changes.ts';
import { a, colorOf, looks } from './describe.ts';

const SCENES = Number(process.env.SCENES ?? 9000); // how many new ones
const CHANGES = Number(process.env.CHANGES ?? 6000);
const BESIDE = 0.3; // how often somebody asks for something new while another shape is in the sky
const KEPT = 40; // things that the model never sees
const CHECKED = 160; // examples that show during the training how well it does
const here = new URL('./', import.meta.url);
const libraryFolder = new URL('../web/library/', here);
const out = new URL('../work/training/', here);

let state = 11;
const roll = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)]!;
const chance = (p: number) => roll() < p;

const files = readdirSync(libraryFolder).filter((file) => file.endsWith('.txt')).sort();
const written = files.flatMap((file) => readLibrary(readFileSync(new URL(file, libraryFolder), 'utf8')));
const base = await without([...written, ...mashups(written)], ['final']);
const basis = new Library(base.map((entry, index) => ({ ...entry, index })));

interface Pair {
  wish: string;
  idea: string;
  recipe: string;
  /** What the library calls it. It is designed from scratch here, so its own name isn't among the hints. */
  own: readonly string[];
  from: 'hand' | 'library' | 'scene' | 'change' | 'spoken' | 'remark' | 'language' | 'practice';
  /** What is in the sky while somebody types this: what a change is about, or something that a new wish has nothing to do with. */
  before?: { title: string; recipe: string };
}

// 1. Written by hand -------------------------------------------------------------------------------------------------
const works = handwritten(basis.known).map((example) => ({ ...example, prompts: example.names, names: [...example.names, example.idea] }));
const allowed = await without(works, ['final', 'wild']);

// The things that the model will never see: single ones that the library doesn't have either.
const SINGLE = new Set(['food', 'kitchen', 'home', 'garden', 'tools', 'tech', 'office', 'history', 'play', 'sport', 'wear', 'music', 'mammals', 'reptiles', 'birds', 'sea', 'bugs', 'myth', 'vehicles', 'buildings', 'nature']);
const newFile = new URL('../eval/prompts/new.json', here);
const single = allowed.filter(({ file, prompts, recipe }) => SINGLE.has(file) && !recipe.includes('\n') && !basis.named(prompts[0]!) && plainWords(prompts[0]!).length <= 2);
if (!existsSync(newFile)) {
  const chosen = new Map<string, string>();
  while (chosen.size < Math.min(KEPT, single.length)) {
    const text = pick(single).prompts[0]!.replace(/^(an?|the) /, '');
    chosen.set(plainWords(text).sort().join(' '), text);
  }
  const prompts = [...chosen.values()].map((text, i) => ({ id: `n${String(i + 1).padStart(2, '0')}`, kind: 'plain', text: a(text) }));
  writeFileSync(newFile, JSON.stringify({ purpose: 'Things that neither small model has ever seen, picked by chance from the handwritten examples and then left out of the training.', prompts }, null, 1) + '\n');
}
const taken = (JSON.parse(readFileSync(newFile, 'utf8')) as { prompts: { text: string }[] }).prompts.map(({ text }) => plainWords(text));
const holds = (text: string) => {
  const words = new Set(plainWords(text));
  return taken.some((thing) => thing.every((word) => words.has(word)));
};
const hand = allowed.filter(({ names }) => !holds(names.join(' ')));

// The library as it is on the page, only without the things to check.
const library = new Library([...base, ...asEntries(hand.map((example) => ({ ...example, names: example.prompts })), base.flatMap(({ names }) => names))].map((entry, index) => ({ ...entry, index })));
const { known } = library;
const drawable = (recipe: string): boolean => {
  try {
    cook('x', recipe, known);
    return true;
  } catch {
    return false;
  }
};

const pairs: Pair[] = [];
// The same ones every time, so that models can be compared.
const checksFile = new URL('checks.json', here);
if (!existsSync(checksFile)) {
  const chosen = new Set<string>();
  while (chosen.size < Math.min(CHECKED, hand.length / 10)) chosen.add(pick(hand).prompts[0]!);
  writeFileSync(checksFile, JSON.stringify([...chosen].sort(), null, 1) + '\n');
}
const checks = new Set(JSON.parse(readFileSync(checksFile, 'utf8')) as string[]);
const checked: Pair[] = [];
for (const example of hand)
  for (const wish of example.prompts.slice(0, 4)) {
    const own = example.prompts.flatMap((prompt) => library.named(prompt)?.names[0] ?? []);
    const pair: Pair = { wish, idea: example.idea, recipe: example.recipe, own, from: 'hand' };
    if (!checks.has(example.prompts[0]!)) pairs.push(pair);
    else if (wish === example.prompts[0]) checked.push(pair);
  }

// 2. The library in phrases ------------------------------------------------------------------------------------------
interface Thing {
  name: string; // "wolf"
  line: string; // "the wolf" or "animal, long grey body, ..."
  phrases: readonly string[]; // empty for a known one
  group: 'animal' | 'person' | 'object' | 'flying' | 'place';
}
const things: Thing[] = [];
const GROUPS: [RegExp, Thing['group']][] = [[/^(animal|cub|biped|bug|octopus|fish)\b/, 'animal'], [/^(bird|flyer)\b/, 'flying'], [/^person\b/, 'person'], [/^(building|tree|flower|flag|ship|plane|train)\b/, 'place']];
const groupOf = (line: string): Thing['group'] => GROUPS.find(([words]) => words.test(line))?.[1] ?? 'object';

const variant = new RegExp(`^(${[...Object.values(DOING), ...Object.keys(COLORS)].join('|')}) `);
for (const entry of (await without(written, ['wild'])).filter((entry) => library.named(entry.names[0]!) && !holds(entry.names.join(' ')))) {
  const [first, ...rest] = entry.recipe.split(';');
  const said = inPhrases(first!);
  const lines = rest.map((line) => line.replace(/^(wears|holds) (.*)$/, (_, verb: string, what: string) => { const words = what.split(' '); const last = words.at(-1)!; const thing = words.length > 1 && Object.hasOwn(COLORS, last) && !['ice cream'].includes(what) ? `${last} ${words.slice(0, -1).join(' ')}` : what; return `+${verb === 'wears' ? 'wearing' : 'holding'} ${thing}`; }));
  const main = said && [said, ...lines.filter((line) => line.startsWith('+')).map((line) => line.slice(1))].join(', ');
  const others = lines.filter((line) => !line.startsWith('+'));
  const name = entry.names[0]!;
  const plainThing = !variant.test(name) && others.length === 0;
  if (plainThing) things.push({ name, line: `the ${name}`, phrases: [], group: said ? groupOf(said) : 'object' });
  if (!main || others.some((line) => !/^(on|in) [a-z ]+$/.test(line))) continue;
  const phrases = said.split(', ').slice(1);
  if (plainThing) things.push({ name, line: main, phrases, group: groupOf(main) });
  const idea = `${a(name)}${phrases.length > 0 ? ` with ${looks(phrases, 4)}` : ''}`;
  const names = [...entry.names].sort(() => roll() - 0.5).slice(0, variant.test(name) ? 1 : 3);
  for (const wish of names) pairs.push({ wish: chance(0.5) ? a(wish) : wish, idea, recipe: [main, ...others].join('\n'), own: entry.names, from: 'library' });
}
for (const { prompts, recipe, file } of hand)
  if (SINGLE.has(file) && !recipe.includes('\n') && prompts[0]!.split(' ').length <= 4 && !/ (with|on|in|and|of|from|at) /.test(prompts[0]!)) {
    const [kind, ...phrases] = recipe.split(', ');
    const name = prompts[0]!.replace(/^(an?|the) /, '');
    things.push({ name, line: recipe, phrases, group: groupOf(kind!) });
    if (library.named(name)) things.push({ name, line: `the ${library.named(name)!.names[0]!}`, phrases: [], group: groupOf(kind!) });
  }

// 3. New scenes ------------------------------------------------------------------------------------------------------
const of = (...groups: Thing['group'][]) => things.filter((thing) => groups.includes(thing.group));
const [actors, animals, people, flying, objects, places, all] = [of('animal', 'person', 'flying'), of('animal'), of('person'), of('flying'), of('object'), of('place'), things];
const hats = Object.keys(HATS);
const props = Object.keys({ ...PROPS, ...SKETCHED_PROPS });
const tints = ['red', 'blue', 'green', 'yellow', 'pink', 'purple', 'orange', 'white', 'black', 'gold', 'cyan', 'silver'];
const TINTED = /^(top hat|party hat|wizard hat|cowboy hat|helmet|beanie|baseball cap|balloon|umbrella|flag|flower|heart|star|book|gift|ball|cup|shield)$/;
const RIDES = { skateboard: 'on a skateboard', surfboard: 'on a surfboard', skis: 'on skis', snowboard: 'on a snowboard', sled: 'on a sled', cloud: 'on a cloud', moon: 'on the moon', swing: 'on a swing', rocket: 'on a rocket', ball: 'on a ball', 'magic carpet': 'on a flying carpet', broom: 'on a broom', 'lawn mower': 'on a lawn mower', wave: 'on a wave', iceberg: 'on an iceberg', 'hot air balloon': 'in a hot air balloon', bathtub: 'in a bathtub', teacup: 'in a teacup', boat: 'in a boat', 'shopping cart': 'in a shopping cart', box: 'in a box', bucket: 'in a bucket' };
const STANDING = /skate|surf|ski|snowboard|ball$|wave|iceberg/;
const POSES: Record<string, readonly string[]> = { animal: ['running', 'walking', 'jumping', 'sitting', 'sleeping'], person: ['waving', 'dancing', 'running', 'jumping', 'cheering', 'sitting', 'walking'], cub: ['waving', 'hugging', 'cheering'] };
const MOODS = ['happy', 'sad', 'angry', 'surprised', 'crying', 'laughing'];

/** Adds a phrase like "sitting", if the thing has a kit that knows it. Known things ignore poses that they don't have. */
const pose = (thing: Thing, word: string): Thing => {
  const [kind, ...rest] = thing.line.split(', ') as [string, ...string[]];
  if (kind.startsWith('the ')) return thing.group === 'animal' || thing.group === 'person' ? { ...thing, line: [kind, word, ...rest].join(', ') } : thing;
  if (!POSES[kind]?.includes(word) && !(kind === 'person' && ['riding', 'reaching', 'hugging', 'pointing', 'sleeping'].includes(word))) return thing;
  return { ...thing, line: [kind, word, ...rest.filter((phrase) => !/^[a-z]+ing( [a-z]+)*$/.test(phrase) || /^(wearing|holding|smiling)/.test(phrase))].join(', ') };
};
const plus = (thing: Thing, phrase: string): Thing => ({ ...thing, line: `${thing.line}, ${phrase}` });
const short = (thing: Thing): string => {
  const color = colorOf(thing.phrases);
  return thing.phrases.length > 0 && color && !thing.name.includes(color) && chance(0.6) ? a(`${color} ${thing.name}`) : a(thing.name);
};
const tinted = (thing: string) => (TINTED.test(thing) && chance(0.45) ? `${pick(tints)} ${thing}` : thing);
const ONE = /^(the|two|three|my) |s$/;

type Scene = () => { wish: string; idea: string; lines: string[] } | undefined;
const next = (words: string[], relation: string, [first, second]: [readonly Thing[], readonly Thing[]], turn = ''): Scene => () => {
  const [x, y] = [pick(first), pick(second)];
  if (x.name === y.name || x.name.split(' ').some((word) => y.name.split(' ').includes(word))) return undefined;
  const word = pick(words);
  const [size, big] = chance(0.2) ? pick([['tiny ', 'a tiny '], ['big ', 'a big '], ['small ', 'a small '], ['huge ', 'a giant ']] as const) : ['', ''];
  const named = big && !ONE.test(y.name) ? `${big}${y.name}` : a(y.name);
  return { wish: `${a(x.name)} ${word} ${named}`, idea: `${short(x)} ${word} ${big && !ONE.test(y.name) ? named : short(y)}`, lines: [x.line, `${relation} ${big && !ONE.test(y.name) ? size : ''}${y.line}${turn && chance(0.5) ? turn : ''}`] };
};
const dressed: Scene = () => {
  let x = pick(actors);
  if (/wearing|holding/.test(x.line)) return undefined;
  const says: string[] = [];
  const lines: string[] = [];
  if (chance(0.6)) {
    const hat = tinted(pick(hats));
    x = plus(x, `wearing ${hat}`);
    says.push(`${pick(['with', 'wearing', 'in'])} ${a(hat)}`);
  }
  if (chance(0.45)) {
    const prop = tinted(pick(props));
    if (x.line.startsWith('person')) x = pose(x, 'reaching');
    x = plus(x, `holding ${prop}`);
    says.push(`${pick(['with', 'holding', 'carrying'])} ${a(prop)}`);
  }
  if (chance(says.length === 0 ? 1 : 0.45)) {
    const [ride, words] = pick(Object.entries(RIDES));
    if (!x.line.includes('reaching')) x = pose(x, STANDING.test(ride) ? (x.group === 'person' ? 'dancing' : 'standing') : 'sitting');
    lines.push(`${words.startsWith('in') ? 'in' : 'on'} ${ride}`);
    says.push(words);
  }
  return { wish: `${a(x.name)} ${says.join(' ')}`, idea: `${short(x)} ${says.join(says.length > 2 ? ', ' : ' ')}`, lines: [x.line, ...lines] };
};
const doing: Scene = () => {
  const x = pick(actors);
  const kind = x.line.split(',')[0]!;
  const poses = POSES[kind.startsWith('the ') ? x.group : kind];
  if (!poses) return undefined;
  const word = pick(poses);
  const color = chance(0.4) && x.phrases.length === 0 && x.group === 'animal' ? pick(tints) : '';
  const posed = pose(x, word);
  const line = color ? posed.line.replace(/^(the [^,]+)/, `$1, ${color}`) : posed.line;
  const name = color ? `${color} ${x.name}` : x.name;
  return { wish: chance(0.5) ? `${a(name)} ${word}` : a(`${word} ${name}`), idea: `${color || x.phrases.length === 0 ? a(name) : short(x)} is ${word}`, lines: [line] };
};
const moody: Scene = () => {
  const x = pick(people.filter((thing) => thing.phrases.length > 0));
  const mood = pick(MOODS);
  const [kind, ...rest] = x.line.split(', ');
  const kept = rest.map((phrase) => phrase.split(' ').filter((word) => word !== 'smiling').join(' ')).filter(Boolean);
  return { wish: a(`${mood} ${x.name}`), idea: `${a(`${mood} ${x.name}`)}${kept.length > 1 ? ` with ${looks(kept, 3)}` : ''}`, lines: [[kind, mood, ...kept].join(', ')] };
};
/** What only one phrase can say. */
const special: Scene = () => {
  const [x, y] = [pick(actors), pick(people.filter((thing) => thing.phrases.length > 0))];
  const [wish, idea, line] = pick([
    [`a fire breathing ${x.name}`, `${short(x)} breathes a big orange flame`, `${x.line}, breathing fire`],
    [`${a(x.name)} breathing fire`, `${short(x)} with a long orange flame at its mouth`, `${x.line}, breathing fire`],
    [`${a(x.name)} breathing blue fire`, `${short(x)} breathes a big blue flame`, `${x.line}, breathing blue fire`],
    [`${a(y.name)} with wings`, `${short(y)} spreads two big white wings`, `${y.line}, white angel wings`],
    [`${a(y.name)} with butterfly wings`, `${short(y)} has colorful butterfly wings`, `${y.line}, pink butterfly wings`],
    [`${a(y.name)} with bat wings`, `${short(y)} has dark bat wings`, `${y.line}, purple bat wings`],
    [`an upside down ${x.name}`, `${short(x)} is upside down`, `${x.line}, upside-down`],
  ] as const);
  return wish.includes(' a a') || (wish.startsWith('a fire') && ONE.test(x.name)) ? undefined : { wish, idea, lines: [line] };
};
const NUMBERS = ['two', 'three', 'four', 'five'] as const;
const several: Scene = () => {
  const x = pick([...animals, ...flying, ...objects, ...flying]);
  if (ONE.test(x.name)) return undefined;
  const n = pick(x.phrases.length > 5 ? NUMBERS.slice(0, 2) : NUMBERS);
  return { wish: `${n} ${plural(x.name)}`, idea: `${n} ${plural(x.name)} ${pick(['side by side', 'in a row', 'next to each other'])}`, lines: [`${n} ${x.line}`] };
};
const SETTINGS: readonly (readonly [words: readonly string[], idea: string, lines: readonly string[]])[] = [
  [['under the moon', 'at night', 'in the moonlight'], 'under a golden crescent moon', ['above small object, gold moon']],
  [['under the stars', 'on a starry night'], 'under three golden stars', ['above three tiny object, gold star']],
  [['under a rainbow', 'and a rainbow'], 'under a big rainbow', ['above huge object, rainbow']],
  [['in the rain', 'on a rainy day'], 'under a grey rain cloud', ['above object, grey cloud, cyan drops']],
  [['in the snow', 'in winter', 'on a snowy day'], 'in the snow, with snowflakes all around', ['around eight tiny object, white disc', 'below snow']],
  [['in the sun', 'on a sunny day'], 'on the grass under a shining sun', ['above small object, yellow ball, rays', 'below grass']],
  [['at sunset', 'in the evening sun'], 'in front of a big orange sun', ['behind object, orange disc']],
  [['on the beach', 'at the beach', 'on holiday'], 'on the sand next to a palm tree', ['right tree, green palm crown, tall trunk', 'below sand']],
  [['in the forest', 'in the woods'], 'between green fir trees', ['left tree, green pine crown', 'right tree, forest pine crown', 'below grass']],
  [['in the city', 'in the big city', 'downtown'], 'in front of tall buildings with yellow windows', ['behind building, tall blue block, left narrow towering indigo block, right narrow tall purple block, yellow windows']],
  [['in the garden', 'among flowers', 'in a flower field'], 'on the grass between two flowers', ['left small flower, red petals', 'right small flower, pink petals', 'below grass']],
  [['in the mountains', 'on a mountain trip'], 'in front of a mountain with snow on top', ['behind object, wide mountain']],
  [['in a thunderstorm', 'in the storm'], 'under a dark cloud with a yellow bolt', ['above object, grey cloud, yellow bolt bottom']],
  [['in space', 'in outer space', 'among the planets'], 'floating between stars and a planet with a ring', ['around five tiny object, white star', 'above small object, amber ball, gold hoop']],
  [['at a birthday party', 'on its birthday'], 'next to a birthday cake with candles', ['right small object, wide cream box, pink icing, three thin red pole top, three tiny yellow flame top of pole']],
  [['in love', 'falling in love'], 'with red hearts all around', ['around six tiny object, red heart']],
];
const set: Scene = () => {
  const x = pick([...actors, ...actors, ...objects, ...places]);
  const [words, idea, lines] = pick(SETTINGS);
  if (words.includes('in love') && (x.group === 'object' || x.group === 'place')) return undefined;
  if (words.includes('on its birthday') && x.group !== 'animal' && x.group !== 'flying') return undefined;
  return { wish: `${a(x.name)} ${pick(words)}`, idea: `${short(x)} ${idea}`, lines: [x.line, ...lines] };
};
const NAMES = 'anna maria david alex andrei elena mihai ioana sofia emma noah liam mia leo lucas julia laura max tom ben lisa sara nina paul daniel victor radu ana chris adi matei luca zoe eva oliver amelia grandma grandpa dad mama sis bro coach boss'.split(' ');
const GREETINGS: readonly (readonly [string, readonly string[]])[] = [
  ['happy birthday NAME', ['below object, wide cream box, pink icing, five thin red pole top, five tiny yellow flame top of pole', 'left small object, red balloon', 'below small object, big red block, gold bars, gold ribbon top']],
  ['i love you NAME', ['below object, red heart', 'above small object, red heart', 'around six tiny object, red heart']],
  ['NAME', ['below small object, gold star', 'around six tiny object, white star', 'above small object, gold crown']],
  ['thank you NAME', ['below object, red heart', 'below flower, red petals']],
  ['good luck NAME', ['below object, green leaf, green leaf left, green leaf right']],
  ['congratulations NAME', ['below object, gold goblet, gold handle sides, brown block bottom', 'around six tiny object, gold star']],
  ['get well soon NAME', ['below flower, yellow petals', 'below object, white box, red plus front']],
  ['good night NAME', ['above small object, gold moon', 'above object, gold moon, white star right']],
  ['good morning NAME', ['above small object, yellow ball, rays', 'below object, red mug, white steam']],
  ['welcome NAME', ['below the house', 'around six tiny object, gold star']],
  ['merry christmas NAME', ['below tree, green pine crown, lights', 'below small object, big red block, gold bars, gold ribbon top']],
];
const message: Scene = () => {
  const [text, pictures] = pick(GREETINGS);
  const wish = text.replace('NAME', pick(NAMES));
  const picture = pick(pictures);
  const color = pick(['gold', 'white', 'cyan', 'pink', 'red', 'yellow', 'lime', 'magenta']);
  const words = wish.toUpperCase();
  if (words.length > 24) return undefined;
  const where = { below: 'below it', above: 'above it', around: 'all around', left: 'next to it' }[picture.split(' ')[0]!] ?? 'below it';
  const thing = /heart/.test(picture) ? (picture.startsWith('around') ? 'red hearts' : 'a red heart') : /flame/.test(picture) ? 'a cake with candles' : /balloon/.test(picture) ? 'a red balloon' : /crown,/.test(picture) ? 'a christmas tree' : /ribbon/.test(picture) ? 'a red gift' : /moon/.test(picture) ? 'a golden moon' : /rays/.test(picture) ? 'a shining sun' : /mug/.test(picture) ? 'a cup of coffee' : /goblet/.test(picture) ? 'a gold trophy' : /leaf/.test(picture) ? 'a green clover' : /house/.test(picture) ? 'a house' : /plus/.test(picture) ? 'a first aid box' : /petals/.test(picture) ? 'a flower' : /star/.test(picture) ? (picture.startsWith('around') ? 'little stars' : 'a gold star') : 'a gold crown';
  return { wish, idea: `the words ${words} in ${color} letters, with ${thing} ${where}`, lines: [`${color} text ${words}`, picture] };
};
const recipes: readonly (readonly [number, Scene])[] = [
  [14, dressed],
  [7, doing],
  [4, moody],
  [6, several],
  [5, special],
  [3, next(['walking', 'taking a walk with', 'with'], 'leash', [people, animals])],
  [2, next(['hugging', 'kissing'], 'close', [actors, actors], ', facing left')],
  [14, set],
  [5, message],
  [9, next(['next to', 'and', 'beside'], 'right', [all, all], ', facing left')],
  [4, next(['in front of'], 'behind', [actors, places])],
  [4, next(['behind'], 'front', [actors, objects])],
  [5, next(['on top of', 'standing on'], 'on', [actors, [...animals, ...objects]])],
  [5, next(['riding', 'on the back of'], 'on', [actors, animals])],
  [4, next(['carrying', 'with', 'balancing'], 'carrying', [animals, objects])],
  [4, next(['under'], 'above', [actors, [...objects, ...flying]])],
  [4, next(['flying over', 'above'], 'below', [flying, [...places, ...animals, ...objects]])],
  [4, next(['chasing', 'running after', 'following'], 'right', [actors, animals])],
  [4, next(['looking at', 'talking to', 'meeting'], 'right', [actors, [...actors, ...objects]], ', facing left')],
  [3, next(['holding'], 'right', [actors, objects])],
  [4, next(['surrounded by', 'juggling'], 'around', [actors, objects])],
];
const total = recipes.reduce((sum, [weight]) => sum + weight, 0);
let refused = 0;
const scenes: Pair[] = [];
while (scenes.length < SCENES) {
  let at = roll() * total;
  const [, scene] = recipes.find(([weight]) => (at -= weight) < 0)!;
  const made = scene();
  if (!made) continue;
  let { wish, idea, lines } = made;
  if (/ holding /.test(wish) && lines.length === 2 && lines[1]!.startsWith('right ')) {
    // "holding" is a phrase, not a place.
    const what = lines[1]!.slice(6);
    if (!what.startsWith('the ')) continue;
    lines = [`${lines[0]}, holding ${what.split(',')[0]}`];
  }
  if (/surrounded|juggling/.test(wish)) [wish, idea] = [wish, idea].map((text) => text.replace(/(surrounded by|juggling) (a tiny|a big|a small|a giant|an?) (.*)$/, (_, verb: string, __, name: string) => `${verb} ${plural(name)}`)) as [string, string];
  const recipe = lines.join('\n');
  try {
    if (wish.length > 90) continue;
    cook(wish.slice(0, 40), recipe, known);
    scenes.push({ wish, idea, recipe, own: [], from: 'scene' });
  } catch {
    refused++;
  }
}
const safe = (await without(scenes.map((pair) => ({ ...pair, names: [pair.wish, pair.idea] })), ['final', 'wild'])).filter(({ wish, idea }) => !holds(`${wish} ${idea}`));
pairs.push(...safe);

// 4. Changes ---------------------------------------------------------------------------------------------------------
const extras = things.filter(({ name, line }) => name.split(' ').length <= 3 && line.split(', ').length <= 7);
const changes: Pair[] = [];
while (changes.length < CHANGES) {
  const source = pick(pairs);
  const made = change({ title: source.wish, recipe: source.recipe }, { roll, pick, chance }, extras);
  if (!made || made.before.length > 330 || made.after.length > 360) continue;
  try {
    cook('change', made.after, known);
    changes.push({ wish: made.say, idea: made.idea, recipe: made.after, own: [], from: 'change', before: { title: source.wish, recipe: made.before } });
  } catch {
    refused++;
  }
}
/** Far enough from everything that a test asks for, and from what it says about a shape. */
const far = async (some: readonly Pair[]) => {
  const apart = await without(some.map((pair) => ({ ...pair, names: [`${pair.before!.title} ${pair.wish}`, pair.idea] })), ['final', 'wild']);
  return without(apart.filter(({ names }) => !holds(names.join(' '))).map((pair) => ({ ...pair, names: [pair.wish] })), ['talk', 'talk-more', 'changes']);
};
pairs.push(...(await far(changes)));

// Written by hand, in the way people talk. The third and fourth file have remarks: "he looks sad today".
const spoken = new URL('changes/', here);
const natural = readdirSync(spoken).filter((file) => file.endsWith('.txt')).flatMap((file) =>
  readChanges(readFileSync(new URL(file, spoken), 'utf8'), readShapes(readFileSync(new URL(`shapes/${file}`, spoken), 'utf8'))).flatMap(({ before, wishes, idea, recipe }): Pair[] =>
    drawable(recipe) && drawable(before.recipe) ? wishes.map((wish) => ({ wish, idea, recipe, own: [], from: Number.parseInt(file) > 2 ? 'remark' : 'spoken', before })) : [],
  ),
);
const worth = await far(natural); // more than those from a program
pairs.push(...worth, ...worth, ...worth.filter(({ from }) => from === 'remark'));

// 5. Other languages -------------------------------------------------------------------------------------------------
const languages = new URL('languages/', here);
const foreign: Pair[] = [];
for (const file of readdirSync(languages)) {
  const lines = readFileSync(new URL(file, languages), 'utf8').split('\n').map((line) => line.trim()).filter(Boolean);
  if (file.startsWith('changes-') && file.endsWith('.txt')) {
    const english = readFileSync(new URL(file.replace('.txt', '.jsonl'), languages), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as { title: string; before: string; idea: string; after: string });
    if (english.length !== lines.length) throw new Error(`${file} should have ${english.length} lines`);
    english.forEach(({ title, before, idea, after }, i) => drawable(after) && foreign.push({ wish: lines[i]!, idea, recipe: after, own: [], from: 'language', before: { title, recipe: before } }));
  } else if (file.endsWith('.txt')) {
    for (const line of lines) {
      const [english, translated] = line.split(' = ').map((part) => part.trim());
      const example = hand.find(({ prompts }) => prompts[0]!.toLowerCase() === english);
      if (example && translated && !checks.has(example.prompts[0]!)) foreign.push({ wish: translated, idea: example.idea, recipe: example.recipe, own: example.prompts, from: 'language' });
    }
  }
}
pairs.push(...foreign);

// 6. Practice --------------------------------------------------------------------------------------------------------
const practiced = new URL('practice.jsonl', out);
if (existsSync(practiced)) {
  const best = readFileSync(practiced, 'utf8').split('\n').filter(Boolean).map((text) => JSON.parse(text) as { wish: string; idea: string; recipe: string });
  const good = (await without(best.map((one) => ({ ...one, names: [one.wish] })), ['final', 'wild'])).filter(({ wish }) => !holds(wish));
  pairs.push(...good.map(({ wish, idea, recipe }): Pair => ({ wish, idea, recipe, own: [], from: 'practice' })));
}

// What people really type --------------------------------------------------------------------------------------------
const ASKING = ['draw ', 'show me ', 'make ', 'i want ', 'can you make ', 'please draw ', 'create ', 'can you show ', 'give me ', 'i want to see '];
function typed(wish: string): string {
  let text = wish;
  if (chance(0.25)) text = text.replace(/^(an?|the) /, '');
  else if (chance(0.12)) text = pick(ASKING) + text;
  return typo(text);
}
/** Now and then two letters change places, or one is missing. */
function typo(text: string): string {
  if (!chance(0.05) || text.length <= 8) return text;
  const at = 2 + Math.floor(roll() * (text.length - 4));
  if (!/[a-z]{3}/.test(text.slice(at - 1, at + 2))) return text;
  return chance(0.5) ? text.slice(0, at) + text[at + 1]! + text[at]! + text.slice(at + 2) : text.slice(0, at) + text.slice(at + 1);
}

// Shapes that mean something similar, as the text model on the page finds them.
const names = library.entries.flatMap((entry) => { const first = plainName(library, entry); return first ? entry.names.map((name) => ({ name, first })) : []; });
const wishes = [...pairs.map(({ wish }) => wish), ...checked.map(({ wish }) => wish)];
const [meanings, texts] = [await embed(names.map(({ name }) => name)), await embed(wishes)];
function near(i: number): string[] {
  const best: [number, string][] = [];
  for (let n = 0; n < names.length; n++) {
    let alike = 0;
    for (let k = 0; k < SIZE; k++) alike += texts[i * SIZE + k]! * meanings[n * SIZE + k]!;
    if (alike < 0.5 || (best.length >= 6 && alike <= best.at(-1)![0])) continue;
    best.push([alike, names[n]!.first]);
    best.sort((x, y) => y[0] - x[0]);
    best.length = Math.min(best.length, 6);
  }
  return [...new Set(best.map(([, name]) => name))].slice(0, 2);
}
const canonical = (recipe: string) => recipe.replace(/\bthe ([a-z0-9' -]+)/g, (whole, name: string) => { const found = library.named(name); return found ? `the ${found.names[0]!}` : whole; });
const line = ({ wish, idea, recipe, own, before }: Pair, i: number, check = false): string => {
  const said = canonical(recipe);
  const text = before ? typo(wish) : typed(wish);
  const was = before ?? (!check && chance(BESIDE) ? pick(shapes) : undefined);
  const itself = new Set([...own, library.named(wish)?.names[0]]);
  const hints = [...knownIn(library, wish), ...near(i)].filter((name) => !itself.has(name));
  // What it uses is mostly among the hints. Now and then it isn't, because the page can't find everything either.
  const used = [...said.matchAll(/\bthe ([a-z0-9' -]+)/g)].map((match) => match[1]!.trim());
  const missing = used.filter((name) => !hints.includes(name) && !before?.recipe.includes(`the ${name}`) && chance(0.6));
  // Two hints of the same kind would be a hint about the answer, so the order is by chance.
  const all = [...new Set([...missing, ...hints])].sort(() => roll() - 0.5);
  const asked = was ? beside(question(text, all), was.title, canonical(was.recipe)) : question(text, all);
  return JSON.stringify({ messages: [{ role: 'user', content: asked }, { role: 'assistant', content: `${idea}\n${said}` }] }) + '\n';
};
/** What could be in the sky while somebody asks for something new. */
const shapes = pairs.filter(({ before, recipe }) => !before && recipe.length < 260).map(({ wish, recipe }) => ({ title: wish, recipe }));
// Smaller mixes for a model that has learned all this already: mostly changes, and enough of the rest that it doesn't forget.
const MIXES: Readonly<Record<string, Record<Pair['from'], number>>> = {
  more: { change: 7500, spoken: 2500, remark: 0, hand: 3500, library: 1500, scene: 1200, language: 1300, practice: 0 },
  natural: { change: 2500, spoken: 1500, remark: 2600, hand: 1800, library: 500, scene: 500, language: 600, practice: 0 },
};
const mix = Object.keys(MIXES).find((name) => process.argv.includes(`--${name}`));
const left = { ...MIXES[mix ?? 'more']! };
const chosen = mix ? pairs.map((pair, i) => ({ pair, i, at: roll() })).sort((x, y) => x.at - y.at).filter(({ pair }) => left[pair.from]-- > 0) : pairs.map((pair, i) => ({ pair, i }));
const train = chosen.map(({ pair, i }) => line(pair, i));
const valid = checked.map((pair, i) => line(pair, pairs.length + i, true));
for (let i = train.length - 1; i > 0; i--) {
  const j = Math.floor(roll() * (i + 1));
  [train[i], train[j]] = [train[j]!, train[i]!];
}
const folder = mix ? new URL(`${mix}/`, out) : out;
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('train.jsonl', folder), train.join(''));
writeFileSync(new URL('valid.jsonl', folder), valid.join(''));
const count = (from: Pair['from']) => chosen.filter(({ pair }) => pair.from === from).length;
console.log(`handwritten: ${works.length}, ${allowed.length} are far enough from the tests, ${hand.length} without the ${KEPT} things to check`);
console.log(`${train.length} pairs: ${count('hand')} by hand, ${count('library')} from the library, ${count('scene')} new scenes, ${count('change')} changes, ${count('spoken')} natural ones, ${count('remark')} remarks, ${count('language')} in other languages, ${count('practice')} from practice (${refused} didn't work). ${valid.length} to check`);
