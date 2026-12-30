// Makes examples of how people change a shape: "make it blue", "give him a crown", "add a moon above it". It takes a
// recipe, changes one thing in it, and says how somebody would have asked for that.
import { HATS, PROPS, SKETCHED_PROPS } from '../web/src/kits/people.ts';
import { COUNTS, SIZES, readPhrase } from '../web/src/kits/object.ts';
import { isColor } from '../web/src/kits/pen.ts';
import { SAID } from '../web/src/kits/phrases.ts';
import { GROUNDS } from '../web/src/kits/recipe.ts';
import { plural } from '../web/src/match/words.ts';
import { a } from './describe.ts';

export interface Dice {
  roll: () => number;
  pick: <T>(list: readonly T[]) => T;
  chance: (p: number) => boolean;
}
export interface Source {
  title: string; // what somebody typed for it
  recipe: string; // in phrases
}
export interface Extra {
  name: string; // "red fox"
  line: string; // "the red fox" or "animal, rust body, ..."
  group: string;
}
interface Line {
  where: string; // empty for the first one
  many: string; // "three", "small", "three small"
  kind: string;
  phrases: string[];
}
interface Change {
  say: string;
  idea: string;
  lines: Line[];
}
type Maker = (lines: Line[], it: It, title: string, dice: Dice, extras: readonly Extra[]) => Change | undefined;

const WHERE = ['on', 'in', 'right', 'left', 'close', 'leash', 'above left', 'above right', 'above', 'top', 'below', 'behind', 'front', 'around', 'carrying'];
const AMOUNT = new RegExp(`^((?:(?:${Object.keys(COUNTS).join('|')}) )?(?:(?:${Object.keys(SIZES).join('|')}) )?)(.*)$`);
export const readLines = (recipe: string): Line[] =>
  recipe.split('\n').map((line, i) => {
    const where = i > 0 ? (WHERE.find((word) => line.startsWith(`${word} `)) ?? '') : '';
    const [, many, thing] = AMOUNT.exec(where ? line.slice(where.length + 1) : line)!;
    const [kind, ...phrases] = thing!.split(', ');
    return { where, many: many!.trim(), kind: kind!, phrases };
  });
export const writeLines = (lines: readonly Line[]): string => lines.map(({ where, many, kind, phrases }) => [where, many, [kind, ...phrases].join(', ')].filter(Boolean).join(' ')).join('\n');

// How to talk about it -----------------------------------------------------------------------------------------------
interface It {
  him: string; // give HIM a hat
  his: string; // make HIS hat red
  he: string; // now HE wears
  is: string;
  has: string;
  s: string; // now it dance-S
}
const SHE = /\b(woman|girl|queen|princess|mother|mom|mum|grandma|granny|lady|bride|witch|mermaid|ballerina|fairy|waitress|nurse|aunt|sister|daughter|wife|girlfriend|goddess|nun|maid|cowgirl|actress|businesswoman|hen|cow)\b/;
const HE = /\b(man|boy|king|prince|father|dad|grandpa|guy|groom|wizard|knight|santa|monk|brother|son|husband|boyfriend|god|cowboy|pirate|barber|butler|gentleman|clown|waiter|snowman|rooster|lumberjack|fisherman|fireman|policeman)\b/;
const talk = (first: Line, title: string, { chance }: Dice): It => {
  const she = { him: 'her', his: 'her', he: 'she', is: 'is', has: 'has', s: 's' };
  const he = { him: 'him', his: 'his', he: 'he', is: 'is', has: 'has', s: 's' };
  if (first.many.split(' ').some((word) => Object.hasOwn(COUNTS, word)) || /^(two|three|four|five) /.test(title)) return { him: 'them', his: 'their', he: 'they', is: 'are', has: 'have', s: '' };
  const said = title.split(/ (?:with|and|on|in|next|under|behind|riding|holding|fighting|chasing) /)[0]!;
  if (SHE.test(said)) return she;
  if (HE.test(said)) return he;
  if (/^(person|cub)/.test(first.kind)) return chance(0.5) ? he : { ...she };
  return LIVING.test(first.kind) && chance(0.25) ? he : { him: 'it', his: 'its', he: 'it', is: 'is', has: 'has', s: 's' };
};
const LIVING = /^(animal|cub|biped|bird|flyer|fish|octopus|person|bug)$/;
const are = (noun: string) => (/(s|teeth)$/.test(noun) && !/(dress|glass|cactus|cross|grass)$/.test(noun) ? 'are' : 'is');
/** "a red hat", but "red wings" and "red hair". */
const one = (words: string) => (are(words) === 'are' || /hair$/.test(words) ? words : a(words));
const TINTS = ['red', 'blue', 'green', 'yellow', 'pink', 'purple', 'orange', 'white', 'gold', 'cyan', 'silver', 'lime', 'teal', 'magenta', 'brown', 'grey', 'black', 'violet', 'mint', 'sky'];
const SHARED = /^(wearing|holding|carrying|breathing|facing|tilted|upside-down|lying)\b/;
const replaceColor = (phrase: string, from: string, to: string) => phrase.split(' ').map((word) => (word === from ? to : word)).join(' ');
const colorsIn = (phrase: string) => phrase.split(' ').filter(isColor);
const copy = (lines: readonly Line[]): Line[] => lines.map((line) => ({ ...line, phrases: [...line.phrases] }));

/** The phrase that has the color of the whole thing, for every kit. */
const MAIN: Readonly<Record<string, RegExp>> = {
  animal: /\bbody$/, cub: /\bbody$/, biped: /\bbody$/, bird: /\b(body|wings)$/, flyer: /\b(body|wings)$/, fish: /\bbody$/, bug: /\bbody$/, octopus: /\b(head|body|arms)$/,
  car: /\bbody$/, train: /\bbody$/, bike: /\b(frame|body)$/, ship: /\bhull$/, plane: /\b(body|wings)$/, rocket: /\bbody$/, tree: /\b(crown|leaves)$/, flower: /\bpetals$/, face: /^(?!.*ears).*\bface$/,
}; // prettier-ignore
const NOUN: Readonly<Record<string, string>> = { bike: 'frame', ship: 'hull', tree: 'crown', flower: 'petals', face: 'face', octopus: 'head' };
const GARMENT = /\b(dress|gown|suit|robe|armor|coat|spacesuit|kimono|shirt|top|sweater|jacket)$/;
const isPose = (kind: string, phrase: string) => phrase.split(' ').every((word) => Object.hasOwn(SAID[kind]?.poses ?? {}, word));

