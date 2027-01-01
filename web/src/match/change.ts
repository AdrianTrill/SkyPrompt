// Follow-ups to what is in the sky: "make it blue", "add a moon", "without the hat". The small model then gets the recipe
// of the present shape together with the wish, and writes a new one.
import { COLORS, isColor } from '../kits/pen.ts';
import { SHARED, isPhrases, posed, readLines, recolored, writeLines, type Line } from '../kits/lines.ts';
import { SAID } from '../kits/phrases.ts';
import { cook } from '../kits/recipe.ts';
import { RIDES } from '../kits/rides.ts';
import { inPhrases } from '../kits/thing.ts';
import type { Library } from './library.ts';
import { MOODS } from './requests.ts';
import { colorWish } from './simply.ts';
import { plainWords } from './words.ts';

const IT = '(?:it|him|her|them|this|that|these|those|everything|everyone|all|the|its|his|their)';
const NEAR = '(?:on|in|under|behind|beside|next to|around|above|over|below|in front of|to|left of|right of)';
const POLITE = "(?:(?:ok|okay|and|but|then|also|please|no(?! more)|yes|great|nice|cool|can you|could you|can we|let's|lets|i want you to|you should|maybe|just)[, ]+)*";
const HUE = `(?:(?:light|dark|bright) )?(?:${Object.keys(COLORS).join('|')}|gray|golden)`;
const END = '(?: (?:please|pls|now|too|instead))*';
const NUMBER = '(?:one|two|three|four|five)';
const DO = '(?:make|turn|paint|color|colour|give|let|put|move|add|remove|with|without|it|he|she|they|write|change|the)';
const CHANGES = [
  // "make it blue", "give him a hat", "without the moon"
  `(?:make|turn|paint|color|colour|give|let|rotate|flip|tilt|lean|lay|dress|have|surround|mirror|i want|i would like) ${IT}\\b(?! all$).*`,
  '(?:put|move|now|and|remove|erase|replace|swap|without|with|how about|what about|get rid of)\\b.+', '(?:add|delete)\\b(?! to| button| friend| icon).+',
  `change (?:${IT}|colou?rs?|to)\\b.*`, `take (?:off|away|${IT})\\b.*`, 'look (?:left|right|the other way|at me)', 'facing (?:left|right)', `upside down${END}`,
  'write .+ (?:above|over|below|under|next to|at the|on|instead).*',
  `(?:he|she|it|they) (?:should|must|needs?|could|has to|have to)\\b.*`, 'can (?:he|she|it|they)\\b.*', '(?:the|his|her|its|their) .+ should\\b.*', 'can (?:the|his|her|its|their) .+ be\\b.*',
  // "longer legs", "two of them", "a red one"
  `(?:an? )?(?:much )?(?:bigger|smaller|larger|longer|shorter|taller|thicker|thinner|fatter|rounder|wider|flatter|narrower|higher)(?: [a-z]+)?(?: [a-z]+)?${END}(?: and .+)?`,
  `(?:${NUMBER} |some |a few |many )?more(?: [a-z]+)?${END}`, `(?:only|just) (?:${NUMBER}|the [a-z]+(?: [a-z]+)?)${END}`, `(?:make |i want )?${NUMBER}(?: of (?:them|these|those|it))?${END}(?: and .+)?`,
  `(?:(?:in|all|everything) )*${HUE}${END}(?: and ${DO}\\b.+)?`, `(?:an?|the) ${HUE} (?:one|version)${END}(?: and .+)?`,
  // "a moon above it", "a bear instead of the cat", "on the beach"
  `(?!.* (?:with|that|and) )(?:an?|some|two|three|four|five|[a-z]+s) (?:[a-z]+ ){0,3}(?:${NEAR} (?:it|him|her|them)|all around|everywhere|in the (?:background|front|back))${END}`,
  `(?!.* (?:with|that) )(?:an? )?(?:[a-z]+ ){1,3}instead(?: of (?:the|it|him|her|this|that)\\b.*)?(?: and .+)?`,
  `(?:in the (?:rain|snow|sun|city|forest|woods|garden|mountains|desert|sea|sky|dark|night)|at (?:night|sunset|the beach)|on (?:the |an? )?(?:beach|moon|street|road|grass|snow|sand|water|ocean|sea|meadow|cloud|skateboard|surfboard|skis|sled|swing|rocket|ball|broom|ice)|under (?:the |an? )?(?:rainbow|moon|stars|sun|tree|umbrella))${END}(?: and .+)?`,
];
const CHANGE = new RegExp(`^${POLITE}(?:${CHANGES.join('|')})$`);
const AGAIN = new RegExp(`^${POLITE}(?:(?:try |do (?:it|that) )?(?:again|once more)|another (?:one|idea|try|version|design|way)|(?:something|try something) (?:else|different|new)|different(?:ly)?|(?:a )?new idea|not like that)(?: please)?$`);
const BACK = /^(?:please )?(?:undo(?: it| that)?|(?:go |no go )?back|(?:the )?(?:previous|last|old) one|revert)(?: please)?$/;
const PART = new RegExp(`^${POLITE}(?:${HUE}) ([a-z]+)${END}(?: and .+)?$`);

