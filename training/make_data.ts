// Makes the training data for the small model: pairs of what somebody types and the recipe for it. The recipes come
// from the library, and from many random combinations of it. Run from web/: npm run training-data
//
// With every prompt come the recipes of the three closest shapes, but mostly without the thing itself. So the model
// learns to make a wolf from a fox, a coyote and a husky.
//
// It leaves out the 100 prompts of the final test, the 20 development prompts, and the 40 things in
// eval/prompts/unseen.json. They test whether the model can design something that it has never seen. Another 50 things
// are kept for valid.jsonl, which shows during the training if it gets better at that.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { embed, SIZE } from '../web/library/embed.ts';
import { readLibrary, type Entry } from '../web/library/read.ts';
import { forTraining } from '../web/library/trained.ts';
import { COLORS } from '../web/src/kits/pen.ts';
import { HATS, PROPS, SKETCHED_PROPS } from '../web/src/kits/people.ts';
import { cook, shortest } from '../web/src/kits/recipe.ts';
import { RIDES } from '../web/src/kits/rides.ts';
import { isSketch } from '../web/src/kits/sketch.ts';
import { DOING, withOption } from '../web/src/kits/variants.ts';
import { chooseExamples, kindOf, question } from '../web/src/match/examples.ts';

const PAIRS = 10_000;
const KEPT = 50; // things for valid.jsonl
const library = new URL('../web/library/', import.meta.url);
const out = new URL('../work/training/', import.meta.url);

let state = 7;
const roll = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)]!;
const chance = (p: number) => roll() < p;

const PLURAL = /(sunglasses|headphones|balloons|skis|grapes|peas|jeans|scissors|pliers|glasses|hearts|notes|fireworks|friends|bananas|gears|drums)$/;
const a = (name: string) => (PLURAL.test(name) || /^(the|two|flag of) /.test(name) ? name : `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`);
const ADJECTIVES = ['cute', 'big', 'small', 'funny', 'happy', 'old', 'friendly', 'beautiful', 'giant', 'little'];
const spoken = (name: string) => (chance(0.65) ? a(name) : chance(0.2) ? a(`${pick(ADJECTIVES)} ${name}`) : name);

const files = readdirSync(library).filter((file) => file.endsWith('.txt')).sort();
const written = files.flatMap((file) => readLibrary(readFileSync(new URL(file, library), 'utf8')));
const visible = await forTraining(written);

const kinds = [...new Set(visible.filter((entry) => !/Flags|Signs|Faces|faces|Love|Body/.test(entry.category)).map((entry) => kindOf(entry.names[0]!)))];
const kept = new Set<string>();
while (kept.size < KEPT) kept.add(pick(kinds));
const known = visible.filter((entry) => !kept.has(kindOf(entry.names[0]!)));

const colors = Object.keys(COLORS).filter((color) => !['skin', 'peach', 'cream', 'rust', 'lilac', 'crimson', 'amber'].includes(color));
const firstLine = (entry: Entry) => entry.recipe.split(';')[0]!;
const kitOf = (entry: Entry) => (isSketch(entry.recipe) ? '' : firstLine(entry).split(' ')[0]!);
const riders = known.filter((entry) => ['beast', 'cub', 'biped', 'person', 'bird', 'octopus', 'flyer', 'bug', 'face'].includes(kitOf(entry)) || entry.recipe.includes('head:'));
const mounts = known.filter((entry) => /horse|elephant|unicorn|pegasus|zebra|cow|pig|turtle|tortoise|snail|lion|tiger|bear|whale|dolphin|shark|ostrich|brontosaurus|triceratops|bicycle|motorcycle|scooter|moped|tractor|unicycle|llama|reindeer|sheep|goat|rhino|hippo/.test(entry.names[0]!) && !entry.recipe.includes(';on ') && !/^(running|jumping|sleeping|sitting|lying)/.test(entry.names[0]!));
const neighbours = known.filter((entry) => !entry.recipe.includes(';'));