/** The whole thing in another color. */
function recolored(line: Line, color: string): Line | undefined {
  const { kind, phrases } = line;
  if (kind.startsWith('the ')) return { ...line, phrases: [color, ...phrases.filter((phrase) => !isColor(phrase))] };
  const text = /^(?:(\S+) )?text (.+)$/.exec(kind);
  if (text) return { ...line, kind: `${color} text ${text[2]}` };
  if (kind === 'object' || kind === 'building') {
    const from = colorsIn(phrases[0]!)[0];
    if (from === color) return undefined;
    if (from) return { ...line, phrases: phrases.map((phrase) => (SHARED.test(phrase) ? phrase : replaceColor(phrase, from, color))) };
    if (kind === 'building') return undefined;
    const words = phrases[0]!.split(' ');
    const at = words.findIndex((word) => !Object.hasOwn(COUNTS, word) && !Object.hasOwn(SIZES, word) && !['wide', 'narrow', 'tall', 'low', 'flat', 'long', 'short', 'thin', 'thick'].includes(word));
    return { ...line, phrases: [[...words.slice(0, at), color, ...words.slice(at)].join(' '), ...phrases.slice(1)] };
  }
  const main = kind === 'person' ? GARMENT : MAIN[kind];
  if (!main) return undefined;
  let found = false;
  const changed = phrases.map((phrase) => {
    if (SHARED.test(phrase) || !main.test(phrase)) return phrase;
    found = true;
    const from = colorsIn(phrase)[0];
    if (from) return replaceColor(phrase, from, color);
    const words = phrase.split(' ');
    return [...words.slice(0, -1), color, words.at(-1)].join(' ');
  });
  if (found) return { ...line, phrases: changed };
  const at = phrases.findIndex((phrase) => !isPose(kind, phrase));
  const added = `${color} ${kind === 'person' ? 'shirt' : (NOUN[kind] ?? 'body')}`;
  return { ...line, phrases: [...phrases.slice(0, at < 0 ? phrases.length : at), added, ...phrases.slice(at < 0 ? phrases.length : at)] };
}

/** What somebody would call another thing of the scene. */
function nameOf({ kind, phrases }: Line): string | undefined {
  if (kind.startsWith('the ')) return kind.slice(4);
  if (kind === 'object') {
    const main = phrases.filter((phrase) => !SHARED.test(phrase));
    if (main.length > 2) return undefined;
    try {
      const { form, text, colors } = readPhrase(main[0]!);
      if (form === 'text' || ['box', 'block', 'ball', 'disc', 'bar', 'pole', 'oval', 'ring'].includes(form)) return undefined;
      return form === 'the' ? text : form === 'cloud' && phrases.some((phrase) => /drops|water/.test(phrase)) ? 'rain cloud' : colors.length > 0 || form ? form : undefined;
    } catch {
      return undefined;
    }
  }
  if (/text /.test(kind)) return 'text';
  if (Object.hasOwn(GROUNDS, kind)) return kind;
  return /^(tree|flower|flag|ship|plane|rocket|train|car|bird|fish)$/.test(kind) ? kind : /^[a-z ]+$/.test(kind) && !Object.hasOwn(SAID, kind) && phrases.length === 0 && kind !== 'building' ? kind : undefined;
}
const PLACES: Readonly<Record<string, readonly [ask: readonly string[], now: string]>> = {
  above: [['above IT', 'over IT', 'in the sky', 'above', 'on top'], 'above IT'],
  right: [['next to IT', 'on the right', 'beside IT', 'to the right', 'right of IT'], 'next to IT'],
  left: [['on the left', 'to the left of IT', 'on ITS left', 'left of IT'], 'to the left'],
  behind: [['behind IT', 'in the background', 'in the back'], 'behind IT'],
  front: [['in front of IT', 'at ITS feet', 'in the front'], 'in front of IT'],
  below: [['under IT', 'below IT', 'underneath', 'at the bottom'], 'below IT'],
  around: [['around IT', 'all around IT', 'everywhere'], 'all around IT'],
};
const fill = (text: string, { him, his }: It) => text.replace('ITS', his).replace('IT', him);

// The changes --------------------------------------------------------------------------------------------------------
const color: Maker = (lines, it, title, { pick, chance }) => {
  const tint = pick(TINTS);
  const first = recolored(lines[0]!, tint);
  if (!first || writeLines([first]) === writeLines([lines[0]!])) return undefined;
  const name = /^(?:an? |the )?([a-z]+)$/.exec(title)?.[1];
  const say = pick([`make ${it.him} ${tint}`, `make ${it.him} ${tint}`, `${tint} please`, `in ${tint}`, `i want ${it.him} in ${tint}`, `can you make ${it.him} ${tint}`, `change the color to ${tint}`, `paint ${it.him} ${tint}`, `turn ${it.him} ${tint}`, `${tint} instead`, `${it.he} should be ${tint}`, `now in ${tint}`, `a ${tint} one`, tint, ...(name ? [`make the ${name} ${tint}`, `a ${tint} ${name}`] : [])]);
  return { say, idea: `now ${name && chance(0.5) ? `the ${name} ${are(name)}` : `${it.he} ${it.is}`} ${tint}`, lines: [first, ...lines.slice(1)] };
};

/** One part in another color: "make the roof red". */
const partColor: Maker = (lines, it, _, { pick, chance }) => {
  const [first, ...rest] = copy(lines) as [Line, ...Line[]];
  const nouns = first.phrases.map((phrase) => {
    if (colorsIn(phrase).length !== 1 || /^(breathing|carrying)/.test(phrase)) return '';
    if (first.kind === 'object' && !SHARED.test(phrase)) {
      try {
        const { form } = readPhrase(phrase);
        return form === 'the' || form === 'text' ? '' : form;
      } catch {
        return '';
      }
    }
    const last = phrase.split(' ').at(-1)!;
    return phrase.startsWith('wearing') || phrase.startsWith('holding') ? (chance(0.6) ? last : phrase.split(' ').slice(1).filter((word) => !isColor(word)).join(' ')) : isColor(last) || last === 'block' ? '' : last;
  });
  const possible = nouns.flatMap((noun, i) => (noun && noun !== 'body' && nouns.filter((other) => other === noun).length === 1 && !/^(box|block|bar|pole|disc|ball|oval)$/.test(noun) ? [i] : []));
  if (possible.length === 0) return undefined;
  const at = pick(possible);
  const [noun, from] = [nouns[at]!, colorsIn(first.phrases[at]!)[0]!];
  const tint = pick(TINTS.filter((word) => word !== from));
  first.phrases[at] = replaceColor(first.phrases[at]!, from, tint);
  const say = pick([`make the ${noun} ${tint}`, `make ${it.his} ${noun} ${tint}`, `${tint} ${noun}`, `${tint} ${noun} please`, `change the ${noun} to ${tint}`, `the ${noun} should be ${tint}`, `with ${one(`${tint} ${noun}`)}`, `can the ${noun} be ${tint}`, `give ${it.him} ${one(`${tint} ${noun}`)}`]);
  return { say, idea: `now the ${noun} ${are(noun)} ${tint}`, lines: [first, ...rest] };
};

