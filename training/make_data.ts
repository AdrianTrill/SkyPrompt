// Makes the training data for the small model: pairs of what somebody types and the recipe for it. The recipes come
// from the library, and from many random combinations of it. Run from web/: npm run training-data
//
// It leaves out the 100 prompts of the final test, the 20 development prompts, and the 40 things in
// eval/prompts/unseen.json. They test whether the model can design something that it has never seen.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { without } from '../web/library/keep-out.ts';
import { readLibrary, type Entry } from '../web/library/read.ts';
import { COLORS } from '../web/src/kits/pen.ts';
import { HATS, PROPS, SKETCHED_PROPS } from '../web/src/kits/people.ts';
import { cook, shortest } from '../web/src/kits/recipe.ts';
import { RIDES } from '../web/src/kits/rides.ts';
import { isSketch } from '../web/src/kits/sketch.ts';
import { DOING, withOption } from '../web/src/kits/variants.ts';

const PAIRS = 10_000;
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
const spoken = (name: string) => (chance(0.65) ? a(name) : name);

const files = readdirSync(library).filter((file) => file.endsWith('.txt')).sort();
const written = files.flatMap((file) => readLibrary(readFileSync(new URL(file, library), 'utf8')));
const allowed = await without(written, ['final', 'dev']);

const { prompts } = JSON.parse(readFileSync(new URL('../eval/prompts/unseen.json', import.meta.url), 'utf8')) as { prompts: { text: string }[] };
const unseen = new Set(prompts.map(({ text }) => text.replace(/^an? /, '')));
const hidden = (entry: Entry) => entry.names.some((name) => name.split(' ').some((word) => unseen.has(word)));
const known = allowed.filter((entry) => !hidden(entry));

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
}
const pairs: Pair[] = [];
let refused = 0;
/** Keeps a pair if its recipe really makes a shape. */
function add(text: string, recipe: string): void {
  try {
    const short = shortest(recipe);
    cook(text.slice(0, 40), short);
    pairs.push({ text, recipe: short });
  } catch {
    refused++;
  }
}

for (const entry of known)
  for (const name of entry.names) {
    add(name, entry.recipe);
    add(a(name), entry.recipe);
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
    blocks.push(`on ${mount.recipe}`);
    says.push(`${pick(['riding', 'on'])} ${a(pick(mount.names))}`);
    pose = 'sit';
  } else if (place < 0.72 && says.length === 0) {
    const other = pick(neighbours);
    blocks.push(`with ${other.recipe}`);
    says.push(`${pick(['and', 'next to', 'with'])} ${a(pick(other.names))}`);
  } else if (POSES[kit] && says.length < 2 && !/ing /.test(name) && chance(0.5)) {
    pose = pick(POSES[kit]!);
    name = `${DOING[pose]} ${name}`;
  }
  if (says.length === 0 && !pose) continue;
  if (pose && ['beast', 'person'].includes(kit)) body = withOption(body, `pose ${pose}`);
  else if (pose && kit === 'cub' && POSES.cub!.includes(pose)) body = withOption(body, `pose ${pose}`);
  add([spoken(name), ...says].join(' '), [body, ...blocks].join(';'));
}

for (let i = pairs.length - 1; i > 0; i--) {
  const j = Math.floor(roll() * (i + 1));
  [pairs[i], pairs[j]] = [pairs[j]!, pairs[i]!];
}
mkdirSync(out, { recursive: true });
const line = ({ text, recipe }: Pair) => JSON.stringify({ messages: [{ role: 'user', content: text }, { role: 'assistant', content: recipe }] }) + '\n';
const checks = 300;
writeFileSync(new URL('valid.jsonl', out), pairs.slice(0, checks).map(line).join(''));
writeFileSync(new URL('train.jsonl', out), pairs.slice(checks).map(line).join(''));
console.log(`${pairs.length} pairs from ${known.length} shapes, ${refused} combinations didn't work`);
