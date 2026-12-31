// The language of the recipes as a grammar in EBNF, made from the same tables that read it. With it WebLLM only lets the
// small model write what can be drawn: after "short thick" can come "legs", but never "barber".
import { DETAILS, FORMS, BORROWED } from './forms.ts';
import { ADJECTIVES, CORNERS, COUNTS, PLACES, SIZES, STATES } from './object.ts';
import { HATS, PROPS, SKETCHED_PROPS } from './people.ts';
import { COLORS } from './pen.ts';
import { SAID } from './phrases.ts';
import { GROUNDS } from './recipe.ts';
import { RIDES } from './rides.ts';
import { BUILDING_WORDS, FLAG_WORDS, POSE_WORDS } from './thing.ts';

/** Words that are newer than the training of the small model. It has never seen them, so it could only use them by accident. */
const UNLEARNED: ReadonlySet<string> = new Set([
  'wool', 'pompoms', 'eye mask', 'back stripe', 'neck frill', 'open jaws', 'eagle head', 'human body', 'ringed', 'crouching', 'boar tusks', 'bristles',
  'bandages', 'fur', 'smoke tail', 'vampire cape', 'boxing gloves', 'snake', 'cyclops', 'bull', 'vampire', 'devil horns', 'nemes',
]); // prettier-ignore
const learned = (words: Iterable<string>) => [...words].filter((word) => !UNLEARNED.has(word));

const text = (value: string) => `"${value}"`;
const oneOf = (words: Iterable<string>) => [...new Set(words)].map(text).join(' | ');
const rule = (name: string, body: string) => `${name} ::= ${body}`;

function kit(name: string): string[] {
  const { poses, slots } = SAID[name]!;
  const phrases = slots.filter((slot) => learned(slot.nouns).length > 0).map((slot, i) => {
    const words = [...Object.values(slot.levels ?? {}).flatMap((axes) => axes.flatMap((levels) => levels.map(([word]) => word))), ...Object.values(slot.words ?? {}).flatMap((values) => Object.keys(values))].filter((word) => word && !UNLEARNED.has(word));
    const before = [...(words.length > 0 ? [oneOf(words)] : []), ...(slot.color ? ['color'] : [])].join(' | ');
    return rule(`${name}-${i}`, `${before ? `((${before}) " ")* ` : ''}(${oneOf(slot.nouns)})`);
  });
  const alone = oneOf(learned(Object.keys(poses)));
  const bare = alone ? [rule(`${name}-pose`, `(${alone}) (" " (${alone}))*`)] : [];
  const all = [...phrases.map((_, i) => `${name}-${i}`), ...(bare.length > 0 ? [`${name}-pose`] : []), 'shared'].join(' | ');
  return [...phrases, ...bare, rule(name, `"${name}" (", " (${all}))*`)];
}

/** Without `names` everything has to be drawn, because no shape of the library may be used by its name. */
function make(names: boolean): string {
  const orName = names ? ' | name' : '';
  const props = Object.keys({ ...PROPS, ...SKETCHED_PROPS });
  const forms = [...Object.keys(FORMS), ...Object.keys(DETAILS), ...BORROWED].filter((name) => name !== 'text');
  const kits = Object.keys(SAID);
  return [
    rule('root', 'idea "\\n" first ("\\n" more)*'),
    rule('idea', '[a-zA-Z0-9] [a-zA-Z0-9 ,\'!?&+.:%-]*'),
    rule('first', `many? (${names ? 'known | ' : ''}words | object | building | flag | ${kits.join(' | ')})`),
    rule('more', '("right " | "left " | "close " | "leash " | "above " ("left " | "right ")? | "top " | "behind " | "front " | "around " | "carrying " | "below " | "on " | "in ") (first | (size " ")? ride) | "below " ground'),
    rule('many', `(count " ")? (size " ")? `),
    rule('count', oneOf(Object.keys(COUNTS))),
    rule('size', oneOf(Object.keys(SIZES))),
    rule('color', oneOf(Object.keys(COLORS))),
    rule('ground', oneOf(Object.keys(GROUNDS))),
    rule('ride', oneOf(Object.keys(RIDES))),
    ...(names ? [rule('name', '"the " [a-z0-9] [a-z0-9\' -]*'), rule('known', `name (", " (color | ${oneOf(POSE_WORDS)} | shared))*`)] : []),
    rule('letters', '[A-Z0-9!?&\'+.:-] [A-Z0-9!?&\'+.: -]*'),
    rule('words', '(color " ")? "text " letters (", " shared)*'),
    rule('hat', `(color " ")? (${oneOf(learned(Object.keys(HATS)))})`),
    rule('prop', `(color " ")? (${oneOf(props)})`),
    rule('shared', `"wearing " hat | "holding " (prop | part) | "carrying " part | "breathing " (color " ")? "fire" | "facing left" | "tilted left" | "tilted right" | "lying" | "upside-down"`),
    rule('object', '"object, " part (", " (part | shared))*'),
    rule('looks', `count | size | color | ${oneOf(ADJECTIVES)} | ${oneOf(STATES)}`),
    rule('place', oneOf(PLACES)),
    rule('form', oneOf(forms)),
    rule('after', `place | ${oneOf(CORNERS)} | ${oneOf(STATES)} | "tilted left" | "tilted right" | size | "of " (form${orName} | "text" | "the")`),
    rule('part', `(looks " ")* (form${orName} | "text " letters) (" " after)*`),
    rule('building', `"building" (", " (${oneOf(BUILDING_WORDS.extras)} | shared | ((color | ${oneOf(BUILDING_WORDS.before)}) " ")* (${oneOf(BUILDING_WORDS.nouns)})))*`),
    rule('flag', `"flag" (", " ((color " ")+ (${oneOf(FLAG_WORDS.cloths)}) | (color " ")? (${oneOf(FLAG_WORDS.signs)}) | shared))*`),
    ...kits.flatMap(kit),
  ].join('\n');
}

const made = new Map<boolean, string>();
export const grammar = (names = true): string => made.get(names) ?? made.set(names, make(names)).get(names)!;