const HAT_NAMES = Object.keys(HATS);
const PROP_NAMES = Object.keys({ ...PROPS, ...SKETCHED_PROPS });
const TINTED = /^(top hat|party hat|wizard hat|cowboy hat|helmet|beanie|baseball cap|balloon|umbrella|flag|flower|heart|star|book|gift|ball|cup|shield|scarf)$/;
const without = (line: Line, verb: string): Line => ({ ...line, phrases: line.phrases.filter((phrase) => !phrase.startsWith(`${verb} `)) });

const wear: Maker = (lines, it, _, { pick, chance }) => {
  if (/text /.test(lines[0]!.kind)) return undefined;
  const hat = pick(HAT_NAMES);
  const said = TINTED.test(hat) && chance(0.4) ? `${pick(TINTS.slice(0, 11))} ${hat}` : hat;
  const some = one(said);
  const first = without(lines[0]!, 'wearing');
  const say = pick([`add ${some}`, `give ${it.him} ${some}`, `put ${some} on ${it.him}`, `with ${some}`, `now with ${some}`, `${it.he} should wear ${some}`, `put ${some} on ${it.his} head`, `can ${it.he} wear ${some}`, `make ${it.him} wear ${some}`, `${it.he} needs ${some}`, `let ${it.him} wear ${some}`]);
  return { say, idea: `now ${it.he} wear${it.s} ${some}`, lines: [{ ...first, phrases: [...first.phrases, `wearing ${said}`] }, ...lines.slice(1)] };
};
const hold: Maker = (lines, it, _, { pick, chance }) => {
  if (/text /.test(lines[0]!.kind) || !(LIVING.test(lines[0]!.kind) || lines[0]!.kind.startsWith('the '))) return undefined;
  const prop = pick(PROP_NAMES);
  const said = TINTED.test(prop) && chance(0.4) ? `${pick(TINTS.slice(0, 11))} ${prop}` : prop;
  const some = one(said);
  const first = without(lines[0]!, 'holding');
  const say = pick([`give ${it.him} ${some}`, `give ${it.him} ${some}`, `let ${it.him} hold ${some}`, `with ${some} in ${it.his} hand`, `${it.he} should hold ${some}`, `put ${some} in ${it.his} hand`, `add ${some} in ${it.his} hand`, `make ${it.him} hold ${some}`, `${it.he} should carry ${some}`]);
  return { say, idea: `now ${it.he} hold${it.s} ${some}`, lines: [{ ...first, phrases: [...first.phrases, `holding ${said}`] }, ...lines.slice(1)] };
};
/** Without the hat, the balloon, or another thing of the scene. */
const remove: Maker = (lines, it, title, { pick }) => {
  const worn = lines[0]!.phrases.flatMap((phrase) => (/^(wearing|holding) /.test(phrase) ? [phrase] : []));
  const named = lines.slice(1).flatMap((line) => { const name = nameOf(line); return name && name !== 'text' ? [[line, name] as const] : []; });
  if (worn.length + named.length === 0) return undefined;
  const choice = pick([...worn, ...named, ...named]);
  if (typeof choice === 'string') {
    const [verb, ...words] = choice.split(' ');
    const noun = words.filter((word) => !isColor(word)).join(' ');
    const last = noun.split(' ').at(-1)!;
    const said = verb === 'wearing' && pick([true, false]) ? last : noun;
    const say = pick([`without the ${said}`, `remove the ${said}`, `take the ${said} off`, `take away the ${said}`, `take off ${it.his} ${said}`, `delete the ${said}`, `get rid of the ${said}`, `remove ${it.his} ${said}`]);
    return { say, idea: `now without the ${noun}`, lines: [without(lines[0]!, verb!), ...lines.slice(1)] };
  }
  const [line, name] = choice;
  const many = /^(two|three|four|five|six|seven|eight|nine|ten|twelve)/.test(line.many) || line.where === 'around' ? (name.endsWith('s') ? name : plural(name)) : name;
  const whole = /^(?:an? |the )?([a-z]+)( |$)/.exec(title)?.[1];
  const alone = lines.length === 2 && whole && pick([true, false, false]);
  const say = alone ? pick([`only the ${whole}`, `just the ${whole}`, `remove everything except the ${whole}`]) : pick([`without the ${many}`, `remove the ${many}`, `take the ${many} away`, `delete the ${many}`, `take away the ${many}`, `get rid of the ${many}`, `remove the ${many} please`]);
  return { say, idea: `now without the ${many}`, lines: lines.filter((other) => other !== line) };
};