const POSES: Record<string, readonly string[]> = {
  beast: ['run', 'walk', 'jump', 'sit', 'sleep'],
  person: ['wave', 'dance', 'run', 'jump', 'walk', 'cheer', 'kick'],
  cub: ['wave', 'hug'],
}; // prettier-ignore

const RIDING: Record<string, readonly string[]> = {
  skateboard: ['on a skateboard', 'riding a skateboard', 'skateboarding'], surfboard: ['on a surfboard', 'surfing', 'riding a surfboard'],
  skis: ['on skis', 'skiing'], snowboard: ['on a snowboard', 'snowboarding'], sled: ['on a sled', 'riding a sled'], cloud: ['on a cloud', 'sitting on a cloud'],
  moon: ['on the moon', 'sitting on the moon'], swing: ['on a swing'], rocket: ['riding a rocket', 'on a rocket'], ball: ['on a ball', 'balancing on a ball'],
  'magic carpet': ['on a magic carpet', 'on a flying carpet'], broom: ['on a broom', 'flying on a broom'], 'lawn mower': ['on a lawn mower', 'driving a lawn mower'],
  wave: ['on a wave', 'riding a wave'], iceberg: ['on an iceberg'],
}; // prettier-ignore
const INSIDE = ['hot air balloon', 'bathtub', 'teacup', 'boat', 'shopping cart', 'box', 'bucket'];
const STANDING = new Set(['skateboard', 'surfboard', 'skis', 'snowboard', 'ball', 'iceberg', 'wave']);

interface Pair {
  text: string;
  recipe: string;
  made: readonly Entry[]; // the shapes that it was made from
}
const pairs: Pair[] = [];
let refused = 0;
/** Keeps a pair if its recipe really makes a shape. */
function add(text: string, recipe: string, ...made: Entry[]): void {
  try {
    const short = shortest(recipe);
    cook(text.slice(0, 40), short);
    pairs.push({ text, recipe: short, made });
  } catch {
    refused++;
  }
}

for (const entry of visible) if (kept.has(kindOf(entry.names[0]!)) && !/^(running|walking|jumping|sitting|sleeping|lying) /.test(entry.names[0]!)) add(a(entry.names[0]!), entry.recipe, entry);
const checks = pairs.length;

for (const entry of known)
  for (const name of entry.names) {
    add(name, entry.recipe, entry);
    add(a(name), entry.recipe, entry);
  }