const plainText = (wish: string) => wish.toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim();

/** What a wish means for the shape that is in the sky: change it, design it anew, or go back to the one before. */
export function followUp(wish: string, recipe = ''): 'change' | 'again' | 'back' | undefined {
  const text = plainText(wish);
  if (BACK.test(text)) return 'back';
  if (AGAIN.test(text)) return 'again';
  // "Red shoes" is about the shoes that somebody in the sky wears, or about nothing that is there.
  const part = PART.exec(text)?.[1]?.replace(/^(letters|words)$/, 'text');
  return CHANGE.test(text) || (part && recipe.split(/[^a-z]+/).includes(part)) ? 'change' : undefined;
}

const SAYS = "(?:(?:and|but|so|oh|wow|cool|nice|great|ok|okay|hey|hm+|no|yes|yeah|well|maybe|actually|sorry|today|now|i|we|you|think|thought|guess|bet|hope|wish|want|prefer|remember|imagined?|know|see|like|love|hate|don't|didn't|that|if|because)[, ]+){0,5}";
const ASKS = "(?:(?:what|why|where|when|how|is|isn't|are|aren't|was|does|doesn't|do|did|can|can't|could|couldn't|should|shouldn't|will|won't|would|wouldn't|has|hasn't|give|let|make|poor|for|to|of|with|all)[, ]+){0,4}";
const IS = "(?:is|are|was|were|isn't|aren't|should(?:n't)?|could|must|would|looks?|has|have|had|needs?|can(?:'t)?|seems?|went|fell|broke)";
const REMARK = new RegExp(`^${SAYS}(?:${[
  // "he looks sad today", "isn't she cold?", "her eyes should glow", "mine has a blue roof"
  `${ASKS}(?:he|she|his|her|him)(?:'s|'ll|'d)?\\b.+`, `${ASKS}(?:they(?! lived| say| call)|their|them)(?:'re|'ll|'d)?\\b.+`, `(?:mine|ours|hers|yours|this one|that one) ${IS}\\b.+`,
  // "it looks lonely", but no sayings such as "it takes two" and nothing about the weather
  "it (?!is |takes |was |rain|snow|gets |does |never |all |smells |works |slipped |warms |hurts |depends )[a-z']+ .+",
  `it(?:'s| is) (?:${HUE}|too(?! late)|so|for|very|really|rather|usually|supposed to|missing|a bit|a little|on|from|not [a-z]+ enough|.+ now$)\\b.*`,
  // "too big", "not scary enough"
  '(?:way |much |a bit |a little )?too (?:(?:big|small|large|long|short|tall|thick|thin|fat|dark|bright|high|low|scary|cute|sad|boring|simple|plain|little|close|colou?rful)\\b.*|many|much|few)', 'not [a-z]+ enough', '(?:looks|seems) (?!can\\b).+',
  'there should (?:also )?be .+',
].join('|')})$`);
const ABOUT = [
  new RegExp(`\\b(?:the|my|our|your|these|those) (?:[a-z]+ )?([a-z]+) ${IS}\\b`, 'g'), // "the stripes are blue"
  new RegExp(`\\b(?:is|are|isn't|aren't) (?:the|these|those) (?:[a-z]+ )?([a-z]+) (?:so|too|not|for|like|missing|gone)\\b`, 'g'), // "why are the legs so short"
  new RegExp(`\\b(?:don't|do not|hate|nobody|lose|less|no)\\b.* the ([a-z]+)\\b`, 'g'), // "nobody needs the hat"
  new RegExp(`\\b(?:have|has|had|wants?|prefer|likes?|needs?) (?:an? )?(?:(?:${HUE}|long|longer|short|shorter|curly|big|bigger|small|smaller) )+([a-z]+)$`, 'g'), // "I have red hair"
];