/** Something new next to it, above it, behind it. */
const add: Maker = (lines, it, _, { pick, chance }, extras) => {
  if (lines.length >= 5) return undefined;
  const extra = pick(extras);
  const where = pick(extra.group === 'flying' ? ['above', 'above', 'right', 'left', 'behind'] : extra.group === 'place' ? ['behind', 'right', 'left', 'behind'] : ['right', 'right', 'left', 'above', 'front', 'behind', 'below', 'around']);
  if (lines.some((line) => line.where === where) || (where === 'around' && extra.line.split(',').length > 4)) return undefined;
  const [asked, now] = PLACES[where]!;
  const size = chance(0.25) ? pick(['tiny', 'small', 'big', 'huge']) : '';
  const several = where !== 'around' && chance(0.18) ? pick(['two', 'three']) : '';
  if (/^(the|my|two|three) |s$/.test(extra.name) && (several || size || where === 'around')) return undefined;
  const sized = `${size ? `${size} ` : ''}${extra.name}`;
  const some = where === 'around' ? plural(sized) : several ? `${several} ${plural(sized)}` : a(sized);
  const place = fill(pick(asked), it);
  const simple = where === 'right' && chance(0.35);
  const say = simple ? pick([`add ${some}`, `and ${some}`, `with ${some}`, `can you add ${some}`, `now add ${some}`]) : pick([`add ${some} ${place}`, `put ${some} ${place}`, `add ${some} ${place}`, `with ${some} ${place}`, `now ${some} ${place}`]);
  const [kind, ...phrases] = extra.line.split(', ');
  const line = { where, many: [several, size].filter(Boolean).join(' '), kind: kind!, phrases: where === 'right' && chance(0.4) && LIVING.test(kind!) ? [...phrases, 'facing left'] : phrases };
  return { say, idea: `now with ${some} ${fill(now, it)}`, lines: [...lines, line] };
};
const RIDES: Readonly<Record<string, readonly [says: readonly string[], now: string]>> = {
  'on skateboard': [['on a skateboard', 'put IT on a skateboard', 'let IT ride a skateboard'], 'on a skateboard'], 'on surfboard': [['on a surfboard', 'put IT on a surfboard', 'let IT surf'], 'on a surfboard'],
  'on skis': [['put IT on skis', 'let IT ski'], 'on skis'], 'on sled': [['put IT on a sled'], 'on a sled'], 'on cloud': [['put IT on a cloud', 'let IT stand on a cloud'], 'on a cloud'],
  'on moon': [['put IT on the moon', 'let IT sit on the moon'], 'on the moon'], 'on swing': [['put IT on a swing', 'let IT swing'], 'on a swing'], 'on rocket': [['put IT on a rocket', 'let IT ride a rocket'], 'on a rocket'],
  'on ball': [['put IT on a ball', 'let IT balance on a ball'], 'on a ball'], 'on magic carpet': [['put IT on a flying carpet', 'let IT fly on a magic carpet'], 'on a flying carpet'], 'on broom': [['put IT on a broom', 'let IT ride a broom'], 'on a broom'],
  'in hot air balloon': [['put IT in a hot air balloon'], 'in a hot air balloon'], 'in bathtub': [['put IT in a bathtub', 'let IT take a bath'], 'in a bathtub'], 'in teacup': [['put IT in a teacup', 'put IT in a cup'], 'in a teacup'],
  'in boat': [['put IT in a boat'], 'in a boat'], 'in shopping cart': [['put IT in a shopping cart'], 'in a shopping cart'], 'in box': [['put IT in a box'], 'in a box'], 'in bucket': [['put IT in a bucket'], 'in a bucket'],
};
const ride: Maker = (lines, it, _, { pick }) => {
  if (/^(building|tree|ship|train)$|text /.test(lines[0]!.kind)) return undefined;
  const [line, [says, now]] = pick(Object.entries(RIDES));
  const [where, ...kind] = line.split(' ');
  const say = pick(says);
  return { say: say.includes('IT') ? fill(say, it) : `put ${it.him} ${say}`, idea: `now ${it.he} ${it.is} ${now}`, lines: [...lines.filter((other) => other.where !== 'on' && other.where !== 'in'), { where: where!, many: '', kind: kind.join(' '), phrases: [] }] };
};
const SETTINGS: readonly (readonly [says: readonly string[], now: string, line: string])[] = [
  [['add a moon', 'put a moon above IT', 'at night', 'make it night', 'with a moon in the sky'], 'a golden moon shines above IT', 'above small object, gold moon'],
  [['add some stars', 'add stars', 'with stars above IT', 'put three stars above IT'], 'three golden stars shine above IT', 'above three tiny object, gold star'],
  [['add stars around IT', 'stars all around', 'surround IT with stars'], 'white stars shine all around IT', 'around eight tiny object, white star'],
  [['add a rainbow', 'with a rainbow', 'put a rainbow over IT'], 'a big rainbow stands above IT', 'above huge object, rainbow'],
  [['make it rain', 'add rain', 'in the rain', 'add a rain cloud', 'let it rain on IT'], 'it rains on IT from a grey cloud', 'above object, grey cloud, cyan drops'],
  [['add snow', 'make it snow', 'with snowflakes around IT'], 'white snowflakes fall all around IT', 'around eight tiny object, white disc'],
  [['add a sun', 'put the sun above IT', 'make it sunny', 'with sunshine'], 'a yellow sun shines above IT', 'above small object, yellow ball, rays'],
  [['at sunset', 'put a sunset behind IT', 'with a big sun behind IT'], 'a big orange sun goes down behind IT', 'behind object, orange disc'],
  [['put IT on the beach', 'at the beach', 'on sand'], 'IT stands on golden sand', 'below sand'],
  [['put IT in the snow', 'on snow', 'on the snow'], 'IT stands on white snow', 'below snow'],
  [['put IT on grass', 'on a meadow', 'add some grass'], 'IT stands on green grass', 'below grass'],
  [['put IT on a road', 'on the street', 'add a road'], 'IT stands on a grey road', 'below road'],
  [['put IT in the sea', 'on the water', 'on the ocean', 'add waves', 'add water'], 'blue waves roll below IT', 'below sea'],
  [['in the city', 'put a city behind IT', 'add a skyline'], 'tall buildings with yellow windows stand behind IT', 'behind building, tall blue block, left narrow towering indigo block, right narrow tall purple block, yellow windows'],
  [['put mountains behind IT', 'in the mountains', 'add a mountain'], 'a mountain with a white top stands behind IT', 'behind object, wide mountain'],
  [['add a tree', 'put a tree next to IT', 'with a tree'], 'a green tree stands next to IT', 'right tree, green round crown'],
  [['in the forest', 'add trees', 'put IT in a forest'], 'green fir trees stand on both sides', 'left tree, green pine crown\nright tree, forest pine crown'],
  [['add hearts', 'with hearts around IT', 'put hearts around IT', 'make it romantic', 'more love'], 'red hearts float all around IT', 'around six tiny object, red heart'],
  [['add a heart', 'put a heart above IT', 'with a heart over IT'], 'a red heart floats above IT', 'above small object, red heart'],
  [['add balloons', 'with balloons', 'add some balloons'], 'colorful balloons float next to IT', 'left small object, red balloon\nright small object, blue balloon'],
  [['add fireworks', 'with fireworks', 'put fireworks in the sky'], 'golden fireworks burst above IT', 'above object, gold firework'],
  [['add a birthday cake', 'with a birthday cake', 'put a cake next to IT'], 'a birthday cake with candles stands next to IT', 'right small object, wide cream box, pink icing, three thin red pole top, three tiny yellow flame top of pole'],
  [['add a christmas tree', 'make it christmas', 'more christmas'], 'a christmas tree with lights stands next to IT', 'right tree, green pine crown, lights'],
  [['add lightning', 'with a thunderstorm', 'make it stormy'], 'a dark cloud with a yellow bolt hangs above IT', 'above object, grey cloud, yellow bolt bottom'],
];
const setting: Maker = (lines, it, _, { pick }) => {
  const [says, now, added] = pick(SETTINGS);
  const more = readLines(`x\n${added}`).slice(1);
  const old = lines.filter((line) => !more.some((other) => other.where === line.where));
  if (old.length + more.length > 5) return undefined;
  const sentence = now.startsWith('IT stands') ? `now ${it.he} stand${it.s}${now.slice(9)}` : `now ${fill(now, it)}`;
  return { say: fill(pick(says), it), idea: sentence, lines: [...old, ...more] };
};
const count: Maker = (lines, _, title, { pick }) => {
  const first = lines[0]!;
  if (/text /.test(first.kind) || lines.length > 2) return undefined;
  const words = first.many.split(' ').filter(Boolean);
  const now = words.find((word) => Object.hasOwn(COUNTS, word)) ?? 'one';
  const next = pick(['two', 'three', 'four', 'five', 'one'].filter((word) => word !== now));
  const larger = { one: 'two', two: 'three', three: 'four' }[now];
  const name = /^(?:an? |the )?([a-z]+)$/.exec(title)?.[1];
  const another = larger && pick([true, false, false]);
  const wanted = another ? larger : next;
  const say = another ? pick(['add another one', 'one more', 'add one more', ...(name ? [`add another ${name}`, `one more ${name}`] : [])]) : wanted === 'one' ? pick(['only one', 'just one', 'make it one', 'only one of them']) : pick([`${wanted} of them`, `make it ${wanted}`, `i want ${wanted}`, `${wanted} please`, `make ${wanted} of them`, `make that ${wanted}`, ...(name && !name.endsWith('s') ? [`make it ${wanted} ${plural(name)}`] : [])]);
  const size = words.filter((word) => !Object.hasOwn(COUNTS, word));
  return { say, idea: wanted === 'one' ? 'now there is only one' : `now there are ${wanted} of them`, lines: [{ ...first, many: [...(wanted === 'one' ? [] : [wanted]), ...size].join(' ') }, ...lines.slice(1)] };
};