while (pairs.length < PAIRS) {
  const entry = pick(riders);
  const kit = kitOf(entry);
  let name = pick(entry.names);
  let [body, ...rest] = entry.recipe.split(/;(?=wears |holds |with |on |in )/) as [string, ...string[]];
  if (rest.some((block) => /^(with|on|in) /.test(block))) continue;
  if (kit && kit !== 'person' && !/ (white|black|grey|pink|blue|red|green|golden|brown) /.test(` ${name}`) && chance(0.22)) {
    const color = pick(colors);
    [name, body] = [`${color} ${name}`, withOption(body, `color ${color}`)];
  }
  const dressed = rest.filter((block) => block.startsWith('wears '));
  const held = rest.filter((block) => block.startsWith('holds '));
  let pose = '';
  let second: Entry | undefined;
  const blocks: string[] = [...dressed];
  const says: string[] = [];
  if (dressed.length === 0 && chance(0.4)) {
    const hat = pick(Object.keys(HATS));
    const color = !/crown|halo|sunglasses|sombrero|santa|witch|pirate|chef|graduation|headphones/.test(hat) && chance(0.35) ? pick(colors) : '';
    blocks.push(`wears ${hat}${color && ` ${color}`}`);
    says.push(`${pick(['with', 'wearing', 'in'])} ${a(`${color} ${hat}`.trim())}`);
  }
  if (chance(0.35)) {
    const prop = pick([...Object.keys(PROPS), ...Object.keys(SKETCHED_PROPS)]);
    const color = /^(balloon|umbrella|flag|flower|heart|star|book|gift|ball|cup|shield)$/.test(prop) && chance(0.35) ? pick(colors) : '';
    blocks.push(`holds ${prop}${color && ` ${color}`}`);
    says.push(`${pick(['with', 'holding', 'carrying'])} ${a(`${color} ${prop}`.trim())}`);
    if (kit === 'person') pose = 'hold';
  } else if (held.length > 0) blocks.push(...held);
  const place = roll();
  if (kit !== 'face' && place < 0.3) {
    const ride = pick(Object.keys(RIDING));
    blocks.push(`on ${ride}`);
    says.push(pick(RIDING[ride]!));
    pose = STANDING.has(ride) ? (kit === 'person' ? 'dance' : 'stand') : 'sit';
  } else if (kit !== 'face' && place < 0.42) {
    const ride = pick(INSIDE);
    blocks.push(`in ${ride}`);
    says.push(`${pick(['in', 'sitting in'])} ${a(ride)}`);
    pose = 'sit';
  } else if (kit !== 'face' && place < 0.62) {
    const mount = pick(mounts);
    if (mount === entry) continue;
    second = mount;
    blocks.push(`on ${mount.recipe}`);
    says.push(`${pick(['riding', 'on'])} ${a(pick(mount.names))}`);
    pose = 'sit';
  } else if (place < 0.72 && says.length === 0) {
    const other = pick(neighbours);
    second = other;
    blocks.push(`with ${other.recipe}`);
    says.push(`${pick(['and', 'next to', 'with'])} ${a(pick(other.names))}`);
  } else if (POSES[kit] && says.length < 2 && !/ing /.test(name) && chance(0.5)) {
    pose = pick(POSES[kit]!);
    name = `${DOING[pose]} ${name}`;
  }
  if (says.length === 0 && !pose) continue;
  if (pose && ['beast', 'person'].includes(kit)) body = withOption(body, `pose ${pose}`);
  else if (pose && kit === 'cub' && POSES.cub!.includes(pose)) body = withOption(body, `pose ${pose}`);
  add([spoken(name), ...says].join(' '), [body, ...blocks].join(';'), entry, ...(second ? [second] : []));
}

// The examples: the shapes whose names mean nearly the same.
const names = known.flatMap((entry) => entry.names.map((name) => ({ name, entry })));
const meanings = await embed(names.map(({ name }) => name));
const texts = await embed(pairs.map(({ text }) => text));
function closest(pair: number): Entry[] {
  const alike = names.map((_, n) => {
    let sum = 0;
    for (let k = 0; k < SIZE; k++) sum += texts[pair * SIZE + k]! * meanings[n * SIZE + k]!;
    return sum;
  });
  return [...alike.keys()].sort((x, y) => alike[y]! - alike[x]!).slice(0, 80).map((n) => names[n]!.entry);
}
const lines = pairs.map(({ text, recipe, made }, i) => {
  // Mostly the model has to do without the thing itself. In combinations it is there more often, like on the page.
  const own = new Set(chance(made.length > 1 || recipe !== shortest(made[0]!.recipe) ? 0.55 : 0.15) && i >= checks ? [] : made.map((entry) => kindOf(entry.names[0]!)));
  const examples = chooseExamples(closest(i).filter((entry) => !own.has(kindOf(entry.names[0]!))));
  return JSON.stringify({ messages: [{ role: 'user', content: question(text, examples) }, { role: 'assistant', content: recipe }] }) + '\n';
});
const [valid, train] = [lines.slice(0, checks), lines.slice(checks)];
for (let i = train.length - 1; i > 0; i--) {
  const j = Math.floor(roll() * (i + 1));
  [train[i], train[j]] = [train[j]!, train[i]!];
}
mkdirSync(out, { recursive: true });
writeFileSync(new URL('valid.jsonl', out), valid.join(''));
writeFileSync(new URL('train.jsonl', out), train.join(''));
console.log(`${train.length} pairs from ${known.length} shapes, ${valid.length} with other things to check, ${refused} combinations didn't work`);
