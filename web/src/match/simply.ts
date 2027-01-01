// Understands simple requests for a change without any AI: "make it red", "add a moon above it", "without the hat". It either
// knows exactly what to do, or it gives nothing back, and then the small model gets the request.
import { letters, writable, LONGEST_WORDS } from '../kits/letters.ts';
import { SHARED, colorsIn, isPose, posed, readLines, recolored, replaceColor, writeLines, type Line } from '../kits/lines.ts';
import { COUNTS, SIZES, readPhrase } from '../kits/object.ts';
import { HATS, PROPS, SKETCHED_PROPS } from '../kits/people.ts';
import { COLORS } from '../kits/pen.ts';
import { SAID } from '../kits/phrases.ts';
import { GROUNDS, cook } from '../kits/recipe.ts';
import { RIDES } from '../kits/rides.ts';
import type { Library } from './library.ts';
import { MOODS, PLACES, SETTINGS, VERBS, WAYS } from './requests.ts';

/** What somebody would call another thing of the scene. */
export function nameOf({ kind, phrases }: Line): string | undefined {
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

const LIVING = /^(animal|cub|biped|bird|flyer|fish|octopus|person|bug)$/;
const HUE = Object.keys(COLORS).join('|');
const NUMBER = 'one|two|three|four|five';
const list = (names: Iterable<string>) => [...names].sort((a, b) => b.length - a.length).join('|');
/** People say "a hat" and mean one of ours. */
const CALLED: Readonly<Record<string, string>> = { hat: 'top hat', glasses: 'sunglasses', cap: 'baseball cap', 'wizards hat': 'wizard hat', 'party cap': 'party hat', gift: 'gift', present: 'gift', flowers: 'bouquet', rose: 'flower', guitar: 'guitar' };
const hats = Object.keys(HATS);
const props = Object.keys({ ...PROPS, ...SKETCHED_PROPS });
const named = (word: string, names: readonly string[]) => (names.includes(word) ? word : names.includes(CALLED[word] ?? '') ? CALLED[word]! : undefined);

type Rule = readonly [ask: RegExp, change: (lines: Line[], said: readonly (string | undefined)[], library: Library, title: string) => Line[] | undefined];
const rule = (ask: string, change: Rule[1]): Rule => [new RegExp(`^(?:${ask})$`), change];
const GIVE = '(?:add|with|put|and|how about|what about|give IT|let IT (?:wear|hold|have|carry)|make IT (?:wear|hold)|IT (?:should|must) (?:wear|hold|have|carry)|IT needs|can IT (?:wear|hold|have|carry))';
const MAKE = '(?:make|let|have) IT(?: be| look)?|IT (?:should|must)(?: be| look)?|can IT(?: be)?|now';
const without = (line: Line, verb: string): Line => ({ ...line, phrases: line.phrases.filter((phrase) => !phrase.startsWith(`${verb} `)) });
/** The moods of people as the faces of animals. */
const FACES: Readonly<Record<string, string>> = { smiling: 'happy', laughing: 'happy', sad: 'sad', crying: 'sad', angry: 'angry', surprised: 'surprised', tired: 'sleepy' };
const first = (lines: readonly Line[], change: (line: Line) => Line | undefined): Line[] | undefined => { const changed = change(lines[0]!); return changed && [changed, ...lines.slice(1)]; };
const toggle = (line: Line, phrase: string): Line => ({ ...line, phrases: line.phrases.includes(phrase) ? line.phrases.filter((one) => one !== phrase) : [...line.phrases, phrase] });
/** The phrases that are about "hat", "roof" or "wings". */
const about = (line: Line, noun: string): number[] => line.phrases.flatMap((phrase, i) => { const words = phrase.split(' '); return words.includes(noun) || ` ${phrase} `.includes(` ${noun} `) || words.includes(noun.replace(/s$/, '')) ? [i] : []; });

/** If somebody means the main thing: "make the cat blue". In "a man with a dog" that is the man, and not the dog. */
const isMain = (title: string, noun: string): boolean => ` ${title.toLowerCase().split(/ (?:with|and|or|on|in|at|of|under|over|behind|next|riding|holding|wearing|fighting|chasing|walking|eating|from|to|for|by|near) /)[0]!} `.includes(` ${noun} `);

/** One part in another color. The part is there already, or the kit knows it, like the shoes of a person. */
function tint(lines: Line[], noun: string, color: string, title: string): Line[] | undefined {
  const at = lines.findIndex((line) => about(line, noun).length > 0 || nameOf(line) === noun);
  if (at < 0 && isMain(title, noun)) return first(lines, (line) => recolored(line, color));
  if (at < 0) return /^(person|animal|bird|cub|face|car|bike)$/.test(lines[0]!.kind) && noun !== 'one' ? [{ ...lines[0]!, phrases: [...lines[0]!.phrases, `${color} ${noun}`] }, ...lines.slice(1)] : undefined;
  const line = lines[at]!;
  const parts = about(line, noun);
  const changed = parts.length === 0 || (at > 0 && nameOf(line) === noun) ? recolored(line, color) : { ...line, phrases: line.phrases.map((phrase, i) => {
    if (!parts.includes(i)) return phrase;
    const [from] = colorsIn(phrase);
    if (from) return replaceColor(phrase, from, color);
    const words = phrase.split(' ');
    const start = words.indexOf(noun.split(' ')[0]!);
    return [...words.slice(0, start), color, ...words.slice(start)].join(' ');
  }) };
  return changed && lines.map((other, i) => (i === at ? changed : other));
}

function remove(lines: Line[], noun: string): Line[] | undefined {
  const last = noun.split(' ').at(-1)!;
  const worn = lines[0]!.phrases.findIndex((phrase) => /^(wearing|holding|carrying|breathing) /.test(phrase) && phrase.split(' ').some((word) => word === last || word === `${last}s` || CALLED[noun]?.split(' ').includes(word)));
  if (worn >= 0) return first(lines, (line) => ({ ...line, phrases: line.phrases.filter((_, i) => i !== worn) }));
  const names = [noun, noun.replace(/s$/, ''), noun.replace(/ies$/, 'y')];
  const kept = lines.filter((line, i) => i === 0 || !names.includes(nameOf(line) ?? ''));
  if (kept.length < lines.length) return kept;
  const without = lines.map((line) => { const parts = about(line, noun); return { ...line, phrases: line.phrases.filter((_, i) => !parts.includes(i) || (i === 0 && line.kind === 'object')) }; });
  return without.some((line, i) => line.phrases.length < lines[i]!.phrases.length) ? without : undefined;
}

/** "A bear instead of the cat": somebody else in the same role, with the same hat. */
function swap(lines: Line[], old: string | undefined, name: string, library: Library, title: string): Line[] | undefined {
  const written = old ? lines.findIndex((line) => /\btext /.test(line.kind) && line.kind.includes(writable(old))) : -1;
  if (written >= 0) return writable(name) ? lines.map((line, i) => (i === written ? { ...line, kind: line.kind.replace(writable(old!), writable(name)) } : line)) : undefined;
  const entry = library.named(name);
  const at = old ? lines.findIndex((line, i) => i > 0 && nameOf(line) === old) : 0;
  if (!entry || (at < 0 && !isMain(title, old!))) return undefined;
  const line = lines[Math.max(0, at)]!;
  const kept = line.phrases.filter((phrase) => /^(wearing|holding|carrying|facing)\b/.test(phrase));
  return lines.map((other) => (other === line ? { ...line, kind: `the ${entry.names[0]!}`, phrases: kept } : other));
}

const STEPS = ['tiny', 'small', '', 'big', 'huge'];
const FAMILIES: Readonly<Record<string, readonly [test: RegExp, up: boolean]>> = {
  longer: [/\blong\b/, true], shorter: [/\blong\b/, false], bigger: [/\bbig\b/, true], larger: [/\bbig\b/, true], smaller: [/\bbig\b/, false], thicker: [/\bthick\b/, true], thinner: [/\bthick\b/, false],
  taller: [/\btall\b/, true], flatter: [/\btall\b/, false], wider: [/\bwide\b/, true], narrower: [/\bwide\b/, false], fatter: [/\bstout\b/, true],
}; // prettier-ignore
/** One part a step larger or smaller, on the scale of its kit. */
function resize(lines: Line[], noun: string, how: string): Line[] | undefined {
  const [family, up] = FAMILIES[how]!;
  const at = lines.findIndex((line, i) => about(line, noun).length > 0 || (i > 0 && nameOf(line) === noun) || SAID[line.kind]?.slots.some(({ nouns, levels }) => nouns.includes(noun) && levels));
  const line = lines[at];
  if (!line) return undefined;
  const put = (changed: Line) => lines.map((other, i) => (i === at ? changed : other));
  const step = (words: readonly string[], now: string) => words[words.indexOf(now) + (up ? 1 : -1)];
  if (at > 0 && nameOf(line) === noun) {
    const words = line.many.split(' ').filter(Boolean);
    const now = words.find((word) => Object.hasOwn(SIZES, word)) ?? '';
    const next = step(STEPS, now);
    return next === undefined ? undefined : put({ ...line, many: [...words.filter((word) => word !== now), next].filter(Boolean).join(' ') });
  }
  const [part] = about(line, noun);
  const said = part === undefined ? [noun] : line.phrases[part]!.split(' ');
  const scale = line.kind === 'object' ? (/big/.test(family.source) ? STEPS : undefined) : SAID[line.kind]?.slots.filter(({ nouns }) => nouns.includes(noun)).flatMap(({ levels }) => Object.values(levels ?? {}).flat()).map((axis) => axis.map(([word]) => word)).find((words) => words.includes('') && family.test(words.join(' ')));
  if (!scale) return undefined;
  const now = said.find((word) => scale.includes(word)) ?? '';
  const next = step(scale, now);
  if (next === undefined || next === 'no') return undefined;
  const rest = said.filter((word) => word !== now || !now);
  const start = Object.hasOwn(COUNTS, rest[0]!) ? 1 : 0;
  const phrase = [...rest.slice(0, start), ...(next ? [next] : []), ...rest.slice(start)].join(' ');
  return put({ ...line, phrases: part === undefined ? [...line.phrases, phrase] : line.phrases.map((other, i) => (i === part ? phrase : other)) });
}

/** Something new, at the place that somebody said or where such things usually are. */
function add(lines: Line[], [count, size, thing, place]: readonly (string | undefined)[], library: Library): Line[] | undefined {
  if (Object.hasOwn(GROUNDS, thing!) && !place) return [...lines.filter((line) => !Object.hasOwn(GROUNDS, line.kind)), { where: 'below', many: '', kind: thing!, phrases: [] }];
  const where = place ? Object.entries(PLACES).find(([, [asks]]) => asks.includes(place))?.[0] : undefined;
  if ((place && !where) || lines.length > 5) return undefined;
  const part = count && !place ? about(lines[0]!, thing!).filter(() => Object.hasOwn(COUNTS, count)) : [];
  if (part.length > 0) return first(lines, (line) => ({ ...line, phrases: line.phrases.map((phrase, i) => (i === part[0] ? [count, ...phrase.split(' ').filter((word) => !Object.hasOwn(COUNTS, word))].join(' ') : phrase)) }));
  const [start, ...rest] = thing!.split(' ');
  const color = Object.hasOwn(COLORS, start!) && rest.length > 0 ? start! : '';
  const entry = library.named(thing!) ?? (color ? library.named(rest.join(' ')) : undefined);
  if (!entry) return undefined;
  const usual = /^(flyer|bird)\b/.test(entry.recipe) ? 'above' : 'right';
  const many = [count && count !== 'one' && Object.hasOwn(COUNTS, count) ? count : '', size && Object.hasOwn(SIZES, size) ? size : ''].filter(Boolean).join(' ');
  return [...lines, { where: where ?? usual, many, kind: `the ${entry.names[0]!}`, phrases: color && !library.named(thing!) ? [color] : [] }];
}

const RULES: readonly Rule[] = [
  rule(`(?:(?:make|paint|turn|color|colour) IT |change (?:the colou?r|IT) to |i want IT in |i want IT |(?:now )?in |IT should be |all )?(${HUE})(?: one| version)?(?: instead)?|an? (${HUE}) (?:one|version)`, (lines, [color, one]) => first(lines, (line) => recolored(line, (color ?? one)!))),
  rule(`(?:make|paint|turn|change|color|colour) (?:the|ITS) ([a-z ]+?) (?:to |in )?(${HUE})|(?:the|ITS) ([a-z ]+?) (?:should|must|could|can) be (${HUE})|can (?:the|ITS) ([a-z ]+?) be (${HUE})`, (lines, [a, b, c, d, e, f], _, title) => tint(lines, (a ?? c ?? e)!, (b ?? d ?? f)!, title)),
  rule(`${GIVE} (?:an? |some )?(?:(${HUE}) )?(${list([...hats, 'hat', 'glasses', 'cap'])})(?: on (?:IT|ITS head|top))?`, (lines, [color, hat]) => { const name = named(hat!, hats); return name && !/text /.test(lines[0]!.kind) ? first(lines, (line) => ({ ...without(line, 'wearing'), phrases: [...without(line, 'wearing').phrases, `wearing ${color ? `${color} ` : ''}${name}`] })) : undefined; }),
  rule(`${GIVE} (?:an? |some )?(?:(${HUE}) )?(${list([...props, 'present', 'flowers', 'rose'])})(?: in ITS hands?)?`, (lines, [color, prop]) => { const name = named(prop!, props); return name && (LIVING.test(lines[0]!.kind) || lines[0]!.kind.startsWith('the ')) ? first(lines, (line) => ({ ...without(line, 'holding'), phrases: [...without(line, 'holding').phrases, `holding ${color ? `${color} ` : ''}${name}`] })) : undefined; }),
  rule(`(?:with |give IT |add )?(?:an? )?(${HUE}) ([a-z]+(?: [a-z]+)?)`, (lines, [color, noun], _, title) => (lines.some((line) => about(line, noun!).length > 0) || isMain(title, noun!) ? tint(lines, noun!, color!, title) : undefined)),
  rule(`(?:put|let|set) IT (?:(?:ride|sit|stand|fly|surf|balance|float) )?(on|in) (?:an? |the )?(${list(Object.keys(RIDES))})`, (lines, [where, seat]) => [...lines.filter((line) => line.where !== 'on' && line.where !== 'in'), { where: where!, many: '', kind: seat!, phrases: [] }]),
  rule('(?:remove|delete|erase|without|take away|take off|get rid of|no) (?:the |ITS |that |an? )?([a-z ]+?)(?: away| off)?|take (?:the |ITS |that )([a-z ]+?) (?:away|off)', (lines, [a, b]) => remove(lines, (a ?? b)!)),
  rule(`(?:make IT |make that |i want |make |what about |how about )?(${NUMBER})(?: of (?:them|it|those|these|IT))?|(?:only|just) (one)(?: of (?:them|those|these|IT))?`, (lines, [count, one]) => first(lines, (line) => ({ ...line, many: [count === 'one' || one ? '' : count!, ...line.many.split(' ').filter((word) => !Object.hasOwn(COUNTS, word))].filter(Boolean).join(' ') }))),
  rule('(?:add )?(?:another one|one more|another)', (lines) => first(lines, (line) => { const words = line.many.split(' ').filter(Boolean); const next = { one: 'two', two: 'three', three: 'four', four: 'five' }[words.find((word) => Object.hasOwn(COUNTS, word)) ?? 'one']; return next && !/text /.test(line.kind) ? { ...line, many: [next, ...words.filter((word) => !Object.hasOwn(COUNTS, word))].join(' ') } : undefined; })),
  rule(`(?:${MAKE}) (${list([...Object.keys(VERBS), ...Object.values(VERBS)])})`, (lines, [does]) => first(lines, (line) => posed(line, Object.keys(VERBS).find((word) => word === does || VERBS[word] === does)!))),
  rule(`(?:${MAKE}) (${list(Object.values(MOODS).flat())})|IT (?:looks?|seems?|feels?|is|are) (?:so |very |really |a bit |a little )?(${list(Object.values(MOODS).flat())})(?: today| tonight)?`, (lines, [says, is]) => first(lines, (line) => {
    const mood = Object.keys(MOODS).find((word) => MOODS[word]!.includes((says ?? is)!))!;
    const face = FACES[mood];
    if (['animal', 'cub'].includes(line.kind) && face) return { ...line, phrases: [...line.phrases.filter((phrase) => !/^(?:happy|sad|angry|sleepy|surprised) face$/.test(phrase)), `${face} face`] };
    if (line.kind !== 'person') return undefined;
    const phrases = line.phrases.map((phrase) => (isPose('person', phrase) ? phrase.split(' ').filter((word) => !Object.hasOwn(MOODS, word)).join(' ') : phrase)).filter(Boolean);
    const pose = phrases[0] && isPose('person', phrases[0]) ? phrases.shift()! : '';
    return { ...line, phrases: [[pose, mood].filter(Boolean).join(' '), ...phrases] };
  })),
  rule('(?:(?:turn|let|make) IT (?:to the |look (?:to the )?|face (?:to the )?)|facing |look (?:to the )?|turn )(left|right)', (lines, [side]) => first(lines, (line) => (line.phrases.includes('facing left') === (side === 'left') ? undefined : toggle(line, 'facing left')))),
  rule(`(?:(?:make|with|give IT|a|the|ITS|IT needs) )*(${Object.keys(FAMILIES).join('|')}) ([a-z]+(?: [a-z]+)?)|(?:make )?(?:the|ITS) ([a-z]+(?: [a-z]+)?) (?:(?:should|must|could|can) be |a bit |much )?(${Object.keys(FAMILIES).join('|')})`, (lines, [how, noun, other, more]) => resize(lines, (noun ?? other)!, (how ?? more)!)),
  rule('(?:replace|swap) (?:the |ITS )?([a-z ]+?) (?:with|for) (?:an? |the )?([a-z ]+)|(?:change|turn|make) the ([a-z ]+?) (?:in)?to (?:an? )?([a-z ]+)|make the ([a-z]+) an? ([a-z ]+)', (lines, [a, b, c, d, e, f], library, title) => swap(lines, (a ?? c ?? e)!, (b ?? d ?? f)!, library, title)),
  rule('(?:an? )?([a-z ]+?) instead(?: of (?:the |ITS |an? )?([a-z ]+))?|make IT an? ([a-z ]+)', (lines, [name, old, one], library, title) => swap(lines, old, (name ?? one)!, library, title)),
  rule('(?:only|just) the ([a-z ]+)|remove everything except the ([a-z ]+)', (lines, [a, b], _, title) => (lines.length > 1 && isMain(title, (a ?? b)!) ? lines.slice(0, 1) : undefined)),
  rule(`(?:make IT|IT should|let IT) say (.+?)(?: in (${HUE}))?|write (.+) instead|change the (?:text|words?) to (.+)`, (lines, [a, color, b, c]) => {
    const text = writable((a ?? b ?? c)!);
    const at = lines.findIndex((line) => /\btext /.test(line.kind));
    return at >= 0 && text && text.length <= LONGEST_WORDS ? lines.map((line, i) => (i === at ? { ...line, kind: (color ? recolored(line, color)! : line).kind.replace(/\btext .*/, `text ${text}`) } : line)) : undefined;
  }),
  rule('(?:tilt|lean) IT (?:to the )?(left|right)', (lines, [side]) => first(lines, (line) => ({ ...line, phrases: [...line.phrases.filter((phrase) => !phrase.startsWith('tilted')), `tilted ${side}`] }))),
  rule('turn IT around|turn around|mirror IT|(?:let IT )?look the other way|make IT face the other way|turn IT to the other side', (lines) => first(lines, (line) => toggle(line, 'facing left'))),
  rule('(?:turn IT |put IT |flip IT )?upside down|flip IT(?: over)?|make IT stand on ITS head', (lines) => first(lines, (line) => toggle(line, 'upside-down'))),
  rule(`(?:(?:let|make) IT (?:breathe|spit)|add|with|IT should breathe) (?:(${HUE}) )?fire`, (lines, [color]) => (LIVING.test(lines[0]!.kind) || lines[0]!.kind.startsWith('the ') ? first(lines, (line) => ({ ...without(line, 'breathing'), phrases: [...without(line, 'breathing').phrases, `breathing ${color ? `${color} ` : ''}fire`] })) : undefined)),
  rule(`(?:give IT|add|with|IT should have|IT needs) (?:(${HUE}) )?(?:(angel|butterfly|bat|dragon) )?wings`, (lines, [color = 'white', kind = 'angel']) => first(lines, (line) => (!['person', 'animal', 'object'].includes(line.kind) ? undefined : { ...line, phrases: [...line.phrases.filter((phrase) => !/wings$/.test(phrase)), line.kind === 'person' ? `${color} ${kind} wings` : `${color} wings`] }))),
  rule('(?:write|(?:add|put) the (?:text|words?|name)) (.+?) (above|over|below|under|at the top|at the bottom)(?: IT)?', (lines, [words, place]) => {
    const text = writable(words!);
    const where = /above|over|top/.test(place!) ? 'above' : 'below';
    return text && text.length <= LONGEST_WORDS && letters(text) ? [...lines.filter((line) => line.where !== where), { where, many: '', kind: `gold text ${text}`, phrases: [] }] : undefined;
  }),
];

/** "I like blue more", "our team plays in green": only the color is new. */
const ALSO = "(?:but|i|we|you|it|he|she|they|mine|ours|hers|my|his|her|our|the|a|real|usual|usually|one|ones|favou?rite|colou?r|is|are|was|were|would|should|be|prefer|likes?|loves?|hates?|don't|had|in|only|always|really|much|son|daughter|kids?|wife|husband|mum|mom|dad|team|school|club|flag|plays?|wears?|not|bit|more|better|best|mind|nicer|looks?|fits|too)";
const TASTE = new RegExp(`^(?=.*\\b(?:prefer|likes?|loves?|hates?|had|favou?rite|colou?r|is|are|be|better|more|nicer|plays?|wears?)\\b)(?:${ALSO} )*(${HUE})(?: ${ALSO})*$`);
/** "In my town the stripes are blue" and "mine has a blue roof". */
const PAINTED = new RegExp(`\\b(?:the|his|her|its|their|my|our) ([a-z]+) (?:is|are|was|were|would be|should be|must be|looks?) (?:usually |always |actually |really |better |nicer |supposed to be )?(?:in )?(${HUE})(?: in [a-z ]+)?$`);
const HAVING = new RegExp(`\\b(?:has|have|had|wants?|prefer|likes?|needs?|wears?|wore) (?:an? )?(${HUE}) ([a-z]+)$`);
/** What a remark about a color asks for: "mine has a blue roof" means "make the roof blue". */
export function colorWish(wish: string): string | undefined {
  const text = wish.toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim();
  const [taste, painted, having] = [TASTE, PAINTED, HAVING].map((pattern) => pattern.exec(text));
  if (/\b(?:hates?|don't|not)\b/.test(text)) return undefined; // then it should be another color
  return taste ? `make it ${taste[1]}` : painted ? `make the ${painted[1]} ${painted[2]}` : having ? `make the ${having[2]} ${having[1]}` : undefined;
}

const PLACE = list(Object.values(PLACES).flatMap(([asks]) => asks));
const ADD = new RegExp(`^(?:(?:add|put|place|draw|with|and|how about|what about) )(?:(an?|the|some|another|${NUMBER}) )?(?:(${Object.keys(SIZES).join('|')}) )?([a-z]+(?: [a-z]+){0,3}?)(?: (${PLACE}))?$`);
const MORE = new RegExp(`^(?:(an?|${NUMBER}) )(?:(${Object.keys(SIZES).join('|')}) )?([a-z]+(?: [a-z]+){0,3}?) (${PLACE})$`);

const POLITE = /^(?:(?:ok|okay|and|but|then|also|please|yes|great|nice|cool|can you|could you|can we|lets|let's|i want you to|maybe|just|now)[, ]+)+(?=\S+ \S)/;
/** Without "please" and the like, and with IT for whatever is in the sky. */
export const bare = (wish: string): string =>
  wish.toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim().replace(POLITE, '').replace(/(?: (?:please|pls|now|too))+$/, '')
    .replace(/\bher\b(?= (?:[a-z]+ )?(?:hair|heads?|hats?|hands?|dress|gown|shirt|skirt|coat|shoes|boots|legs?|arms?|eyes?|face|skin|wings|tail|ears?|nose|mouth|crown|body|belly|horns?|neck|beak|feet|back|robe|suit|paws?)\b)/g, 'ITS')
    .replace(/\b(?:it|him|her|them|this|he|she|they)\b/g, 'IT').replace(/\b(?:its|his|their)\b/g, 'ITS');
const SETTING = new Map(SETTINGS.flatMap((setting) => setting[0].map((ask) => [bare(ask), setting] as const)));
const WAY = new Map(Object.entries(WAYS).flatMap(([way, [asks]]) => asks.map((ask) => [bare(ask), way] as const)));

/** The recipe after a change, or nothing if it isn't clear what to do. The recipe has to be in phrases. */
export function simply(recipe: string, wish: string, library: Library, title = ''): string | undefined {
  const drawn = (text: string) => { try { return JSON.stringify(cook('x', text, library.known).parts); } catch { return ''; } };
  const before = drawn(recipe);
  const lines = readLines(recipe);
  const text = bare(colorWish(wish) ?? wish);
  const good = (changed: Line[] | undefined): string | undefined => {
    const after = changed && writeLines(changed);
    const shape = after && drawn(after);
    return shape && shape !== before ? after : undefined; // a change that nobody sees isn't one
  };
  const setting = SETTING.get(text) ?? SETTING.get(text.replace(/ (?:(?:above|over) IT|in the sky)$/, ''));
  if (setting) {
    const more = readLines(`x\n${setting[2]}`).slice(1);
    return good([...lines.filter((line) => !more.some((other) => other.where === line.where)), ...more]);
  }
  const way = WAY.get(text);
  if (way) return good([...lines.filter((line) => line.where !== 'on' && line.where !== 'in'), { where: way.split(' ')[0]!, many: '', kind: way.split(' ').slice(1).join(' '), phrases: [] }]);
  for (const [ask, change] of RULES) {
    const said = ask.exec(text);
    const after = said && good(change(lines, said.slice(1), library, title));
    if (after) return after;
  }
  const added = ADD.exec(text) ?? MORE.exec(text);
  const after = added && good(add(lines, added.slice(1), library));
  if (after) return after;
  // "Make it red and add a moon"
  for (const and of [...text.matchAll(/ and /g)].map((match) => match.index)) {
    const [one, two] = [text.slice(0, and), text.slice(and + 5)];
    if (Object.hasOwn(COLORS, two)) continue; // "in red and green" is one wish, and not a simple one
    const half = simply(recipe, one, library, title);
    const whole = half && simply(half, two, library, title);
    if (whole) return whole;
  }
  return undefined;
}