/** "Longer legs", "a bigger head": one step on the scale of the kit. */
const FAMILIES: readonly (readonly [RegExp, up: string, down: string])[] = [[/\b(long|short)\b/, 'longer', 'shorter'], [/\b(thick|thin)\b/, 'thicker', 'thinner'], [/\b(big|small)\b/, 'bigger', 'smaller'], [/\b(stout|slim|fat)\b/, 'fatter', 'thinner'], [/\b(tall|flat|low)\b/, 'taller', 'flatter'], [/\b(wide|narrow)\b/, 'wider', 'narrower']];
const size: Maker = (lines, it, _, { pick }) => {
  const [first, ...rest] = copy(lines) as [Line, ...Line[]];
  if (first.kind === 'object') {
    const levels = ['tiny', 'small', '', 'big', 'huge'];
    const possible = first.phrases.flatMap((phrase, i) => {
      if (i === 0 || SHARED.test(phrase)) return [];
      try {
        const { form } = readPhrase(phrase);
        return form === 'the' || form === 'text' || /^(box|block|bar|pole|disc|ball|oval)$/.test(form) || first.phrases.filter((other) => ` ${other} `.includes(` ${form} `)).length > 1 ? [] : [[i, form] as const];
      } catch {
        return [];
      }
    });
    if (possible.length === 0) return undefined;
    const [at, form] = pick(possible);
    const words = first.phrases[at]!.split(' ');
    const now = levels.indexOf(words.find((word) => Object.hasOwn(SIZES, word)) ?? '');
    const up = now === 4 ? false : now === 0 ? true : pick([true, true, false]);
    const next = levels[now + (up ? 1 : -1)]!;
    const plain = words.filter((word) => !Object.hasOwn(SIZES, word));
    const numbered = Object.hasOwn(COUNTS, plain[0]!) ? 1 : 0;
    first.phrases[at] = [...plain.slice(0, numbered), ...(next ? [next] : []), ...plain.slice(numbered)].join(' ');
    const more = up ? 'bigger' : 'smaller';
    return { say: pick([`make the ${form} ${more}`, `${more} ${form}`, `a ${more} ${form}`, `the ${form} should be ${more}`, `with a ${more} ${form}`]).replace(/\ba ([a-z]+ [a-z]+s)$/, '$1'), idea: `now the ${form} ${are(form)} ${more}`, lines: [first, ...rest] };
  }
  const kit = SAID[first.kind];
  if (!kit) return undefined;
  const scales = kit.slots.flatMap((slot) => Object.values(slot.levels ?? {}).flat().flatMap((axis) => {
    const words = axis.map(([word]) => word);
    const family = FAMILIES.find(([test]) => test.test(words.join(' ')));
    return family && words.includes('') && !['body', 'frame', 'hull'].includes(slot.nouns[0]!) ? [{ noun: slot.nouns[0]!, words, more: family[1], less: family[2] }] : [];
  }));
  if (scales.length === 0) return undefined;
  const { noun, words, more, less } = pick(scales);
  const at = first.phrases.findIndex((phrase) => phrase.split(' ').at(-1) === noun && !SHARED.test(phrase));
  const said = at >= 0 ? first.phrases[at]!.split(' ') : [noun];
  const old = said.find((word) => words.includes(word)) ?? '';
  const now = words.indexOf(old);
  const up = now === words.length - 1 ? false : now === 0 ? true : pick([true, true, false]);
  const next = words[now + (up ? 1 : -1)]!;
  if (old === 'no' || next === 'no') return undefined;
  const left = said.filter((word) => word !== old || !old);
  const changed = [...(next ? [next] : []), ...left];
  if (at >= 0) first.phrases.splice(at, 1, ...(changed.length > 1 ? [changed.join(' ')] : []));
  else first.phrases.push(changed.join(' '));
  const word = up ? more : less;
  return { say: pick([`${word} ${noun}`, `make ${it.his} ${noun} ${word}`, `with ${word} ${noun}`, `give ${it.him} ${word} ${noun}`, `the ${noun} should be ${word}`, `make the ${noun} ${word}`]).replace(/^((?:with|give \w+) )([a-z]+ (?:head|neck|tail|snout|beak|crown|trunk|stem|center))$/, '$1a $2'), idea: `now ${it.he} ${it.has} ${one(`${word} ${noun}`)}`, lines: [first, ...rest] };
};
/** Another thing of the scene larger, smaller, or somewhere else. */
const other: Maker = (lines, it, _, { pick }) => {
  const named = lines.slice(1).flatMap((line, i) => { const name = nameOf(line); return name && name !== 'text' && !Object.hasOwn(GROUNDS, name) && PLACES[line.where] ? [[i + 1, name] as const] : []; });
  if (named.length === 0) return undefined;
  const [at, name] = pick(named);
  const changed = copy(lines);
  const line = changed[at]!;
  const many = /^(two|three|four|five|six|seven|eight|nine|ten|twelve)/.test(line.many) || line.where === 'around';
  const said = many && !name.endsWith('s') ? plural(name) : name;
  const verb = many ? 'are' : are(said);
  if (pick([true, false])) {
    const levels = ['tiny', 'small', '', 'big', 'huge'];
    const words = line.many.split(' ').filter(Boolean);
    const now = levels.indexOf(words.find((word) => Object.hasOwn(SIZES, word)) ?? '');
    const up = now === 4 ? false : now === 0 ? true : pick([true, true, false]);
    line.many = [...words.filter((word) => !Object.hasOwn(SIZES, word)), levels[now + (up ? 1 : -1)]!].filter(Boolean).join(' ');
    const more = up ? 'bigger' : 'smaller';
    return { say: pick([`make the ${said} ${more}`, `${more} ${said}`, `the ${said} should be ${more}`, `can the ${said} be ${more}`]), idea: `now the ${said} ${verb} ${more}`, lines: changed };
  }
  const free = ['right', 'left', 'above', 'behind', 'front'].filter((where) => !lines.some((line) => line.where === where));
  if (free.length === 0 || line.where === 'around') return undefined;
  line.where = pick(free);
  const [asked, now] = PLACES[line.where]!;
  return { say: `${pick(['put', 'move', 'put'])} the ${said} ${fill(pick(asked.slice(0, 2)), it)}`, idea: `now the ${said} ${verb} ${fill(now, it)}`, lines: changed };
};