/** If somebody only says something about what is in the `sky`, without asking for anything: "he looks sad today", "the hat is ugly". */
export function isRemark(wish: string, sky: string): boolean {
  const text = plainText(wish);
  if (REMARK.test(text) || colorWish(text)?.startsWith('make it')) return true;
  const there = new Set(plainText(sky).split(/[ -]/).flatMap((word) => [word, `${word}s`, word.replace(/s$/, '')]));
  return ABOUT.some((pattern) => [...text.matchAll(pattern)].some(([, thing]) => there.has(thing!)));
}

const COLORED = new RegExp(`^${POLITE}(?:(?:make|paint|turn|color|colour) (?:it|him|her|them) |in )?(${Object.keys(COLORS).join('|')})${END}$`);
const SEATED = new RegExp(`^${POLITE}(?:put|let|set) (?:it|him|her|them) (?:(?:ride|stand|sit|fly|surf|balance) )?((?:on|in) .+?)${END}$`);
const GIVEN = new RegExp(`^${POLITE}(?:add|with|put|give (?:it|him|her|them)|let (?:it|him|her|them) (?:wear|hold)) (an? [a-z ]+?)(?: (?:on|in) (?:it|him|her|them|(?:its|his|her|the) (?:head|hand|paw)))?${END}$`);

/** A simple change as one wish, which needs no language model: "cat" and "give it a crown" become "cat with a crown". */
export function inOne(title: string, wish: string): string | undefined {
  const text = plainText(wish);
  const color = COLORED.exec(text)?.[1];
  if (color) return `${color} ${title.replace(new RegExp(`^(?:${Object.keys(COLORS).join('|')}) `), '')}`;
  const seat = SEATED.exec(text)?.[1];
  if (seat) return `${title} ${seat}`;
  const given = GIVEN.exec(text)?.[1];
  return given && `${title} with ${given}`;
}

const PLACED = /^(on|in|with|right|left|close|leash|above|top|below|behind|front|around|carrying) (.*)$/s;
/** "top hat red" is how the short notation says "red top hat". */
const colorFirst = (thing: string): string => {
  const words = thing.split(' ');
  return words.length > 1 && thing !== 'ice cream' && isColor(words.at(-1)!) ? `${words.at(-1)} ${words.slice(0, -1).join(' ')}` : thing;
};