const POSES: Readonly<Record<string, readonly string[]>> = {
  animal: ['running', 'walking', 'jumping', 'sitting', 'sleeping', 'lying', 'standing', 'howling', 'rearing'],
  person: ['waving', 'dancing', 'running', 'jumping', 'cheering', 'sitting', 'walking', 'kneeling', 'kicking', 'meditating', 'pointing', 'swimming', 'flying', 'climbing', 'bowing', 'saluting', 'praying', 'thinking'],
  cub: ['waving', 'hugging', 'cheering', 'standing', 'sitting'],
};
const VERBS: Readonly<Record<string, string>> = { running: 'run', walking: 'walk', jumping: 'jump', sitting: 'sit', sleeping: 'sleep', lying: 'lie down', standing: 'stand', howling: 'howl', rearing: 'rear up', waving: 'wave', dancing: 'dance', cheering: 'cheer', kneeling: 'kneel', kicking: 'kick', meditating: 'meditate', pointing: 'point', swimming: 'swim', flying: 'fly', climbing: 'climb', bowing: 'bow', saluting: 'salute', praying: 'pray', thinking: 'think', hugging: 'hug' };
const pose: Maker = (lines, it, title, { pick }) => {
  const first = lines[0]!;
  const known = first.kind.startsWith('the ');
  const poses = POSES[known ? (HE.test(title) || SHE.test(title) ? 'person' : 'animal') : first.kind];
  if (!poses || (known && !/^the (cat|dog|horse|lion|tiger|wolf|fox|bear|cow|sheep|pig|rabbit|elephant|deer|zebra|leopard|man|woman|king|queen|wizard|knight|ninja|robot|pirate|astronaut|princess|witch|boy|girl)/.test(first.kind))) return undefined;
  const old = new Set(Object.values(POSES).flat());
  const word = pick(poses.filter((word) => !first.phrases.some((phrase) => phrase.split(' ').includes(word))));
  const phrases = first.phrases.map((phrase) => (SHARED.test(phrase) && phrase !== 'lying' ? phrase : isPose(known ? 'person' : first.kind, phrase) || old.has(phrase) ? phrase.split(' ').filter((said) => !old.has(said) && !['reaching', 'grazing', 'heroic', 'punching', 'lifting', 'riding', 'pushing', 'hugging'].includes(said)).join(' ') : phrase)).filter(Boolean);
  // The pose comes first, and a mood stays behind it: "running smiling".
  const mood = phrases[0] && !known && isPose(first.kind, phrases[0]) ? phrases.shift()! : '';
  const verb = VERBS[word]!;
  const say = pick([`make ${it.him} ${verb}`, `let ${it.him} ${verb}`, `${it.he} should ${verb}`, `now ${word}`, `make ${it.him} ${verb}`, `can ${it.he} ${verb}`, `let ${it.him} be ${word}`, `${it.he} should be ${word}`]);
  return { say, idea: `now ${it.he} ${it.is} ${word}`, lines: [{ ...first, phrases: [[word, mood].filter(Boolean).join(' '), ...phrases] }, ...lines.slice(1)] };
};
const MOODS: Readonly<Record<string, readonly string[]>> = { smiling: ['smile', 'happy'], sad: ['sad', 'look sad'], angry: ['angry', 'look angry'], surprised: ['surprised', 'look surprised'], crying: ['cry'], laughing: ['laugh'], loving: ['fall in love', 'look in love'], asleep: ['fall asleep'] };
const mood: Maker = (lines, it, _, { pick }) => {
  const first = lines[0]!;
  if (first.kind !== 'person') return undefined;
  const [word, says] = pick(Object.entries(MOODS));
  if (first.phrases.some((phrase) => phrase.split(' ').includes(word))) return undefined;
  const phrases = first.phrases.map((phrase) => (isPose('person', phrase) ? phrase.split(' ').filter((said) => !Object.hasOwn(MOODS, said)).join(' ') : phrase)).filter(Boolean);
  const at = phrases[0] && isPose('person', phrases[0]) ? phrases.shift()! : '';
  const say = pick(says);
  const adjective = ['happy', 'sad', 'angry', 'surprised'].includes(say);
  return { say: pick(adjective ? [`make ${it.him} ${say}`, `${it.he} should be ${say}`, `make ${it.him} look ${say}`] : [`make ${it.him} ${say}`, `let ${it.him} ${say}`, `${it.he} should ${say}`]), idea: `now ${it.he} ${word === 'loving' ? `${it.is} in love` : word === 'asleep' ? `${it.is} asleep` : ['smiling', 'crying', 'laughing'].includes(word) ? `${it.is} ${word}` : `look${it.s} ${word}`}`, lines: [{ ...first, phrases: [[at, word].filter(Boolean).join(' '), ...phrases] }, ...lines.slice(1)] };
};
/** What only one phrase can say. */
const special: Maker = (lines, it, _, { pick, roll }) => {
  const first = lines[0]!;
  const living = LIVING.test(first.kind);
  const has = (test: RegExp) => first.phrases.some((phrase) => test.test(phrase));
  const plus = (phrase: string): Line[] => [{ ...first, phrases: [...first.phrases, phrase] }, ...lines.slice(1)];
  const minus = (test: RegExp): Line[] => [{ ...first, phrases: first.phrases.filter((phrase) => !test.test(phrase)) }, ...lines.slice(1)];
  const at = roll();
  if (at < 0.22) {
    if (/text /.test(first.kind)) return undefined;
    const say = pick([`turn ${it.him} around`, `let ${it.him} look the other way`, `look the other way`, `make ${it.him} face the other way`, 'mirror it', `turn ${it.him} to the other side`]);
    return has(/^facing left$/) ? { say, idea: `now ${it.he} look${it.s} to the right`, lines: minus(/^facing left$/) } : { say: pick([say, `make ${it.him} look left`, 'facing left', `turn ${it.him} to the left`]), idea: `now ${it.he} look${it.s} to the left`, lines: plus('facing left') };
  }
  if (at < 0.37) return has(/^upside-down$/) ? { say: pick([`turn ${it.him} back`, `put ${it.him} back on ${it.his} feet`]), idea: `now ${it.he} ${it.is} the right way up again`, lines: minus(/^upside-down$/) } : { say: pick([`turn ${it.him} upside down`, `flip ${it.him}`, `make ${it.him} stand on ${it.his} head`, `upside down please`, `flip ${it.him} over`]), idea: `now ${it.he} ${it.is} upside down`, lines: plus('upside-down') };
  if (at < 0.45) { const side = pick(['left', 'right']); return has(/^tilted/) ? undefined : { say: pick([`tilt ${it.him} to the ${side}`, `tilt ${it.him} ${side}`, `lean ${it.him} to the ${side}`]), idea: `now ${it.he} lean${it.s} to the ${side}`, lines: plus(`tilted ${side}`) }; }
  if (at < 0.68) { const blue = pick(['', '', '', 'blue ', 'green ', 'pink ']); return !living || has(/^breathing/) ? undefined : { say: pick([`let ${it.him} breathe ${blue}fire`, `make ${it.him} breathe ${blue}fire`, `add ${blue}fire`, `${it.he} should breathe ${blue}fire`, `make ${it.him} spit ${blue}fire`]), idea: `now ${it.he} breathe${it.s} ${blue}fire`, lines: plus(`breathing ${blue}fire`) }; }
  if (at < 0.9) {
    const [tint, kind] = [pick(['white', 'white', 'pink', 'purple', 'gold', 'red', 'cyan']), pick(['angel', 'angel', 'butterfly', 'bat', 'dragon'])];
    if (has(/wings$/) || !['person', 'animal', 'object'].includes(first.kind)) return undefined;
    const plain = first.kind !== 'person';
    const say = pick([`give ${it.him} wings`, `add wings`, `with wings`, `${it.he} should have wings`]);
    const exact = pick([`give ${it.him} ${kind} wings`, `add ${tint} ${kind} wings`, `with ${kind} wings`]);
    return plain ? { say, idea: `now ${it.he} ${it.has} ${tint} wings`, lines: plus(`${tint} wings`) } : pick([true, false]) ? { say, idea: `now ${it.he} ${it.has} white wings`, lines: plus('white angel wings') } : { say: exact.replace(new RegExp(`${tint} (?=${kind})`), exact.startsWith('add') ? `${tint} ` : ''), idea: `now ${it.he} ${it.has} ${tint} ${kind} wings`, lines: plus(`${tint} ${kind} wings`) };
  }
  return first.kind !== 'person' ? undefined : pick([
    { say: pick([`make ${it.him} fat`, `make ${it.him} fatter`]), idea: `now ${it.he} ${it.is} fat`, word: 'fat' },
    { say: pick([`make ${it.him} strong`, `give ${it.him} muscles`, `make ${it.him} stronger`]), idea: `now ${it.he} ${it.is} strong`, word: 'strong' },
    { say: pick([`make ${it.him} a child`, `make ${it.him} younger`]), idea: `now ${it.he} ${it.is} a child`, word: 'child' },
    { say: pick([`make ${it.him} thin`, `make ${it.him} slimmer`]), idea: `now ${it.he} ${it.is} slim`, word: 'slim' },
  ].map(({ say, idea, word }): Change => { const phrases = first.phrases.map((phrase) => (isPose('person', phrase) ? phrase.split(' ').filter((said) => !['fat', 'strong', 'child', 'slim', 'tall', 'giant', 'dwarf'].includes(said)).join(' ') : phrase)).filter(Boolean); const start = phrases[0] && isPose('person', phrases[0]) ? phrases.shift()! : ''; return { say, idea, lines: [{ ...first, phrases: [[start, word].filter(Boolean).join(' '), ...phrases] }, ...lines.slice(1)] }; }));
};
const WORDS = ['happy birthday', 'i love you', 'thank you', 'hello', 'welcome', 'good luck', 'congrats', 'merry christmas', 'happy new year', 'good night', 'party', 'love', 'yes', 'wow', 'marry me', 'sorry', 'the end', 'open', 'sale', 'team', 'we won', 'go', 'peace', 'home', 'hi mom', 'be mine', 'smile', 'dream', '2027', 'miss you'];
const NAMES = 'anna maria david alex andrei elena mihai ioana sofia emma noah liam mia leo lucas julia laura max tom ben lisa sara nina paul daniel victor radu ana chris adi matei luca zoe eva oliver amelia'.split(' ');
const text: Maker = (lines, it, _, { pick, chance }) => {
  const words = chance(0.35) ? pick(NAMES) : chance(0.2) ? `happy birthday ${pick(NAMES)}` : pick(WORDS);
  const tint = pick(['gold', 'white', 'pink', 'cyan', 'red', 'yellow']);
  const at = lines.findIndex((line) => /text /.test(line.kind));
  if (words.length > 24) return undefined;
  const capitals = words.toUpperCase();
  if (at >= 0) {
    const changed = copy(lines);
    const old = /^(?:(\S+) )?text /.exec(changed[at]!.kind)!;
    if (chance(0.35)) {
      changed[at]!.kind = changed[at]!.kind.replace(/^(\S+ )?text/, `${tint} text`);
      return old[1] === tint ? undefined : { say: pick([`make the text ${tint}`, `${tint} letters`, `the letters should be ${tint}`, `make the letters ${tint}`]), idea: `now the letters are ${tint}`, lines: changed };
    }
    changed[at]!.kind = `${old[1] ?? 'white'} text ${capitals}`;
    return { say: pick([`change the text to ${words}`, `write ${words} instead`, `it should say ${words}`, `make it say ${words}`]), idea: `now it says ${capitals}`, lines: changed };
  }
  const where = pick(['above', 'above', 'below']);
  if (lines.length > 4 || lines.some((line) => line.where === where)) return undefined;
  const place = where === 'above' ? pick([`above ${it.him}`, `over ${it.him}`, 'at the top']) : pick([`below ${it.him}`, `under ${it.him}`]);
  return { say: `${pick(['write', 'add the text', 'add the words', 'write', 'put the text'])} ${words} ${place}`.trim(), idea: `now the ${words.includes(' ') ? 'words' : 'word'} ${capitals} ${words.includes(' ') ? 'shine' : 'shines'} ${where} ${it.him} in ${tint}`, lines: [...lines, { where, many: '', kind: `${tint} text ${capitals}`, phrases: [] }] };
};
/** Somebody else in the same role: "a bear instead". */
const swap: Maker = (lines, _, title, { pick, chance }, extras) => {
  const first = lines[0]!;
  const extra = pick(extras.filter(({ group }) => group === 'animal' || group === 'person' || group === 'flying'));
  if (!LIVING.test(first.kind) && !first.kind.startsWith('the ')) return undefined;
  const name = /^(?:an? |the )?([a-z]+)(?: |$)/.exec(title)?.[1];
  const named = lines.slice(1).findIndex((line) => { const said = nameOf(line); return said && line.kind.startsWith('the ') && PLACES[line.where]; }) + 1;
  const which = named > 0 && chance(0.4) ? named : 0;
  const old = which > 0 ? nameOf(lines[which]!)! : name;
  if (which === 0 && lines.length === 1 && !first.phrases.some((phrase) => SHARED.test(phrase))) return undefined; // that would be a new wish
  const [kind, ...phrases] = extra.line.split(', ');
  const kept = lines[which]!.phrases.filter((phrase) => /^(wearing|holding|carrying|facing)/.test(phrase));
  const changed = copy(lines);
  changed[which] = { ...lines[which]!, kind: kind!, phrases: [...phrases.filter((phrase) => !kept.some((other) => other.split(' ')[0] === phrase.split(' ')[0])), ...kept] };
  const some = a(extra.name);
  const say = which === 0 ? pick([`make it ${some}`, `${some} instead`, ...(old ? [`${some} instead of the ${old}`, `change the ${old} to ${some}`, `replace the ${old} with ${some}`, `make the ${old} ${some}`] : [])]) : pick([`${some} instead of the ${old}`, `change the ${old} to ${some}`, `replace the ${old} with ${some}`]);
  return { say, idea: `now it is ${some}${old ? ` instead of the ${old}` : ''}`, lines: changed };
};

const MAKERS: readonly (readonly [weight: number, Maker])[] = [[16, color], [12, partColor], [12, wear], [8, hold], [9, remove], [16, add], [7, ride], [14, setting], [5, count], [7, size], [5, other], [8, pose], [4, mood], [7, special], [7, text], [6, swap]];
const TOTAL = MAKERS.reduce((sum, [weight]) => sum + weight, 0);

const casual = (say: string, { chance, pick }: Dice): string => {
  if (chance(0.06) && /^(an?|two|three|some) |^(wearing|holding) /.test(say.replace(/^(add|with) /, ''))) return `${pick(['how about', 'what about'])} ${say.replace(/^(add|with) /, '')}`;
  if (chance(0.1) && !/^(can|now|and|please|the|it|he|she|they|i) ?/.test(say)) return `${pick(['now', 'please', 'ok now', 'and', 'can you', 'nice, now', 'great, but'])} ${say}`;
  return chance(0.08) && !/please|instead/.test(say) ? `${say} ${pick(['please', 'too', 'pls'])}` : say;
};

/** One change of a shape, or of a shape that has been changed before. Undefined if this one doesn't work out. */
export function change(source: Source, dice: Dice, extras: readonly Extra[]): { say: string; before: string; idea: string; after: string } | undefined {
  let lines = readLines(source.recipe);
  const it = talk(lines[0]!, source.title, dice);
  const once = (lines: Line[]): Change | undefined => {
    let at = dice.roll() * TOTAL;
    const [, make] = MAKERS.find(([weight]) => (at -= weight) < 0)!;
    return make(lines, it, source.title, dice, extras);
  };
  if (dice.chance(0.3)) lines = once(lines)?.lines ?? lines; // the second change in a row
  const made = once(lines);
  if (!made) return undefined;
  let { say, idea, lines: after } = made;
  if (dice.chance(0.12)) {
    const second = once(after);
    if (second && !/^(in |a |only|just)/.test(second.say) && second.say.split(' ').length > 2) [say, idea, after] = [`${say} and ${second.say}`, `${idea}, and ${second.idea.replace(/^now /, '')}`, second.lines];
  }
  const [before, recipe] = [writeLines(lines), writeLines(after)];
  return before === recipe ? undefined : { say: casual(say, dice), before, idea, after: recipe };
}