/** Any recipe in phrases, so that it can be changed. What was drawn without words is used by its name. */
export function readable(title: string, recipe: string, library: Library): string | undefined {
  const thing = (said: string, name = ''): string | undefined => {
    if (isPhrases(said) || /^(?:[a-z]+ )*text /.test(said)) return said; // "big red text SOLD"
    const words = inPhrases(said);
    if (words) return words;
    const entry = library.entries.find((entry) => entry.recipe === said);
    if (entry) return `the ${entry.names[0]!}`;
    // A shape of the library in another color.
    const [color, ...rest] = name.split(' ');
    const plain = color && isColor(color) ? library.named(rest.join(' ')) : undefined;
    return plain ? `the ${plain.names[0]!}, ${color}` : undefined;
  };
  const [first, ...rest] = recipe.split(/[;\n](?=(?:wears|holds|on|in|with|right|left|close|leash|above|top|below|behind|front|around|carrying) )/);
  let main = thing(first!, title);
  const others: string[] = [];
  for (const line of rest) {
    const worn = /^(wears|holds) (.*)$/.exec(line);
    if (worn) main &&= `${main}, ${worn[1] === 'wears' ? 'wearing' : 'holding'} ${colorFirst(worn[2]!)}`;
    else {
      const [, where, what] = PLACED.exec(line)!;
      const ride = (where === 'on' || where === 'in') && Object.hasOwn(RIDES, what!);
      const said = ride ? what : (thing(what!) ?? (/^[a-z ]+$/.test(what!) ? what : undefined));
      if (said) others.push(`${where === 'with' ? 'right' : where} ${said}`);
      else main = undefined; // some of it is only a drawing
    }
  }
  if (main) return [main, ...others].join('\n');
  const whole = library.named(title);
  return whole?.recipe === recipe ? `the ${whole.names[0]!}` : undefined;
}

const MOOD = new Set(Object.values(MOODS).flat().flatMap((says) => says.split(' ')).filter((word) => !['look', 'fall', 'in'].includes(word)));
/** "The dentist" with everything that the recipe says about it: "the dentist, red, holding balloon" is a person with a red shirt and a balloon. */
export function spelledOut(line: Line, library: Library): Line[] | undefined {
  const own = library.named(line.kind.slice(4));
  const said = own && readable(own.names[0]!, own.recipe, library);
  if (!said || said.startsWith('the ')) return undefined; // it is only a drawing
  const [head, ...more] = readLines(said);
  let changed: Line | undefined = head!;
  for (const phrase of line.phrases) {
    if (!changed) return undefined;
    const worn = /^(?:wearing|holding) /.exec(phrase)?.[0];
    if (isColor(phrase)) changed = recolored(changed, phrase);
    else if (SHARED.test(phrase)) changed = { ...changed, phrases: [...changed.phrases.filter((other) => !worn || !other.startsWith(worn)), phrase] };
    else changed = posed(changed, phrase);
  }
  if (!changed || (changed.many && line.many)) return undefined;
  return [{ ...changed, where: line.where, many: line.many || changed.many }, ...more];
}

/**
 * A recipe may use a shape by its name, and "the dentist" says nothing about hair. If a wish is about a part of it, or about its
 * mood, this says what it is made of. Everything else stays as it is.
 */
export function inDetail(recipe: string, wish: string, library: Library): string {
  const asked = new Set(plainWords(wish));
  const lines = readLines(recipe);
  const detailed = lines.flatMap((line, i): Line[] => {
    const parts = line.kind.startsWith('the ') ? spelledOut(line, library) : undefined;
    if (!parts || (i > 0 && parts.length > 1)) return [line];
    const [{ kind, phrases }] = parts as [Line, ...Line[]];
    const nouns = [...(SAID[kind]?.slots.flatMap(({ nouns }) => nouns) ?? []), ...phrases.map((phrase) => phrase.split(' ').at(-1)!)].flatMap(plainWords);
    const feels = i === 0 && ['person', 'animal', 'cub'].includes(kind) && [...asked].some((word) => MOOD.has(word));
    return feels || nouns.some((noun) => asked.has(noun)) ? parts : [line];
  });
  const text = writeLines(detailed);
  try {
    return detailed.length <= 6 && cook('x', text, library.known) ? text : recipe;
  } catch {
    return recipe;
  }
}
